import { NodeMaterial, type CubeTexture, type Node, type ShaderMaterial } from 'three/webgpu'
import { cubeTexture, float, mix, smoothstep, normalize, reflect, normalWorldGeometry, cameraPosition, modelWorldMatrix, positionLocal, positionWorld, reference, uv, vec3, vec4, wgsl, wgslFn } from 'three/tsl'
import { LIGHT_SHAFT_BAND_CENTERS, WATER_SURFACE_Y } from './underwater-optics'
import { DERIVED_WAVES, SURFACE_FOCUS_NORMALISER } from './surface-waves'
import type { SurfaceInputs } from './surface-inputs'

const rear = wgslFn<[Node, Node]>(`
fn rearWater(p: vec3f, height: f32) -> vec3f {
  let h = clamp((p.y + 2.8) / height, 0.0, 1.0);
  var col = mix(vec3f(0.004,0.024,0.072), vec3f(0.012,0.088,0.215), smoothstep(0.0,0.54,h));
  col = mix(col, vec3f(0.010,0.103,0.238), smoothstep(0.46,1.0,h));
  let arch = (p.xy - vec2f(0.15,-1.55)) / vec2f(2.3,1.35);
  let fixture = (p.x + 0.42) / 3.8;
  col += vec3f(0.014,0.123,0.224) * exp(-dot(arch, arch));
  col += vec3f(0.008,0.108,0.138) * exp(-fixture*fixture) * smoothstep(0.14,0.98,h);
  col *= 1.0 - 0.58 * smoothstep(2.4,9.6,abs(p.x));
  let patina = 0.5 + 0.28*sin(p.x*1.7 + cos(p.y*2.3)) + 0.22*cos(p.x*4.1 - p.y*3.7);
  col = mix(col, vec3f(0.014,0.018,0.052), smoothstep(0.45,0.84,patina) * (1.0 - smoothstep(0.5,0.88,h))*0.12);
  return mix(vec3f(0.006,0.052,0.123), col, smoothstep(0.0,0.24,h));
}`)
export const rearWater = () => rear(positionWorld, float(WATER_SURFACE_Y + 2.8)) as Node<'vec3'>

const glass = wgslFn<[Node]>(`
fn pane(st: vec2f) -> vec4f {
  let edge = 1.0 - smoothstep(0.0,0.018,min(min(st.x,1.0-st.x),st.y));
  let stripe = (st.x + st.y * 0.75 - 1.05) / 0.045;
  let light = edge * 0.015 + exp(-stripe * stripe) * 0.002;
  return vec4f(vec3f(0.66,0.84,0.92) * light, light);
}`)

const haze = wgslFn<[Node, Node]>(`
fn waterHaze(st: vec2f, strength: f32) -> vec4f {
  let fade = smoothstep(0.0,0.1,st.x) * (1.0-smoothstep(0.9,1.0,st.x));
  let col = mix(vec3f(0.004,0.016,0.052), vec3f(0.012,0.048,0.12), st.y);
  return vec4f(col, strength * (1.0 - 0.55*st.y) * fade);
}`)

const bands = wgslFn<[Node,Node,Node,Node]>(`
fn shafts(p: vec3f, centers: vec3f, t: f32, strength: f32) -> vec4f {
  let depth = clamp((2.85-p.y)/5.6, 0.0, 1.0);
  let x = p.x - (2.85-p.y)*0.30;
  let d = (vec3f(x) - centers - 0.1*sin(centers + vec3f(t*0.6)))/0.62;
  let beams = dot(exp(-d*d), vec3f(1.0)) * (0.65 + 0.14*sin(x*11.0 + t*0.52) + 0.12*sin(x*6.3-t*0.73));
  let light = strength * beams * pow(1.0-0.78*depth,1.35);
  return vec4f(vec3f(0.22,0.79,1.08)*light,light);
}`)

