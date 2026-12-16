import { MeshStandardNodeMaterial, ShaderMaterial, type Material, type CubeTexture, type DataTexture, type Node, type WebGPURenderer } from 'three/webgpu'
import {
  output, vec4, wgslFn, abs, dot, float, materialColor, materialEmissive, materialRoughness, max, mix, normalViewGeometry,
  normalWorldGeometry, positionGeometry, positionViewDirection, positionWorld, reference, smoothstep,
  texture, texture3D, uv, materialNormal, dFdx, dFdy, positionView, cross, normalize, vec2, vec3, vertexColor, color as rgb,
} from 'three/tsl'
import { shadeWebGPUSand } from './webgpu-sand'
import { fixtureShader } from './webgpu-fixture'
import type { SurfaceInputs } from './surface-inputs'
import { fishPosition, coralPosition } from './webgpu-motion'
import { getWebGPUClamPart, shadeWebGPUClam } from './webgpu-clam'
import { shadeWebGPUFish } from './webgpu-fish-shading'
import { rearWater, waterMaterial, waveField } from './webgpu-water'
import { applyWebGPUCaustics } from './webgpu-caustics'
import { getWebGPUTerraceColonyId, shadeWebGPUTerraceCoral } from './webgpu-terrace'
import { rockSurface } from './webgpu-rock'
import { shadeWebGPUAcropora } from './webgpu-acropora'
import { applyWebGPUSpeciesPolish, getWebGPUFishSpecies } from './webgpu-species-polish'
import { isWebGPUAnemoneMaterial, shadeWebGPUAnemone } from './webgpu-anemone'

const fixture = wgslFn<[Node, Node, Node]>(fixtureShader)

