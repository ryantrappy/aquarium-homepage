import { Data3DTexture, MeshStandardNodeMaterial, ShaderMaterial, Vector4, type Material, type CubeTexture, type DataTexture, type Node, type WebGPURenderer } from 'three/webgpu'
import {
  abs, color as rgb, diffuseColor, dot, float, materialColor, materialEmissive, materialRoughness, mix, normalViewGeometry, normalWorldGeometry,
  positionLocal, positionViewDirection, positionWorld, reference, smoothstep, step, texture, texture3D, uniform, uv, vec2, vec3, vec4, vertexColor, wgslFn,
} from 'three/tsl'
import type { ReefFreshLayoutTransform } from './reef-fresh'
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

function createSharedReefVisibility(fallbackGrid: Data3DTexture) {
  return {
    grid: fallbackGrid,
    frame: uniform(new Vector4(0, 0, 0, 1)),
    active: uniform(0),
    nodes: new Set<ReturnType<typeof texture3D>>(),
  }
}

type SharedReefVisibility = ReturnType<typeof createSharedReefVisibility>

function sampleSharedReefVisibility(shared: SharedReefVisibility, normalOffset: number): Node<'vec4'> {
  const point = positionWorld.sub(shared.frame.xyz).div(shared.frame.w)
  const probe = point.add(normalWorldGeometry.mul(normalOffset)).add(vec3(2.5, 0.125, 1.0)).div(vec3(5, 2.5, 2))
  const minEdge = probe.x.min(probe.y).min(probe.z)
    .min(probe.x.oneMinus()).min(probe.y.oneMinus()).min(probe.z.oneMinus())
  const inside = smoothstep(0.0, 0.06, minEdge).mul(shared.active)
  const sample = texture3D(shared.grid, probe.clamp(0.004, 0.996))
  shared.nodes.add(sample)
  return mix(vec4(1, 1, 1, 1), sample, inside) as Node<'vec4'>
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
    // Retain the instance colour on tiny facets turned away from the key.
    node.emissiveNode = diffuseColor.rgb.mul(photoperiod.fixtureCrown).mul(.115)
  }
  if (inputs.layer === 'sandEdge') {
    // Natural front-glass aragonite substrate cross-section with fine granular strata,
    // undulating top-sand lip, micro-detritus pockets, and subtle low-iron green glass tint.
    const y = uv().y
    const x = positionWorld.x
    const reef = photoperiod.blackwaterMix.oneMinus()
    const lipWave = x.mul(2.1).sin().mul(0.045).add(x.mul(5.7).cos().mul(0.022))
    const strataY = y.add(lipWave).clamp(0, 1)
    const pockets = x.mul(18.5).sin().mul(y.mul(26.0).cos()).mul(0.5).add(0.5)
      .mul(x.mul(41.0).add(y.mul(19.0)).sin().mul(0.5).add(0.5))
    const detritusBand = smoothstep(0.54, 0.84, pockets).mul(smoothstep(0.08, 0.74, strataY)).mul(smoothstep(0.92, 0.68, strataY))
    const deepBase = rgb('#726c62')
    const midStrata = rgb('#9c9486')
    const topLip = rgb('#d2c7b3')
    const baseGradient = mix(mix(deepBase, midStrata, smoothstep(0.04, 0.42, strataY)), topLip, smoothstep(0.46, 0.88, strataY))
    const glassRefract = mix(vec3(0.84, 0.94, 0.93), vec3(0.92, 0.97, 0.98), smoothstep(0.45, 0.95, strataY))
    const strata = baseGradient.mul(photoperiod.sandEdgeTint)
      .mul(mix(vec3(1), glassRefract.mul(vec3(0.72, 0.86, 1.32)), photoperiod.reefDaylight))
    const fineGrain = aragoniteGrains(getSandMaps().grains, positionWorld.xy.mul(vec2(2.6, 5.4)))
    const microGrain = aragoniteGrains(getSandMaps().grains, positionWorld.xy.mul(vec2(6.8, 12.0)).add(vec2(0.37, 0.19)))
    const grainColor = mix(fineGrain.color, microGrain.color, 0.42).mul(detritusBand.mul(-0.22).add(1))
    const grainHeight = mix(fineGrain.height, microGrain.height, 0.45)
    node.colorNode = strata.mul(mix(vec3(1), grainColor, reef))
    node.normalNode = reliefNormal(grainHeight.mul(0.007).mul(reef))
    node.roughnessNode = float(0.54).sub(smoothstep(0.70, 0.96, strataY).mul(0.16))
    // Match foreground sand luminance at the top lip so there is no hard dark horizontal border strip.
    const topCausticLip = smoothstep(0.42, 0.98, strataY).mul(0.16).add(0.15)
    node.emissiveNode = strata.mul(grainColor).mul(reef).mul(topCausticLip)
  }
  const clamPart = sourceMaterial ? getWebGPUClamPart(sourceMaterial) : undefined
  const { clamUniforms } = inputs
  if (fish) node.positionNode = fishPosition(fish)
  else if (clamPart && clamUniforms) node.positionNode = clamPosition(clamPart, clamUniforms)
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
    color = stone.rgb
    node.normalNode = reliefNormal(stone.a)
    // Diffuse light from the pale sand wraps under limestone overhangs.
    const underside = smoothstep(-.25, .65, up).mul(-.33).add(1)
    emission = emission.add(color.mul(vec3(...WEBGPU_ROCK_UNDERSIDE_BOUNCE)).mul(photoperiod.rockBounceScale).mul(underside))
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
      if (inputs.branchPolyps) {
        node.positionNode = branchPolypPosition(photoperiod.bioluminescenceTime, reefFlow, polypResponse)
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
    color = color.mul(visibility.b.mul(.33).add(.76)).mul(contact.mul(.22).add(.78))
    const ao = contact.mul(.33).add(.67).mul(visibility.g.mul(.55).add(.58))
    node.aoNode = inputs.coralMask ? ao.mul(vertexColor().a.mul(.72).add(.28)) : ao
    emission = emission.mul(visibility.b.mul(.32).add(.68))
      .add(color.mul(vec3(.08,.115,.16)).mul(visibility.g).mul(contact))
    visibilitySky = visibility.g.max(visibility.b).mul(.55).add(.45)
    const contacts = inputs.visibility.contacts
    if (contacts && !clamPart) {
      const field = texture3D(contacts, probe) as Node<'vec4'>
      if (grade?.kind === 'rock') {
        // Return light follows the actual first-hit colony colours. The
        // narrower contact shadow sits inside the broader coloured spill.
        const coverage = field.rgb.dot(vec3(.72, .76, .69))
        const crease = smoothstep(.09, .65, coverage)
        const shadow = crease.mul(-.59).add(1)
        const bounce = field.rgb.mul(visibilitySky).mul(crease.mul(-.53).add(1))
        color = color.mul(shadow).add(bounce.mul(.29))
        emission = emission.mul(shadow).add(bounce.mul(.22))
        node.aoNode = ao.mul(crease.mul(-.45).add(1))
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
    const visibility = sampleSharedReefVisibility(sharedVisibility, inputs.sand ? 0.032 : 0.022)
    visibilitySample = visibility
    if (inputs.sand) {
      // Weight overhead fixture visibility (b) strongly so arch bridge & rock overhangs cast crisp shadows.
      const archOpen = smoothstep(0.16, 0.78, visibility.b.mul(0.78).add(visibility.g.mul(0.22)))
      color = color.mul(mix(vec3(0.58, 0.69, 0.90), vec3(1.0, 1.0, 1.0), archOpen))
    } else if (inputs.fish) {
      const archOpen = smoothstep(0.14, 0.76, visibility.b.mul(0.78).add(visibility.g.mul(0.22)))
      fishArchShadow = archOpen
      // Attenuate fish self-illumination / sand bounce when swimming inside the shadowed rock arch.
      emission = emission.mul(mix(float(0.20), float(1.0), archOpen))
    }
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
  const sharedVisibility = createSharedReefVisibility(fallbackVisibilityGrid)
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
    setReefVisibility(grid?: Data3DTexture, layout?: ReefFreshLayoutTransform) {
      const nextGrid = grid ?? fallbackVisibilityGrid
      sharedVisibility.grid = nextGrid
      sharedVisibility.active.value = grid && layout ? 1 : 0
      if (layout) {
        sharedVisibility.frame.value.set(layout.origin.x, layout.origin.y, layout.origin.z, layout.scale)
      }
      for (const node of sharedVisibility.nodes) {
        node.value = nextGrid
      }
    },
    dispose() {
      cups.dispose()
      sandMaps?.dispose()
      fallbackVisibilityGrid.dispose()
      sharedVisibility.nodes.clear()
    },
    bind(material: Material, inputs: SurfaceInputs) {
      if (bindings.has(material)) return
      bindings.set(material, isWebGPUClamMaterial(material) ? { ...inputs, clamUniforms } : inputs)
      // The graph captures live uniforms for this individual fish or colony.
      material.customProgramCacheKey = () => 'reef-webgpu-' + material.id
    },
  }
}
