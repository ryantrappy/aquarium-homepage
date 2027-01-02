import * as THREE from 'three'
import type { Vec3 } from '../../simulation/habitat-navigation'
import { reefFreshLayoutForViewport, reefFreshLocalToWorld } from './reef-fresh'
import { SUN_DIRECTION } from './underwater-optics'

export const FEATHER_DUSTER_COLONY_ASSET_ID = 'reef-feather-duster-colony' as const
export const FEATHER_DUSTER_COLONY_URL = new URL(
  '../assets/corals/custom-colonies/reef-feather-duster-colony.glb',
  import.meta.url,
).href

export type FeatherDusterCrownState = {
  readonly id: string
  readonly clusterId: string
  readonly slotIndex: number
  /** Current normalized crown extension [0 = retracted inside tube, 1 = fully unfurled]. */
  extension: number
  /** Remaining cautious hide dwell inside tube (seconds). */
  hideSeconds: number
  /** World-space position of the crown rim for shadow/proximity checks. */
  worldPosition: Vec3
  /** Deterministic phase offset for natural current feather sway. */
  swayPhase: number
  /** Animated child mesh centered at its exact tube rim pivot. */
  mesh?: THREE.Mesh
  /** Local outward direction of this worm's tube orifice. */
  localAxis: THREE.Vector3
  /** Local base pivot at tube mouth. */
  localOrigin: THREE.Vector3
}

export type FeatherDusterSwimmerThreat = Readonly<{
  id: string
  x: number
  y: number
  z: number
  radius: number
}>

export type FeatherDusterColonySnapshot = Readonly<{
  crowns: readonly Readonly<{
    id: string
    clusterId: string
    extension: number
    hideSeconds: number
    retracted: boolean
  }>[]
}>

type ColonyPlacementSpec = Readonly<{
  id: string
  local: Vec3
  tiltX: number
  yawY: number
  rollZ: number
  scale: number
}>

// Rest in the limestone on either side of the opening. These are pre-terrace
// reef coordinates. Keep the pad depth and fan clearance in that same frame.
export const FEATHER_DUSTER_PLACEMENTS: readonly ColonyPlacementSpec[] = Object.freeze([
  {
    id: 'crevice-left-pier',
    local: { x: -.381, y: .210, z: .125 },
    tiltX: 1.50,
    yawY: .24,
    rollZ: -.019,
    scale: .798,
  },
  {
    id: 'crevice-right-pier',
    local: { x: .390, y: .368, z: .045 },
    tiltX: 1.912,
    yawY: -.563,
    rollZ: -.133,
    scale: .724,
  },
])

export const FEATHER_DUSTER_PROXIMITY_RADIUS_M = 0.68
export const FEATHER_DUSTER_SHADOW_RADIUS_M = 0.44
export const FEATHER_DUSTER_RETRACT_RATE = 6.4 // ~0.16 s instantaneous defensive snap into tube
export const FEATHER_DUSTER_EXTEND_RATE = 0.24 // ~4.2 s cautious gradual unfurl

// Relative poses keep each crown on its own tilted tube axis. The first
// bundles all radioles inside the narrowest throat. The other two form
// a travelling wave with phase lag toward the free ends of the feathers.
function addFeatherPoses(geometry: THREE.BufferGeometry, axis: THREE.Vector3, flex: number[]) {
  const p = geometry.getAttribute('position')
  const folded = new Float32Array(3 * p.count)
  const surge = new Float32Array(folded.length), returnFlow = new Float32Array(folded.length)
  const point = new THREE.Vector3(), radial = new THREE.Vector3(), offset = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const weight = flex[i]!
    if (weight <= .02) continue
    point.fromBufferAttribute(p, i)
    radial.copy(point).addScaledVector(axis, -point.dot(axis)).normalize()
    offset.copy(axis).multiplyScalar(.017 * weight ** .74).addScaledVector(radial, .0043)
    offset.sub(point).toArray(folded, 3 * i)
    const lag = 1.65 * weight + radial.x * .73 + radial.z * .48
    const amplitude = weight * (.0048 + .0015 * radial.z)
    const x = amplitude * Math.cos(lag), z = amplitude * Math.sin(lag)
    offset.set(x, -.6 * x * radial.x, -.54 * z).toArray(surge, 3 * i)
    offset.set(z, -.6 * z * radial.x, .54 * x).toArray(returnFlow, 3 * i)
  }
  geometry.morphTargetsRelative = true
  geometry.morphAttributes.position = [folded, surge, returnFlow].map(data => new THREE.BufferAttribute(data, 3))
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v))
}

