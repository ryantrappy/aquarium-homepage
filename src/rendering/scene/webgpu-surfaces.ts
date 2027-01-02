import { Data3DTexture, MeshStandardNodeMaterial, ShaderMaterial, Vector4, type Material, type CubeTexture, type DataTexture, type Node, type WebGPURenderer } from 'three/webgpu'
import {
  abs, color as rgb, diffuseColor, dot, float, materialColor, materialEmissive, materialRoughness, mix, normalViewGeometry, normalWorldGeometry,
  positionLocal, positionViewDirection, positionWorld, reference, smoothstep, step, texture, texture3D, uniform, uv, vec2, vec3, vec4, vertexColor, wgslFn,
} from 'three/tsl'
import type { ReefFreshLayoutTransform } from './reef-fresh'
import { getReefContactField } from './reef-visibility'
import { SUN_DIRECTION } from './underwater-optics'
import { aragoniteGrains, createReefSandMaps, type ReefSandMaps } from './webgpu-aragonite'
import { shadeWebGPUSand } from './webgpu-sand'
import { fixtureExcitationShader, fixtureShader } from './webgpu-fixture'
import {
  createWebGPUPhotoperiodUniforms,
  type WebGPUPhotoperiodUniforms,
} from './webgpu-photoperiod'
import type { SurfaceInputs } from './surface-inputs'
import {
  branchPolypPosition,
  coralMotion,
  createWebGPUCoralPolypUniforms,
  fishPosition,
  writeWebGPUCoralPolypUniforms,
  type WebGPUCoralPolypUniforms,
  type WebGPUReefFlowUniforms,
} from './webgpu-motion'
import type { CoralPolypResponseState } from './coral-polyp-response'
import { clamPosition, createWebGPUClamUniforms, getWebGPUClamPart, isWebGPUClamMaterial, shadeReactiveWebGPUClam, writeWebGPUClamUniforms, type WebGPUClamUniforms } from './webgpu-clam'
import { shadeWebGPUFish } from './webgpu-fish-shading'
import { hasReefBodyAtlas } from './webgpu-fish-cornea'
import { shadeReefMouth } from './webgpu-fish-mouth'
import { getWebGPUFishFinSpecies } from './webgpu-fish-fins'
import { rearWater, reefReturnLight, waterMaterial } from './webgpu-water'
import { applyWebGPUCaustics, reflectedSandLight } from './webgpu-caustics'
import { getWebGPUTerraceColonyId, shadeWebGPUTerraceCoral } from './webgpu-terrace'
import { WEBGPU_ROCK_UNDERSIDE_BOUNCE, rockSurface } from './webgpu-rock'
import { shadeWebGPUAcropora } from './webgpu-acropora'
import { applyWebGPUSpeciesPolish, getWebGPUFishSpecies } from './webgpu-species-polish'
import {
  applyWebGPUAnemoneDeflection,
  createWebGPUAnemoneDeflectionUniforms,
  isWebGPUAnemoneMaterial,
  shadeWebGPUAnemone,
  writeWebGPUAnemoneDeflectionUniforms,
  type WebGPUAnemoneDeflectionUniforms,
  type WebGPUAnemoneDeflectorSlot,
} from './webgpu-anemone'
import { corallites, createCoralliteMap, reliefNormal } from './webgpu-corallites'
import { shadeCoralTissue } from './webgpu-coral-tissue'

const fixture = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(fixtureShader)
const fixtureExcitation = wgslFn<[Node, Node]>(fixtureExcitationShader)

type BoundInputs = SurfaceInputs & { clamUniforms?: WebGPUClamUniforms }

const REEF_FISH_SHADOW_SLOPE_X = SUN_DIRECTION.x / Math.max(0.2, SUN_DIRECTION.y)
const REEF_FISH_SHADOW_SLOPE_Z = SUN_DIRECTION.z / Math.max(0.2, SUN_DIRECTION.y)
const REEF_FISH_SHADOW_SLOTS = 6

function createSharedReefVisibility(fallbackGrid: Data3DTexture, fallbackContacts: Data3DTexture) {
  return {
    grid: fallbackGrid,
    contactsGrid: fallbackContacts,
    frame: uniform(new Vector4(0, 0, 0, 1)),
    active: uniform(0),
    contactsActive: uniform(0),
    nodes: new Set<ReturnType<typeof texture3D>>(),
    contactNodes: new Set<ReturnType<typeof texture3D>>(),
  }
}

