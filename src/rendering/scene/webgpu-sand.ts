import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, Vector4, type MeshStandardNodeMaterial, type Node, type Object3D } from 'three/webgpu'
import {
  abs, cross, dFdx, dFdy, dot, float, materialNormal, mix, normalize,
  positionView, positionWorld, reference, smoothstep, texture, vec2, vec3,
} from 'three/tsl'
import { aragoniteGrains, reefSandOcclusion, type ReefSandMaps } from './webgpu-aragonite'
import { setSurfaceInputs, type SurfaceInputs } from './surface-inputs'
import {
  RIO_NEGRO_SAND_CREST_TINT,
  RIO_NEGRO_SAND_REAR_TINT,
  RIO_NEGRO_SAND_SHADOW_TINT,
  RIO_NEGRO_SAND_TROUGH_TINT,
} from './rio-negro-optics'
import { SUN_DIRECTION } from './underwater-optics'
import type { WebGPUPhotoperiodUniforms } from './webgpu-photoperiod'

/** Maximum number of analytical swimming-fish cast shadows projected onto the WebGPU sand bed. */
export const WEBGPU_FISH_SHADOW_SLOTS = 12

export type WebGPUFishShadowCaster = Readonly<{
  id?: string
  x: number
  y: number
  z: number
  radius: number
}>

function compareFishShadowCasters(a: WebGPUFishShadowCaster, b: WebGPUFishShadowCaster): number {
  return (b.radius - a.radius) || (a.id ?? '').localeCompare(b.id ?? '')
}

/**
 * Allocation-free counterpart of `selectWebGPUFishShadowCasters` for the hot
 * per-frame WebGPU render path (`AQ-182`).
 */
export function selectWebGPUFishShadowCastersInto(
  casters: readonly WebGPUFishShadowCaster[],
  out: WebGPUFishShadowCaster[],
  maxSlots = WEBGPU_FISH_SHADOW_SLOTS,
): WebGPUFishShadowCaster[] {
  out.length = 0
  const limit = Math.max(0, maxSlots)
  if (limit === 0) return out
  for (let i = 0; i < casters.length; i++) {
    const c = casters[i]!
    if (Number.isFinite(c.radius) && c.radius > 0.005) out.push(c)
  }
  out.sort(compareFishShadowCasters)
  if (out.length > limit) out.length = limit
  return out
}

/**
 * Selects up to `maxSlots` active fish shadow casters in a frame-invariant order
 * (largest body radius first, deterministic `id` tie-break) so swimming motion
 * never causes slot-swap popping across animation frames.
 */
export function selectWebGPUFishShadowCasters(
  casters: readonly WebGPUFishShadowCaster[],
  maxSlots = WEBGPU_FISH_SHADOW_SLOTS,
): WebGPUFishShadowCaster[] {
  return selectWebGPUFishShadowCastersInto(casters, [], maxSlots)
}

const FISH_SHADOW_SUN_SLOPE_X = SUN_DIRECTION.x / Math.max(0.2, SUN_DIRECTION.y)
const FISH_SHADOW_SUN_SLOPE_Z = SUN_DIRECTION.z / Math.max(0.2, SUN_DIRECTION.y)

/**
 * Pure TypeScript reference for the lightweight analytical fish cast-shadow
 * attenuation on the sand bed (`1` = unshadowed, lower = soft cool-blue penumbra).
 */
export function evaluateFishSandShadowFactor(
  sandX: number,
  sandY: number,
  sandZ: number,
  casters: readonly WebGPUFishShadowCaster[],
): number {
  let factor = 1
  for (const caster of casters) {
    if (!Number.isFinite(caster.radius) || caster.radius <= 0.005) continue
    const h = caster.y - sandY
    if (h <= 0.05) continue
    const sx = caster.x - h * FISH_SHADOW_SUN_SLOPE_X
    const sz = caster.z - h * FISH_SHADOW_SUN_SLOPE_Z
    const dx = sandX - sx
    const dz = sandZ - sz
    const rEff = caster.radius * 1.45 + h * 0.24
    const heightFade = Math.max(0, Math.min(1, 1 - (h - 0.3) / 5.4))
    const shadow = 0.28 * Math.exp(-(dx * dx + dz * dz) / (rEff * rEff)) * heightFade
    factor *= 1 - shadow
  }
  return Math.max(0.45, factor)
}

