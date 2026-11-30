import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  createMountedCoralFallbackObstacles,
  createRockFallbackObstacles,
  createSurfaceCoralObstacles,
  createReefMeshNavigation,
  measureRockPerches,
  MESH_NAVIGATION_COLLISION_RADIUS_M,
  MESH_NAVIGATION_MOVEMENT_BUDGET,
  segmentIntersectsInflatedBox,
} from './reef-mesh-navigation'
import { AQUARIUM_WATER_BOUNDS, DEFAULT_LEFT_ISLAND_MOUNTS, DEFAULT_RIGHT_ISLAND_MOUNTS, WIDE_ISLAND_ENCRUSTING_SITES, MODULAR_CORAL_ASSET_URLS, assembleCoralsOnRockSockets, measuredCoralShaderMargin, instantiateModularReefHabitat, LIVE_ROCK_ISLAND_URLS } from './reef-assembly'
import { CENTER_ARCH_FACE_SITES, CENTER_ARCH_MOUNTS, CENTER_ARCH_URL, centerArchPerchHints, createCenterArch } from './reef-arch'
import { RUBBLE_TALUS_URL, createRubbleTalusGroundingAprons } from './reef-nsa'
import { reefPlacementsForViewport } from './reef-layout'
import { createMorayCaveBacking, resolveSnowflakeMorayResidence, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M } from './moray-residence'
import { DEFAULT_CAMERA_ZOOM_STATE, overviewHalfWidthAtDepth } from './camera-zoom'
import { createAragoniteSandBed, evaluateAragoniteSandElevation, evaluateAragoniteSandWorldY } from './aragonite-sand'
import { querySweptBodyCapsule, querySweptRigidBodyCapsule } from '../../simulation/swept-body-capsule'
import { createFishClipPlayer } from './fish-animation'
import { MODEL_SWIM_AXIS_LENGTH, fishClearanceRadius, fishModelScale } from './fish-scale'
import { mountedAnemoneHosts } from './anemone-host'
import { createSwimmingFish, distance, stepSwimmingFish } from './motion'
import { SIMULATION_STEP_SECONDS } from './clock'
import { evaluateTieredVerticalDepthRange, findSafeFishHeading, findSafeFishSpawn, fishSpawnPreference, fishSpawnSlotsForServices } from './fish-spawn'
import type { SolidObstacleVolume } from '../../simulation/habitat-navigation'
import { analyzeFishClipEnvelope } from '../assets/fish-clip-envelope'

type P = { x: number; y: number; z: number }
const p = (x: number, y: number, z: number): P => ({ x, y, z })

describe('segmentIntersectsInflatedBox', () => {
  const box = { min: p(-1, -1, -1), max: p(1, 1, 1) }
  it('hits a point inside the box', () => {
    expect(segmentIntersectsInflatedBox(p(0, 0, 0), p(0, 0, 0), box, 0.04)).toBe(true)
  })
  it('misses a point outside the box', () => {
    expect(segmentIntersectsInflatedBox(p(2, 0, 0), p(2, 0, 0), box, 0.04)).toBe(false)
  })
  it('hits a segment crossing the box', () => {
    expect(segmentIntersectsInflatedBox(p(-2, 0, 0), p(2, 0, 0), box, 0)).toBe(true)
  })
  it('misses a parallel segment outside the box', () => {
    expect(segmentIntersectsInflatedBox(p(-2, 2, 0), p(2, 2, 0), box, 0.04)).toBe(false)
  })
  it('hits within the radius inflation', () => {
    expect(segmentIntersectsInflatedBox(p(1.03, 0, 0), p(1.03, 0, 0), box, 0.04)).toBe(true)
    expect(segmentIntersectsInflatedBox(p(1.05, 0, 0), p(1.05, 0, 0), box, 0.04)).toBe(false)
  })
})

function boxRock(size = 1): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(size, size, size)
  const mesh = new THREE.Mesh(geometry)
  mesh.userData.reefPrimitive = { role: 'rock' }
  return mesh
}

it('checks the full translating body and shares its BVH budget across slices', async () => {
  const reef = new THREE.Group()
  const rock = boxRock(.3)
  rock.position.set(.7, 0, 0)
  reef.add(rock)
  const navigation = await createReefMeshNavigation([{ reef, islandId: 'body-sweep-box', mountedCorals: [] }])
  expect(navigation.status).toBe('ready')
  if (navigation.status !== 'ready') return
  const query = navigation.meshNavigation.queryCapsule!
  const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
  const from = { tail: p(-.8, 0, -1), nose: p(.8, 0, -1) }
  const to = { tail: p(-.8, 0, 1), nose: p(.8, 0, 1) }
  expect(query(p(0, 0, -1), p(0, 0, 1), .04, budget).status).toBe('clear')
  expect(querySweptBodyCapsule(query, from, to, .04, budget).status).toBe('blocked')

  function lift(axis: typeof from) {
    return { tail: { ...axis.tail, y: .29 }, nose: { ...axis.nose, y: .29 } }
  }
  expect(querySweptBodyCapsule(query, lift(from), lift(to), .04, budget).status).toBe('clear')
  expect(querySweptBodyCapsule(query, lift(from), lift(to), .04, { maxNodeVisits: 1, maxTriangleTests: 1 }).status).toBe('indeterminate')
})

it('cannot treat a padded body-sweep overlap as proven contact', () => {
  const from = { tail: p(-.8, 0, -1), nose: p(.8, 0, -1) }
  const to = { tail: p(-.8, 0, 1), nose: p(.8, 0, 1) }
  const paddingOnly = (_start: P, _end: P, radius: number) => ({
    status: radius > .04 ? 'blocked' as const : 'clear' as const,
    work: { nodeVisits: 1, triangleTests: 1 },
  })
  expect(querySweptBodyCapsule(paddingOnly, from, to, .04, MESH_NAVIGATION_MOVEMENT_BUDGET)).toMatchObject({
    status: 'indeterminate', reason: 'body-sweep-resolution',
  })
})

it.each([.03, 0])('detects off-midpoint tunneling with axis half-length %s', async halfAxis => {
  const reef = new THREE.Group()
  const rock = boxRock(.14)
  rock.position.set(-.65, 0, 0)
  reef.add(rock)
  const navigation = await createReefMeshNavigation([{ reef, islandId: 'off-center-sweep', mountedCorals: [] }])
  expect(navigation.status).toBe('ready')
  if (navigation.status !== 'ready') return
  const query = navigation.meshNavigation.queryCapsule!
  const budget = MESH_NAVIGATION_MOVEMENT_BUDGET
  const axisAt = (x: number) => ({ tail: p(x, 0, -halfAxis), nose: p(x, 0, halfAxis) })
  const from = axisAt(-1)
  const to = axisAt(1)
  for (const x of [-1, 0, 1]) {
    const axis = axisAt(x)
    expect(query(axis.tail, axis.nose, .04, budget).status).toBe('clear')
  }
  expect(querySweptBodyCapsule(query, from, to, .04, budget).status).toBe('blocked')
  expect(querySweptBodyCapsule(query, to, from, .04, budget).status).toBe('blocked')
})

it('encloses every endpoint of a long translation before returning clear', () => {
  const calls: { start: P; end: P; radius: number }[] = []
  const result = querySweptBodyCapsule((start, end, radius) => {
    calls.push({ start, end, radius })
    return { status: 'clear', work: { nodeVisits: 1, triangleTests: 1 } }
  }, { tail: p(-1, 0, -.03), nose: p(-1, 0, .03) },
  { tail: p(1, 0, -.03), nose: p(1, 0, .03) }, .04, MESH_NAVIGATION_MOVEMENT_BUDGET)
  expect(result.status).toBe('clear')
  expect(calls).toHaveLength(1)
  const [{ start, end, radius }] = calls
  const checkedAxis = new THREE.Line3(new THREE.Vector3(start.x, start.y, start.z), new THREE.Vector3(end.x, end.y, end.z))
  for (const x of [-1, 1]) {
    for (const z of [-.03, .03]) {
      const endpoint = new THREE.Vector3(x, 0, z)
      const nearest = checkedAxis.closestPointToPoint(endpoint, true, new THREE.Vector3())
      expect(nearest.distanceTo(endpoint) + .04).toBeLessThanOrEqual(radius + 1e-12)
    }
  }
})

it('checks the rigid turn arc that the endpoint chords miss', async () => {
  const reef = new THREE.Group()
  const rock = boxRock(.10)
  rock.position.set(.7, 0, .7)
  reef.add(rock)
  const navigation = await createReefMeshNavigation([{ reef, islandId: 'rigid-turn', mountedCorals: [] }])
  expect(navigation.status).toBe('ready')
  if (navigation.status !== 'ready') return
  const query = navigation.meshNavigation.queryCapsule!
  const budget = MESH_NAVIGATION_MOVEMENT_BUDGET
  const from = { center: p(0, 0, 0), forward: p(0, 0, 1) }
  const to = { center: p(0, 0, 0), forward: p(1, 0, 0) }
  const fromAxis = { tail: p(0, 0, -1), nose: p(0, 0, 1) }
  const toAxis = { tail: p(-1, 0, 0), nose: p(1, 0, 0) }
  expect(querySweptBodyCapsule(query, fromAxis, toAxis, .04, budget).status).toBe('clear')
  expect(querySweptRigidBodyCapsule(query, from, to, 1, .04, budget).status).toBe('blocked')
  expect(querySweptRigidBodyCapsule(query, to, from, 1, .04, budget).status).toBe('blocked')
  const raised = ({ forward }: typeof from) => ({ center: p(0, .4, 0), forward })
  expect(querySweptRigidBodyCapsule(query, raised(from), raised(to), 1, .04, budget).status).toBe('clear')
  expect(querySweptRigidBodyCapsule(query, from, { ...to, forward: p(0, 0, -1) }, 1, .04, budget))
    .toMatchObject({ status: 'indeterminate', reason: 'ambiguous-body-turn' })
})

function boxCoral(center: P, size = 0.2): THREE.Group {
  const geometry = new THREE.BoxGeometry(size, size, size)
  geometry.computeBoundingSphere()
  const mesh = new THREE.Mesh(geometry)
  mesh.position.set(center.x, center.y, center.z)
  const root = new THREE.Group()
  root.add(mesh)
  return root
}

