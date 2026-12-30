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
    // In the supplied whorl profile the edge is at .28 cubed, while
    // larger values face into the cup. Overlay polyps use the red channel.
    const margin = smoothstep(.013, .022, tip).mul(smoothstep(.023, .038, tip).oneMinus())
    const wall = smoothstep(.08, .64, mask.r)
    const lip = smoothstep(.45, .91, mask.r)
    const tissue = mix(vec3(.385, .14, .064), vec3(.35, .204, .063), mask.b)
    const pigment = detail.b.mul(.57).add(.70).sub(detail.g.mul(.29)).add(detail.r.mul(.29))
    const plate = mix(baseColor.mul(vec3(.83, .87, .58)), tissue, .54).mul(pigment)
    const band = mix(plate, vec3(.72, .53, .088).mul(pigment), margin.mul(.68))
    const crown = mix(vec3(.55, .265, .03), vec3(.98, .76, .05), mask.b)
    color = mix(band, crown.mul(pigment), lip.mul(.74).add(wall.mul(.20)))
      .mul(sun.mul(.23).add(.77))
    scattering = lip.mul(.21).add(wall.mul(.09)).add(margin.mul(.14)).add(.23)
    contact = mask.a.pow(1.55).mul(.86).add(.14)
    node.normalNode = reliefNormal(detail.a.mul(.0022).mul(wall.mul(-.74).add(1)))
    node.roughnessNode = mix(float(.74), float(.62), lip)
    sssStrength *= .54
    glowStrength *= .28
    fluorescence = vec3(.91, .81, .054).mul(lip.mul(.59).add(margin.mul(.26)))
      .mul(sunGate).mul(contact)
  } else if (cane) {
    // The supplied growth mask is v cubed along each head. Blue stores a
    // per-head seed so hue and inflation fullness stay coherent per trumpet.
    const variation = mask.b
    const stalk = smoothstep(.018, .12, tip)
    const shoulder = smoothstep(.06, .28, tip).mul(smoothstep(.66, .92, tip).oneMinus())
    const oral = smoothstep(.46, .74, tip)
    const mouth = smoothstep(.66, .84, tip).mul(smoothstep(.88, .985, tip).oneMinus())
    // Rich translucent Kryptonite / Mint Caulastraea jade flesh with deep
    // shaded stalks and softly glowing chartreuse oral slits (no chalky washout).
    const stalkColor = vec3(.028, .058, .052).mul(mottling)
    const jadeFlesh = mix(vec3(.022, .34, .21), vec3(.12, .46, .22), variation)
    const softRibs = baseColor.mul(vec3(.42, .62, .52)).mul(.55)
    let fleshColor = jadeFlesh.mul(.78).add(softRibs).mul(mottling)
    // Soft translucent emerald-jade sheen on the inflated outer pillow shoulder.
    const pillowHighlight = mix(vec3(.08, .54, .34), vec3(.22, .64, .28), variation)
    fleshColor = mix(fleshColor, pillowHighlight, shoulder.mul(sun.mul(.38).add(.22)))
    // Recessed velvety deep-pine oral cup contrasting with a luminous chartreuse mouth.
    fleshColor = mix(fleshColor, vec3(.018, .135, .085).mul(mottling), oral.mul(.84))
    fleshColor = fleshColor.add(mix(vec3(.24, .76, .22), vec3(.58, .84, .14), variation).mul(mouth))
    color = mix(stalkColor, fleshColor, stalk).mul(sun.mul(.24).add(.76))
    contact = mask.a.pow(1.55).mul(.86).add(.14)
    scattering = shoulder.mul(.13).add(mouth.mul(.22)).add(stalk.mul(.04))
    node.roughnessNode = mix(float(.76), mix(float(.52), float(.28), shoulder), stalk)
    node.normalNode = reliefNormal(detail.a.mul(.0024).mul(stalk.mul(.65).add(.35)))
    sssStrength *= .72
    glowStrength *= .42
    fluorescence = mix(vec3(.06, 1.24, .54), vec3(.48, 1.32, .14), variation)
      .mul(mouth.mul(.98).add(shoulder.mul(.54)).add(rim.pow(1.9).mul(.30)))
      .mul(stalk)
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
      const growth = smoothstep(.52, .94, tip)
      const stem = mix(vec3(.24, .125, .035), color, tip.mul(.46).add(.39))
      color = mix(stem, color.mul(.53).add(vec3(.53, .43, .19)), growth)
      scattering = growth.mul(.17).add(.13)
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
