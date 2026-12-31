import { Box3, Float32BufferAttribute, MathUtils, SkinnedMesh, Vector3, type BufferGeometry, type Object3D } from 'three'
import { FLAGTAIL_GROUPER_ID } from '../../lib/fish'
import { cacheFinDisplayProjection } from './fish-link-projection'
import { fishSurfaceRoots } from './fish-surface-parts'
import { classifyFishMaterialPartRole } from './fish-flex-material'
import { createFishSpeciesDisplay, displaysAnalFin, medianFinFoldStrength } from './fish-species-display'

const FOLDED_MEDIAN_FIN = 'foldedMedianFin'

// Read the actual dorsal and ventral contours of the hull. Its cross sections
// are rings of constant Z. This keeps the hinge fixed on short and tall bodies
// alike and gives the wrasse's separate pennant the same fold as its base.
function medianFinFold(geometry: BufferGeometry, strength: number, anal: boolean) {
  const position = geometry.getAttribute('position')
  if (!geometry.index || !position || Object.keys(geometry.morphAttributes).length) return
  const surface = fishSurfaceRoots(geometry)
  const parts = new Map<number, Box3>()
  const point = new Vector3()
  const drawn = new Set(geometry.index.array)
  for (const i of drawn) {
    const id = surface(i)
    const bounds = parts.get(id) ?? new Box3()
    bounds.expandByPoint(point.fromBufferAttribute(position, i))
    parts.set(id, bounds)
  }
  const hull = [...parts.values()].sort((a, b) => (b.max.z - b.min.z) - (a.max.z - a.min.z))[0]
  if (!hull || hull.min.y >= 0 || hull.max.y <= 0) return
  const length = hull.max.z - hull.min.z
  const rings = new Map<number, { z: number; high: number; low: number }>()
  for (const i of drawn) {
    if (parts.get(surface(i)) !== hull) continue
    const z = position.getZ(i), y = position.getY(i)
    const ring = rings.get(z) ?? { z, high: y, low: y }
    ring.high = Math.max(ring.high, y)
    ring.low = Math.min(ring.low, y)
    rings.set(z, ring)
  }
  const profile = [...rings.values()].sort((a, b) => a.z - b.z)
  if (profile.length < 3) return
  const offsets = new Float32Array(position.count * 3)
  let hasFold = false
  for (const i of drawn) {
    const part = parts.get(surface(i))!
    // Only thin, centerline sails entirely above or below the lateral line.
    // The tail crosses it, and paired fins sit to either side of it.
    if (part.min.x >= 0 || part.max.x <= 0 || part.max.x - part.min.x > length * 0.02) continue
    const dorsal = part.min.y > 0
    if (!dorsal && (!anal || part.max.y >= 0)) continue
    const z = position.getZ(i)
    const next = profile.findIndex(ring => ring.z >= z)
    if (next < 1) continue
    const a = profile[next - 1], b = profile[next]
    const edge = dorsal ? 'high' : 'low'
    const hinge = MathUtils.lerp(a[edge], b[edge], (z - a.z) / (b.z - a.z))
    const reach = (position.getY(i) - hinge) * (dorsal ? 1 : -1)
    if (reach <= 0) continue
    // Rays sweep aft as they fold. Shorten that sweep at the peduncle so
    // the trailing edge stays forward of the tail throughout the stroke.
    const fold = reach * strength
    offsets[i * 3 + 1] = dorsal ? -fold : fold
    offsets[i * 3 + 2] = -fold * 0.83 * MathUtils.smoothstep(z - hull.min.z, 0, length * 0.26)
    hasFold = true
  }
  if (!hasFold) return
  const target = new Float32BufferAttribute(offsets, 3)
  target.name = FOLDED_MEDIAN_FIN
  return target
}

/** WebGPU templates only. Full display restores the authored shape at weight zero. */
export function prepareWebGPUMedianFinDisplay(speciesId: string, root: Object3D): void {
  const strength = medianFinFoldStrength(speciesId)
  if (!strength) return
  const shared = new Set<unknown>()
  root.traverse(object => {
    if (!(object instanceof SkinnedMesh) || Array.isArray(object.material)) return
    if (classifyFishMaterialPartRole(object.name, object.material.name) !== 'body') return
    const geometry = object.geometry
    const fold = medianFinFold(geometry, strength, displaysAnalFin(speciesId))
    if (!fold) return
    geometry.morphTargetsRelative = true
    geometry.morphAttributes.position = [fold]
    object.updateMorphTargets()
    shared.add(geometry.getAttribute('position'))
  })
  root.traverse(object => {
    if (object instanceof SkinnedMesh && shared.has(object.geometry.getAttribute('position'))) {
      cacheFinDisplayProjection(object.geometry)
    }
  })
}

/** Bind weights on the inhabitant clone. Three applies morphs before skinning
 * in both rendering and native picking, and captions read the same vertices. */
export function bindWebGPUSpeciesDisplay(speciesId: string, root: Object3D, seed: number) {
  const controller = createFishSpeciesDisplay(speciesId, seed)
  if (!controller) return undefined
  const fins: { weights: number[]; index: number }[] = []
  root.traverse(object => {
    if (!(object instanceof SkinnedMesh)) return
    const index = object.morphTargetDictionary?.[FOLDED_MEDIAN_FIN]
    if (index === undefined || !object.morphTargetInfluences) return
    fins.push({ weights: object.morphTargetInfluences, index })
  })
  if (!fins.length && speciesId !== FLAGTAIL_GROUPER_ID) return undefined
  // Build the picking sphere from the fully extended pose before folding.
  // An inward-only fold keeps the complete fin inside that reference shape.
  root.updateMatrixWorld(true)
  root.traverse(object => {
    if (object instanceof SkinnedMesh && object.morphTargetDictionary?.[FOLDED_MEDIAN_FIN] !== undefined) {
      object.computeBoundingSphere()
    }
  })
  for (const { weights, index } of fins) weights[index] = 1
  return {
    camouflage: speciesId === FLAGTAIL_GROUPER_ID ? controller.camouflage : undefined,
    step(input: Parameters<typeof controller.step>[0]) {
      const flare = controller.step(input)
      for (const { weights, index } of fins) weights[index] = 1 - flare
    },
  }
}

export type WebGPUSpeciesDisplay = NonNullable<ReturnType<typeof bindWebGPUSpeciesDisplay>>
