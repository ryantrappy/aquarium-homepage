import {
  Mesh,
  type DataTexture,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { color as rgb, float, mix, smoothstep, vec3, vertexColor } from 'three/tsl'
import { shadeChalice } from './webgpu-chalice'
import { corallites, reliefNormal } from './webgpu-corallites'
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
  map: DataTexture,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
  colonyId?: TerraceColonyId,
): { color: Node<'vec3'>; emission: Node<'vec3'>; fluorescence: Node<'vec3'> } {
  const mask = vertexColor()
  const tip = mask.g.clamp(0, 1)
  const sun = smoothstep(-0.22, 0.58, up)
  const sunGate = sun.mul(0.84).add(0.16)

  const scroll = colonyId === 'reef-turbinaria-honeycomb'
  const cane = colonyId === 'reef-caulastraea-mint'
  const chalice = colonyId === 'reef-echinophyllia-lagoon'
  const detail = corallites(map, scroll ? .0087 : cane || chalice ? .008 : .013)
  const mottling = detail.b.mul(.61).add(.71)
  if (!scroll && !chalice) node.normalNode = reliefNormal(detail.a.mul(cane ? .0019 : .0042))
  let color = baseColor.mul(mottling)
  let contact = mask.a.pow(1.35).mul(0.80).add(0.20)
  let sssStrength = u.uSubsurfaceStrength.value
  let glowStrength = u.uFluorescenceStrength.value * u.uActinicLevel.value

  let scattering: Node<'float'> = float(.15)
  let fluorescence: Node<'vec3'> = vec3(0, 0, 0)
  if (scroll) {
    // Hydrated olive-bronze Turbinaria reniformis with fleshy butter-yellow
    // tubular polyp crowns, wet underwater sheen, and a pale creamy-gold
    // calcified growth margin along each undulating scroll shelf.
    const margin = smoothstep(.010, .021, tip).mul(smoothstep(.024, .054, tip).oneMinus())
    const wall = smoothstep(.08, .64, mask.r)
    const lip = smoothstep(.42, .89, mask.r)
    const tissue = mix(vec3(.34, .25, .068), vec3(.45, .38, .088), mask.b)
    const pit = detail.g.mul(wall.oneMinus())
    const pigment = detail.b.mul(.74).add(.64).sub(pit.mul(.62)).add(detail.r.mul(.56))
    const plate = mix(baseColor.mul(vec3(.88, .92, .56)), tissue, .52).mul(pigment)
    const rimGold = vec3(1.06, .88, .32).mul(detail.b.mul(.28).add(.88))
    const band = mix(plate, rimGold, margin.mul(.78))
    const crown = mix(vec3(.58, .38, .065), vec3(1.14, .88, .15), mask.b)
    const cup = smoothstep(.13, .30, mask.r).mul(lip.oneMinus())
    color = mix(band, crown.mul(pigment), lip.mul(.74).add(wall.mul(.24)))
      .mul(sun.mul(.26).add(.74))
    scattering = lip.mul(.52).add(wall.mul(.14)).add(margin.mul(.44)).add(.18)
    color = color.mul(cup.mul(-.38).add(1))
    contact = mask.a.pow(1.42).mul(.82).add(.18)
    node.normalNode = reliefNormal(detail.a.mul(.0056).sub(pit.mul(.0028)).mul(wall.mul(-.72).add(1)))
    node.roughnessNode = mix(float(.34), float(.15), lip).sub(margin.mul(.04)).clamp(.12, .40)
    sssStrength *= .78
    glowStrength *= .38
    fluorescence = vec3(1.02, .92, .12).mul(lip.mul(.72).add(margin.mul(.48)))
      .mul(sunGate).mul(contact)
  } else if (cane) {
    // The supplied growth mask is v cubed along each head. Blue stores a
    // per-head seed, so its colour stays consistent around the entire cup.
    const variation = mask.b
    const shoulder = smoothstep(.048, .23, tip)
    const oral = smoothstep(.45, .70, tip)
    const mouth = smoothstep(.63, .82, tip).mul(smoothstep(.85, .981, tip).oneMinus())
    const mint = mix(vec3(.018, .183, .109), vec3(.36, .49, .157), variation)
    const margin = shoulder.mul(oral.oneMinus())
    contact = contact.mul(shoulder.mul(.42).add(.58))
    color = color.mul(vec3(.82, .89, .76)).mul(.73).add(mint.mul(shoulder).mul(.69))
    color = mix(color, vec3(.057, .18, .107).mul(mottling), oral.mul(.86))
    color = color.add(mix(vec3(.29, .62, .21), vec3(.78, .68, .16), variation).mul(mouth))
    scattering = margin.mul(sun.oneMinus().mul(.89).add(.35).add(rim.mul(.61))).add(mouth.mul(.48)).add(.083)
    node.roughnessNode = mix(float(.62), float(.257), shoulder).add(detail.b.mul(.06))
    sssStrength *= 1.35
    fluorescence = mix(vec3(.08, 1.18, .56), vec3(.58, 1.26, .16), variation)
      .mul(mouth.mul(.95).add(shoulder.mul(.46)).add(rim.pow(1.9).mul(.28)))
      .mul(sunGate)
      .mul(contact)
  } else if (chalice) {
    const tissue = shadeChalice(node, baseColor, detail, tip, mask.b)
    color = tissue.color.mul(sun.mul(.25).add(.75))
    scattering = tissue.scattering
    contact = mask.a.pow(1.60).mul(.86).add(.14)
    sssStrength *= .78
    glowStrength *= .36
    fluorescence = tissue.fluorescence.mul(sunGate).mul(contact)
  } else {
    // Citrine has a supplied growth channel. Separate its cream axial
    // growth from olive tissue further down each crowded branch.
    if (colonyId === 'reef-acropora-citrine') {
      const growth = smoothstep(.41, .87, tip)
      const stem = mix(vec3(.24, .125, .035), color, tip.mul(.46).add(.39))
      color = mix(stem, color.mul(.53).add(vec3(.66, .57, .31)), growth)
      const arm = mask.r
      color = mix(color, vec3(.70, .84, .32), arm)
      scattering = growth.mul(.17).add(.13).add(arm.mul(sun.oneMinus().mul(.94).add(.56)))
    }
    color = color.mul(sun.mul(.24).add(.76)).mul(detail.g.mul(-.54).add(1))
      .add(vec3(.35, .38, .087).mul(detail.r))
    node.roughnessNode = mix(float(.65), float(.48), detail.r)
    fluorescence = vec3(.62, 1.14, .16)
      .mul(detail.r.mul(.62).add(tip.mul(.44)).add(rim.pow(2.0).mul(.20)))
      .mul(sunGate)
      .mul(contact)
  }

  const transmission = rim.pow(1.9).mul(sssStrength).mul(tip.mul(0.55).add(0.45)).mul(sunGate)
  const glow = tip.pow(1.35).mul(rim.mul(0.60).add(0.40)).mul(glowStrength).mul(sunGate)
  const nextEmission = emission.add(
    color.mul(transmission.add(scattering)).add(rgb(u.uFluorescenceTint.value).mul(glow)).mul(contact),
  )
  node.aoNode = contact

  return { color, emission: nextEmission, fluorescence }
}
