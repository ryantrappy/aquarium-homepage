import { MeshStandardNodeMaterial, ShaderMaterial, type Material, type CubeTexture, type DataTexture, type Node, type Vector4, type WebGPURenderer } from 'three/webgpu'
import {
  abs, color as rgb, diffuseColor, dot, float, materialColor, materialEmissive, materialRoughness, mix, normalViewGeometry, normalWorldGeometry,
  positionLocal, positionViewDirection, positionWorld, reference, smoothstep, step, texture, texture3D, uv, vec3, vertexColor, wgslFn,
} from 'three/tsl'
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
import { clamPosition, createWebGPUClamUniforms, getWebGPUClamPart, isWebGPUClamMaterial, shadeReactiveWebGPUClam, type WebGPUClamUniforms } from './webgpu-clam'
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
import { createCoralliteMap, reliefNormal } from './webgpu-corallites'
import { shadeCoralTissue } from './webgpu-coral-tissue'

const fixture = wgslFn<[Node, Node, Node, Node, Node, Node, Node]>(fixtureShader)
const fixtureExcitation = wgslFn<[Node, Node]>(fixtureExcitationShader)

type BoundInputs = SurfaceInputs & { clamUniforms?: WebGPUClamUniforms }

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
    // Natural compacted aragonite cross-section along the bottom front glass (no harsh dark bezel bar).
    const y = uv().y
    const edge = mix(rgb('#726c62'), rgb('#9d9485'), smoothstep(.16,.46,y))
    const strata = mix(edge, rgb('#cbc0ab'), smoothstep(.64,.88,y)).mul(photoperiod.sandEdgeTint)
      .mul(mix(vec3(1), vec3(.69, .84, 1.37), photoperiod.reefDaylight))
    const bed = aragoniteGrains(getSandMaps().grains, positionWorld.xy)
    const reef = photoperiod.blackwaterMix.oneMinus()
    node.colorNode = strata.mul(mix(vec3(1), bed.color, reef))
    node.emissiveNode = strata.mul(bed.color).mul(reef).mul(.19)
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
  }
  if (caustics) {
    // Porous limestone catches diffuse light from a wider range of angles.
    let incident = up
    if (grade?.kind === 'rock') incident = mix(up, float(.42), .39)
    else if (tissue || inputs.coralMask || grade?.branchHeight) incident = mix(up, float(.32), .38)
    const light = fixture(
      positionWorld,
      incident,
      float(fish ? 1 : 0),
      photoperiod.fixtureShade,
      photoperiod.fixtureCrown,
      photoperiod.fixtureFishShade,
      photoperiod.fixtureFishCrown,
    ) as Node<'vec3'>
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
      shade(node, inputs, cups, getSandMaps, photoperiod, material, fishShadowSlots, reefFlow, anemoneDeflection, polypResponse)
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
      clamUniforms.uClamRetract.value = Number.isFinite(retract) ? Math.max(0, Math.min(1, retract)) : 0
      clamUniforms.uClamBreathTime.value = Number.isFinite(breathTime) ? Math.max(0, breathTime) : 0
    },
    setAnemoneDeflection(slots: readonly WebGPUAnemoneDeflectorSlot[]) {
      writeWebGPUAnemoneDeflectionUniforms(anemoneDeflection, slots)
    },
    setCoralPolypResponse(state: CoralPolypResponseState) {
      writeWebGPUCoralPolypUniforms(polypResponse, state)
    },
    setSandContacts(...args: Parameters<ReefSandMaps['updateContacts']>) {
      if (args[0] || sandMaps) getSandMaps().updateContacts(...args)
    },
    dispose() {
      cups.dispose()
      sandMaps?.dispose()
    },
    bind(material: Material, inputs: SurfaceInputs) {
      if (bindings.has(material)) return
      bindings.set(material, isWebGPUClamMaterial(material) ? { ...inputs, clamUniforms } : inputs)
      // The graph captures live uniforms for this individual fish or colony.
      material.customProgramCacheKey = () => 'reef-webgpu-' + material.id
    },
  }
}
