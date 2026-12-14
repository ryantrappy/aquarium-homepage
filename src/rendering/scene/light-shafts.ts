import * as THREE from 'three'
import { SURFACE_WAVE_GLSL } from './surface-waves'
import { DEFAULT_AQUARIUM_OPTICS_CONFIG } from './underwater-optics'

/**
 * Screen-space raymarched light shafts (AQ-98 / AQ-86, High tier only).
 *
 * Architecture (PolyFish's proven overlay design, adapted to this tank):
 * (a) a depth-only pre-pass captures the scene depth buffer (colour
 * discarded — the pre-pass render target's colour is never read);
 * (b) the scene renders normally, straight to canvas — scene colours
 * never pass through an intermediate buffer, so there is no
 * sRGB/HalfFloat round-trip darkening the whole picture;
 * (c) a fullscreen quad renders ONLY the god-ray light contribution
 * with AdditiveBlending, at half resolution, upscaled by bilinear
 * filtering. Shafts are low-frequency light; half-res is visually
 * lossless and roughly quarters the cost.
 *
 * Occlusion is free: the march runs along each view ray from the
 * camera until the depth buffer says geometry was hit, so shafts stop
 * at rock and fish instead of passing through them (the flat plane's
 * single most fake behaviour).
 *
 * Beam pattern: inverted Voronoi F1 (cell CENTRES bright = thick soft
 * columns), NOT F2-F1 (cell edges bright = the lacy caustic web — that
 * mistake makes shafts read as caustic intersections). Two octaves of
 * domain warping break the grid regularity; cell centres are static in
 * time (beam roots stay anchored at the surface) while the warp drifts
 * slowly. Surface coupling: the pattern is sampled in a coordinate
 * space tilted along the sun direction and offset by the shared wave
 * field — each sample's intensity is modulated by the focus term at
 * the ray's surface intersection, so surface motion drives the light
 * filtering. Banding is broken by per-pixel interleaved-gradient-noise
 * dithering on the ray start, a view-angle fade, and an exponential
 * soft-clamp so overlapping beams blend instead of spiking.
 *
 * Tier gating lives in runtime-quality.ts (`shaftModeForTier`): High =
 * this pass, Balanced = the upgraded shaft plane, Low = plane at half
 * alpha. This pass costs ~0 on Balanced/Low — it is never constructed
 * there. If the raymarch misses the frame budget on real hardware, cut
 * steps/resolution or demote it to High-only — never move the budget.
 * Real-hardware frame times cannot be measured under SwiftShader
 * (software rasterization); that measurement is still owed.
 */

/** Beam cell size in surface-footpoint metres (one Voronoi cell). */
export const SHAFT_BEAM_CELL_M = 1.4
/** Domain-warp strength in beam-pattern UV units. */
export const SHAFT_WARP_STRENGTH = 0.35
/** Exponential depth fade per metre below the surface. */
export const SHAFT_DEPTH_FADE_PER_M = 0.55

function fract(x: number): number {
  return x - Math.floor(x)
}

function hash21(x: number, y: number): number {
  const px = fract(x * 123.34)
  const py = fract(y * 456.21)
  const d = px * (px + 45.32) + py * (py + 45.32)
  return fract(px * py + d)
}

function hash22(ix: number, iy: number): { x: number; y: number } {
  return { x: hash21(ix, iy), y: hash21(ix + 57.31, iy + 19.17) }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = smoothstep(0, 1, fx)
  const sy = smoothstep(0, 1, fy)
  const a = hash21(ix, iy)
  const b = hash21(ix + 1, iy)
  const c = hash21(ix, iy + 1)
  const d = hash21(ix + 1, iy + 1)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

/** Distance to the nearest Voronoi feature point (F1) in cell units. */
export function evaluateVoronoiF1(u: number, v: number): number {
  const cx = Math.floor(u)
  const cy = Math.floor(v)
  let f1 = Infinity
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const nx = cx + dx
      const ny = cy + dy
      const fp = hash22(nx, ny)
      const px = nx + fp.x
      const py = ny + fp.y
      f1 = Math.min(f1, Math.hypot(u - px, v - py))
    }
  }
  return f1
}