/** Warm natural aragonite carbonate crest tint compensating for 16,000K overhead reef LEDs. */
export const WEBGPU_SAND_CREST_TINT = Object.freeze([1.14, 1.05, 0.83] as const)
/** Cool underwater reef-blue tint in flow-sculpted sand ripple troughs. */
export const WEBGPU_SAND_TROUGH_TINT = Object.freeze([0.63, 0.72, 0.85] as const)
/** Subtle warm mineral detritus blend around live-rock bases. */
export const WEBGPU_SAND_DETRITUS_TINT = Object.freeze([0.75, 0.68, 0.54] as const)

/** Target WebGPU-visible scale bounds (meters) for rock-apron carbonate scatter fragments. */
export const WEBGPU_SCATTER_SCALE_BANDS = Object.freeze({
  AragoniteRubbleInstances: { minSmall: 0.014, maxSmall: 0.032, preserveAbove: 0.028 },
  AragoniteShellInstances: { minSmall: 0.012, maxSmall: 0.026, preserveAbove: 0.025 },
  AragoniteCorallineInstances: { minSmall: 0.011, maxSmall: 0.022, preserveAbove: 0.021 },
} as const)

export type ScatterMeshName = keyof typeof WEBGPU_SCATTER_SCALE_BANDS

/**
 * Pure TypeScript reference for the flow-sculpted asymmetric aragonite sand ripple field
 * at world-space coordinates `(x, z)`. Returns a normalized height in `[0, 1]`.
 */
export function evaluateWebGPUSandRipple(x: number, z: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0.5
  const primaryPhase = x * 2.45 + z * 1.15 + Math.sin(z * 1.5) * 0.45
  const primary = Math.sin(primaryPhase) * 0.30 + Math.sin(primaryPhase * 2 - 0.55) * 0.075
  const secondary = Math.cos(z * 3.2 - x * 1.3) * 0.14
  const crossRipple = Math.sin(z * 6.4 - x * 2.1 + Math.cos(x * 1.8) * 0.55) * 0.055
  return Math.max(0, Math.min(1, 0.5 + primary + secondary + crossRipple))
}

/**
 * Pure TypeScript helper for computing WebGPU-only fragment scale & seating offset
 * so sub-pixel 1–4 mm sand scatter becomes natural 1–2.5 cm carbonate rubble, shell
 * chips, and coralline fragments without floating above the sand floor.
 */
export function computeWebGPUScatterRescale(
  name: ScatterMeshName,
  currentScaleX: number,
  seedUnit: number,
): { factor: number; sinkY: number } {
  const band = WEBGPU_SCATTER_SCALE_BANDS[name]
  if (!Number.isFinite(currentScaleX) || currentScaleX <= 0) return { factor: 1, sinkY: 0 }
  if (currentScaleX >= band.preserveAbove) return { factor: 1, sinkY: 0 }
  const u = Math.max(0, Math.min(1, Number.isFinite(seedUnit) ? seedUnit : 0.5))
  const target = band.minSmall + Math.pow(u, 1.55) * (band.maxSmall - band.minSmall)
  const factor = Math.max(1, target / currentScaleX)
  const addedHeight = currentScaleX * (factor - 1) * 0.45
  return { factor, sinkY: addedHeight * 0.24 }
}

function deterministicUnit(index: number, salt: number): number {
  const raw = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453123
  return raw - Math.floor(raw)
}

/**
 * Enhances the aragonite sandbed on WebGPU with warm natural carbonate crest/trough
 * grading, rock-base mineral detritus, analytic flow-sculpted ripple micro-normals,
 * rear-wall contact shadow, and subtle calcite/shell grain roughness glint (AQ-70.12.1).
 */
