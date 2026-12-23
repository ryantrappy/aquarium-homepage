// Mesh navigation for the assembled reef (AQ-58 / AQ-34).
//
// The live rock islands are exact closed manifolds, so each island's rock gets
// a real mesh collider built from the sculpted render geometry (the same
// topology the offline fixture verifies; see docs/asset-evidence/aq58).
// Corals are NOT closed manifolds — 6 of the 8 templates fail the collider's
// gate (branching corals are 79-404 closed components, over the 64-component
// cap; acropora-table has non-manifold vertices; montipora-plate has
// inconsistent edges) — so corals keep a conservative hybrid: one world-space
// AABB per mounted coral mesh, derived from the geometry bounding sphere that
// assembleCoralsOnRockSockets already extends by the measured shader sway
// margin (see measureCoralShaderMargin in reef-assembly.ts). A capsule query
// is blocked when it enters a coral box, and otherwise delegates to the rock
// mesh query. Only a resident clownfish may overlap explicitly tagged soft
// anemone tissue; its query still checks all rock and unrelated coral boxes.
// Indeterminate is never mapped to clear.
//
// All-or-nothing per habitat: if any island's rock collider fails the gate,
// or any coral mesh lacks a bounding sphere, no meshNavigation is returned
// and the caller keeps the existing AABB routing. The build is async because
// the triangle fingerprint uses Web Crypto SHA-256 and a single rock collider
// costs ~1 s of main-thread work; callers should build after first paint so
// fish keep swimming on AABB routing until mesh mode activates.
import * as THREE from 'three'
import { buildMeshCollider, type MeshCollider, type MeshTriangle } from '../../simulation/mesh-collision'
import { createMeshClearanceQuery } from '../../simulation/mesh-habitat'
import type {
  CapsuleClearanceQuery,
  MeshNavigationBudget,
  MeshNavigationWorkBudget,
} from '../../simulation/mesh-navigation'
import type { AxisAlignedBox, HabitatAnchorLocation, MaxAbsXAtDepth, SolidObstacleVolume } from '../../simulation/habitat-navigation'
import type { MeshNavigationConfig } from './motion'
import { getSpeciesBehaviorProfile, SPECIES_BEHAVIOR_IDS, type SpeciesBehaviorId } from '../../lib/fish-behavior'
import { isHostAnemoneCoralAsset } from './anemone-host'
import { evaluateTieredVerticalDepthRange, isSafeFishPosition } from './fish-spawn'
import { measuredCoralShaderMargin, type AssembledCoralBinding } from './reef-assembly'

/** Lattice spacing for mesh route planning (m). The fixed water bounds give
 * ~17 x 11 x 16 = ~3,000 nodes, inside the planner's 4,096-node budget. */
export const MESH_NAVIGATION_SPACING_M = 0.5

/**
 * Fixed technical probe radius (m) for live fish in mesh mode. This is the
 * middle Root-approved probe radius from COLLISION_PROBE_RADII_M (0.02 /
 * 0.04 / 0.06 m, rock-collision.ts) — a probe, not a species envelope.
 * Per-species animated envelopes do not exist yet (AQ-58), so no species
 * radius is invented here.
 */
export const MESH_NAVIGATION_COLLISION_RADIUS_M = 0.04

/** Planner defaults, matching DEFAULT_BUDGET in mesh-navigation.ts. */
export const MESH_NAVIGATION_PLANNER_BUDGET: MeshNavigationBudget = {
  maxLatticeNodes: 4096,
  maxExpandedNodes: 4096,
  maxCollisionQueries: 50_000,
  maxNodeVisits: 250_000,
  maxTriangleTests: 2_000_000,
}

/** Per-query work budget, matching the per-query caps in createMeshClearanceQuery. */
export const MESH_NAVIGATION_MOVEMENT_BUDGET: MeshNavigationWorkBudget = {
  maxNodeVisits: 4096,
  maxTriangleTests: 8192,
}

export type ReefMeshIslandInput = {
  reef: THREE.Object3D
  islandId: string
  mountedCorals: readonly AssembledCoralBinding[]
  surfaceCoralObstacles?: readonly SolidObstacleVolume[]
}

