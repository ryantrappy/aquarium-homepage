import {
  Mesh,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, uv, vec3 } from 'three/tsl'

export const WEBGPU_CLAM_PRIMITIVE_ID = 'coral_17_tridacna_clam_rightfront'

const clamMaterials = new WeakSet<Material>()

/**
 * Pure TypeScript reference for the sinuous Tridacna maxima mantle iridophore
 * wave-band signal in local rest coordinates. Returns a smooth value in `[0, 1]`.
 */
export function evaluateTridacnaMantleBand(x: number, y: number, z: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return 0.5
  const warp = 0.65 * Math.sin(x * 28.0 + z * 22.0) + 0.35 * Math.cos(z * 34.0 - y * 24.0)
  const waveA = Math.sin(x * 54.0 + z * 26.0 + warp * 2.4)
  const waveB = Math.cos(z * 58.0 - x * 30.0 + warp * 1.9)
  return Math.max(0, Math.min(1, 0.5 + 0.34 * waveA + 0.16 * waveB))
}

export function isWebGPUClamMaterial(material: Material): boolean {
  return clamMaterials.has(material)
}

/**
 * Registers the right-front Tridacna clam materials exclusively on WebGPU.
 */
export function prepareWebGPUClam(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  if (object.userData.reefPrimitive?.id !== WEBGPU_CLAM_PRIMITIVE_ID) return
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  for (const mat of mats) {
    clamMaterials.add(mat)
  }
}

/**
 * Shades `coral_17_tridacna_clam_rightfront` on WebGPU with rich velvety deep
 * indigo inner mantle depth, sinuous iridescent turquoise/sapphire/violet
 * iridophore banding, grazing ruffled-edge translucency, and warm sunlit
 * calcareous outer shell scutes (AQ-70.11.5).
 */
export function shadeWebGPUClam(
  node: MeshStandardNodeMaterial,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const sun = smoothstep(-0.22, 0.58, up)
  const p = positionGeometry

  // Identify ONLY the warm brown-tan outer calcareous shell scutes (red-dominant & immobile uv1.x);
  // everything else (including the dark velvet inner siphon cavity) stays lush mantle tissue.
  const redToBlue = baseColor.r.div(baseColor.b.max(0.01))
  const isShell = smoothstep(1.10, 1.38, redToBlue)
    .mul(smoothstep(0.025, 0.075, baseColor.r))
    .mul(smoothstep(0.18, 0.03, uv(1).x))
  const mantleMask = isShell.oneMinus()
  const ruffleEdge = smoothstep(0.32, 0.90, uv(1).x)
  const throatDepth = smoothstep(0.02, 0.36, uv(1).x).mul(0.58).add(0.42)

  // Sinuous multi-scale iridophore wave-banding traveling with rest coordinates.
  const warp = p.x.mul(28.0).add(p.z.mul(22.0)).sin().mul(0.65)
    .add(p.z.mul(34.0).sub(p.y.mul(24.0)).cos().mul(0.35))
  const bandSignal = p.x.mul(54.0).add(p.z.mul(26.0)).add(warp.mul(2.4)).sin().mul(0.34)
    .add(p.z.mul(58.0).sub(p.x.mul(30.0)).add(warp.mul(1.9)).cos().mul(0.16))
    .add(0.5)
    .clamp(0, 1)
  const filigree = smoothstep(0.70, 0.92, p.x.mul(96.0).sub(p.z.mul(84.0)).add(warp.mul(4.2)).sin().mul(0.5).add(0.5))

  const velvetIndigo = vec3(0.025, 0.032, 0.14)
  const royalSapphire = vec3(0.06, 0.19, 0.62)
  const electricTurquoise = vec3(0.04, 0.62, 0.72)
  const royalViolet = vec3(0.38, 0.12, 0.66)
  const goldAquaSpeck = vec3(0.44, 0.86, 0.82)

  // Blend authored mantle markings with rich layered Tridacna iridophore bands & velvety throat depth.
  const srcLuma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))
  let bands = mix(velvetIndigo, royalSapphire, smoothstep(0.22, 0.58, bandSignal))
  bands = mix(bands, electricTurquoise, smoothstep(0.56, 0.86, bandSignal).mul(0.86))
  bands = mix(bands, royalViolet, rim.pow(1.45).mul(smoothstep(0.28, 0.76, bandSignal)).mul(0.52))
  bands = mix(bands, goldAquaSpeck, filigree.mul(smoothstep(0.45, 0.85, bandSignal)).mul(0.42))

  // Retain fine authored cellular texture variation without letting over-saturated raw blue wash out bands.
  const texturedDetail = srcLuma.mul(1.35).add(0.55).clamp(0.42, 1.38)
  const mantleColor = mix(baseColor.mul(vec3(0.55, 0.82, 0.92)), bands.mul(texturedDetail), 0.76)
    .mul(throatDepth)
    .mul(sun.mul(0.26).add(0.74))

  // Warm sunlit fluted calcareous limestone outer shell scutes.
  const scuteRidges = p.y.mul(52.0).add(p.x.mul(14.0).sin().mul(1.8)).sin().mul(0.5).add(0.5)
  const shellCrest = vec3(0.84, 0.76, 0.62)
  const shellValley = vec3(0.34, 0.28, 0.22)
  const corallinePatch = vec3(0.52, 0.30, 0.38)
  const shellColor = mix(
    mix(shellValley, shellCrest, smoothstep(0.24, 0.82, scuteRidges)),
    corallinePatch,
    smoothstep(0.68, 0.92, warp.mul(0.5).add(0.5)).mul(0.24),
  ).mul(srcLuma.mul(0.95).add(0.48))

  const color = mix(shellColor, mantleColor, mantleMask)

  // Velvety wet mucus sheen on mantle vs matte porous limestone on fluted shell.
  node.roughnessNode = mix(float(0.86), float(0.28), mantleMask)

  // View-dependent turquoise-violet iridescent grazing flash along the ruffled mantle folds.
  const iridSheen = mix(electricTurquoise, royalViolet, rim.mul(0.85))
    .mul(rim.pow(2.2))
    .mul(mantleMask)
    .mul(throatDepth)
    .mul(sun.mul(0.60).add(0.40))
  const lipGlow = electricTurquoise
    .mul(ruffleEdge)
    .mul(smoothstep(0.52, 0.88, bandSignal))
    .mul(rim.mul(0.65).add(0.35))
    .mul(mantleMask)
  const nextEmission = emission
    .add(iridSheen.mul(0.42))
    .add(lipGlow.mul(0.24).mul(sun.mul(0.60).add(0.40)))

  return { color, emission: nextEmission }
}
