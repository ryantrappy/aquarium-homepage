import { MeshStandardNodeMaterial, ShaderMaterial, type Material, type CubeTexture, type DataTexture, type Node, type Vector4, type WebGPURenderer } from 'three/webgpu'
import {
  abs, color as rgb, dot, float, materialColor, materialEmissive, mix, normalViewGeometry, normalWorldGeometry,
  positionViewDirection, positionWorld, smoothstep, texture, texture3D, uv, vec3, vertexColor, wgslFn,
} from 'three/tsl'
import { shadeWebGPUSand } from './webgpu-sand'
import { fixtureShader } from './webgpu-fixture'
import type { SurfaceInputs } from './surface-inputs'
import { fishPosition, coralPosition } from './webgpu-motion'
import { clamPosition, createWebGPUClamUniforms, getWebGPUClamPart, isWebGPUClamMaterial, shadeReactiveWebGPUClam, type WebGPUClamUniforms } from './webgpu-clam'
import { shadeWebGPUFish } from './webgpu-fish-shading'
import { getWebGPUFishFinSpecies } from './webgpu-fish-fins'
import { rearWater, waterMaterial, waveField } from './webgpu-water'
import { applyWebGPUCaustics } from './webgpu-caustics'
import { getWebGPUTerraceColonyId, shadeWebGPUTerraceCoral } from './webgpu-terrace'
import { WEBGPU_ROCK_UNDERSIDE_BOUNCE, rockSurface } from './webgpu-rock'
import { shadeWebGPUAcropora } from './webgpu-acropora'
import { applyWebGPUSpeciesPolish, getWebGPUFishSpecies } from './webgpu-species-polish'
import { isWebGPUAnemoneMaterial, shadeWebGPUAnemone } from './webgpu-anemone'
import { createCoralliteMap, reliefNormal } from './webgpu-corallites'
import { shadeCoralTissue } from './webgpu-coral-tissue'

const fixture = wgslFn<[Node, Node, Node]>(fixtureShader)

type BoundInputs = SurfaceInputs & { clamUniforms?: WebGPUClamUniforms }