export type ReefMeshIslandDiagnostics = {
  islandId: string
  rockTriangles: number
  rockVertices: number
  rockComponents: number
  boundaryEdges: number
  nonManifoldEdges: number
  nonManifoldVertices: number
  inconsistentEdges: number
  duplicateFaces: number
  degenerateFaces: number
  buildWork: number
  bvhNodes: number
  /** SHA-256 of the canonical JSON of the extracted sculpted world triangles. */
  sourceSha256: string
  coralMeshBoxes: number
  coralMeshes: number
}

export type ReefMeshNavigationDiagnostics = {
  islands: ReefMeshIslandDiagnostics[]
  buildMs: number
}

export type ReefMeshNavigationResult =
  | {
      status: 'ready'
      meshNavigation: MeshNavigationConfig
      diagnostics: ReefMeshNavigationDiagnostics
    }
  | { status: 'unavailable'; reason: string; diagnostics: ReefMeshNavigationDiagnostics }

type Vec3 = { x: number; y: number; z: number }
type Box = {
  min: Vec3
  max: Vec3
  softAnemone?: boolean
  /** Tight lower calcified stalk/base box for branching SPS corals; the upper crown is permeable to compatible shelter species (AQ-82 AC #3). */
  branchingSpsBase?: { min: Vec3; max: Vec3 }
}

/** Identifies branching SPS coral colonies whose upper branch canopy forms a permeable shelter zone above a solid calcified base/stalk (AQ-82 AC #3). */
export function isBranchingSpsCoralAsset(coralAssetId: string): boolean {
  const lower = coralAssetId.toLowerCase()
  return lower.includes('acropora')
    || lower.includes('smallbranching')
    || lower.includes('stylophora')
    || lower.includes('pocillopora')
}

/** Species whose behavior profiles declare branching-coral shelter/refuge/outcrop usage (damselfish, cardinalfish, wrasses, anthias, blue tang). */
export const BRANCHING_SPS_SHELTER_SPECIES: readonly SpeciesBehaviorId[] = Object.freeze(
  SPECIES_BEHAVIOR_IDS.filter(speciesId => {
    const anchors = getSpeciesBehaviorProfile(speciesId)?.anchors
    return Boolean(anchors && (
      anchors.includes('branchingCoralShelter')
      || anchors.includes('branchingCoralRefuge')
      || anchors.includes('coralOutcrop')
    ))
  }),
)

export type RockFallbackObstaclesResult =
  | { status: 'ready'; obstacles: SolidObstacleVolume[] }
  | { status: 'unavailable'; reason: string }

function isRockMesh(node: THREE.Object3D): node is THREE.Mesh {
  if (!(node instanceof THREE.Mesh)) return false
  const reefPrim = node.userData?.reefPrimitive ?? node.parent?.userData?.reefPrimitive
  return reefPrim?.role === 'rock' || node.name.toLowerCase().includes('live_rock')
}