describe('createReefMeshNavigation (synthetic reef)', () => {
  it('builds a ready config for a closed-box rock with a coral envelope', async () => {
    const reef = new THREE.Group()
    reef.add(boxRock(1))
    const coralRoot = boxCoral(p(0.8, 0, 0))
    reef.add(coralRoot)
    const result = await createReefMeshNavigation([
      { reef, islandId: 'reef-0', mountedCorals: [{ socketName: 'socket_test_01', coralAssetId: 'coral-test', root: coralRoot, materialControllers: [] }] },
    ])
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.diagnostics.islands[0].rockTriangles).toBe(12)
    expect(result.diagnostics.islands[0].rockComponents).toBe(1)
    expect(result.diagnostics.islands[0].boundaryEdges).toBe(0)
    expect(result.diagnostics.islands[0].coralMeshBoxes).toBe(1)
    const query = result.meshNavigation.queryCapsule!
    const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
    expect(query(p(-2, 0, 0), p(-2, 0, 0), MESH_NAVIGATION_COLLISION_RADIUS_M, budget).status).toBe('clear')
    expect(query(p(-2, 0, 0), p(2, 0, 0), MESH_NAVIGATION_COLLISION_RADIUS_M, budget).status).toBe('blocked')
    const coral = query(p(0.8, 0, 0), p(0.8, 0, 0), MESH_NAVIGATION_COLLISION_RADIUS_M, budget)
    expect(coral.status).toBe('blocked')
    expect(coral.reason).toBe('coral-envelope')
    expect(query(p(0, 0, 0), p(0, 0, 0), MESH_NAVIGATION_COLLISION_RADIUS_M, { maxNodeVisits: 0, maxTriangleTests: 0 }).status).toBe('indeterminate')
    expect(query({ x: Number.NaN, y: 0, z: 0 }, p(0, 0, 0), MESH_NAVIGATION_COLLISION_RADIUS_M, budget).status).toBe('indeterminate')
  })

  it('allows only resident clownfish into tagged soft anemone tissue, retaining rigid and budget checks', async () => {
    const reef = new THREE.Group(); reef.add(boxRock(1))
    const host = boxCoral(p(2, 0, 0)), other = boxCoral(p(4, 0, 0))
    host.children[0].userData.reefPrimitive = { id: 'anemone_tentacle_crown', role: 'coral-soft' }
    reef.add(host, other)
    const result = await createReefMeshNavigation([{ reef, islandId: 'reef', mountedCorals: [
      { socketName: 'socket_anemone_crevice_01', coralAssetId: 'coral-anemone-bta', root: host, materialControllers: [] },
      { socketName: 'socket_sps_crest_01', coralAssetId: 'coral-other', root: other, materialControllers: [] },
    ] }])
    expect(result.status).toBe('ready'); if (result.status !== 'ready') return
    const generic = result.meshNavigation.queryCapsule!, resident = result.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish']
    const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
    expect(generic(p(2, 0, 0), p(2, 0, 0), .04, budget).status).toBe('blocked')
    expect(resident(p(2, 0, 0), p(2, 0, 0), .04, budget).status).toBe('clear')
    expect(resident(p(-2, 0, 0), p(2, 0, 0), .04, budget).status).toBe('blocked')
    expect(resident(p(4, 0, 0), p(4, 0, 0), .04, budget)).toMatchObject({status:'blocked',reason:'coral-envelope'})
    expect(resident(p(2, 0, 0), p(2, 0, 0), .04, {maxNodeVisits:0,maxTriangleTests:0}).status).toBe('indeterminate')
    expect(result.meshNavigation.queryCapsuleForSpecies!['yellow-tang']).toBeUndefined()
  })

  it('retains conservative imported spheres when no assembly shader-margin measurement exists', async () => {
    const reef = new THREE.Group(); reef.add(boxRock(1))
    const geometry = new THREE.BoxGeometry(2, .12, .15)
    geometry.computeBoundingSphere(); geometry.boundingSphere!.radius += .05
    const mesh = new THREE.Mesh(geometry); mesh.position.set(4, 0, 0)
    mesh.scale.set(1, .7, 1.4); mesh.rotation.set(.2, .3, .1)
    const root = new THREE.Group(); root.scale.set(1.4, .7, 1.1); root.rotation.z = .2; root.add(mesh); reef.add(root)
    const result = await createReefMeshNavigation([{ reef, islandId:'reef', mountedCorals:[{socketName:'socket_other_01',coralAssetId:'coral-other',root,materialControllers:[]}] }])
    expect(result.status).toBe('ready'); if(result.status!=='ready')return
    const resident=result.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish'], budget={...MESH_NAVIGATION_MOVEMENT_BUDGET}
    const positions=geometry.getAttribute('position'), point=new THREE.Vector3()
    for(let i=0;i<positions.count;i++)for(const axis of ['x','y','z'] as const)for(const sign of [-1,1]){
      point.fromBufferAttribute(positions,i); point[axis]+=.05*sign; point.applyMatrix4(mesh.matrixWorld)
      expect(resident(point,point,.001,budget)).toMatchObject({status:'blocked',reason:'coral-envelope'})
    }
    const emptyWater=new THREE.Vector3(4,.9,0).applyMatrix4(root.matrixWorld)
    expect(result.meshNavigation.queryCapsule!(emptyWater,emptyWater,.01,budget).status).toBe('blocked')
    expect(resident(emptyWater,emptyWater,.01,budget).status).toBe('blocked')
  })

  it('preserves the measured shader margin under shear without treating importer sphere slack as motion', async () => {
    const reef = new THREE.Group(); reef.add(boxRock(1))
    const socket = new THREE.Object3D(); socket.name='socket_lps_mid_01';socket.position.x=4;reef.add(socket)
    const geometry=new THREE.BoxGeometry(.2,.1,.2);geometry.translate(0,.5,0)
    const colors=new Float32Array(geometry.getAttribute('position').count*4)
    for(let i=0;i<colors.length;i+=4){colors[i]=1;colors[i+3]=1}
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));geometry.computeBoundingSphere()
    geometry.boundingSphere!.radius+=10 // A valid, deliberately loose imported sphere.
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial());mesh.name='test_soft'
    mesh.rotation.set(.2,.3,.1);mesh.scale.set(1,.7,1.4);mesh.userData.reefPrimitive={id:'test_soft',role:'coral-soft'}
    const template=new THREE.Group();template.add(mesh)
    const assembly=assembleCoralsOnRockSockets(reef,new Map([['coral-test',template]]),[{socketName:socket.name,coralAssetId:'coral-test',archetype:'tentaculate-lps',scale:1,yawRad:0}],{includeScatter:false})
    const root=assembly.mountedCorals[0].root;root.scale.set(1.4,.7,1.1);root.rotation.z=.2
    const result=await createReefMeshNavigation([{reef,islandId:'reef',mountedCorals:assembly.mountedCorals}])
    expect(result.status).toBe('ready');if(result.status!=='ready')return
    const resident=result.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish'],budget={...MESH_NAVIGATION_MOVEMENT_BUDGET}
    const actual=root.getObjectByName('test_soft')!,margin=measuredCoralShaderMargin(geometry)!
    expect(margin).toBeGreaterThan(0);expect(margin).toBeLessThan(.1)
    const positions=geometry.getAttribute('position'),point=new THREE.Vector3()
    for(let i=0;i<positions.count;i++)for(const axis of ['x','y','z'] as const)for(const sign of [-1,1]){
      point.fromBufferAttribute(positions,i);point[axis]+=margin*sign;point.applyMatrix4(actual.matrixWorld)
      expect(resident(point,point,.001,budget)).toMatchObject({status:'blocked',reason:'coral-envelope'})
    }
    const emptyWater=new THREE.Vector3(0,2,0).applyMatrix4(root.matrixWorld)
    expect(result.meshNavigation.queryCapsule!(emptyWater,emptyWater,.01,budget).status).toBe('blocked')
    expect(resident(emptyWater,emptyWater,.01,budget).status).toBe('clear')
  })

  it('fails closed on an open rock surface', async () => {
    const reef = new THREE.Group()
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1))
    plane.userData.reefPrimitive = { role: 'rock' }
    reef.add(plane)
    const result = await createReefMeshNavigation([{ reef, islandId: 'reef-0', mountedCorals: [] }])
    expect(result.status).toBe('unavailable')
    if (result.status === 'unavailable') expect(result.reason).toMatch(/rock-collider-unavailable/)
  })

  it('fails closed when a coral mesh has no bounding sphere', async () => {
    const reef = new THREE.Group()
    reef.add(boxRock(1))
    const geometry = new THREE.BoxGeometry(0.2, 0.2, 0.2)
    const mesh = new THREE.Mesh(geometry)
    mesh.position.set(0.8, 0, 0)
    const root = new THREE.Group()
    root.add(mesh)
    reef.add(root)
    expect(geometry.boundingSphere).toBeNull()
    const result = await createReefMeshNavigation([
      { reef, islandId: 'reef-0', mountedCorals: [{ socketName: 'socket_test_01', coralAssetId: 'coral-test', root, materialControllers: [] }] },
    ])
    expect(result.status).toBe('unavailable')
    if (result.status === 'unavailable') expect(result.reason).toMatch(/coral-bounding-sphere-missing/)
  })

  it('fails closed with no islands', async () => {
    const result = await createReefMeshNavigation([])
    expect(result.status).toBe('unavailable')
  })
})

// --- Real-asset coverage: the actual rock GLB, parsed minimally (positions +
// indices + node transforms), assembled the way aquarium.ts does. ---

type MeshTriangle = { a: P; b: P; c: P }

function readGlb(bytes: Uint8Array): { doc: any; bin: Buffer } {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const jsonLen = b.readUInt32LE(12)
  const doc = JSON.parse(b.toString('utf8', 20, 20 + jsonLen))
  let off = 12
  let bin: Buffer | undefined
  while (off < b.length) {
    const len = b.readUInt32LE(off)
    const type = b.readUInt32LE(off + 4)
    off += 8
    if (type === 0x004e4942) bin = b.subarray(off, off + len)
    off += len
  }
  if (!bin) throw new Error('no BIN chunk')
  return { doc, bin }
}