function shade(node: MeshStandardNodeMaterial, inputs: SurfaceInputs, sourceMaterial?: Material) {
  const { grade, caustics, fish, sway } = inputs
  if (inputs.layer === 'rear') node.colorNode = rearWater()
  if (inputs.layer === 'sandEdge') {
    const y = uv().y
    const edge = mix(rgb('#262936'), rgb('#6d6558'), smoothstep(.23,.27,y))
    node.colorNode = mix(edge, rgb('#c6baa4'), smoothstep(.80,.84,y))
  }
  if (fish) node.positionNode = fishPosition(fish)
  if (sway) node.positionNode = coralPosition(sway, inputs.hammer)
  let color = materialColor.rgb
  let emission: Node<"vec3"> = materialEmissive
  const up = normalWorldGeometry.y
  const rim = abs(dot(normalViewGeometry, positionViewDirection)).clamp().oneMinus()
  const alpha = node.map ? texture(node.map).a : float(1)
  if (fish) {
    emission = shadeWebGPUFish(node, inputs, color, up, rim, alpha, emission)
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
    const dx = dFdx(positionView), dy = dFdy(positionView)
    const u = cross(dy,materialNormal), v = cross(materialNormal,dx)
    const det = dot(dx,u)
    const slope = u.mul(dFdx(stone.a)).add(v.mul(dFdy(stone.a)))
    const gradient = slope.mul(det.sign()).div(abs(det).max(1e-10))
    node.normalNode = normalize(materialNormal.sub(gradient.div(gradient.length().mul(1.25).max(1))))
    emission = emission.add(color.mul(vec3(.28, .19, .11)).mul(smoothstep(-.25, .65, up).mul(-.8).add(1)))
  }
  if (inputs.hammer) {
    // Grade the polyp pigment itself. Three normally multiplies COLOR_0
    // into diffuse only, after fluorescence, caustics and fill are chosen.
    node.vertexColors = false
    const tissue = vertexColor()
    // Mottle the pigment in rest coordinates so it travels with the skin.
    const p = positionGeometry.mul(635)
    const fleck = p.x.add(p.z.mul(2.2).sin()).sin().mul(p.z.sub(p.y).cos())
      .add(p.y.add(p.z).mul(2.7).sin().mul(p.x.mul(1.7).cos()).mul(.62))
    color = tissue.rgb.mul(fleck.mul(.19).add(1))
    // Longer optical path at grazing angles. Preserve the opaque foot.
    const grazing = rim.mul(.41).add(.82)
    node.opacityNode = mix(float(1), tissue.a.mul(grazing), smoothstep(0, .24, uv(1).x)).mul(node.opacity)
    node.roughnessNode = float(.31)
  }
  const isAnemone = Boolean(sourceMaterial && isWebGPUAnemoneMaterial(sourceMaterial))
  if (isAnemone) {
    const shaded = shadeWebGPUAnemone(node, up, rim, emission)
    color = shaded.color
    emission = shaded.emission
  }
  if (grade?.kind === 'coral' && !isAnemone) {
    const sun = smoothstep(-.22, .58, up)
    if (grade.branchHeight) {
      const acro = shadeWebGPUAcropora(node, color, grade.branchHeight, up, sun, rim, emission)
      color = acro.color
      emission = acro.emission
    }
    const hi = color.r.max(color.g).max(color.b)
    const lo = color.r.min(color.g).min(color.b)
    const fluorescence = smoothstep(.22,.78,hi.sub(lo).div(hi.max(.05))).mul(sun.mul(.72).add(.28)).mul(grade.fluorescence ?? 0)
    const scatter = rim.pow(2.6).mul(grade.subsurfaceRim ?? 0).mul(sun.mul(.90).add(.10))
    if (inputs.hammer) {
      const tip = smoothstep(.79, .995, uv(1).x)
      const thin = vertexColor().a.oneMinus()
      const transmit = thin.mul(.88).add(rim.pow(2).mul(thin).mul(1.4))
      const glow = tip.mul(sun.mul(.42).add(.23)).mul(uv(1).y.mul(.8).add(.45))
      emission = emission.add(color.mul(transmit.add(scatter)))
        .add(vec3(.17, .70, .16).mul(glow))
        .add(vec3(.15, .42, .49).mul(thin).mul(rim.pow(3)))
    } else if (sourceMaterial && getWebGPUClamPart(sourceMaterial)) {
      const clam = shadeWebGPUClam(node, color, up, rim, emission, getWebGPUClamPart(sourceMaterial)!)
      color = clam.color
      emission = clam.emission
    } else {
      emission = emission.add(color.mul(fluorescence.add(scatter)))
    }
  }
  if (inputs.coralMask) {
    // COLOR_0 on the companion colonies contains growth and contact masks.
    const terrace = shadeWebGPUTerraceCoral(
      node, inputs.coralMask, color, up, rim, emission, getWebGPUTerraceColonyId(sourceMaterial),
    )
    color = terrace.color
    emission = terrace.emission
  }
  if (inputs.sand) {
    color = shadeWebGPUSand(node, inputs.sand, color)
  }
  if (caustics) {
    const light = fixture(positionWorld, up, float(fish ? 1 : 0)) as Node<'vec3'>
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
export function createSurfaceLibrary(renderer: WebGPURenderer, probe: CubeTexture, led: DataTexture) {
  const bindings = new WeakMap<Material, SurfaceInputs>()
  const standard = renderer.library.fromMaterial.bind(renderer.library)
  renderer.library.fromMaterial = material => {
    const inputs = bindings.get(material)
    if (!inputs) return standard(material)
    const node = material instanceof ShaderMaterial
      ? waterMaterial(material, inputs.layer, probe, led)
      : standard(material)
    if (node instanceof MeshStandardNodeMaterial) shade(node, inputs, material)
    if (inputs.sway || inputs.fish || inputs.caustics || material instanceof ShaderMaterial) {
      // Three r187 inspects builder.material (the source), so it misses
      // the live nodes added by conversion. Otherwise fixed meshes can
      // keep the first frame's uniforms until the camera moves.
      const observe = node.setupObserver.bind(node)
      node.setupObserver = builder => {
        const observer = observe(builder)
        observer.hasNode = true
        return observer
      }
    }
    return node
  }
  return {
    bind(material: Material, inputs: SurfaceInputs) {
      if (bindings.has(material)) return
      bindings.set(material, inputs)
      // The graph captures live uniforms for this individual fish or colony.
      material.customProgramCacheKey = () => 'reef-webgpu-' + material.id
    },
  }
}