export function shadeWebGPUSand(
  node: MeshStandardNodeMaterial,
  sandInputs: NonNullable<SurfaceInputs['sand']>,
  baseColor: Node<'vec3'>,
  maps: ReefSandMaps,
  fishShadowSlots?: readonly Vector4[],
  photoperiod?: WebGPUPhotoperiodUniforms,
): Node<'vec3'> {
  let color = baseColor
  const bw = photoperiod ? photoperiod.blackwaterMix : float(0)
  const p = positionWorld.xz
  const z = positionWorld.z
  const reef = bw.oneMinus()
  const rotate = (v: Node<'vec2'>) =>
    vec2(dot(v, vec2(0.7986355, 0.601815)), dot(v, vec2(-0.601815, 0.7986355)))

  let grainLuma: Node<'float'> = float(0.5)
  if (node.map) {
    const signal = p.x.mul(0.65).add(p.y.mul(0.78).cos()).sin().mul(0.32)
      .add(p.x.mul(1.4).sub(p.y.mul(1.2)).cos().mul(0.18)).add(0.5)
    const blend = smoothstep(0.28, 0.72, signal)
    const fine = texture(node.map, p.mul(1.35)).rgb
    const coarse = texture(node.map, rotate(p.mul(0.52)).add(vec2(0.37, 0.71))).rgb
    const grit = texture(node.map, rotate(p.mul(vec2(118, 56))).div(node.map.width)).rgb
    color = mix(fine, coarse, blend).mul(blend.mul(0.18).add(0.91))
      .mul(grit.sub(vec3(0.76, 0.71, 0.62)).mul(mix(0.38, 1.25, bw)).add(1).clamp(0.68, 1.22))
    grainLuma = dot(grit, vec3(0.299, 0.587, 0.114))
  }

  // Asymmetric flow-sculpted sand ripples + fine secondary cross-ripples.
  const primaryPhase = p.x.mul(2.45).add(z.mul(1.15)).add(z.mul(1.5).sin().mul(0.45))
  const ripple = primaryPhase.sin().mul(0.30)
    .add(primaryPhase.mul(2).sub(0.55).sin().mul(0.075))
    .add(z.mul(3.2).sub(p.x.mul(1.3)).cos().mul(0.14))
    .add(z.mul(6.4).sub(p.x.mul(2.1)).add(p.x.mul(1.8).cos().mul(0.55)).sin().mul(0.055))
    .add(0.5)
    .clamp(0, 1)

  const rippleCrest = smoothstep(0.22, 0.84, ripple)
  const troughMask = smoothstep(0.20, 0.55, ripple).oneMinus().mul(0.14)

  // Warm natural aragonite cream crests with cool underwater reef-blue troughs (`bw=0`),
  // or fine leached pale quartz silica crests & warm amber troughs in Rio Negro mode (`bw=1`).
  const troughTint = mix(vec3(...WEBGPU_SAND_TROUGH_TINT), vec3(...RIO_NEGRO_SAND_TROUGH_TINT), bw)
  const crestTint = mix(vec3(...WEBGPU_SAND_CREST_TINT), vec3(...RIO_NEGRO_SAND_CREST_TINT), bw)
  const sandGrade = mix(troughTint, crestTint, mix(rippleCrest, float(.50), reef.mul(.14)))
  const aragonite = aragoniteGrains(maps.grains, p)
  color = color.mul(sandGrade).mul(mix(aragonite.color, vec3(1), bw))

  // Smooth rear depth transition merging gently into the lower sapphire back glass
  // so no ruler-straight hazy horizontal horizon seam cuts through the central arch (AQ-240).
  const rearRippleShift = p.x.mul(1.7).sin().mul(0.18).add(p.x.mul(3.9).cos().mul(0.08))
  const rearFade = smoothstep(-5.45, -0.75, z.add(rearRippleShift))
  const rearDepthTint = mix(vec3(0.19, 0.31, 0.50), vec3(...RIO_NEGRO_SAND_REAR_TINT), bw)
  color = color.mul(mix(rearDepthTint, vec3(1.0, 0.98, 0.93), rearFade))
  const rearWallContact = smoothstep(0.0, 1.40, z.add(5.5).add(rearRippleShift.mul(0.5)).max(0)).mul(0.74).add(0.26)
  // Match indirect light softly into the lower back glass without a sharp horizontal band.
  const rearBounce = rearWallContact.oneMinus().mul(bw.oneMinus()).mul(0.24)
  color = color.mul(rearWallContact.add(rearBounce))

  // Rock-base contact occlusion modulated by organic apron noise so live-rock grounding
  // follows natural rubble contours instead of casting a smooth artificial oval puddle.
  const apronNoise = p.x.mul(3.4).sin().mul(p.y.mul(2.9).cos()).mul(0.18)
    .add(p.x.mul(7.1).sub(p.y.mul(5.8)).sin().mul(0.09))
  let minRadius: Node<'float'> = float(99)
  for (const footprint of sandInputs.uContactFootprints.value.slice(0, sandInputs.uContactCount.value)) {
    const f = reference('value', 'vec4', { value: footprint })
    const radius = p.sub(f.xy).div(f.zw.mul(0.90)).length().add(apronNoise).max(0)
    minRadius = minRadius.min(radius)
    color = color.mul(smoothstep(0.58, 1.24, radius).mul(0.36).add(0.64))
  }
  const detritusMask = smoothstep(0.62, 1.42, minRadius).oneMinus().mul(0.30).add(troughMask).clamp(0, 0.40)
  color = mix(color, color.mul(vec3(...WEBGPU_SAND_DETRITUS_TINT)).mul(1.16), detritusMask)

  // Lightweight analytical soft penumbra cast by the largest overhead swimming fish (zero shadow-map cost).
  if (fishShadowSlots && fishShadowSlots.length > 0) {
    let fishShadowFactor: Node<'float'> = float(1)
    for (const slot of fishShadowSlots) {
      const s = reference('value', 'vec4', { value: slot })
      const active = smoothstep(0.005, 0.02, s.w)
      const h = s.y.sub(positionWorld.y).max(0)
      const aboveSand = smoothstep(0.05, 0.30, h)
      const sx = s.x.sub(h.mul(FISH_SHADOW_SUN_SLOPE_X))
      const sz = s.z.sub(h.mul(FISH_SHADOW_SUN_SLOPE_Z))
      const delta = p.sub(vec2(sx, sz))
      const rEff = s.w.mul(1.45).add(h.mul(0.24)).max(0.08)
      const heightFade = h.sub(0.3).div(5.4).clamp(0, 1).oneMinus()
      const falloff = dot(delta, delta).div(rEff.mul(rEff)).negate().exp()
      const atten = falloff.mul(heightFade).mul(aboveSand).mul(active).mul(0.28)
      fishShadowFactor = fishShadowFactor.mul(atten.oneMinus())
    }
    const clampedShadow = fishShadowFactor.clamp(0.45, 1)
    const shadowLowTint = mix(vec3(0.84, 0.92, 1.04), vec3(...RIO_NEGRO_SAND_SHADOW_TINT), bw)
    const coolShadowTint = mix(shadowLowTint, vec3(1.0, 1.0, 1.0), clampedShadow)
    color = color.mul(clampedShadow).mul(coolShadowTint)
  }

  // Analytic bump-gradient normal perturbation so overhead reef LEDs sculpt sand ripples & grains.
  const bumpHeight = ripple.mul(0.112).add(grainLuma.sub(0.5).mul(mix(.0085, .0105, bw)))
    .add(aragonite.height.mul(0.0092).mul(reef))
  const dx = dFdx(positionView)
  const dy = dFdy(positionView)
  const u = cross(dy, materialNormal)
  const v = cross(materialNormal, dx)
  const det = dot(dx, u)
  const slope = u.mul(dFdx(bumpHeight)).add(v.mul(dFdy(bumpHeight)))
  const gradient = slope.mul(det.sign()).div(abs(det).max(1e-10))
  node.normalNode = normalize(materialNormal.sub(gradient.div(gradient.length().mul(1.35).max(1))))

  // Matte aragonite base with subtle calcite/shell micro-grain specular glints on ripple crests.
  const sparklePhase = p.x.mul(47.3).add(z.mul(31.7)).sin().mul(p.x.mul(29.1).sub(z.mul(53.9)).cos())
  const calciteGlint = smoothstep(0.70, 0.92, sparklePhase.mul(0.5).add(0.5).mul(grainLuma.mul(0.6).add(0.65)))
    .mul(rippleCrest.mul(0.65).add(0.35))
  node.roughnessNode = float(0.93).sub(rippleCrest.mul(0.08)).sub(calciteGlint.mul(0.40)).clamp(0.46, 0.95)

  // Soft cool marine-tinted contact nest under rubble & clam bases (avoids stark black AO rings).
  const sandContact = reefSandOcclusion(maps.contact, p).mul(reef)
  return color.mul(mix(vec3(1.0), vec3(0.58, 0.67, 0.84), sandContact.mul(0.56)))
}

