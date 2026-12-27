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
): { color: Node<'vec3'>; emission: Node<'vec3'>; fluorescence: Node<'vec3'> } {
  const sun = smoothstep(-0.22, 0.58, up)
  const p = positionGeometry
  const srcLuma = baseColor.r.mul(0.2126).add(baseColor.g.mul(0.7152)).add(baseColor.b.mul(0.0722))

  if (part === 'shell') {
    // Sculpted sunlit reef-limestone cream-ivory outer shell scutes with deep vertical ribs and
    // warm taupe horizontal scute grooves matching `docs/more-realistic-reef-guide.png` (lifting
    // the dark slate GLB shell albedo cleanly without losing fluted relief).
    const verticalRib = p.x.mul(22.0).sin().mul(0.5).add(0.5)
    const scuteShelf = p.y.mul(54.0).add(p.x.mul(13.0).sin().mul(1.6)).sin().mul(0.5).add(0.5)
    const fluteCrest = smoothstep(0.20, 0.80, scuteShelf.mul(0.68).add(verticalRib.mul(0.32)))
    const grooveTint = vec3(0.58, 0.52, 0.42)
    const scuteIvory = vec3(0.99, 0.95, 0.85)
    const calcified = mix(grooveTint, scuteIvory, fluteCrest).mul(srcLuma.mul(0.35).add(0.90))
    const color = mix(baseColor.mul(vec3(1.26, 1.20, 1.04)), calcified, 0.92)
      .mul(sun.mul(0.18).add(0.84))
    node.roughnessNode = mix(float(0.84), float(0.66), fluteCrest)
    // Warm sunlit aragonite sand bounce along the scalloped lower shell ridges so front flutes read bright ivory limestone.
    const ridgeBounce = mix(vec3(0.32, 0.29, 0.23), vec3(0.56, 0.52, 0.42), fluteCrest).mul(color)
    return { color, emission: emission.add(ridgeBounce), fluorescence: vec3(0, 0, 0) }
  }

  const ruffleEdge = smoothstep(0.28, 0.88, uv(1).x)
  const throatDepth = smoothstep(0.02, 0.36, uv(1).x).mul(0.52).add(0.48)
  const innerThroat = smoothstep(0.36, 0.06, uv(1).x)

  // Sinuous multi-scale iridophore wave-banding + vivid turquoise/violet filigree & inner siphon striations.
  const warp = p.x.mul(28.0).add(p.z.mul(22.0)).sin().mul(0.65)
    .add(p.z.mul(34.0).sub(p.y.mul(24.0)).cos().mul(0.35))
  const bandSignal = p.x.mul(54.0).add(p.z.mul(26.0)).add(warp.mul(2.4)).sin().mul(0.34)
    .add(p.z.mul(58.0).sub(p.x.mul(30.0)).add(warp.mul(1.9)).cos().mul(0.16))
    .add(0.5)
    .clamp(0, 1)
  const filigree = smoothstep(0.68, 0.91, p.x.mul(96.0).sub(p.z.mul(84.0)).add(warp.mul(4.2)).sin().mul(0.5).add(0.5))
  const throatVeins = smoothstep(
    0.66,
    0.92,
    p.x.mul(92.0).add(p.z.mul(74.0).sin().mul(2.4)).add(warp.mul(3.1)).cos().mul(0.5).add(0.5),
  ).mul(innerThroat)
  const siphonLip = smoothstep(0.060, 0.014, p.z.abs()).mul(innerThroat)

  const velvetIndigo = vec3(0.025, 0.042, 0.16)
  const royalSapphire = vec3(0.08, 0.32, 0.86)
  const electricTurquoise = vec3(0.04, 0.80, 0.92)
  const royalViolet = vec3(0.52, 0.22, 0.88)
  const goldAquaSpeck = vec3(0.58, 0.96, 0.90)

  let bands = mix(velvetIndigo, royalSapphire, smoothstep(0.20, 0.54, bandSignal))
  bands = mix(bands, electricTurquoise, smoothstep(0.52, 0.84, bandSignal).mul(0.90))
  bands = mix(bands, royalViolet, rim.pow(1.35).mul(smoothstep(0.26, 0.74, bandSignal)).mul(0.56))
  bands = mix(bands, goldAquaSpeck, filigree.mul(smoothstep(0.44, 0.84, bandSignal)).mul(0.48))
  bands = mix(bands, vec3(0.14, 0.68, 0.90), throatVeins.mul(0.42))
  bands = mix(bands, vec3(0.32, 0.48, 0.94), siphonLip.mul(0.34))

  // Preserve the authored iridescent mantle lip spots while giving the sinuous electric-turquoise
  // and sapphire iridophore filigree clear visibility across both ruffled folds and inner bowl.
  const spotHighlight = smoothstep(0.08, 0.34, srcLuma)
  const bandBlend = mix(float(0.66), float(0.46), spotHighlight)
  const authoredMantle = baseColor.mul(vec3(0.80, 1.02, 1.12))
  const detailCarrier = srcLuma.mul(1.25).add(0.58).clamp(0.52, 1.50)
  const color = mix(authoredMantle, bands.mul(detailCarrier), bandBlend)
    .mul(throatDepth)
    .mul(sun.mul(0.24).add(0.76))

  node.roughnessNode = float(0.22)

  // View-dependent turquoise-violet iridescent grazing flash + luminous spotted mantle lip & inner siphon veins.
  const iridSheen = mix(electricTurquoise, royalViolet, rim.mul(0.82))
    .mul(rim.pow(2.0))
    .mul(throatDepth)
    .mul(sun.mul(0.58).add(0.42))
  const lipGlow = mix(electricTurquoise, goldAquaSpeck, filigree.mul(0.5))
    .mul(ruffleEdge)
    .mul(smoothstep(0.48, 0.86, bandSignal))
    .mul(rim.mul(0.62).add(0.38))
  const veinGlow = vec3(0.10, 0.50, 0.72).mul(throatVeins.mul(0.12).add(siphonLip.mul(0.10)))
  const nextEmission = emission
    .add(iridSheen.mul(0.44))
    .add(lipGlow.mul(0.28).mul(sun.mul(0.58).add(0.42)))
    .add(veinGlow)

  // Electric turquoise, cyan, and royal-violet iridophore mantle fluorescence under 450 nm actinic light.
  const mantleBand = smoothstep(0.32, 0.86, bandSignal)
  const mantleGlow = mix(vec3(0.04, 0.98, 1.18), vec3(0.76, 0.22, 1.24), rim.mul(0.68).add(0.16))
  const speckGlow = vec3(0.24, 1.20, 1.06).mul(filigree.mul(0.68).add(ruffleEdge.mul(0.44)))
  const fluorescence = mantleGlow.mul(mantleBand.mul(0.68).add(rim.pow(1.8).mul(0.42)))
    .add(speckGlow.mul(smoothstep(0.40, 0.85, bandSignal)))
    .add(vec3(0.08, 0.84, 1.12).mul(throatVeins.mul(0.32).add(siphonLip.mul(0.26))))
    .mul(throatDepth)
    .mul(sun.mul(0.55).add(0.45))

  return { color, emission: nextEmission, fluorescence }
}
