import { MeshStandardNodeMaterial, ShaderMaterial, type Material, type CubeTexture, type DataTexture, type Node, type WebGPURenderer } from 'three/webgpu'
import {
  output, vec4, wgslFn, abs, dot, float, materialColor, materialEmissive, materialRoughness, max, mix, normalViewGeometry,
  normalWorldGeometry, positionGeometry, positionViewDirection, positionWorld, reference, smoothstep,
  texture, texture3D, uv, materialNormal, dFdx, dFdy, positionView, cross, normalize, vec2, vec3, vertexColor, color as rgb,
} from 'three/tsl'
import { fixtureShader } from './webgpu-fixture'
import type { SurfaceInputs } from './surface-inputs'
import { fishPosition, coralPosition } from './webgpu-motion'
import { rearWater, waterMaterial, waveField } from './webgpu-water'
import { CAUSTIC_SAMPLE_WARP } from './underwater-optics'
import { rockSurface } from './webgpu-rock'

const fixture = wgslFn<[Node, Node, Node]>(fixtureShader)

function shade(node: MeshStandardNodeMaterial, inputs: SurfaceInputs) {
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
    const skin = node.defines?.FISH_EYE ? float(0) : smoothstep(.09, .23, materialRoughness)
    node.roughnessNode = max(materialRoughness, skin.mul(.54))
    const below = up.negate().max(0)
    const bounce = below.mul(.34).add(.10)
    emission = emission.add(color.mul(skin).mul(node.defines?.FISH_FIN ? bounce.add(.36).add(below.mul(.26)) : bounce))
    if (node.defines?.CARDINAL_FIN) {
      node.opacityNode = alpha.mul(2.15).min(.78)
      emission = emission.add(vec3(.24,.28,.32).mul(alpha.mul(2.15).min(.78)))
    }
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
  if (grade?.kind === 'coral') {
    const sun = smoothstep(-.22, .58, up)
    if (grade.branchHeight) {
      const tip = smoothstep(.52, .98, positionGeometry.y.div(grade.branchHeight)).mul(sun.mul(.5).add(.5))
      color = mix(color, color.mul(vec3(1.65,1.75,1.5)).add(vec3(.07,.085,.16)), tip)
        .mul(sun.mul(.25).add(.75))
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
    } else {
      emission = emission.add(color.mul(fluorescence.add(scatter)))
    }
  }
  if (inputs.coralMask) {
    // COLOR_0 on the companion colonies contains growth and contact masks.
    const u = inputs.coralMask
    const mask = vertexColor()
    const tip = mask.g.clamp()
    const contact = mask.a.mul(.72).add(.28)
    const transmission = rim.pow(1.85).mul(u.uSubsurfaceStrength.value).mul(tip.mul(.55).add(.45))
    const glow = tip.pow(1.35).mul(rim.mul(.60).add(.40)).mul(u.uFluorescenceStrength.value * u.uActinicLevel.value)
    emission = emission.add(color.mul(transmission).add(rgb(u.uFluorescenceTint.value).mul(glow)).mul(contact))
    node.aoNode = contact
  }
  if (inputs.sand) {
    const z = positionWorld.z
    if (node.map) {
      const p = positionWorld.xz
      const rotate = (v: Node<'vec2'>) => vec2(dot(v,vec2(.7986355,.601815)),dot(v,vec2(-.601815,.7986355)))
      const signal = p.x.mul(.65).add(p.y.mul(.78).cos()).sin().mul(.32)
        .add(p.x.mul(1.4).sub(p.y.mul(1.2)).cos().mul(.18)).add(.5)
      const blend = smoothstep(.28,.72,signal)
      const fine = texture(node.map, p.mul(1.35)).rgb
      const coarse = texture(node.map, rotate(p.mul(.52)).add(vec2(.37,.71))).rgb
      const grit = texture(node.map, rotate(p.mul(vec2(118,56))).div(node.map.width)).rgb
      color = mix(fine,coarse,blend).mul(blend.mul(.20).add(.90))
        .mul(grit.sub(vec3(.76,.71,.62)).mul(1.40).add(1).clamp(.60,1.23))
    }
    const ripple = positionWorld.x.mul(2.45).add(z.mul(1.15)).add(z.mul(1.5).sin().mul(.45)).sin().mul(.34)
      .add(z.mul(3.2).sub(positionWorld.x.mul(1.3)).cos().mul(.16)).add(.5)
    color = color.mul(mix(vec3(.46,.55,.93), vec3(.84,.78,.84), smoothstep(.2,.85,ripple)))
      .mul(mix(vec3(.18,.30,.50), vec3(.96,.95,.92), smoothstep(-5.2,-.4,z)))
    for (const footprint of inputs.sand.uContactFootprints.value.slice(0, inputs.sand.uContactCount.value)) {
      const f = reference('value', 'vec4', { value: footprint })
      const radius = positionWorld.xz.sub(f.xy).div(f.zw.mul(.92)).length()
      color = color.mul(smoothstep(.55,1.55,radius).mul(.58).add(.42))
    }
  }
  if (caustics) {
    const light = fixture(positionWorld, up, float(fish ? 1 : 0)) as Node<'vec3'>
    node.outputNode = vec4(output.rgb.mul(light), output.a)
    const u = caustics
    const t = reference('value','float',u.uCausticTime)
    const sun = u.uSunDir.value
    const distance = positionWorld.y.negate().add(u.uSurfaceY.value).max(0).div(Math.max(.2,sun.y))
    const point = positionWorld.xz.add(vec2(sun.x,sun.z).mul(distance))
    const wave = waveField(point,t)
    const warp = wave.yz.mul(CAUSTIC_SAMPLE_WARP)
    const a = point.add(warp).mul(u.uCausticScaleA.value).add(vec2(.024,-.015).mul(t))
    const second = point.sub(warp.mul(.85))
    const b = vec2(dot(second,vec2(.8,.6)),dot(second,vec2(-.6,.8))).mul(u.uCausticScaleB.value).add(vec2(-.031,.020).mul(t))
    const ridge = smoothstep(u.uCausticThreshold.value,.84,texture(u.uCausticMap.value,a).r)
    const accent = smoothstep(.22,.82,texture(u.uCausticMap.value,b).r)
    const mask = up.max(0).mul(distance.mul(-.045).add(1).clamp())
    const focus = ridge.pow(1.35).mul(accent.mul(.48).add(.62)).mul(mask)
      .mul(wave.w.mul(u.uFocusGain.value).add(.76).clamp(.30,1.15))
    color = color.mul(mask.mul(ridge.oneMinus()).mul(-u.uCausticDarkening.value).add(1))
    color = color.mul(focus.mul(u.uCausticMaxAdd.value).mul(.55).add(1))
    emission = emission.add(color.mul(focus).mul(u.uCausticMaxAdd.value * .25))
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
    if (node instanceof MeshStandardNodeMaterial) shade(node, inputs)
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