/** Fit the legacy blenny perch hints to exposed, upward-facing rock. */
export function measureRockPerches(
  reef: THREE.Object3D,
  hints: readonly HabitatAnchorLocation[],
  bounds: AxisAlignedBox,
  maxAbsXAtDepth: MaxAbsXAtDepth | undefined,
  query: CapsuleClearanceQuery,
): HabitatAnchorLocation[] {
  if (!hints.length) return []
  const band = evaluateTieredVerticalDepthRange('tailspot-blenny', bounds)?.worldYRange
  if (!band) return []
  const rocks: THREE.Mesh[] = []
  reef.updateWorldMatrix(true, true)
  reef.traverse(node => { if (isRockMesh(node)) rocks.push(node) })
  const ray = new THREE.Raycaster()
  const down = new THREE.Vector3(0, -1, 0)
  const origin = new THREE.Vector3()
  const normalMatrix = new THREE.Matrix3()
  const normal = new THREE.Vector3()
  const radius = MESH_NAVIGATION_COLLISION_RADIUS_M
  const inWater = (point: Vec3) => isSafeFishPosition(point, radius, bounds, [], maxAbsXAtDepth)

  function surface(x: number, z: number) {
    ray.set(origin.set(x, bounds.max.y, z), down)
    const hit = ray.intersectObjects(rocks, false)[0]
    if (!hit?.face) return undefined
    normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld))
    return normal.y >= .55 ? hit.point.y : undefined
  }

  // Sample the authored neighborhood, preferring the forward side of the rock.
  const nearby = [[0, 0], [0, .16], [-.16, 0], [.16, 0], [0, -.16],
    [0, .32], [-.24, .24], [.24, .24], [-.32, 0], [.32, 0], [0, -.32]]
  const footprintOffsets = [[-.06, 0], [.06, 0], [0, -.06], [0, .06]]
  const perches: HabitatAnchorLocation[] = []
  for (const hint of hints) {
    const { x, y, z } = hint.position
    for (const [dx, dz] of nearby) {
      const px = x + dx, pz = z + dz
      const ledgeY = surface(px, pz)
      if (ledgeY === undefined || Math.abs(ledgeY - y) > .8) continue
      const supported = footprintOffsets.every(([ox, oz]) => {
        const height = surface(px + ox, pz + oz)
        return height !== undefined && Math.abs(height - ledgeY) <= .055
      })
      if (!supported) continue
      const position = { x: px, y: ledgeY + .09, z: pz }
      if (position.y < band[0] || position.y > band[1] || !inWater(position)) continue
      const approaches = [
        { x: px, y: position.y + .22, z: pz + .32 },
        { x: px, y: position.y + .22, z: pz },
      ]
      if (!approaches.some(approach => inWater(approach)
        && query(approach, position, radius, MESH_NAVIGATION_MOVEMENT_BUDGET).status === 'clear')) continue
      perches.push({ ...hint, position })
      break
    }
  }
  return perches
}

function finiteVec3(value: unknown): value is Vec3 {
  return Boolean(value)
    && typeof value === 'object'
    && ['x', 'y', 'z'].every(axis => Number.isFinite((value as Record<string, unknown>)[axis]))
}

function validWorkBudget(budget: unknown): budget is MeshNavigationWorkBudget {
  return Boolean(budget)
    && typeof budget === 'object'
    && Number.isSafeInteger((budget as MeshNavigationWorkBudget).maxNodeVisits)
    && (budget as MeshNavigationWorkBudget).maxNodeVisits > 0
    && Number.isSafeInteger((budget as MeshNavigationWorkBudget).maxTriangleTests)
    && (budget as MeshNavigationWorkBudget).maxTriangleTests > 0
}

/** Slab test for a capsule segment against a box inflated by the fish radius. */
export function segmentIntersectsInflatedBox(start: Vec3, end: Vec3, box: Box, radius: number): boolean {
  const min = { x: box.min.x - radius, y: box.min.y - radius, z: box.min.z - radius }
  const max = { x: box.max.x + radius, y: box.max.y + radius, z: box.max.z + radius }
  let tMin = 0
  let tMax = 1
  for (const axis of ['x', 'y', 'z'] as const) {
    const d = end[axis] - start[axis]
    if (Math.abs(d) < 1e-12) {
      if (start[axis] < min[axis] || start[axis] > max[axis]) return false
    } else {
      let t1 = (min[axis] - start[axis]) / d
      let t2 = (max[axis] - start[axis]) / d
      if (t1 > t2) [t1, t2] = [t2, t1]
      tMin = Math.max(tMin, t1)
      tMax = Math.min(tMax, t2)
      if (tMin > tMax) return false
    }
  }
  return true
}

/** Bound each shallow coral instance separately in both navigation modes. */
export function createSurfaceCoralObstacles(instances: readonly THREE.InstancedMesh[], islandId: string): SolidObstacleVolume[] {
  const matrix = new THREE.Matrix4()
  return instances.flatMap((batch, batchIndex) => {
    batch.updateWorldMatrix(true, false)
    batch.geometry.computeBoundingBox()
    const sourceBounds = batch.geometry.boundingBox!.clone().expandByScalar(measuredCoralShaderMargin(batch.geometry) ?? 0)
    return Array.from({ length: batch.count }, (_, index) => {
      batch.getMatrixAt(index, matrix)
      matrix.premultiply(batch.matrixWorld)
      const bounds = sourceBounds.clone().applyMatrix4(matrix)
      if (bounds.isEmpty() || !finiteVec3(bounds.min) || !finiteVec3(bounds.max)) {
        throw new Error(`Invalid surface coral bounds for ${islandId}`)
      }
      return { id: `${islandId}-surface-coral-${batchIndex}-${index}`, bounds }
    })
  })
}