type SharedReefVisibility = ReturnType<typeof createSharedReefVisibility>

function sharedReefProbe(shared: SharedReefVisibility, normalOffset: number) {
  const point = positionWorld.sub(shared.frame.xyz).div(shared.frame.w)
  const probe = point.add(normalWorldGeometry.mul(normalOffset)).add(vec3(2.5, 0.125, 1.0)).div(vec3(5, 2.5, 2))
  const minEdge = probe.x.min(probe.y).min(probe.z)
    .min(probe.x.oneMinus()).min(probe.y.oneMinus()).min(probe.z.oneMinus())
  const inside = smoothstep(0.0, 0.06, minEdge)
  return { probe: probe.clamp(0.004, 0.996), inside }
}

function sampleSharedReefVisibility(shared: SharedReefVisibility, normalOffset: number, smoothFootprint = false): Node<'vec4'> {
  const { probe, inside } = sharedReefProbe(shared, normalOffset)
  if (!smoothFootprint) {
    const sample = texture3D(shared.grid, probe)
    shared.nodes.add(sample)
    return mix(vec4(1, 1, 1, 1), sample, inside.mul(shared.active)) as Node<'vec4'>
  }
  // 4-tap XZ-filtered sample on sand eliminates 3D voxel-grid stepping beneath rock overhangs and anemones.
  const dx = float(0.012)
  const dz = float(0.022)
  const t0 = texture3D(shared.grid, probe.add(vec3(dx, 0, dz)).clamp(0.004, 0.996))
  const t1 = texture3D(shared.grid, probe.add(vec3(dx.negate(), 0, dz)).clamp(0.004, 0.996))
  const t2 = texture3D(shared.grid, probe.add(vec3(dx, 0, dz.negate())).clamp(0.004, 0.996))
  const t3 = texture3D(shared.grid, probe.add(vec3(dx.negate(), 0, dz.negate())).clamp(0.004, 0.996))
  shared.nodes.add(t0)
  shared.nodes.add(t1)
  shared.nodes.add(t2)
  shared.nodes.add(t3)
  const avg = t0.add(t1).add(t2).add(t3).mul(0.25)
  return mix(vec4(1, 1, 1, 1), avg, inside.mul(shared.active)) as Node<'vec4'>
}

function sampleSharedReefContacts(shared: SharedReefVisibility, normalOffset: number): Node<'vec4'> {
  const { probe, inside } = sharedReefProbe(shared, normalOffset)
  const sample = texture3D(shared.contactsGrid, probe)
  shared.contactNodes.add(sample)
  return mix(vec4(0, 0, 0, 0), sample, inside.mul(shared.contactsActive)) as Node<'vec4'>
}