/**
 * Splits the `coral-soft` feather-crown geometry by its `COLOR_0.b` slot channel
 * ([0.16, 0.50, 0.84]) into 3 independent pivot-centered meshes seated right at
 * each calcareous tube orifice so each worm crown retracts cleanly into its own tube.
 */
export function splitFeatherCrownsBySlot(
  sourceGeo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
): Array<{
  slotIndex: number
  mesh: THREE.Mesh
  localOrigin: THREE.Vector3
  localAxis: THREE.Vector3
}> {
  const posAttr = sourceGeo.getAttribute('position')
  const normAttr = sourceGeo.getAttribute('normal')
  const uvAttr = sourceGeo.getAttribute('uv')
  const colAttr = sourceGeo.getAttribute('color')
  if (!posAttr || !colAttr) return []

  const index = sourceGeo.getIndex()
  const triCount = index ? index.count / 3 : posAttr.count / 3

  type CrownBucket = {
    pos: number[]; norm: number[]; uv: number[]; flex: number[]
    indices: number[]; remap: Map<number, number>
    basePts: THREE.Vector3[]; tipPts: THREE.Vector3[]
  }
  const buckets = Array.from({ length: 3 }, (): CrownBucket => ({
    pos: [], norm: [], uv: [], flex: [], indices: [], remap: new Map(), basePts: [], tipPts: [],
  }))

  const getIdx = (k: number) => (index ? index.getX(k) : k)

  for (let t = 0; t < triCount; t++) {
    const i0 = getIdx(t * 3)
    const i1 = getIdx(t * 3 + 1)
    const i2 = getIdx(t * 3 + 2)
    const bVal = (colAttr.getZ(i0) + colAttr.getZ(i1) + colAttr.getZ(i2)) / 3
    const slot = bVal < 0.33 ? 0 : bVal < 0.66 ? 1 : 2
    const bucket = buckets[slot]!
    for (const vi of [i0, i1, i2]) {
      const previous = bucket.remap.get(vi)
      bucket.indices.push(previous ?? bucket.flex.length)
      if (previous !== undefined) continue
      bucket.remap.set(vi, bucket.flex.length)
      const x = posAttr.getX(vi)
      const y = posAttr.getY(vi)
      const z = posAttr.getZ(vi)
      bucket.pos.push(x, y, z)
      if (normAttr) bucket.norm.push(normAttr.getX(vi), normAttr.getY(vi), normAttr.getZ(vi))
      if (uvAttr) bucket.uv.push(uvAttr.getX(vi), uvAttr.getY(vi))
      const flex = colAttr.getX(vi)
      bucket.flex.push(flex)
      if (flex <= 0.02) bucket.basePts.push(new THREE.Vector3(x, y, z))
      else if (flex >= 0.85) bucket.tipPts.push(new THREE.Vector3(x, y, z))
    }
  }

  const results: Array<{
    slotIndex: number
    mesh: THREE.Mesh
    localOrigin: THREE.Vector3
    localAxis: THREE.Vector3
  }> = []

  buckets.forEach((bucket, slotIndex) => {
    if (bucket.pos.length === 0) return
    const origin = new THREE.Vector3()
    const pivotSrc = bucket.basePts.length > 0 ? bucket.basePts : [new THREE.Vector3(bucket.pos[0]!, bucket.pos[1]!, bucket.pos[2]!)]
    for (const pt of pivotSrc) origin.add(pt)
    origin.divideScalar(pivotSrc.length)

    const tipMean = new THREE.Vector3()
    if (bucket.tipPts.length > 0) {
      for (const pt of bucket.tipPts) tipMean.add(pt)
      tipMean.divideScalar(bucket.tipPts.length)
    } else {
      tipMean.copy(origin).add(new THREE.Vector3(0, 0.05, 0))
    }
    const axis = tipMean.clone().sub(origin)
    if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0)
    else axis.normalize()

    // Re-center crown vertices directly around its own tube orifice pivot
    const centeredPos = new Float32Array(bucket.pos.length)
    for (let i = 0; i < bucket.pos.length; i += 3) {
      centeredPos[i] = bucket.pos[i]! - origin.x
      centeredPos[i + 1] = bucket.pos[i + 1]! - origin.y
      centeredPos[i + 2] = bucket.pos[i + 2]! - origin.z
    }

    const geo = new THREE.BufferGeometry()
    geo.setIndex(bucket.indices)
    geo.setAttribute('position', new THREE.BufferAttribute(centeredPos, 3))
    if (bucket.norm.length === bucket.pos.length) {
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(bucket.norm), 3))
    } else {
      geo.computeVertexNormals()
    }
    if (bucket.uv.length === (bucket.pos.length / 3) * 2) {
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bucket.uv), 2))
    }
    addFeatherPoses(geo, axis, bucket.flex)
    geo.computeBoundingBox()
    geo.computeBoundingSphere()

    const mesh = new THREE.Mesh(geo, material)
    mesh.name = `feather_duster_crown_${slotIndex}`
    mesh.position.copy(origin)
    mesh.castShadow = true
    mesh.receiveShadow = true
    results.push({ slotIndex, mesh, localOrigin: origin, localAxis: axis })
  })

  return results
}

