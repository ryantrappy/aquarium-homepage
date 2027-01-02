import { corallites, reliefNormal } from './webgpu-corallites'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { attribute, float, mix, positionGeometry, smoothstep, step, varying, vec3 } from 'three/tsl'

/**
 * Pure TypeScript reference for the subtle subsurface wrap-light curve that lifts
 * harsh black undersides on raised radial Acropora corallites while preserving
 * deep royal-purple/cobalt branch contrast.
 */
export function evaluateAcroporaCoralliteWrap(upY: number, heightRatio: number): number {
  if (!Number.isFinite(upY) || !Number.isFinite(heightRatio)) return 0
  const h = Math.max(0, Math.min(1, heightRatio))
  const shadeT = Math.max(0, Math.min(1, (upY - -0.72) / (0.08 - -0.72)))
  const shadedSide = 1 - shadeT * shadeT * (3 - 2 * shadeT)
  return shadedSide * (0.045 + 0.055 * h)
}

// The original mesh already carries the large radial cups. Keep the
// granular tissue between them finer, with softer, shallower pores.
export function shadeWebGPUAcropora(
  node: MeshStandardNodeMaterial, map: DataTexture, baseColor: Node<'vec3'>, branchHeight: number,
  up: Node<'float'>, sun: Node<'float'>, rim: Node<'float'>, emission: Node<'vec3'>,
  branchPolyps = false,
) {
  const height = positionGeometry.y.div(Math.max(.05, branchHeight)).clamp()
  const mask = attribute('branchTissue', 'vec4')
  const extension = mask.r
  const detail = corallites(map, .0048 + .0022 * branchHeight)
  const grain = corallites(map, .00135).b.sub(.5)
  // Shade the rock-bound foot as one opaque, encrusting mass. Exposed
  // radial cups higher up carry crisp raised corallite lips and dark pores.
  const exposed = smoothstep(.035, .215, height.add(detail.b.sub(.5).mul(.041)))
  const tip = smoothstep(.22, .94, extension).mul(detail.b.mul(.24).add(.84)).mul(exposed)
  const sunlit = sun.mul(.52).add(.48).mul(mask.a.mul(.58).add(.42))
  const coenosteum = detail.r.mul(detail.b.mul(.96).add(.34)).mul(mask.g.oneMinus())
  const lip = mask.g.mul(sunlit).mul(.72).add(coenosteum.mul(1.18)).mul(exposed)
  const pore = mask.b.mul(.84).add(detail.g.mul(detail.b).mul(.88)).oneMinus()
  // Keep the supplied violet, rose and olive varieties. Symbiotic warm
  // brown bases grade into rich hydrated coenosarc and luminous pigment-tinted
  // axial growth tips (never stark chalk-white paint blotches).
  const mature = smoothstep(.02, .82, height)
  const flank = positionGeometry.x.mul(32).add(positionGeometry.z.mul(17))
  const lobe = flank.sin().mul(positionGeometry.y.mul(12).sub(positionGeometry.z.mul(29)).cos())
  const brown = mix(vec3(.19, .095, .042), vec3(.34, .175, .072), lobe.mul(.50).add(.50))
  const pigment = baseColor.mul(vec3(1.66, 1.24, 1.22))
  const tissue = mix(brown, pigment, mature.mul(.62).add(.26).add(lobe.mul(.14)))
  const growthTip = pigment.mul(1.26).add(vec3(.14, .15, .24))
  const tint = mix(tissue, growthTip, tip.mul(.58))
  const polyp = mask.g.mul(detail.b).mul(sunlit)
  const skeleton = tint.mul(detail.b.mul(.88).add(.60).add(grain.mul(.78))).mul(pore)
    .add(tint.mul(.52).add(vec3(.145, .105, .095)).mul(lip))
    .mul(mask.a.mul(.56).add(.56))
  // Interpolate a tip mask from the moving vertices. Warm translucent
  // golden-tan polyp arms soften branch outlines without white sparkle.
  const arm = branchPolyps ? varying(step(.001, attribute('branchPolyp', 'vec4').w.abs())) : float(0)
  const crust = mix(vec3(.092, .039, .043), vec3(.253, .097, .135), detail.b)
    .mul(mask.a.mul(.42).add(.43))
  const veil = mix(vec3(.88, .64, .34), pigment.mul(.84).add(vec3(.22, .18, .10)), .44)
  const color = mix(crust, mix(skeleton, veil, arm), exposed)
  // Hydrated wet SPS coenosarc mucus sheen over crisp calcareous micro-relief.
  node.roughnessNode = mix(mix(float(.36), float(.16), detail.a), float(.22), arm)
  node.normalNode = reliefNormal(detail.a.mul(.0042).add(grain.mul(.00052)).mul(arm.oneMinus()).mul(exposed))

  const wrap = smoothstep(-.72, .08, up).oneMinus().mul(height.mul(.055).add(.045))
  const scatter = rim.pow(1.75).mul(tip.mul(.24).add(lip.mul(.28)).add(.12))
  const bounce = color.mul(wrap.add(scatter).add(polyp.mul(.14)).add(.19))
  const transmission = growthTip.mul(tip).mul(sun.mul(.08).add(.04))
    .add(veil.mul(arm).mul(exposed).mul(rim.mul(.62).add(sun.oneMinus().mul(.54)).add(.34)))
  // Excitation is applied by the fixture. Confine emission to new tissue
  // and raised polyps even in the actinic phase.
  const fluorescence = pigment.mul(1.52).add(vec3(.065, .15, .20)).mul(tip.mul(.62).add(lip.mul(.34)))
    .add(vec3(.18, .44, .28).mul(polyp))
    .add(veil.mul(vec3(.92, 1.38, .98)).mul(arm))
  return { color, emission: emission.add(bounce).add(transmission), fluorescence: fluorescence.mul(exposed) }
}
