import {
  PointsNodeMaterial,
  type DataTexture,
  type Node,
  type PointsMaterial,
} from 'three/webgpu'
import {
  attribute,
  clamp,
  dot,
  exp,
  float,
  fract,
  instanceIndex,
  max,
  mix,
  modelWorldMatrix,
  normalize,
  sin,
  smoothstep,
  sqrt,
  uv,
  vec3,
  vec4,
} from 'three/tsl'

export type WebGPUParticleKind = 'bubble' | 'mote'
export type WebGPUPlumeParticleKind = 'plume-bubble' | 'plume-mote'

export type WebGPUParticleNocturnalOptions = Readonly<{
  fluorescenceGain?: Node<'float'>
  timeNode?: Node<'float'>
}>

/**
 * Pure TypeScript reference for nocturnal bioluminescent reef plankton pulse
 * intensity in `[0, 1]` (AQ-235). Strictly `0` during Daylight (`fluorescenceGain <= 0`)
 * and Rio Negro blackwater, and smoothly staggered per particle in Actinic Night.
 */
export function evaluateNocturnalBioluminescencePulse(
  seedHash: number,
  timeSeconds: number,
  fluorescenceGain: number,
): number {
  if (!Number.isFinite(seedHash) || !Number.isFinite(timeSeconds) || !Number.isFinite(fluorescenceGain)) {
    return 0
  }
  const h = Math.max(0, Math.min(1, seedHash))
  const t = (Math.max(0, Math.min(1, fluorescenceGain)) - 0.18) / (1.0 - 0.18)
  const clampedGate = Math.max(0, Math.min(1, t))
  const bioGate = clampedGate * clampedGate * (3 - 2 * clampedGate)
  if (bioGate <= 0) return 0
  const freq = 0.45 + (1.15 - 0.45) * h
  const phase = h * 25.1327
  const wave = 0.5 + 0.5 * Math.sin(timeSeconds * freq + phase)
  const pulse = wave * wave * wave
  return (0.18 + 0.82 * pulse) * bioGate
}

/**
 * Classifies a Three.js `PointsMaterial` passed from `aquarium.ts` into
 * `'bubble'` vs `'mote'` without changing WebGL material setup or `aquarium.ts`.
 * `createParticleSprite('bubble')` has a hollow center (alpha ~ 0), whereas
 * `'mote'` is a solid soft disc (center alpha ~ 255).
 */
export function detectWebGPUParticleKind(style: PointsMaterial): WebGPUParticleKind {
  const map = style.map as DataTexture | null | undefined
  const img = map?.image as { data?: Uint8Array | Uint8ClampedArray; width?: number; height?: number } | undefined
  if (img?.data && img.width && img.height) {
    const cx = Math.floor(img.width / 2)
    const cy = Math.floor(img.height / 2)
    const centerAlpha = img.data[(cy * img.width + cx) * 4 + 3]
    if (typeof centerAlpha === 'number') {
      return centerAlpha < 64 ? 'bubble' : 'mote'
    }
  }
  return style.size >= 0.045 ? 'bubble' : 'mote'
}

/**
 * Pure TypeScript reference for per-bubble decompression scaling from emitter
 * (`y = -2.5`) to upper water column (`y = +2.8`), mirrored in TSL `scaleNode`.
 */
export function evaluateBubbleDecompressionScale(seedHash: number, worldY: number): number {
  if (!Number.isFinite(seedHash) || !Number.isFinite(worldY)) return 1
  const h = Math.max(0, Math.min(1, seedHash))
  const height01 = Math.max(0, Math.min(1, (worldY + 2.5) / 5.3))
  const baseScale = 0.42 + (0.84 - 0.42) * h
  const decompression = 0.86 + (1.18 - 0.86) * height01
  return baseScale * decompression
}

/**
 * Normalizes the configured `PointsMaterial.opacity` around the aquarium's
 * nominal bubble opacity (`0.6`) so `0.6` preserves the refractive glass-pearl
 * profile while `0` yields completely invisible bubbles (`0`).
 */
export function evaluateBubbleOpacityScale(styleOpacity: number): number {
  if (!Number.isFinite(styleOpacity) || styleOpacity <= 0) return 0
  return Math.min(1 / 0.6, styleOpacity / 0.6)
}