function extractRockTriangles(reef: THREE.Object3D): MeshTriangle[] | undefined {
  reef.updateMatrixWorld(true)
  const triangles: MeshTriangle[] = []
  let sawRock = false
  let invalid = false
  reef.traverse(node => {
    if (!isRockMesh(node)) return
    sawRock = true
    const position = node.geometry.getAttribute('position')
    if (!position) { invalid = true; return }
    const index = node.geometry.getIndex()
    const vertex = (i: number): Vec3 | undefined => {
      const v = new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(node.matrixWorld)
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) return undefined
      return { x: v.x, y: v.y, z: v.z }
    }
    const count = index ? index.count : position.count
    for (let i = 0; i + 2 < count; i += 3) {
      const a = vertex(index ? index.getX(i) : i)
      const b = vertex(index ? index.getX(i + 1) : i + 1)
      const c = vertex(index ? index.getX(i + 2) : i + 2)
      if (!a || !b || !c) { invalid = true; return }
      triangles.push({ a, b, c })
    }
  })
  if (invalid || !sawRock || !triangles.length) return undefined
  return triangles
}

/**
 * Build conservative, uninflated world-space AABBs from the actual rock mesh
 * vertices. Bounds use world-space scene units; they are not a certification
 * that scene units equal metres. This is the fail-closed fallback while the
 * exact mesh collider is unavailable. Fish radius is applied by the collision
 * query, not baked into these volumes. Cached geometry bounds are intentionally
 * ignored because runtime sculpting and nested transforms can make them stale.
 */
export function createRockFallbackObstacles(
  reef: THREE.Object3D,
  islandId: string,
  surfaceCoralObstacles: readonly SolidObstacleVolume[] = [],
): RockFallbackObstaclesResult {
  if (!islandId.trim()) return { status: 'unavailable', reason: 'invalid-island-id' }

  try {
    reef.updateWorldMatrix(true, true)
  } catch {
    return { status: 'unavailable', reason: 'rock-transform-unavailable' }
  }

  const obstacles: SolidObstacleVolume[] = []
  let rockCount = 0
  let invalidReason: string | undefined
  const vertex = new THREE.Vector3()
  reef.traverse(node => {
    if (invalidReason || !isRockMesh(node)) return
    rockCount++
    if (node instanceof THREE.SkinnedMesh || node instanceof THREE.InstancedMesh) {
      invalidReason = 'rock-dynamic-transform-unsupported'
      return
    }
    const position = node.geometry.getAttribute('position')
    if (!position || position.itemSize < 3 || !Number.isSafeInteger(position.count) || position.count <= 0) {
      invalidReason = 'rock-positions-unavailable'
      return
    }
    if (!node.matrixWorld.elements.every(Number.isFinite)) {
      invalidReason = 'rock-transform-unavailable'
      return
    }

    const min = new THREE.Vector3(Infinity, Infinity, Infinity)
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity)
    try {
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i)
        const y = position.getY(i)
        const z = position.getZ(i)
        if (![x, y, z].every(Number.isFinite)) {
          invalidReason = 'rock-vertex-nonfinite'
          return
        }
        vertex.set(x, y, z).applyMatrix4(node.matrixWorld)
        if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) {
          invalidReason = 'rock-transform-nonfinite'
          return
        }
        min.min(vertex)
        max.max(vertex)
      }
    } catch {
      invalidReason = 'rock-positions-unreadable'
      return
    }

    if (!(min.x < max.x && min.y < max.y && min.z < max.z)) {
      invalidReason = 'rock-bounds-degenerate'
      return
    }
    const suffix = String(rockCount - 1).padStart(2, '0')
    obstacles.push({
      id: `${islandId}-rock-${suffix}`,
      bounds: {
        min: { x: min.x, y: min.y, z: min.z },
        max: { x: max.x, y: max.y, z: max.z },
      },
    })
  })

  if (invalidReason) return { status: 'unavailable', reason: invalidReason }
  if (rockCount === 0 || obstacles.length === 0) return { status: 'unavailable', reason: 'rock-mesh-missing' }
  if (surfaceCoralObstacles.length > 0) {
    // Surface colonies share the foundation's conservative AABB. The exact
    // planner still checks each instance without expanding the rock mesh.
    const bounds = new THREE.Box3()
    for (const { bounds: volume } of [...obstacles, ...surfaceCoralObstacles]) {
      bounds.expandByPoint(new THREE.Vector3(volume.min.x, volume.min.y, volume.min.z))
      bounds.expandByPoint(new THREE.Vector3(volume.max.x, volume.max.y, volume.max.z))
    }
    return { status: 'ready', obstacles: [{ id: `${islandId}-foundation-surface`, bounds }] }
  }
  return { status: 'ready', obstacles }
}

