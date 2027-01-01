import {
  Mesh,
  Vector4,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import {
  float,
  mix,
  positionGeometry,
  positionLocal,
  reference,
  smoothstep,
  uv,
  vec2,
  vec3,
  wgslFn,
} from 'three/tsl'
import { TRIDACNA_CLAM_CORAL_ID } from './clam-reaction'

export const WEBGPU_CLAM_PRIMITIVE_ID = TRIDACNA_CLAM_CORAL_ID

export type WebGPUClamPart = 'shell' | 'mantle'

export type WebGPUClamUniforms = Readonly<{
  uClamRetract: { value: number }
  uClamBreathTime: { value: number }
  uClamFold: { value: Vector4 }
}>

export function createWebGPUClamUniforms(): WebGPUClamUniforms {
  return {
    uClamRetract: { value: 0 },
    uClamBreathTime: { value: 0 },
    uClamFold: { value: new Vector4(0, 0, 0, 0) },
  }
}

// Measured ventral hinge and ~19.9 deg forward tilt axis of `Coral_17_Tridacna_Clam_RightFront.glb`.
const CLAM_HINGE_Y = 0.015
const CLAM_HINGE_Z = -0.0736
const CLAM_TILT_COS = 0.940132
const CLAM_TILT_SIN = 0.340811
// In the untilted frame the hinge runs diagonally across the asset.
// Closing toward Z=0 would force the end folds through the nearer valve.
const CLAM_HINGE_SLOPE = 0.15

const clamParts = new WeakMap<Material, WebGPUClamPart>()

function clampScalar(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function smoothstepScalar(edge0: number, edge1: number, x: number): number {
  const t = clampScalar((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

// Peel the draped margin from the rim before drawing the tissue down.
// Drive both directions from the same retraction amount, once per frame.
function mantleFold(r: number, out = new Vector4()) {
  const pull = smoothstepScalar(0, .54, r)
  const shorten = smoothstepScalar(.12, .76, r)
  const sink = smoothstepScalar(.26, 1, r)
  const lift = .009 * smoothstepScalar(0, .15, r) * (1 - smoothstepScalar(.17, .48, r))
  return out.set(pull, shorten, sink, lift)
}

export function writeWebGPUClamUniforms(uniforms: WebGPUClamUniforms, retract: number, breathTime: number) {
  const r = Number.isFinite(retract) ? clampScalar(retract, 0, 1) : 0
  uniforms.uClamRetract.value = r
  uniforms.uClamBreathTime.value = Number.isFinite(breathTime) ? Math.max(0, breathTime) : 0
  mantleFold(r, uniforms.uClamFold.value)
}

/**
 * Pure TypeScript reference matching the WebGPU TSL vertex deformation for
 * `coral_17_tridacna_clam_rightfront` (`'mantle'` breathing + inward/downward protective
 * retraction, `'shell'` partial ventral-hinge valve closure anchored at `y = 0`).
 */
export function evaluateWebGPUClamDisplacement(
  x: number,
  y: number,
  z: number,
  uv1x: number,
  uv1y: number,
  part: WebGPUClamPart,
  retract: number,
  breathTime: number,
): Readonly<{ x: number; y: number; z: number }> {
  if (![x, y, z, uv1x, uv1y, retract, breathTime].every(Number.isFinite)) {
    return { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0, z: Number.isFinite(z) ? z : 0 }
  }
  const r = clampScalar(retract, 0, 1)
  const t = Math.max(0, breathTime)
  const dy = y - CLAM_HINGE_Y
  const dz = z - CLAM_HINGE_Z
  const up = dy * CLAM_TILT_COS + dz * CLAM_TILT_SIN
  const valve = -dy * CLAM_TILT_SIN + dz * CLAM_TILT_COS

  if (part === 'shell') {
    if (r <= 0.0001) return { x, y, z }
    const side = Math.tanh(clampScalar(valve / 0.04, -6, 6))
    const upper = smoothstepScalar(0.035, 0.21, up)
    const angle = -side * 0.185 * r * upper
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    const nextValve = valve * ca + up * sa
    const nextUp = -valve * sa + up * ca
    const nextX = x * (1 - 0.025 * r * upper)
    const outDy = nextUp * CLAM_TILT_COS - nextValve * CLAM_TILT_SIN
    const outDz = nextUp * CLAM_TILT_SIN + nextValve * CLAM_TILT_COS
    return { x: nextX, y: CLAM_HINGE_Y + outDy, z: CLAM_HINGE_Z + outDz }
  }

  const w = clampScalar(uv1x, 0, 1)
  const edge = smoothstepScalar(0.06, 0.90, w)
  const phase = uv1y * 6.2831853
  const relaxed = (1 - smoothstepScalar(0, 0.85, r)) * smoothstepScalar(0, 0.35, t)
  const primaryBreath = Math.sin(t * 1.3823)
  const marginWave = Math.sin(t * 1.6965 - phase * 2.0 + x * 4.5)
  const secondaryRipple = Math.cos(t * 1.1310 + phase * 3.0 - z * 3.8) * 0.42
  const throatMask = (1 - smoothstepScalar(0.04, 0.34, w)) * smoothstepScalar(0.11, 0.24, up)
  const siphonBreath = Math.cos(t * 1.3823 + x * 5.2) * 0.0028 * throatMask
  const radialOut = (primaryBreath * 0.35 + marginWave * 0.45 + secondaryRipple * 0.20) * 0.0068 * edge
  const liftBreath = (primaryBreath * 0.42 + marginWave * 0.48 + secondaryRipple * 0.10) * 0.0058 * edge
  const breathValve = (
    Math.tanh(clampScalar(valve / 0.05, -6, 6)) * radialOut
    + Math.tanh(clampScalar(valve / 0.04, -6, 6)) * siphonBreath
  ) * relaxed
  const breathX = Math.tanh(clampScalar(x / 0.10, -6, 6)) * radialOut * 0.45 * relaxed
  const breathUp = (liftBreath - siphonBreath * 0.55) * relaxed

  const u0 = up + breathUp
  const v0 = valve + breathValve
  const x0 = x + breathX
  const { x: pull, y: shorten, z: sink, w: lift } = mantleFold(r)
  const nextX = x0 * (1 - shorten * (.20 + .04 * edge))
  const tuck = .61 * pull + (.06 + .05 * edge) * sink
  const nextValve = v0 + (nextX - x0) * CLAM_HINGE_SLOPE - (v0 - x0 * CLAM_HINGE_SLOPE) * tuck
  const nextUp = .082 + (u0 - .082) * (1 - sink * .32) + edge * (lift - .028 * sink)
  const outDy = nextUp * CLAM_TILT_COS - nextValve * CLAM_TILT_SIN
  const outDz = nextUp * CLAM_TILT_SIN + nextValve * CLAM_TILT_COS
  return { x: nextX, y: CLAM_HINGE_Y + outDy, z: CLAM_HINGE_Z + outDz }
}

const clamMantleMotion = wgslFn<[Node, Node, Node, Node]>(`
fn reefClamMantle(p: vec3f, mask: vec2f, state: vec2f, fold: vec4f) -> vec3f {
  let r = clamp(state.x, 0.0, 1.0);
  let t = max(state.y, 0.0);
  let dy = p.y - 0.015;
  let dz = p.z + 0.0736;
  let up = dy * 0.940132 + dz * 0.340811;
  let valve = -dy * 0.340811 + dz * 0.940132;

  let w = clamp(mask.x, 0.0, 1.0);
  let edge = smoothstep(0.06, 0.90, w);
  let phase = mask.y * 6.2831853;
  // Subtle ~0.22 Hz continuous siphon/mantle breathing when relaxed, ramping smoothly from rest at t=0.
  let relaxed = (1.0 - smoothstep(0.0, 0.85, r)) * smoothstep(0.0, 0.35, t);
  let primaryBreath = sin(t * 1.3823);
  let marginWave = sin(t * 1.6965 - phase * 2.0 + p.x * 4.5);
  let secondaryRipple = cos(t * 1.1310 + phase * 3.0 - p.z * 3.8) * 0.42;
  let throatMask = (1.0 - smoothstep(0.04, 0.34, w)) * smoothstep(0.11, 0.24, up);
  let siphonBreath = cos(t * 1.3823 + p.x * 5.2) * 0.0028 * throatMask;
  let radialOut = (primaryBreath * 0.35 + marginWave * 0.45 + secondaryRipple * 0.20) * 0.0068 * edge;
  let liftBreath = (primaryBreath * 0.42 + marginWave * 0.48 + secondaryRipple * 0.10) * 0.0058 * edge;
  let breathValve = (tanh(clamp(valve / 0.05, -6.0, 6.0)) * radialOut + tanh(clamp(valve / 0.04, -6.0, 6.0)) * siphonBreath) * relaxed;
  let breathX = tanh(clamp(p.x / 0.10, -6.0, 6.0)) * radialOut * 0.45 * relaxed;
  let breathUp = (liftBreath - siphonBreath * 0.55) * relaxed;

  let u0 = up + breathUp;
  let v0 = valve + breathValve;
  let x0 = p.x + breathX;
  let nextX = x0 * (1.0 - fold.y * (0.20 + 0.04 * edge));
  let tuck = 0.61 * fold.x + (0.06 + 0.05 * edge) * fold.z;
  let nextValve = v0 + (nextX - x0) * ${CLAM_HINGE_SLOPE} - (v0 - x0 * ${CLAM_HINGE_SLOPE}) * tuck;
  let nextUp = 0.082 + (u0 - 0.082) * (1.0 - fold.z * 0.32) + edge * (fold.w - 0.028 * fold.z);
  let outDy = nextUp * 0.940132 - nextValve * 0.340811;
  let outDz = nextUp * 0.340811 + nextValve * 0.940132;
  return vec3f(nextX, 0.015 + outDy, -0.0736 + outDz);
}`)

const clamShellMotion = wgslFn<[Node, Node]>(`
fn reefClamShell(p: vec3f, retract: f32) -> vec3f {
  let r = clamp(retract, 0.0, 1.0);
  if (r <= 0.0001) { return p; }
  let dy = p.y - 0.015;
  let dz = p.z + 0.0736;
  let up = dy * 0.940132 + dz * 0.340811;
  let valve = -dy * 0.340811 + dz * 0.940132;
  // Ventral hinge stays anchored on the sand bed while upper fluted valve lips draw partway closed.
  let side = tanh(clamp(valve / 0.04, -6.0, 6.0));
  let upper = smoothstep(0.035, 0.21, up);
  let angle = -side * 0.185 * r * upper;
  let ca = cos(angle);
  let sa = sin(angle);
  let nextValve = valve * ca + up * sa;
  let nextUp = -valve * sa + up * ca;
  let nextX = p.x * (1.0 - 0.025 * r * upper);
  let outDy = nextUp * 0.940132 - nextValve * 0.340811;
  let outDz = nextUp * 0.340811 + nextValve * 0.940132;
  return vec3f(nextX, 0.015 + outDy, -0.0736 + outDz);
}`)

const liveScalar = (source: { value: number }) => reference('value', 'float', source)

/**
 * Builds the live WebGPU TSL `positionNode` for `coral_17_tridacna_clam_rightfront` (AQ-173):
 * - `'mantle'`: continuous ~0.22 Hz siphon/margin breathing when relaxed, smoothly damped as the
 *   fleshy ruffled lip pulls inward toward the central gape and down into the shell cavity.
 * - `'shell'`: stationary on the sand bed while relaxed; draws the upper fluted valve rims
 *   partway inward/upward around the ventral hinge during a protective flinch.
 */
export function clamPosition(
  part: WebGPUClamPart,
  uniforms: WebGPUClamUniforms,
): Node<'vec3'> {
  const retract = liveScalar(uniforms.uClamRetract)
  if (part === 'shell') {
    return clamShellMotion(positionLocal, retract) as Node<'vec3'>
  }
  const breathTime = liveScalar(uniforms.uClamBreathTime)
  const fold = reference('value', 'vec4', uniforms.uClamFold)
  return clamMantleMotion(positionLocal, uv(1), vec2(retract, breathTime), fold) as Node<'vec3'>
}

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
export function shadeReactiveWebGPUClam(
  node: MeshStandardNodeMaterial,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
  uniforms: WebGPUClamUniforms,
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

  const retract = liveScalar(uniforms.uClamRetract).clamp(0, 1)
  const breathTime = liveScalar(uniforms.uClamBreathTime).max(0)
  const breathLuster = breathTime.mul(1.3823).sin().mul(0.035)
    .mul(retract.oneMinus())
    .mul(smoothstep(0.0, 0.35, breathTime))
    .add(1.0)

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
  // As the mantle retracts into the closing valves, deepen shadow inside the shell cavity.
  const cavityShade = mix(float(1.0), float(0.60), retract.mul(ruffleEdge.mul(0.45).add(0.55)))
  const spotHighlight = smoothstep(0.08, 0.34, srcLuma)
  const bandBlend = mix(float(0.66), float(0.46), spotHighlight)
  const authoredMantle = baseColor.mul(vec3(0.80, 1.02, 1.12))
  const detailCarrier = srcLuma.mul(1.25).add(0.58).clamp(0.52, 1.50)
  const color = mix(authoredMantle, bands.mul(detailCarrier), bandBlend)
    .mul(throatDepth)
    .mul(sun.mul(0.24).add(0.76))
    .mul(cavityShade)

  node.roughnessNode = mix(float(0.22), float(0.34), retract)

  // View-dependent turquoise-violet iridescent grazing flash + luminous spotted mantle lip & inner siphon veins.
  // Tuck outer lip glow and grazing iridescence cleanly as the ruffled margin pulls behind the shell rims.
  const iridSheen = mix(electricTurquoise, royalViolet, rim.mul(0.82))
    .mul(rim.pow(2.0))
    .mul(throatDepth)
    .mul(sun.mul(0.58).add(0.42))
    .mul(retract.mul(0.58).oneMinus())
    .mul(breathLuster)
  const lipGlow = mix(electricTurquoise, goldAquaSpeck, filigree.mul(0.5))
    .mul(ruffleEdge)
    .mul(smoothstep(0.48, 0.86, bandSignal))
    .mul(rim.mul(0.62).add(0.38))
    .mul(retract.mul(0.85).oneMinus())
    .mul(breathLuster)
  const veinGlow = vec3(0.10, 0.50, 0.72)
    .mul(throatVeins.mul(0.12).add(siphonLip.mul(0.10)))
    .mul(retract.mul(0.30).oneMinus())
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

// Static material previews render the relaxed pose without a live controller.
export function shadeWebGPUClam(
  node: MeshStandardNodeMaterial,
  baseColor: Node<'vec3'>,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
  part: WebGPUClamPart = 'mantle',
) {
  return shadeReactiveWebGPUClam(node, baseColor, up, rim, emission, createWebGPUClamUniforms(), part)
}
