import { DepthTexture, HalfFloatType, NodeUpdateType, RenderPipeline, RenderTarget, Vector2, type Node, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { dot, perspectiveDepthToViewZ, renderOutput, texture, rtt, screenSize, screenUV, smoothstep, uniform, vec2, vec3, vec4, wgsl, wgslFn } from 'three/tsl'
import { SHAFT_BEAM_CELL_M, SHAFT_WARP_STRENGTH } from './light-shafts'
import { WEBGPU_FIXTURE, shaftFootprintShader } from './webgpu-fixture'
import { waveCode } from './webgpu-water'
import { createWebGPUBloomPass } from './webgpu-bloom'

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

// The overview and zoom cameras stay front-on. Reconstruct the world ray
// from view Z, stopping at the first opaque hit or the water surface.
const scatter = wgslFn<[Node, Node, Node, Node, Node]>(`
fn reefShafts(st: vec2f, viewZ: f32, eye: vec3f, inverseProjection: mat4x4f, t: f32) -> vec4f {
  let ray = normalize((inverseProjection * vec4f(st*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),1.0,1.0)).xyz);
  let start = max(0.0,(2.8-eye.z)/ray.z);
  let end = min(viewZ/ray.z,(-5.5-eye.z)/ray.z);
  let top = ${optics.surfaceY};
  let limit = select(1e6,(top-eye.y)/max(ray.y,0.001),ray.y>0.001);
  let hit = min(end,limit);
  if (hit <= start || viewZ <= -59.99) { return vec4f(0.0); }
  let steps = ${optics.shaftRaymarchSteps};
  let stride = (hit-start)/f32(steps);
  var sum = 0.0;
  for (var i = 0; i < steps; i++) {
    let p = eye + ray * (start + (f32(i)+0.5)*stride);
    let depth = top - p.y;
    let surf = p.xz + normalize(vec2f(0.34,0.14)) * depth * (0.10 / ${optics.sunDirection.y});
    let wave = waveField(surf,t);
    let curtain = 0.45 + 0.55 * shaftNoise(vec2f(surf.x*4.8+t*0.06,p.y*0.28));
    let gate = smoothstep(-0.22,0.68,wave.w)*curtain;
    let fade = exp(-depth*0.26) * smoothstep(-2.35,1.35,p.y) * smoothstep(0.04,0.72,depth);
    let panel = shaftFootprint(p);
    let beam = pow(beamPattern(surf,t),1.6) * (0.08 + 0.92*gate);
    sum += (beam * (0.23 + 2.9*panel) + 0.067*panel) * fade * stride;
  }
  let attenuation = mix(1.0,smoothstep(start,start+2.8,hit)*0.35,smoothstep(-1.35,1.35,end-limit));
  let light = (1.0-exp(-sum*${optics.shaftSoftClamp})) * attenuation * ${optics.shaftRaymarchAlpha};
  return vec4f(vec3f(0.18,0.72,1.0)*light,1.0);
}`, [beam, waveCode])

export function createWebGPULighting(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera) {
  // Read depth from the main render. No second geometry pass or CPU readback.
  // One explicit scene draw keeps the color and depth consumers from
  // independently scheduling a pass when several fish load in the same RAF.
  const size = new Vector2()
  const depth = new DepthTexture(1, 1)
  const reef = new RenderTarget(1, 1, { type: HalfFloatType, depthTexture: depth, samples: renderer.samples })
  const source = texture(reef.texture)
  const viewZ = perspectiveDepthToViewZ(texture(depth).r, uniform(camera.near), uniform(camera.far))
  const time = uniform(0)
  const shafts = rtt(scatter(screenUV, viewZ, uniform(camera.position),
    uniform(camera.projectionMatrixInverse), time), null, null, { depthBuffer: false })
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
  const bloomPass = createWebGPUBloomPass(source.rgb)
  const image = renderOutput(vec4(color.add(bloomPass.rgb), 1), renderer.toneMapping, renderer.outputColorSpace)
  const pipeline = new RenderPipeline(renderer,vec4(image.rgb.add(shafts.rgb),1))
  pipeline.outputColorTransform = false
  return {
    render(seconds: number) {
      renderer.getDrawingBufferSize(size)
      reef.setSize(size.x, size.y)
      const previous = renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(reef)
        renderer.render(scene, camera)
      } finally {
        renderer.setRenderTarget(previous)
      }
      time.value = seconds
      shafts.setResolutionScale(Math.min(.5,720/Math.max(1,size.x)))
      pipeline.render()
    },
    getBufferSizes() {
      return {
        depth: [reef.width, reef.height],
        shaft: [shafts.renderTarget?.width ?? 0, shafts.renderTarget?.height ?? 0],
      }
    },
    dispose() {
      pipeline.dispose()
      bloomPass.dispose()
      shafts.dispose()
      reef.dispose()
    },
  }
}