function glbTriangles(bytes: Uint8Array): MeshTriangle[] {
  const { doc, bin } = readGlb(bytes)
  const accessor = (i: number) => {
    const a = doc.accessors[i]
    const view = doc.bufferViews[a.bufferView]
    const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    const count = a.count * ({ SCALAR: 1, VEC3: 3 }[a.type as string]!)
    if (a.componentType === 5126) return new Float32Array(bin.buffer, bin.byteOffset + start, count)
    if (a.componentType === 5123) return new Uint16Array(bin.buffer, bin.byteOffset + start, count)
    if (a.componentType === 5125) return new Uint32Array(bin.buffer, bin.byteOffset + start, count)
    throw new Error(`unsupported component type ${a.componentType}`)
  }
  const localMatrix = (node: any): THREE.Matrix4 => {
    const m = new THREE.Matrix4()
    if (node.matrix) return m.fromArray(node.matrix)
    const t = node.translation ?? [0, 0, 0]
    const r = node.rotation ?? [0, 0, 0, 1]
    const s = node.scale ?? [1, 1, 1]
    return m.compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2]),
    )
  }
  const tris: MeshTriangle[] = []
  const visit = (nodeIndex: number, parent: THREE.Matrix4) => {
    const node = doc.nodes[nodeIndex]
    const world = parent.clone().multiply(localMatrix(node))
    if (node.mesh !== undefined) {
      for (const prim of doc.meshes[node.mesh].primitives) {
        const pos = accessor(prim.attributes.POSITION)
        const idx = prim.indices !== undefined ? accessor(prim.indices) : undefined
        const n = idx ? idx.length : pos.length / 3
        for (let i = 0; i < n; i += 3) {
          const vi = idx ? [idx[i], idx[i + 1], idx[i + 2]] : [i, i + 1, i + 2]
          const pts = vi.map((v) => {
            const vec = new THREE.Vector3(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]).applyMatrix4(world)
            return p(vec.x, vec.y, vec.z)
          })
          tris.push({ a: pts[0], b: pts[1], c: pts[2] })
        }
      }
    }
    for (const child of node.children ?? []) visit(child, world)
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) visit(root, new THREE.Matrix4())
  return tris
}

function glbSocketMatrices(bytes: Uint8Array): Map<string, THREE.Matrix4> {
  const { doc } = readGlb(bytes)
  const out = new Map<string, THREE.Matrix4>()
  const localMatrix = (node: any): THREE.Matrix4 => {
    const m = new THREE.Matrix4()
    if (node.matrix) return m.fromArray(node.matrix)
    const t = node.translation ?? [0, 0, 0]
    const r = node.rotation ?? [0, 0, 0, 1]
    const s = node.scale ?? [1, 1, 1]
    return m.compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2]),
    )
  }
  const visit = (nodeIndex: number, parent: THREE.Matrix4) => {
    const node = doc.nodes[nodeIndex]
    const world = parent.clone().multiply(localMatrix(node))
    if (typeof node.name === 'string') out.set(node.name, world)
    for (const child of node.children ?? []) visit(child, world)
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) visit(root, new THREE.Matrix4())
  return out
}

function meshFromTriangles(tris: MeshTriangle[]): THREE.Mesh {
  const positions = new Float32Array(tris.length * 9)
  const index = new Uint32Array(tris.length * 3)
  tris.forEach((t, i) => {
    for (const [j, v] of [t.a, t.b, t.c].entries()) {
      positions[(i * 3 + j) * 3] = v.x
      positions[(i * 3 + j) * 3 + 1] = v.y
      positions[(i * 3 + j) * 3 + 2] = v.z
      index[i * 3 + j] = i * 3 + j
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
  geometry.computeBoundingSphere()
  return new THREE.Mesh(geometry)
}

function mountMatrix(socket: THREE.Matrix4, mount: { offsetM?: readonly [number, number, number]; yawRad: number; tiltXRad?: number; tiltZRad?: number; scale: number }): THREE.Matrix4 {
  const m = socket.clone()
  if (mount.offsetM) m.multiply(new THREE.Matrix4().makeTranslation(mount.offsetM[0], mount.offsetM[1], mount.offsetM[2]))
  m.multiply(new THREE.Matrix4().makeRotationY(mount.yawRad))
  if (mount.tiltXRad) m.multiply(new THREE.Matrix4().makeRotationX(mount.tiltXRad))
  if (mount.tiltZRad) m.multiply(new THREE.Matrix4().makeRotationZ(mount.tiltZRad))
  m.multiply(new THREE.Matrix4().makeScale(mount.scale, mount.scale, mount.scale))
  return m
}

describe('createRockFallbackObstacles', () => {
  it('bounds every active runtime rock vertex at both current viewport placements', () => {
    const placements = [reefPlacementsForViewport(false), reefPlacementsForViewport(true)]
    for (const viewportPlacements of placements) {
      for (const placement of viewportPlacements) {
        const bytes = readFileSync(new URL(LIVE_ROCK_ISLAND_URLS[placement.islandKind]))
        const sourceTriangles = glbTriangles(bytes)
        const reef = new THREE.Group()
        const rock = meshFromTriangles(sourceTriangles)
        rock.name = `Live_Rock_Island_${placement.islandKind}`
        reef.add(rock)
        reef.scale.setScalar(placement.uniformScale)
        reef.position.set(placement.position.x, placement.position.y, placement.position.z)
        reef.rotation.y = placement.yaw

        const result = createRockFallbackObstacles(reef, `reef-${placement.islandKind}`)
        expect(result.status).toBe('ready')
        if (result.status !== 'ready') continue
        expect(result.obstacles).toHaveLength(1)
        const bounds = result.obstacles[0]!.bounds
        for (const triangle of sourceTriangles) {
          for (const local of [triangle.a, triangle.b, triangle.c]) {
            const world = new THREE.Vector3(local.x, local.y, local.z).applyMatrix4(reef.matrixWorld)
            expect(world.x).toBeGreaterThanOrEqual(bounds.min.x)
            expect(world.x).toBeLessThanOrEqual(bounds.max.x)
            expect(world.y).toBeGreaterThanOrEqual(bounds.min.y)
            expect(world.y).toBeLessThanOrEqual(bounds.max.y)
            expect(world.z).toBeGreaterThanOrEqual(bounds.min.z)
            expect(world.z).toBeLessThanOrEqual(bounds.max.z)
          }
        }
      }
    }
  }, 30_000)

  it('reads sculpted vertices instead of stale cached bounds through nested nonuniform transforms', () => {
    const reef = new THREE.Group()
    const parent = new THREE.Group()
    parent.position.set(1, -2, 3)
    parent.rotation.y = 0.4
    parent.scale.set(2, 0.5, 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      -1, -1, -1, 1, -1, -1, -1, 1, -1,
      -1, -1, 1, 1, -1, 1, -1, 1, 1,
    ], 3))
    geometry.computeBoundingBox()
    const mesh = new THREE.Mesh(geometry)
    mesh.userData.reefPrimitive = { role: 'rock' }
    mesh.position.set(-0.5, 2, 0.25)
    mesh.scale.set(0.5, 2, 1.5)
    parent.add(mesh)
    reef.add(parent)
    // Simulate the runtime vertex sculpt used before navigation is built.
    const position = geometry.getAttribute('position')
    position.setXYZ(0, -4, -3, -2)
    position.needsUpdate = true

    const result = createRockFallbackObstacles(reef, 'reef-test')
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    const bounds = result.obstacles[0]!.bounds
    const expected = new THREE.Vector3(-4, -3, -2).applyMatrix4(mesh.matrixWorld)
    expect(bounds.min.x).toBeLessThanOrEqual(expected.x)
    expect(bounds.min.y).toBeLessThanOrEqual(expected.y)
    expect(bounds.min.z).toBeLessThanOrEqual(expected.z)
    expect(bounds.max.x).toBeGreaterThanOrEqual(expected.x)
    expect(bounds.max.y).toBeGreaterThanOrEqual(expected.y)
    expect(bounds.max.z).toBeGreaterThanOrEqual(expected.z)
    expect(bounds.min.x).toBeLessThan(geometry.boundingBox!.min.x)
  })

  it('refreshes an unupdated ancestor transform before measuring world bounds', () => {
    const ancestor = new THREE.Group()
    const reef = new THREE.Group()
    const rock = boxRock()
    ancestor.add(reef)
    reef.add(rock)
    ancestor.position.set(5, -2, 3)
    ancestor.rotation.y = 0.3
    ancestor.scale.set(2, 1, 0.5)

    const result = createRockFallbackObstacles(reef, 'reef-ancestor')
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    const bounds = result.obstacles[0]!.bounds
    const expected = new THREE.Vector3(0.5, 0.5, 0.5).applyMatrix4(rock.matrixWorld)
    expect(bounds.max.x).toBeGreaterThanOrEqual(expected.x)
    expect(bounds.max.y).toBeGreaterThanOrEqual(expected.y)
    expect(bounds.max.z).toBeGreaterThanOrEqual(expected.z)
    expect(bounds.min.x).toBeGreaterThan(2)
    expect(bounds.min.y).toBeLessThan(-1)
    expect(bounds.min.z).toBeGreaterThan(2)
  })

  it('returns one stable uninflated volume per rock mesh and rejects invalid transforms', () => {
    const reef = new THREE.Group()
    const left = boxRock()
    const right = boxRock()
    right.position.x = 3
    reef.add(left, right)
    const first = createRockFallbackObstacles(reef, 'reef-pair')
    const second = createRockFallbackObstacles(reef, 'reef-pair')
    expect(first.status).toBe('ready')
    expect(second.status).toBe('ready')
    if (first.status !== 'ready' || second.status !== 'ready') return
    expect(first.obstacles.map(obstacle => obstacle.id)).toEqual(['reef-pair-rock-00', 'reef-pair-rock-01'])
    expect(second.obstacles.map(obstacle => obstacle.id)).toEqual(first.obstacles.map(obstacle => obstacle.id))
    expect(first.obstacles[0]!.bounds.min.x).toBe(-0.5)
    expect(first.obstacles[0]!.bounds.max.x).toBe(0.5)

    right.position.y = Number.NaN
    expect(createRockFallbackObstacles(reef, 'reef-pair')).toEqual({ status: 'unavailable', reason: 'rock-transform-unavailable' })
  })

  it('fails closed for missing, empty, unreadable, nonfinite, and degenerate rock geometry', () => {
    expect(createRockFallbackObstacles(new THREE.Group(), 'reef-none').status).toBe('unavailable')

    const empty = new THREE.Group()
    const emptyGeometryRock = new THREE.Mesh(new THREE.BufferGeometry())
    emptyGeometryRock.userData.reefPrimitive = { role: 'rock' }
    empty.add(emptyGeometryRock)
    expect(createRockFallbackObstacles(empty, 'reef-empty').status).toBe('unavailable')

    const unreadable = boxRock()
    const unreadablePosition = unreadable.geometry.getAttribute('position')
    unreadablePosition.getX = () => { throw new Error('unreadable position') }
    expect(createRockFallbackObstacles(unreadable, 'reef-unreadable')).toEqual({ status: 'unavailable', reason: 'rock-positions-unreadable' })

    const nonfinite = new THREE.Mesh(new THREE.BufferGeometry())
    nonfinite.geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, Number.NaN, 1,
    ], 3))
    nonfinite.userData.reefPrimitive = { role: 'rock' }
    expect(createRockFallbackObstacles(nonfinite, 'reef-nan')).toEqual({ status: 'unavailable', reason: 'rock-vertex-nonfinite' })

    const degenerate = new THREE.Mesh(new THREE.BufferGeometry())
    degenerate.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    degenerate.userData.reefPrimitive = { role: 'rock' }
    expect(createRockFallbackObstacles(degenerate, 'reef-flat')).toEqual({ status: 'unavailable', reason: 'rock-bounds-degenerate' })
  })

  it('fails closed for skinned and instanced rock meshes whose rendered vertices move independently', () => {
    const skinned = new THREE.SkinnedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())
    skinned.userData.reefPrimitive = { role: 'rock' }
    expect(createRockFallbackObstacles(skinned, 'reef-skinned')).toEqual({
      status: 'unavailable', reason: 'rock-dynamic-transform-unsupported',
    })

    const instanced = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 2)
    instanced.userData.reefPrimitive = { role: 'rock' }
    expect(createRockFallbackObstacles(instanced, 'reef-instanced')).toEqual({
      status: 'unavailable', reason: 'rock-dynamic-transform-unsupported',
    })
  })
})