/**
 * Beam-pattern intensity in [0, 1] at beam-plane coords (u, v) in
 * metres and time `t` (seconds, frozen at 0 on pause/reduced-motion).
 * Inverted-Voronoi-F1 columns with two octaves of domain warp; the
 * warp drifts slowly with time while the cell centres stay anchored.
 * Pure TS mirror of `shaftBeamPattern` in `SHAFT_BEAM_GLSL` below.
 */
export function evaluateShaftBeamPattern(
  u: number,
  v: number,
  timeSeconds: number,
  options?: { paused?: boolean; reducedMotion?: boolean },
): number {
  if (!Number.isFinite(u) || !Number.isFinite(v)) return 0
  const t = options?.paused || options?.reducedMotion || !Number.isFinite(timeSeconds) ? 0 : timeSeconds % 3600
  const cu = u / SHAFT_BEAM_CELL_M
  const cv = v / SHAFT_BEAM_CELL_M
  // Two octaves of domain warp, drifting slowly with the shared clock.
  const w1 = valueNoise(cu * 0.5 + t * 0.021, cv * 0.5 - t * 0.017)
  const w2 = valueNoise(cu * 1.1 - t * 0.013, cv * 1.1 + t * 0.019)
  const warpU = (w1 - 0.5) * 2 * SHAFT_WARP_STRENGTH + (w2 - 0.5) * SHAFT_WARP_STRENGTH
  const warpV = (valueNoise(cu * 0.5 - t * 0.015, cv * 0.5 + t * 0.023) - 0.5) * 2 * SHAFT_WARP_STRENGTH
  const f1 = evaluateVoronoiF1(cu + warpU, cv + warpV)
  // Cell centres bright (f1 ≈ 0), fading out by f1 ≈ 0.6 cell units.
  return 1 - smoothstep(0.05, 0.6, f1)
}

/** GLSL mirror of the beam pattern above (same hash/noise/Voronoi). */
export const SHAFT_BEAM_GLSL = `// Raymarched shaft beam pattern (light-shafts.ts): inverted-Voronoi-F1
// columns with 2-octave domain warp. TS mirror: evaluateShaftBeamPattern.
float shaftHash21(vec2 p) {
  vec2 q = fract(p * vec2(123.34, 456.21));
  float d = q.x * (q.x + 45.32) + q.y * (q.y + 45.32);
  return fract(q.x * q.y + d);
}
vec2 shaftHash22(vec2 p) {
  return vec2(shaftHash21(p), shaftHash21(p + vec2(57.31, 19.17)));
}
float shaftValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 s = f * f * (3.0 - 2.0 * f);
  float a = shaftHash21(i);
  float b = shaftHash21(i + vec2(1.0, 0.0));
  float c = shaftHash21(i + vec2(0.0, 1.0));
  float d = shaftHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
}
float shaftVoronoiF1(vec2 p) {
  vec2 c = floor(p);
  float f1 = 8.0;
  for (int dx = -1; dx <= 1; dx++) {
    for (int dy = -1; dy <= 1; dy++) {
      vec2 n = c + vec2(float(dx), float(dy));
      vec2 fp = n + shaftHash22(n);
      f1 = min(f1, distance(p, fp));
    }
  }
  return f1;
}
float shaftBeamPattern(vec2 p, float t) {
  vec2 c = p / ${SHAFT_BEAM_CELL_M.toFixed(2)};
  float w1 = shaftValueNoise(c * 0.5 + vec2(t * 0.021, -t * 0.017));
  float w2 = shaftValueNoise(c * 1.1 + vec2(-t * 0.013, t * 0.019));
  float w3 = shaftValueNoise(c * 0.5 + vec2(-t * 0.015, t * 0.023));
  vec2 warp = vec2((w1 - 0.5) * 2.0 * ${SHAFT_WARP_STRENGTH.toFixed(2)} + (w2 - 0.5) * ${SHAFT_WARP_STRENGTH.toFixed(2)}, (w3 - 0.5) * 2.0 * ${SHAFT_WARP_STRENGTH.toFixed(2)});
  float f1 = shaftVoronoiF1(c + warp);
  return 1.0 - smoothstep(0.05, 0.6, f1);
}
`

