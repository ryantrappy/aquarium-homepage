import * as THREE from 'three'
import type { HabitatAnchorLocation } from '../../simulation/habitat-navigation'
import type { AssembledCoralBinding } from './reef-assembly'

export const HOST_ANEMONE_CORAL_ASSET_IDS: ReadonlySet<string> = new Set([
  'coral-anemone-bta',
  'reef-anemone-rose-bta',
  'reef-anemone-sunburst-bta',
  'coral_14_anemone_goniopora_rightfront',
])

export function isHostAnemoneCoralAsset(coralAssetId: string): boolean {
  return HOST_ANEMONE_CORAL_ASSET_IDS.has(coralAssetId)
}

export type AnemoneCrownZone = Readonly<{
  x: number
  y: number
  z: number
  radius: number
}>

function measureAnemoneCrownBounds(binding: AssembledCoralBinding): THREE.Box3 | undefined {
  binding.root.updateWorldMatrix(true, true)
  const bounds = new THREE.Box3()
  let crownMeshes = 0
  binding.root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    const primitive = node.userData.reefPrimitive ?? node.parent?.userData.reefPrimitive
    if (primitive?.id !== 'anemone_tentacle_crown' || primitive.role !== 'coral-soft') return
    const positions = node.geometry.getAttribute('position')
    if (!positions?.count || !node.matrixWorld.elements.every(Number.isFinite)) throw new Error('Invalid mounted anemone crown.')
    const vertex = new THREE.Vector3()
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld)
      if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) throw new Error('Nonfinite mounted anemone crown.')
      bounds.expandByPoint(vertex)
    }
    crownMeshes++
  })
  const size = bounds.getSize(new THREE.Vector3())
  if (!crownMeshes || ![size.x, size.y, size.z].every(v => Number.isFinite(v) && v > 0)) return undefined
  return bounds
}

/** World-space crown centers and bounding radii for mounted host anemones (used for proximity gating). */
export function mountedAnemoneCrownZones(bindings: readonly AssembledCoralBinding[]): AnemoneCrownZone[] {
  const zones: AnemoneCrownZone[] = []
  const center = new THREE.Vector3()
  const size = new THREE.Vector3()
  for (const binding of bindings) {
    if (!isHostAnemoneCoralAsset(binding.coralAssetId)) continue
    let bounds: THREE.Box3 | undefined
    try {
      bounds = measureAnemoneCrownBounds(binding)
    } catch {
      continue
    }
    if (!bounds) continue
    bounds.getCenter(center)
    bounds.getSize(size)
    const radius = Math.max(size.x, size.y, size.z) * 0.5
    if (radius > 0 && Number.isFinite(radius)) {
      zones.push({ x: center.x, y: center.y, z: center.z, radius })
    }
  }
  return zones
}

/** Host points come from the displayed crown, including all mount/reef transforms.
 * Never project an absent or out-of-water host onto a detached safe plane. */
export function mountedAnemoneHosts(bindings: readonly AssembledCoralBinding[], prefix: string): HabitatAnchorLocation[] {
  return bindings.filter(binding => isHostAnemoneCoralAsset(binding.coralAssetId)).map(binding => {
    const bounds = measureAnemoneCrownBounds(binding)
    if (!bounds) throw new Error('Mounted anemone tentacle crown unavailable.')
    const size = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())
    return {
      id: `${prefix}-anchor-${binding.socketName}-hostAnemone`,
      anchor: 'hostAnemone',
      compatibleSpecies: ['ocellaris-clownfish'],
      // Upper, viewer-facing tentacles, rather than the buried pedal disc.
      position: { x: center.x, y: bounds.min.y + size.y * .65, z: bounds.max.z - size.z * .08 },
      softHomeRadius: Math.min(.35, Math.max(.08, Math.min(size.x, size.z) * .24)),
    }
  })
}