function shade(
  node: MeshStandardNodeMaterial,
  inputs: BoundInputs,
  cups: DataTexture,
  getSandMaps: () => ReefSandMaps,
  photoperiod: WebGPUPhotoperiodUniforms,
  sourceMaterial?: Material,
  fishShadowSlots?: readonly Vector4[],
  reefFlow?: WebGPUReefFlowUniforms,
  anemoneDeflection?: WebGPUAnemoneDeflectionUniforms,
  polypResponse?: WebGPUCoralPolypUniforms,
  sharedVisibility?: SharedReefVisibility,
) {
  const { grade, caustics, fish, sway } = inputs
  if (inputs.layer === 'rear') {
    const rearCol = rearWater(photoperiod)
    node.colorNode = rearCol
    const indirect = rearCol.mul(photoperiod.rearEmissiveGain)
      .add(reefReturnLight(photoperiod, inputs.waterDisturbances))
    node.emissiveNode = inputs.rearReflection
      ? indirect.add(reflectedSandLight(inputs.rearReflection, photoperiod))
      : indirect
  }
  if (inputs.layer === 'sandFragment') {
    // Keep tiny rubble/shell facets lit by warm aragonite floor bounce so shadowed chips
    // never read as harsh pitch-black ink blots on bright sunlit sand (AQ-240).
    node.emissiveNode = diffuseColor.rgb.mul(photoperiod.fixtureCrown).mul(.24)
      .add(vec3(0.085, 0.092, 0.11).mul(photoperiod.reefDaylight))
  }
  if (inputs.layer === 'sandEdge') {
    // Sunlit front-glass aragonite sand cross-section with live animated top-lip caustics
    // matching the foreground sandbed directly above, layered over compacted subsurface
    // sediment & organic detritus pockets pressed against the glass (AQ-241).
    const y = uv().y
    const x = positionWorld.x
    const t = photoperiod.bioluminescenceTime
    const reef = photoperiod.blackwaterMix.oneMinus()
    const lipWave = x.mul(1.85).sin().mul(0.075).add(x.mul(4.7).cos().mul(0.032))
    const strataY = y.add(lipWave).clamp(0, 1)
    const pockets = x.mul(16.5).sin().mul(y.mul(22.0).cos()).mul(0.5).add(0.5)
      .mul(x.mul(39.0).add(y.mul(21.0)).sin().mul(0.5).add(0.5))
    const detritusBand = smoothstep(0.46, 0.84, pockets)
      .mul(smoothstep(0.02, 0.42, strataY))
      .mul(smoothstep(0.80, 0.36, strataY))
    const deepBase = rgb('#726c62')
    const compactedLower = rgb('#5c5952')
    const midStrata = rgb('#a7a094')
    const topLip = rgb('#dfd8c8')
    const lowerMix = mix(compactedLower, deepBase, smoothstep(0.0, 0.24, strataY))
    const baseGradient = mix(mix(lowerMix, midStrata, smoothstep(0.14, 0.56, strataY)), topLip, smoothstep(0.44, 0.90, strataY))
    // Live animated dual-scale caustic web across the sunlit top glass-sand lip.
    const cWaveA = x.mul(3.4).add(t.mul(0.85)).add(x.mul(1.9).sub(t.mul(0.55)).sin().mul(0.65)).sin().mul(0.5).add(0.5)
    const cWaveB = x.mul(6.1).sub(t.mul(1.12)).add(x.mul(2.7).add(t.mul(0.62)).cos().mul(0.55)).cos().mul(0.5).add(0.5)
    const liveCaustic = cWaveA.mul(cWaveB).pow(1.65)
    const lipMask = smoothstep(0.32, 0.94, strataY)
    const sandHarmony = mix(vec3(0.58, 0.68, 0.88), vec3(0.88, 0.96, 1.14), lipMask.mul(0.74).add(liveCaustic.mul(0.26)))
    const strata = baseGradient.mul(photoperiod.sandEdgeTint)
      .mul(mix(vec3(1), sandHarmony, photoperiod.reefDaylight))
    const fineGrain = aragoniteGrains(getSandMaps().grains, positionWorld.xy.mul(vec2(3.2, 6.8)))
    const microGrain = aragoniteGrains(getSandMaps().grains, positionWorld.xy.mul(vec2(8.4, 14.5)).add(vec2(0.37, 0.19)))
    const grainColor = mix(fineGrain.color, microGrain.color, 0.48).mul(detritusBand.mul(-0.28).add(1))
    const grainHeight = mix(fineGrain.height, microGrain.height, 0.48)
    node.colorNode = strata.mul(mix(vec3(1), grainColor, reef))
    node.normalNode = reliefNormal(grainHeight.mul(0.011).mul(reef))
    node.roughnessNode = float(0.80).sub(smoothstep(0.55, 0.96, strataY).mul(0.16))
    const topCausticLip = lipMask.mul(0.18).add(liveCaustic.mul(lipMask).mul(0.46)).add(0.14)
    node.emissiveNode = strata.mul(grainColor).mul(reef).mul(topCausticLip)
  }
  const clamPart = sourceMaterial ? getWebGPUClamPart(sourceMaterial) : undefined
  const { clamUniforms } = inputs
  if (fish) node.positionNode = fishPosition(fish)
  else if (inputs.branchPolyps) {
    node.positionNode = branchPolypPosition(photoperiod.bioluminescenceTime, reefFlow, polypResponse)
  } else if (clamPart && clamUniforms) node.positionNode = clamPosition(clamPart, clamUniforms)
  else if (sway) {
    const { position, crown } = coralMotion(sway, inputs.hammer, inputs.tissue, reefFlow, polypResponse)
    const isAnemoneCrown = crown || (sourceMaterial && isWebGPUAnemoneMaterial(sourceMaterial))
    node.positionNode = isAnemoneCrown && anemoneDeflection
      ? applyWebGPUAnemoneDeflection(positionLocal, position, anemoneDeflection, crown)
      : position
  }
  let color = materialColor.rgb
  let emission: Node<'vec3'> = materialEmissive
  let biofluorescence: Node<'vec3'> | undefined
  const addBiofluorescence = (glow: Node<'vec3'>) => {
    biofluorescence = biofluorescence ? biofluorescence.add(glow) : glow
  }
  const up = normalWorldGeometry.y
  const rim = abs(dot(normalViewGeometry, positionViewDirection)).clamp().oneMinus()
  const alpha = node.map ? texture(node.map).a : float(1)
  if (fish) {
    const finSpecies = getWebGPUFishFinSpecies(sourceMaterial)
    const shaded = shadeWebGPUFish(node, inputs, color, up, rim, alpha, emission, finSpecies)
    color = shaded.color
    emission = shaded.emission
  }
  // Runs outside `if (fish)` so cave-resident species without body-flex (e.g. Snowflake Moray Eel,
  // which binds only `inputs.caustics`) still receive species-specific WebGPU polish cleanly.
  const fishSpecies = getWebGPUFishSpecies(sourceMaterial)
  if (fishSpecies) {
    const polished = applyWebGPUSpeciesPolish(node, fishSpecies, color, up, rim, emission)
    color = polished.color
    emission = polished.emission
    if (fishSpecies === 'ocellaris-clownfish' && anemoneDeflection && !node.defines?.FISH_EYE) {
      // A flattened envelope follows the mounted oral disc. Sample the
      // deformed flank so the near side darkens as it rolls into the host.
      const host = reference('value', 'vec4', anemoneDeflection.host)
      const offset = positionWorld.sub(host.xyz).mul(vec3(1, 1.47, 1))
      const distance = offset.length().div(host.w.max(.001))
      const contact = smoothstep(.67, 1.26, distance).oneMinus().mul(step(.001, host.w))
      const facing = smoothstep(-.9, .85, dot(normalWorldGeometry, offset.div(offset.length().max(.001)))).oneMinus()
      const shadow = contact.mul(facing.mul(.62).add(.38))
      const returnLight = color.mul(vec3(.49, .104, .057)).mul(shadow)
      color = color.mul(shadow.mul(-.46).add(1))
      emission = emission.mul(shadow.mul(-.35).add(1)).add(returnLight)
    }
  }
  if (inputs.fishCamouflage && !node.defines?.FISH_EYE) {
    // Retain the grouper's bars and blotches, sparing glossy eyes in the body atlas.
    const pigment = node.roughnessMap ? smoothstep(0.09, 0.24, materialRoughness) : float(1)
    const shadow = reference('value', 'float', inputs.fishCamouflage).mul(pigment)
    color = color.mul(vec3(1).sub(vec3(0.22, 0.20, 0.16).mul(shadow)))
    emission = emission.mul(shadow.mul(-0.12).add(1))
  }
  if (grade?.kind === 'rock') {
    const stone = rockSurface(grade.stoneMap)
    // Pale sunlit aragonite sand-banking dust blends lowest rock bases and loose foreground
    // coral rubble chunks naturally into the cream sandbed instead of harsh black shards (AQ-240).
    const sandBank = smoothstep(-2.06, -2.54, positionWorld.y).mul(smoothstep(-0.55, 0.45, up))
    const floorRubbleLift = smoothstep(-2.24, -2.56, positionWorld.y)
    color = mix(stone.rgb, vec3(0.73, 0.72, 0.67), sandBank.mul(0.48).max(floorRubbleLift.mul(0.38)))
    node.normalNode = reliefNormal(stone.a)
    // Diffuse light from the pale sand wraps gently under limestone overhangs and low rubble.
    const underside = smoothstep(-.25, .65, up).mul(-.42).add(1)
    const floorBounce = vec3(0.15, 0.17, 0.21).mul(floorRubbleLift).mul(photoperiod.reefDaylight)
    emission = emission.add(color.mul(vec3(...WEBGPU_ROCK_UNDERSIDE_BOUNCE)).mul(photoperiod.rockBounceScale).mul(underside))
      .add(color.mul(floorBounce))
  }
  const tissue = inputs.hammer ? 'hammer' : inputs.tissue
  if (tissue) {
    const shaded = shadeCoralTissue(node, tissue, cups, color, up, rim, polypResponse)
    color = shaded.color
    emission = shaded.emission
    addBiofluorescence(shaded.fluorescence)
  } else if (sourceMaterial && isWebGPUAnemoneMaterial(sourceMaterial)) {
    const shaded = shadeWebGPUAnemone(node, up, rim, emission)
    color = shaded.color
    emission = shaded.emission
    addBiofluorescence(shaded.fluorescence)
  } else if (grade?.kind === 'coral') {
    const sun = smoothstep(-.22, .58, up)
    if (grade.branchHeight) {
      if (node.vertexColors) {
        node.vertexColors = false
        color = color.mul(vertexColor().rgb)
      }
      const acro = shadeWebGPUAcropora(node, cups, color, grade.branchHeight, up, sun, rim, emission, inputs.branchPolyps)
      color = acro.color
      emission = acro.emission
      addBiofluorescence(acro.fluorescence)
    } else if (clamPart && clamUniforms) {
      const clam = shadeReactiveWebGPUClam(node, color, up, rim, emission, clamUniforms, clamPart)
      color = clam.color
      emission = clam.emission
      addBiofluorescence(clam.fluorescence)
    } else {
      const hi = color.r.max(color.g).max(color.b)
      const lo = color.r.min(color.g).min(color.b)
      const chroma = smoothstep(.22,.78,hi.sub(lo).div(hi.max(.05)))
      const fluorescence = chroma.mul(sun.mul(.72).add(.28)).mul(grade.fluorescence ?? 0)
      const scatter = rim.pow(2.6).mul(grade.subsurfaceRim ?? 0).mul(sun.mul(.90).add(.10))
      emission = emission.add(color.mul(fluorescence.add(scatter)))
      const luma = color.r.mul(0.2126).add(color.g.mul(0.7152)).add(color.b.mul(0.0722))
      const chromaHue = color.sub(vec3(luma)).mul(2.15).add(color).clamp(0, 1.35)
      addBiofluorescence(chromaHue.mul(chroma.mul(.62).add(.18)).mul(sun.mul(.68).add(.32)).mul(.88))
    }
  }
  if (inputs.coralMask) {
    // COLOR_0 on the companion colonies contains growth and contact masks.
    const terrace = shadeWebGPUTerraceCoral(
      node, inputs.coralMask, cups, color, up, rim, emission, getWebGPUTerraceColonyId(sourceMaterial),
    )
    color = terrace.color
    emission = terrace.emission
    addBiofluorescence(terrace.fluorescence)
  }
  if (inputs.sand) {
    color = shadeWebGPUSand(node, inputs.sand, color, getSandMaps(), fishShadowSlots, photoperiod)
  }
  let visibilitySky: Node<'float'> | undefined
  let visibilitySample: Node<'vec4'> | undefined
  let fishArchShadow: Node<'float'> | undefined
  if (inputs.visibility) {
    const { grid, layout: { origin, scale } } = inputs.visibility
    const point = positionWorld.sub(vec3(origin.x,origin.y,origin.z)).div(scale)
    const probe = point.add(normalWorldGeometry.mul(.018)).add(vec3(2.5,.125,1)).div(vec3(5,2.5,2))
    const visibility = texture3D(grid,probe) as Node<'vec4'>
    visibilitySample = visibility
    const contact = smoothstep(.32,.96,visibility.r)
    // Protect the foreground Tridacna clam valves/siphon cavity and low sand-floor rubble
    // from bottom-of-grid 3D visibility crushing into pitch-black silhouettes (AQ-241).
    const floorLift = grade?.kind === 'rock' ? smoothstep(-2.22, -2.52, positionWorld.y).mul(0.55) : float(0)
    const visB = clamPart ? visibility.b.mul(0.30).add(0.70) : mix(visibility.b, float(1), floorLift)
    const visContact = clamPart ? contact.mul(0.32).add(0.68) : mix(contact, float(1), floorLift)
    color = color.mul(visB.mul(.46).add(.62)).mul(visContact.mul(.24).add(.76))
    const ao = visContact.mul(.38).add(.62).mul(visibility.g.max(floorLift).mul(.58).add(.52))
    node.aoNode = inputs.coralMask ? ao.mul(vertexColor().a.mul(.72).add(.28)) : ao
    emission = emission.mul(visB.mul(.42).add(.58))
      .add(color.mul(vec3(.07,.105,.15)).mul(visibility.g).mul(visContact))
    visibilitySky = visibility.g.max(visB).mul(.55).add(.45)
    const contacts = inputs.visibility.contacts
    if (contacts && !clamPart) {
      const field = texture3D(contacts, probe) as Node<'vec4'>
      if (grade?.kind === 'rock') {
        // Return light follows the actual first-hit colony colours. The
        // narrower contact shadow sits inside the broader coloured spill.
        const coverage = field.rgb.dot(vec3(.72, .76, .69))
        const crease = smoothstep(.09, .65, coverage)
        const shadow = mix(crease.mul(-.62).add(1), float(1), floorLift)
        const bounce = field.rgb.mul(visibilitySky).mul(crease.mul(-.48).add(1))
        color = color.mul(shadow).add(bounce.mul(.38))
        emission = emission.mul(shadow).add(bounce.mul(.28))
        node.aoNode = ao.mul(mix(crease.mul(-.48).add(1), float(1), floorLift))
      } else if (grade?.kind === 'coral' || inputs.coralMask) {
        // Keep the boundary attached to the limestone as the tissue
        // sways. Vary the margin at a finer scale than the probe spacing.
        const grain = corallites(cups, .007)
        const edge = field.a.add(grain.b.sub(.5).mul(.29)).sub(grain.g.mul(.10))
        const seam = smoothstep(.35, .83, edge)
        const crust = mix(vec3(.081, .044, .029), vec3(.31, .067, .121), grain.b)
        const boundary = seam.mul(smoothstep(-.64, .78, up).mul(-.46).add(.92))
        color = mix(color, crust, boundary).mul(seam.mul(-.27).add(1))
        emission = emission.mul(seam.mul(-.80).add(1))
        if (biofluorescence) biofluorescence = biofluorescence.mul(seam.oneMinus())
      }
    }
  } else if (sharedVisibility && (inputs.sand || inputs.fish)) {
    const visibility = sampleSharedReefVisibility(sharedVisibility, inputs.sand ? 0.036 : 0.022, Boolean(inputs.sand))
    visibilitySample = visibility
    if (inputs.sand) {
      // Smoothly filtered overhead fixture visibility keeps arch shadow rich with zero voxel stepping.
      const archOpen = smoothstep(0.14, 0.88, visibility.b.mul(0.76).add(visibility.g.mul(0.24)))
      color = color.mul(mix(vec3(0.50, 0.62, 0.86), vec3(1.0, 1.0, 1.0), archOpen))
    } else if (inputs.fish) {
      const archOpen = smoothstep(0.16, 0.78, visibility.b.mul(0.80).add(visibility.g.mul(0.20)))
      fishArchShadow = archOpen
      // Attenuate fish self-illumination / sand bounce when swimming inside the shadowed rock arch.
      emission = emission.mul(mix(float(0.18), float(1.0), archOpen))
      if (!node.defines?.FISH_EYE) {
        // Local 3D coral color bounce onto nearby reef-hugging fish bellies & flanks (e.g. royal gramma near red Acan).
        const coralField = sampleSharedReefContacts(sharedVisibility, 0.04)
        const bellyWrap = smoothstep(0.45, -0.55, up).mul(0.65).add(0.35)
        const localCoralBounce = coralField.rgb.mul(color.mul(0.65).add(0.35)).mul(bellyWrap).mul(0.34).mul(photoperiod.reefDaylight)
        emission = emission.add(localCoralBounce)
      }
    }
  }
  // Project subtle soft shadows from nearby swimming fish onto rocks & corals right beneath/behind them.
  if (fishShadowSlots && fishShadowSlots.length > 0 && (grade?.kind === 'rock' || grade?.kind === 'coral' || inputs.coralMask)) {
    let reefFishShadow: Node<'float'> = float(1)
    const activeSlots = fishShadowSlots.slice(0, REEF_FISH_SHADOW_SLOTS)
    for (const slot of activeSlots) {
      const s = reference('value', 'vec4', { value: slot })
      const active = smoothstep(0.005, 0.02, s.w)
      const dy = s.y.sub(positionWorld.y)
      const dzFront = s.z.sub(positionWorld.z)
      // Cast soft overhead shadow downward + close-range front-proximity contact occlusion
      // when a fish hovers right in front of coral folds (e.g. Royal Gramma over red Acan, AQ-241).
      const aboveMask = smoothstep(0.02, 0.22, dy).mul(smoothstep(2.4, 0.2, dy))
      const sx = s.x.sub(dy.max(0).mul(REEF_FISH_SHADOW_SLOPE_X))
      const sz = s.z.sub(dy.max(0).mul(REEF_FISH_SHADOW_SLOPE_Z))
      const dOverhead = positionWorld.xz.sub(vec2(sx, sz))
      const rOver = s.w.mul(1.35).add(dy.max(0).mul(0.18)).max(0.08)
      const overAtten = dot(dOverhead, dOverhead).div(rOver.mul(rOver)).negate().exp().mul(aboveMask).mul(0.36)
      const frontMask = smoothstep(0.02, 0.14, dzFront).mul(smoothstep(0.95, 0.12, dzFront))
      const dFront = positionWorld.xy.sub(s.xy)
      const rFront = s.w.mul(1.50).add(dzFront.max(0).mul(0.20)).max(0.09)
      const frontAtten = dot(dFront, dFront).div(rFront.mul(rFront)).negate().exp().mul(frontMask).mul(0.42)
      const atten = overAtten.max(frontAtten).mul(active)
      reefFishShadow = reefFishShadow.mul(atten.oneMinus())
    }
    const clampedFishShadow = reefFishShadow.clamp(0.46, 1)
    color = color.mul(clampedFishShadow)
    emission = emission.mul(mix(float(1), clampedFishShadow, 0.55))
  }
  if (caustics) {
    // Porous limestone receives strong directional overhead-to-overhang contrast.
    let incident = up
    if (grade?.kind === 'rock') incident = mix(up, float(.24), .22)
    else if (tissue || inputs.coralMask || grade?.branchHeight) incident = mix(up, float(.32), .38)
    let light = fixture(
      positionWorld,
      incident,
      float(fish ? 1 : 0),
      photoperiod.fixtureShade,
      photoperiod.fixtureCrown,
      photoperiod.fixtureFishShade,
      photoperiod.fixtureFishCrown,
    ) as Node<'vec3'>
    if (fishArchShadow) {
      light = light.mul(mix(vec3(0.32, 0.44, 0.68), vec3(1.0, 1.0, 1.0), fishArchShadow))
    }
    let gatedFluorescence: Node<'vec3'> | undefined
    if (biofluorescence) {
      const excitation = fixtureExcitation(positionWorld, incident) as Node<'float'>
      const skyMask = visibilitySky ?? float(1)
      gatedFluorescence = biofluorescence.mul(excitation).mul(skyMask).mul(photoperiod.fluorescenceGain).mul(1.55)
    }
    const flank = !node.defines?.FISH_EYE && !node.defines?.FISH_FIN
    const lit = applyWebGPUCaustics(inputs, light, up, photoperiod, gatedFluorescence, visibilitySample, flank)
    node.outputNode = fish && hasReefBodyAtlas(node, fishSpecies) ? shadeReefMouth(fishSpecies, lit, light, up) : lit
  }
  if (!inputs.layer) {
    const gardenEelSandY = typeof sourceMaterial?.userData?.gardenEelSandY === 'number'
      ? sourceMaterial.userData.gardenEelSandY
      : undefined
    if (node.transparent && !node.opacityNode) node.opacityNode = alpha.mul(node.opacity)
    if (gardenEelSandY !== undefined) {
      const aboveSand = step(float(gardenEelSandY), positionWorld.y)
      node.opacityNode = node.opacityNode ? aboveSand.mul(node.opacityNode as Node<'float'>) : aboveSand
      node.alphaTest = Math.max(node.alphaTest, node.transparent ? 0.01 : 0.5)
    }
    node.colorNode = color
    node.emissiveNode = emission
  }
}