/**
 * Historical sphere boxes remain the default. The resident query uses actual
 * transformed vertices plus the complete assembly-measured displacement margin.
 * Matrix row lengths bound each displacement axis even under sheared ancestors.
 * Returns undefined when any coral mesh lacks a usable bounding sphere, so
 * the caller fails closed instead of shipping un-bounded coral.
 */
function coralMeshBoxes(mountedCorals: readonly AssembledCoralBinding[], tight = false): Box[] | undefined {
  const boxes: Box[] = []
  let meshCount = 0
  for (const mounted of mountedCorals) {
    mounted.root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      const position = node.geometry.getAttribute('position')
      if (!position || position.count === 0) return
      meshCount++
      const sphere = node.geometry.boundingSphere
      if (!sphere
        || !Number.isFinite(sphere.center.x) || !Number.isFinite(sphere.center.y) || !Number.isFinite(sphere.center.z)
        || !Number.isFinite(sphere.radius) || sphere.radius < 0) return
      const e = node.matrixWorld.elements
      const worldScale = Math.max(
        Math.hypot(e[0], e[1], e[2]),
        Math.hypot(e[4], e[5], e[6]),
        Math.hypot(e[8], e[9], e[10]),
      )
      if (!Number.isFinite(worldScale) || worldScale <= 0) return
      const bounds = new THREE.Box3(), vertex = new THREE.Vector3()
      const margin = measuredCoralShaderMargin(node.geometry)
      // Rotating the corners of the local box adds empty space below a
      // tilted shelf. It can cover the entire entrance to the host. For
      // residents measure those meshes from their world vertices below.
      // An axis-aligned scale and translation already give exact extrema.
      const aligned = e[1] === 0 && e[2] === 0 && e[4] === 0 && e[6] === 0 && e[8] === 0 && e[9] === 0
      if (node.userData.reefFreshTightBounds === true && margin !== undefined && (!tight || aligned)) {
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox()
        const localBox = node.geometry.boundingBox
        if (!localBox || localBox.isEmpty()) return
        for (const cx of [localBox.min.x, localBox.max.x]) {
          for (const cy of [localBox.min.y, localBox.max.y]) {
            for (const cz of [localBox.min.z, localBox.max.z]) {
              vertex.set(cx, cy, cz).applyMatrix4(node.matrixWorld)
              if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) return
              bounds.expandByPoint(vertex)
            }
          }
        }
        if (!Number.isFinite(margin) || margin < 0) return
        const padding = new THREE.Vector3(Math.hypot(e[0], e[4], e[8]), Math.hypot(e[1], e[5], e[9]), Math.hypot(e[2], e[6], e[10]))
          .multiplyScalar(Math.max(0, margin) + 1e-6)
        if (![padding.x, padding.y, padding.z].every(Number.isFinite)) return
        bounds.min.sub(padding); bounds.max.add(padding)
      } else if (!tight || margin === undefined) {
        const center = sphere.center.clone().applyMatrix4(node.matrixWorld)
        bounds.setFromCenterAndSize(center, new THREE.Vector3().setScalar(2 * sphere.radius * worldScale))
      } else {
        for (let i = 0; i < position.count; i++) {
          vertex.fromBufferAttribute(position, i)
          if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) return
          vertex.applyMatrix4(node.matrixWorld)
          if (![vertex.x, vertex.y, vertex.z].every(Number.isFinite)) return
          bounds.expandByPoint(vertex)
        }
        // Importers may provide oversized base spheres. Only assembly's actual
        // displacement margin belongs around this tight world vertex box.
        if (!Number.isFinite(margin) || margin < 0) return
        const padding = new THREE.Vector3(Math.hypot(e[0], e[4], e[8]), Math.hypot(e[1], e[5], e[9]), Math.hypot(e[2], e[6], e[10]))
          .multiplyScalar(Math.max(0, margin) + 1e-6)
        if (![padding.x, padding.y, padding.z].every(Number.isFinite)) return
        bounds.min.sub(padding); bounds.max.add(padding)
      }
      const primitive = node.userData.reefPrimitive ?? node.parent?.userData.reefPrimitive
      const softAnemone = isHostAnemoneCoralAsset(mounted.coralAssetId) && primitive?.role === 'coral-soft'
        && ['anemone_column_disc', 'anemone_tentacle_crown'].includes(primitive.id)
      let branchingSpsBase: { min: Vec3; max: Vec3 } | undefined
      if (!softAnemone && isBranchingSpsCoralAsset(mounted.coralAssetId)) {
        const dx = bounds.max.x - bounds.min.x
        const dy = bounds.max.y - bounds.min.y
        const dz = bounds.max.z - bounds.min.z
        const cx = (bounds.min.x + bounds.max.x) * 0.5
        const cz = (bounds.min.z + bounds.max.z) * 0.5
        // Lower 32% height and central 56% lateral stalk stay solid calcified skeleton;
        // upper branches remain permeable to compatible SPS-sheltering species (AQ-82 AC #3).
        branchingSpsBase = {
          min: { x: cx - dx * 0.28, y: bounds.min.y, z: cz - dz * 0.28 },
          max: { x: cx + dx * 0.28, y: bounds.min.y + dy * 0.32, z: cz + dz * 0.28 },
        }
      }
      boxes.push({
        ...(softAnemone ? { softAnemone: true } : {}),
        ...(branchingSpsBase ? { branchingSpsBase } : {}),
        min: { x: bounds.min.x, y: bounds.min.y, z: bounds.min.z },
        max: { x: bounds.max.x, y: bounds.max.y, z: bounds.max.z },
      })
    })
  }
  if (boxes.length !== meshCount) return undefined
  return boxes
}