function shade(
  node: MeshStandardNodeMaterial,
  inputs: BoundInputs,
  cups: DataTexture,
  sourceMaterial?: Material,
  fishShadowSlots?: readonly Vector4[],
) {
  const { grade, caustics, fish, sway } = inputs
  if (inputs.layer === 'rear') node.colorNode = rearWater()
  if (inputs.layer === 'sandEdge') {
    // Natural compacted aragonite cross-section along the bottom front glass (no harsh dark bezel bar).
    const y = uv().y
    const edge = mix(rgb('#726c62'), rgb('#9d9485'), smoothstep(.16,.46,y))
    node.colorNode = mix(edge, rgb('#cbc0ab'), smoothstep(.64,.88,y))
  }
  const clamPart = sourceMaterial ? getWebGPUClamPart(sourceMaterial) : undefined
  const { clamUniforms } = inputs
  if (fish) node.positionNode = fishPosition(fish)
  else if (clamPart && clamUniforms) node.positionNode = clamPosition(clamPart, clamUniforms)
  else if (sway) node.positionNode = coralPosition(sway, inputs.hammer, inputs.tissue)
  let color = materialColor.rgb
  let emission: Node<'vec3'> = materialEmissive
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
  if (grade?.kind === 'rock') {
    const stone = rockSurface(grade.stoneMap)
    color = stone.rgb
    node.normalNode = reliefNormal(stone.a)
    // Cool cyan-aqua aragonite sand bounce under overhangs/arch ceilings plus gentle ambient fill.
    const underside = smoothstep(-.25, .65, up).mul(-.78).add(1)
    emission = emission.add(color.mul(vec3(...WEBGPU_ROCK_UNDERSIDE_BOUNCE)).mul(underside))
      .add(vec3(.009, .013, .022).mul(underside))
  }
  const tissue = inputs.hammer ? 'hammer' : inputs.tissue
  if (tissue) {
    const shaded = shadeCoralTissue(node, tissue, cups, color, up, rim)
    color = shaded.color
    emission = shaded.emission
  } else if (sourceMaterial && isWebGPUAnemoneMaterial(sourceMaterial)) {
    const shaded = shadeWebGPUAnemone(node, up, rim, emission)
    color = shaded.color
    emission = shaded.emission
  } else if (grade?.kind === 'coral') {
    const sun = smoothstep(-.22, .58, up)
    if (grade.branchHeight) {
      if (node.vertexColors) {
        node.vertexColors = false
        color = color.mul(vertexColor().rgb)
      }
      const acro = shadeWebGPUAcropora(node, cups, color, grade.branchHeight, up, sun, rim, emission)
      color = acro.color
      emission = acro.emission
    }
    const hi = color.r.max(color.g).max(color.b)
    const lo = color.r.min(color.g).min(color.b)
    const fluorescence = smoothstep(.22,.78,hi.sub(lo).div(hi.max(.05))).mul(sun.mul(.72).add(.28)).mul(grade.fluorescence ?? 0)
    const scatter = rim.pow(2.6).mul(grade.subsurfaceRim ?? 0).mul(sun.mul(.90).add(.10))
    if (clamPart && clamUniforms) {
      const clam = shadeReactiveWebGPUClam(node, color, up, rim, emission, clamUniforms, clamPart)
      color = clam.color
      emission = clam.emission
    } else {
      emission = emission.add(color.mul(fluorescence.add(scatter)))
    }
  }
  if (inputs.coralMask) {
    // COLOR_0 on the companion colonies contains growth and contact masks.
    const terrace = shadeWebGPUTerraceCoral(
      node, inputs.coralMask, cups, color, up, rim, emission, getWebGPUTerraceColonyId(sourceMaterial),
    )
    color = terrace.color
    emission = terrace.emission
  }
  if (inputs.sand) {
    color = shadeWebGPUSand(node, inputs.sand, color, fishShadowSlots)
  }
  if (caustics) {
    const incident = tissue || inputs.coralMask || grade?.branchHeight ? mix(up, float(.32), .38) : up
    const light = fixture(positionWorld, incident, float(fish ? 1 : 0)) as Node<'vec3'>
    node.outputNode = applyWebGPUCaustics(inputs, light, up)
  }
  if (inputs.visibility) {
    const { grid, layout: { origin, scale } } = inputs.visibility
    const point = positionWorld.sub(vec3(origin.x,origin.y,origin.z)).div(scale)
    const probe = point.add(normalWorldGeometry.mul(.018)).add(vec3(2.5,.125,1)).div(vec3(5,2.5,2))
    const visibility = texture3D(grid,probe)
    const contact = smoothstep(.32,.96,visibility.r)
    color = color.mul(visibility.b.mul(.33).add(.76)).mul(contact.mul(.22).add(.78))
    const ao = contact.mul(.33).add(.67).mul(visibility.g.mul(.55).add(.58))
    node.aoNode = inputs.coralMask ? ao.mul(vertexColor().a.mul(.72).add(.28)) : ao
    emission = emission.mul(visibility.b.mul(.32).add(.68))
      .add(color.mul(vec3(.08,.115,.16)).mul(visibility.g).mul(contact))
  }
  if (!inputs.layer) {
    if (node.transparent && !node.opacityNode) node.opacityNode = alpha.mul(node.opacity)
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
) {
  const cups = createCoralliteMap()
  const clamUniforms = createWebGPUClamUniforms()
  const bindings = new WeakMap<Material, BoundInputs>()
  const standard = renderer.library.fromMaterial.bind(renderer.library)
  renderer.library.fromMaterial = material => {
    const inputs = bindings.get(material)
    if (!inputs) return standard(material)
    const node = material instanceof ShaderMaterial
      ? waterMaterial(material, inputs.layer, probe, led)
      : standard(material)
    if (node instanceof MeshStandardNodeMaterial) shade(node, inputs, cups, material, fishShadowSlots)
    if (inputs.sway || inputs.fish || inputs.caustics || material instanceof ShaderMaterial) {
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
    dispose: () => cups.dispose(),
    bind(material: Material, inputs: SurfaceInputs) {
      if (bindings.has(material)) return
      bindings.set(material, isWebGPUClamMaterial(material) ? { ...inputs, clamUniforms } : inputs)
      // The graph captures live uniforms for this individual fish or colony.
      material.customProgramCacheKey = () => 'reef-webgpu-' + material.id
    },
  }
}