/**
 * Creates a resolution-independent analytical TSL `PointsNodeMaterial` for
 * WebGPU aquarium bubbles and suspended plankton motes (`AQ-43.1`):
 * - `'bubble'`: refractive glass pearl with dark curved TIR interior, bright
 *   silver-cyan Fresnel rim, crisp upper-left overhead LED specular catchlight,
 *   opposing internal-reflection caustic crescent, per-bubble size variation,
 *   and gentle hydrostatic decompression growth as bubbles rise.
 * - `'mote'`: organically sized soft marine-snow specks that catch subtle warm-aqua
 *   backscatter when drifting through the three overhead LED light pools.
 */
export function createWebGPUParticleMaterial(
  style: PointsMaterial,
  kind: WebGPUParticleKind = detectWebGPUParticleKind(style),
  tintNode?: Node<'vec3'>,
  nocturnal?: WebGPUParticleNocturnalOptions,
): PointsNodeMaterial {
  const center = attribute('center', 'vec3')
  const idx = float(instanceIndex)
  const seedHash = fract(sin(idx.mul(127.1).add(311.7)).mul(43758.5453))
  const seedHashB = fract(sin(idx.mul(269.5).add(183.3)).mul(43758.5453))
  const bioGate = nocturnal?.fluorescenceGain
    ? smoothstep(0.18, 1.0, nocturnal.fluorescenceGain)
    : undefined

  // Billboard local coordinates in [-1, 1]^2 (PlaneGeometry uv.y = 1 at top).
  const p = uv().mul(2.0).sub(1.0)
  const r2 = dot(p, p)
  const r = sqrt(r2)

  // Three overhead LED fixture pools along X (-3.35, 0, +3.35) + depth light falloff.
  // Square signed offsets with multiplication (not pow) for portable WGSL.
  const heightLight = smoothstep(-2.4, 2.2, center.y)
  const dxLeft = center.x.add(3.35)
  const dxCenter = center.x
  const dxRight = center.x.sub(3.35)
  const poolLeft = exp(dxLeft.mul(dxLeft).negate().mul(0.52))
  const poolCenter = exp(dxCenter.mul(dxCenter).negate().mul(0.52))
  const poolRight = exp(dxRight.mul(dxRight).negate().mul(0.52))
  const ledPool = clamp(poolLeft.add(poolCenter).add(poolRight), 0.0, 1.15)

  if (kind === 'bubble') {
    // Delicate fine micro-bubbles with soft refractive meniscus and smooth upper-water
    // dissolve so bubbles never read as floating crisp white hollow-ring sprites (AQ-240).
    const height01 = clamp(center.y.add(2.5).div(5.3), 0.0, 1.0)
    const scaleNode = mix(0.42, 0.84, seedHash).mul(mix(0.86, 1.18, height01))

    const disc = smoothstep(1.0, 0.52, r)
    const nz = sqrt(max(0.0, float(1.0).sub(r2)))
    const normal = normalize(vec3(p.x, p.y, nz))

    // Soft refractive meniscus rather than a stark hollow white circle ring.
    const fresnel = clamp(float(1.0).sub(nz), 0.0, 1.0).pow(1.75)
    const upperSky = smoothstep(-0.10, 0.88, p.y)
    const interior = mix(vec3(0.07, 0.22, 0.36), vec3(0.32, 0.62, 0.80), upperSky.mul(0.55))

    const specTop = max(0.0, dot(normal, normalize(vec3(-0.32, 0.66, 0.68)))).pow(18.0)
    const specBot = max(0.0, dot(normal, normalize(vec3(0.34, -0.58, 0.74)))).pow(9.0).mul(0.30)

    const poolBoost = mix(0.50, 1.08, clamp(ledPool, 0.0, 1.0)).mul(mix(0.72, 1.12, heightLight))
    const rawColorNode = interior
      .add(vec3(0.52, 0.82, 0.96).mul(fresnel).mul(mix(0.48, 0.88, heightLight)))
      .add(vec3(0.95, 1.08, 1.18).mul(specTop).mul(poolBoost))
      .add(vec3(0.46, 0.78, 0.92).mul(specBot).mul(mix(0.48, 0.92, heightLight)))
    const tintedBubble = tintNode ? rawColorNode.mul(tintNode) : rawColorNode
    const colorNode = bioGate
      ? tintedBubble.add(vec3(0.38, 0.86, 1.48).mul(fresnel.add(specTop.mul(0.65))).mul(bioGate).mul(0.52))
      : tintedBubble

    // Gently dissolve bubbles as they rise into open upper water above the reef.
    const upperDissolve = smoothstep(2.45, 0.20, center.y).mul(0.76).add(0.24)
    const opacityScale = evaluateBubbleOpacityScale(style.opacity)
    const opacityNode = opacityScale <= 0
      ? float(0)
      : clamp(
          float(0.18).add(fresnel.mul(0.40)).add(specTop.mul(0.55)).add(specBot.mul(0.26)),
          0.0,
          0.62,
        ).mul(opacityScale).mul(upperDissolve).mul(0.68).clamp(0.0, 1.0).mul(disc)

    return new PointsNodeMaterial({
      positionNode: center,
      scaleNode,
      colorNode,
      opacityNode,
      size: style.size,
      opacity: style.opacity,
      transparent: true,
      depthWrite: false,
      alphaToCoverage: false,
      alphaTest: 0.005,
    })
  }

  // Soft out-of-focus bokeh marine-snow / plankton motes catching gentle aqua-warm scatter
  // under overhead LED clusters (avoiding stark pinpoint white pixel dots) and transitioning
  // to nocturnal bioluminescence on Actinic Night (AQ-235).
  const baseScaleNode = mix(0.75, 2.25, seedHash)
  const softDisc = exp(r2.negate().mul(2.1)).mul(smoothstep(1.0, 0.35, r))
  const beamLit = clamp(ledPool, 0.0, 1.0).mul(heightLight)
  const glintBoost = smoothstep(0.76, 0.98, seedHashB).mul(beamLit).mul(0.28)
  const rawColorNode = mix(vec3(0.28, 0.56, 0.78), vec3(0.74, 0.86, 0.92), beamLit.mul(0.78)).add(vec3(0.24, 0.36, 0.44).mul(glintBoost))
  const baseColorNode = tintNode ? rawColorNode.mul(tintNode) : rawColorNode
  const baseOpacityNode = clamp(float(style.opacity).mul(mix(0.42, 1.12, beamLit).add(glintBoost)).mul(softDisc), 0.0, 0.42)

  if (bioGate && nocturnal?.timeNode) {
    const bioFreq = mix(0.45, 1.15, seedHash)
    const bioPhase = seedHash.mul(25.1327).add(seedHashB.mul(6.2831))
    const wave = sin(nocturnal.timeNode.mul(bioFreq).add(bioPhase)).mul(0.5).add(0.5)
    const pulse = wave.mul(wave).mul(wave)
    const bioStrength = float(0.18).add(pulse.mul(0.82)).mul(bioGate)
    const bioHalo = exp(r2.negate().mul(2.4)).mul(smoothstep(1.0, 0.45, r))
    const bioCore = exp(r2.negate().mul(9.5))
    const bioHue = mix(vec3(0.32, 1.85, 2.55), vec3(0.68, 1.35, 2.85), seedHashB)
    const bioColor = bioHue.mul(float(0.55).add(bioCore.mul(1.65)))
    const scaleNode = baseScaleNode.mul(mix(1.0, 3.65, bioStrength))
    const colorNode = mix(baseColorNode, bioColor, clamp(bioStrength.mul(1.35), 0.0, 1.0))
    const opacityNode = clamp(
      baseOpacityNode.add(bioStrength.mul(bioHalo.mul(0.76).add(bioCore.mul(0.55)))),
      0.0,
      0.98,
    )
    return new PointsNodeMaterial({
      positionNode: center,
      scaleNode,
      colorNode,
      opacityNode,
      size: style.size,
      transparent: true,
      depthWrite: false,
      alphaToCoverage: false,
      alphaTest: 0.005,
    })
  }

  return new PointsNodeMaterial({
    positionNode: center,
    scaleNode: baseScaleNode,
    colorNode: baseColorNode,
    opacityNode: baseOpacityNode,
    size: style.size,
    transparent: true,
    depthWrite: false,
    alphaToCoverage: false,
    alphaTest: 0.005,
  })
}

