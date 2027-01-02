import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh,
  RedFormat, RepeatWrapping, Vector3, type Node, type Object3D,
} from 'three/webgpu'
import { mix, texture, vec2, vec3 } from 'three/tsl'
import { evaluateAragoniteSandWorldY, type AragoniteSandBed, type RockFootprint } from './aragonite-sand'
import { classifyWebGPUClamPart } from './webgpu-clam'

// A packed bed of overlapping shell fragments. Generate this once per renderer.
// Filtering pigment and height together lets distant grains average into the
// sand instead of sparkling as the camera moves. No time or screen-space seed.
export function createAragoniteGrainMap() {
  const size = 512
  const pixels = new Uint8Array(size * size * 4)
  let seed = 8371
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const byte = (value: number) => Math.round(255 * MathUtils.clamp(value, 0, 1))
  // Vary aspect, angle, mineral colour and wear independently. Wrapping
  // the writes lets a single chip cross any of the four tile boundaries.
  for (let i = 0; i < 44000; i++) {
    const cx = random() * size, cy = random() * size
    const radius = 1.25 + 3.3 * random() ** 2
    const aspect = 0.46 + 0.54 * random()
    const angle = Math.PI * random(), c = Math.cos(angle), s = Math.sin(angle)
    const top = 0.55 + 0.45 * random()
    const tone = 0.46 + 0.48 * random()
    const tint = random()
    const shell = tint < 0.065
    for (let y = Math.ceil(cy - radius); y <= cy + radius; y++) {
      for (let x = Math.ceil(cx - radius); x <= cx + radius; x++) {
        const u = ((x - cx) * c + (y - cy) * s) / radius
        const v = ((y - cy) * c - (x - cx) * s) / (radius * aspect)
        const d = u * u + v * v + 0.21 * u * v + 0.15 * u * u * v
        if (d >= 1) continue
        const k = (((y & (size - 1)) * size) + (x & (size - 1))) * 4
        const relief = top * Math.sqrt(1 - d)
        if (pixels[k + 3] > relief * 255) continue
        const value = tone * (0.46 + 0.72 * relief) * (shell ? 0.72 : 1)
        pixels[k] = byte(value)
        pixels[k + 1] = byte(value * (shell ? 0.38 : 0.96 + 0.06 * tint))
        pixels[k + 2] = byte(value * (shell ? 0.41 : 0.86 + 0.15 * tint))
        pixels[k + 3] = byte(relief)
      }
    }
  }
  const map = new DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function aragoniteGrains(map: DataTexture, p: Node<'vec2'>) {
  const rotated = vec2(p.x.mul(0.6).sub(p.y.mul(0.8)), p.x.mul(0.8).add(p.y.mul(0.6)))
  const micro = texture(map, p.mul(1.22).add(vec2(0.19, 0.43)))
  const fine = texture(map, p.mul(0.55))
  const chips = texture(map, rotated.mul(0.225))
  const grains = mix(mix(fine, micro, 0.42), chips, 0.28)
  return {
    color: grains.rgb.mul(vec3(1.16, 1.06, 0.96)).add(vec3(0.57, 0.49, 0.44)),
    height: grains.a,
  }
}

// Static contact shadows are tighter than the shared light's shadow-map
// filter. Rebuild only on layout changes, using the same floor as the fish.
// The reef apron fits in x [-8, 8] and z [-6, 2] on both layouts.
const density = 64
const width = 16 * density, depth = 8 * density
export function createReefSandMaps() {
  const grains = createAragoniteGrainMap()
  const pixels = new Uint8Array(width * depth)
  const contact = new DataTexture(pixels, width, depth, RedFormat)
  contact.minFilter = contact.magFilter = LinearFilter
  contact.needsUpdate = true

  function stamp(p: Vector3, radius: number, strength: number) {
    const cx = (p.x + 8) * density - 0.5, cy = (p.z + 6) * density - 0.5
    const r = radius * density
    for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(depth - 1, cy + r); y++) {
      for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(width - 1, cx + r); x++) {
        const falloff = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r)
        if (falloff <= 0) continue
        const i = y * width + x
        pixels[i] = Math.max(pixels[i], Math.round(255 * strength * falloff * falloff))
      }
    }
  }

  function updateContacts(bed?: AragoniteSandBed, rubble?: Object3D, narrow = false, footprints?: readonly RockFootprint[], clam?: Object3D) {
    pixels.fill(0)
    contact.needsUpdate = true
    if (!bed) return
    const p = new Vector3()
    const m = new Matrix4()
    for (const mesh of [bed.rubbleInstances, bed.shellInstances, bed.corallineInstances]) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m)
        stamp(p.setFromMatrixPosition(m), m.getMaxScaleOnAxis() * 1.55 + 0.010, 0.42)
      }
    }
    function imprint(mesh: Object3D, shell: boolean) {
      if (!(mesh instanceof Mesh)) return
      if (shell) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        if (!materials.some(material => classifyWebGPUClamPart(material.name) === 'shell')) return
      }
      const positions = mesh.geometry.getAttribute('position')
      // The hinge stays planted throughout the flinch. Sample the dense
      // ridges near that hinge once per layout, leaving the moving lip out.
      const stride = shell ? Math.ceil(positions.count / 16000) : 1
      const scale = shell ? mesh.matrixWorld.getMaxScaleOnAxis() : 1
      const reach = shell ? 0.07 * scale : 0.13
      for (let i = 0; i < positions.count; i += stride) {
        p.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
        const height = p.y - evaluateAragoniteSandWorldY(p.x, p.z, narrow, footprints)
        if (height < -0.02 || height > reach) continue
        const radius = shell ? 0.05 * scale + Math.max(0, height) * 0.6 : 0.048 + height * 0.34
        stamp(p, radius, (shell ? 0.9 : 0.48) * (1 - MathUtils.smoothstep(height, 0.01, reach)))
      }
    }
    rubble?.traverse(mesh => imprint(mesh, false))
    clam?.traverse(mesh => imprint(mesh, true))
  }
  return {
    grains, contact, updateContacts,
    dispose() {
      grains.dispose()
      contact.dispose()
    },
  }
}

export type ReefSandMaps = ReturnType<typeof createReefSandMaps>

export function reefSandOcclusion(map: DataTexture, p: Node<'vec2'>) {
  return texture(map, p.add(vec2(8, 6)).div(vec2(16, 8))).r
}