export type RaymarchedShaftPassOptions = {
  /** Objects that must NOT write depth in the pre-pass (transparent /
   * non-occluding: water surface, shaft/haze planes, particles). */
  nonOccluders?: THREE.Object3D[]
  steps?: number
  renderScale?: number
  softClamp?: number
  /** Maximum horizontal resolution of the depth pre-pass target (CSS-pixel cap so DPR=2 doesn't 4x depth/shaft cost). */
  maxDepthWidth?: number
}

const DEFAULT_MAX_DEPTH_WIDTH = 1440

/**
 * The raymarched shaft pass. Constructed lazily on the High tier only;
 * `renderDepth` runs before the main scene render, `renderShafts`
 * after it. All time uniforms freeze at 0 when paused / reduced-motion
 * / hidden, exactly like the caustic and shaft-plane channels.
 *
 * If construction or any render throws (e.g. no depth-texture support),
 * the caller must catch, dispose, and fall back to the shaft plane —
 * the pass must never fail the aquarium.
 */
export class RaymarchedShaftPass {
  private renderer: THREE.WebGLRenderer
  private nonOccluders: THREE.Object3D[]
  private steps: number
  private renderScale: number
  private softClamp: number
  private maxDepthWidth: number
  private depthMaterial: THREE.MeshDepthMaterial
  private depthTarget: THREE.WebGLRenderTarget
  private shaftTarget: THREE.WebGLRenderTarget
  private reefDepth?: THREE.WebGLRenderTarget
  private reefScene = new THREE.Scene()
  private previousView = new THREE.Matrix4()
  private currentView = new THREE.Matrix4()
  private reefDepthValid = false
  private quadScene = new THREE.Scene()
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private copyScene = new THREE.Scene()
  private uniforms: Record<string, THREE.IUniform>
  private copyUniforms: Record<string, THREE.IUniform>
  private width = 1
  private height = 1
  private disposed = false