/**
 * Creates a resolution-independent analytical TSL `PointsNodeMaterial` for the
 * WebGPU rear powerhead discharge plume (`AQ-172`):
 * - `'plume-bubble'`: fine refractive micro-bubbles emerging from the collar
 *   with grazing Fresnel rim, overhead LED catchlight, and smooth life fade via
 *   per-instance `plumeState = (scale, alpha, seed)`.
 * - `'plume-mote'`: flow-accelerated sparkling plankton specks catching subtle
 *   warm-aqua backscatter as they disperse through the overhead LED beams.
 */
export function createWebGPUPlumeParticleMaterial(
  style: PointsMaterial,
  kind: WebGPUPlumeParticleKind,
): PointsNodeMaterial {
  const center = attribute('center', 'vec3')
  const plumeState = attribute('plumeState', 'vec3')
  const worldCenter = modelWorldMatrix.mul(vec4(center, 1.0)).xyz

  const p = uv().mul(2.0).sub(1.0)
  const r2 = dot(p, p)
  const r = sqrt(r2)

  // Overhead LED light pools in world space (-1.75, 0, +1.75) + depth light falloff.
  const heightLight = smoothstep(-2.4, 2.2, worldCenter.y)
  const dxLeft = worldCenter.x.add(1.75)
  const dxCenter = worldCenter.x
  const dxRight = worldCenter.x.sub(1.75)
  const poolLeft = exp(dxLeft.mul(dxLeft).negate().mul(0.95))
  const poolCenter = exp(dxCenter.mul(dxCenter).negate().mul(0.95))
  const poolRight = exp(dxRight.mul(dxRight).negate().mul(0.95))
  const ledPool = clamp(poolLeft.add(poolCenter).add(poolRight), 0.0, 1.15)

  const scaleNode = max(float(0.0), plumeState.x)
  const lifeAlpha = clamp(plumeState.y, 0.0, 1.0)

  if (kind === 'plume-bubble') {
    const disc = smoothstep(1.0, 0.78, r)
    const nz = sqrt(max(0.0, float(1.0).sub(r2)))
    const normal = normalize(vec3(p.x, p.y, nz))
    const fresnel = clamp(float(1.0).sub(nz), 0.0, 1.0).pow(2.1)
    const upperSky = smoothstep(-0.05, 0.88, p.y)
    const interior = mix(vec3(0.04, 0.14, 0.24), vec3(0.32, 0.66, 0.84), upperSky.mul(0.55))

    const specTop = max(0.0, dot(normal, normalize(vec3(-0.32, 0.66, 0.68)))).pow(24.0)
    const specBot = max(0.0, dot(normal, normalize(vec3(0.34, -0.58, 0.74)))).pow(10.0).mul(0.42)
    const poolBoost = mix(0.62, 1.24, clamp(ledPool, 0.0, 1.0)).mul(mix(0.76, 1.18, heightLight))

    const colorNode = interior
      .add(vec3(0.68, 0.93, 1.0).mul(fresnel).mul(mix(0.68, 1.15, heightLight)))
      .add(vec3(1.16, 1.28, 1.36).mul(specTop).mul(poolBoost))
      .add(vec3(0.58, 0.90, 1.0).mul(specBot).mul(mix(0.58, 1.06, heightLight)))

    const opacityNode = clamp(
      float(0.20).add(fresnel.mul(0.76)).add(specTop.mul(0.95)).add(specBot.mul(0.38)),
      0.0,
      0.96,
    ).mul(lifeAlpha).mul(disc)

    return new PointsNodeMaterial({
      positionNode: center,
      scaleNode,
      colorNode,
      opacityNode,
      size: style.size,
      transparent: true,
      depthWrite: false,
      alphaToCoverage: false,
      alphaTest: 0.004,
    })
  }

  // Flow-accelerated sparkling plankton motes caught in the powerhead jet.
  const softDisc = exp(r2.negate().mul(4.1)).mul(smoothstep(1.0, 0.65, r))
  const beamLit = clamp(ledPool, 0.0, 1.0).mul(heightLight)
  const sparkle = float(0.84).add(plumeState.z.mul(0.28))
  const colorNode = mix(vec3(0.52, 0.76, 0.90), vec3(1.0, 0.98, 0.90), beamLit.mul(0.80)).mul(sparkle)
  const opacityNode = lifeAlpha.mul(mix(0.68, 1.44, beamLit)).mul(softDisc)

  return new PointsNodeMaterial({
    positionNode: center,
    scaleNode,
    colorNode,
    opacityNode,
    size: style.size,
    transparent: true,
    depthWrite: false,
    alphaToCoverage: false,
    alphaTest: 0.004,
  })
}