export type FeatherDusterColonyController = {
  readonly group: THREE.Group
  mountTemplate(templateRoot: THREE.Object3D, narrow: boolean): void
  setLayout(narrow: boolean): void
  notifyGlassTap(worldPoint: Vec3): boolean
  triggerFlinch(clusterId?: string): boolean
  step(
    dtSeconds: number,
    options: Readonly<{
      paused: boolean
      reducedMotion: boolean
      elapsedSeconds: number
      flowIntensity?: number
      swimmers: readonly FeatherDusterSwimmerThreat[]
    }>,
  ): void
  getSnapshot(): FeatherDusterColonySnapshot
  dispose(): void
}

export function createFeatherDusterColonyController(): FeatherDusterColonyController {
  const group = new THREE.Group()
  group.name = 'reef_feather_duster_colonies'
  const clusterGroups: Array<{ spec: ColonyPlacementSpec; root: THREE.Group }> = []
  const crowns: FeatherDusterCrownState[] = []
  const ownedGeometries: THREE.BufferGeometry[] = []
  const ownedMaterials: THREE.Material[] = []
  const tmpWorld = new THREE.Vector3()
  const sunDir = new THREE.Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z).normalize()

  function clearClusters() {
    for (const c of clusterGroups) group.remove(c.root)
    clusterGroups.length = 0
    crowns.length = 0
    for (const g of ownedGeometries.splice(0)) g.dispose()
    for (const m of ownedMaterials.splice(0)) m.dispose()
  }

  function applyClusterTransform(entry: { spec: ColonyPlacementSpec; root: THREE.Group }, narrow: boolean) {
    const world = reefFreshLocalToWorld(entry.spec.local, narrow)
    entry.root.position.set(world.x, world.y, world.z)
    entry.root.rotation.set(entry.spec.tiltX, entry.spec.yawY, entry.spec.rollZ, 'YXZ')
    entry.root.scale.setScalar(reefFreshLayoutForViewport(narrow).scale * entry.spec.scale)
    entry.root.updateMatrixWorld(true)
  }

  function refreshWorldPositions() {
    for (const crown of crowns) {
      if (!crown.mesh) continue
      crown.mesh.parent?.updateMatrixWorld(true)
      tmpWorld.copy(crown.localOrigin)
      crown.mesh.parent?.localToWorld(tmpWorld)
      crown.worldPosition = { x: tmpWorld.x, y: tmpWorld.y, z: tmpWorld.z }
    }
  }

  function isThreatenedBySwimmer(crown: FeatherDusterCrownState, swimmer: FeatherDusterSwimmerThreat): boolean {
    const dx = swimmer.x - crown.worldPosition.x
    const dy = swimmer.y - crown.worldPosition.y
    const dz = swimmer.z - crown.worldPosition.z
    const dist = Math.hypot(dx, dy, dz)
    if (dist <= FEATHER_DUSTER_PROXIMITY_RADIUS_M + swimmer.radius) return true
    // Overhead shadow-cone check along sun ray from crown toward water surface
    if (dy > 0.05 && dy < 2.4) {
      const proj = dx * sunDir.x + dy * sunDir.y + dz * sunDir.z
      if (proj > 0) {
        const perpX = dx - sunDir.x * proj
        const perpY = dy - sunDir.y * proj
        const perpZ = dz - sunDir.z * proj
        const perpDist = Math.hypot(perpX, perpY, perpZ)
        if (perpDist <= FEATHER_DUSTER_SHADOW_RADIUS_M + swimmer.radius * 1.15) return true
      }
    }
    return false
  }

  function applyCrownVisualPose(crown: FeatherDusterCrownState, elapsedSeconds: number, flowIntensity: number, reducedMotion: boolean) {
    const mesh = crown.mesh
    if (!mesh?.morphTargetInfluences) return
    const ext = clamp01(crown.extension)
    // Clear the lip before opening. On retreat gather the fan first, then
    // draw the closed bundle into the 22 mm recess under the tube rim.
    const slide = THREE.MathUtils.smoothstep(ext, 0, .39)
    const open = THREE.MathUtils.smoothstep(ext, .39, 1)
    mesh.position.copy(crown.localOrigin).addScaledVector(crown.localAxis, -.021 * (1 - slide))
    mesh.visible = ext > .025
    const surge = reducedMotion ? 0 : open * (.38 + .62 * clamp01(flowIntensity))
    const phase = elapsedSeconds * 1.35 - crown.swayPhase
    mesh.morphTargetInfluences[0] = 1 - open
    mesh.morphTargetInfluences[1] = surge * Math.sin(phase)
    mesh.morphTargetInfluences[2] = surge * Math.cos(phase)
  }

  return {
    group,

    mountTemplate(templateRoot, narrow) {
      clearClusters()
      let tubeMeshSource: THREE.Mesh | undefined
      let crownMeshSource: THREE.Mesh | undefined
      templateRoot.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return
        const role = (obj.userData?.reefPrimitive as { role?: string } | undefined)?.role
        const matName = !Array.isArray(obj.material) ? obj.material.name : ''
        if (role === 'coral-soft' || matName.toLowerCase().includes('crown')) {
          crownMeshSource = obj
        } else {
          tubeMeshSource = obj
        }
      })
      if (!tubeMeshSource && !crownMeshSource) return

      let tubes: THREE.Mesh | undefined
      let split: ReturnType<typeof splitFeatherCrownsBySlot> = []
      if (tubeMeshSource) {
        const tubeGeo = tubeMeshSource.geometry.clone()
        // COLOR_0 stores coral-raw-masks-v1 (R=0 on rigid tubes); remove it so
        // Three.js never multiplies albedo by raw mask channels.
        tubeGeo.deleteAttribute('color')
        const tubeMat = Array.isArray(tubeMeshSource.material)
          ? tubeMeshSource.material.map(m => m.clone())
          : tubeMeshSource.material.clone()
        for (const mat of Array.isArray(tubeMat) ? tubeMat : [tubeMat]) {
          mat.vertexColors = false
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.roughness = 0.86
            mat.emissiveMap = mat.map
            mat.emissive.setRGB(.54, .46, .36)
            mat.emissiveIntensity = mat.map ? .61 : 0
            mat.needsUpdate = true
          }
          ownedMaterials.push(mat)
        }
        ownedGeometries.push(tubeGeo)
        tubes = new THREE.Mesh(tubeGeo, tubeMat)
        tubes.name = 'feather_duster_tubes'
        tubes.castShadow = true
        tubes.receiveShadow = true
      }

      if (crownMeshSource) {
        const crownMat = Array.isArray(crownMeshSource.material)
          ? crownMeshSource.material.map(m => m.clone())
          : crownMeshSource.material.clone()
        for (const mat of Array.isArray(crownMat) ? crownMat : [crownMat]) {
          mat.vertexColors = false
          mat.side = THREE.DoubleSide
          if (mat instanceof THREE.MeshStandardMaterial) {
            // Soft feathery translucent radioles catch warm ambient scatter cleanly instead of dark spiky silhouettes
            mat.roughness = 0.68
            mat.emissiveMap = mat.map
            mat.emissive.setRGB(1.0, .89, .78)
            mat.emissiveIntensity = mat.map ? .72 : 0
            mat.normalScale.multiplyScalar(.38)
            mat.needsUpdate = true
          }
          ownedMaterials.push(mat)
        }

        split = splitFeatherCrownsBySlot(crownMeshSource.geometry, crownMat)
        for (const part of split) ownedGeometries.push(part.mesh.geometry)
      }

      // Share the indexed surfaces and poses. Each instance owns only
      // its transform and morph weights so adjacent worms can flinch alone.
      const activeSpecs = narrow ? FEATHER_DUSTER_PLACEMENTS.slice(0, 1) : FEATHER_DUSTER_PLACEMENTS
      activeSpecs.forEach((spec, clusterIdx) => {
        const clusterRoot = new THREE.Group()
        clusterRoot.name = `feather_duster_${spec.id}`

        if (tubes) clusterRoot.add(tubes.clone())
        for (const part of split) {
          const mesh = part.mesh.clone()
          // Vary individual crown fan sizes/twist subtly between piers so they never read as cloned symmetry.
          const crownScale = clusterIdx === 1
            ? [0.84, 0.96, 0.78][part.slotIndex] ?? 0.88
            : [1.0, 0.92, 1.04][part.slotIndex] ?? 1.0
          mesh.scale.setScalar(crownScale)
          clusterRoot.add(mesh)
          crowns.push({
            id: `${spec.id}::crown-${part.slotIndex}`,
            clusterId: spec.id,
            slotIndex: part.slotIndex,
            extension: 1,
            hideSeconds: 0,
            worldPosition: { x: 0, y: 0, z: 0 },
            swayPhase: clusterIdx * 1.9 + part.slotIndex * 2.15,
            mesh,
            localAxis: part.localAxis,
            localOrigin: part.localOrigin,
          })
        }

        const entry = { spec, root: clusterRoot }
        clusterGroups.push(entry)
        group.add(clusterRoot)
        applyClusterTransform(entry, narrow)
      })

      refreshWorldPositions()
      for (const c of crowns) applyCrownVisualPose(c, 0, 0.5, false)
    },

    setLayout(narrow) {
      for (const entry of clusterGroups) {
        applyClusterTransform(entry, narrow)
      }
      refreshWorldPositions()
    },

    notifyGlassTap(worldPoint) {
      let triggered = false
      for (const crown of crowns) {
        const dist = Math.hypot(worldPoint.x - crown.worldPosition.x, worldPoint.z - crown.worldPosition.z)
        if (dist <= 2.9) {
          crown.hideSeconds = Math.max(crown.hideSeconds, 2.1 + crown.slotIndex * 0.28)
          triggered = true
        }
      }
      return triggered
    },

    triggerFlinch(clusterId) {
      let triggered = false
      for (const crown of crowns) {
        if (clusterId && crown.clusterId !== clusterId) continue
        crown.hideSeconds = Math.max(crown.hideSeconds, 2.2 + crown.slotIndex * 0.25)
        triggered = true
      }
      return triggered
    },

    step(dtSeconds, options) {
      if (crowns.length === 0) return
      if (options.paused) return
      const dt = Math.max(0, dtSeconds)
      const flow = options.flowIntensity ?? 0.5

      for (const crown of crowns) {
        if (options.reducedMotion) {
          crown.extension = 1
          crown.hideSeconds = 0
          applyCrownVisualPose(crown, 0, 0, true)
          continue
        }

        let threatened = false
        for (const swimmer of options.swimmers) {
          if (isThreatenedBySwimmer(crown, swimmer)) {
            threatened = true
            break
          }
        }

        if (threatened) {
          crown.hideSeconds = Math.max(crown.hideSeconds, 1.85 + crown.slotIndex * 0.28)
        }

        if (crown.hideSeconds > 0) {
          crown.extension = clamp01(crown.extension - FEATHER_DUSTER_RETRACT_RATE * dt)
          if (!threatened) {
            crown.hideSeconds = Math.max(0, crown.hideSeconds - dt)
          }
        } else {
          crown.extension = clamp01(crown.extension + FEATHER_DUSTER_EXTEND_RATE * dt)
        }

        applyCrownVisualPose(crown, options.elapsedSeconds, flow, false)
      }
    },

    getSnapshot() {
      return {
        crowns: crowns.map(c => ({
          id: c.id,
          clusterId: c.clusterId,
          extension: Number(c.extension.toFixed(3)),
          hideSeconds: Number(c.hideSeconds.toFixed(2)),
          retracted: c.extension < 0.2,
        })),
      }
    },

    dispose() {
      clearClusters()
    },
  }
}
