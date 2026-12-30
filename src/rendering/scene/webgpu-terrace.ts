import {
  Mesh,
  type DataTexture,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { color as rgb, float, mix, smoothstep, vec3, vertexColor } from 'three/tsl'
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
  const detail = corallites(map, scroll ? .0087 : cane ? .008 : .013)
  const mottling = detail.b.mul(.61).add(.71)
  if (!scroll) node.normalNode = reliefNormal(detail.a.mul(cane ? .0019 : .0042))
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
    // per-head seed, so its colour stays consistent around the entire cup.
    const variation = mask.b
    const shoulder = smoothstep(.048, .23, tip)
    const oral = smoothstep(.45, .70, tip)
    const mouth = smoothstep(.63, .82, tip).mul(smoothstep(.85, .981, tip).oneMinus())
    const mint = mix(vec3(.032, .26, .14), vec3(.27, .38, .093), variation)
    color = color.mul(vec3(.82, .89, .76)).mul(.73).add(mint.mul(shoulder).mul(.69))
    color = mix(color, vec3(.057, .18, .107).mul(mottling), oral.mul(.86))
    color = color.add(mix(vec3(.29, .62, .21), vec3(.78, .68, .16), variation).mul(mouth))
    scattering = shoulder.mul(.22).add(mouth.mul(.44)).add(.11)
    node.roughnessNode = mix(float(.58), float(.40), shoulder)
    sssStrength *= 1.35
    fluorescence = mix(vec3(.08, 1.18, .56), vec3(.58, 1.26, .16), variation)
      .mul(mouth.mul(.95).add(shoulder.mul(.46)).add(rim.pow(1.9).mul(.28)))
      .mul(sunGate)
      .mul(contact)
  } else if (colonyId === 'reef-echinophyllia-lagoon') {
    // Transform dry crumpled slate appearance into lush, glossy, plump *Echinophyllia* lagoon chalice
    // tissue: velvety deep marine-indigo valleys, rich cerulean-teal flesh, luminous electric-mint/gold
    // raised corallite eyes, and a softly glowing translucent aquamarine growth margin.
    const luma = color.r.mul(0.2126).add(color.g.mul(0.7152)).add(color.b.mul(0.0722))
    const fleshyFold = vec3(0.045, 0.11, 0.24)
    const lagoonFlesh = mix(vec3(0.06, 0.30, 0.48), vec3(0.12, 0.56, 0.66), smoothstep(0.14, 0.62, luma))
    const oralEye = mix(vec3(0.38, 0.92, 0.56), vec3(0.96, 0.72, 0.20), mask.b)
    const growthRim = vec3(0.26, 0.86, 0.84)
    const eyeMask = smoothstep(0.42, 0.82, detail.r)
    const rimMask = smoothstep(0.55, 0.94, tip)

    color = mix(fleshyFold, lagoonFlesh, smoothstep(0.05, 0.38, luma))
    color = color.mul(detail.g.mul(-0.34).add(1.0))
    color = mix(color, oralEye, eyeMask.mul(0.84))
    color = mix(color, growthRim, rimMask.mul(0.62))
    color = color.mul(sun.mul(0.28).add(0.72))

    // Soften dry papery micro-normal slightly so fleshy wet chalice mucus reads plump & organic.
    node.normalNode = reliefNormal(detail.a.mul(0.0028))
    scattering = tip.mul(0.24).add(eyeMask.mul(0.32)).add(0.10)
    contact = mask.a.pow(1.60).mul(0.86).add(0.14)
    node.roughnessNode = mix(float(0.36), float(0.18), eyeMask.max(rimMask))
    sssStrength *= 1.35
    glowStrength *= 0.95
    const eyeGlow = mix(vec3(0.12, 1.22, 0.66), vec3(1.24, 0.58, 0.10), mask.b).mul(eyeMask.mul(0.96))
    const marginGlow = vec3(0.10, 1.08, 1.14).mul(rimMask.mul(0.74).add(rim.pow(2.0).mul(0.22)))
    fluorescence = eyeGlow.add(marginGlow).mul(sunGate).mul(contact)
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
