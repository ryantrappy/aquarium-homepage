import {
  Mesh,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { color as rgb, float, mix, positionGeometry, smoothstep, vec3, vertexColor } from 'three/tsl'
import type { CoralFlowUniforms } from './coral-material'

export type TerraceColonyId =
  | 'reef-turbinaria-honeycomb'
  | 'reef-caulastraea-mint'
  | 'reef-echinophyllia-lagoon'
  | 'reef-acropora-citrine'

const TERRACE_IDS = new Set<string>([
  'reef-turbinaria-honeycomb',
  'reef-caulastraea-mint',
  'reef-echinophyllia-lagoon',
  'reef-acropora-citrine',
])

const terraceMaterialMap = new WeakMap<Material, TerraceColonyId>()

/**
 * Pure TypeScript reference for the upward-sun gate applied to AQ-122 terrace
 * subsurface transmission & fluorescence so shaded undersides never self-glow flatly.
 */
export function evaluateTerraceSunGate(upY: number): number {
  if (!Number.isFinite(upY)) return 0.15
  const t = Math.max(0, Math.min(1, (upY - -0.22) / (0.58 - -0.22)))
  const s = t * t * (3 - 2 * t)
  return 0.16 + 0.84 * s
}

/**
 * Registers AQ-122 terrace coral colony IDs by material exclusively on WebGPU.
 */
export function prepareWebGPUTerraceCoral(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  const id = object.userData.reefPrimitive?.id
  if (typeof id !== 'string' || !TERRACE_IDS.has(id)) return
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  for (const mat of mats) {
    terraceMaterialMap.set(mat, id as TerraceColonyId)
  }
}

export function getWebGPUTerraceColonyId(material?: Material): TerraceColonyId | undefined {
  return material ? terraceMaterialMap.get(material) : undefined
}

/**
 * Upgrades WebGPU `coralMask` shading on the four AQ-122 terrace colonies (`AQ-70.11.7`):
 * - Sun-gates transmission and fluorescence across all terrace colonies (grounding Honeycomb Scroll undersides).
 * - Adds organic per-head hue/roughness variation and fleshy rim translucency to Mint Candy Cane.
 * - Softens over-saturated procedural contrast and deepens basal rock contact on Lagoon Chalice.
 */
export function shadeWebGPUTerraceCoral(
  node: MeshStandardNodeMaterial,
  u: CoralFlowUniforms,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
  colonyId?: TerraceColonyId,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const mask = vertexColor()
  const tip = mask.g.clamp(0, 1)
  const sun = smoothstep(-0.22, 0.58, up)
  const sunGate = sun.mul(0.84).add(0.16)

  let color = baseColor
  let contact = mask.a.pow(1.35).mul(0.80).add(0.20)
  let sssStrength = u.uSubsurfaceStrength.value
  let glowStrength = u.uFluorescenceStrength.value * u.uActinicLevel.value

  if (colonyId === 'reef-turbinaria-honeycomb') {
    // Deepen shaded scroll undersides and keep sunlit golden plates grounded with neighboring limestone.
    color = color.mul(sun.mul(0.36).add(0.64)).mul(vec3(0.92, 0.90, 0.86))
    contact = mask.a.pow(1.55).mul(0.86).add(0.14)
    node.roughnessNode = mix(float(0.66), float(0.46), tip)
    sssStrength *= 0.68
    glowStrength *= 0.65
  } else if (colonyId === 'reef-caulastraea-mint') {
    // Break identical stamped heads with organic per-head seafoam/pistachio/aqua variation & soft mouth fill.
    const p = positionGeometry
    const headVar = p.x.mul(16.0).add(p.z.mul(13.0).sin().mul(1.7)).sin().mul(0.5).add(0.5)
    const headShift = p.y.mul(19.0).sub(p.x.mul(11.0)).cos().mul(0.5).add(0.5)
    const seafoam = vec3(0.84, 1.05, 0.92)
    const pistachio = vec3(0.96, 1.06, 0.72)
    const aqua = vec3(0.72, 0.96, 1.08)
    const tint = mix(mix(seafoam, pistachio, headVar), aqua, headShift.mul(0.45))
    // Soften stark black oral mouths into dark fleshy teal-olive tissue.
    color = color.mul(tint).max(vec3(0.025, 0.068, 0.062)).mul(sun.mul(0.24).add(0.76))
    node.roughnessNode = mix(float(0.56), float(0.28), tip.mul(0.7).add(headVar.mul(0.3)))
    sssStrength *= 1.35
  } else if (colonyId === 'reef-echinophyllia-lagoon') {
    // Calm loud procedural blue/orange leopard contrast and anchor basal chalice foot into rock shadow.
    const luma = color.r.mul(0.2126).add(color.g.mul(0.7152)).add(color.b.mul(0.0722))
    color = mix(vec3(luma), color, 0.70).mul(vec3(0.86, 0.92, 0.94)).mul(sun.mul(0.32).add(0.68))
    contact = mask.a.pow(1.65).mul(0.88).add(0.12)
    node.roughnessNode = mix(float(0.58), float(0.36), tip)
    sssStrength *= 0.85
    glowStrength *= 0.72
  } else {
    // Default terrace (e.g. reef-acropora-citrine): sun-gate cleanly so shaded branches integrate naturally.
    color = color.mul(sun.mul(0.24).add(0.76))
  }

  const transmission = rim.pow(1.9).mul(sssStrength).mul(tip.mul(0.55).add(0.45)).mul(sunGate)
  const glow = tip.pow(1.35).mul(rim.mul(0.60).add(0.40)).mul(glowStrength).mul(sunGate)
  const nextEmission = emission.add(
    color.mul(transmission).add(rgb(u.uFluorescenceTint.value).mul(glow)).mul(contact),
  )
  node.aoNode = contact

  return { color, emission: nextEmission }
}