/**
 * Build uninflated world-space fallback volumes from mounted coral geometry.
 * The same measured bounding spheres used by mesh navigation already include
 * shader sway margin; callers must not add fish clearance here.
 */
export function createMountedCoralFallbackObstacles(
  mountedCorals: readonly AssembledCoralBinding[],
  islandId: string,
): RockFallbackObstaclesResult {
  if (typeof islandId !== 'string' || islandId.trim().length === 0 || islandId !== islandId.trim()) {
    return { status: 'unavailable', reason: 'invalid-island-id' }
  }
  if (!Array.isArray(mountedCorals)) return { status: 'unavailable', reason: 'mounted-coral-bindings-unavailable' }
  if (mountedCorals.length === 0) return { status: 'ready', obstacles: [] }

  let meshCount = 0
  let invalidMeshGeometry = false
  try {
    for (const mounted of mountedCorals) {
      if (!(mounted.root instanceof THREE.Object3D)) throw new Error('Mounted coral root is unavailable')
      mounted.root.updateWorldMatrix(true, true)
      mounted.root.traverse((node: THREE.Object3D) => {
        if (!(node instanceof THREE.Mesh)) return
        meshCount++
        const position = node.geometry.getAttribute('position')
        if (!position || position.count <= 0) invalidMeshGeometry = true
      })
    }
  } catch {
    return { status: 'unavailable', reason: 'mounted-coral-transform-unavailable' }
  }
  if (meshCount === 0) return { status: 'unavailable', reason: 'mounted-coral-mesh-missing' }
  if (invalidMeshGeometry) return { status: 'unavailable', reason: 'mounted-coral-positions-unavailable' }

  let boxes: Box[] | undefined
  try {
    boxes = coralMeshBoxes(mountedCorals)
  } catch {
    return { status: 'unavailable', reason: 'mounted-coral-bounds-unavailable' }
  }
  if (!boxes) return { status: 'unavailable', reason: 'mounted-coral-bounds-unavailable' }
  if (boxes.length === 0) return { status: 'unavailable', reason: 'mounted-coral-mesh-missing' }

  const obstacles: SolidObstacleVolume[] = []
  for (const [index, bounds] of boxes.entries()) {
    if (!finiteVec3(bounds.min) || !finiteVec3(bounds.max)) {
      return { status: 'unavailable', reason: 'mounted-coral-bounds-nonfinite' }
    }
    if (!(bounds.min.x < bounds.max.x && bounds.min.y < bounds.max.y && bounds.min.z < bounds.max.z)) {
      return { status: 'unavailable', reason: 'mounted-coral-bounds-degenerate' }
    }
    obstacles.push({ id: `${islandId}-coral-${index}`, bounds })
  }
  return { status: 'ready', obstacles }
}