describe('createMountedCoralFallbackObstacles', () => {
  it('uses current transformed bounding spheres including the premeasured sway margin without fish inflation', () => {
    const ancestor = new THREE.Group()
    ancestor.position.set(5, -2, 3)
    ancestor.rotation.y = 0.4
    ancestor.scale.set(2, 0.5, 3)
    const mountedRoot = new THREE.Group()
    mountedRoot.position.set(-0.5, 2, 0.25)
    ancestor.add(mountedRoot)

    const geometry = new THREE.BoxGeometry(1, 2, 0.5)
    geometry.computeBoundingSphere()
    const swayMargin = 0.12
    geometry.boundingSphere!.radius += swayMargin
    const mesh = new THREE.Mesh(geometry)
    mesh.position.set(1, 0, 0)
    mesh.scale.set(0.5, 2, 1.5)
    mountedRoot.add(mesh)
    const bindings = [{ socketName: 'socket_fixture', coralAssetId: 'fixture', root: mountedRoot, materialControllers: [] }]

    const result = createMountedCoralFallbackObstacles(bindings, 'reef-3')

    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    expect(result.obstacles).toHaveLength(1)
    expect(result.obstacles[0]!.id).toBe('reef-3-coral-0')
    const bounds = result.obstacles[0]!.bounds
    const center = geometry.boundingSphere!.center.clone().applyMatrix4(mesh.matrixWorld)
    const elements = mesh.matrixWorld.elements
    const worldScale = Math.max(
      Math.hypot(elements[0]!, elements[1]!, elements[2]!),
      Math.hypot(elements[4]!, elements[5]!, elements[6]!),
      Math.hypot(elements[8]!, elements[9]!, elements[10]!),
    )
    const expectedRadius = (geometry.boundingSphere!.radius) * worldScale
    expect(bounds.min.x).toBeCloseTo(center.x - expectedRadius)
    expect(bounds.max.x).toBeCloseTo(center.x + expectedRadius)
    expect(bounds.min.y).toBeCloseTo(center.y - expectedRadius)
    expect(bounds.max.y).toBeCloseTo(center.y + expectedRadius)
    expect(bounds.min.z).toBeCloseTo(center.z - expectedRadius)
    expect(bounds.max.z).toBeCloseTo(center.z + expectedRadius)
    expect(bounds.max.x - center.x).toBeGreaterThan(swayMargin * worldScale)
  })

  it('allows an empty mounted list and fails closed for invalid IDs, origins, missing bounds, and thrown updates', () => {
    expect(createMountedCoralFallbackObstacles([], 'reef-empty')).toEqual({ status: 'ready', obstacles: [] })
    expect(createMountedCoralFallbackObstacles([], '  ')).toEqual({ status: 'unavailable', reason: 'invalid-island-id' })

    const nanRoot = new THREE.Group()
    nanRoot.position.x = Number.NaN
    const nanGeometry = new THREE.BoxGeometry(1, 1, 1)
    nanGeometry.computeBoundingSphere()
    nanRoot.add(new THREE.Mesh(nanGeometry))
    expect(createMountedCoralFallbackObstacles([
      { socketName: 'nan', coralAssetId: 'fixture', root: nanRoot, materialControllers: [] },
    ], 'reef-nan').status).toBe('unavailable')

    const missingSphereGeometry = new THREE.BufferGeometry()
    missingSphereGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    const missingSphereRoot = new THREE.Group()
    missingSphereRoot.add(new THREE.Mesh(missingSphereGeometry))
    expect(createMountedCoralFallbackObstacles([
      { socketName: 'missing', coralAssetId: 'fixture', root: missingSphereRoot, materialControllers: [] },
    ], 'reef-missing').status).toBe('unavailable')

    const emptyGeometryRoot = new THREE.Group()
    emptyGeometryRoot.add(new THREE.Mesh(new THREE.BufferGeometry()))
    expect(createMountedCoralFallbackObstacles([
      { socketName: 'empty', coralAssetId: 'fixture', root: emptyGeometryRoot, materialControllers: [] },
    ], 'reef-empty-geometry').status).toBe('unavailable')

    const throwingRoot = new THREE.Group()
    throwingRoot.updateWorldMatrix = () => { throw new Error('fixture transform failure') }
    expect(createMountedCoralFallbackObstacles([
      { socketName: 'throws', coralAssetId: 'fixture', root: throwingRoot, materialControllers: [] },
    ], 'reef-throws').status).toBe('unavailable')
  })
})

