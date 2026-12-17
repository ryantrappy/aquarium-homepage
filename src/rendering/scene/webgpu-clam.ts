import {
  Mesh,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, uv, vec3 } from 'three/tsl'

export const WEBGPU_CLAM_PRIMITIVE_ID = 'coral_17_tridacna_clam_rightfront'

export type WebGPUClamPart = 'shell' | 'mantle'

const clamParts = new WeakMap<Material, WebGPUClamPart>()

/**
 * Classifies authored `Coral_17_Tridacna_Clam_RightFront.glb` materials cleanly:
 * `Mat_Tridacna_Shell_glTF` -> `'shell'`, `Mat_Tridacna_Mantle_glTF` -> `'mantle'`.
 */
export function classifyWebGPUClamPart(materialName: string | undefined): WebGPUClamPart {
  return typeof materialName === 'string' && /shell/i.test(materialName) ? 'shell' : 'mantle'
}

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

export function getWebGPUClamPart(material: Material): WebGPUClamPart | undefined {
  return clamParts.get(material)
}

export function isWebGPUClamMaterial(material: Material): boolean {
  return clamParts.has(material)
}

/**
 * Registers the right-front Tridacna clam materials exclusively on WebGPU,
 * separating authored outer shell (`Mat_Tridacna_Shell_glTF`) from fleshy mantle
 * (`Mat_Tridacna_Mantle_glTF`) so every fluted outer ridge keeps warm shell shading.
 */
export function prepareWebGPUClam(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  if (object.userData.reefPrimitive?.id !== WEBGPU_CLAM_PRIMITIVE_ID) return
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  for (const mat of mats) {
    clamParts.set(mat, classifyWebGPUClamPart(mat.name))
  }
}

/**
 * Shades `coral_17_tridacna_clam_rightfront` on WebGPU (AQ-70.11.5):
 * - `'shell'`: warm sunlit fluted calcareous outer shell scutes preserving authored ridge detail.
 * - `'mantle'`: retains the authored fine spotted blue mantle markings on the front lip while
 *   layering restrained sinuous turquoise/sapphire/violet iridophore bands, velvety throat depth,
 *   wet mucus roughness, and grazing iridescent fold sheen.
 */