function applyScatterUpgrade(mesh: InstancedMesh, name: ScatterMeshName): void {
  const mat = new Matrix4()
  const pos = new Vector3()
  const quat = new Quaternion()
  const scl = new Vector3()
  const col = new Color()
  const salt = name === 'AragoniteRubbleInstances' ? 11 : name === 'AragoniteShellInstances' ? 23 : 37

  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, mat)
    mat.decompose(pos, quat, scl)
    const u = deterministicUnit(i, salt)
    const { factor, sinkY } = computeWebGPUScatterRescale(name, scl.x, u)
    if (factor > 1.001) {
      scl.multiplyScalar(factor)
      // Keep flattened natural pebble/shell profile seated gently into the sand.
      if (name === 'AragoniteRubbleInstances') {
        scl.y = Math.min(scl.y, scl.x * 0.56)
      }
      pos.y -= sinkY
      mat.compose(pos, quat, scl)
      mesh.setMatrixAt(i, mat)
    }

    if (mesh.instanceColor) {
      mesh.getColorAt(i, col)
      if (name === 'AragoniteRubbleInstances') {
        // Lift dark coal-like specks to natural pale bleached coral-skeleton limestone (AQ-240).
        const luma = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b
        if (luma < 0.64) {
          const warm = 0.68 + u * 0.24
          col.setRGB(warm * 0.98, warm * 0.93, warm * 0.82)
        } else {
          col.setRGB(
            Math.min(1, col.r * 1.04),
            Math.min(1, col.g * 1.01),
            Math.min(1, col.b * 0.90),
          )
        }
      } else if (name === 'AragoniteShellInstances') {
        const pearl = 0.82 + u * 0.16
        col.setRGB(pearl, pearl * 0.95, pearl * 0.84)
      } else {
        const chip = 0.62 + u * 0.24
        col.setRGB(chip * 0.94, chip * 0.62, chip * 0.74)
      }
      mesh.setColorAt(i, col)
    }
  }

  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.userData.webgpuScatterVersion = mesh.instanceMatrix.version
}

/**
 * Upgrades sub-pixel sand scatter instances (`AragoniteRubbleInstances`,
 * `AragoniteShellInstances`, `AragoniteCorallineInstances`) exclusively when
 * running on WebGPU. Re-applies idempotently if `sandBed.setLayout()` later
 * repopulates instance matrices (AQ-70.12.1).
 */
export function enhanceWebGPUSandScatter(object: Object3D): void {
  if (!(object instanceof InstancedMesh)) return
  if (!(object.name in WEBGPU_SCATTER_SCALE_BANDS)) return
  const name = object.name as ScatterMeshName

  if (object.userData.webgpuScatterVersion !== object.instanceMatrix.version) {
    applyScatterUpgrade(object, name)
  }

  if (object.userData.webgpuScatterHooked) return
  object.userData.webgpuScatterHooked = true
  for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
    setSurfaceInputs(material, { layer: 'sandFragment' })
  }
  const prevOnBeforeRender = object.onBeforeRender
  object.onBeforeRender = function webgpuScatterBeforeRender(...args) {
    if (object.userData.webgpuScatterVersion !== object.instanceMatrix.version) {
      applyScatterUpgrade(object, name)
    }
    prevOnBeforeRender.apply(this, args)
  }
}