describe('createReefMeshNavigation (real rock GLB)', () => {
  it('builds the wide-left island: rock ready, cave passage clear, known missed vertex blocked', async () => {
    const leftBytes = readFileSync(new URL('../assets/corals/live-rock-island-left.glb', import.meta.url))
    const rockTris = glbTriangles(leftBytes)
    expect(rockTris.length).toBe(24_572)

    const reef = new THREE.Group()
    const rock = meshFromTriangles(rockTris)
    rock.userData.reefPrimitive = { role: 'rock' }
    reef.add(rock)

    // Mount the flowing torch at socket_lps_mid_01, the way
    // assembleCoralsOnRockSockets does, so the ledge-left-apron anchor sits
    // inside its envelope (measured 0.075 m from the actual tentacles).
    const sockets = glbSocketMatrices(leftBytes)
    const mount = DEFAULT_LEFT_ISLAND_MOUNTS.find((m) => m.socketName === 'socket_lps_mid_01')!
    const coralRoot = new THREE.Group()
    const coralUrl = MODULAR_CORAL_ASSET_URLS[mount.coralAssetId]
    if (!coralUrl) throw new Error(`No runtime coral URL registered for ${mount.coralAssetId}.`)
    const coral = meshFromTriangles(glbTriangles(readFileSync(new URL(coralUrl))))
    coralRoot.add(coral)
    coralRoot.applyMatrix4(mountMatrix(sockets.get(mount.socketName)!, mount))
    reef.add(coralRoot)

    reef.scale.setScalar(4.5)
    reef.position.set(-2.35, -2.7, -1.35)
    reef.rotation.y = 0.08

    const result = await createReefMeshNavigation([
      { reef, islandId: 'reef-0', mountedCorals: [{ socketName: mount.socketName, coralAssetId: mount.coralAssetId, root: coralRoot, materialControllers: [] }] },
    ])
    expect(result.status).toBe('ready')
    if (result.status !== 'ready') return
    const diag = result.diagnostics.islands[0]
    expect(diag.rockTriangles).toBe(24_572)
    expect(diag.rockVertices).toBe(12_288)
    expect(diag.rockComponents).toBe(1)
    expect(diag.boundaryEdges).toBe(0)
    expect(diag.nonManifoldEdges).toBe(0)
    expect(diag.nonManifoldVertices).toBe(0)
    expect(diag.inconsistentEdges).toBe(0)
    expect(diag.duplicateFaces).toBe(0)
    expect(diag.degenerateFaces).toBe(0)
    expect(diag.sourceSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(diag.coralMeshBoxes).toBeGreaterThanOrEqual(1)

    const island = new THREE.Matrix4().compose(
      new THREE.Vector3(-2.35, -2.7, -1.35),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.08, 0)),
      new THREE.Vector3(4.5, 4.5, 4.5),
    )
    const toWorld = (x: number, y: number, z: number): P => {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(island)
      return p(v.x, v.y, v.z)
    }
    const query = result.meshNavigation.queryCapsule!
    const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
    // The measured safe passage through the rock (AQ-58 fixture), world space.
    const passage = query(toWorld(0, 0.08, -0.36), toWorld(0, 0.08, 0.36), 0.04, budget)
    expect(passage.status).toBe('clear')
    // The known vertex the declared AABB gap missed (AQ-58) is solid rock.
    // NOTE: the AQ-58 fixture pins the old left export (source SHA
    // 2f90be06...); the live GLB was re-exported (ac2ed179...) with the same
    // topology but every vertex displaced (median ~5 mm), so the fixture's
    // exact point is 0.01 m off the current surface. Use the nearest current
    // vertex instead; the stale fixture is flagged in the PR body.
    const staleMiss = p(-0.11637334525585175, 0.08302615582942963, 0.244855597615242)
    let nearest: P | undefined
    let nearestD = Infinity
    for (const t of rockTris) {
      for (const v of [t.a, t.b, t.c]) {
        const d = Math.hypot(v.x - staleMiss.x, v.y - staleMiss.y, v.z - staleMiss.z)
        if (d < nearestD) { nearestD = d; nearest = v }
      }
    }
    expect(nearest).toBeDefined()
    const missed = query(toWorld(nearest!.x, nearest!.y, nearest!.z), toWorld(nearest!.x, nearest!.y, nearest!.z), 0, budget)
    expect(missed.status).toBe('blocked')
    // The grazing anchor is clear of the rock but inside the coral envelope.
    const { anchors } = instantiateModularReefHabitat('left', 4.5, { x: -2.35, y: -2.7, z: -1.35 }, 'reef-0', 0.08)
    const ledge = anchors.find((a) => a.id === 'reef-0-ledge-left-apron')!
    const anchorAnswer = query(ledge.position, ledge.position, 0.04, budget)
    expect(anchorAnswer.status).toBe('blocked')
    expect(anchorAnswer.reason).toBe('coral-envelope')

    // Without the coral mounted, the same anchor is clear of the rock alone.
    const rockOnly = await createReefMeshNavigation([{ reef, islandId: 'reef-0', mountedCorals: [] }])
    // (reef still contains the coral mesh, but with no mountedCorals the
    // adapter has no coral boxes; the rock collider is unchanged.)
    expect(rockOnly.status).toBe('ready')
    if (rockOnly.status === 'ready') {
      const clear = rockOnly.meshNavigation.queryCapsule!(ledge.position, ledge.position, 0.04, { ...MESH_NAVIGATION_MOVEMENT_BUDGET })
      expect(clear.status).toBe('clear')
    }
  }, 120_000)

  it('builds the narrow single island', async () => {
    const leftBytes = readFileSync(new URL('../assets/corals/live-rock-island-left.glb', import.meta.url))
    const reef = new THREE.Group()
    const rock = meshFromTriangles(glbTriangles(leftBytes))
    rock.userData.reefPrimitive = { role: 'rock' }
    reef.add(rock)
    reef.scale.setScalar(3.4)
    reef.position.set(-0.15, -2.7, -1.35)
    reef.rotation.y = 0.06
    const result = await createReefMeshNavigation([{ reef, islandId: 'reef-0', mountedCorals: [] }])
    expect(result.status).toBe('ready')
    if (result.status === 'ready') expect(result.diagnostics.islands[0].rockTriangles).toBe(24_572)
  }, 120_000)

async function loadActualGlb(bytes: Uint8Array) {
  const originalSelf = (globalThis as { self?: unknown }).self
  if (typeof originalSelf === 'undefined') {
    ;(globalThis as { self: typeof globalThis }).self = globalThis
  }
  const originalImageLoad = THREE.ImageLoader.prototype.load
  const originalBitmapLoad = THREE.ImageBitmapLoader.prototype.load
  THREE.ImageLoader.prototype.load = function (_url, onLoad) {
    const image = { width: 1, height: 1 } as unknown as HTMLImageElement
    queueMicrotask(() => onLoad?.(image))
    return image
  }
  THREE.ImageBitmapLoader.prototype.load = function (_url, onLoad) {
    const bitmap = { width: 1, height: 1, close() {} } as unknown as ImageBitmap
    queueMicrotask(() => onLoad?.(bitmap))
    return new THREE.Texture(bitmap as unknown as HTMLImageElement)
  }
  try {
    const buffer = new ArrayBuffer(bytes.byteLength)
    new Uint8Array(buffer).set(bytes)
    return await new GLTFLoader().parseAsync(buffer, '')
  } finally {
    THREE.ImageLoader.prototype.load = originalImageLoad
    THREE.ImageBitmapLoader.prototype.load = originalBitmapLoad
    if (typeof originalSelf === 'undefined') {
      delete (globalThis as { self?: unknown }).self
    }
  }
}

  async function measureClipBodyRadius(url: URL, modelScale: number, halfAxis: number): Promise<number> {
    const { scene, animations } = await loadActualGlb(readFileSync(url))
    scene.scale.setScalar(modelScale)
    const player = createFishClipPlayer(scene, animations[0]!, .35)
    scene.updateMatrixWorld(true)
    const vertex = new THREE.Vector3()
    let radius = 0
    scene.traverse(node => {
      if (!(node instanceof THREE.SkinnedMesh)) return
      for (let index = 0; index < node.geometry.getAttribute('position').count; index++) {
        node.getVertexPosition(index, vertex).applyMatrix4(node.matrixWorld)
        const axialOverhang = Math.max(0, Math.abs(vertex.z) - halfAxis)
        radius = Math.max(radius, Math.hypot(vertex.x, vertex.y, axialOverhang))
      }
    })
    player.dispose()
    return radius
  }

  function certifiedClipRadius(url: URL, speciesId: string, expectedSha256: string, clipName: string, halfAxis: number, bindLength = MODEL_SWIM_AXIS_LENGTH[speciesId]): number {
    const certificate = analyzeFishClipEnvelope(readFileSync(url), {
      expectedSha256,
      clipName,
      adultLengthM: bindLength * fishModelScale(speciesId),
      // This fixture uses the runtime's world scale for both the body and reef.
      sourceReference: { lengthAxis: '+Z', lengthM: bindLength, authority: 'AQ-58 runtime scene scale fixture' },
      composition: 'single-clip',
      capsuleHalfAxisM: halfAxis,
    })
    if (certificate.status !== 'ready') throw new Error(certificate.reason)
    return certificate.activeEnvelope.capsule!.radiusM
  }

  function boundedFaceColonies(reef: THREE.Object3D, assembled: ReturnType<typeof assembleCoralsOnRockSockets>, islandId: string, expected: number) {
    const surfaceBatches = assembled.instancedMeshes.filter(batch => batch.userData.encrustingFace)
    expect(assembled.instancedMeshes.length).toBeGreaterThan(surfaceBatches.length)
    const colonies = createSurfaceCoralObstacles(surfaceBatches, islandId)
    expect(colonies).toHaveLength(expected)
    const fallback = createRockFallbackObstacles(reef, islandId, colonies)
    expect(fallback.status).toBe('ready')
    if (fallback.status !== 'ready') throw new Error(fallback.reason)
    const bounds = fallback.obstacles[0].bounds
    const envelope = new THREE.Box3(new THREE.Vector3().copy(bounds.min), new THREE.Vector3().copy(bounds.max))
    for (const colony of colonies) {
      expect(envelope.containsPoint(new THREE.Vector3().copy(colony.bounds.min))).toBe(true)
      expect(envelope.containsPoint(new THREE.Vector3().copy(colony.bounds.max))).toBe(true)
    }
    return colonies
  }

  it('checks fitted fish bodies against the cave and host in the raised laptop assembly', async () => {
    const placement = reefPlacementsForViewport(false).find(item => item.islandKind === 'left')!
    const { scene: reef } = await loadActualGlb(readFileSync(new URL(LIVE_ROCK_ISLAND_URLS.left)))
    const coralTemplates = new Map<string, THREE.Object3D>()
    for (const [id, url] of Object.entries(MODULAR_CORAL_ASSET_URLS)) {
      const coral = await loadActualGlb(readFileSync(new URL(url)))
      coralTemplates.set(id, coral.scene)
    }
    const assembled = assembleCoralsOnRockSockets(reef, coralTemplates, DEFAULT_LEFT_ISLAND_MOUNTS, {
      foundationHeightScale: placement.foundationHeightScale,
      encrustingFaceSites: WIDE_ISLAND_ENCRUSTING_SITES.left,
      retainSocketScatter: true,
    })
    expect(assembled.mountedCorals).toHaveLength(DEFAULT_LEFT_ISLAND_MOUNTS.length)
    reef.scale.setScalar(placement.uniformScale)
    reef.position.copy(placement.position)
    reef.rotation.y = placement.yaw
    reef.updateMatrixWorld(true)
    const rockMesh = reef.children.find(node => node instanceof THREE.Mesh)!
    const xenia = assembled.mountedCorals.find(coral => coral.socketName === 'socket_brain_apron_01')!
      .root.getObjectByName('Reef_Xenia_Pulsing_Plume')!
    const xeniaBase = xenia.getWorldPosition(new THREE.Vector3())
    const xeniaFrontRay = new THREE.Raycaster(
      xeniaBase.clone().add(new THREE.Vector3(0, 0, 1)),
      new THREE.Vector3(0, 0, -1),
      0,
      1,
    )
    const xeniaSupport = xeniaFrontRay.intersectObject(rockMesh, false)[0]
    expect(xeniaSupport).toBeDefined()
    expect(1 - xeniaSupport.distance).toBeGreaterThan(.05)
    expect(1 - xeniaSupport.distance).toBeLessThan(.23)
    const apex = assembled.mountedCorals.find(coral => coral.socketName === 'socket_sps_crest_01')!
    const shoulder = apex.root.getObjectByName('Reef_Acropora_Corymbose')!
    const shoulderBase = shoulder.getWorldPosition(new THREE.Vector3())
    const down = new THREE.Raycaster(shoulderBase.clone().add(new THREE.Vector3(0, 3, 0)), new THREE.Vector3(0, -1, 0))
    const support = down.intersectObject(rockMesh, false)[0]
    expect(support.point.y - shoulderBase.y).toBeGreaterThan(.1)
    expect(support.point.y - shoulderBase.y).toBeLessThan(.35)
    // Check the holdfast around the stem center on the sloping outer shoulder.
    for (const [x, z] of [[-.05, 0], [.05, 0], [0, -.05], [0, .05]]) {
      down.ray.origin.copy(shoulderBase).add(new THREE.Vector3(x, 3, z))
      const edgeSupport = down.intersectObject(rockMesh, false)[0]
      expect(edgeSupport?.point.y).toBeGreaterThan(shoulderBase.y + .05)
    }
    const shoulderBounds = new THREE.Box3().setFromObject(shoulder, true)
    const apexBounds = new THREE.Box3().setFromObject(apex.root.children[0], true)
    expect(shoulderBounds.min.x).toBeLessThan(apexBounds.min.x - .9)
    expect(shoulderBounds.max.y).toBeLessThan(apexBounds.max.y)
    const plate = apex.root.getObjectByName('Reef_Montipora_Tier_Shelf')!
    const plateBase = plate.getWorldPosition(new THREE.Vector3())
    for (const [x, z] of [[0, 0], [-.03, 0], [.03, 0], [0, -.03], [0, .03]]) {
      down.ray.origin.copy(plateBase).add(new THREE.Vector3(x, 3, z))
      const holdfastSupport = down.intersectObject(rockMesh, false)[0]
      expect(holdfastSupport?.point.y).toBeGreaterThan(plateBase.y + .03)
    }
    const plateBounds = new THREE.Box3().setFromObject(plate, true)
    expect(plateBounds.max.x - plateBounds.min.x).toBeGreaterThan(1.6)
    expect(plateBounds.max.y).toBeLessThan(shoulderBounds.max.y)

    const apron = assembled.mountedCorals.find(coral => coral.socketName === 'socket_brain_apron_02')!
    const fleshy = apron.root.getObjectByName('Reef_Brain_Fleshy_Lobophyllia')!
    const base = fleshy.getWorldPosition(new THREE.Vector3())
    const coralBounds = new THREE.Box3().setFromObject(fleshy, true)
    for (const direction of [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1)]) {
      const ray = new THREE.Raycaster(base.clone().addScaledVector(direction, -4), direction)
      const hit = ray.intersectObject(rockMesh, false)[0]
      const seatingDepth = base.clone().sub(hit.point).dot(direction)
      expect(seatingDepth).toBeGreaterThan(.06)
      expect(seatingDepth).toBeLessThan(.18)
    }
    const primaryApronBounds = new THREE.Box3().setFromObject(apron.root.children[0], true)
    expect(coralBounds.max.y).toBeLessThan(primaryApronBounds.max.y)
    expect(assembled.instancedMeshes.find(batch => batch.name.startsWith('instanced_encrusting-face-teal_'))?.count).toBe(1)
    const surfaceCoralObstacles = boundedFaceColonies(reef, assembled, 'reef-left', 6)
    const navigation = await createReefMeshNavigation([{
      reef, islandId: 'reef-left', mountedCorals: assembled.mountedCorals, surfaceCoralObstacles,
    }])
    expect(navigation.status).toBe('ready')
    if (navigation.status !== 'ready') return
    expect(navigation.diagnostics.islands[0]).toMatchObject({
      rockTriangles: 24_572,
      rockVertices: 12_288,
      rockComponents: 1,
      boundaryEdges: 0,
      nonManifoldEdges: 0,
      nonManifoldVertices: 0,
      inconsistentEdges: 0,
      duplicateFaces: 0,
      degenerateFaces: 0,
    })

    // The full coral assembly leaves a lower, slightly left-of-center route
    // through the cave. Coordinates start in the unraised export's frame.
    const y = 0.02 * placement.foundationHeightScale
    const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
    const query = navigation.meshNavigation.queryCapsule!
    const fleshyCenter = coralBounds.getCenter(new THREE.Vector3())
    expect(query(fleshyCenter, fleshyCenter, 0, budget)).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
    const shoulderCrown = shoulder.localToWorld(new THREE.Vector3(0, .15, 0))
    expect(query(shoulderCrown, shoulderCrown, 0, budget)).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
    const face = surfaceCoralObstacles[0].bounds
    const faceCenter = new THREE.Vector3().copy(face.min).lerp(face.max, .5)
    expect(query(faceCenter, faceCenter, 0, budget)).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
    function probeAtX(x: number) {
      const start = reef.localToWorld(new THREE.Vector3(x, y, -0.36))
      const end = reef.localToWorld(new THREE.Vector3(x, y, 0.36))
      return query(start, end, MESH_NAVIGATION_COLLISION_RADIUS_M, budget)
    }
    expect(probeAtX(-0.025)).toMatchObject({ status: 'clear' })
    expect(probeAtX(-0.05)).toMatchObject({ status: 'blocked', reason: 'surface-contact' })

    // Use the continuous skeletal clip envelope for the scaled blue tang.
    const halfAxis = .5
    const radius = certifiedClipRadius(new URL('../assets/splat-fish/blue-tang.glb', import.meta.url),
      'blue-tang', 'de1aaf4fcbc72b82749190e4047d26a226cd2d987bee8ef06f50849aac36fc9e', 'blue_tang_labriform_swim', halfAxis)
    expect(radius).toBeGreaterThan(MESH_NAVIGATION_COLLISION_RADIUS_M)
    const halfAxisLocal = halfAxis / placement.uniformScale
    const pose = (x: number, height: number, z: number) => ({
      tail: reef.localToWorld(new THREE.Vector3(x, height, z - halfAxisLocal)),
      nose: reef.localToWorld(new THREE.Vector3(x, height, z + halfAxisLocal)),
    })
    const caveSweep = querySweptBodyCapsule(query, pose(-.025, y, -.36), pose(-.025, y, .36), radius, budget)
    // Tighter custom colonies clear the cave corridor so the large fitted blue tang contacts the rock cave wall directly.
    expect(caveSweep).toMatchObject({ status: 'blocked', reason: 'surface-contact' })
    const frontPose = (x: number) => ({ tail: p(x - halfAxis, 1.65, 1.9), nose: p(x + halfAxis, 1.65, 1.9) })
    const frontSweep = querySweptBodyCapsule(query, frontPose(-.6), frontPose(.5), radius, budget)
    expect(frontSweep.status).toBe('clear')
    const frontTurn = querySweptRigidBodyCapsule(
      query,
      { center: p(-.6, 1.65, 1.9), forward: p(1, 0, 0) },
      { center: p(.5, 1.65, 1.9), forward: p(0, 0, 1) },
      halfAxis, radius, budget,
    )
    expect(frontTurn.status).toBe('clear')

    const measuredBodies = JSON.parse(readFileSync(new URL(
      '../../../docs/asset-evidence/aq58/runtime-fish-envelopes.json', import.meta.url), 'utf8')).measurements
    const blueBody = measuredBodies.find((body: { id: string }) => body.id === 'blue-tang')
    expect(blueBody).toMatchObject({
      status: 'bounded', capsuleHalfAxisM: halfAxis, clipRadiusM: radius,
      sourceSha256: 'de1aaf4fcbc72b82749190e4047d26a226cd2d987bee8ef06f50849aac36fc9e',
    })
    const fullFrontTurn = querySweptRigidBodyCapsule(
      query,
      { center: p(-.6, 1.65, 1.9), forward: p(1, 0, 0) },
      { center: p(.5, 1.65, 1.9), forward: p(0, 0, 1) },
      halfAxis, blueBody.combinedRadiusM, budget,
    )
    expect(fullFrontTurn).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })

    const clownHalfAxis = .16
    const clownUrl = new URL('../assets/fish/download_testing_copies/clownfish-copy.glb', import.meta.url)
    const clownRadius = await measureClipBodyRadius(clownUrl, fishModelScale('ocellaris-clownfish'), clownHalfAxis)
    const clownClipRadius = certifiedClipRadius(clownUrl, 'ocellaris-clownfish',
      'be6e9cbd2b5b6a76d5204f3a140ae7538a0115e6a067dcbabd0dfd1a273db7ac', 'clownfish_subcarangiform_swim', clownHalfAxis)
    expect(clownRadius).toBeGreaterThan(MESH_NAVIGATION_COLLISION_RADIUS_M)
    const [host] = mountedAnemoneHosts(assembled.mountedCorals, 'reef-left')
    expect(host).toBeDefined()
    const residentQuery = navigation.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish']
    function approachPose(yaw: number, frontOffset: number) {
      const { x, y, z } = host.position
      const dx = Math.sin(yaw) * clownHalfAxis, dz = Math.cos(yaw) * clownHalfAxis
      return { tail: p(x - dx, y, z + frontOffset - dz), nose: p(x + dx, y, z + frontOffset + dz) }
    }
    expect(querySweptBodyCapsule(residentQuery, approachPose(0, .4), approachPose(0, 0), clownRadius, budget).status).toBe('clear')
    expect(querySweptBodyCapsule(residentQuery, approachPose(Math.PI / 2, .4), approachPose(Math.PI / 2, 0), clownRadius, budget).status).toBe('clear')
    expect(querySweptBodyCapsule(residentQuery, approachPose(0, .4), approachPose(0, 0), clownClipRadius, budget).status).toBe('clear')
    const clownBody = measuredBodies.find((body: { id: string }) => body.id === 'ocellaris-clownfish')
    expect(clownBody).toMatchObject({
      status: 'bounded', capsuleHalfAxisM: clownHalfAxis, clipRadiusM: clownClipRadius,
      sourceSha256: 'be6e9cbd2b5b6a76d5204f3a140ae7538a0115e6a067dcbabd0dfd1a273db7ac',
    })
    const fullHostApproach = querySweptBodyCapsule(
      residentQuery, approachPose(0, .4), approachPose(0, 0), clownBody.combinedRadiusM, budget,
    )
    expect(fullHostApproach).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
  }, 120_000)

  it('clears the exposed moray head at its fixed right-cave mouth across the full assembled right island and sand', async () => {
    const placement = reefPlacementsForViewport(false).find(item => item.islandKind === 'right')!
    const rockGltf = await loadActualGlb(readFileSync(new URL(LIVE_ROCK_ISLAND_URLS.right)))
    const coralTemplates = new Map<string, THREE.Object3D>()
    for (const [id, url] of Object.entries(MODULAR_CORAL_ASSET_URLS)) {
      coralTemplates.set(id, (await loadActualGlb(readFileSync(new URL(url)))).scene)
    }

    const reef = rockGltf.scene.clone(true)
    const assembled = assembleCoralsOnRockSockets(reef, coralTemplates, DEFAULT_RIGHT_ISLAND_MOUNTS, {
      foundationHeightScale: placement.foundationHeightScale,
      encrustingFaceSites: WIDE_ISLAND_ENCRUSTING_SITES.right,
      retainSocketScatter: true,
      paused: false,
      reducedMotion: false,
      actinicLevel: 0.5,
    })
    reef.scale.setScalar(placement.uniformScale)
    reef.position.set(placement.position.x, placement.position.y, placement.position.z)
    reef.rotation.y = placement.yaw

    expect(assembled.instancedMeshes.find(batch => batch.name.startsWith('instanced_encrusting-face-teal_'))?.count).toBe(2)
    const surfaceCoralObstacles = boundedFaceColonies(reef, assembled, 'reef-right', 8)
    const talus = await loadActualGlb(readFileSync(new URL(RUBBLE_TALUS_URL)))
    const backing = createMorayCaveBacking(talus.scene)
    backing.updateMatrixWorld(true)
    const navigation = await createReefMeshNavigation([
      { reef, islandId: 'reef-right', mountedCorals: assembled.mountedCorals, surfaceCoralObstacles },
      { reef: backing, islandId: 'moray-cave-backing', mountedCorals: [] },
    ])
    expect(navigation.status, JSON.stringify(navigation.diagnostics)).toBe('ready')
    if (navigation.status !== 'ready') return

    const sand = createAragoniteSandBed({ textureSize: 32 })
    reef.updateMatrixWorld(true)
    sand.sandMesh.updateMatrixWorld(true)
    const cameraPosition = new THREE.Vector3(
      DEFAULT_CAMERA_ZOOM_STATE.targetX,
      DEFAULT_CAMERA_ZOOM_STATE.targetY,
      DEFAULT_CAMERA_ZOOM_STATE.targetZ + DEFAULT_CAMERA_ZOOM_STATE.distance,
    )
    const residence = resolveSnowflakeMorayResidence([placement])!
    const fit = navigation.meshNavigation.queryCapsule!(
      residence.headAxisStart,
      residence.headAxisEnd,
      SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M,
      { ...MESH_NAVIGATION_MOVEMENT_BUDGET },
    )
    expect(fit.status).toBe('clear')
    const startSandY = -2.8 + evaluateAragoniteSandElevation(residence.headAxisStart.x, residence.headAxisStart.z)
    const endSandY = -2.8 + evaluateAragoniteSandElevation(residence.headAxisEnd.x, residence.headAxisEnd.z)
    const sandMargin = Math.min(
      residence.headAxisStart.y - SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M - startSandY,
      residence.headAxisEnd.y - SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M - endSandY,
    )
    expect(sandMargin).toBeGreaterThan(0.13)
    const head = new THREE.Vector3(residence.headPosition.x, residence.headPosition.y, residence.headPosition.z)
    const cameraToHead = head.clone().sub(cameraPosition)
    const headRay = new THREE.Raycaster(cameraPosition, cameraToHead.clone().normalize(), 0, cameraToHead.length() - 0.05)
    try {
      expect(headRay.intersectObject(reef, true)).toHaveLength(0)
      expect(headRay.intersectObject(sand.sandMesh, false)).toHaveLength(0)
      expect(headRay.intersectObject(backing, true)).toHaveLength(0)
      const backingSight = new THREE.Raycaster(new THREE.Vector3(3.16, -2.44, 3), new THREE.Vector3(0, 0, -1))
      const firstBacking = backingSight.intersectObject(backing, true)[0]
      expect(firstBacking.point.z).toBeLessThan(residence.forebodyAxisStart.z)
      expect(firstBacking.point.z).toBeGreaterThan(-1.6)
      const openingHit = backingSight.intersectObject(reef, true)[0]
      expect(openingHit === undefined || openingHit.distance > firstBacking.distance).toBe(true)
    } finally {
      sand.dispose()
    }
  }, 120_000)

  it('checks planted mats, the arch opening, and rock perches in the raised reef', async () => {
    const { scene } = await loadActualGlb(readFileSync(new URL(CENTER_ARCH_URL)))
    const arch = createCenterArch(scene)
    const templates = new Map<string, THREE.Object3D>()
    for (const [id, url] of Object.entries(MODULAR_CORAL_ASSET_URLS)) {
      templates.set(id, (await loadActualGlb(readFileSync(new URL(url)))).scene)
    }
    const islandId = 'reef-center-arch'
    const assembly = assembleCoralsOnRockSockets(arch, templates, CENTER_ARCH_MOUNTS, {
      preserveAuthoredRock: true,
      encrustingFaceSites: CENTER_ARCH_FACE_SITES,
    })
    const surfaceCoralObstacles = createSurfaceCoralObstacles(assembly.instancedMeshes, islandId)
    expect(surfaceCoralObstacles).toHaveLength(1)
    const fallback = createRockFallbackObstacles(arch, islandId, surfaceCoralObstacles)
    expect(fallback.status).toBe('ready')
    if (fallback.status !== 'ready') throw new Error(fallback.reason)
    const { min, max } = surfaceCoralObstacles[0].bounds
    const rockBounds = fallback.obstacles[0].bounds
    const envelope = new THREE.Box3(new THREE.Vector3().copy(rockBounds.min), new THREE.Vector3().copy(rockBounds.max))
    expect(envelope.containsPoint(new THREE.Vector3().copy(min))).toBe(true)
    expect(envelope.containsPoint(new THREE.Vector3().copy(max))).toBe(true)
    const archIsland = { reef: arch, islandId, mountedCorals: assembly.mountedCorals, surfaceCoralObstacles }
    const archCollision = await createReefMeshNavigation([archIsland])
    expect(archCollision.status).toBe('ready')
    if (archCollision.status !== 'ready') throw new Error(archCollision.reason)
    const start = arch.localToWorld(new THREE.Vector3(0, 0.1, -0.18))
    const end = arch.localToWorld(new THREE.Vector3(0, 0.1, 0.18))
    expect(archCollision.meshNavigation.queryCapsule!(start, end,
      MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')

    const foundations = await Promise.all(reefPlacementsForViewport(false).map(async placement => {
      const kind = placement.islandKind
      const id = `reef-${kind}`
      const sourceBytes = readFileSync(new URL(LIVE_ROCK_ISLAND_URLS[kind]))
      if (kind === 'left') {
        expect(createHash('sha256').update(sourceBytes).digest('hex'))
          .toBe('8d04c4fce1e6e1bf3c2e021968c205b4c9e4af9041a23d9304a7e291fcf6414f')
      }
      const { scene: reef } = await loadActualGlb(sourceBytes)
      const mounted = assembleCoralsOnRockSockets(reef, templates,
        kind === 'left' ? DEFAULT_LEFT_ISLAND_MOUNTS : DEFAULT_RIGHT_ISLAND_MOUNTS, {
          foundationHeightScale: placement.foundationHeightScale,
          encrustingFaceSites: WIDE_ISLAND_ENCRUSTING_SITES[kind],
          retainSocketScatter: true,
        })
      reef.scale.setScalar(placement.uniformScale)
      reef.position.copy(placement.position)
      reef.rotation.y = placement.yaw
      const patches = boundedFaceColonies(reef, mounted, id, kind === 'right' ? 8 : 6)
      const rock = createRockFallbackObstacles(reef, id, patches)
      if (rock.status !== 'ready') throw new Error(rock.reason)
      const { anchors, obstacles } = instantiateModularReefHabitat(kind, placement.uniformScale, placement.position,
        id, placement.yaw)
      return {
        reef, islandId: id, mountedCorals: mounted.mountedCorals, surfaceCoralObstacles: patches,
        perchHints: anchors.filter(anchor => anchor.anchor === 'rockPerch'),
        fallbackObstacles: [...rock.obstacles, ...obstacles.filter(obstacle => obstacle.id.startsWith(`${id}-coral-base-`))],
      }
    }))
    const talus = await loadActualGlb(readFileSync(new URL(RUBBLE_TALUS_URL)))
    const backing = createMorayCaveBacking(talus.scene)
    const collision = await createReefMeshNavigation([
      ...foundations, archIsland, { reef: backing, islandId: 'moray-cave-backing', mountedCorals: [] },
    ])
    expect(collision.status).toBe('ready')
    if (collision.status !== 'ready') return

    const query = collision.meshNavigation.queryCapsule!
    // In the full reef, the clear lane runs right of the arch centerline.
    const laneStart = arch.localToWorld(new THREE.Vector3(.14, .125, -.22))
    const laneEnd = arch.localToWorld(new THREE.Vector3(.14, .125, .22))
    expect(query(laneStart, laneEnd, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
    // The historic missed vertex belongs to a previous export. Pin its
    // nearest current-geometry counterpart in the raised, assembled island.
    const left = foundations.find(site => site.islandId === 'reef-left')!.reef
    const leftRise = reefPlacementsForViewport(false).find(site => site.islandKind === 'left')!.foundationHeightScale
    const formerGapVertex = left.localToWorld(new THREE.Vector3(
      -.13455720245838165, .0426948219537735 * leftRise, .2448299378156662,
    ))
    expect(query(formerGapVertex, formerGapVertex, 0, MESH_NAVIGATION_MOVEMENT_BUDGET))
      .toMatchObject({ status: 'blocked', reason: 'surface-contact' })

    // A straight swim translates the known +Z axis without turning.
    const report = JSON.parse(readFileSync(new URL(
      '../../../docs/asset-evidence/aq58/runtime-fish-envelopes.json', import.meta.url), 'utf8'))
    const blenny = report.measurements.find((body: { id: string }) => body.id === 'tailspot-blenny')
    expect(blenny).toMatchObject({ status: 'bounded' })
    const blennyUrl = new URL('../assets/splat-fish/tailspot-blenny.glb', import.meta.url)
    expect(createHash('sha256').update(readFileSync(blennyUrl)).digest('hex')).toBe(blenny.sourceSha256)
    expect(blenny.clipRadiusM).toBe(certifiedClipRadius(blennyUrl, blenny.id, blenny.sourceSha256, blenny.clip, blenny.capsuleHalfAxisM, blenny.bindLength))
    const blennyStart = arch.localToWorld(new THREE.Vector3(.14, .17, -.22))
    const blennyEnd = arch.localToWorld(new THREE.Vector3(.14, .17, .22))
    blennyStart.z -= blenny.capsuleHalfAxisM
    blennyEnd.z += blenny.capsuleHalfAxisM
    const straightRadius = blenny.clipRadiusM + blenny.flexMarginM
    expect(query(blennyStart, blennyEnd, straightRadius, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
    expect(query(blennyStart, blennyEnd, blenny.combinedRadiusM, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('blocked')
    const halfWidth = overviewHalfWidthAtDepth(1440 / 900, -1.35)
    const maxAbsXAtDepth = (z: number) => Math.min(halfWidth, overviewHalfWidthAtDepth(1440 / 900, z))
    const water = { min: p(-halfWidth, -2.25, -4.6), max: p(halfWidth, 2.8, 2.8) }
    const hints = centerArchPerchHints(arch)
    const perches = measureRockPerches(arch, hints, water, maxAbsXAtDepth, query)
    const mainPerch = perches.find(perch => perch.id === 'reef-center-arch-center-shoulder-rockPerch')
    expect(mainPerch).toBeDefined()
    const camera = new THREE.Vector3(0, .15, 9)
    for (const { position, compatibleSpecies } of perches) {
      expect(compatibleSpecies).toEqual(['tailspot-blenny'])
      const center = new THREE.Vector3().copy(position)
      const down = new THREE.Raycaster(center.clone(), new THREE.Vector3(0, -1, 0), 0, .10)
      expect(down.intersectObject(arch, true)[0]?.distance).toBeCloseTo(.09)
      const sight = new THREE.Raycaster(camera, center.clone().sub(camera).normalize(), 0, camera.distanceTo(center) - .025)
      expect(sight.intersectObjects([arch, ...foundations.map(island => island.reef)], true)).toHaveLength(0)
      expect(query(position, position, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
    }
    expect(measureRockPerches(arch, hints, water, () => 0, query)).toEqual([])
    const backingBounds = createRockFallbackObstacles(backing, 'moray-cave-backing')
    const archCoralBounds = createMountedCoralFallbackObstacles(assembly.mountedCorals, islandId)
    if (backingBounds.status !== 'ready') throw new Error(backingBounds.reason)
    if (archCoralBounds.status !== 'ready') throw new Error(archCoralBounds.reason)
    const obstacles: SolidObstacleVolume[] = [
      ...foundations.flatMap(island => island.fallbackObstacles),
      ...fallback.obstacles, ...archCoralBounds.obstacles, ...backingBounds.obstacles,
    ]
    const anchors = [
      ...foundations.flatMap(({ reef, perchHints }) => measureRockPerches(reef, perchHints, water, maxAbsXAtDepth, query)),
      ...perches,
    ]
    const configuredPeers = [
      { id: 'archive', fishId: 'snowflake-moray-eel' },
      { id: 'google', fishId: 'blue-green-chromis' },
      { id: 'github', fishId: 'yellow-watchman-goby' },
      { id: 'wikipedia', fishId: 'lyretail-anthias' },
    ]
    function spawnServiceFish(service: { id: string; fishId: string }) {
      const clearance = fishClearanceRadius(service.fishId)
      const slot = fishSpawnSlotsForServices([...configuredPeers, service]).get(service.id)
      const preference = fishSpawnPreference(service.id, service.fishId, water, clearance, slot, maxAbsXAtDepth)!
      const range = evaluateTieredVerticalDepthRange(service.fishId, water, clearance)?.worldYRange
      const spawn = findSafeFishSpawn(preference.position, water, obstacles, clearance, [], undefined, undefined, range, maxAbsXAtDepth)!
      const initialYaw = findSafeFishHeading(spawn, preference.yaw, water, obstacles, clearance, maxAbsXAtDepth)
      expect(initialYaw).toBeDefined()
      expect(spawn.z).toBeGreaterThan(1)
      return createSwimmingFish(service.id, service.fishId, spawn, clearance, undefined,
        { collisionRadiusM: MESH_NAVIGATION_COLLISION_RADIUS_M, initialYaw })
    }
    const fish = spawnServiceFish({ id: 'blenny-review', fishId: 'tailspot-blenny' })
    const habitat = { bounds: water, maxAbsXAtDepth, obstacles, anchors, meshNavigation: collision.meshNavigation }
    const settledPose = () => anchors.some(({ position }) => Math.hypot(
      fish.position.x - position.x, fish.position.y - position.y - .02, fish.position.z - position.z) < .02)
      && fish.pitch > .08 && fish.behavior.navigationOutcome === 'arrived' && fish.waypoint >= fish.route.length
    const simFrames = 40 * 30
    const stableFrames = 6 * 30
    let settledYaw: number | undefined
    for (let n = 0; n < simFrames; n++) {
      const previous = { ...fish.position }
      stepSwimmingFish(fish, habitat, 1 / 30)
      expect(query(previous, fish.position, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
      if (n >= simFrames - stableFrames) {
        expect(settledPose(), `perch pose at frame ${n}`).toBe(true)
        settledYaw ??= fish.yaw
        expect(fish.yaw).toBeCloseTo(settledYaw)
      }
    }
    const hosts = foundations.flatMap(({ mountedCorals, islandId }) => mountedAnemoneHosts(mountedCorals, islandId))
    expect(hosts).toHaveLength(2)
    const clownfish = spawnServiceFish({ id: 'host-clown', fishId: 'ocellaris-clownfish' })
    const residentQuery = collision.meshNavigation.queryCapsuleForSpecies!['ocellaris-clownfish']
    const homeHabitat = { ...habitat, anchors: [...anchors, ...hosts] }
    expect(hosts.every(host => distance(clownfish.position, host.position) > 2)).toBe(true)
    let firstHost: P | undefined
    const statesOnApproach = new Set<string>()
    const settledHeights: number[] = []
    for (let frame = 0; frame < 40 / SIMULATION_STEP_SECONDS; frame++) {
      const previous = { ...clownfish.position }
      stepSwimmingFish(clownfish, homeHabitat, SIMULATION_STEP_SECONDS)
      expect(residentQuery(previous, clownfish.position, MESH_NAVIGATION_COLLISION_RADIUS_M, MESH_NAVIGATION_MOVEMENT_BUDGET).status).toBe('clear')
      if (clownfish.navigationAnchor === 'hostAnemone' && clownfish.waypoint < clownfish.route.length) {
        const destination = clownfish.route.at(-1)!
        firstHost ??= { ...destination }
        statesOnApproach.add(clownfish.behavior.state)
        expect(distance(destination, firstHost), `host switched at frame ${frame}`).toBeLessThan(1e-6)
      }
      if (frame >= 34 / SIMULATION_STEP_SECONDS) {
        expect(firstHost).toBeDefined()
        expect(distance(clownfish.position, firstHost!)).toBeLessThan(.35)
        expect(clownfish.waypoint).toBeGreaterThanOrEqual(clownfish.route.length)
        settledHeights.push(clownfish.position.y)
      }
    }
    expect(statesOnApproach).toEqual(new Set(['swim', 'idle']))
    expect(Math.max(...settledHeights) - Math.min(...settledHeights)).toBeGreaterThan(.015)
    const budget = { ...MESH_NAVIGATION_MOVEMENT_BUDGET }
    const center = new THREE.Vector3().copy(min).lerp(max, 0.5)
    expect(query(center, center, 0, budget)).toMatchObject({ status: 'blocked', reason: 'coral-envelope' })
  }, 20_000)

  it('places the authored talus along the foundation feet below swimming water', async () => {
    const { scene } = await loadActualGlb(readFileSync(new URL(RUBBLE_TALUS_URL)))
    const rubble = createRubbleTalusGroundingAprons(scene, false)
    const foundations = await Promise.all(reefPlacementsForViewport(false).map(async placement => {
      const { scene: reef } = await loadActualGlb(readFileSync(new URL(LIVE_ROCK_ISLAND_URLS[placement.islandKind])))
      assembleCoralsOnRockSockets(reef, new Map(), [], { foundationHeightScale: placement.foundationHeightScale })
      reef.position.copy(placement.position)
      reef.scale.setScalar(placement.uniformScale)
      reef.rotation.y = placement.yaw
      reef.updateMatrixWorld(true)
      return reef
    }))
    const leftCaveStart = foundations[0]!.localToWorld(new THREE.Vector3(-.025, .04, -.36))
    const leftCaveEnd = foundations[0]!.localToWorld(new THREE.Vector3(-.025, .04, .36))
    const moray = resolveSnowflakeMorayResidence(reefPlacementsForViewport(false))!
    const overviewEye = p(DEFAULT_CAMERA_ZOOM_STATE.targetX, DEFAULT_CAMERA_ZOOM_STATE.targetY,
      DEFAULT_CAMERA_ZOOM_STATE.targetZ + DEFAULT_CAMERA_ZOOM_STATE.distance)
    for (const [index, child] of rubble.children.entries()) {
      const bounds = new THREE.Box3().setFromObject(child, true)
      const sandY = evaluateAragoniteSandWorldY(child.position.x, child.position.z)
      if (index < 4) {
        const ray = new THREE.Raycaster(new THREE.Vector3(child.position.x, -2.65, 2), new THREE.Vector3(0, 0, -1))
        const hit = ray.intersectObject(foundations[Math.floor(index / 2)]!, true)[0]
        expect(hit?.point.z).toBeGreaterThan(bounds.min.z)
        expect(hit?.point.z).toBeLessThan(bounds.max.z)
      }
      expect(bounds.max.y).toBeLessThan(AQUARIUM_WATER_BOUNDS.min.y)
      expect(segmentIntersectsInflatedBox(leftCaveStart, leftCaveEnd, bounds, MESH_NAVIGATION_COLLISION_RADIUS_M)).toBe(false)
      expect(segmentIntersectsInflatedBox(moray.headAxisStart, moray.headAxisEnd, bounds, SNOWFLAKE_MORAY_HEAD_COLLISION_RADIUS_M)).toBe(false)
      expect(segmentIntersectsInflatedBox(overviewEye, moray.headPosition, bounds, .025)).toBe(false)
      expect(bounds.min.y).toBeLessThan(sandY)
      expect(bounds.max.y).toBeGreaterThan(sandY)
    }
  })
})
