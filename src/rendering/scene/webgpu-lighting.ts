import { DepthTexture, HalfFloatType, NodeUpdateType, RenderPipeline, RenderTarget, Vector2, type Node, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { WEBGPU_MAIN_RENDER_TARGET_TAG } from './reef-overview'
import { applyWebGPUDepthOptics } from './webgpu-depth-optics'
import { dot, perspectiveDepthToViewZ, renderOutput, texture, rtt, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4, wgsl, wgslFn } from 'three/tsl'
import { computeWebGPUBloomResolutionScale, createWebGPUBloomPass } from './webgpu-bloom'
import { SHAFT_BEAM_CELL_M, SHAFT_WARP_STRENGTH } from './light-shafts'
import { WEBGPU_FIXTURE, shaftFootprintShader } from './webgpu-fixture'
import type { WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { waveCode } from './webgpu-water'

const { optics } = WEBGPU_FIXTURE

const beam = wgsl(`
${shaftFootprintShader}
fn shaftHash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(123.34,456.21));
  return fract(q.x*q.y + dot(q,q+45.32));
}
fn shaftNoise(p: vec2f) -> f32 {
  let i = floor(p);
  let s = smoothstep(vec2f(0.0),vec2f(1.0),fract(p));
  return mix(mix(shaftHash(i),shaftHash(i+vec2f(1.0,0.0)),s.x),
             mix(shaftHash(i+vec2f(0.0,1.0)),shaftHash(i+1.0),s.x),s.y);
}
fn beamPattern(p: vec2f, t: f32) -> f32 {
  let c = p / ${SHAFT_BEAM_CELL_M};
  let w1 = shaftNoise(c*0.5 + vec2f(t*0.021,-t*0.017));
  let w2 = shaftNoise(c*1.1 + vec2f(-t*0.013,t*0.019));
  let w3 = shaftNoise(c*0.5 + vec2f(-t*0.015,t*0.023));
  let warped = c + vec2f(2.0*w1+w2-1.5, 2.0*w3-1.0) * ${SHAFT_WARP_STRENGTH};
  var nearest = 8.0;
  for (var x = -1; x <= 1; x++) {
    for (var y = -1; y <= 1; y++) {
      let cell = floor(warped) + vec2f(f32(x),f32(y));
      let point = cell + vec2f(shaftHash(cell),shaftHash(cell+vec2f(57.31,19.17)));
      nearest = min(nearest,distance(point,warped));
    }
  }
  return 1.0 - smoothstep(0.05,0.6,nearest);
}
`)

export function computeShaftTargetSize(bufferWidth: number, bufferHeight: number) {
  const safeW = Math.max(1, Math.floor(Number.isFinite(bufferWidth) ? bufferWidth : 1))
  const safeH = Math.max(1, Math.floor(Number.isFinite(bufferHeight) ? bufferHeight : 1))
  const scale = Math.min(0.5, 720 / safeW)
  return {
    scale,
    width: Math.max(1, Math.floor(safeW * scale)),
    height: Math.max(1, Math.floor(safeH * scale)),
  }
}

export const WEBGPU_SHAFT_RAYMARCH_STEPS = 14
export const WEBGPU_SHAFT_FILTER_OFFSET_TEXELS = 0.5
export const WEBGPU_SHAFT_PANEL_BEAM_GAIN = 4.6
export const WEBGPU_SHAFT_PANEL_CORE_GLOW = 0.005
export const WEBGPU_SHAFT_ALPHA_SCALE = 0.28
export const WEBGPU_SHAFT_TINT_RGB = Object.freeze([0.16, 0.72, 1.06] as const)

/**
 * Pure TypeScript reference for the panel-gated volumetric shaft density used
 * inside `reefShafts`. Off-panel water (`panel <= 0`) contributes strictly zero
 * scatter so deep midnight-navy tank flanks never wash out on the High tier.
 */
export function evaluateWebGPUShaftSampleDensity(panel: number, beam: number): number {
  if (!Number.isFinite(panel) || !Number.isFinite(beam) || panel <= 0) return 0
  const clampedPanel = Math.min(1, panel)
  const clampedBeam = Math.max(0, beam)
  return clampedPanel * (clampedBeam * WEBGPU_SHAFT_PANEL_BEAM_GAIN + WEBGPU_SHAFT_PANEL_CORE_GLOW)
}

/**
 * Pure TypeScript reference for the 2×2 Bayer sub-step strata used by `reefShafts`.
 * Because every 2×2 block partitions `[0, 1)` into `{0.125, 0.375, 0.625, 0.875}`
 * with exact mean `0.5`, the matching `±0.5`-texel bilinear 4-tap filter cancels
 * periodic jitter variance to zero across every upsampled screen pixel.
 */
export function evaluateShaftBayerJitter(tx: number, ty: number): number {
  const cx = Math.floor(tx) & 1
  const cy = Math.floor(ty) & 1
  const bayer = (cx * 2) ^ (cy * 3)
  return (bayer + 0.5) * 0.25
}

// The overview and zoom cameras stay front-on. Reconstruct the world ray
// from view Z, stopping at the first opaque hit or the water surface.
// Uses exact 2×2 Bayer sub-step strata paired with a ±0.5-texel bilinear box
// filter so linear-HDR volumetric shafts descend smoothly with zero striping.
const scatter = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(`
fn reefShafts(st: vec2f, viewZ: f32, eye: vec3f, inverseProjection: mat4x4f, t: f32, shaftSize: vec2f, cloudBand: vec4f) -> vec4f {
  let ray = normalize((inverseProjection * vec4f(st*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),1.0,1.0)).xyz);
  let start = max(0.0,(2.8-eye.z)/ray.z);
  let end = min(viewZ/ray.z,(-5.5-eye.z)/ray.z);
  let top = ${optics.surfaceY};
  let limit = select(1e6,(top-eye.y)/max(ray.y,0.001),ray.y>0.001);
  let hit = min(end,limit);
  if (hit <= start || viewZ <= -59.99) { return vec4f(0.0); }
  let steps = ${WEBGPU_SHAFT_RAYMARCH_STEPS};
  let stride = (hit-start)/f32(steps);
  // 2x2 Bayer strata cancel identically under the +/-0.5-texel bilinear tent filter.
  let cell = vec2u(floor(st * shaftSize)) & vec2u(1u);
  let bayer = f32((cell.x * 2u) ^ (cell.y * 3u));
  let jitter = (bayer + 0.5) * 0.25;
  let raySlope = normalize(vec2f(0.28,0.12)) * (0.11 / ${optics.sunDirection.y});
  var sum = 0.0;
  for (var i = 0; i < steps; i++) {
    let p = eye + ray * (start + (f32(i) + jitter) * stride);
    let panel = shaftFootprint(p);
    if (panel <= 0.001) { continue; }
    let depth = top - p.y;
    // Fan rays slightly outward from the nearest discrete overhead LED cluster.
    let nearestPanelX = select(0.0, select(-${WEBGPU_FIXTURE.spacing}, ${WEBGPU_FIXTURE.spacing}, p.x > 0.0), abs(p.x) > ${(WEBGPU_FIXTURE.spacing * 0.5).toFixed(3)});
    let fixtureFan = vec2f((p.x - nearestPanelX) * 0.14, (p.z - (${WEBGPU_FIXTURE.z})) * 0.07) * (depth / 4.2);
    let surf = p.xz - fixtureFan + raySlope * depth;
    let cd = (surf.x - cloudBand.x) / max(cloudBand.y, 0.5);
    let cloudAtten = mix(1.0, 0.22, clamp(exp(-cd * cd * 1.15) * cloudBand.z, 0.0, 1.0));
    let fade = exp(-depth*0.36) * smoothstep(-2.15,1.45,p.y) * smoothstep(0.03,0.42,depth) * cloudAtten;
    if (fade <= 0.001) { continue; }
    let wave = waveField(surf,t);
    let curtain = 0.34 + 0.66 * shaftNoise(vec2f(surf.x*2.6+t*0.05,p.y*0.24));
    let gate = smoothstep(-0.10,0.68,wave.w)*curtain;
    let beam = pow(beamPattern(surf,t),1.65) * (0.14 + 0.86*gate);
    sum += (beam * (${WEBGPU_SHAFT_PANEL_BEAM_GAIN.toFixed(1)} * panel) + ${WEBGPU_SHAFT_PANEL_CORE_GLOW.toFixed(3)} * panel) * fade * stride;
  }
  let attenuation = mix(1.0,smoothstep(start,start+2.6,hit)*0.40,smoothstep(-1.35,1.35,end-limit));
  // Output linear HDR volumetric scatter scaled for pre-ACES compositing.
  let light = (1.0-exp(-sum*${optics.shaftSoftClamp})) * attenuation * ${(optics.shaftRaymarchAlpha * WEBGPU_SHAFT_ALPHA_SCALE).toFixed(4)};
  return vec4f(vec3f(${WEBGPU_SHAFT_TINT_RGB.map(c => c.toFixed(2)).join(',')})*light,1.0);
}`, [beam, waveCode])

const cameraFinish = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(`
fn reefCameraFinish(col: vec3f, bgAvg: vec3f, edgeR: f32, edgeB: f32, dist: f32, st: vec2f, size: vec2f) -> vec3f {
  // Keep hero reef, corals, and swimming fish tack-sharp; apply subtle photographic
  // optical DoF roll-off only to the extreme near foreground edge and deep rear glass.
  let nearSoft = (1.0 - smoothstep(4.8, 5.95, dist)) * 0.24;
  let farSoft = smoothstep(10.1, 13.2, dist) * 0.36;
  let dofWeight = max(nearSoft, farSoft);
  var optical = mix(col, bgAvg, dofWeight);
  // Ultra-subtle low-iron thick-glass corner chromatic dispersion near frame outer corners.
  let centered = st - vec2f(0.5);
  let cornerMask = smoothstep(0.46, 0.72, length(centered)) * 0.42;
  optical = vec3f(
    mix(optical.r, edgeR, cornerMask),
    optical.g,
    mix(optical.b, edgeB, cornerMask),
  );
  // Fine organic photographic sensor micro-grain breaks up sterile digital gradients.
  let px = floor(st * size);
  let h = fract(sin(dot(px, vec2f(12.9898, 78.233))) * 43758.5453) - 0.5;
  let luma = dot(optical, vec3f(0.2126, 0.7152, 0.0722));
  let grainAmp = mix(0.0058, 0.0020, smoothstep(0.015, 0.26, luma));
  return max(optical + vec3f(h * grainAmp), vec3f(0.0));
}
`)
export function createWebGPULighting(
  renderer: WebGPURenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  photoperiod?: WebGPUPhotoperiodUniforms,
) {
  // Read depth from the main render. No second geometry pass or CPU readback.
  // One explicit scene draw keeps the color and depth consumers from
  // independently scheduling a pass when several fish load in the same RAF.
  const size = new Vector2()
  const depth = new DepthTexture(1, 1)
  const reef = new RenderTarget(1, 1, { type: HalfFloatType, depthTexture: depth, samples: renderer.samples })
  reef.texture.name = WEBGPU_MAIN_RENDER_TARGET_TAG
  const source = texture(reef.texture)
  const viewZ = perspectiveDepthToViewZ(texture(depth).r, uniform(camera.near), uniform(camera.far))
  const time = uniform(0)
  const shaftTargetSize = uniform(new Vector2(720, 450))
  const cloudBand = photoperiod ? photoperiod.weatherCloud : vec4(0, 2.75, 0, 0)
  const shafts = rtt(scatter(screenUV, viewZ, uniform(camera.position),
    uniform(camera.projectionMatrixInverse), time, shaftTargetSize, cloudBand), null, null, { depthBuffer: false })
  // A paused scene can still receive more than one redraw per frame.
  shafts.updateBeforeType = NodeUpdateType.RENDER
  let color = source.rgb
  if (renderer.samples === 0) {
    // Match the WebGL alternative's corner filter, in linear light here so
    // only one tone-map and sRGB conversion is needed per output pixel.
    const texel = vec2(1).div(screenSize)
    const x = vec2(texel.x,0), y = vec2(0,texel.y)
    const dx = source.sample(screenUV.sub(x)).rgb.add(source.sample(screenUV.add(x)).rgb).sub(color.mul(2))
    const dy = source.sample(screenUV.sub(y)).rgb.add(source.sample(screenUV.add(y)).rgb).sub(color.mul(2))
    const luma = vec3(.299,.587,.114)
    const corner = smoothstep(.003,.048,dot(dx,luma).mul(dot(dy,luma)))
    color = color.add(dx.add(dy).mul(corner.mul(.12)))
  }
  color = applyWebGPUDepthOptics(color, depth, camera.near, camera.far, photoperiod)
  const bgStep = vec2(1.8).div(screenSize)
  const bgAvg = source.sample(screenUV.add(vec2(bgStep.x, bgStep.y))).rgb
    .add(source.sample(screenUV.add(vec2(bgStep.x.negate(), bgStep.y))).rgb)
    .add(source.sample(screenUV.add(vec2(bgStep.x, bgStep.y.negate()))).rgb)
    .add(source.sample(screenUV.add(vec2(bgStep.x.negate(), bgStep.y.negate()))).rgb)
    .mul(0.25)
  const radialShift = screenUV.sub(vec2(0.5)).mul(vec2(1.35).div(screenSize))
  const edgeR = source.sample(screenUV.add(radialShift)).r
  const edgeB = source.sample(screenUV.sub(radialShift)).b
  color = cameraFinish(color, bgAvg, edgeR, edgeB, viewZ.negate(), screenUV, screenSize) as Node<'vec3'>
  const shaftTexel = vec2(WEBGPU_SHAFT_FILTER_OFFSET_TEXELS).div(shaftTargetSize)
  const smoothShafts = shafts.sample(screenUV.add(vec2(shaftTexel.x, shaftTexel.y))).rgb
    .add(shafts.sample(screenUV.add(vec2(shaftTexel.x.negate(), shaftTexel.y))).rgb)
    .add(shafts.sample(screenUV.add(vec2(shaftTexel.x, shaftTexel.y.negate()))).rgb)
    .add(shafts.sample(screenUV.add(vec2(shaftTexel.x.negate(), shaftTexel.y.negate()))).rgb)
    .mul(0.25)
    .mul(photoperiod ? photoperiod.shaftTintScale : vec3(1, 1, 1))
    .mul(photoperiod ? photoperiod.reefDaylight.mul(.20).add(1) : 1)
  const bloomPass = createWebGPUBloomPass(source.rgb)
  const image = renderOutput(vec4(color.add(smoothShafts).add(bloomPass.rgb), 1), renderer.toneMapping, renderer.outputColorSpace)
  const pipeline = new RenderPipeline(renderer, vec4(image.rgb, 1))
  pipeline.outputColorTransform = false
  // Keep the same HDR scene target on every tier. Switching the scene to
  // the canvas would rebuild the pipelines for all its materials. The
  // cheaper tiers only need the final tone mapping and color conversion.
  const direct = new RenderPipeline(renderer, vec4(source.rgb, 1))
  let lastWidth = 0
  let lastHeight = 0
  let lastScenePassMs = 0
  let lastPostPassMs = 0
  return {
    render(seconds: number, raymarch: boolean, measureTimings = false) {
      renderer.getDrawingBufferSize(size)
      if (size.x !== lastWidth || size.y !== lastHeight) {
        lastWidth = size.x
        lastHeight = size.y
        reef.setSize(size.x, size.y)
        const target = computeShaftTargetSize(size.x, size.y)
        shaftTargetSize.value.set(target.width, target.height)
        shafts.setResolutionScale(target.scale)
        bloomPass.setResolutionScale(computeWebGPUBloomResolutionScale(size.x))
      }
      const previous = renderer.getRenderTarget()
      const t0 = measureTimings ? performance.now() : 0
      try {
        renderer.setRenderTarget(reef)
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(previous)
      }
      const t1 = measureTimings ? performance.now() : 0
      if (!raymarch) {
        direct.render()
        if (measureTimings) {
          lastScenePassMs = Math.max(0, t1 - t0)
          lastPostPassMs = Math.max(0, performance.now() - t1)
        }
        return
      }
      time.value = seconds
      pipeline.render()
      if (measureTimings) {
        lastScenePassMs = Math.max(0, t1 - t0)
        lastPostPassMs = Math.max(0, performance.now() - t1)
      }
    },
    getPassTimings() {
      return { scenePassMs: lastScenePassMs, postPassMs: lastPostPassMs }
    },
    getBufferSizes() {
      const bright = (bloomPass as unknown as { _renderTargetBright?: { width: number; height: number } })._renderTargetBright
      return {
        depth: [reef.width, reef.height] as [number, number],
        shaft: [shafts.renderTarget?.width ?? 0, shafts.renderTarget?.height ?? 0] as [number, number],
        bloom: [bright?.width ?? 0, bright?.height ?? 0] as [number, number],
      }
    },
    dispose() {
      direct.dispose()
      pipeline.dispose()
      bloomPass.dispose()
      shafts.dispose()
      reef.dispose()
    },
  }
}