// Use Three's normal PBR material conversion, keeping the original materials
// on the meshes for fish picking, LOD, disposal and animation. Only the node
// graphs belonging to this renderer get the tank's custom shading.
export function createSurfaceLibrary(
  renderer: WebGPURenderer,
  probe: CubeTexture,
  led: DataTexture,
  fishShadowSlots?: readonly Vector4[],
  photoperiod: WebGPUPhotoperiodUniforms = createWebGPUPhotoperiodUniforms(),
  reefFlow?: WebGPUReefFlowUniforms,
) {
  const cups = createCoralliteMap()
  let sandMaps: ReefSandMaps | undefined
  const getSandMaps = () => sandMaps ??= createReefSandMaps()
  const fallbackVisibilityGrid = new Data3DTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, 1)
  fallbackVisibilityGrid.needsUpdate = true
  const fallbackContactsGrid = new Data3DTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, 1)
  fallbackContactsGrid.needsUpdate = true
  const sharedVisibility = createSharedReefVisibility(fallbackVisibilityGrid, fallbackContactsGrid)
  const clamUniforms = createWebGPUClamUniforms()
  const anemoneDeflection = createWebGPUAnemoneDeflectionUniforms()
  const polypResponse = createWebGPUCoralPolypUniforms()
  const bindings = new WeakMap<Material, BoundInputs>()
  const standard = renderer.library.fromMaterial.bind(renderer.library)
  renderer.library.fromMaterial = material => {
    const inputs = bindings.get(material)
    if (!inputs) return standard(material)
    const node = material instanceof ShaderMaterial
      ? waterMaterial(material, inputs.layer, probe, led, photoperiod, inputs.waterDisturbances)
      : standard(material)
    if (node instanceof MeshStandardNodeMaterial) {
      shade(node, inputs, cups, getSandMaps, photoperiod, material, fishShadowSlots, reefFlow, anemoneDeflection, polypResponse, sharedVisibility)
    }
    if (
      inputs.sway
      || inputs.fish
      || inputs.fishCamouflage
      || inputs.caustics
      || inputs.layer === 'rear'
      || inputs.layer === 'sandEdge'
      || inputs.layer === 'sandFragment'
      || material instanceof ShaderMaterial
    ) {
      // Three r187 inspects builder.material (the source), so it misses
      // the live nodes added by conversion. Otherwise fixed meshes can
      // keep the first frame's uniforms until the camera moves.
      observeLiveUniforms(node)
    } else if (inputs.clamUniforms) {
      observeLiveUniforms(node)
    }
    return node
  }
  function observeLiveUniforms(node: ReturnType<typeof standard>) {
    const observe = node.setupObserver.bind(node)
    node.setupObserver = builder => {
      const observer = observe(builder)
      observer.hasNode = true
      return observer
    }
  }
  return {
    setClamReaction(retract: number, breathTime: number) {
      writeWebGPUClamUniforms(clamUniforms, retract, breathTime)
    },
    setAnemoneDeflection(slots: readonly WebGPUAnemoneDeflectorSlot[], host?: import('./anemone-host').AnemoneCrownZone) {
      writeWebGPUAnemoneDeflectionUniforms(anemoneDeflection, slots, host)
    },
    setCoralPolypResponse(state: CoralPolypResponseState) {
      writeWebGPUCoralPolypUniforms(polypResponse, state)
    },
    setSandContacts(...args: Parameters<ReefSandMaps['updateContacts']>) {
      if (args[0] || sandMaps) getSandMaps().updateContacts(...args)
    },
    setReefVisibility(grid?: Data3DTexture, layout?: ReefFreshLayoutTransform, contacts?: Data3DTexture) {
      const nextGrid = grid ?? fallbackVisibilityGrid
      const nextContacts = contacts ?? getReefContactField(grid) ?? fallbackContactsGrid
      sharedVisibility.grid = nextGrid
      sharedVisibility.contactsGrid = nextContacts
      sharedVisibility.active.value = grid && layout ? 1 : 0
      sharedVisibility.contactsActive.value = (contacts ?? getReefContactField(grid)) && layout ? 1 : 0
      if (layout) {
        sharedVisibility.frame.value.set(layout.origin.x, layout.origin.y, layout.origin.z, layout.scale)
      }
      for (const node of sharedVisibility.nodes) {
        node.value = nextGrid
      }
      for (const node of sharedVisibility.contactNodes) {
        node.value = nextContacts
      }
    },
    dispose() {
      cups.dispose()
      sandMaps?.dispose()
      fallbackVisibilityGrid.dispose()
      fallbackContactsGrid.dispose()
      sharedVisibility.nodes.clear()
      sharedVisibility.contactNodes.clear()
    },
    bind(material: Material, inputs: SurfaceInputs) {
      if (bindings.has(material)) return
      bindings.set(material, isWebGPUClamMaterial(material) ? { ...inputs, clamUniforms } : inputs)
      // The graph captures live uniforms for this individual fish or colony.
      material.customProgramCacheKey = () => 'reef-webgpu-' + material.id
    },
  }
}
