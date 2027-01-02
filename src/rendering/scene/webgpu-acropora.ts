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
  const detail = corallites(map, .0065 + .0029 * branchHeight)
  const grain = corallites(map, .00145).b.sub(.5)
  // Shade the rock-bound foot as one opaque, encrusting mass. Tiny
  // exposed cups higher up keep their individual bright lips.
  const exposed = smoothstep(.035, .215, height.add(detail.b.sub(.5).mul(.041)))
  const tip = smoothstep(.08, .84, extension).mul(detail.b.mul(.24).add(.88)).mul(exposed)
  const sunlit = sun.mul(.45).add(.55).mul(mask.a.mul(.52).add(.48))
  const coenosteum = detail.r.mul(detail.b.mul(.90).add(.35)).mul(mask.g.oneMinus())
  const lip = mask.g.mul(sunlit).mul(.54).add(coenosteum.mul(.92)).mul(exposed)
  const pore = mask.b.mul(.73).add(detail.g.mul(detail.b).mul(.79)).oneMinus()
  // Keep the supplied violet, rose and olive varieties. Brown symbiotic
  // tissue dominates the established stems, paling towards each active tip.
  const mature = smoothstep(.03, .91, height)
  const flank = positionGeometry.x.mul(32).add(positionGeometry.z.mul(17))
  const lobe = flank.sin().mul(positionGeometry.y.mul(12).sub(positionGeometry.z.mul(29)).cos())
  const brown = mix(vec3(.29, .125, .036), vec3(.47, .245, .07), lobe.mul(.50).add(.50))
  const pigment = baseColor.mul(vec3(1.55, 1.19, 1.05))
  const tissue = mix(brown, pigment, mature.mul(.50).add(.24).add(lobe.mul(.145)))
  const ivory = vec3(.62, .53, .38).add(pigment.mul(.59))
  const tint = mix(tissue, ivory, tip.mul(.82))
  const polyp = mask.g.mul(detail.b).mul(sunlit)
  const skeleton = tint.mul(detail.b.mul(.82).add(.69).add(grain.mul(.62))).mul(pore)
    .add(tint.mul(.43).add(vec3(.185, .102, .049)).mul(lip))
    .mul(mask.a.mul(.51).add(.65))
  // Interpolate a tip mask from the moving vertices. The fine arms
  // transmit light and don't carry another layer of skeletal pores.
  const arm = branchPolyps ? varying(step(.001, attribute('branchPolyp', 'vec4').w.abs())) : float(0)
  const crust = mix(vec3(.092, .039, .043), vec3(.253, .097, .135), detail.b)
    .mul(mask.a.mul(.42).add(.43))
  // The distal whorl catches the lamp through the tissue even on the
  // shaded flank. Fade back to the colony pigment at the fixed collar.
  const veil = mix(baseColor, vec3(.81, .74, .56), .38)
  const color = mix(crust, mix(skeleton, veil, arm), exposed)
  node.roughnessNode = mix(mix(float(.82), float(.54), detail.a), float(.36), arm)
  node.normalNode = reliefNormal(detail.a.mul(.0022).add(grain.mul(.00029)).mul(arm.oneMinus()).mul(exposed))

  const wrap = smoothstep(-.72, .08, up).oneMinus().mul(height.mul(.055).add(.045))
  const scatter = rim.pow(2).mul(tip.mul(.25).add(lip.mul(.15)))
  const bounce = color.mul(wrap.add(scatter).add(polyp.mul(.10)).add(.22))
  const transmission = ivory.mul(tip).mul(sun.mul(.14).add(.07))
    .add(veil.mul(arm).mul(exposed).mul(rim.mul(.81).add(sun.oneMinus().mul(.78)).add(.39)))
  // Excitation is applied by the fixture. Confine emission to new tissue
  // and raised polyps even in the actinic phase.
  const fluorescence = pigment.mul(1.45).add(vec3(.075, .16, .18)).mul(tip.mul(.76).add(lip.mul(.23)))
    .add(vec3(.13, .37, .26).mul(polyp))
    .add(veil.mul(vec3(.82, 1.46, 1.15)).mul(arm))
  return { color, emission: emission.add(bounce).add(transmission), fluorescence: fluorescence.mul(exposed) }
}
