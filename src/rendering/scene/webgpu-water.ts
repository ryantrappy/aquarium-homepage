import { NodeMaterial, type CubeTexture, type DataTexture, type Node, type ShaderMaterial } from 'three/webgpu'
import { dot, float, texture, cubeTexture, mix, smoothstep, normalize, reflect, normalWorldGeometry, cameraPosition, modelWorldMatrix, positionLocal, positionWorld, reference, uv, vec2, vec3, vec4, wgsl, wgslFn } from 'three/tsl'
import { ledProjectionShader, LED_RADIANCE } from './webgpu-led-reflection'
import { WEBGPU_FIXTURE, rearWaterShader, reefReturnShader } from './webgpu-fixture'
import { WEBGPU_PHOTOPERIOD_PRESETS, type WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { DERIVED_WAVES, SURFACE_FOCUS_NORMALISER } from './surface-waves'
import type { SurfaceInputs } from './surface-inputs'
import { surfaceDisturbances } from './webgpu-water-disturbances'
import type { WaterDisturbanceUniforms } from './water-disturbances'

const ledProjection = wgslFn<[Node, Node, Node]>(ledProjectionShader)
const rear = wgslFn<[Node, Node, Node, Node, Node, Node]>(rearWaterShader)
const DAYLIGHT_PRESET = WEBGPU_PHOTOPERIOD_PRESETS.daylight

export const rearWater = (photoperiod?: WebGPUPhotoperiodUniforms) =>
  rear(
    positionWorld,
    photoperiod ? photoperiod.rearBottom : vec3(...DAYLIGHT_PRESET.rearBottom),
    photoperiod ? photoperiod.rearMid : vec3(...DAYLIGHT_PRESET.rearMid),
    photoperiod ? photoperiod.rearUpper : vec3(...DAYLIGHT_PRESET.rearUpper),
    photoperiod ? photoperiod.rearCrown : vec3(...DAYLIGHT_PRESET.rearCrown),
    photoperiod ? photoperiod.rearArch : vec3(...DAYLIGHT_PRESET.rearArch),
  ) as Node<'vec3'>

const glass = wgslFn<[Node]>(`
fn pane(st: vec2f) -> vec4f {
  let edge = 1.0 - smoothstep(0.0,0.018,min(min(st.x,1.0-st.x),st.y));
  let stripe = (st.x + st.y * 0.75 - 1.05) / 0.045;
  let light = edge * 0.015 + exp(-stripe * stripe) * 0.002;
  return vec4f(vec3f(0.66,0.84,0.92) * light, light);
}`)

const haze = wgslFn<[Node, Node, Node, Node]>(`
fn waterHaze(st: vec2f, strength: f32, bottomCol: vec3f, topCol: vec3f) -> vec4f {
  let fade = smoothstep(0.0,0.1,st.x) * (1.0-smoothstep(0.9,1.0,st.x));
  let col = mix(bottomCol, topCol, st.y);
  return vec4f(col, strength * (1.0 - 0.55*st.y) * fade);
}`)

const bands = wgslFn<[Node,Node,Node,Node,Node,Node]>(`
fn shafts(p: vec3f, centers: vec3f, t: f32, strength: f32, tintScale: vec3f, cloudBand: vec4f) -> vec4f {
  let depth = clamp((2.85-p.y)/5.6, 0.0, 1.0);
  let x = p.x + (2.85-p.y)*0.10;
  let d = (vec3f(x) - centers - 0.1*sin(centers + vec3f(t*0.6)))/0.62;
  let beams = dot(exp(-d*d), vec3f(1.0)) * (0.65 + 0.14*sin(x*11.0 + t*0.52) + 0.12*sin(x*6.3-t*0.73));
  let cd = (x - cloudBand.x) / max(cloudBand.y, 0.5);
  let cloudAtten = mix(1.0, 0.22, clamp(exp(-cd * cd * 1.15) * cloudBand.z, 0.0, 1.0));
  let light = strength * beams * pow(1.0-0.78*depth,1.35) * cloudAtten;
  return vec4f(vec3f(0.22,0.79,1.08)*tintScale*light,light);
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
const returnNoise = wgsl(`
fn returnNoise(p: vec2f) -> f32 {
  let grid = vec2i(floor(p));
  let f = smoothstep(vec2f(0.0), vec2f(1.0), fract(p));
  // Hash the four surrounding cells together, without a short tiled repeat.
  let rowStride = 65537i;
  let coords = grid.x + grid.y * rowStride + vec4i(0, 1, rowStride, rowStride + 1);
  var hash = bitcast<vec4u>(coords);
  hash = (hash ^ (hash >> vec4u(16))) * 0x7feb352du;
  hash = (hash ^ (hash >> vec4u(15))) * 0x846ca68bu;
  let corners = vec4f(hash) / 4294967296.0;
  let row = mix(corners.xz, corners.yw, f.x);
  return mix(row.x, row.y, f.y);
}`)
const reefReturn = wgslFn<[Node, Node]>(reefReturnShader, [returnNoise])

// Indirect illumination belongs on the back pane. Keep the moving foreground
// clear and use the same stopped clock as the water surface.
export function reefReturnLight(photoperiod: WebGPUPhotoperiodUniforms, disturbances?: WaterDisturbanceUniforms) {
  const t = disturbances ? reference('value', 'float', disturbances.time) : float(0)
  const depth = float(WEBGPU_FIXTURE.optics.surfaceY).sub(positionWorld.y)
  const projected = positionWorld.xz.add(depth.mul(vec2(0.09, 0.43)))
  const light = reefReturn(positionWorld, waveField(projected, t)) as Node<'vec3'>
  return light.mul(photoperiod.fixtureCrown).mul(photoperiod.blackwaterMix.oneMinus())
}

const ripples = wgslFn<[Node,Node,Node,Node]>(`
fn rippleNormal(p: vec3f, eye: vec3f, t: f32, wave: vec4f) -> vec3f {
  let detail = 1.0-smoothstep(5.5,15.5,length(eye-p));
  // Keep the short ripples across the tank depth and let them cross at an angle.
  let kx = vec4f(34.2, 10.1, -14.6, -4.9);
  let kz = vec4f(-16.8, 14.784, 15.07962, 33.0694);
  let warp = vec4f(10.0, -14.0, 18.0, -22.0);
  let k = p.x * kx + p.z * kz + warp * wave.x + vec4f(0.4, 2.0, 4.1, 5.2)
    - t * vec4f(19.34, 13.25, 14.35, 18.11);
  let micro = cos(k) * vec4f(0.00085, 0.0026, 0.0017, 0.0012)
    * (vec4f(1.0) - smoothstep(vec4f(1.0), vec4f(2.4), fwidth(k)));
  let slope = wave.yz * 2.6 * (0.28+0.72*detail)
    + vec2f(dot(micro, kx + warp * wave.y), dot(micro, kz + warp * wave.z));
  // Short cross-ripples break up the reflection within each larger facet.
  // Fade wavelengths near the pixel limit before differentiating the height.
  let sx = vec2f(39.0, -23.0);
  let sz = vec2f(47.0, 68.0);
  let fineWarp = vec2f(-42.0, 51.0);
  let phase = p.x * sx + p.z * sz + fineWarp * wave.x - t * vec2f(24.5, 26.5);
  let fine = cos(phase) * vec2f(0.00054, 0.00036)
    * (vec2f(1.0) - smoothstep(vec2f(1.0), vec2f(2.4), fwidth(phase)));
  let normalSlope = slope + vec2f(dot(fine, sx + fineWarp * wave.y), dot(fine, sz + fineWarp * wave.z));
  return normalize(vec3f(normalSlope.x, -1.0, normalSlope.y));
}`)
const surface = wgslFn<[Node,Node,Node,Node,Node,Node,Node,Node,Node,Node]>(`
fn surfaceWater(p: vec3f, eye: vec3f, n: vec3f, bounds: vec3f, captured: vec3f, focus: f32, led: vec3f, baseTint: vec3f, skyTint: vec3f, lampTint: vec3f) -> vec4f {
  let view = normalize(eye-p);
  let incidence = clamp(dot(view,n),0.0,1.0);
  let transmitted = refract(-view,n,1.333);
  let transmission = smoothstep(0.66,0.725,incidence);
  let lamp = pow(max(dot(transmitted,normalize(vec3f(0.06,0.96,0.24))),0.0),28.0);
  let mask = smoothstep(-0.14,0.18,n.z+max(focus,0.0)*0.20);
  let weight = (1.0-smoothstep(bounds.x+3.8,bounds.x+5.6,p.z)) * (1.0-smoothstep(0.52,0.76,incidence));
  let luma = dot(captured, vec3f(0.2126,0.7152,0.0722));
  let coral = clamp(mix(vec3f(luma),captured,0.59),vec3f(0.0),vec3f(1.65));
  let reflected = mix(baseTint,coral,weight*(0.024+0.16*mask*mask));
  // A narrow range of facets facing the viewer catches the overhead light.
  // Keep a dim blue reflection between glints so the lamps read through the ripples.
  let facing = dot(n.xz, view.xz);
  let glint = smoothstep(0.029, 0.123, facing);
  let fixture = led * (vec3f(0.028, 0.053, 0.115) + glint * glint * 2.1);
  let col = mix(reflected + fixture,skyTint+lampTint*lamp,transmission);
  let fade = smoothstep(bounds.x+0.15,bounds.x+3.25,p.z) * (1.0-smoothstep(bounds.y-0.20,bounds.y,p.z))
    * (1.0-smoothstep(bounds.z-0.12,bounds.z,abs(p.x)));
  return vec4f(col,0.88*fade);
}`)

export function waterMaterial(
  source: ShaderMaterial,
  layer: SurfaceInputs['layer'],
  probe: CubeTexture,
  panel: DataTexture,
  photoperiod?: WebGPUPhotoperiodUniforms,
  disturbances?: WaterDisturbanceUniforms,
) {
  const material = new NodeMaterial()
  const read = (key: string) => reference('value', 'float', source.uniforms[key])
  if (layer === 'water') {
    const t = disturbances ? reference('value', 'float', disturbances.time) : read('uTime')
    const front = read('uFrontZ')
    const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz
    const bw = photoperiod ? photoperiod.blackwaterMix : float(0)
    const waveScale = mix(float(1.0), float(0.54), bw)
    const at = (p: Node<'vec2'>) => {
      const wave = waveField(p, t).mul(waveScale)
      return disturbances ? wave.add(surfaceDisturbances(p, t, disturbances)).toVar() : wave
    }
    const height = at(world.xz).x.mul(1.15).mul(smoothstep(front.sub(.64),front,world.z).oneMinus())
    material.positionNode = positionLocal.sub(vec3(0, 0, height))
    const wave = at(positionWorld.xz)
    const n = ripples(positionWorld, cameraPosition, t, wave) as Node<'vec3'>
    const reefNormal = normalize(mix(vec3(0, -1, 0), n, 0.52))
    const ray = reflect(normalize(positionWorld.sub(cameraPosition)), reefNormal)
    const canopy = normalize(vec3(ray.x.mul(1.05), ray.y.sub(.34).min(-.26), ray.z.mul(.68)))
    // Filter reflected coral at half resolution to suppress fine colored
    // contours while keeping the fixture and surface normals sharp.
    const reefLevel = float(1)
    const direct = cubeTexture(probe, ray).level(reefLevel).rgb
    const captured = mix(direct, direct.max(cubeTexture(probe, canopy).level(reefLevel).rgb.mul(1.28)), .72)
    const st = ledProjection(positionWorld, n, normalize(cameraPosition.sub(positionWorld))) as Node<'vec2'>
    const ledBase = texture(panel, st).rgb.mul(LED_RADIANCE)
    // In blackwater mode, neutralize the marine blue LED-puck chroma to scalar canopy luminance before tinting warm amber
    const ledLuma = dot(ledBase, vec3(0.2126, 0.7152, 0.0722))
    const ledSource = mix(ledBase, vec3(ledLuma, ledLuma, ledLuma), bw)
    const led = photoperiod ? ledSource.mul(photoperiod.ledTint) : ledSource
    material.fragmentNode = surface(
      positionWorld,
      cameraPosition,
      n,
      vec3(read('uBackZ'), front, read('uHalfWidth')),
      captured,
      wave.w,
      led,
      photoperiod ? photoperiod.surfaceBaseTint : vec3(...DAYLIGHT_PRESET.surfaceBaseTint),
      photoperiod ? photoperiod.surfaceSkyTint : vec3(...DAYLIGHT_PRESET.surfaceSkyTint),
      photoperiod ? photoperiod.surfaceLampTint : vec3(...DAYLIGHT_PRESET.surfaceLampTint),
    )
  } else if (layer === 'glass') {
    // The side panes share the captured tank radiance with the ceiling.
    // The front and back panes receive only the clear glass highlights.
    const view = normalize(positionWorld.sub(cameraPosition))
    const reflected = cubeTexture(probe, reflect(view, normalWorldGeometry)).rgb
    const side = normalWorldGeometry.x.abs().mul(.12)
    material.fragmentNode = vec4(glass(uv()) as Node<'vec4'>).add(vec4(reflected.mul(side),side))
  } else if (layer === 'haze') {
    material.fragmentNode = haze(
      uv(),
      read('uHazeAlpha'),
      photoperiod ? photoperiod.hazeBottom : vec3(...DAYLIGHT_PRESET.hazeBottom),
      photoperiod ? photoperiod.hazeTop : vec3(...DAYLIGHT_PRESET.hazeTop),
    )
  } else if (layer === 'shafts') {
    const { spacing } = WEBGPU_FIXTURE
    material.fragmentNode = bands(
      positionWorld,
      vec3(-spacing, 0, spacing),
      read('uShaftTime'),
      read('uShaftAlpha'),
      photoperiod ? photoperiod.shaftTintScale : vec3(...DAYLIGHT_PRESET.shaftTintScale),
      photoperiod ? photoperiod.weatherCloud : vec4(0, 2.75, 0, 0),
    )
  }
  return material
}