  constructor(renderer: THREE.WebGLRenderer, options: RaymarchedShaftPassOptions = {}) {
    this.renderer = renderer
    const cfg = DEFAULT_AQUARIUM_OPTICS_CONFIG
    this.nonOccluders = options.nonOccluders ?? []
    this.steps = options.steps ?? cfg.shaftRaymarchSteps
    this.renderScale = options.renderScale ?? cfg.shaftRenderScale
    this.softClamp = options.softClamp ?? cfg.shaftSoftClamp
    this.maxDepthWidth = Math.max(1, Math.floor(options.maxDepthWidth ?? DEFAULT_MAX_DEPTH_WIDTH))
    // Depth-only pre-pass: we only ever sample depthTarget.depthTexture, so disable color writes
    // to skip RGBA depth-packing fragment math and color-attachment bandwidth (AQ-118).
    this.depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking })
    this.depthMaterial.colorWrite = false
    const size = renderer.getDrawingBufferSize(new THREE.Vector2())
    const [dw, dh] = this.computeDepthSize(size.x, size.y)
    this.width = dw
    this.height = dh
    const sw = Math.max(1, Math.floor(this.width * this.renderScale))
    const sh = Math.max(1, Math.floor(this.height * this.renderScale))
    // CSS-resolution depth pre-pass prevents 2x2 coarse depth texels from bleeding light shafts across fish edges
    // while avoiding 4x DPR=2 depth/raymarch fragment blowup.
    this.depthTarget = new THREE.WebGLRenderTarget(this.width, this.height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(this.width, this.height, THREE.UnsignedIntType),
    })
    this.shaftTarget = new THREE.WebGLRenderTarget(sw, sh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    })
    this.uniforms = {
      tDepth: { value: this.depthTarget.depthTexture },
      tReefDepth: { value: this.depthTarget.depthTexture },
      uDepthTexelSize: { value: new THREE.Vector2(1 / this.width, 1 / this.height) },
      uTime: { value: 0 },
      uSteps: { value: this.steps },
      uSoftClamp: { value: this.softClamp },
      uProjInv: { value: new THREE.Matrix4() },
      uViewInv: { value: new THREE.Matrix4() },
      uCameraPos: { value: new THREE.Vector3() },
      uSunDir: { value: new THREE.Vector3(cfg.sunDirection.x, cfg.sunDirection.y, cfg.sunDirection.z) },
      uSurfaceY: { value: cfg.surfaceY },
      uAlpha: { value: cfg.shaftRaymarchAlpha },
    }
    const shaftMaterial = new THREE.ShaderMaterial({
      // The shader already writes radiance weighted by light. Store it
      // directly; alpha blending here would attenuate faint beams twice.
      blending: THREE.NoBlending,
      depthWrite: false,
      depthTest: false,
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDepth;
        uniform sampler2D tReefDepth;
        // Standard perspective depth increases away from the camera. Take
        // the nearer surface at each tap before the existing border filter.
        float sceneDepth(vec2 uv) {
          return min(texture2D(tDepth, uv).x, texture2D(tReefDepth, uv).x);
        }
        uniform vec2 uDepthTexelSize;
        uniform float uTime;
        uniform int uSteps;
        uniform float uSoftClamp;
        uniform mat4 uProjInv;
        uniform mat4 uViewInv;
        uniform vec3 uCameraPos;
        uniform vec3 uSunDir;
        uniform float uSurfaceY;
        uniform float uAlpha;
        varying vec2 vUv;
        ${SURFACE_WAVE_GLSL}
        ${SHAFT_BEAM_GLSL}
        void main() {
          vec2 halfPx = uDepthTexelSize * 0.5;
          float d00 = sceneDepth(vUv - halfPx);
          float d10 = sceneDepth(vUv + vec2(halfPx.x, -halfPx.y));
          float d01 = sceneDepth(vUv + vec2(-halfPx.x, halfPx.y));
          float d11 = sceneDepth(vUv + halfPx);
          // Conservative minimum depth over the 2x2 neighborhood stops shafts AT foreground fish borders.
          float depth = min(min(d00, d10), min(d01, d11));
          if (depth >= 1.0) { gl_FragColor = vec4(0.0); return; }
          vec4 ndc = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
          vec4 viewPos = uProjInv * ndc;
          viewPos /= viewPos.w;
          vec3 worldPos = (uViewInv * viewPos).xyz;
          vec3 rayDir = normalize(worldPos - uCameraPos);
          // The overview/zoom camera stays in front of z=2.8. March only
          // water behind that front glass, never the air before the tank.
          float rayZ = min(rayDir.z, -0.0001);
          float entryT = max(0.0, (2.8 - uCameraPos.z) / rayZ);
          float exitT = min(length(worldPos - uCameraPos), (-5.5 - uCameraPos.z) / rayZ);
          // Stop marching at the underside water surface plane so additive rays never wash out surface ripples/reflections.
          float surfaceHitT = rayDir.y > 0.001 ? (uSurfaceY - uCameraPos.y) / rayDir.y : 1e6;
          // Fade across the waterline instead of switching the entire column
          // abruptly when the last depth sample crosses the surface.
          float surfaceBlend = smoothstep(-1.35, 1.35, exitT - surfaceHitT);
          exitT = min(exitT, surfaceHitT);
          if (exitT <= entryT) { gl_FragColor = vec4(0.0); return; }
          float rayLen = exitT - entryT;
          // View-angle fade: beams read from the side, not when looking
          // straight up the beam axis (where step banding would show).
          float axisFade = 1.0 - smoothstep(0.75, 0.95, abs(dot(rayDir, uSunDir)));
          float stepLen = rayLen / float(uSteps);
          float accum = 0.0;
          vec2 slantDir = normalize(vec2(0.34, 0.14));
          for (int i = 0; i < 32; i++) {
            if (i >= uSteps) break;
            // Sample the middle of each step without imprinting screen-space noise.
            float t = entryT + (float(i) + 0.5) * stepLen;
            vec3 p = uCameraPos + rayDir * t;
            if (p.y > uSurfaceY || p.y < -2.8) continue;
            // Diagonal top-right-to-bottom-left reef sun slant projected back to surface.
            float dist = (uSurfaceY - p.y) / max(uSunDir.y, 0.2);
            vec2 surf = p.xz + slantDir * dist * 0.30;
            float focus = surfaceWaveFocus(surf, uTime);
            float beam = pow(shaftBeamPattern(surf, uTime), 1.60);
            float curtainStriation = 0.45 + 0.55 * shaftValueNoise(vec2(surf.x * 4.8 + uTime * 0.06, p.y * 0.28));
            float rippleGate = smoothstep(-0.22, 0.68, focus) * curtainStriation;
            // Keep shafts emerging smoothly below the surface meniscus so the dark-room water ceiling stays crisp.
            float belowSurfaceFade = smoothstep(0.04, 0.72, uSurfaceY - p.y);
            float depthFade = exp(-max(uSurfaceY - p.y, 0.0) * 0.26) * smoothstep(-2.35, 1.35, p.y) * belowSurfaceFade;
            accum += beam * (0.08 + 0.92 * rippleGate) * depthFade * stepLen * 0.85;
          }
          float surfaceAtten = mix(1.0, smoothstep(entryT, entryT + 2.8, exitT) * 0.35, surfaceBlend);
          float light = (1.0 - exp(-accum * uSoftClamp)) * axisFade * surfaceAtten * uAlpha;
          gl_FragColor = vec4(vec3(0.18, 0.72, 1.0) * light, light);
        }`,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shaftMaterial)
    quad.frustumCulled = false
    this.quadScene.add(quad)
    this.copyUniforms = { tShaft: { value: this.shaftTarget.texture } }
    const copyMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      premultipliedAlpha: true,
      uniforms: this.copyUniforms,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tShaft;
        varying vec2 vUv;
        void main() { gl_FragColor = texture2D(tShaft, vUv); }`,
    })
    const copyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMaterial)
    copyQuad.frustumCulled = false
    this.copyScene.add(copyQuad)
  }

  private computeDepthSize(width: number, height: number): [number, number] {
    const w = Math.max(1, Math.floor(width))
    const h = Math.max(1, Math.floor(height))
    if (w <= this.maxDepthWidth) return [w, h]
    const scale = this.maxDepthWidth / w
    return [this.maxDepthWidth, Math.max(1, Math.round(h * scale))]
  }

  setSize(width: number, height: number): void {
    const [dw, dh] = this.computeDepthSize(width, height)
    this.width = dw
    this.height = dh
    const sw = Math.max(1, Math.floor(this.width * this.renderScale))
    const sh = Math.max(1, Math.floor(this.height * this.renderScale))
    if (dw !== this.depthTarget.width || dh !== this.depthTarget.height) this.invalidateDepth()
    this.reefDepth?.setSize(dw, dh)
    this.depthTarget.setSize(this.width, this.height)
    this.shaftTarget.setSize(sw, sh)
    ;(this.uniforms.uDepthTexelSize.value as THREE.Vector2).set(1 / this.width, 1 / this.height)
  }

  /** Frozen time (0 on pause / reduced-motion / hidden) + camera matrices. */
  update(timeSeconds: number, camera: THREE.Camera, paused = false, reducedMotion = false): void {
    this.uniforms.uTime.value =
      paused || reducedMotion || !Number.isFinite(timeSeconds) ? 0 : timeSeconds % 3600
    this.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse)
    this.uniforms.uViewInv.value.copy(camera.matrixWorld)
    this.uniforms.uCameraPos.value.setFromMatrixPosition(camera.matrixWorld)
  }

  invalidateDepth(): void {
    this.reefDepthValid = false
  }

  // Reuse only the unlit silhouettes of explicitly rigid reef meshes. The
  // original meshes still receive animated light and shadows in the main pass.
  // A moving camera uses the original combined pass until the view settles.
  private prepareReefDepth(scene: THREE.Scene, camera: THREE.Camera, hide: (object: THREE.Object3D) => void): void {
    this.uniforms.tReefDepth.value = this.depthTarget.depthTexture
    camera.updateWorldMatrix(true, false)
    this.currentView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!this.previousView.equals(this.currentView)) {
      this.previousView.copy(this.currentView)
      this.invalidateDepth()
      return
    }

    let count = 0
    scene.traverseVisible(object => {
      if (!(object instanceof THREE.Mesh) || !object.userData.shaftStaticOccluder
        || object.children.length || !object.layers.test(camera.layers)) return
      object.updateWorldMatrix(true, false)
      // Lightweight depth proxies share the original geometry. The background
      // stays empty so uncovered pixels clear to the far plane.
      let proxy = this.reefScene.children[count++] as THREE.Mesh | undefined
      if (!proxy) {
        proxy = new THREE.Mesh(object.geometry, this.depthMaterial)
        proxy.matrixAutoUpdate = false
        this.reefScene.add(proxy)
        this.invalidateDepth()
      }
      if (proxy.geometry !== object.geometry || !proxy.matrix.equals(object.matrixWorld)) {
        proxy.geometry = object.geometry
        proxy.matrix.copy(object.matrixWorld)
        proxy.matrixWorldNeedsUpdate = true
        this.invalidateDepth()
      }
      proxy.layers.mask = object.layers.mask
      hide(object)
    })
    while (this.reefScene.children.length > count) {
      this.reefScene.remove(this.reefScene.children[count]!)
      this.invalidateDepth()
    }
    if (!count) return
    this.reefDepth ??= this.depthTarget.clone()
    if (!this.reefDepthValid) {
      this.renderer.setRenderTarget(this.reefDepth)
      this.renderer.render(this.reefScene, camera)
      this.reefDepthValid = true
    }
    this.uniforms.tReefDepth.value = this.reefDepth.depthTexture
  }

  /** Depth-only pre-pass: occluders only, colour discarded. */
  renderDepth(scene: THREE.Scene, camera: THREE.Camera): void {
    const hidden: THREE.Object3D[] = []
    const hide = (object: THREE.Object3D) => {
      if (object.visible) {
        object.visible = false
        hidden.push(object)
      }
    }
    for (const object of this.nonOccluders) hide(object)
    // Also exclude dynamic non-occluders (e.g. alpha-masked 2D fallback sprites and
    // transparent depthWrite=false pectoral fin sub-primitives) so scene.overrideMaterial
    // never stamps opaque bounding-box rectangles into the god-ray depth buffer (AQ-116).
    scene.traverse(object => {
      if (!object.visible) return
      if (object.userData?.shaftNonOccluder) {
        hide(object)
        return
      }
      if (object instanceof THREE.Mesh) {
        const mats = Array.isArray(object.material) ? object.material : [object.material]
        if (mats.length > 0 && mats.every(m => Boolean(m && m.transparent && !m.depthWrite))) {
          hide(object)
        }
      }
    })
    const previousOverride = scene.overrideMaterial
    const previousTarget = this.renderer.getRenderTarget()
    const shadowMap = (this.renderer as { shadowMap?: { autoUpdate: boolean; needsUpdate: boolean } }).shadowMap
    const previousShadowAutoUpdate = shadowMap?.autoUpdate ?? false
    const previousShadowNeedsUpdate = shadowMap?.needsUpdate ?? false
    try {
      // Never trigger a duplicate 2048x2048 VSM shadow map render during the depth-only pre-pass (AQ-118).
      if (shadowMap) {
        shadowMap.autoUpdate = false
        shadowMap.needsUpdate = false
      }
      this.prepareReefDepth(scene, camera, hide)
      scene.overrideMaterial = this.depthMaterial
      this.renderer.setRenderTarget(this.depthTarget)
      this.renderer.render(scene, camera)
    } finally {
      if (shadowMap) {
        shadowMap.autoUpdate = previousShadowAutoUpdate
        shadowMap.needsUpdate = previousShadowNeedsUpdate
      }
      this.renderer.setRenderTarget(previousTarget)
      scene.overrideMaterial = previousOverride
      for (const object of hidden) object.visible = true
    }
  }

  /** Half-res raymarch quad, then an additive fullscreen copy to canvas.
   * The copy render must NOT auto-clear: `renderer.render` clears the
   * current target by default, and clearing the canvas here would wipe
   * the scene the main render just drew, leaving only the additive
   * shafts on black. */
  renderShafts(composite?: (renderer: THREE.WebGLRenderer, shafts: THREE.Texture) => boolean): void {
    const previousTarget = this.renderer.getRenderTarget()
    const autoClear = this.renderer.autoClear
    try {
      this.renderer.setRenderTarget(this.shaftTarget)
      this.renderer.render(this.quadScene, this.quadCamera)
      this.renderer.setRenderTarget(previousTarget)
      // A screen filter can add the shaft texture during its own draw.
      // Offscreen consumers and failed filters still need the additive copy.
      if (!previousTarget && composite?.(this.renderer, this.shaftTarget.texture)) return
      this.renderer.autoClear = false
      this.renderer.render(this.copyScene, this.quadCamera)
    } finally {
      this.renderer.setRenderTarget(previousTarget)
      this.renderer.autoClear = autoClear
    }
  }

  getBufferSizes(): { depth: [number, number]; shaft: [number, number] } {
    return {
      depth: [this.depthTarget.width, this.depthTarget.height],
      shaft: [this.shaftTarget.width, this.shaftTarget.height],
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.reefScene.clear()
    this.reefDepth?.dispose()
    this.depthTarget.dispose()
    this.shaftTarget.dispose()
    this.depthMaterial.dispose()
    this.quadScene.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        ;(object.material as THREE.Material).dispose()
      }
    })
    this.copyScene.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        ;(object.material as THREE.Material).dispose()
      }
    })
  }
}

