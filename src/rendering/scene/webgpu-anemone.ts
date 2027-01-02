import {
  Mesh,
  Vector3,
  Vector4,
  type BufferGeometry,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import {
  attribute,
  dot,
  float,
  mix,
  modelWorldMatrix,
  positionGeometry,
  reference,
  smoothstep,
  uv,
  vec3,
  vec4,
  wgsl,
  wgslFn,
} from 'three/tsl'
import { getSurfaceInputs } from './surface-inputs'
import { STRAND_SHOULDER } from './strand-flow'
import {
  ANEMONE_DEFLECTION_LIMITS,
  WEBGPU_ANEMONE_DEFLECTOR_SLOTS,
  type WebGPUAnemoneDeflectorSlot,
} from './anemone-deflection'

export {
  ANEMONE_DEFLECTION_LIMITS,
  CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
  CLOWNFISH_DEFLECTOR_RADIUS_M,
  WEBGPU_ANEMONE_DEFLECTOR_SLOTS,
  createAnemoneDeflectionController,
  evaluateAnemoneProximityWeight,
  evaluateWebGPUAnemoneDeflection,
  type AnemoneDeflectionController,
  type AnemoneDeflectionStepOptions,
  type AnemoneDeflectorCandidate,
  type EvaluateAnemoneDeflectionInput,
  type EvaluatedAnemoneDeflection,
  type WebGPUAnemoneDeflectorSlot,
} from './anemone-deflection'

export const WEBGPU_ANEMONE_PRIMITIVE_ID = 'anemone_tentacle_crown'

export type WebGPUAnemoneDeflectionUniforms = Readonly<{
  host: { value: Vector4 }
  posRadius: readonly [{ value: Vector4 }, { value: Vector4 }, { value: Vector4 }]
  axisWeight: readonly [{ value: Vector4 }, { value: Vector4 }, { value: Vector4 }]
}>

export function createWebGPUAnemoneDeflectionUniforms(): WebGPUAnemoneDeflectionUniforms {
  return {
    host: { value: new Vector4(0, 0, 0, 0) },
    posRadius: [
      { value: new Vector4(0, 0, 0, 0) },
      { value: new Vector4(0, 0, 0, 0) },
      { value: new Vector4(0, 0, 0, 0) },
    ],
    axisWeight: [
      { value: new Vector4(0, 0, 0, 0) },
      { value: new Vector4(0, 0, 0, 0) },
      { value: new Vector4(0, 0, 0, 0) },
    ],
  }
}

function clampScalar(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

/**
 * Sanitizes and writes up to 3 active deflector slots into pre-allocated WebGPU
 * `Vector4` uniforms with zero heap allocations.
 */
export function writeWebGPUAnemoneDeflectionUniforms(
  uniforms: WebGPUAnemoneDeflectionUniforms,
  slots: readonly WebGPUAnemoneDeflectorSlot[],
  host?: import('./anemone-host').AnemoneCrownZone,
): void {
  if (host) uniforms.host.value.set(host.x, host.y, host.z, host.radius)
  else uniforms.host.value.set(0, 0, 0, 0)
  for (let i = 0; i < WEBGPU_ANEMONE_DEFLECTOR_SLOTS; i++) {
    const slot = slots[i]
    const posTarget = uniforms.posRadius[i]!.value
    const axisTarget = uniforms.axisWeight[i]!.value
    if (
      !slot
      || !Number.isFinite(slot.x)
      || !Number.isFinite(slot.y)
      || !Number.isFinite(slot.z)
      || !Number.isFinite(slot.radius)
      || !Number.isFinite(slot.weight)
      || slot.radius <= 0.001
      || slot.weight <= 0.0001
    ) {
      posTarget.set(0, 0, 0, 0)
      axisTarget.set(0, 0, 0, 0)
      continue
    }
    const radius = clampScalar(slot.radius, 0, ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M)
    const weight = clampScalar(slot.weight, 0, 1)
    let hx = Number.isFinite(slot.halfAxisX) ? slot.halfAxisX : 0
    let hy = Number.isFinite(slot.halfAxisY) ? slot.halfAxisY : 0
    let hz = Number.isFinite(slot.halfAxisZ) ? slot.halfAxisZ : 0
    const hLen = Math.hypot(hx, hy, hz)
    if (hLen > ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_HALF_SPAN_M) {
      const scale = ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_HALF_SPAN_M / hLen
      hx *= scale
      hy *= scale
      hz *= scale
    }
    posTarget.set(slot.x, slot.y, slot.z, radius)
    axisTarget.set(hx, hy, hz, weight)
  }
}

const anemoneCapsuleHelper = wgsl(`
fn deflectAnemoneCapsule(
  worldPos: vec3f,
  axisDir: vec3f,
  radialHint: vec3f,
  fallbackPerp: vec3f,
  meshScale: f32,
  posRadius: vec4f,
  axisWeight: vec4f
) -> vec3f {
  let slotWeight = clamp(axisWeight.w, 0.0, 1.0);
  let bodyRadius = clamp(posRadius.w, 0.0, ${ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M.toFixed(4)});
  if (slotWeight <= 0.0001 || bodyRadius <= 0.001) {
    return vec3f(0.0);
  }
  let rel = worldPos - posRadius.xyz;
  let halfAxis = axisWeight.xyz;
  let axisLenSq = dot(halfAxis, halfAxis);
  var proj = 0.0;
  if (axisLenSq > 0.000001) {
    proj = clamp(dot(rel, halfAxis) / axisLenSq, -1.0, 1.0);
  }
  let closest = posRadius.xyz + halfAxis * proj;
  let delta = worldPos - closest;
  let dist = length(delta);
  let influenceWorld = min(
    bodyRadius * ${ANEMONE_DEFLECTION_LIMITS.INFLUENCE_RADIUS_MULTIPLIER.toFixed(4)},
    ${ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_INFLUENCE_RADIUS.toFixed(4)} * meshScale
  );
  if (dist >= influenceWorld || influenceWorld <= 0.001) {
    return vec3f(0.0);
  }
  let u = clamp(dist / influenceWorld, 0.0, 1.0);
  let falloff = 1.0 - smoothstep(0.0, 1.0, u);

  let safeDir = delta / max(dist, 0.0001);
  let centerBlend = smoothstep(0.0, bodyRadius * 0.45, dist);
  let rawMix = mix(radialHint, safeDir, centerBlend);
  let rawLen = length(rawMix);
  let rawPush = select(radialHint, rawMix / rawLen, rawLen > 0.00001);

  let alongAxis = dot(rawPush, axisDir);
  let axisScale = max(alongAxis, 0.0) * 0.72 + min(alongAxis, 0.0) * 0.58;
  let headOnPress = smoothstep(0.55, 0.98, -alongAxis);
  let bendRaw = rawPush - axisDir * axisScale + fallbackPerp * (headOnPress * 0.65) + vec3f(0.0, -0.08, 0.0);
  let bendVec = bendRaw / max(length(bendRaw), 1.0);

  let maxSlotPushWorld = min(
    influenceWorld * ${ANEMONE_DEFLECTION_LIMITS.NON_INVERSION_PUSH_RATIO.toFixed(4)},
    ${ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_SLOT_PUSH.toFixed(4)} * meshScale
  );
  let mag = maxSlotPushWorld * falloff * slotWeight;
  let stalkApproxWorld = max(0.18 * meshScale, 0.05);
  let arcPull = min(mag * 0.35, (mag * mag) / (2.0 * stalkApproxWorld));
  return bendVec * mag - axisDir * arcPull;
}
`)

const evaluateAnemoneDeflectionNode = wgslFn<[Node, Node, Node, Node, Node, Node, Node, Node, Node, Node, Node]>(`
fn reefAnemoneDeflect(
  sampleWorld: vec3f,
  axisWorld: vec3f,
  radialWorld: vec3f,
  mask: vec2f,
  strandParams: vec3f,
  posRad0: vec4f,
  axisW0: vec4f,
  posRad1: vec4f,
  axisW1: vec4f,
  posRad2: vec4f,
  axisW2: vec4f
) -> vec4f {
  let strandLenLocal = strandParams.x;
  let meshScale = max(strandParams.y, 0.001);
  let hasStrand = strandParams.z;
  let shoulder = select(1.0, ${STRAND_SHOULDER.bubble.toFixed(2)}, hasStrand > 0.5);
  let w = clamp(mask.x / shoulder, 0.0, 1.0);
  let strandMask = select(
    step(0.0005, mask.y),
    smoothstep(0.02, 0.12, strandLenLocal),
    hasStrand > 0.5
  );
  // The pressed shaft parts first, then its free end curls back
  // against the flank. Keep the entire bulb on the same transform.
  let uFlex = smoothstep(0.06, 0.82, w) * (1.0 - 0.12 * smoothstep(0.79, 1.0, w));
  let flex = uFlex * uFlex * (1.0 + 0.55 * (1.0 - uFlex)) * strandMask;
  let totalWeight = clamp(axisW0.w, 0.0, 1.0) + clamp(axisW1.w, 0.0, 1.0) + clamp(axisW2.w, 0.0, 1.0);
  if (flex <= 0.0001 || totalWeight <= 0.0001) {
    return vec4f(0.0);
  }

  let aLen = length(axisWorld);
  let axisDir = select(vec3f(0.0, 1.0, 0.0), axisWorld / aLen, aLen > 0.0001);
  let rLen = length(radialWorld);
  let radialHint = select(vec3f(0.28, 0.0, 0.96), radialWorld / rLen, rLen > 0.0001);

  let fpRaw = radialHint - axisDir * dot(radialHint, axisDir);
  let fpLen = length(fpRaw);
  let upOrSide = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(axisDir.y) > 0.9);
  let altRaw = upOrSide - axisDir * dot(upOrSide, axisDir);
  let altPerp = altRaw / max(length(altRaw), 0.0001);
  let fallbackPerp = select(altPerp, fpRaw / fpLen, fpLen > 0.001);

  let totalWorld = deflectAnemoneCapsule(sampleWorld, axisDir, radialHint, fallbackPerp, meshScale, posRad0, axisW0)
    + deflectAnemoneCapsule(sampleWorld, axisDir, radialHint, fallbackPerp, meshScale, posRad1, axisW1)
    + deflectAnemoneCapsule(sampleWorld, axisDir, radialHint, fallbackPerp, meshScale, posRad2, axisW2);
  let totalLen = length(totalWorld);
  if (totalLen <= 0.000001) {
    return vec4f(0.0);
  }

  let maxTotalWorld = ${ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_TOTAL_DEFLECTION.toFixed(4)} * meshScale;
  let ratio = min(totalLen / max(maxTotalWorld, 0.001), 8.0);
  let clampedLen = maxTotalWorld * tanh(ratio);
  let outWorld = totalWorld * ((clampedLen / totalLen) * flex);
  let contactDamp = clamp((clampedLen / max(maxTotalWorld, 0.001)) * flex, 0.0, 1.0);
  return vec4f(outWorld, contactDamp);
}
`, [anemoneCapsuleHelper])

/**
 * Wraps the WebGPU host anemone `positionNode` with live 3-slot clownfish capsule
 * tentacle deflection (AQ-197). Returns `swayedLocal` bit-identically whenever all
 * slot weights are `0`.
 */
export function applyWebGPUAnemoneDeflection(
  restLocal: Node<'vec3'>,
  swayedLocal: Node<'vec3'>,
  uniforms: WebGPUAnemoneDeflectionUniforms,
  currentCrown?: Node<'vec3'>,
): Node<'vec3'> {
  const hasStrandFlow = currentCrown !== undefined
  const strand = hasStrandFlow ? attribute('strandFlow', 'vec4') : vec4(0, 0, 1, 0)
  const sampleLocal = currentCrown ?? restLocal
  const localAxis = hasStrandFlow ? strand.yzw : vec3(0, 1, 0)
  const strandLenLocal = hasStrandFlow ? strand.yzw.length() : float(1)

  const col0 = modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz
  const col1 = modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz
  const col2 = modelWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz
  const worldSample = modelWorldMatrix.mul(vec4(sampleLocal, 1)).xyz
  const worldAxis = modelWorldMatrix.mul(vec4(localAxis, 0)).xyz
  const worldRadial = modelWorldMatrix.mul(vec4(sampleLocal.x, 0, sampleLocal.z, 0)).xyz
  const meshScale = col0.length().max(0.001)

  const deflect = evaluateAnemoneDeflectionNode(
    worldSample,
    worldAxis,
    worldRadial,
    uv(1),
    vec3(strandLenLocal, meshScale, float(hasStrandFlow ? 1 : 0)),
    reference('value', 'vec4', uniforms.posRadius[0]),
    reference('value', 'vec4', uniforms.axisWeight[0]),
    reference('value', 'vec4', uniforms.posRadius[1]),
    reference('value', 'vec4', uniforms.axisWeight[1]),
    reference('value', 'vec4', uniforms.posRadius[2]),
    reference('value', 'vec4', uniforms.axisWeight[2]),
  ) as Node<'vec4'>

  const localDeflect = vec3(
    dot(deflect.xyz, col0).div(dot(col0, col0).max(1e-6)),
    dot(deflect.xyz, col1).div(dot(col1, col1).max(1e-6)),
    dot(deflect.xyz, col2).div(dot(col2, col2).max(1e-6)),
  )
  const dampedSway = mix(swayedLocal, restLocal, deflect.w.mul(ANEMONE_DEFLECTION_LIMITS.CONTACT_SURGE_DAMP))
  return dampedSway.add(localDeflect)
}

const anemoneMaterials = new WeakSet<Material>()

/**
 * Pure TypeScript profile for the organic bubble-tip swelling along a tentacle
 * (`t = uv1.x` in `[0, 1]`). Returns radial inflation in local model meters:
 * plump fleshy mid-stem plus a soft Entacmaea quadricolor bulb near the tip.
 */
export function evaluateAnemoneBubbleProfile(t: number, spread = 0): number {
  if (!Number.isFinite(t) || t <= 0.01) return 0
  const u = Math.min(1, Math.max(0, t))
  const s = Math.max(-1, Math.min(1, Number.isFinite(spread) ? spread : 0))
  // Slim water-filled stalk swelling into a distinct Entacmaea bubble near t=0.78,
  // then tapering cleanly into a rounded translucent tip.
  const stemPlump = Math.sin(Math.PI * u) * (0.0018 + 0.0005 * s)
  const bulbCenter = 0.77 + 0.05 * s
  const bulbDelta = (u - bulbCenter) / 0.125
  const bulb = Math.exp(-bulbDelta * bulbDelta) * (0.0056 + 0.0016 * Math.abs(s))
  const tipTaper = (1 - Math.max(0, (u - 0.88) / 0.12))
  return stemPlump + bulb * (0.35 + 0.65 * Math.max(0, tipTaper))
}

/**
 * Reshapes the right-front host anemone geometry exclusively on WebGPU:
 * turns stiff radial needles into plump, gracefully curving bubble-tip
 * tentacles gathered organically into the tank current while preserving `uv1`
 * sway channels and contact bounds (AQ-70.11.4).
 */
export function sculptWebGPUAnemoneGeometry(source: BufferGeometry): BufferGeometry {
  const pos = source.getAttribute('position')
  const motion = source.getAttribute('uv1')
  const normal = source.getAttribute('normal')
  if (!pos || !motion || !normal) return source

  const geometry = source.clone()
  const p = geometry.getAttribute('position')
  const n = geometry.getAttribute('normal')
  const m = geometry.getAttribute('uv1')
  const point = new Vector3()
  const dir = new Vector3()

  for (let i = 0; i < p.count; i++) {
    const t = m.getX(i)
    const seed = m.getY(i)
    if (t <= 0.002 || seed === 0) continue

    point.fromBufferAttribute(p, i)
    dir.fromBufferAttribute(n, i)

    const phase = seed * Math.PI * 2
    const spread = Math.cos(phase * 5.0)
    const bend = Math.sin(Math.PI * t)

    // Outward fleshy inflation along the already-reoriented outward vertex normal.
    const inflate = evaluateAnemoneBubbleProfile(t, spread)
    point.addScaledVector(dir, inflate)

    // Graceful sweeping current drape so outer tentacles arch upward & curve together
    // instead of radiating like rigid straight spikes.
    const radialPull = t * t * 0.16
    const waveX = Math.sin(phase * 2.0 + 4.8 * t)
    const waveZ = Math.cos(phase * 2.3 + 4.1 * t)
    point.x += -radialPull * point.x + t * (0.018 + 0.026 * waveX) + 0.014 * bend * Math.sin(phase)
    point.z += -radialPull * point.z + t * (0.016 * waveZ + 0.010 * spread)
    point.y += bend * (0.024 + 0.012 * Math.sin(phase * 1.7)) + t * t * (0.014 + 0.012 * spread)

    p.setXYZ(i, point.x, point.y, point.z)
  }

  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

export function isWebGPUAnemoneMaterial(material: Material): boolean {
  return anemoneMaterials.has(material)
}

/**
 * Registers and reshapes the right-front host anemone mesh exclusively on WebGPU.
 * Safe/idempotent across repeated `prepare()` traversals.
 */
export function prepareWebGPUAnemone(object: Object3D): void {
  if (!(object instanceof Mesh)) return
  if (object.userData.reefPrimitive?.id !== WEBGPU_ANEMONE_PRIMITIVE_ID) return
  // Reef Fresh builds complete bulbs before calculating navigation bounds.
  // Only the older, unprofiled rings need an additional radial displacement.
  const mats = Array.isArray(object.material) ? object.material : [object.material]
  if (mats.some(mat => getSurfaceInputs(mat)?.tissue === 'bubble')) return
  if (!object.userData.webgpuAnemoneSculpted) {
    const sourceGeometry = object.geometry
    const sculpted = sculptWebGPUAnemoneGeometry(sourceGeometry)
    if (sculpted !== sourceGeometry) {
      let sculptedDisposed = false
      const onSourceDispose = () => {
        sourceGeometry.removeEventListener('dispose', onSourceDispose)
        if (sculptedDisposed) return
        sculptedDisposed = true
        sculpted.dispose()
      }
      sourceGeometry.addEventListener('dispose', onSourceDispose)
      object.geometry = sculpted
    }
    object.userData.webgpuAnemoneSculpted = true
  }
  for (const mat of mats) {
    anemoneMaterials.add(mat)
  }
}

/**
 * Shades the WebGPU host anemone with warm translucent Rose Bubble-Tip Anemone
 * fleshy tissue: burgundy-plum oral disc, water-filled coral-rose shafts with
 * soft organic flecking, luminous bulbous rose-peach tips, glossy wet mucus
 * roughness, and grazing subsurface translucency (AQ-70.11.4).
 */
export function shadeWebGPUAnemone(
  node: MeshStandardNodeMaterial,
  up: Node<'float'>,
  rim: Node<'float'>,
  emission: Node<'vec3'>,
): { color: Node<'vec3'>; emission: Node<'vec3'>; fluorescence: Node<'vec3'> } {
  const t = uv(1).x.clamp(0, 1)
  const seed = uv(1).y
  const sun = smoothstep(-0.22, 0.58, up)

  // Organic pigment mottling in rest geometry coordinates so it travels cleanly with sway.
  const p = positionGeometry.mul(220)
  const speckle = p.x.add(p.z.mul(1.9).sin()).sin().mul(p.y.sub(p.z).cos())
    .add(p.y.add(p.x).mul(2.4).sin().mul(0.55))

  const footColor = vec3(0.14, 0.09, 0.07)
  const shaftRose = mix(vec3(0.66, 0.10, 0.19), vec3(0.86, 0.22, 0.16), seed.mul(0.80).add(0.10))
  const bulbTip = mix(vec3(0.96, 0.24, 0.34), vec3(1.06, 0.44, 0.24), seed)

  const midMix = smoothstep(0.08, 0.54, t)
  const bulbMix = smoothstep(0.62, 0.90, t)
  const tipPin = smoothstep(0.90, 0.99, t)
  const baseTissue = mix(footColor, shaftRose, midMix)
  const color = mix(mix(baseTissue, bulbTip, bulbMix), vec3(1.08, 0.68, 0.72), tipPin.mul(0.55))
    .mul(speckle.mul(0.10).add(1.0))
    .mul(sun.mul(0.32).add(0.68))

  // Glossy wet translucent fleshy mucus membrane (opaque oral foot, water-filled translucent stalks).
  node.roughnessNode = mix(float(0.38), float(0.19), smoothstep(0.15, 0.85, t))
  node.transparent = true
  const grazingOpacity = rim.mul(0.24).add(0.76).clamp(0.72, 1.0)
  node.opacityNode = mix(float(1.0), grazingOpacity, smoothstep(0.16, 0.68, t))

  // Water-filled fleshy subsurface translucency & luminous rose-coral actinic glow on bulbous tips.
  const thinWall = smoothstep(0.14, 0.84, t)
  const bulbGlow = smoothstep(0.66, 0.96, t).mul(sun.mul(0.55).add(0.32))
  const sss = rim.pow(1.95).mul(0.52).add(thinWall.mul(0.16)).mul(sun.mul(0.70).add(0.30))
  const nextEmission = emission
    .add(color.mul(sss))
    .add(vec3(0.96, 0.22, 0.28).mul(bulbGlow).mul(0.42))
    .add(vec3(1.02, 0.50, 0.40).mul(rim.pow(2.6)).mul(thinWall).mul(0.28))

  const fluorescence = mix(vec3(1.18, 0.18, 0.34), vec3(1.28, 0.44, 0.16), seed)
    .mul(bulbGlow.mul(0.92).add(rim.pow(2.2).mul(thinWall).mul(0.44)))

  return { color, emission: nextEmission, fluorescence }
}