export function shadeWebGPUClam(
  node: MeshStandardNodeMaterial,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
  part: WebGPUClamPart = 'mantle',
): { color: Node<'vec3'>; emission: Node<'vec3'> } {
  const sun = smoothstep(-0.22, 0.58, up)
  const p = positionGeometry
  const srcLuma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))

  if (part === 'shell') {
    // Sculpted calcified cream-ivory outer shell scutes with recessed taupe limestone grooves
    // matching `docs/more-realistic-reef-guide.png` (lifting the dark GLB shell albedo cleanly).
    const scuteWave = p.y.mul(52.0).add(p.x.mul(13.0).sin().mul(1.5)).sin().mul(0.5).add(0.5)
    const fluteCrest = smoothstep(0.24, 0.82, scuteWave)
    const grooveTint = vec3(0.42, 0.37, 0.30)
    const scuteIvory = vec3(0.96, 0.90, 0.76)
    const calcified = mix(grooveTint, scuteIvory, fluteCrest).mul(srcLuma.mul(0.85).add(0.66))
    const color = mix(baseColor.mul(vec3(1.18, 1.12, 0.98)), calcified, 0.78)
      .mul(sun.mul(0.22).add(0.78))
    node.roughnessNode = mix(float(0.88), float(0.72), fluteCrest)
    // Warm aragonite sand bounce along the scalloped lower shell ridges so front flutes read cream limestone.
    const ridgeBounce = color.mul(vec3(0.38, 0.36, 0.30)).mul(fluteCrest.mul(0.60).add(0.40))
    return { color, emission: emission.add(ridgeBounce) }
  }

  const ruffleEdge = smoothstep(0.30, 0.90, uv(1).x)
  const throatDepth = smoothstep(0.02, 0.36, uv(1).x).mul(0.46).add(0.54)
  const innerThroat = smoothstep(0.34, 0.06, uv(1).x)

  // Sinuous multi-scale iridophore wave-banding + delicate fine inner-throat veining.
  const warp = p.x.mul(28.0).add(p.z.mul(22.0)).sin().mul(0.65)
    .add(p.z.mul(34.0).sub(p.y.mul(24.0)).cos().mul(0.35))
  const bandSignal = p.x.mul(54.0).add(p.z.mul(26.0)).add(warp.mul(2.4)).sin().mul(0.34)
    .add(p.z.mul(58.0).sub(p.x.mul(30.0)).add(warp.mul(1.9)).cos().mul(0.16))
    .add(0.5)
    .clamp(0, 1)
  const filigree = smoothstep(0.72, 0.93, p.x.mul(96.0).sub(p.z.mul(84.0)).add(warp.mul(4.2)).sin().mul(0.5).add(0.5))
  const throatVeins = smoothstep(
    0.70,
    0.94,
    p.x.mul(92.0).add(p.z.mul(74.0).sin().mul(2.4)).add(warp.mul(3.1)).cos().mul(0.5).add(0.5),
  ).mul(innerThroat)
  const siphonLip = smoothstep(0.055, 0.012, p.z.abs()).mul(innerThroat)

  const velvetIndigo = vec3(0.032, 0.048, 0.18)
  const royalSapphire = vec3(0.08, 0.25, 0.68)
  const electricTurquoise = vec3(0.06, 0.66, 0.76)
  const royalViolet = vec3(0.40, 0.16, 0.70)
  const goldAquaSpeck = vec3(0.48, 0.90, 0.86)

  let bands = mix(velvetIndigo, royalSapphire, smoothstep(0.22, 0.58, bandSignal))
  bands = mix(bands, electricTurquoise, smoothstep(0.56, 0.86, bandSignal).mul(0.84))
  bands = mix(bands, royalViolet, rim.pow(1.45).mul(smoothstep(0.28, 0.76, bandSignal)).mul(0.48))
  bands = mix(bands, goldAquaSpeck, filigree.mul(smoothstep(0.48, 0.86, bandSignal)).mul(0.36))
  bands = mix(bands, vec3(0.16, 0.58, 0.78), throatVeins.mul(0.34))
  bands = mix(bands, vec3(0.26, 0.42, 0.84), siphonLip.mul(0.26))

  // Preserve the authored small iridescent blue spots on the front mantle lip by keeping
  // the band blend restrained (0.34 on bright spotted lip features, up to 0.48 in deeper throat).
  const spotHighlight = smoothstep(0.08, 0.34, srcLuma)
  const bandBlend = mix(float(0.48), float(0.34), spotHighlight)
  const authoredMantle = baseColor.mul(vec3(0.78, 0.98, 1.06))
  const detailCarrier = srcLuma.mul(1.45).add(0.48).clamp(0.44, 1.48)
  const color = mix(authoredMantle, bands.mul(detailCarrier), bandBlend)
    .mul(throatDepth)
    .mul(sun.mul(0.24).add(0.76))

  node.roughnessNode = float(0.26)

  // View-dependent turquoise-violet iridescent grazing flash + restrained inner vein depth.
  const iridSheen = mix(electricTurquoise, royalViolet, rim.mul(0.85))
    .mul(rim.pow(2.2))
    .mul(throatDepth)
    .mul(sun.mul(0.60).add(0.40))
  const lipGlow = electricTurquoise
    .mul(ruffleEdge)
    .mul(smoothstep(0.52, 0.88, bandSignal))
    .mul(rim.mul(0.65).add(0.35))
  const veinGlow = vec3(0.10, 0.42, 0.62).mul(throatVeins.mul(0.09).add(siphonLip.mul(0.08)))
  const nextEmission = emission
    .add(iridSheen.mul(0.36))
    .add(lipGlow.mul(0.22).mul(sun.mul(0.60).add(0.40)))
    .add(veinGlow)

  return { color, emission: nextEmission }
}