/**
 * View-dot-normal soft edge fade for volumetric god ray cones (AQ-98 AC #2):
 * `clamp(dot(viewDirection, normal), 0.0, 1.0)` raised to a soft falloff exponent
 * so light rays vanish smoothly at grazing angles or as the camera orbits,
 * eliminating hard polygon boundaries.
 */
export function evaluateGodRayEdgeFade(
  viewDirection: Readonly<{ x: number; y: number; z: number }>,
  normal: Readonly<{ x: number; y: number; z: number }>,
): number {
  const vLen = Math.hypot(viewDirection.x, viewDirection.y, viewDirection.z)
  const nLen = Math.hypot(normal.x, normal.y, normal.z)
  if (vLen <= 1e-9 || nLen <= 1e-9) return 0
  const dot =
    (viewDirection.x / vLen) * (normal.x / nLen) +
    (viewDirection.y / vLen) * (normal.y / nLen) +
    (viewDirection.z / vLen) * (normal.z / nLen)
  const clamped = Math.min(1, Math.max(0, dot))
  return Math.pow(clamped, 1.5)
}

/**
 * Upward-angled / vertical-scale camera framing (AQ-98 AC #3):
 * Positions the camera slightly lower in the water column with a gentle upward
 * tilt and a 45°–50° vertical FOV band so the left NSA pinnacle reads with
 * towering vertical scale while keeping the camera well in front of the
 * foreground fish volume (`z <= 2.8`).
 */
