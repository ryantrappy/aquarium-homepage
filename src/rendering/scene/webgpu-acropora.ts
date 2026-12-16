import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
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

/**
 * Refines branching SPS Acropora shading on WebGPU (`AQ-70.11.6`):
 * - Softens dark faceted radial corallite undersides via restrained living-tissue wrap translucency.
 * - Highlights true upper axial growing tips and subtle radial cup rims without chalky washout.
 * - Uses waxy living-coenosarc roughness to calm harsh decimation faceting on Standard.
 */
export function shadeWebGPUAcropora(
  node: MeshStandardNodeMaterial,
  baseColor: Node<'vec3'>,
  branchHeight: number,
  up: Node<'float'>,
  sun: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const heightNorm = positionGeometry.y.div(Math.max(0.05, branchHeight)).clamp(0, 1)
  const axialTip = smoothstep(0.60, 0.99, heightNorm).mul(sun.mul(0.45).add(0.55))

  // Subtle organic micro-coenosarc polyp texture along the calcareous branches.
  const p = positionGeometry.mul(155)
  const polypGrain = p.x.add(p.z.mul(1.8).sin()).sin().mul(p.y.sub(p.x).cos()).mul(0.045).add(1.0)

  // Restrained translucent pale growing tips & delicate radial corallite cup lips.
  const luma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
  const radialCup = smoothstep(0.26, 0.70, luma).mul(rim.mul(0.60).add(0.40)).mul(heightNorm.mul(0.55).add(0.45))
  const growingLip = baseColor.mul(vec3(1.42, 1.48, 1.40)).add(vec3(0.045, 0.052, 0.085))

  let color = mix(baseColor, growingLip, axialTip.mul(0.84).add(radialCup.mul(0.14)).clamp(0, 1))
  color = color.mul(polypGrain).mul(sun.mul(0.24).add(0.76))

  // Waxy matte living coenosarc roughness calms faceted specular on decimated corallites.
  node.roughnessNode = mix(float(0.64), float(0.48), axialTip.max(radialCup))

  // Restrained wrap-transmission targeted strictly at steep corallite undersides (preserves deep shadow relief).
  const wrapFill = smoothstep(-0.72, 0.08, up).oneMinus().mul(heightNorm.mul(0.055).add(0.045))
  const cupRimGlow = growingLip.mul(rim.pow(2.4)).mul(axialTip.mul(0.65).add(radialCup.mul(0.35))).mul(0.09)
  const nextEmission = emission.add(color.mul(wrapFill)).add(cupRimGlow)

  return { color, emission: nextEmission }
}
