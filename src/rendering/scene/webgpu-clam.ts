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
import { reliefNormal } from './webgpu-corallites'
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
    // Sculpted sunlit reef-limestone cream-ivory outer shell scutes with deep vertical ribs,
    // warm taupe horizontal scute grooves, and subtle crusty coralline/mineral weathering.
    const verticalRib = p.x.mul(22.0).sin().mul(0.5).add(0.5)
    const scuteShelf = p.y.mul(54.0).add(p.x.mul(13.0).sin().mul(1.6)).sin().mul(0.5).add(0.5)
    const mineralGrain = p.x.mul(95.0).add(p.y.mul(112.0).sin().mul(2.1)).sin().mul(p.z.mul(84.0).cos()).mul(0.5).add(0.5)
    const corallineCrust = smoothstep(0.68, 0.86, p.x.mul(36.0).sin().mul(p.y.mul(42.0).cos()).mul(0.5).add(0.5).mul(mineralGrain.mul(0.5).add(0.5)))
    const fluteCrest = smoothstep(0.20, 0.80, scuteShelf.mul(0.68).add(verticalRib.mul(0.32)))
    const grooveTint = vec3(0.68, 0.64, 0.56)
    const scuteIvory = vec3(0.99, 0.95, 0.85)
    let calcified = mix(grooveTint, scuteIvory, fluteCrest).mul(srcLuma.mul(0.18).add(0.84))
    calcified = mix(calcified, vec3(0.58, 0.45, 0.52), corallineCrust.mul(0.38))
    // Lower fluted valves seated in sunlit cream aragonite catch warm upward sand bounce
    // so pale calcium-carbonate shell scutes read clearly above the sand instead of black (AQ-241).
    const sandBounceMask = smoothstep(0.45, -0.50, up).mul(0.58).add(0.42)
    const color = mix(baseColor.mul(vec3(1.08, 1.04, 0.94)), calcified, 0.95)
      .mul(sun.mul(0.14).add(0.86))
    node.normalNode = reliefNormal(fluteCrest.mul(0.012).add(mineralGrain.mul(0.005)))
    node.roughnessNode = mix(float(0.94), float(0.80), fluteCrest)
    const floorSandScatter = mix(vec3(0.24, 0.25, 0.24), vec3(0.36, 0.35, 0.31), fluteCrest)
      .mul(sandBounceMask)
    const ridgeBounce = mix(vec3(0.16, 0.16, 0.15), vec3(0.22, 0.21, 0.19), fluteCrest)
      .mul(color)
      .add(floorSandScatter)
    return { color, emission: emission.add(ridgeBounce), fluorescence: vec3(0, 0, 0) }
  }

  const retract = liveScalar(uniforms.uClamRetract).clamp(0, 1)
  const breathTime = liveScalar(uniforms.uClamBreathTime).max(0)
  const breathLuster = breathTime.mul(1.3823).sin().mul(0.035)
    .mul(retract.oneMinus())
    .mul(smoothstep(0.0, 0.35, breathTime))
    .add(1.0)

  const ruffleEdge = smoothstep(0.28, 0.88, uv(1).x)
  const throatDepth = smoothstep(0.02, 0.36, uv(1).x).mul(0.40).add(0.60)
  const innerThroat = smoothstep(0.42, 0.06, uv(1).x)

  // Intricate Tridacna maxima velvety iridophore patterning: fine cellular turquoise/gold/obsidian
  // flecks, margin ocellar eyespots, and distinct anatomical inhalant (fringed branchial slit)
  // and exhalant (tubular cone) siphons inside a translucent gill cavity (AQ-241).
  const warp = p.x.mul(28.0).add(p.z.mul(22.0)).sin().mul(0.65)
    .add(p.z.mul(34.0).sub(p.y.mul(24.0)).cos().mul(0.35))
  const bandSignal = p.x.mul(54.0).add(p.z.mul(26.0)).add(warp.mul(2.4)).sin().mul(0.34)
    .add(p.z.mul(58.0).sub(p.x.mul(30.0)).add(warp.mul(1.9)).cos().mul(0.16))
    .add(0.5)
    .clamp(0, 1)
  const filigree = smoothstep(0.64, 0.88, p.x.mul(96.0).sub(p.z.mul(84.0)).add(warp.mul(4.2)).sin().mul(0.5).add(0.5))
  const microFleckA = p.x.mul(178.0).add(p.z.mul(142.0)).add(warp.mul(5.8)).sin()
    .mul(p.z.mul(164.0).sub(p.x.mul(156.0)).cos()).mul(0.5).add(0.5)
  const microFleckB = p.x.mul(254.0).sub(p.y.mul(190.0)).sin()
    .mul(p.z.mul(238.0).add(p.x.mul(120.0)).cos()).mul(0.5).add(0.5)
  const goldFleck = smoothstep(0.76, 0.94, microFleckA.mul(0.65).add(microFleckB.mul(0.35)))
  const obsidianWeb = smoothstep(0.24, 0.08, microFleckA.mul(0.55).add(bandSignal.mul(0.45)))
  const eyespots = smoothstep(0.84, 0.96, p.x.mul(132.0).add(p.z.mul(118.0)).sin().mul(p.z.mul(126.0).sub(p.x.mul(98.0)).cos()).mul(0.5).add(0.5))
    .mul(smoothstep(0.45, 0.85, uv(1).x))
  const throatVeins = smoothstep(
    0.58,
    0.88,
    p.x.mul(104.0).add(p.z.mul(82.0).sin().mul(2.8)).add(warp.mul(3.4)).cos().mul(0.5).add(0.5),
  ).mul(innerThroat)
  // Inhalant branchial siphon: elongated central-left slit edged with fine guard tentacles.
  const inhalantSpan = smoothstep(-0.19, -0.13, p.x).mul(smoothstep(0.06, 0.00, p.x))
  const inhalantEdgeDist = p.z.abs().sub(0.026).abs()
  const siphonFringe = p.x.mul(185.0).sin().mul(0.5).add(0.5)
  const inhalantPapillae = smoothstep(0.024, 0.004, inhalantEdgeDist).mul(inhalantSpan).mul(innerThroat)
    .mul(siphonFringe.mul(0.72).add(0.28))
  const inhalantGill = smoothstep(0.028, 0.004, p.z.abs()).mul(inhalantSpan).mul(innerThroat)
    .mul(p.x.mul(140.0).cos().mul(0.28).add(0.72))
  // Exhalant excurrent cone siphon: smooth tubular translucent chimney on the +X side.
  const exDx = p.x.sub(0.115)
  const exDz = p.z.add(0.006)
  const exDist = exDx.mul(exDx).add(exDz.mul(exDz)).sqrt()
  const exhalantCone = smoothstep(0.056, 0.018, exDist).mul(innerThroat)
  const exhalantRim = smoothstep(0.015, 0.003, exDist.sub(0.024).abs()).mul(innerThroat)
  const siphonLip = inhalantPapillae.max(exhalantRim)

  const velvetObsidian = vec3(0.018, 0.034, 0.105)
  const deepRoyalBlue = vec3(0.048, 0.22, 0.64)
  const electricTurquoise = vec3(0.04, 0.80, 0.92)
  const royalViolet = vec3(0.36, 0.16, 0.68)
  const goldAquaSpeck = vec3(0.72, 0.86, 0.62)

  let bands = mix(velvetObsidian, deepRoyalBlue, smoothstep(0.18, 0.56, bandSignal))
  bands = mix(bands, electricTurquoise.mul(0.88), smoothstep(0.54, 0.86, bandSignal).mul(0.78))
  bands = mix(bands, royalViolet, rim.pow(1.45).mul(smoothstep(0.28, 0.76, bandSignal)).mul(0.44))
  bands = mix(bands, goldAquaSpeck, filigree.mul(0.38).add(goldFleck.mul(0.58)).clamp(0, 0.85))
  bands = mix(bands, velvetObsidian, obsidianWeb.mul(0.68).add(eyespots.mul(0.76)).clamp(0, 0.88))
  bands = mix(bands, vec3(0.16, 0.52, 0.72), inhalantGill.mul(0.62))
  bands = mix(bands, vec3(0.24, 0.68, 0.88), throatVeins.mul(0.55))
  bands = mix(bands, vec3(0.30, 0.64, 0.86), exhalantCone.mul(0.68))
  bands = mix(bands, vec3(0.62, 0.88, 0.96), siphonLip.mul(0.76))

  // Preserve the authored mantle markings while grounding saturation into velvety,
  // intricately flecked living tissue (never glossy electric-blue plastic).
  const cavityShade = mix(float(1.0), float(0.56), retract.mul(ruffleEdge.mul(0.45).add(0.55)))
  const spotHighlight = smoothstep(0.08, 0.34, srcLuma)
  const bandBlend = mix(float(0.66), float(0.46), spotHighlight)
  const authoredMantle = baseColor.mul(vec3(0.68, 0.90, 0.98))
  const detailCarrier = srcLuma.mul(1.15).add(0.56).clamp(0.48, 1.42)
  const color = mix(authoredMantle, bands.mul(detailCarrier), bandBlend)
    .mul(throatDepth)
    .mul(sun.mul(0.30).add(0.70))
    .mul(cavityShade)

  // Velvety micro-papillae bump & matte-velvet tissue roughness replace smooth glossy/waxy shading.
  const velvetRelief = microFleckA.mul(0.0062).add(microFleckB.mul(0.0042)).add(filigree.mul(0.0044)).add(siphonLip.mul(0.004))
  node.normalNode = reliefNormal(velvetRelief)
  node.roughnessNode = mix(float(0.62), float(0.78), retract).add(obsidianWeb.mul(0.10)).sub(goldFleck.mul(0.10)).clamp(0.54, 0.86)

  // Restrained velvety grazing iridescence + subtle micro-fleck glints.
  const iridSheen = mix(electricTurquoise, royalViolet, rim.mul(0.78))
    .mul(rim.pow(2.35))
    .mul(throatDepth)
    .mul(sun.mul(0.62).add(0.38))
    .mul(retract.mul(0.58).oneMinus())
    .mul(breathLuster)
  const lipGlow = mix(electricTurquoise, goldAquaSpeck, goldFleck.mul(0.65))
    .mul(ruffleEdge)
    .mul(smoothstep(0.50, 0.88, bandSignal))
    .mul(rim.mul(0.62).add(0.38))
    .mul(retract.mul(0.85).oneMinus())
    .mul(breathLuster)
  const veinGlow = vec3(0.10, 0.44, 0.64)
    .mul(throatVeins.mul(0.14).add(inhalantGill.mul(0.16)).add(exhalantCone.mul(0.18)).add(siphonLip.mul(0.28)))
    .mul(retract.mul(0.30).oneMinus())
  const nextEmission = emission
    .add(iridSheen.mul(0.28))
    .add(lipGlow.mul(0.18).mul(sun.mul(0.58).add(0.42)))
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
