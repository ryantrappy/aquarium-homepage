import { corallites, reliefNormal } from './webgpu-corallites'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl'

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

// The original mesh already carries large hollow radial cups. Grow a
// second scale of fine corallites in the smooth tissue between them.
export function shadeWebGPUAcropora(
  node: MeshStandardNodeMaterial, map: DataTexture, baseColor: Node<'vec3'>, branchHeight: number,
  up: Node<'float'>, sun: Node<'float'>, rim: Node<'float'>, emission: Node<'vec3'>,
) {
  const height = positionGeometry.y.div(Math.max(.05, branchHeight)).clamp()
  const tip = smoothstep(.67, 1.04, height).mul(sun.mul(.45).add(.55))
  const detail = corallites(map, .008 + .004 * branchHeight)
  const lip = detail.r.mul(1.07).mul(detail.b.mul(.83).add(.57)).mul(height.mul(.75).add(.37))
  const pore = detail.g.mul(.46).oneMinus()
  const tissue = mix(baseColor.mul(vec3(1.35, 1.12, 1.15)), vec3(.28, .092, .027), height.oneMinus().pow(2).mul(.76))
  const newGrowth = tissue.mul(vec3(1.25, 1.35, 1.22)).add(vec3(.14, .181, .237))
  const tint = mix(tissue, newGrowth, tip)
  let color = tint.mul(detail.b.mul(.93).add(.62)).add(tint.mul(.91).add(vec3(.122, .083, .046)).mul(lip))
  // Extend the pale rim onto the inward sloping walls. A slight warm
  // fleck keeps the feeding tissue distinct in a dark axial cup.
  const polyp = detail.r.mul(detail.b).mul(rim).mul(height)
  color = color.mul(pore).add(vec3(.35, .213, .128).mul(polyp))
  node.roughnessNode = mix(float(.72), float(.49), detail.a)
  node.normalNode = reliefNormal(detail.a.mul(.0043))
  const wrap = smoothstep(-.72, .08, up).oneMinus().mul(height.mul(.055).add(.045))
  const scatter = rim.pow(2).mul(tip.mul(.34).add(lip.mul(.26)))
  return { color, emission: emission.add(color.mul(wrap.add(scatter).add(polyp.mul(.41)).add(.21))) }
}