export const VERIFIED_PINNACLE_CAMERA_FRAMING = Object.freeze({
  fovDeg: 46,
  minFovDeg: 45,
  maxFovDeg: 50,
  position: Object.freeze({ x: 0, y: 0.08, z: 9.0 }),
  lookAt: Object.freeze({ x: 0, y: 0.24, z: 0.0 }),
  upwardTiltRad: Math.atan2(0.24 - 0.08, 9.0),
  foregroundFishMaxZ: 2.8,
})

/**
 * Constructs 4–5 volumetric god-ray cone/cylinder meshes descending from the
 * top water surface with scrolling noise, `THREE.AdditiveBlending`,
 * `depthWrite: false`, and view-dot-normal edge fade (AQ-98 AC #1, #2, #4).
 */
export function createVolumetricGodRayCones(requestedCount = 5): {
  group: THREE.Group
  cones: THREE.Mesh[]
  uniforms: { uTime: { value: number }; uAlpha: { value: number } }
  update(timeSeconds: number, options?: { paused?: boolean; reducedMotion?: boolean; hidden?: boolean }): void
  dispose(): void
} {
  const count = Math.min(5, Math.max(4, Math.round(Number.isFinite(requestedCount) ? requestedCount : 5)))
  const cfg = DEFAULT_AQUARIUM_OPTICS_CONFIG
  const uniforms = {
    uTime: { value: 0 },
    uAlpha: { value: cfg.lightShaftMaxAlpha },
  }
  const group = new THREE.Group()
  group.name = 'Volumetric_God_Ray_Cones'
  const cones: THREE.Mesh[] = []

  const xPositions = [-2.4, -1.1, 0.15, 1.35, 2.55].slice(0, count)
  for (let i = 0; i < count; i++) {
    const topRadius = 0.28 + (i % 2) * 0.08
    const bottomRadius = 0.72 + (i % 3) * 0.14
    const height = 4.6 + (i === 2 ? 0.6 : 0.0)
    const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 24, 1, true)
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vConeUv;
        void main() {
          vConeUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uAlpha;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec2 vConeUv;
        ${SHAFT_BEAM_GLSL}
        void main() {
          vec3 viewDirection = normalize(cameraPosition - vWorldPos);
          vec3 faceNormal = gl_FrontFacing ? normalize(vWorldNormal) : -normalize(vWorldNormal);
          float edgeFade = pow(clamp(dot(viewDirection, faceNormal), 0.0, 1.0), 1.5);
          float verticalFade = smoothstep(0.0, 0.85, vConeUv.y) * (1.0 - smoothstep(0.88, 1.0, vConeUv.y));
          float noise = 0.65 + 0.35 * shaftValueNoise(vec2(vConeUv.x * 4.0 + uTime * 0.04, vConeUv.y * 2.5 - uTime * 0.06));
          float alpha = edgeFade * verticalFade * noise * uAlpha;
          gl_FragColor = vec4(vec3(0.55, 0.82, 0.96) * alpha, alpha);
        }
      `,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.name = `God_Ray_Cone_${i + 1}`
    mesh.position.set(xPositions[i]!, cfg.surfaceY - height * 0.48, -1.6 - (i % 2) * 0.35)
    mesh.rotation.z = -0.18 + (i - 2) * 0.03
    mesh.rotation.x = 0.08
    mesh.raycast = () => {}
    group.add(mesh)
    cones.push(mesh)
  }

  return {
    group,
    cones,
    uniforms,
    update(timeSeconds: number, options?: { paused?: boolean; reducedMotion?: boolean; hidden?: boolean }) {
      const frozen = Boolean(options?.paused || options?.reducedMotion || options?.hidden || !Number.isFinite(timeSeconds))
      uniforms.uTime.value = frozen ? 0 : timeSeconds % 3600
    },
    dispose() {
      for (const cone of cones) {
        cone.geometry.dispose()
        ;(cone.material as THREE.Material).dispose()
      }
    },
  }
}

