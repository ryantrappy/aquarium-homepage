import { NodeMaterial, type CubeTexture, type DataTexture, type Node, type ShaderMaterial } from 'three/webgpu'
import { dot, float, texture, cubeTexture, mix, smoothstep, normalize, reflect, normalWorldGeometry, cameraPosition, modelWorldMatrix, positionLocal, positionWorld, reference, uv, vec2, vec3, vec4, wgsl, wgslFn } from 'three/tsl'
import { ledProjectionShader, LED_RADIANCE } from './webgpu-led-reflection'
import { WEBGPU_FIXTURE, rearWaterShader, reefReturnShader } from './webgpu-fixture'
import { WEBGPU_PHOTOPERIOD_PRESETS, type WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { DERIVED_WAVES, SURFACE_FOCUS_NORMALISER } from './surface-waves'
import type { SurfaceInputs } from './surface-inputs'
import { surfaceDisturbances } from './webgpu-water-disturbances'
import {
  REEF_GLASS_EDGE_TINT,
  REEF_MENISCUS_TINT,
  RIO_NEGRO_GLASS_EDGE_TINT,
  RIO_NEGRO_MENISCUS_TINT,
  SIDE_GLASS_TIR_PARAMS,
} from './webgpu-glass-meniscus'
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

const glass = wgslFn<[Node, Node, Node, Node, Node, Node, Node, Node, Node, Node]>(`
fn lowIronPane(
  st: vec2f,
  worldPos: vec3f,
  worldNrm: vec3f,
  eye: vec3f,
  reflected: vec3f,
  waveHeight: f32,
  bw: f32,
  lampTint: vec3f,
  ledTint: vec3f,
  timeSec: f32,
) -> vec4f {
  let viewDir = normalize(eye - worldPos);
  let nrm = normalize(worldNrm);
  let grazing = clamp(1.0 - abs(dot(viewDir, nrm)), 0.0, 1.0);
  let ledLuma = clamp(dot(ledTint, vec3f(0.28, 0.54, 0.18)), 0.24, 1.15);

  let meniscusBase = mix(
    vec3f(${REEF_MENISCUS_TINT[0].toFixed(3)}, ${REEF_MENISCUS_TINT[1].toFixed(3)}, ${REEF_MENISCUS_TINT[2].toFixed(3)}),
    vec3f(${RIO_NEGRO_MENISCUS_TINT[0].toFixed(3)}, ${RIO_NEGRO_MENISCUS_TINT[1].toFixed(3)}, ${RIO_NEGRO_MENISCUS_TINT[2].toFixed(3)}),
    bw
  ) * lampTint;
  let glassEdgeBase = mix(
    vec3f(${REEF_GLASS_EDGE_TINT[0].toFixed(3)}, ${REEF_GLASS_EDGE_TINT[1].toFixed(3)}, ${REEF_GLASS_EDGE_TINT[2].toFixed(3)}),
    vec3f(${RIO_NEGRO_GLASS_EDGE_TINT[0].toFixed(3)}, ${RIO_NEGRO_GLASS_EDGE_TINT[1].toFixed(3)}, ${RIO_NEGRO_GLASS_EDGE_TINT[2].toFixed(3)}),
    bw
  ) * lampTint;

  let isSide = step(0.5, abs(nrm.x));
  let isFront = step(0.5, abs(nrm.z)) * step(0.0, worldPos.z);

  // Crisp low-iron Starphire perimeter bevel & vertical silicone-seam highlight
  let vEdge = smoothstep(0.0, 0.025, st.y) * (1.0 - smoothstep(0.975, 1.0, st.y));
  let cornerEdge = 1.0 - smoothstep(0.0, 0.016, min(st.x, 1.0 - st.x));
  let bottomEdge = 1.0 - smoothstep(0.0, 0.014, st.y);
  let cornerSheen = cornerEdge * (0.028 + 0.042 * pow(grazing, 2.2)) * (isSide + 0.55 * isFront);

  // Concave capillary waterline meniscus hugging the upper glass contact seam (wave-coupled, freezes on Pause)
  let meniscusWave = waveHeight * 0.18 + 0.0022 * sin(worldPos.x * 2.8 + timeSec * 1.15);
  let meniscusDist = (st.y - (0.992 + meniscusWave)) / 0.010;
  let upperMeniscus = exp(-meniscusDist * meniscusDist) * (0.34 * isFront + 0.22 * isSide) * ledLuma;

  // Delicate bottom sand-glass refractive bevel line on FrontClearGlass (catches overhead caustics cleanly)
  let sandLipDist = (worldPos.y - (-2.265)) / 0.032;
  let sandLipWave = 0.78 + 0.22 * sin(worldPos.x * 3.4 - timeSec * 0.95);
  let sandLipGlint = exp(-sandLipDist * sandLipDist) * isFront * 0.055 * sandLipWave * ledLuma;

  // Subtle crisp front-pane Starphire optical sheen (zero blur, zero border vignette)
  let stripe = (st.x + st.y * 0.75 - 1.05) / 0.042;
  let subtleSheen = exp(-stripe * stripe) * 0.0022 * isFront * ledLuma;

  let glassLight = (cornerSheen + bottomEdge * 0.016 + subtleSheen) * ledLuma;
  let glassCol = glassEdgeBase * glassLight + meniscusBase * (upperMeniscus + sandLipGlint);
  let glassAlpha = clamp(glassLight + upperMeniscus * 0.85 + sandLipGlint * 0.75, 0.0, 0.65);

  // Grazing-angle Total Internal Reflection (TIR) on LeftClearGlass / RightClearGlass
  let tirBase = mix(${SIDE_GLASS_TIR_PARAMS.reefBaseAlpha.toFixed(3)}, ${SIDE_GLASS_TIR_PARAMS.rioNegroBaseAlpha.toFixed(3)}, bw);
  let tirBoost = mix(${SIDE_GLASS_TIR_PARAMS.reefGrazingBoost.toFixed(3)}, ${SIDE_GLASS_TIR_PARAMS.rioNegroGrazingBoost.toFixed(3)}, bw);
  let tirAlpha = isSide * (tirBase + tirBoost * pow(grazing, ${SIDE_GLASS_TIR_PARAMS.grazingPower.toFixed(2)})) * vEdge;
  let tirTint = mix(vec3f(0.94, 1.00, 1.04), vec3f(1.04, 0.94, 0.78), bw);
  let tirCol = reflected * tirTint * (1.02 + 0.20 * grazing) * tirAlpha;

  return vec4f(glassCol + tirCol, clamp(glassAlpha + tirAlpha, 0.0, 0.82));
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
const reefReturn = wgslFn<[Node, Node, Node]>(reefReturnShader, [returnNoise])

// Indirect illumination belongs on the back pane. Keep the moving foreground
// clear and use the same stopped clock as the water surface.
export function reefReturnLight(photoperiod: WebGPUPhotoperiodUniforms, disturbances?: WaterDisturbanceUniforms) {
  const t = disturbances ? reference('value', 'float', disturbances.time) : float(0)
  const depth = float(WEBGPU_FIXTURE.optics.surfaceY).sub(positionWorld.y)
  const projected = positionWorld.xz.add(depth.mul(vec2(0.09, 0.43)))
  const light = reefReturn(positionWorld, waveField(projected, t), photoperiod.reefDaylight) as Node<'vec3'>
  const daylight = mix(vec3(1), vec3(.48, .74, 1.35), photoperiod.reefDaylight)
  return light.mul(daylight).mul(photoperiod.fixtureCrown).mul(photoperiod.blackwaterMix.oneMinus())
}

const ripples = wgslFn<[Node,Node,Node,Node]>(`
fn rippleNormal(p: vec3f, eye: vec3f, t: f32, wave: vec4f) -> vec3f {
  let detail = 1.0-smoothstep(5.5,15.5,length(eye-p));
  // Smooth undulating wavemaker swells with restrained capillary micro-ripples (no noisy static).
  let kx = vec4f(24.0, 8.6, -11.8, -4.4);
  let kz = vec4f(-13.2, 11.4, 12.6, 24.0);
  let warp = vec4f(7.5, -10.5, 13.0, -15.5);
  let k = p.x * kx + p.z * kz + warp * wave.x + vec4f(0.4, 2.0, 4.1, 5.2)
    - t * vec4f(14.8, 10.6, 11.4, 14.2);
  let micro = cos(k) * vec4f(0.00038, 0.00115, 0.00074, 0.00050)
    * (vec4f(1.0) - smoothstep(vec4f(0.85), vec4f(2.1), fwidth(k)));
  let slope = wave.yz * 2.25 * (0.34+0.66*detail)
    + vec2f(dot(micro, kx + warp * wave.y), dot(micro, kz + warp * wave.z));
  let sx = vec2f(28.0, -17.0);
  let sz = vec2f(34.0, 46.0);
  let fineWarp = vec2f(-28.0, 34.0);
  let phase = p.x * sx + p.z * sz + fineWarp * wave.x - t * vec2f(18.5, 20.5);
  let fine = cos(phase) * vec2f(0.00018, 0.00012)
    * (vec2f(1.0) - smoothstep(vec2f(0.85), vec2f(2.1), fwidth(phase)));
  let normalSlope = slope + vec2f(dot(fine, sx + fineWarp * wave.y), dot(fine, sz + fineWarp * wave.z));
  return normalize(vec3f(normalSlope.x, -1.0, normalSlope.y));
}`)
const surface = wgslFn<[Node,Node,Node,Node,Node,Node,Node,Node,Node,Node,Node,Node]>(`
fn surfaceWater(p: vec3f, eye: vec3f, n: vec3f, bounds: vec3f, captured: vec3f, focus: f32, led: vec3f, baseTint: vec3f, skyTint: vec3f, lampTint: vec3f, bw: f32, ledTint: vec3f) -> vec4f {
  let view = normalize(eye-p);
  let incidence = clamp(dot(view,n),0.0,1.0);
  let transmitted = refract(-view,n,1.333);
  let transmission = smoothstep(0.64,0.72,incidence);
  let lamp = pow(max(dot(transmitted,normalize(vec3f(0.06,0.96,0.24))),0.0),24.0);
  let mask = smoothstep(-0.20, 0.18, n.z + max(focus, 0.0) * 0.24);
  let tirFresnel = 1.0 - smoothstep(0.32, 0.74, incidence);
  // Smooth quadratic rear feather eliminates the razor-sharp horizontal back-plane seam.
  let rearBase = smoothstep(bounds.x, bounds.x + 2.25, p.z);
  let rearFade = rearBase * smoothstep(bounds.x + 0.20, bounds.x + 3.65, p.z);
  let weight = (1.0 - smoothstep(bounds.x + 3.6, bounds.x + 5.7, p.z)) * tirFresnel * rearFade;
  let luma = dot(captured, vec3f(0.2126, 0.7152, 0.0722));
  // Silky deep-sapphire/silvered liquid-mercury TIR reflecting coherent reef ribbons without pink noise.
  let coral = clamp(mix(vec3f(luma), captured, 0.72) * 0.96, vec3f(0.0), vec3f(1.65));
  let mirrorBase = mix(baseTint * 0.90, vec3f(0.010, 0.056, 0.138), tirFresnel * 0.56);
  let reflected = mix(mirrorBase, coral, clamp(weight * (0.14 + 0.42 * mask * mask), 0.0, 0.66));
  // Smooth undulating ripple facets catch bright luminous aqua-white LED Snell's windows
  // separated by silky dark sapphire TIR troughs.
  let facing = dot(n.xz, view.xz);
  let glint = smoothstep(0.030, 0.152, facing);
  let hotCore = pow(glint, 2.25);
  let fixture = led * (vec3f(0.022, 0.058, 0.125) + hotCore * 2.85) * rearFade;
  var col = mix(reflected + fixture, skyTint + lampTint * lamp * 1.45, transmission * rearFade);

  // Concave low-iron front-glass waterline meniscus & near-viewer capillary sheen (AQ-219)
  let ledLuma = clamp(dot(ledTint, vec3f(0.28, 0.54, 0.18)), 0.24, 1.15);
  let meniscusTint = mix(
    vec3f(${REEF_MENISCUS_TINT[0].toFixed(3)}, ${REEF_MENISCUS_TINT[1].toFixed(3)}, ${REEF_MENISCUS_TINT[2].toFixed(3)}),
    vec3f(${RIO_NEGRO_MENISCUS_TINT[0].toFixed(3)}, ${RIO_NEGRO_MENISCUS_TINT[1].toFixed(3)}, ${RIO_NEGRO_MENISCUS_TINT[2].toFixed(3)}),
    bw
  ) * lampTint;
  let sideMask = 1.0 - smoothstep(bounds.z - 0.14, bounds.z, abs(p.x));
  let frontClip = 1.0 - smoothstep(bounds.y - 0.02, bounds.y, p.z);
  let meniscusDist = (p.z - (bounds.y - 0.022)) / 0.024;
  let frontMeniscus = exp(-meniscusDist * meniscusDist) * sideMask * frontClip * ledLuma;
  let nearCapillaryBand = smoothstep(-2.10, -1.22, p.z) * sideMask * frontClip;
  let capillaryCrest = smoothstep(0.04, 0.42, abs(n.z) * 1.55 + max(focus, 0.0) * 0.48);
  let nearCapillary = nearCapillaryBand * (0.14 + 0.44 * capillaryCrest) * ledLuma;
  col = mix(col, meniscusTint * 0.92, clamp(frontMeniscus * 0.76, 0.0, 0.80));
  col += meniscusTint * nearCapillary * 0.24;

  // Blend color cleanly toward upper rear tank water as alpha feathers out at the back glass.
  let rearMatch = mix(vec3f(0.008, 0.044, 0.108), baseTint * 1.35, bw);
  col = mix(rearMatch, col, rearFade);

  let fade = rearFade * (1.0-smoothstep(bounds.y-0.20,bounds.y,p.z))
    * (1.0-smoothstep(bounds.z-0.12,bounds.z,abs(p.x)));
  return vec4f(col, clamp(0.90 * fade + frontMeniscus * 0.82, 0.0, 0.95));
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
    const back = read('uBackZ')
    const world = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz
    const bw = photoperiod ? photoperiod.blackwaterMix : float(0)
    const waveScale = mix(float(1.0), float(0.54), bw)
    const at = (p: Node<'vec2'>) => {
      const wave = waveField(p, t).mul(waveScale)
      return disturbances ? wave.add(surfaceDisturbances(p, t, disturbances)).toVar() : wave
    }
    const rearCalm = smoothstep(back, back.add(1.35), world.z)
    const height = at(world.xz).x.mul(1.38).mul(smoothstep(front.sub(.64),front,world.z).oneMinus()).mul(rearCalm)
    material.positionNode = positionLocal.sub(vec3(0, 0, height))
    const wave = at(positionWorld.xz)
    const n = ripples(positionWorld, cameraPosition, t, wave) as Node<'vec3'>
    const reefNormal = normalize(mix(vec3(0, -1, 0), n, 0.68))
    const ray = reflect(normalize(positionWorld.sub(cameraPosition)), reefNormal)
    const canopy = normalize(vec3(ray.x.mul(1.08), ray.y.sub(.28).min(-.22), ray.z.mul(.72)))
    // Smooth undulating liquid-mercury cubemap reflections without magenta pixel noise.
    const reefLevel = float(1.18)
    const direct = cubeTexture(probe, ray).level(reefLevel).rgb
    const reflection = mix(direct, direct.max(cubeTexture(probe, canopy).level(reefLevel).rgb.mul(1.18)), .62)
    const day = photoperiod?.reefDaylight ?? float(1)
    const captured = reflection.mul(mix(vec3(1), vec3(0.78, 1.22, 1.68), day))
    const st = ledProjection(positionWorld, n, normalize(cameraPosition.sub(positionWorld))) as Node<'vec2'>
    const ledBase = texture(panel, st).rgb.mul(LED_RADIANCE)
    // In blackwater mode, neutralize the marine blue LED-puck chroma to scalar canopy luminance before tinting warm amber
    const ledLuma = dot(ledBase, vec3(0.2126, 0.7152, 0.0722))
    const ledSource = mix(ledBase, vec3(ledLuma, ledLuma, ledLuma), bw)
    const led = photoperiod ? ledSource.mul(photoperiod.ledTint)
      .mul(mix(vec3(1), vec3(1.46, 2.04, 2.61), day)) : ledSource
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
      bw,
      photoperiod ? photoperiod.ledTint : vec3(...DAYLIGHT_PRESET.ledTint),
    )
  } else if (layer === 'glass') {
    // Low-iron Starphire glass enclosure: side panes carry grazing-angle Fresnel
    // internal reflections from the live tank radiance probe; front glass carries
    // a concave wave-coupled waterline meniscus and delicate bottom sand-glass bevel.
    const view = normalize(positionWorld.sub(cameraPosition))
    const reflected = cubeTexture(probe, reflect(view, normalWorldGeometry)).rgb
    const t = disturbances ? reference('value', 'float', disturbances.time) : float(0)
    const bw = photoperiod ? photoperiod.blackwaterMix : float(0)
    const waveHeight = waveField(positionWorld.xz, t).x.mul(mix(float(1.0), float(0.54), bw))
    material.fragmentNode = glass(
      uv(),
      positionWorld,
      normalWorldGeometry,
      cameraPosition,
      reflected,
      waveHeight,
      bw,
      photoperiod ? photoperiod.surfaceLampTint : vec3(...DAYLIGHT_PRESET.surfaceLampTint),
      photoperiod ? photoperiod.ledTint : vec3(...DAYLIGHT_PRESET.ledTint),
      t,
    ) as Node<'vec4'>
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
