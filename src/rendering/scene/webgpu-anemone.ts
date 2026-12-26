import {
  Mesh,
  Vector3,
  type BufferGeometry,
  type Material,
  type MeshStandardNodeMaterial,
  type Node,
  type Object3D,
} from 'three/webgpu'
import { float, mix, positionGeometry, smoothstep, uv, vec3 } from 'three/tsl'
import { getSurfaceInputs } from './surface-inputs'

export const WEBGPU_ANEMONE_PRIMITIVE_ID = 'anemone_tentacle_crown'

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