// WGSL and GLSL derive from the same wavelengths and deep-water dispersion.
// Return height, both slope components and wave convergence in a single call.
const waveSource = `
fn waveField(p: vec2f, t: f32) -> vec4f {
  var result = vec4f(0.0);
${DERIVED_WAVES.map(wave => `  {
    let dir = vec2f(${wave.dirX.toFixed(6)}, ${wave.dirZ.toFixed(6)});
    let phase = dot(p,dir) * ${wave.k.toFixed(6)} - t * ${wave.omega.toFixed(6)} + ${wave.phaseRad.toFixed(6)};
    let h = sin(phase) * ${wave.amplitudeM.toFixed(6)};
    result += vec4f(h, dir * cos(phase) * ${(wave.amplitudeM * wave.k).toFixed(6)}, h * ${(wave.k ** 2 / SURFACE_FOCUS_NORMALISER).toFixed(6)});
  }`).join('\n')}
  return result;
}`
export const waveCode = wgsl(waveSource)
const field = wgslFn<[Node, Node]>(waveSource)
export function waveField(p: Node, t: Node) {
  return field(p,t) as Node<'vec4'>
}
const ripples = wgslFn<[Node,Node,Node,Node]>(`
fn rippleNormal(p: vec3f, eye: vec3f, t: f32, wave: vec4f) -> vec3f {
  let detail = 1.0-smoothstep(5.5,15.5,length(eye-p));
  let k = vec4f(dot(p.xz,vec2f(11.17,8.38)),dot(p.xz,vec2f(-11.1,14.8)),
    dot(p.xz,vec2f(24.2,6.1)),dot(p.xz,vec2f(-8.8,29.1))) - t*vec4f(11.7,13.47,15.6,17.3);
  let micro = cos(k)*(vec4f(1.0)-smoothstep(vec4f(1.0),vec4f(2.4),fwidth(k)));
  let slope = wave.yz * 2.6 * (0.28+0.72*detail)
    + vec2f(dot(micro,vec4f(0.039,-0.031,0.046,-0.011)),dot(micro,vec4f(0.029,0.041,0.012,0.035)));
  return normalize(vec3f(slope.x,-1.0,slope.y));
}`)
const surface = wgslFn<[Node,Node,Node,Node,Node,Node]>(`
fn surfaceWater(p: vec3f, eye: vec3f, n: vec3f, bounds: vec3f, captured: vec3f, focus: f32) -> vec4f {
  let view = normalize(eye-p);
  let incidence = clamp(dot(view,n),0.0,1.0);
  let transmitted = refract(-view,n,1.333);
  let transmission = smoothstep(0.66,0.725,incidence);
  let lamp = pow(max(dot(transmitted,normalize(vec3f(0.06,0.96,0.24))),0.0),28.0);
  let mask = smoothstep(-0.14,0.18,n.z+max(focus,0.0)*0.20);
  let weight = (1.0-smoothstep(bounds.x+3.8,bounds.x+5.6,p.z)) * (1.0-smoothstep(0.52,0.76,incidence));
  let luma = dot(captured, vec3f(0.2126,0.7152,0.0722));
  let coral = clamp(mix(vec3f(luma),captured,1.48)*1.24,vec3f(0.0),vec3f(1.65));
  let reflected = mix(vec3f(0.007,0.052,0.158),coral*1.18,weight*(0.08+0.46*mask*mask));
  let col = mix(reflected,vec3f(0.07,0.34,0.63)+vec3f(lamp),transmission);
  let fade = smoothstep(bounds.x+0.15,bounds.x+3.25,p.z) * (1.0-smoothstep(bounds.y-0.20,bounds.y,p.z))
    * (1.0-smoothstep(bounds.z-0.12,bounds.z,abs(p.x)));
  return vec4f(col,0.88*fade);
}`)

export function waterMaterial(source: ShaderMaterial, layer: SurfaceInputs['layer'], probe: CubeTexture) {
  const material = new NodeMaterial()
  const read = (key: string) => reference('value', 'float', source.uniforms[key])
  if (layer === 'water') {
    const t = read('uTime')
    const front = read('uFrontZ')
    const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz
    const height = waveField(world.xz, t).x.mul(1.15).mul(smoothstep(front.sub(.64),front,world.z).oneMinus())
    material.positionNode = positionLocal.sub(vec3(0, 0, height))
    const wave = waveField(positionWorld.xz, t)
    const n = ripples(positionWorld, cameraPosition, t, wave) as Node<'vec3'>
    const ray = reflect(normalize(positionWorld.sub(cameraPosition)), n)
    const canopy = normalize(vec3(ray.x.mul(1.05), ray.y.sub(.34).min(-.26), ray.z.mul(.68)))
    const direct = cubeTexture(probe, ray).rgb
    const captured = mix(direct, direct.max(cubeTexture(probe, canopy).rgb.mul(1.28)), .72)
    material.fragmentNode = surface(positionWorld, cameraPosition, n,
      vec3(read('uBackZ'), front, read('uHalfWidth')), captured, wave.w)
  } else if (layer === 'glass') {
    // The side panes share the captured tank radiance with the ceiling.
    // The front and back panes receive only the clear glass highlights.
    const view = normalize(positionWorld.sub(cameraPosition))
    const reflected = cubeTexture(probe, reflect(view, normalWorldGeometry)).rgb
    const side = normalWorldGeometry.x.abs().mul(.12)
    material.fragmentNode = vec4(glass(uv()) as Node<'vec4'>).add(vec4(reflected.mul(side),side))
  } else if (layer === 'haze') {
    material.fragmentNode = haze(uv(), read('uHazeAlpha'))
  } else if (layer === 'shafts') {
    const [left, center, right] = LIGHT_SHAFT_BAND_CENTERS
    material.fragmentNode = bands(positionWorld, vec3(left, center, right), read('uShaftTime'), read('uShaftAlpha'))
  }
  return material
}