async function sha256Hex(text: string): Promise<string | undefined> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return undefined
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('')
  } catch {
    return undefined
  }
}

/**
 * Build one mesh-navigation config covering every island, or return
 * unavailable with per-island diagnostics. Never throws for bad geometry —
 * every failure mode returns unavailable so the caller can stay on AABB routing.
 */
export async function createReefMeshNavigation(
  islands: readonly ReefMeshIslandInput[],
): Promise<ReefMeshNavigationResult> {
  const started = performance.now()
  const diagnostics: ReefMeshNavigationDiagnostics = { islands: [], buildMs: 0 }
  const finish = (result: ReefMeshNavigationResult): ReefMeshNavigationResult => {
    diagnostics.buildMs = Math.round(performance.now() - started)
    return result
  }
  if (!islands.length) return finish({ status: 'unavailable', reason: 'no-reef-islands', diagnostics })

  const colliders: MeshCollider[] = []
  const coralBoxes: Box[] = []
  const residentCoralBoxes: Box[] = []
  for (const island of islands) {
    const triangles = extractRockTriangles(island.reef)
    if (!triangles) {
      return finish({ status: 'unavailable', reason: `rock-triangles-unavailable:${island.islandId}`, diagnostics })
    }
    const sourceSha256 = await sha256Hex(JSON.stringify(triangles))
    if (!sourceSha256) {
      return finish({ status: 'unavailable', reason: 'web-crypto-unavailable', diagnostics })
    }
    const built = buildMeshCollider({
      id: `${island.islandId}-rock`,
      sourceSha256,
      units: 'meter',
      upAxis: '+Y',
      coordinateSpace: 'world',
      triangles,
    })
    if (built.status !== 'ready') {
      diagnostics.islands.push({
        islandId: island.islandId,
        rockTriangles: triangles.length,
        rockVertices: built.diagnostics.vertices,
        rockComponents: built.diagnostics.components,
        boundaryEdges: built.diagnostics.boundaryEdges,
        nonManifoldEdges: built.diagnostics.nonManifoldEdges,
        nonManifoldVertices: built.diagnostics.nonManifoldVertices,
        inconsistentEdges: built.diagnostics.inconsistentEdges,
        duplicateFaces: built.diagnostics.duplicateFaces,
        degenerateFaces: built.diagnostics.degenerateFaces,
        buildWork: built.diagnostics.buildWork,
        bvhNodes: built.diagnostics.bvhNodes,
        sourceSha256,
        coralMeshBoxes: 0,
        coralMeshes: 0,
      })
      return finish({ status: 'unavailable', reason: `rock-collider-unavailable:${island.islandId}:${built.reason}`, diagnostics })
    }
    const boxes = coralMeshBoxes(island.mountedCorals)
    const residentBoxes = coralMeshBoxes(island.mountedCorals, true)
    if (!boxes || !residentBoxes) {
      diagnostics.islands.push({
        islandId: island.islandId,
        rockTriangles: built.diagnostics.triangles,
        rockVertices: built.diagnostics.vertices,
        rockComponents: built.diagnostics.components,
        boundaryEdges: built.diagnostics.boundaryEdges,
        nonManifoldEdges: built.diagnostics.nonManifoldEdges,
        nonManifoldVertices: built.diagnostics.nonManifoldVertices,
        inconsistentEdges: built.diagnostics.inconsistentEdges,
        duplicateFaces: built.diagnostics.duplicateFaces,
        degenerateFaces: built.diagnostics.degenerateFaces,
        buildWork: built.diagnostics.buildWork,
        bvhNodes: built.diagnostics.bvhNodes,
        sourceSha256,
        coralMeshBoxes: 0,
        coralMeshes: 0,
      })
      return finish({ status: 'unavailable', reason: `coral-bounding-sphere-missing:${island.islandId}`, diagnostics })
    }
    diagnostics.islands.push({
      islandId: island.islandId,
      rockTriangles: built.diagnostics.triangles,
      rockVertices: built.diagnostics.vertices,
      rockComponents: built.diagnostics.components,
      boundaryEdges: built.diagnostics.boundaryEdges,
      nonManifoldEdges: built.diagnostics.nonManifoldEdges,
      nonManifoldVertices: built.diagnostics.nonManifoldVertices,
      inconsistentEdges: built.diagnostics.inconsistentEdges,
      duplicateFaces: built.diagnostics.duplicateFaces,
      degenerateFaces: built.diagnostics.degenerateFaces,
      buildWork: built.diagnostics.buildWork,
      bvhNodes: built.diagnostics.bvhNodes,
      sourceSha256,
      coralMeshBoxes: boxes.length,
      coralMeshes: boxes.length,
    })
    colliders.push(built.collider)
    coralBoxes.push(...boxes)
    residentCoralBoxes.push(...residentBoxes)
    for (const obstacle of island.surfaceCoralObstacles ?? []) {
      coralBoxes.push(obstacle.bounds)
      residentCoralBoxes.push(obstacle.bounds)
    }
  }

  const meshQuery = createMeshClearanceQuery(colliders)
  const queryForZone = (zone: 'default' | 'anemone-resident' | 'branching-sps-shelter'): CapsuleClearanceQuery => (start, end, radiusM, remainingWork) => {
    const noWork = { nodeVisits: 0, triangleTests: 0 }
    if (!finiteVec3(start) || !finiteVec3(end) || !Number.isFinite(radiusM) || radiusM < 0 || !validWorkBudget(remainingWork)) {
      return { status: 'indeterminate', reason: 'invalid-capsule-query', work: noWork }
    }
    const activeBoxes = zone === 'default' ? coralBoxes : residentCoralBoxes
    for (const box of activeBoxes) {
      if (zone === 'anemone-resident' && box.softAnemone) continue
      const volume = zone === 'branching-sps-shelter' && box.branchingSpsBase ? box.branchingSpsBase : box
      if (segmentIntersectsInflatedBox(start, end, volume, radiusM)) {
        return { status: 'blocked', reason: 'coral-envelope', work: noWork }
      }
    }
    return meshQuery(start, end, radiusM, remainingWork)
  }

  const branchingQuery = queryForZone('branching-sps-shelter')
  const queryCapsuleForSpecies: Record<string, CapsuleClearanceQuery> = {
    'ocellaris-clownfish': queryForZone('anemone-resident'),
  }
  for (const speciesId of BRANCHING_SPS_SHELTER_SPECIES) {
    queryCapsuleForSpecies[speciesId] = branchingQuery
  }

  return finish({
    status: 'ready',
    meshNavigation: {
      units: 'meter',
      spacingM: MESH_NAVIGATION_SPACING_M,
      budget: { ...MESH_NAVIGATION_PLANNER_BUDGET },
      movementBudget: { ...MESH_NAVIGATION_MOVEMENT_BUDGET },
      queryCapsule: queryForZone('default'),
      queryCapsuleForSpecies,
    },
    diagnostics,
  })
}
