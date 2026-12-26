// @vitest-environment happy-dom
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadReefVisibility } from './reef-visibility'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceConfig } from '../../lib/services'
import { getFishById } from '../../lib/fish'
import { reefPlacementsForViewport } from './reef-layout'
import { resolveSnowflakeMorayResidence } from './moray-residence'
import type { SwimmingFish } from './motion'
import { computeFishClipPlaybackRate, type FishClipPlayer } from './fish-animation'
import { fishRenderLength } from './fish-scale'
import { refreshFishLink } from './fish-inhabitants'
import { createAquarium, type AquariumController, type SceneStatus } from './aquarium'
import { NETWORK_PUMP_AUTO, NETWORK_PUMP_HIDDEN, networkPumpDisplay, type NetworkPumpReading } from '../../lib/network-pump'
import { WALL_HEATER_OBSTACLE_ID, wallHeaterDisplay } from './wall-heater'
import type { ReefWebGPU } from './webgpu'
import { DEFAULT_CAMERA_DISTANCE_M, FOCAL_TARGET_BOUNDS, MIN_CAMERA_POSITION_Z_M, OVERVIEW_CAMERA_FOV_DEGREES, zoomStateForFocalArea } from './camera-zoom'
import { ENVIRONMENT_MAP_INTENSITY } from './environment-map'
import { CENTER_ARCH_MOUNTS } from './reef-arch'
import { NSA_ROCK_URLS } from './reef-nsa'
import { stepSwimmingSchool } from './motion'
import { projectFishBodyBounds } from './fish-link-projection'
import * as labelLayout from './fish-label-layout'
import * as glassEnclosure from './glass-enclosure'
import { diskReservoirDisplay } from '../../lib/disk-reservoir'
import type { FishExtensionConfig, FishExtensionSnapshot } from '../../simulation/fish-extensions'

const state = vi.hoisted(() => ({
  renderer: undefined as undefined | { antialias: boolean; scene?: import('three').Scene; loop: ((time: number) => void) | null; pixelRatio: number; info: { autoReset: boolean; render: { calls: number; triangles: number; points: number; lines: number }; memory: { geometries: number; textures: number }; reset(): void } },
  created: [] as SwimmingFish[], players: [] as FishClipPlayer[], sources: [] as import('three').Group[],
  textures: [] as { texture: import('three').Texture; load?: () => void; error?: (error: unknown) => void }[],
  deferFishLoads: false, failFishLoads: false, pendingFishLoadReleases: [] as Array<() => void>, resizeCallback: undefined as undefined | (() => void),
  deferMeshNavigation: false, pendingMeshNavigationReleases: [] as Array<() => void>, meshNavigationResult: undefined as unknown,
  deferLegacyReef: false, releaseLegacyReef: undefined as (() => void) | undefined, reefLoads: [] as string[],
  coralLoads: [] as string[], deferCoralId: '', releaseCoral: undefined as (() => void) | undefined, failCoralId: '',
  reefFallbackIslandIds: [] as string[], reefNavigationIslandIds: [] as string[][],
  reefNavigationCoralSockets: [] as string[][],
  reefAssemblyCalls: [] as Array<{ reefName: string; mounts: readonly unknown[]; options: unknown }>,
  coralFallbackCalls: [] as Array<{ islandId: string; sockets: string[]; status: string; obstacleIds: string[] }>,
  rockFallbackUnavailable: false,
  rockFallbackObstacles: undefined as undefined | import('../../simulation/habitat-navigation').SolidObstacleVolume[],
  mountedCoralBindings: [] as Array<{ socketName: string; coralAssetId: string; root: import('three').Group; materialControllers: never[] }>,
  archMountedCoralBindings: undefined as undefined | import('./reef-assembly').AssembledCoralBinding[],
  fakeEnvironmentMap: undefined as undefined | { texture: import('three').Texture; dispose: () => void },
  standardFishMaterials: false,
  blockedSpawn: false, throwCreateForId: '', beforeCreateFailure: undefined as (() => void) | undefined,
  forceLabelExposure: false,
  highPolyReefFreshRock: false,
}))
vi.mock('./reef-visibility', async importOriginal => ({
  ...await importOriginal<typeof import('./reef-visibility')>(),
  loadReefVisibility: vi.fn(async () => undefined),
}))
vi.mock('three', async importOriginal => {
  const real = await importOriginal<typeof import('three')>()
  class Renderer {
    shadowMap = { enabled: false, type: 0 }; scene?: THREE.Scene; loop: ((time: number) => void) | null = null; pixelRatio = 1
    info = { autoReset: true, render: { calls: 0, triangles: 0, points: 0, lines: 0 }, memory: { geometries: 0, textures: 0 }, reset() { this.render = { calls: 0, triangles: 0, points: 0, lines: 0 } } }
    antialias: boolean
    constructor(options: THREE.WebGLRendererParameters) { this.antialias = Boolean(options.antialias); state.renderer = this }
    getDrawingBufferSize(target: THREE.Vector2) { return target.set(1440 * this.pixelRatio, 900 * this.pixelRatio) }
    copyFramebufferToTexture = vi.fn()
    setPixelRatio(value: number) { this.pixelRatio = value } getPixelRatio() { return this.pixelRatio } setSize() {} dispose() {} forceContextLoss() {}
    setAnimationLoop(loop: ((time: number) => void) | null) { this.loop = loop }
    render(scene: THREE.Scene, camera: THREE.Camera) { if (scene.isScene) this.scene = scene; camera.updateMatrixWorld(true); if (this.info.autoReset) this.info.reset(); this.info.render.calls++; this.info.render.triangles += 12; this.info.memory.geometries = scene.children.length; this.info.memory.textures = 3 }
  }
  return { ...real, WebGLRenderer: Renderer }
})
vi.mock('three/addons/loaders/GLTFLoader.js', async () => {
  const T = await import('three')
  return { GLTFLoader: class {
    async loadAsync(url: string) {
      const root = new T.Group()
      if (url.includes('reef-fresh-liverock-medium.glb')) {
        state.reefLoads.push('reef-fresh-medium')
        const mesh = new T.Mesh(new T.BoxGeometry(4.5, 0.8, 1.3), new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_live_rock'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_live_rock', role: 'rock' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-rubble-medium.glb')) {
        const mesh = new T.Mesh(new T.BoxGeometry(0.4, 0.1, 0.3), new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_rubble'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_rubble', role: 'rubble' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-medium/corals/')) {
        const geom = new T.BoxGeometry(0.3, 0.25, 0.3)
        const count = geom.getAttribute('position').count
        geom.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(count * 2).fill(0.5), 2))
        const mesh = new T.Mesh(geom, new T.MeshStandardMaterial())
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-liverock-hq.glb')) {
        state.reefLoads.push('reef-fresh-hq')
        const mesh = new T.Mesh(new T.BoxGeometry(4.5, 0.8, 1.3), new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_live_rock'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_live_rock', role: 'rock' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-rubble-hq.glb')) {
        const mesh = new T.Mesh(new T.BoxGeometry(0.4, 0.1, 0.3), new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_rubble'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_rubble', role: 'rubble' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-hq/corals/')) {
        const geom = new T.BoxGeometry(0.3, 0.25, 0.3)
        const count = geom.getAttribute('position').count
        geom.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(count * 2).fill(0.5), 2))
        const mesh = new T.Mesh(geom, new T.MeshStandardMaterial())
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-liverock.glb')) {
        state.reefLoads.push('reef-fresh')
        const geom = state.highPolyReefFreshRock ? new T.BoxGeometry(4.5, 0.8, 1.3, 22, 22, 22) : new T.BoxGeometry(4.5, 0.8, 1.3)
        const mesh = new T.Mesh(geom, new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_live_rock'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_live_rock', role: 'rock' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh-rubble.glb')) {
        const mesh = new T.Mesh(new T.BoxGeometry(0.4, 0.1, 0.3), new T.MeshStandardMaterial())
        mesh.name = 'reef_fresh_rubble'
        mesh.userData.reefPrimitive = { id: 'reef_fresh_rubble', role: 'rubble' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-fresh/corals/') || url.includes('reef-fresh/branches-webgpu/')) {
        const geom = new T.BoxGeometry(0.3, 0.25, 0.3)
        const count = geom.getAttribute('position').count
        geom.setAttribute('uv1', new T.Float32BufferAttribute(new Float32Array(count * 2).fill(0.5), 2))
        const mesh = new T.Mesh(geom, new T.MeshStandardMaterial())
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-nsa-kit.glb')) {
        state.reefLoads.push('nsa')
        for (const name of Object.keys(NSA_ROCK_URLS)) {
          const mesh = new T.Mesh(new T.BoxGeometry(.2, .2, .2), new T.MeshStandardMaterial())
          mesh.name = name
          mesh.userData.reefPrimitive = { role: 'rock' }
          root.add(mesh)
        }
        return { scene: root, animations: [] }
      }
      if (url === 'left-rock') {
        state.reefLoads.push('legacy')
        if (state.deferLegacyReef) await new Promise<void>(resolve => { state.releaseLegacyReef = resolve })
      }
      if (url.startsWith('fixture-coral:')) {
        const id = url.slice('fixture-coral:'.length)
        state.coralLoads.push(id)
        if (id === state.failCoralId) throw new Error('Fixture coral asset failure')
        if (id === state.deferCoralId) await new Promise<void>(resolve => { state.releaseCoral = resolve })
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-center-arch.glb')) {
        const addRock = (name: string, size: [number, number, number], position: [number, number, number]) => {
          const mesh = new T.Mesh(new T.BoxGeometry(...size), new T.MeshStandardMaterial())
          mesh.name = name
          mesh.position.set(...position)
          mesh.userData.reefPrimitive = { role: 'rock' }
          root.add(mesh)
        }
        addRock('arch-leg-left', [0.35, 1.8, 0.5], [-0.8, -0.1, 0])
        addRock('arch-leg-right', [0.35, 1.8, 0.5], [0.8, -0.1, 0])
        addRock('arch-cap', [1.95, 0.35, 0.5], [0, 0.925, 0])
        return { scene: root, animations: [] }
      }
      if (url.includes('reef-nsa-rubble-talus.glb')) {
        const mesh = new T.Mesh(new T.BoxGeometry(0.39, 0.094, 0.27), new T.MeshStandardMaterial())
        mesh.name = 'rubble-talus-apron'
        mesh.userData.reefPrimitive = { role: 'rock' }
        root.add(mesh)
        return { scene: root, animations: [] }
      }
      if (url.includes('left-rock') || url.includes('right-rock')) return { scene: root, animations: [] }
      if (state.failFishLoads && url.includes('.glb')) throw new Error('Fixture fish asset failure')
      if (state.deferFishLoads && url.includes('.glb')) await new Promise<void>(resolve => state.pendingFishLoadReleases.push(resolve))
      if (url.includes('snowflake-moray-eel.glb')) {
        const probe = new T.Bone(), bodyMid = new T.Bone(), neck = new T.Bone(), head = new T.Bone(), jaw = new T.Bone()
        probe.name = 'probe'; probe.quaternion.set(0, Math.SQRT1_2, Math.SQRT1_2, 0)
        bodyMid.name = 'body_mid'; bodyMid.position.y = .45
        neck.name = 'neck'; neck.position.y = .73
        head.name = 'head'; head.position.y = .38
        jaw.name = 'jaw'; jaw.position.set(0, .01, -.025)
        probe.add(bodyMid); bodyMid.add(neck); neck.add(head); head.add(jaw); root.add(probe)
        const geometry = new T.BufferGeometry()
        geometry.setAttribute('position', new T.Float32BufferAttribute([-.1, 0, 0, .1, 0, 0, 0, .1, 0], 3))
        geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Array(12).fill(0), 4))
        geometry.setAttribute('skinWeight', new T.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); geometry.setIndex([0, 1, 2])
        const mesh = new T.SkinnedMesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })); root.add(mesh)
        root.updateMatrixWorld(true); mesh.bind(new T.Skeleton([probe, bodyMid, neck, head, jaw]))
        const jawOpen = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), .04)
        const clip = new T.AnimationClip('crevice_idle', 1, [
          new T.QuaternionKeyframeTrack('head.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, .01, .99995]),
          new T.QuaternionKeyframeTrack('jaw.quaternion', [0, 1], [0, 0, 0, 1, ...jawOpen.toArray()]),
          new T.VectorKeyframeTrack('probe.position', [0, 1], [0, 0, 0, 0, .002, 0]),
        ])
        state.sources.push(root)
        return { scene: root, animations: [clip] }
      }
      const turningRig = url.includes('splat-fish/blue-tang.glb')
      const spine: InstanceType<typeof T.Bone>[] = []
      for (let index = 0; index < (turningRig ? 6 : 1); index++) {
        const bone = new T.Bone(); bone.name = `spine_${index}`
        if (index > 0) spine[index - 1]!.add(bone)
        else root.add(bone)
        spine.push(bone)
      }
      const pectoralLeft = new T.Bone(), pectoralRight = new T.Bone()
      if (turningRig) {
        pectoralLeft.name = 'pectoral_L'; pectoralRight.name = 'pectoral_R'
        root.add(pectoralLeft, pectoralRight)
      }
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute([-.2, 0, 0, .2, 0, 0, 0, .2, 0], 3))
      geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Array(12).fill(0), 4))
      geometry.setAttribute('skinWeight', new T.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4)); geometry.setIndex([0, 1, 2])
      const material = state.standardFishMaterials
        ? new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.5 })
        : new T.MeshBasicMaterial({ side: T.DoubleSide })
      const mesh = new T.SkinnedMesh(geometry, material); root.add(mesh)
      const bones = turningRig ? [...spine, pectoralLeft, pectoralRight] : spine
      root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones))
      const end = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), .7)
      const tracks = [new T.QuaternionKeyframeTrack('spine_0.quaternion', [0, 1], [0, 0, 0, 1, ...end.toArray()])]
      if (turningRig) {
        const tailEnd = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), .24)
        const finEnd = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), .36)
        tracks.push(
          new T.QuaternionKeyframeTrack('spine_5.quaternion', [0, 1], [0, 0, 0, 1, ...tailEnd.toArray()]),
          new T.QuaternionKeyframeTrack('pectoral_L.quaternion', [0, 1], [0, 0, 0, 1, ...finEnd.toArray()]),
          new T.QuaternionKeyframeTrack('pectoral_R.quaternion', [0, 1], [0, 0, 0, 1, ...finEnd.toArray()]),
        )
      }
      const clip = new T.AnimationClip('fixture-swim', 1, tracks)
      state.sources.push(root)
      return { scene: root, animations: [clip] }
    }
  } }
})
vi.mock('./reef-assembly', async importOriginal => {
  const real = await importOriginal<typeof import('./reef-assembly')>()
  return {
    ...real,
    LIVE_ROCK_ISLAND_URLS: { left: 'left-rock', right: 'right-rock' },
    MODULAR_CORAL_ASSET_URLS: Object.fromEntries(Object.keys(real.MODULAR_CORAL_ASSET_URLS).map(id => [id, `fixture-coral:${id}`])),
    assembleCoralsOnRockSockets: (...args: Parameters<typeof real.assembleCoralsOnRockSockets>) => {
      const [reef, templates, mounts, options] = args
      for (const mount of mounts) {
        if (!templates.has(mount.coralAssetId)) throw new Error(`Missing fixture template ${mount.coralAssetId}`)
      }
      const mountedCorals = reef.name === 'reef-center-arch' && state.archMountedCoralBindings !== undefined
        ? state.archMountedCoralBindings
        : state.mountedCoralBindings
      state.reefAssemblyCalls.push({ reefName: reef.name, mounts, options })
      return { update() {}, mountedCorals, instancedMeshes: [] }
    },
    instantiateModularReefHabitat: () => ({ obstacles: [], anchors: [] }),
  }
})
vi.mock('./reef-mesh-navigation', async importOriginal => {
  const real = await importOriginal<typeof import('./reef-mesh-navigation')>()
  return {
    ...real,
    createRockFallbackObstacles: (reef: Parameters<typeof real.createRockFallbackObstacles>[0], islandId: string) => {
      state.reefFallbackIslandIds.push(islandId)
      if (state.rockFallbackUnavailable) return { status: 'unavailable' as const, reason: 'fixture-rock-geometry-unavailable' }
      if (state.rockFallbackObstacles !== undefined) {
        return { status: 'ready' as const, obstacles: state.rockFallbackObstacles.map(obstacle => ({ ...obstacle, id: `${obstacle.id}-${islandId}` })) }
      }
      if (islandId === 'reef-center-arch') return real.createRockFallbackObstacles(reef, islandId)
      return { status: 'ready' as const, obstacles: [] }
    },
    createReefMeshNavigation: (...args: Parameters<typeof real.createReefMeshNavigation>) => {
      state.reefNavigationIslandIds.push(args[0].map(island => island.islandId))
      state.reefNavigationCoralSockets.push(args[0].flatMap(island => island.mountedCorals.map(coral => coral.socketName)))
      return state.deferMeshNavigation
        ? new Promise<Awaited<ReturnType<typeof real.createReefMeshNavigation>>>(resolve => {
            state.pendingMeshNavigationReleases.push(() => resolve(state.meshNavigationResult as Awaited<ReturnType<typeof real.createReefMeshNavigation>>))
          })
        : state.meshNavigationResult
          ? Promise.resolve(state.meshNavigationResult as Awaited<ReturnType<typeof real.createReefMeshNavigation>>)
        : real.createReefMeshNavigation(...args)
    },
    createMountedCoralFallbackObstacles: (...args: Parameters<typeof real.createMountedCoralFallbackObstacles>) => {
      const result = real.createMountedCoralFallbackObstacles(...args)
      state.coralFallbackCalls.push({
        islandId: args[1],
        sockets: args[0].map(coral => coral.socketName),
        status: result.status,
        obstacleIds: result.status === 'ready' ? result.obstacles.map(obstacle => obstacle.id) : [],
      })
      return result
    },
  }
})
vi.mock('./environment-map', async importOriginal => {
  const real = await importOriginal<typeof import('./environment-map')>()
  return {
    ...real,
    createAquariumEnvironmentMap: (...args: Parameters<typeof real.createAquariumEnvironmentMap>) =>
      state.fakeEnvironmentMap ?? real.createAquariumEnvironmentMap(...args),
  }
})
vi.mock('./motion', async importOriginal => {
  const real = await importOriginal<typeof import('./motion')>()
  return { ...real, stepSwimmingSchool: vi.fn(real.stepSwimmingSchool), createSwimmingFish: (...args: Parameters<typeof real.createSwimmingFish>) => {
    if (args[0] === state.throwCreateForId) { state.beforeCreateFailure?.(); throw Error('Fixture extension setup failed') }
    const fish = real.createSwimmingFish(args[0], args[1] === 'artwork-fixture' ? 'ocellaris-clownfish' : args[1], ...args.slice(2) as [typeof args[2], typeof args[3], typeof args[4]])
    vi.spyOn(fish.extensions, 'dispose'); state.created.push(fish); return fish
  } }
})
vi.mock('./fish-animation', async importOriginal => {
  const real = await importOriginal<typeof import('./fish-animation')>()
  return { ...real, createFishClipPlayer: (...args: Parameters<typeof real.createFishClipPlayer>) => {
    const player = real.createFishClipPlayer(...args), owned = { ...player, dispose: vi.fn(() => player.dispose()) }
    state.players.push(owned); return owned
  } }
})
vi.mock('./fish-spawn', async importOriginal => {
  const real = await importOriginal<typeof import('./fish-spawn')>()
  return {
    ...real,
    fishSpawnPreference: (id: string, speciesId: string, ...args: Parameters<typeof real.fishSpawnPreference> extends [string, string, ...infer Rest] ? Rest : never) =>
      real.fishSpawnPreference(id, speciesId === 'artwork-fixture' ? 'ocellaris-clownfish' : speciesId, ...args),
    findSafeFishSpawn: (...args: Parameters<typeof real.findSafeFishSpawn>) => state.blockedSpawn ? undefined : real.findSafeFishSpawn(...args),
  }
})
vi.mock('./fish-link-focus', async importOriginal => {
  const real = await importOriginal<typeof import('./fish-link-focus')>()
  return { ...real, applyFishLinkVisibility: (...args: Parameters<typeof real.applyFishLinkVisibility>) =>
    real.applyFishLinkVisibility(args[0], state.forceLabelExposure || args[1], args[2]) }
})
vi.mock('../../lib/fish', async importOriginal => {
  const real = await importOriginal<typeof import('../../lib/fish')>()
  return { ...real, getFishById: (id: string) => id === 'artwork-fixture' ? { ...real.REEF_FISH[0], id } : real.getFishById(id) }
})

const service = (id: string, fishId = 'ocellaris-clownfish'): ServiceConfig => ({ id, fishId, name: id, url: `https://${id}.example.test`, isExample: false })
const readyMeshNavigation = (islandIds: string[]) => ({
  status: 'ready',
  diagnostics: { islands: islandIds.map(islandId => ({ islandId })) },
  meshNavigation: { movementBudget: {}, queryCapsule: () => ({ status: 'clear' }) },
})
let controller: AquariumController, host: HTMLDivElement, overlay: HTMLDivElement, status: ReturnType<typeof vi.fn<(value: SceneStatus) => void>>
let documentHidden = false
function anchors(services: ServiceConfig[]) {
  const old = new Map([...overlay.querySelectorAll<HTMLAnchorElement>('a')].map(a => [a.dataset.serviceId!, a]))
  const next = services.map(s => {
    const a = old.get(s.id) ?? document.createElement('a'); a.dataset.serviceId = s.id; a.href = s.url
    a.title = `${s.name} · ${getFishById(s.fishId)?.commonName}`; a.setAttribute('aria-label', `Open ${s.name} in a new tab`)
    const label = document.createElement('span'); label.className = 'fish-name'; label.textContent = s.name; a.replaceChildren(label); return a
  })
  overlay.replaceChildren(...next)
}
function rootFor(id: string): THREE.Group {
  return state.renderer!.scene!.children.find(object => object instanceof THREE.Group && object.children.some(child => {
    let matches = false; child.traverse(node => { if (node.userData.serviceId === id) matches = true }); return matches
  })) as THREE.Group
}
function meshFor(id: string): THREE.SkinnedMesh { let mesh!: THREE.SkinnedMesh; rootFor(id).traverse(n => { if (n instanceof THREE.SkinnedMesh) mesh = n }); return mesh }
function update(services: ServiceConfig[]) { anchors(services); controller.update(services, false) }
async function start(services = [service('first'), service('second', 'yellow-tang')], fishExtensions?: FishExtensionConfig) {
  anchors(services)
  controller = fishExtensions
    ? createAquarium(host.querySelector('canvas')!, overlay, services, false, status, () => null, fishExtensions)
    : createAquarium(host.querySelector('canvas')!, overlay, services, false, status)
  await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
}
function advance() { state.renderer!.loop?.(0); state.renderer!.loop?.(50) }
function spriteAlphaAt(texture: THREE.DataTexture, fx: number, fy: number): number {
  const image = texture.image as { width: number; height: number; data: Uint8Array }
  const x = Math.min(image.width - 1, Math.max(0, Math.floor((fx * 0.5 + 0.5) * image.width)))
  const y = Math.min(image.height - 1, Math.max(0, Math.floor((fy * 0.5 + 0.5) * image.height)))
  return image.data[(y * image.width + x) * 4 + 3]!
}

beforeEach(() => {
  documentHidden = false
  state.created = []; state.players = []; state.sources = []; state.textures = []; state.blockedSpawn = false; state.throwCreateForId = ''; state.beforeCreateFailure = undefined
  state.deferFishLoads = false; state.failFishLoads = false; state.pendingFishLoadReleases = []; state.resizeCallback = undefined
  state.deferMeshNavigation = false; state.pendingMeshNavigationReleases = []; state.meshNavigationResult = undefined
  state.deferLegacyReef = false; state.releaseLegacyReef = undefined; state.reefLoads = []
  state.coralLoads = []; state.deferCoralId = ''; state.releaseCoral = undefined; state.failCoralId = ''
  state.reefFallbackIslandIds = []; state.reefNavigationIslandIds = []
  state.reefNavigationCoralSockets = []; state.reefAssemblyCalls = []; state.coralFallbackCalls = []
  state.rockFallbackUnavailable = false
  state.rockFallbackObstacles = undefined
  state.mountedCoralBindings = []
  state.archMountedCoralBindings = undefined
  state.fakeEnvironmentMap = undefined
  state.standardFishMaterials = false
  state.forceLabelExposure = false
  state.highPolyReefFreshRock = false
  vi.mocked(stepSwimmingSchool).mockClear()
  vi.stubGlobal('devicePixelRatio', 1)
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { state.resizeCallback = callback } observe() {} disconnect() {} })
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => documentHidden)
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((_url, _loaded, _progress, error) => {
    if (_url.includes('coral-ground-detail.jpg') || _url.includes('ground052-')) {
      const detail = new THREE.Texture(document.createElement('img'))
      queueMicrotask(() => _loaded?.(detail))
      return detail
    }
    const texture = new THREE.Texture(document.createElement('img')); vi.spyOn(texture, 'dispose'); state.textures.push({ texture, load: () => _loaded?.(texture), error }); return texture
  })
  vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {})
  host = document.createElement('div'); Object.defineProperties(host, { clientWidth: { configurable: true, value: 1440 }, clientHeight: { configurable: true, value: 900 } })
  host.innerHTML = '<canvas></canvas><div></div>'; overlay = host.querySelector('div')!; document.body.append(host); status = vi.fn()
})
afterEach(() => { controller?.dispose(); delete window.__AQUARIUM_LOOKDEV__; window.history.replaceState({}, '', '/'); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('actual aquarium controller inhabitant lifecycle without WebGL', () => {
  it('anchors a measured caption to the posed mesh while retaining its separate44px native target', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=31')
    state.forceLabelExposure = true
    const services = [service('caption')]
    await start(services)
    await window.__AQUARIUM_LOOKDEV__!.ready()
    const anchor = overlay.querySelector<HTMLAnchorElement>('a')!, caption = anchor.querySelector<HTMLElement>('.fish-name')!
    Object.defineProperties(caption, { offsetWidth: { value: 140 }, offsetHeight: { value: 27 } })
    const motion = state.created.find(item => item.id === 'caption')!
    Object.assign(motion.position, { x: 0, y: .5, z: 1 })
    controller.update(services, true)
    window.__AQUARIUM_LOOKDEV__!.renderFrozen()
    const zoom = controller.getCameraZoom(), camera = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, .1, 60)
    camera.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    camera.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ); camera.updateMatrixWorld(true)
    const body = projectFishBodyBounds(rootFor('caption'), camera, 1440, 900, new THREE.Vector3())!
    const [nativeX, nativeY] = anchor.style.transform.match(/-?\d+(?:\.\d+)?(?=px)/g)!.map(Number)
    expect(parseFloat(anchor.style.width)).toBeGreaterThanOrEqual(44)
    expect(parseFloat(anchor.style.height)).toBeGreaterThanOrEqual(44)
    expect(parseFloat(anchor.style.getPropertyValue('--fish-label-y')) + nativeY).toBeCloseTo(body.y + body.height + 1)
    expect(parseFloat(anchor.style.getPropertyValue('--fish-label-x')) + nativeX).toBeCloseTo(body.x + body.width / 2 - 70)
    expect(anchor.classList.contains('fish-label-deconflicted')).toBe(false)
    expect(anchor.getAttribute('aria-label')).toBe('Open caption in a new tab')
  })

  it('includes noninteractive schoolmate bodies in caption conflict checks', async () => {
    const layout = vi.spyOn(labelLayout, 'resolveLabelDeconflicts')
    await start([service('school-caption', 'blue-green-chromis')])
    await vi.waitFor(() => expect(state.players.length).toBe(state.created.length))
    advance()
    const extraBodies = layout.mock.calls.at(-1)?.[2]!
    const mateIds = state.created.filter(item => item.id !== 'school-caption').map(item => item.id)
    expect(mateIds.length).toBeGreaterThan(0)
    expect(extraBodies.filter(item => mateIds.includes(item.id)).map(item => item.id).sort()).toEqual(mateIds.sort())
    expect(extraBodies.some(item => item.id === 'school-caption')).toBe(true)
    expect(overlay.querySelectorAll('a[data-service-id]')).toHaveLength(1)
  })

  it('applies the declared environment intensity to every material in the actual sand group', async () => {
    await start([service('sand-ibl-check')])
    const sandGroup = state.renderer!.scene!.getObjectByName('AragoniteSandGroup')
    expect(sandGroup).toBeDefined()
    const standardMaterials: THREE.MeshStandardMaterial[] = []
    sandGroup!.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) standardMaterials.push(material)
      }
    })
    expect(standardMaterials).toHaveLength(5)
    expect(standardMaterials.every(material => material.envMapIntensity === ENVIRONMENT_MAP_INTENSITY.sand)).toBe(true)
  })

  it('wires one shared environment texture to PBR scene roles and disposes it only through its owner', async () => {
    const sharedTexture = new THREE.Texture()
    const sharedTextureDispose = vi.spyOn(sharedTexture, 'dispose')
    const environmentOwnerDispose = vi.fn(() => sharedTexture.dispose())
    state.fakeEnvironmentMap = { texture: sharedTexture, dispose: environmentOwnerDispose }
    state.standardFishMaterials = true
    const services = [service('ibl-clown'), service('ibl-tang', 'yellow-tang')]
    await start(services)

    const scene = state.renderer!.scene!
    expect(scene.environment).toBe(sharedTexture)

    const sandGroup = scene.getObjectByName('AragoniteSandGroup')!
    const sandMaterials: THREE.MeshStandardMaterial[] = []
    sandGroup.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material instanceof THREE.MeshStandardMaterial) sandMaterials.push(material)
      }
    })
    expect(sandMaterials).toHaveLength(5)
    expect(sandMaterials.every(material => material.envMap === sharedTexture)).toBe(true)
    expect(sandMaterials.every(material => material.envMapIntensity === ENVIRONMENT_MAP_INTENSITY.sand)).toBe(true)

    const fishMaterials = services.flatMap(service => {
      const materials: THREE.MeshStandardMaterial[] = []
      rootFor(service.id).traverse(object => {
        if (!(object instanceof THREE.Mesh)) return
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (material instanceof THREE.MeshStandardMaterial) materials.push(material)
        }
      })
      return materials
    })
    expect(fishMaterials).toHaveLength(2)
    expect(fishMaterials.every(material => material.envMap === sharedTexture)).toBe(true)
    expect(fishMaterials.every(material => material.envMapIntensity === ENVIRONMENT_MAP_INTENSITY.fish)).toBe(true)

    const backdrop = scene.children.find(object => object instanceof THREE.Mesh && object.position.z === -5.5) as THREE.Mesh
    const backdropMaterial = backdrop.material as THREE.MeshStandardMaterial
    expect(backdropMaterial.envMap).toBe(sharedTexture)
    expect(backdropMaterial.envMapIntensity).toBe(ENVIRONMENT_MAP_INTENSITY.backdrop)

    update([services[1]!])
    expect(sharedTextureDispose).not.toHaveBeenCalled()

    controller.dispose()
    expect(environmentOwnerDispose).toHaveBeenCalledOnce()
    expect(sharedTextureDispose).toHaveBeenCalledOnce()
  })

  it('registers the center arch in desktop collision setup and omits it from the narrow scene', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    const coralRoot = new THREE.Group()
    const coralGeometry = new THREE.SphereGeometry(0.16, 8, 6)
    coralGeometry.computeBoundingSphere()
    coralRoot.add(new THREE.Mesh(coralGeometry, new THREE.MeshBasicMaterial()))
    state.archMountedCoralBindings = [{
      socketName: CENTER_ARCH_MOUNTS[0]!.socketName,
      coralAssetId: CENTER_ARCH_MOUNTS[0]!.coralAssetId,
      root: coralRoot,
      materialControllers: [],
    }]
    await start([service('center-arch-link')])
    expect(state.renderer!.scene!.getObjectByName('reef-center-arch')).toBeDefined()
    expect(state.renderer!.scene!.getObjectByName('reef-nsa-rubble-talus-grounding')?.children).toHaveLength(6)
    expect(state.reefFallbackIslandIds).toContain('reef-center-arch')
    expect(state.reefNavigationIslandIds.at(-1)).toContain('reef-center-arch')
    const archAssembly = state.reefAssemblyCalls.find(call => call.reefName === 'reef-center-arch')!
    expect(archAssembly.mounts).toEqual(CENTER_ARCH_MOUNTS)
    expect(archAssembly.options).toMatchObject({ preserveAuthoredRock: true, includeScatter: false })
    expect(state.coralFallbackCalls).toContainEqual({
      islandId: 'reef-center-arch',
      sockets: [CENTER_ARCH_MOUNTS[0]!.socketName],
      status: 'ready',
      obstacleIds: ['reef-center-arch-coral-0'],
    })
    expect(state.reefNavigationCoralSockets.at(-1)).toContain(CENTER_ARCH_MOUNTS[0]!.socketName)

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()

    expect(state.renderer!.scene!.getObjectByName('reef-center-arch')).toBeUndefined()
    expect(state.renderer!.scene!.getObjectByName('reef-nsa-rubble-talus-grounding')?.children).toHaveLength(2)
    expect(state.reefFallbackIslandIds.slice(state.reefFallbackIslandIds.indexOf('reef-center-arch') + 1)).not.toContain('reef-center-arch')
    expect(state.reefNavigationIslandIds.at(-1)).not.toContain('reef-center-arch')
    expect(state.reefNavigationCoralSockets.at(-1)).not.toContain(CENTER_ARCH_MOUNTS[0]!.socketName)
  })

  it('feeds modular destinations into the live simulation only after collision is ready', async () => {
    window.history.replaceState({}, '', '/?reef=nsa')
    state.deferMeshNavigation = true
    const goby = service('modular-goby', 'yellow-watchman-goby')
    await start([goby])
    expect(state.reefNavigationIslandIds.at(-1)).toContain('reef-nsa-high-arch-span')
    expect(state.reefLoads).toEqual(['nsa'])
    expect(state.coralLoads).toEqual(expect.arrayContaining(['reef-acropora-corymbose', 'coral-zoanthid-mat']))
    expect(state.coralLoads).not.toContain('reef-anemone-sunburst-bta')
    advance()
    const stepped = vi.mocked(stepSwimmingSchool)
    expect(stepped).toHaveBeenCalled()
    const before = stepped.mock.lastCall![1].anchors.map(({ id }) => id)
    expect(before).not.toContain('nsa-buttress-sand-sandBurrowEntrance')

    state.meshNavigationResult = readyMeshNavigation(state.reefNavigationIslandIds.at(-1)!)
    state.pendingMeshNavigationReleases.shift()!()
    await vi.waitFor(() => {
      expect(stepped.mock.lastCall![1].anchors).toContainEqual(
        expect.objectContaining({ id: 'nsa-buttress-sand-sandBurrowEntrance' }),
      )
    })
    state.renderer!.loop?.(100)
    expect(stepped.mock.lastCall![0]).toContainEqual(expect.objectContaining({ id: goby.id }))
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(goby.url + '/')
  })

  it('loads the legacy reef once when requested and toggles wide/narrow islands cleanly across resizes while paused', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    const services = [service('resize-link')]
    const resizeTo = (width: number) => {
      Object.defineProperty(host, 'clientWidth', { configurable: true, value: width })
      state.resizeCallback?.()
    }
    state.deferLegacyReef = true
    anchors(services)
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status)
    await vi.waitFor(() => expect(state.reefLoads).toEqual(['legacy']))
    expect(status).not.toHaveBeenCalledWith('ready')

    state.releaseLegacyReef!()
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    const scene = state.renderer!.scene!
    expect(scene.getObjectByName('reef-center-arch')).toBeDefined()
    expect(scene.getObjectByName('reef-nsa-high-arch-span')).toBeUndefined()
    expect(state.coralLoads).toEqual(expect.arrayContaining([
      'reef-ricordea-florida', 'reef-xenia-pulsing-plume', 'coral-zoanthid-mat',
    ]))
    expect(state.coralLoads).not.toContain('coral-anemone-bta')
    expect(state.coralLoads).not.toContain('coral-acropora-table')
    expect(new Set(state.coralLoads).size).toBe(state.coralLoads.length)

    controller.update(services, true)
    resizeTo(402)
    resizeTo(420)
    expect(state.reefLoads).toEqual(['legacy'])
    expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0'])
    expect(scene.getObjectByName('reef-center-arch')).toBeUndefined()
    expect(state.renderer!.loop).toBeNull()
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')

    resizeTo(1440)
    expect(scene.getObjectByName('reef-center-arch')).toBeDefined()
    expect(state.reefLoads).toEqual(['legacy'])
    controller.update(services, false)
    expect(state.renderer!.loop).not.toBeNull()
  })

  it('keeps the narrow reef and service links until newly required wide corals finish loading', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    const services = [service('narrow-link')]
    const wideCoral = 'reef-anemone-sunburst-bta'
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.deferCoralId = wideCoral
    await start(services)
    const scene = state.renderer!.scene!
    expect(state.coralLoads).not.toContain(wideCoral)
    expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0'])

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()
    state.resizeCallback?.()
    expect(state.coralLoads.filter(id => id === wideCoral)).toHaveLength(1)
    expect(scene.getObjectByName('reef-center-arch')).toBeUndefined()
    expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0'])
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()
    state.releaseCoral!()
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    expect(scene.getObjectByName('reef-center-arch')).toBeUndefined()

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()
    expect(scene.getObjectByName('reef-center-arch')).toBeDefined()
    expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0', 'reef-1', 'reef-center-arch'])
    expect(new Set(state.coralLoads).size).toBe(state.coralLoads.length)
  })

  it('keeps the loaded reef when a wide-only coral fails and retries on a later resize', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    const services = [service('fallback-link')]
    const wideCoral = 'reef-anemone-sunburst-bta'
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.failCoralId = wideCoral
    await start(services)
    const scene = state.renderer!.scene!

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith(
      'Aquarium could not load the alternate reef layout', expect.any(Error),
    ))
    expect(scene.getObjectByName('reef-center-arch')).toBeUndefined()
    expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0'])
    expect(status).toHaveBeenLastCalledWith('ready')
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')

    state.failCoralId = ''
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()
    await vi.waitFor(() => expect(scene.getObjectByName('reef-center-arch')).toBeDefined())
    expect(state.coralLoads.filter(id => id === wideCoral)).toHaveLength(2)
  })

  it('fails closed if an arch-mounted coral has no measurable fallback bounds after resize', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=94&reef=legacy')
    const services = [service('arch-coral-link')]
    await start(services)
    const bridge = window.__AQUARIUM_LOOKDEV__!
    await bridge.ready()

    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    const malformedRoot = new THREE.Group()
    const missingSphereGeometry = new THREE.BufferGeometry()
    missingSphereGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3))
    malformedRoot.add(new THREE.Mesh(missingSphereGeometry, new THREE.MeshBasicMaterial()))
    state.archMountedCoralBindings = [{
      socketName: CENTER_ARCH_MOUNTS[0]!.socketName,
      coralAssetId: CENTER_ARCH_MOUNTS[0]!.coralAssetId,
      root: malformedRoot,
      materialControllers: [],
    }]
    const createdBeforeFailure = state.created.length
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()

    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('failed'))
    expect(state.coralFallbackCalls.at(-1)).toMatchObject({
      islandId: 'reef-center-arch',
      status: 'unavailable',
    })
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(createdBeforeFailure)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
    expect(bridge.state().ready).toBe(false)
    expect(bridge.state().failure).toMatch(/Arch coral bounds unavailable/i)
    await expect(bridge.ready()).rejects.toThrow(/Arch coral bounds unavailable/i)

    const updated = [service('arch-coral-link-updated', 'yellow-tang')]
    anchors(updated)
    controller.update(updated, false)
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()
    expect(status).toHaveBeenLastCalledWith('failed')
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(createdBeforeFailure)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(updated[0]!.url + '/')
    expect(bridge.state().ready).toBe(false)
  })

  it('holds capture readiness until the application finishes loading saved configuration', async () => {
    window.history.replaceState({}, '', '/?lookdev=1')
    const services = [service('config-pending')]
    anchors(services)
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status, undefined, undefined, undefined, false)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    const bridge = window.__AQUARIUM_LOOKDEV__!
    let resolved = false
    const ready = bridge.ready().then(snapshot => { resolved = true; return snapshot })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(resolved).toBe(false)
    expect(bridge.state().ready).toBe(false)
    controller.update(services, false, true)
    expect((await ready).ready).toBe(true)
    const samples = bridge.state().inhabitants
    expect(samples.filter(sample => !sample.schoolmate).map(sample => sample.id).sort()).toEqual(services.map(service => service.id).sort())
    for (const sample of samples) {
      const live = state.created.slice().reverse().find(fish => fish.id === sample.id)!
      expect(sample.position).toEqual(live.position)
      expect(sample.position).not.toBe(live.position)
      expect(sample.heightRange).not.toBeNull()
      expect(sample.position.y).toBeGreaterThanOrEqual(sample.heightRange![0])
      expect(sample.position.y).toBeLessThanOrEqual(sample.heightRange![1])
    }
  })

  it('keeps the supplied moray in the right cave and focuses its authored head bone', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    state.meshNavigationResult = readyMeshNavigation(['reef-0', 'reef-1'])
    const services = [service('moray-service', 'snowflake-moray-eel')]
    await start(services)
    await vi.waitFor(() => expect(state.created.some(fish => fish.id === 'moray-service')).toBe(true))

    const moray = state.created.find(fish => fish.id === 'moray-service')!
    const residence = resolveSnowflakeMorayResidence(reefPlacementsForViewport(false))!
    expect(moray.position).toEqual(residence.position)
    expect(moray.route).toEqual([])
    expect(moray.speed).toBe(0)
    expect(overlay.querySelectorAll('a[data-service-id]')).toHaveLength(1)

    controller.update(services, true)
    const serviceLink = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="moray-service"]')!
    expect(serviceLink.href).toBe(`${services[0]!.url}/`)
    const root = rootFor('moray-service')
    const head = root.getObjectByName('head') as THREE.Bone
    expect(head).toBeInstanceOf(THREE.Bone)
    root.updateMatrixWorld(true)
    const headPoint = head.getWorldPosition(new THREE.Vector3())
    expect(controller.focusServiceFish?.('moray-service')).toBe(true)
    const zoom = controller.getCameraZoom()
    expect(zoom.targetX).toBeCloseTo(headPoint.x, 5)
    expect(zoom.targetY).toBeCloseTo(headPoint.y, 5)
    expect(zoom.targetZ).toBeCloseTo(headPoint.z, 5)

    advance()
    expect(moray.position).toEqual(residence.position)
    expect(root.rotation.y).toBeCloseTo(residence.yaw, 6)
    expect(serviceLink.style.visibility).not.toBe('hidden')
    expect(serviceLink.dataset.occluded).not.toBe('true')
    expect(state.players.length).toBeGreaterThan(0)
  })

  it('keeps the moray service link when the right-cave collider is unavailable', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    state.meshNavigationResult = readyMeshNavigation(['reef-0'])
    const services = [service('moray-without-cave', 'snowflake-moray-eel')]
    await start(services)
    await vi.waitFor(() => expect(state.sources.some(source => source.getObjectByName('head'))).toBe(true))
    await vi.waitFor(() => expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0', 'reef-1', 'reef-center-arch']))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(state.created.some(fish => fish.id === services[0]!.id)).toBe(false)
    expect(overlay.querySelectorAll('a[data-service-id]')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
  })

  it('keeps the moray service link when its supplied model fails to load', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    state.failFishLoads = true
    state.meshNavigationResult = readyMeshNavigation(['reef-0', 'reef-1'])
    const services = [service('moray-without-model', 'snowflake-moray-eel')]
    await start(services)
    await vi.waitFor(() => expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0', 'reef-1', 'reef-center-arch']))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(state.created.some(fish => fish.id === services[0]!.id)).toBe(false)
    expect(overlay.querySelectorAll('a[data-service-id]')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
  })

  it('fails closed without duplicating a moray when invalid input assigns it to multiple services', async () => {
    window.history.replaceState({}, '', '/?reef=legacy')
    state.meshNavigationResult = readyMeshNavigation(['reef-0', 'reef-1'])
    const services = [service('duplicate-moray-one', 'snowflake-moray-eel'), service('duplicate-moray-two', 'snowflake-moray-eel')]
    await start(services)
    await vi.waitFor(() => expect(state.sources.some(source => source.getObjectByName('head'))).toBe(true))
    await vi.waitFor(() => expect(state.reefNavigationIslandIds.at(-1)).toEqual(['reef-0', 'reef-1', 'reef-center-arch']))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(state.created.some(fish => services.some(service => service.id === fish.id))).toBe(false)
    expect(overlay.querySelectorAll('a[data-service-id]')).toHaveLength(2)
    expect(Array.from(overlay.querySelectorAll<HTMLAnchorElement>('a[data-service-id]'), anchor => anchor.href))
      .toEqual(services.map(service => `${service.url}/`))
  })

  it('fails closed when rock fallback geometry is unavailable and keeps service links available', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=103')
    state.rockFallbackUnavailable = true
    const services = [service('visible-service')]
    anchors(services)
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status)

    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('failed'))
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(0)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
    expect(window.__AQUARIUM_LOOKDEV__!.state()).toMatchObject({ ready: false, failure: expect.stringContaining('fixture-rock-geometry-unavailable') })
    await expect(window.__AQUARIUM_LOOKDEV__!.ready()).rejects.toThrow(/fixture-rock-geometry-unavailable/)

    const updated = [service('updated-service', 'yellow-tang')]
    anchors(updated)
    controller.update(updated, false)
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()

    expect(status).toHaveBeenLastCalledWith('failed')
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(0)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(updated[0]!.url + '/')
    expect(window.__AQUARIUM_LOOKDEV__!.state()).toMatchObject({ ready: false, failure: expect.stringContaining('fixture-rock-geometry-unavailable') })
  })

  it('passes ready fallback rock bounds into real fish spawn safety checks', async () => {
    state.rockFallbackObstacles = [{
      id: 'whole-water-column',
      bounds: {
        min: { x: -100, y: -100, z: -100 },
        max: { x: 100, y: 100, z: 100 },
      },
    }]
    const services = [service('blocked-by-rock')]
    anchors(services)
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status)

    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('failed'))
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(0)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
  })

  it('fails closed on resize when a mounted coral has a nonfinite origin', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=82&reef=legacy')
    const services = [service('coral-origin-service')]
    await start(services)
    const bridge = window.__AQUARIUM_LOOKDEV__!
    await bridge.ready()
    const createdBeforeInvalidOrigin = state.created.length

    const invalidRoot = new THREE.Group()
    invalidRoot.position.set(Number.NaN, 0, 0)
    state.mountedCoralBindings = [{
      socketName: 'socket_fixture_bad_origin',
      coralAssetId: 'fixture',
      root: invalidRoot,
      materialControllers: [],
    }]
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    state.resizeCallback?.()

    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('failed'))
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(createdBeforeInvalidOrigin)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(services[0]!.url + '/')
    expect(bridge.state().ready).toBe(false)
    expect(bridge.state().failure).toBeTruthy()
    await expect(bridge.ready()).rejects.toThrow(/socket_fixture_bad_origin|finite|origin/i)

    const updated = [service('still-linked', 'yellow-tang')]
    anchors(updated)
    controller.update(updated, false)
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 1440 })
    state.resizeCallback?.()

    expect(status).toHaveBeenLastCalledWith('failed')
    expect(state.renderer!.loop).toBeNull()
    expect(state.created).toHaveLength(createdBeforeInvalidOrigin)
    expect(overlay.querySelectorAll('a')).toHaveLength(1)
    expect(overlay.querySelector<HTMLAnchorElement>('a')?.href).toBe(updated[0]!.url + '/')
    expect(bridge.state().ready).toBe(false)
    expect(bridge.state().failure).toBeTruthy()
  })

  it('stages the same final look-dev roster whether saved services arrive early or late', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=61')
    const final = [service('early-a'), service('early-b', 'yellow-tang'), service('late-c', 'royal-gramma')]
    const poses = () => final.map(service => ({
      id: service.id,
      position: { ...state.created.slice().reverse().find(fish => fish.id === service.id)!.position },
    }))
    await start(final.slice(0, 2))
    await window.__AQUARIUM_LOOKDEV__!.ready()
    update(final)
    await window.__AQUARIUM_LOOKDEV__!.ready()
    const lateArrival = poses()

    controller.dispose()
    state.created = []
    status.mockClear()
    await start(final)
    await window.__AQUARIUM_LOOKDEV__!.ready()
    expect(poses()).toEqual(lateArrival)
  })

  it.each([[1440, 900], [402, 874]])('keeps final roster spawns in their ecological bands across the %ix%i water column', async (width, height) => {
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: width })
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: height })
    window.history.replaceState({}, '', '/?lookdev=1&seed=2026')
    await start([
      service('a-gramma', 'royal-gramma'), service('b-yellow', 'yellow-tang'),
      service('c-blue', 'blue-tang'), service('d-clown'),
      service('e-cardinal', 'banggai-cardinalfish'), service('f-wrasse', 'mccoskers-flasher-wrasse'),
      service('g-butterfly', 'copperband-butterflyfish'), service('h-anthias', 'lyretail-anthias'),
    ])
    const snapshot = await window.__AQUARIUM_LOOKDEV__!.ready()
    const leaders = snapshot.inhabitants.filter(fish => !fish.schoolmate)
    expect(leaders).toHaveLength(8)
    for (const fish of snapshot.inhabitants) {
      expect(fish.heightRange).not.toBeNull()
      expect(fish.position.y).toBeGreaterThanOrEqual(fish.heightRange![0] - 1e-9)
      expect(fish.position.y).toBeLessThanOrEqual(fish.heightRange![1] + 1e-9)
    }
    const heights = leaders.map(fish => fish.position.y)
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(2.5)
    expect(leaders.find(fish => fish.speciesId === 'royal-gramma')!.position.y).toBeLessThan(-0.75)
    expect(new Set(leaders.map(fish => fish.position.z.toFixed(1))).size).toBeGreaterThanOrEqual(2)
  })

  it('loads a later visible species while an off-screen species stays queued', async () => {
    const idleCallbacks: IdleRequestCallback[] = []
    vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
      idleCallbacks.push(callback)
      return idleCallbacks.length
    })
    const services = [
      service('clown'), service('tang', 'yellow-tang'), service('gramma', 'royal-gramma'),
      service('offscreen', 'mandarin-dragonet'), service('visible', 'lyretail-anthias'),
    ]
    await start(services)
    const offscreen = state.created.find(fish => fish.id === 'offscreen')!
    offscreen.position = { ...offscreen.position, x: 100 }
    controller.update(services, true)
    for (const callback of idleCallbacks.splice(0)) callback({ didTimeout: false, timeRemaining: () => 10 })
    await vi.waitFor(() => expect(state.sources).toHaveLength(4))
    await vi.waitFor(() => expect(state.players).toHaveLength(state.created.length - 1))
    let offscreenHasModel = false
    rootFor('offscreen').traverse(node => { if (node instanceof THREE.SkinnedMesh) offscreenHasModel = true })
    expect(offscreenHasModel).toBe(false)
  })

  it('samples a distant fish less often without halving its animation clock', async () => {
    const services = [service('far')]
    await start(services)
    const fish = state.created[0]!
    fish.position = { ...fish.position, z: -3.5 }
    controller.update(services, true) // Publish the far pose and evaluate LOD while stopped.
    controller.update(services, false)
    const player = state.players[0]!, originalAdvance = player.advance
    const sampledSeconds: number[] = []
    vi.spyOn(player, 'advance').mockImplementation(delta => {
      const rate = computeFishClipPlaybackRate(fishRenderLength(fish.speciesId), fish.speed, fish.animationPlaybackRate)
      sampledSeconds.push(delta / rate)
      originalAdvance(delta)
    })
    state.renderer!.loop?.(0)
    state.renderer!.loop?.(100)
    expect(sampledSeconds).toHaveLength(3)
    for (const delta of sampledSeconds) expect(delta).toBeCloseTo(2 / 60)
    expect(sampledSeconds.reduce((sum, delta) => sum + delta, 0)).toBeCloseTo(0.1)
  })

  it('starts a stationary service fish in profile when reduced motion is already enabled', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    await start([service('tang', 'blue-tang')])
    const fish = state.created[0]!
    expect(fish.yaw).toBeCloseTo(fish.position.x > 0 ? -Math.PI / 2 : Math.PI / 2)
    expect(rootFor('tang').rotation.y).toBeCloseTo(fish.yaw)
  })

  it('freezes fish motion, swim clips and turn poses under a live reduced-motion toggle without catch-up', async () => {
    let reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return reducedMotion },
      addEventListener() {},
      removeEventListener() {},
    }))
    const services = [service('tang', 'blue-tang')]
    await start(services)
    await vi.waitFor(() => expect(state.players).toHaveLength(1))

    const fish = state.created[0]!
    const player = state.players[0]!
    const root = rootFor('tang')
    const mesh = meshFor('tang')
    const bones = new Map(mesh.skeleton.bones.map(bone => [bone.name, bone]))
    expect(bones.has('spine_5')).toBe(true)
    expect(bones.has('pectoral_L')).toBe(true)
    expect(bones.has('pectoral_R')).toBe(true)

    // Force a large heading change in the actual controller fixture so the
    // resumed pose contains both a swim clip and a turn-rig overlay.
    const origin = { ...fish.position }
    fish.yaw = 0
    fish.speed = 0.4
    fish.route = [origin, { x: origin.x - 1.5, y: origin.y, z: origin.z }]
    fish.waypoint = 1
    fish.targetWait = 0
    fish.routeGeneration = fish.behavior.navigationGeneration
    state.renderer!.loop?.(0)
    state.renderer!.loop?.(100)
    expect(fish.position).not.toEqual(origin)
    expect(Math.abs(fish.turnKinematics.turnCurvature)).toBeGreaterThan(0)
    const turnPose = bones.get('spine_5')!.quaternion.clone()
    const finPose = bones.get('pectoral_L')!.quaternion.clone()
    expect(turnPose.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.01)
    expect(finPose.angleTo(new THREE.Quaternion())).toBeGreaterThan(0.01)

    const movingPose = {
      position: { ...fish.position },
      yaw: fish.yaw,
      pitch: fish.pitch,
      bank: fish.bank,
      speed: fish.speed,
      turnKinematics: { ...fish.turnKinematics },
      spine: bones.get('spine_5')!.quaternion.toArray(),
      leftPectoral: bones.get('pectoral_L')!.quaternion.toArray(),
      rightPectoral: bones.get('pectoral_R')!.quaternion.toArray(),
    }
    const originalAdvance = player.advance
    const advanceSpy = vi.spyOn(player, 'advance').mockImplementation(delta => originalAdvance(delta))

    reducedMotion = true
    state.renderer!.loop?.(300)
    state.renderer!.loop?.(800)
    expect({
      position: fish.position,
      yaw: fish.yaw,
      pitch: fish.pitch,
      bank: fish.bank,
      speed: fish.speed,
      turnKinematics: fish.turnKinematics,
      spine: bones.get('spine_5')!.quaternion.toArray(),
      leftPectoral: bones.get('pectoral_L')!.quaternion.toArray(),
      rightPectoral: bones.get('pectoral_R')!.quaternion.toArray(),
    }).toEqual(movingPose)
    expect(advanceSpy).not.toHaveBeenCalled()

    reducedMotion = false
    state.renderer!.loop?.(800)
    expect(fish.position).toEqual(movingPose.position)
    expect(advanceSpy).not.toHaveBeenCalled()
    state.renderer!.loop?.(850)
    expect(fish.position).not.toEqual(movingPose.position)
    expect(advanceSpy).toHaveBeenCalledTimes(3)
    expect(rootFor('tang')).toBe(root)
  })

  it('drives the actual water-surface clock through active, paused, reduced-motion, and hidden states', async () => {
    let reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return reducedMotion },
      addEventListener() {},
      removeEventListener() {},
    }))
    const services = [service('surface-clock')]
    await start(services)

    const surface = state.renderer!.scene!.getObjectByName('AquariumWaterSurface') as THREE.Mesh
    const surfaceMaterial = surface.material as THREE.ShaderMaterial
    const surfaceTime = () => surfaceMaterial.uniforms.uTime.value as number
    expect(surface).toBeInstanceOf(THREE.Mesh)
    expect(surfaceTime()).toBe(0)

    state.renderer!.loop?.(0)
    state.renderer!.loop?.(100)
    const activeTime = surfaceTime()
    expect(activeTime).toBeGreaterThan(0)

    // Hidden scenes stop drawing, so the last visible surface phase is held.
    documentHidden = true
    document.dispatchEvent(new Event('visibilitychange'))
    expect(state.renderer!.loop).toBeNull()
    expect(surfaceTime()).toBe(activeTime)
    documentHidden = false
    document.dispatchEvent(new Event('visibilitychange'))
    state.renderer!.loop?.(5000) // First frame resets the suspended clock.
    expect(surfaceTime()).toBe(activeTime)
    state.renderer!.loop?.(5050)
    expect(surfaceTime()).toBeGreaterThan(activeTime)
    expect(surfaceTime()).toBeLessThan(activeTime + 0.1)

    const beforePauseTime = surfaceTime()
    controller.update(services, true)
    expect(surfaceTime()).toBe(0)
    controller.update(services, false)
    state.renderer!.loop?.(5100) // Resume without consuming the paused wall-clock gap.
    expect(surfaceTime()).toBe(0)
    state.renderer!.loop?.(5150)
    expect(surfaceTime()).toBeCloseTo(beforePauseTime + 0.05)

    reducedMotion = true
    state.renderer!.loop?.(5200)
    state.renderer!.loop?.(5250)
    expect(surfaceTime()).toBe(0)
    reducedMotion = false
    state.renderer!.loop?.(5250)
    expect(surfaceTime()).toBe(0)
    state.renderer!.loop?.(5300)
    expect(surfaceTime()).toBeCloseTo(beforePauseTime + 0.1)
  })

  it('holds the side reflection phase on pause and under reduced motion', async () => {
    let reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return reducedMotion },
      addEventListener() {},
      removeEventListener() {},
    }))
    const createEnclosure = vi.spyOn(glassEnclosure, 'createGlassEnclosure')
    const services = [service('reflection-clock')]
    await start(services)
    const enclosure = createEnclosure.mock.results[0]!.value as ReturnType<typeof glassEnclosure.createGlassEnclosure>
    const update = vi.spyOn(enclosure, 'update')
    const reflectionTime = () => update.mock.lastCall?.[0]
    const frame = (timestamp: number) => state.renderer!.loop?.(timestamp)

    frame(0)
    frame(100)
    const beforePause = reflectionTime()!
    expect(beforePause).toBeGreaterThan(0)
    controller.update(services, true)
    expect(reflectionTime()).toBe(beforePause)

    controller.update(services, false)
    frame(5000)
    expect(reflectionTime()).toBe(beforePause)
    frame(5050)
    const beforeReducedMotion = reflectionTime()!
    expect(beforeReducedMotion).toBeCloseTo(beforePause + 0.05)

    reducedMotion = true
    frame(5100)
    frame(5150)
    expect(reflectionTime()).toBe(beforeReducedMotion)
    reducedMotion = false
    frame(5150)
    expect(reflectionTime()).toBe(beforeReducedMotion)
    frame(5200)
    expect(reflectionTime()).toBeCloseTo(beforeReducedMotion + 0.05)
  })

  it('upgrades every schoolmate when its shared lazy-loaded species arrives', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=23')
    await start([
      service('clown'), service('tang', 'yellow-tang'),
      service('gramma', 'royal-gramma'), service('school', 'blue-green-chromis'),
    ])
    await vi.waitFor(() => expect(state.sources).toHaveLength(4))
    expect(state.created.length).toBeGreaterThan(4)
    await vi.waitFor(() => expect(state.players).toHaveLength(state.created.length))
    expect((await window.__AQUARIUM_LOOKDEV__!.ready()).unresolvedFishIds).toEqual([])
  })

  it('freezes a DEV look-dev scene at the configured seed/time and resets stats after preset, subject, and time changes', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=43&time=7.25&preset=fish-macro&subject=capture&labels=off')
    await start([service('capture')])
    const bridge = window.__AQUARIUM_LOOKDEV__!
    const ready = await bridge.ready()
    expect(ready.ready).toBe(true)
    expect(ready.seed).toBe(43)
    expect(ready.timeSeconds).toBe(7.25)
    expect(ready.preset).toBe('fish-macro')
    expect(ready.viewport).toMatchObject({ width: 1440, height: 900, devicePixelRatio: 1 })
    expect(ready.renderer.render.calls).toBeGreaterThan(0)
    expect(overlay.querySelector('.fish-name')?.getAttribute('style')).toContain('visibility: hidden')
    // Exercise the normal exposure writer for a visible fish, rather than
    // relying on the mock triangle's raycast visibility in this fixture.
    state.forceLabelExposure = true
    bridge.renderFrozen()
    expect(overlay.querySelector('a')?.dataset.occluded).toBe('false')
    expect(overlay.querySelector('.fish-name')?.getAttribute('style')).toContain('visibility: hidden')

    const fish = state.created.slice().reverse().find(fish => fish.id === 'capture')!
    const startPosition = { ...fish.position }
    const startBone = meshFor('capture').skeleton.bones[0]!.quaternion.clone()
    const swimYaw = fish.yaw
    expect(rootFor('capture').rotation.y).toBeCloseTo(Math.PI / 2)
    expect(ready.inhabitants[0].yaw).toBeCloseTo(Math.PI / 2)
    advance()
    expect(fish.position).toEqual(startPosition)
    expect(fish.yaw).toBe(swimYaw)
    expect(rootFor('capture').rotation.y).toBeCloseTo(Math.PI / 2)

    expect(bridge.setTime(0.6)).toBe(true)
    expect(bridge.state().ready).toBe(true)
    expect(bridge.state().timing.rafInterval).toBeNull()
    expect(meshFor('capture').skeleton.bones[0]!.quaternion.angleTo(startBone)).toBeGreaterThan(0.01)
    const fishMacro = controller.getCameraZoom()
    expect(bridge.setPreset('full-scene').inhabitants[0].yaw).toBe(swimYaw)
    bridge.renderFrozen()
    expect(rootFor('capture').rotation.y).toBeCloseTo(swimYaw)
    expect(bridge.setPreset('coral-macro').preset).toBe('coral-macro')
    expect(controller.getCameraZoom().targetX).not.toBe(fishMacro.targetX)
    expect(bridge.state().timing.rafInterval).toBeNull()
    expect(bridge.setSubject('missing')).toBe(false)
    expect(bridge.setSubject(undefined)).toBe(true)
    expect(bridge.state().timing.rafInterval).toBeNull()
    expect(bridge.setPreset('rock-sand-contact').preset).toBe('rock-sand-contact')
    expect(bridge.setTime(Number.NaN)).toBe(false)
    Object.defineProperty(host, 'clientWidth', { configurable: true, value: 402 })
    Object.defineProperty(host, 'clientHeight', { configurable: true, value: 874 })
    state.resizeCallback?.()
    expect(bridge.state().viewport).toMatchObject({ width: 402, height: 874, devicePixelRatio: 1 })
    await bridge.ready()
    expect(bridge.state().ready).toBe(true)
    expect(bridge.state().timing.rafInterval).toBeNull()
    const frozen = bridge.renderFrozen()
    expect(frozen.timing.frozenPoseRenderCall?.sampleCount).toBe(1)

    const canvas = host.querySelector('canvas')!
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
    expect(bridge.state().ready).toBe(false)
    expect(state.renderer!.loop).toBeNull()
    const restoredReady = bridge.ready()
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect((await restoredReady).ready).toBe(true)
  })

  it('does not resolve look-dev readiness until queued fish assets finish and are integrated', async () => {
    state.deferFishLoads = true
    window.history.replaceState({}, '', '/?lookdev=1&seed=11')
    anchors([service('pending')])
    controller = createAquarium(host.querySelector('canvas')!, overlay, [service('pending')], false, status)
    const bridge = window.__AQUARIUM_LOOKDEV__!
    const readyPromise = bridge.ready()
    await vi.waitFor(() => expect(state.pendingFishLoadReleases.length).toBeGreaterThan(0))
    expect(bridge.state().ready).toBe(false)
    expect(bridge.state().pendingAssetCount).toBeGreaterThan(0)
    for (const release of state.pendingFishLoadReleases.splice(0)) release()
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    expect((await readyPromise).ready).toBe(true)
    expect(bridge.state().pendingAssetCount).toBe(0)
    expect(bridge.state().unresolvedFishIds).toEqual([])
  })

  it('waits for current mesh navigation before resolving readiness and freezes the post-relocation pose', async () => {
    state.deferMeshNavigation = true
    window.history.replaceState({}, '', '/?lookdev=1&seed=17')
    await start([service('nav-pending')])
    const bridge = window.__AQUARIUM_LOOKDEV__!
    const initial = { ...state.created[0]!.position }
    let readyResolved = false
    const readyPromise = bridge.ready().then(snapshot => { readyResolved = true; return snapshot })
    await vi.waitFor(() => expect(state.pendingMeshNavigationReleases).toHaveLength(1))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(readyResolved).toBe(false)
    expect(bridge.state().ready).toBe(false)

    const blockedInitialPoint = (point: { x: number; y: number; z: number }) =>
      point.x === initial.x && point.y === initial.y && point.z === initial.z
    state.meshNavigationResult = {
      status: 'ready',
      meshNavigation: {
        units: 'meter', spacingM: 0.5,
        budget: { maxLatticeNodes: 4096, maxExpandedNodes: 4096, maxCollisionQueries: 50000, maxNodeVisits: 250000, maxTriangleTests: 2000000 },
        movementBudget: { maxNodeVisits: 4096, maxTriangleTests: 8192 },
        queryCapsule: (start: { x: number; y: number; z: number }) => ({
          status: blockedInitialPoint(start) ? 'blocked' : 'clear',
          work: { nodeVisits: 0, triangleTests: 0 },
        }),
      },
      diagnostics: { islands: [], buildMs: 0 },
    } satisfies import('./reef-mesh-navigation').ReefMeshNavigationResult
    state.pendingMeshNavigationReleases.shift()?.()
    const snapshot = await readyPromise
    expect(snapshot.ready).toBe(true)
    const settledFish = state.created.slice().reverse().find(fish => fish.id === 'nav-pending')!
    const settledPose = { ...settledFish.position }
    expect(settledPose).not.toEqual(initial)
    expect(bridge.state().ready).toBe(true)
    advance()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(settledFish.position).toEqual(settledPose)
  })

  it('blocks on a failed current thumbnail texture and clears that failure when its inhabitant retires', async () => {
    state.failFishLoads = true
    window.history.replaceState({}, '', '/?lookdev=1')
    await start([service('texture-failure')])
    const bridge = window.__AQUARIUM_LOOKDEV__!
    await vi.waitFor(() => expect(state.textures.length).toBeGreaterThan(0))
    const texture = state.textures[0]!
    expect(bridge.state().ready).toBe(false)
    const waiting = bridge.ready()
    texture.error?.(new Error('Fixture texture failure'))
    await expect(waiting).rejects.toThrow(/thumbnail texture failed/i)
    expect(bridge.state().failedAssets.some(key => key.startsWith('thumbnail:'))).toBe(true)
    update([])
    await vi.waitFor(() => expect(bridge.state().ready).toBe(true))
    expect(bridge.state().failedAssets.some(key => key.startsWith('thumbnail:'))).toBe(false)
  })

  it('preserves live roots, motion, routes and clip phase through name/URL edits and reorder', async () => {
    await start()
    const initialPosition = { ...state.created[0].position }, initialQuaternion = meshFor('first').skeleton.bones[0].quaternion.toArray()
    advance()
    const first = state.created[0], second = state.created[1], root = rootFor('first'), mesh = meshFor('first'), player = state.players[0]
    expect(first.speed).toBeGreaterThan(0); expect(first.position).not.toEqual(initialPosition)
    expect(mesh.skeleton.bones[0].quaternion.toArray()).not.toEqual(initialQuaternion)
    const saved = { position: { ...first.position }, speed: first.speed, route: first.route, random: first.random, quaternion: mesh.skeleton.bones[0].quaternion.toArray() }
    const edited = { ...service('first'), name: 'Latest name', url: 'https://new.example.test' }
    update([service('second', 'yellow-tang'), edited])
    expect(state.created).toHaveLength(2); expect(rootFor('first')).toBe(root); expect(state.players).toHaveLength(2); expect(state.players[0]).toBe(player); expect(player.dispose).not.toHaveBeenCalled()
    expect(first.position).toEqual(saved.position); expect(first.speed).toBe(saved.speed); expect(first.route).toBe(saved.route); expect(first.random).toBe(saved.random)
    expect(mesh.skeleton.bones[0].quaternion.toArray()).toEqual(saved.quaternion)
    expect(first.extensions.dispose).not.toHaveBeenCalled(); expect(second.extensions.dispose).not.toHaveBeenCalled()
    const anchor = overlay.querySelector<HTMLAnchorElement>('[data-service-id="first"]')!
    expect(anchor.href).toBe(edited.url + '/'); expect(anchor.title).toContain('Latest name'); expect(anchor.getAttribute('aria-label')).toContain('Latest name')
  })
  it('uses VSM soft shadows, not the removed PCFSoftShadowMap (AQ-70.4 AC #3)', async () => {
    await start()
    const renderer = state.renderer as unknown as { shadowMap: { enabled: boolean; type: number } }
    expect(renderer.shadowMap.enabled).toBe(true)
    expect(renderer.shadowMap.type).toBe(THREE.VSMShadowMap)
    expect(renderer.shadowMap.type).not.toBe(THREE.PCFSoftShadowMap)
    const key = state.renderer!.scene!.children.find(object => object instanceof THREE.DirectionalLight && object.castShadow) as THREE.DirectionalLight
    expect(key.shadow.radius).toBe(15)
    expect(key.shadow.blurSamples).toBe(12)
  })
  it('keeps the WebGPU shadow map live through overload and recovery without extra scene draws', async () => {
    vi.stubGlobal('devicePixelRatio', 2)
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const render = vi.fn((scene: THREE.Scene, camera: THREE.Camera, _time: number, _raymarch: boolean) =>
      renderer.render(scene, camera))
    const gpu = {
      renderer, environment: () => undefined, prepare: vi.fn(), capture: vi.fn(), particles: vi.fn(),
      getBufferSizes: vi.fn(), setFishShadows: vi.fn(), dispose: vi.fn(), render,
    } as unknown as ReefWebGPU
    controller = createAquarium(host.querySelector('canvas')!, overlay, [], false, status,
      undefined, undefined, undefined, true, gpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    const key = state.renderer!.scene!.children.find((o): o is THREE.DirectionalLight =>
      o instanceof THREE.DirectionalLight && o.castShadow)!
    expect(key.shadow.autoUpdate).toBe(false)
    const tick = state.renderer!.loop!
    const resize = vi.spyOn(renderer, 'setSize')
    const ratio = vi.spyOn(renderer, 'setPixelRatio')
    expect(render.mock.calls[0][3]).toBe(false) // Warm the cheap output pass during loading.
    let now = 0
    tick(now)
    function advanceFrames(count: number, interval: number) {
      render.mockClear()
      let updates = 0
      for (let i = 0; i < count; i++) {
        key.shadow.needsUpdate = false // Three consumes this flag during the draw.
        tick(now += interval)
        if (key.shadow.needsUpdate) updates++
      }
      expect(render).toHaveBeenCalledTimes(count)
      return updates
    }

    expect(advanceFrames(12, 30)).toBe(4)
    expect(render.mock.lastCall![3]).toBe(true)
    advanceFrames(160, 30)
    expect(renderer.getPixelRatio()).toBe(1)
    expect(render.mock.lastCall![3]).toBe(false)
    expect(advanceFrames(12, 30)).toBe(4)
    advanceFrames(180, 30)
    expect(window.__AQUARIUM_PERF__!.qualityTier).toBe('low')
    expect(key.castShadow).toBe(true)
    expect(advanceFrames(12, 30)).toBe(2)
    // Stay sticky on Low during the 30 s step-up hold (450 frames at 60 Hz ≈ 7.5 s).
    advanceFrames(450, 1000 / 60)
    expect(window.__AQUARIUM_PERF__!.qualityTier).toBe('low')
    expect(key.castShadow).toBe(true)
    // Once >= 30 s has elapsed (1,900 frames total ≈ 31.7 s), recover to Balanced.
    advanceFrames(1450, 1000 / 60)
    expect(window.__AQUARIUM_PERF__!.qualityTier).toBe('balanced')
    expect(key.castShadow).toBe(true)
    expect(advanceFrames(12, 1000 / 60)).toBe(4)
    expect(ratio.mock.calls).toEqual([[1]])
    advanceFrames(1900, 1000 / 60)
    expect(window.__AQUARIUM_PERF__!.qualityTier).toBe('high')
    expect(render.mock.lastCall![3]).toBe(true)
    expect(ratio.mock.calls).toEqual([[1], [1.5]])
    expect(resize).not.toHaveBeenCalled()
  })
  it('drives reactive WebGPU clam breathing/flinch with tap raycast, Pause, reduced-motion freeze, and ?clamDemo while leaving WebGL unchanged (AQ-173)', async () => {
    let reducedMotion = false
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return reducedMotion },
      addEventListener() {},
      removeEventListener() {},
    }))
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1440, 900))
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    let activeCamera: THREE.Camera | undefined
    const render = vi.fn((scene: THREE.Scene, camera: THREE.Camera) => {
      activeCamera = camera
      renderer.render(scene, camera)
    })
    const setClamReaction = vi.fn()
    const gpu = {
      renderer, environment: () => undefined, prepare: vi.fn(), capture: vi.fn(), particles: vi.fn(),
      getBufferSizes: vi.fn(), setFishShadows: vi.fn(), setClamReaction, dispose: vi.fn(), render,
    } as unknown as ReefWebGPU

    controller = createAquarium(canvas, overlay, [], false, status,
      undefined, undefined, undefined, true, gpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    const tick = state.renderer!.loop!
    let now = 0
    tick(now)
    for (let i = 0; i < 6; i++) tick(now += 1000 / 60)

    const breathing = controller.getClamReactionState!()!
    expect(breathing.phase).toBe('relaxed')
    expect(breathing.retract).toBe(0)
    expect(breathing.breathTime).toBeGreaterThan(0.05)
    expect(setClamReaction).toHaveBeenCalled()

    // Project the mounted Tridacna clam center to screen pixels and verify direct tap triggers a flinch,
    // while tapping empty upper-left water returns false.
    const clamRoot = state.renderer!.scene!.getObjectByName('reef_fresh_mount_coral_17_tridacna_clam_rightfront')!
    expect(clamRoot).toBeDefined()
    clamRoot.updateWorldMatrix(true, true)
    const clamBox = new THREE.Box3().setFromObject(clamRoot)
    const clamPoint = clamBox.getCenter(new THREE.Vector3()).project(activeCamera!)
    const clamScreenX = (clamPoint.x * 0.5 + 0.5) * 1440
    const clamScreenY = (-clamPoint.y * 0.5 + 0.5) * 900

    expect(controller.tapClamAt!(120, 120)).toBe(false)
    expect(controller.tapClamAt!(clamScreenX, clamScreenY)).toBe(true)
    for (let i = 0; i < 7; i++) tick(now += 1000 / 60)
    const midFlinch = controller.getClamReactionState!()!
    expect(midFlinch.phase).toBe('retracting')
    expect(midFlinch.retract).toBeGreaterThan(0.75)

    // Live prefers-reduced-motion toggle freezes breathTime and retract cleanly without catch-up.
    reducedMotion = true
    for (let i = 0; i < 6; i++) tick(now += 1000 / 60)
    const frozenReduced = controller.getClamReactionState!()!
    expect(frozenReduced).toEqual(midFlinch)
    expect(controller.triggerClamFlinch!()).toBe(false)
    expect(controller.tapClamAt!(clamScreenX, clamScreenY)).toBe(false)

    // Pause freezes identically and pushes the exact frozen values to WebGPU.
    reducedMotion = false
    controller.update([], true)
    const frozenPaused = controller.getClamReactionState!()!
    expect(frozenPaused).toEqual(frozenReduced)
    expect(controller.triggerClamFlinch!()).toBe(false)
    expect(controller.tapClamAt!(clamScreenX, clamScreenY)).toBe(false)
    const [lastRetract, lastBreath] = setClamReaction.mock.lastCall!
    expect(lastRetract).toBeCloseTo(frozenPaused.retract, 6)
    expect(lastBreath).toBeCloseTo(frozenPaused.breathTime, 6)

    // Verify ?clamDemo=retracted locks WebGPU clam to full retraction for look-dev close-ups.
    controller.dispose()
    window.history.replaceState({}, '', '/?clamDemo=retracted')
    setClamReaction.mockClear()
    controller = createAquarium(canvas, overlay, [], false, status,
      undefined, undefined, undefined, true, gpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    expect(controller.getClamReactionState!()!.retract).toBe(1)
    expect(controller.getClamReactionState!()!.breathTime).toBe(0)
    expect(setClamReaction.mock.lastCall).toEqual([1, 0])

    // Dispose and verify WebGL controller keeps clam reaction completely inert.
    controller.dispose()
    window.history.replaceState({}, '', '/')
    await start()
    expect(controller!.getClamReactionState!()).toBeUndefined()
    expect(controller!.triggerClamFlinch!()).toBe(false)
    expect(controller!.tapClamAt!(clamScreenX, clamScreenY)).toBe(false)
  })
  it('reduces WebGL render cost after sustained slow animation frames', async () => {
    vi.stubGlobal('devicePixelRatio', 2)
    await start()
    const renderer = state.renderer!
    const tick = renderer.loop!
    tick(0)
    tick(30)
    const keyLight = renderer.scene!.children.find(object => object instanceof THREE.DirectionalLight && object.castShadow)!
    const shaftPlane = renderer.scene!.children.find((object): object is THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> =>
      object instanceof THREE.Mesh && object.material instanceof THREE.ShaderMaterial && 'uShaftAlpha' in object.material.uniforms)!
    const highShaftAlpha = shaftPlane.material.uniforms.uShaftAlpha.value
    expect(highShaftAlpha).toBeGreaterThan(0)
    expect(renderer.pixelRatio).toBe(1.5)
    expect(keyLight.castShadow).toBe(true)

    for (let frame = 2; frame <= 80; frame++) tick(frame * 30)
    expect(renderer.pixelRatio).toBe(1.5)
    for (let frame = 81; frame <= 160; frame++) tick(frame * 30)
    expect(renderer.pixelRatio).toBe(1)
    expect(keyLight.castShadow).toBe(true)
    expect(shaftPlane.visible).toBe(true)
    expect(shaftPlane.material.uniforms.uShaftAlpha.value).toBe(highShaftAlpha)

    for (let frame = 161; frame <= 360; frame++) tick(frame * 30)
    expect(renderer.pixelRatio).toBe(1)
    expect(keyLight.castShadow).toBe(false)
    expect(shaftPlane.material.uniforms.uShaftAlpha.value).toBe(highShaftAlpha * 0.5)
  })
  it('renders motes and bubbles as soft round sprites, not hard squares (AQ-43 visual-check fix)', async () => {
    await start()
    const points: THREE.Points[] = []
    state.renderer!.scene!.traverse(object => { if (object instanceof THREE.Points) points.push(object) })
    expect(points).toHaveLength(3)
    const bySize = new Map(points.map(point => {
      const material = point.material as THREE.PointsMaterial
      return [material.size, { point, material }] as const
    }))
    const foreground = bySize.get(0.02)!
    const background = bySize.get(0.03)!
    const bubbles = bySize.get(0.06)!
    // Counts, sizes and opacities are unchanged by the sprite fix.
    expect((foreground.point.geometry.getAttribute('position') as THREE.BufferAttribute).count).toBe(16)
    expect((background.point.geometry.getAttribute('position') as THREE.BufferAttribute).count).toBe(32)
    expect((bubbles.point.geometry.getAttribute('position') as THREE.BufferAttribute).count).toBe(32)
    expect(foreground.material.opacity).toBe(0.2)
    expect(background.material.opacity).toBe(0.34)
    expect(bubbles.material.opacity).toBe(0.6)
    // Every system carries a generated round sprite map and discards
    // fully-transparent corners, so no point renders as a hard square.
    for (const { material } of [foreground, background, bubbles]) {
      expect(material.map).toBeInstanceOf(THREE.DataTexture)
      expect(material.alphaTest).toBeGreaterThan(0)
    }
    // Motes are soft discs (solid centre); bubbles are hollow rings.
    const moteMap = foreground.material.map as THREE.DataTexture
    const bubbleMap = bubbles.material.map as THREE.DataTexture
    expect(spriteAlphaAt(moteMap, 0, 0)).toBe(255)
    expect(spriteAlphaAt(bubbleMap, 0, 0)).toBeLessThan(10)
    expect(spriteAlphaAt(bubbleMap, 0.68, 0)).toBeGreaterThan(200)
  })
  it('keeps the depth-haze and shaft planes tall enough that no plane edge crosses the water (visual band)', async () => {
    await start()
    const planes: THREE.Mesh[] = []
    state.renderer!.scene!.traverse(object => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.ShaderMaterial) {
        const uniforms = object.material.uniforms as Record<string, { value: unknown } | undefined>
        if (uniforms.uHazeAlpha || uniforms.uShaftAlpha) planes.push(object)
      }
    })
    expect(planes).toHaveLength(2)
    for (const plane of planes) {
      const height = (plane.geometry as THREE.PlaneGeometry).parameters.height
      const top = plane.position.y + height / 2
      // The overview frame tops out near y 4.8 at the haze depth; a plane
      // top inside the frame reads as a hard horizontal band across the tank.
      expect(top).toBeGreaterThan(4.8)
    }
  })
  it('initializes the fish heading and first extension snapshot with the same seeded yaw', async () => {
    const snapshots: FishExtensionSnapshot[] = []
    const capture = {
      kind: 'behavior' as const,
      id: 'capture-initial-yaw',
      create(snapshot: FishExtensionSnapshot) { snapshots.push(snapshot); return { step: () => [] } },
    }
    const extensions: FishExtensionConfig = { defaults: { [capture.id]: { operation: 'add', extension: capture } } }
    await start([service('heading', 'yellow-tang')], extensions)
    // One snapshot: the service fish only — the display sailfin no longer
    // spawns by default (Ryan 2026-11-09: "take it out of the tank").
    expect(snapshots).toHaveLength(1)
    expect(state.created[0].yaw).toBe(snapshots[0].yaw)
    expect(state.created[0].yaw).toBeGreaterThanOrEqual(0)
    expect(state.created[0].yaw).toBeLessThan(2 * Math.PI)
    expect(snapshots[0].position).toEqual(state.created[0].position)
  })
  it('adds only the new fish and removes/replaces only the targeted private resources', async () => {
    await start(); advance()
    const first = state.created[0], firstRoot = rootFor('first'), second = state.created[1], secondMesh = meshFor('second')
    const firstPose = { ...first.position }, firstSpeed = first.speed, firstRoute = first.route
    const skeletonDispose = vi.spyOn(secondMesh.skeleton, 'dispose'), sharedGeometryDispose = vi.spyOn(secondMesh.geometry, 'dispose')
    update([service('first'), service('second', 'yellow-tang'), service('third', 'royal-gramma')])
    expect(state.created).toHaveLength(3); expect(rootFor('first')).toBe(firstRoot); expect(first.extensions.dispose).not.toHaveBeenCalled()
    expect(first.position).toEqual(firstPose); expect(first.speed).toBe(firstSpeed); expect(first.route).toBe(firstRoute)
    update([service('first'), service('third', 'royal-gramma')])
    expect(second.extensions.dispose).toHaveBeenCalledTimes(1); expect(state.players[1].dispose).toHaveBeenCalledTimes(1); expect(state.players[0].dispose).not.toHaveBeenCalled(); expect(skeletonDispose).toHaveBeenCalledTimes(1); expect(sharedGeometryDispose).not.toHaveBeenCalled()
    expect(rootFor('second')).toBeUndefined(); expect(rootFor('first')).toBe(firstRoot)
    update([service('first', 'blue-tang'), service('third', 'royal-gramma')])
    expect(first.extensions.dispose).toHaveBeenCalledTimes(1); expect(rootFor('first')).not.toBe(firstRoot); expect(state.created).toHaveLength(4)
  }, 15000) // AQ-90: async GLB start() exceeds the 5 s default under full-suite load; passes in isolation.
  it('retains prior fish on a true no-fit update and reuses them when configuration fits again', async () => {
    await start(); advance(); const prior = state.created[0], root = rootFor('first'), pose = { ...prior.position }
    state.blockedSpawn = true; update([service('first'), service('second', 'yellow-tang'), service('new')])
    expect(status).toHaveBeenLastCalledWith('failed'); expect(state.renderer!.loop).toBeNull(); expect(state.created).toHaveLength(2)
    expect(rootFor('first')).toBe(root); expect(prior.position).toEqual(pose); expect(prior.extensions.dispose).not.toHaveBeenCalled()
    state.blockedSpawn = false; update([service('first'), service('second', 'yellow-tang')])
    expect(status).toHaveBeenLastCalledWith('ready'); expect(state.renderer!.loop).not.toBeNull(); expect(rootFor('first')).toBe(root); expect(state.created).toHaveLength(2)
  })
  it('cleans newly created entries on a later creation error without retiring surviving fish', async () => {
    await start(); const root = rootFor('first'); state.throwCreateForId = 'bad'
    let newSkeletonDispose: ReturnType<typeof vi.fn> | undefined, sharedGeometryDispose: ReturnType<typeof vi.fn> | undefined
    state.beforeCreateFailure = () => {
      const mesh = meshFor('new')
      newSkeletonDispose = vi.spyOn(mesh.skeleton, 'dispose'); sharedGeometryDispose = vi.spyOn(mesh.geometry, 'dispose')
    }
    update([service('first'), service('new'), service('bad')])
    expect(status).toHaveBeenLastCalledWith('failed'); expect(rootFor('first')).toBe(root); expect(rootFor('new')).toBeUndefined()
    expect(state.created[0].extensions.dispose).not.toHaveBeenCalled(); expect(state.created[2].extensions.dispose).toHaveBeenCalledTimes(1)
    expect(state.players[2].dispose).toHaveBeenCalledTimes(1); expect(newSkeletonDispose).toHaveBeenCalledTimes(1); expect(sharedGeometryDispose).not.toHaveBeenCalled()
    state.throwCreateForId = ''; update([service('first')]); expect(status).toHaveBeenLastCalledWith('ready'); expect(rootFor('first')).toBe(root)
  })
  it('refreshes a focused native anchor without changing its focus or error fallback semantics', async () => {
    await start([service('first')])
    const anchor = overlay.querySelector<HTMLAnchorElement>('a')!; anchor.focus()
    const item = { service: service('first'), anchor, fallback: true, artworkUnavailable: true }
    refreshFishLink(item, { ...service('first'), name: 'Focused latest', url: 'https://focus.example.test' }, anchor)
    expect(document.activeElement).toBe(anchor); expect(anchor.href).toBe('https://focus.example.test/')
    expect(anchor.dataset.artworkError).toBe('true'); expect(anchor.getAttribute('aria-label')).toContain('Focused latest')
    expect(anchor.title).toContain('thumbnail unavailable')
  })
  it('ignores old artwork callbacks while a no-fit replacement retains its resources', async () => {
    await start([service('art', 'artwork-fixture')]); const pending = state.textures[0]
    state.blockedSpawn = true
    const next = { ...service('art', 'ocellaris-clownfish'), name: 'Replacement', url: 'https://replacement.example.test' }
    update([next]); expect(status).toHaveBeenLastCalledWith('failed')
    const anchor = overlay.querySelector<HTMLAnchorElement>('a')!, title = anchor.title
    pending.error?.(Error('old species failed')); pending.load?.()
    expect(anchor.title).toBe(title); expect(anchor.href).toBe(next.url + '/'); expect(anchor.hasAttribute('data-artwork-error')).toBe(false)
    expect(pending.texture.dispose).not.toHaveBeenCalled()
    state.blockedSpawn = false; update([{ ...next, name: 'Fitting replacement' }])
    expect(status).toHaveBeenLastCalledWith('ready'); expect(pending.texture.dispose).toHaveBeenCalledTimes(1)
  })
  it.each([
    { id: 'wrasse', species: 'mccoskers-flasher-wrasse', yaw: Math.PI, previewWidth: 0.28, paused: false },
    { id: 'angel', species: 'flame-angelfish', yaw: Math.PI / 6, previewWidth: 0.64, paused: true },
    { id: 'anthias', species: 'lyretail-anthias', yaw: -Math.PI / 6, previewWidth: -0.64, paused: false },
    { id: 'goby', species: 'yellow-watchman-goby', yaw: 0, previewWidth: 0.28, paused: true },
    { id: 'clown', species: 'ocellaris-clownfish', yaw: -Math.PI / 2, previewWidth: -1, paused: false },
  ])('discards the signed preview width on the loaded $species through a turn', async ({ id, species, yaw, previewWidth, paused }) => {
    const services = [service('one', 'blue-tang'), service('two', 'yellow-tang'),
      service('three', 'royal-gramma'), service(id, species)]
    await start(services)
    const fish = state.created.find(f => f.id === id)!
    const root = rootFor(id)
    fish.yaw = yaw
    controller.update(services, true)
    expect(meshFor(id)).toBeUndefined()
    expect(root.scale.x).toBeCloseTo(previewWidth)
    if (!paused) controller.update(services, false)
    await vi.waitFor(() => expect(meshFor(id)).toBeDefined())
    expect(rootFor(id)).toBe(root)
    expect(root.scale.toArray()).toEqual([1, 1, 1])
    expect(fish.yaw).toBe(yaw)
    expect(meshFor(id).userData.serviceId).toBe(id)
    for (const heading of [-Math.PI / 2, -0.4, 0, Math.PI / 2, Math.PI]) {
      fish.yaw = heading
      controller.update(services, true)
      expect(root.rotation.y).toBeCloseTo(heading)
      expect(root.matrixWorld.determinant()).toBeCloseTo(1)
    }
  })
  it('lazy-loads species beyond the first three and swaps sprites to GLBs in place (AQ-76 AC #2)', async () => {
    const services = [service('one', 'ocellaris-clownfish'), service('two', 'yellow-tang'), service('three', 'royal-gramma'), service('four', 'blue-tang'), service('five', 'firefish')]
    await start(services)
    // Drive the animation loop so the ~0.24 s label cadence re-pumps the
    // lazy queue (the idle-callback pump alone is timing-dependent).
    for (let i = 0; i < 6; i++) advance()
    // Phase 0 blocks first paint on the first 3 configured species only:
    // the 4th and 5th start as thumbnail sprites, links already clickable.
    const rootFour = rootFor('four'), rootFive = rootFor('five')
    expect(rootFour).toBeDefined(); expect(rootFive).toBeDefined()
    expect(meshFor('four')).toBeUndefined(); expect(meshFor('five')).toBeUndefined()
    expect(overlay.querySelector<HTMLAnchorElement>('[data-service-id="four"]')!.title).toContain('artwork preview')
    // The background queue swaps each sprite to its GLB in place: same root
    // and motion, no new inhabitant, and the preview suffix drops.
    await vi.waitFor(() => expect(meshFor('four')).toBeDefined())
    await vi.waitFor(() => expect(meshFor('five')).toBeDefined())
    expect(rootFor('four')).toBe(rootFour); expect(rootFor('five')).toBe(rootFive)
    expect(state.created).toHaveLength(5)
    expect(overlay.querySelector<HTMLAnchorElement>('[data-service-id="four"]')!.title).not.toContain('artwork preview')
  }, 15000)
  it('starts background loads from the latest roster when settings arrive before the first paint', async () => {
    const initial = [service('first')]
    state.deferFishLoads = true
    anchors(initial)
    controller = createAquarium(host.querySelector('canvas')!, overlay, initial, false, status)
    await vi.waitFor(() => expect(state.pendingFishLoadReleases).toHaveLength(1))
    const loads = vi.spyOn(GLTFLoader.prototype, 'loadAsync')
    update([...initial, service('removed', 'firefish')])
    update([...initial, service('added', 'blue-tang')])
    state.deferFishLoads = false
    state.pendingFishLoadReleases.shift()!()
    await vi.waitFor(() => expect(meshFor('added')).toBeDefined())
    expect(rootFor('removed')).toBeUndefined()
    expect(loads.mock.calls.filter(([url]) => url.includes('firefish'))).toHaveLength(0)
    expect(loads.mock.calls.filter(([url]) => url.includes('blue-tang'))).toHaveLength(1)
  })

  it('shares an in-flight model and leaves the other background slot free for a new species', async () => {
    const base = [service('first'), service('second', 'yellow-tang'), service('third', 'royal-gramma')]
    await start(base)
    const loads = vi.spyOn(GLTFLoader.prototype, 'loadAsync')
    state.deferFishLoads = true
    const tang = service('tang', 'blue-tang')
    update([...base, tang])
    await vi.waitFor(() => expect(state.pendingFishLoadReleases).toHaveLength(1))
    const original = rootFor('tang')
    update([...base, tang, service('twin', 'blue-tang'), service('dart', 'firefish')])
    await vi.waitFor(() => expect(state.pendingFishLoadReleases).toHaveLength(2))
    expect(loads.mock.calls.map(([url]) => url.split('/').pop())).toEqual(['blue-tang.glb', 'firefish.glb'])
    const [releaseTang, releaseFirefish] = state.pendingFishLoadReleases.splice(0)
    releaseFirefish!()
    await vi.waitFor(() => expect(meshFor('dart')).toBeDefined())
    expect(meshFor('tang')).toBeUndefined()
    releaseTang!()
    await vi.waitFor(() => expect(meshFor('twin')).toBeDefined())
    expect(rootFor('tang')).toBe(original)
    expect(meshFor('tang')).toBeDefined()
    expect(meshFor('twin')).not.toBe(meshFor('tang'))
    expect(loads).toHaveBeenCalledTimes(2)
  })

  it('reuses a pending species when a service is removed and another takes its place', async () => {
    window.history.replaceState({}, '', '/?lookdev=1&seed=11')
    const base = [service('first')]
    await start(base)
    const bridge = window.__AQUARIUM_LOOKDEV__!
    await bridge.ready()
    const loads = vi.spyOn(GLTFLoader.prototype, 'loadAsync')
    state.deferFishLoads = true
    update([...base, service('old', 'blue-tang')])
    await vi.waitFor(() => expect(state.pendingFishLoadReleases).toHaveLength(1))
    update(base)
    update([...base, service('new', 'blue-tang')])
    for (const texture of state.textures) texture.load?.()
    expect(bridge.state().ready).toBe(false)
    expect(bridge.state().pendingAssetCount).toBe(1)
    state.pendingFishLoadReleases.shift()!()
    await vi.waitFor(() => expect(bridge.state().ready).toBe(true))
    expect((await bridge.ready()).unresolvedFishIds).toEqual([])
    expect(loads).toHaveBeenCalledTimes(1)
    expect(rootFor('old')).toBeUndefined()
    expect(meshFor('new').userData.serviceId).toBe('new')
  })

  it('releases a failed background slot for a later retry without losing the service link', async () => {
    const base = [service('first')]
    await start(base)
    const loads = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValueOnce(new Error('decode failed'))
    const tang = service('retry', 'blue-tang')
    update([...base, tang])
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('keeping thumbnail'), 'blue-tang', expect.any(Error)))
    const anchor = overlay.querySelector<HTMLAnchorElement>('[data-service-id="retry"]')!
    expect(anchor.href).toBe(tang.url + '/')
    expect(anchor.title).toContain('artwork preview')
    update([...base, { ...tang, name: 'Renamed' }])
    await vi.waitFor(() => expect(meshFor('retry')).toBeDefined())
    expect(anchor.title).toContain('Renamed')
    expect(anchor.title).not.toContain('artwork preview')
    expect(loads).toHaveBeenCalledTimes(2)
  })

  it('uses current metadata for delayed artwork failure and ignores callbacks from a removed generation', async () => {
    await start([service('art', 'artwork-fixture')]); const old = state.textures[0]
    update([{ ...service('art', 'artwork-fixture'), name: 'Renamed artwork', url: 'https://renamed.example.test' }])
    old.error?.(Error('blocked image'))
    const anchor = overlay.querySelector<HTMLAnchorElement>('a')!
    expect(anchor.title).toContain('Renamed artwork'); expect(anchor.getAttribute('aria-label')).toContain('thumbnail unavailable'); expect(anchor.href).toBe('https://renamed.example.test/')
    update([]); expect(old.texture.dispose).toHaveBeenCalledTimes(1)
    update([service('art', 'artwork-fixture')]); const replacement = overlay.querySelector<HTMLAnchorElement>('a')!
    old.error?.(Error('late stale error')); old.load?.()
    expect(replacement.hasAttribute('data-artwork-error')).toBe(false); expect(replacement.title).not.toContain('unavailable')
    expect(old.texture.dispose).toHaveBeenCalledTimes(1)
  })
})


describe('camera zoom (AQ-62)', () => {
  // advance() replays timestamps 0 and 50, so the frame clock yields steps
  // only on the first call. Drive the mocked loop with increasing
  // timestamps here so camera smoothing actually runs.
  let now = 1000
  // 100 ms per frame = 6 simulation steps, so the camera damps ~45% of the
  // remaining distance each frame and settles in about a dozen frames.
  function tickFrames(count: number) {
    for (let i = 0; i < count; i++) { now += 100; state.renderer!.loop?.(now) }
  }
  function settle() { tickFrames(12) }

  it('starts at the full-tank overview and is not zoomed', async () => {
    await start()
    expect(controller.isZoomed()).toBe(false)
    expect(controller.getCameraZoom().distance).toBe(DEFAULT_CAMERA_DISTANCE_M)
    expect(controller.getCameraZoom().targetX).toBe(0)
  })

  it('zooms in and out in steps, clamps at the limits, and resets', async () => {
    await start()
    expect(controller.zoomIn()).toBe(true)
    expect(controller.isZoomed()).toBe(true)
    settle()
    expect(controller.getCameraZoom().distance).toBeCloseTo(DEFAULT_CAMERA_DISTANCE_M / 1.35, 2)
    expect(controller.zoomOut()).toBe(false)
    expect(controller.isZoomed()).toBe(false)
    settle()
    expect(controller.getCameraZoom().distance).toBeCloseTo(DEFAULT_CAMERA_DISTANCE_M, 2)
    // Repeated zoom-ins stop at the closest distance, never inside the reef.
    for (let i = 0; i < 10; i++) controller.zoomIn()
    settle()
    expect(controller.getCameraZoom().distance).toBeCloseTo(4.5, 2)
    expect(controller.resetZoom()).toBe(false)
    expect(controller.isZoomed()).toBe(false)
  }, 30000) // AQ-70.3 drive-by, same root cause as the AQ-90 15 s raise:
  // async GLB start() under full-suite load. This test takes ~14.2 s on
  // the clean base (94% of 15 s); the added budget-test worker tips it
  // over. The test itself is synchronous once start() returns; no test
  // logic changed.

  it('zooms to a named focal area and back to the overview', async () => {
    await start()
    expect(controller.zoomToFocalArea('left-reef')).toBe(true)
    settle()
    const zoomed = controller.getCameraZoom()
    const expectedLeft = zoomStateForFocalArea('left-reef')!
    expect(zoomed.targetX).toBeCloseTo(expectedLeft.targetX, 2)
    expect(zoomed.distance).toBeCloseTo(expectedLeft.distance, 2)
    expect(controller.zoomToFocalArea('overview')).toBe(false)
    expect(controller.isZoomed()).toBe(false)
    expect(controller.zoomToFocalArea('not-a-reef' as never)).toBe(false)
  }, 15000)

  it('smoothly interpolates toward the desired state on following frames', async () => {
    await start()
    controller.zoomIn()
    // The first frame primes the frame clock with 0 steps; the second moves
    // the rendered camera part-way, not all the way.
    tickFrames(2)
    const mid = controller.getCameraZoom().distance
    expect(mid).toBeGreaterThan(DEFAULT_CAMERA_DISTANCE_M / 1.35)
    expect(mid).toBeLessThan(DEFAULT_CAMERA_DISTANCE_M)
    settle()
    expect(controller.getCameraZoom().distance).toBeCloseTo(DEFAULT_CAMERA_DISTANCE_M / 1.35, 2)
  }, 15000)

  it('snaps instantly under prefers-reduced-motion (AQ-62 AC #5)', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    await start()
    controller.zoomIn()
    // No frames advanced: a reduced-motion camera is already at the target.
    expect(controller.getCameraZoom().distance).toBeCloseTo(DEFAULT_CAMERA_DISTANCE_M / 1.35, 2)
  })

  it('wheel zoom targets the point under the cursor', async () => {
    await start()
    const section = host
    // Cursor at the left reef (x = 25% across, y = 60% down the 1440x900 view).
    // happy-dom's WheelEvent drops clientX/clientY, so dispatch a MouseEvent
    // typed as a wheel event with deltaY attached; real browsers populate
    // all three fields on WheelEvent.
    const wheel = new MouseEvent('wheel', { clientX: 360, clientY: 540, bubbles: true, cancelable: true }) as WheelEvent
    Object.defineProperty(wheel, 'deltaY', { value: -240 })
    section.dispatchEvent(wheel)
    expect(controller.isZoomed()).toBe(true)
    settle()
    const zoomed = controller.getCameraZoom()
    expect(zoomed.targetX).toBeLessThan(0)
    expect(zoomed.distance).toBeLessThan(9)
  }, 15000)

  it('dragging while zoomed pans the focal target without moving fish links', async () => {
    await start()
    controller.zoomToFocalArea('left-reef')
    settle()
    const before = controller.getCameraZoom()
    const section = host
    const down = new PointerEvent('pointerdown', { pointerId: 1, clientX: 700, clientY: 400, bubbles: true })
    const move = new PointerEvent('pointermove', { pointerId: 1, clientX: 800, clientY: 400, bubbles: true })
    const up = new PointerEvent('pointerup', { pointerId: 1, clientX: 800, clientY: 400, bubbles: true })
    section.dispatchEvent(down)
    section.dispatchEvent(move)
    section.dispatchEvent(up)
    settle()
    const after = controller.getCameraZoom()
    // Dragging right pans the view right: the focal target moves left.
    expect(after.targetX).toBeLessThan(before.targetX)
    expect(after.distance).toBeCloseTo(before.distance, 1)
  }, 15000)

  it('dragging at the overview does nothing', async () => {
    await start()
    const section = host
    section.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 700, clientY: 400, bubbles: true }))
    section.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 900, clientY: 400, bubbles: true }))
    section.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 900, clientY: 400, bubbles: true }))
    expect(controller.isZoomed()).toBe(false)
  })

  it('tracks a swimming fish live with clamped follow-cam, reports live behavior activity, and releases cleanly on pan/zoom-out/stop/remove (AQ-178)', async () => {
    const initial = [
      service('scout', 'blue-tang'),
      service('clown', 'ocellaris-clownfish'),
    ]
    await start(initial)
    const events: Array<{ followingServiceId?: string; focusedServiceId?: string; zoomed: boolean; reason: string }> = []
    controller.setCameraFollowListener?.(event => events.push(event))

    expect(controller.followServiceFish?.('missing')).toBe(false)
    expect(controller.followServiceFish?.('scout')).toBe(true)
    expect(controller.getFollowingServiceId?.()).toBe('scout')
    expect(controller.getFocusedServiceId?.()).toBe('scout')
    expect(events.at(-1)).toMatchObject({ followingServiceId: 'scout', zoomed: true, reason: 'follow' })

    const liveScout = state.created.find(item => item.id === 'scout')!
    liveScout.position = { x: -1.4, y: 0.3, z: -0.6 }
    settle()
    const firstZoom = controller.getCameraZoom()
    expect(firstZoom.targetX).toBeCloseTo(liveScout.position.x, 1)
    expect(firstZoom.targetZ + firstZoom.distance).toBeGreaterThanOrEqual(MIN_CAMERA_POSITION_Z_M)

    // Move the fish smoothly to the opposite flank near the rear wall and verify follow-cam tracks & clamps safely.
    liveScout.position = { x: 4.5, y: 2.2, z: -3.5 }
    settle()
    const trackedZoom = controller.getCameraZoom()
    expect(trackedZoom.targetX).toBeGreaterThan(firstZoom.targetX)
    expect(trackedZoom.targetX).toBeLessThanOrEqual(FOCAL_TARGET_BOUNDS.x.max)
    expect(trackedZoom.targetY).toBeLessThanOrEqual(FOCAL_TARGET_BOUNDS.y.max)
    expect(trackedZoom.targetZ).toBeGreaterThanOrEqual(FOCAL_TARGET_BOUNDS.z.min)
    expect(trackedZoom.targetZ + trackedZoom.distance).toBeGreaterThanOrEqual(MIN_CAMERA_POSITION_Z_M)

    // Inspection info exposes live human-readable activity for both species.
    const scoutInfo = controller.getFishInspectionInfo?.('scout')
    const clownInfo = controller.getFishInspectionInfo?.('clown')
    expect(scoutInfo).toMatchObject({ serviceId: 'scout', speciesId: 'blue-tang', following: true, presentInTank: true, eaten: false })
    expect(clownInfo).toMatchObject({ serviceId: 'clown', speciesId: 'ocellaris-clownfish', activity: 'Hosting', following: false, presentInTank: true, eaten: false })

    // Manual pan/drag cleanly releases follow-tracking without snapping back to the fish.
    const beforePanX = controller.getCameraZoom().targetX
    host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 700, clientY: 400, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 820, clientY: 400, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 820, clientY: 400, bubbles: true }))
    expect(controller.getFollowingServiceId?.()).toBeUndefined()
    expect(events.at(-1)).toMatchObject({ followingServiceId: undefined, zoomed: true, reason: 'pan' })
    settle()
    expect(controller.getCameraZoom().targetX).toBeLessThan(beforePanX)

    // Re-lock follow, then wheel zoom-out to overview releases follow cleanly and restores overview.
    expect(controller.followServiceFish?.('scout')).toBe(true)
    const wheelOut = new MouseEvent('wheel', { clientX: 720, clientY: 450, bubbles: true, cancelable: true }) as WheelEvent
    Object.defineProperty(wheelOut, 'deltaY', { value: 1200 })
    host.dispatchEvent(wheelOut)
    expect(controller.getFollowingServiceId?.()).toBeUndefined()
    expect(controller.isZoomed()).toBe(false)
    expect(events.at(-1)).toMatchObject({ followingServiceId: undefined, zoomed: false, reason: 'zoom-out' })

    // stopFollowingFish releases follow while staying zoomed; removing the service also releases follow.
    expect(controller.followServiceFish?.('clown')).toBe(true)
    controller.stopFollowingFish?.()
    expect(controller.getFollowingServiceId?.()).toBeUndefined()
    expect(controller.isZoomed()).toBe(true)
    expect(events.at(-1)).toMatchObject({ followingServiceId: undefined, reason: 'stop' })

    expect(controller.followServiceFish?.('clown')).toBe(true)
    update([initial[0]!])
    expect(controller.getFollowingServiceId?.()).toBeUndefined()
    expect(events.at(-1)).toMatchObject({ followingServiceId: undefined, reason: 'fish-removed' })

    // resetZoom clears focus & follow cleanly.
    expect(controller.followServiceFish?.('scout')).toBe(true)
    expect(controller.resetZoom()).toBe(false)
    expect(controller.getFollowingServiceId?.()).toBeUndefined()
    expect(controller.getFocusedServiceId?.()).toBeUndefined()
    expect(events.at(-1)).toMatchObject({ followingServiceId: undefined, focusedServiceId: undefined, zoomed: false, reason: 'reset' })
  }, 20000)

  it('releases follow-cam cleanly when dragging in rotated 402x874 mobile portrait mode (AQ-178 AC #4)', async () => {
    await start([service('scout', 'blue-tang')])
    host.dataset.stageRotated = 'true'
    try {
      expect(controller.followServiceFish?.('scout')).toBe(true)
      const events: string[] = []
      controller.setCameraFollowListener?.(event => events.push(event.reason))
      host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: 200, clientY: 400, bubbles: true }))
      host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: 200, clientY: 520, bubbles: true }))
      host.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientX: 200, clientY: 520, bubbles: true }))
      expect(controller.getFollowingServiceId?.()).toBeUndefined()
      expect(events).toContain('pan')
    } finally {
      delete host.dataset.stageRotated
    }
  }, 15000)

  it.each(['max', 'medium'])('does not resize the pinned %s renderer on every slow frame', async quality => {
    window.history.replaceState({}, '', '/?reefQuality=' + quality)
    vi.stubGlobal('devicePixelRatio', 2)
    await start()
    const renderer = state.renderer!
    const resize = vi.spyOn(renderer as unknown as THREE.WebGLRenderer, 'setSize')
    expect(renderer.pixelRatio).toBe(quality === 'max' ? 2 : 1.5)
    expect(renderer.antialias).toBe(quality !== 'max')
    expect(renderer.loop).not.toBeNull()
    for (let i = 0; i < 110; i++) renderer.loop!(i * 80)
    expect(resize).not.toHaveBeenCalled()
  })

  it('releases the shared light grid once on shutdown', async () => {
    const grid = new THREE.Data3DTexture()
    const release = vi.spyOn(grid, 'dispose')
    vi.mocked(loadReefVisibility).mockResolvedValueOnce(grid)
    await start()
    expect(release).not.toHaveBeenCalled()
    controller.dispose()
    expect(release).toHaveBeenCalledTimes(1)
  })

  it.each(['max', 'standard'])('disposes an incomplete %s rock before resolving the Standard model', async quality => {
    window.history.replaceState({}, '', '/?reefQuality=' + quality)
    const load = GLTFLoader.prototype.loadAsync
    const released = vi.fn()
    let attempts = 0
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async function (this: GLTFLoader, url) {
      const model = await load.call(this, url)
      if (url.includes('reef-fresh-liverock') && attempts++ === 0) {
        const mesh = model.scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
        mesh.material.map = new THREE.Texture()
        for (const resource of [mesh.geometry, mesh.material, mesh.material.map]) {
          resource.addEventListener('dispose', released)
        }
        Object.assign(model, { parser: {
          associations: new Map([[mesh.material, { materials: 0 }]]),
          json: { materials: [{ normalTexture: { index: 0 } }] },
        } })
      }
      return model
    })
    await start()
    expect(state.reefLoads).toEqual([quality === 'max' ? 'reef-fresh-hq' : 'reef-fresh', 'reef-fresh'])
    expect(released).toHaveBeenCalledTimes(3)
    controller.dispose()
    expect(released).toHaveBeenCalledTimes(3)
  })

  it('loads the max-quality reef-fresh-hq pack only when ?reefQuality=max is present', async () => {
    window.history.replaceState({}, '', '/?reefQuality=max')
    await start()
    expect(state.reefLoads).toEqual(['reef-fresh-hq'])
    expect(state.renderer!.pixelRatio).toBeLessThanOrEqual(2)
  })

  it('loads the medium/high 4K WebP + zero-decimation Draco pack on ?reefQuality=medium and ?reefQuality=high', async () => {
    window.history.replaceState({}, '', '/?reefQuality=high')
    await start()
    expect(state.reefLoads).toEqual(['reef-fresh-medium'])
    expect(state.renderer!.pixelRatio).toBeLessThanOrEqual(2)
  })

  it('drops food, renders non-interactive instanced food visuals, advances feeding, and freezes on pause/reduced-motion (AQ-154)', async () => {
    const initial = [service('first'), service('second', 'yellow-tang')]
    await start(initial)
    expect(controller.getActiveFoodCount?.()).toBe(0)
    const feedingGroup = state.renderer!.scene!.getObjectByName('AquariumFeedingVisuals')!
    expect(feedingGroup).toBeDefined()
    expect(feedingGroup.visible).toBe(false)

    expect(controller.feedFish?.()).toBe(true)
    expect(controller.getActiveFoodCount?.()).toBeGreaterThan(0)
    expect(feedingGroup.visible).toBe(true)

    const pellets = feedingGroup.getObjectByName('AquariumFoodPellets') as THREE.InstancedMesh
    const flakes = feedingGroup.getObjectByName('AquariumFoodFlakes') as THREE.InstancedMesh
    expect(pellets.count).toBeGreaterThan(0)
    expect(flakes.count).toBeGreaterThan(0)

    // Targeted water-surface drop succeeds as well.
    const beforeSecond = controller.getActiveFoodCount!()
    expect(controller.feedFish?.({ clientX: 720, clientY: 90 })).toBe(true)
    expect(controller.getActiveFoodCount!()).toBeGreaterThan(beforeSecond)

    // Advance several simulation frames and confirm feeding ticks cleanly without errors.
    tickFrames(20)
    expect(feedingGroup.visible).toBe(true)

    // Pausing freezes feeding and rejects new feed drops.
    controller.update(initial, true)
    expect(controller.feedFish?.()).toBe(false)
    const frozenCount = controller.getActiveFoodCount!()
    expect(state.renderer!.loop).toBeNull()
    expect(controller.getActiveFoodCount!()).toBe(frozenCount)

    // Disposal detaches and cleans up feeding visuals cleanly.
    controller.dispose()
    expect(state.renderer!.scene!.getObjectByName('AquariumFeedingVisuals')).toBeUndefined()
  })

  it('rejects feedFish under prefers-reduced-motion (AQ-154)', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    await start()
    expect(controller.feedFish?.()).toBe(false)
    expect(controller.getActiveFoodCount?.()).toBe(0)
  })

  it('suppresses occluded fish labels and click targets behind solid reef BVH while preserving visible native links and hosting clownfish visibility (AQ-58)', async () => {
    state.highPolyReefFreshRock = true
    const blockedBox = { minX: -2.6, maxX: -1.4, minY: -0.6, maxY: 0.6 }
    const hostBox = { minX: 1.4, maxX: 2.6, minY: -0.6, maxY: 0.6 }
    const inRegion = (p: { x: number; y: number }, r: typeof blockedBox) =>
      p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY
    const work = { nodeVisits: 4, triangleTests: 2 }
    const generalQuery = (_start: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }) => {
      if (inRegion(end, blockedBox)) return { status: 'blocked' as const, reason: 'surface-contact', work }
      if (inRegion(end, hostBox)) return { status: 'blocked' as const, reason: 'coral-envelope', work }
      return { status: 'clear' as const, reason: 'all-static-meshes-clear', work }
    }
    const clownQuery = (_start: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }) => {
      if (inRegion(end, blockedBox)) return { status: 'blocked' as const, reason: 'surface-contact', work }
      return { status: 'clear' as const, reason: 'all-static-meshes-clear', work }
    }
    state.meshNavigationResult = {
      status: 'ready',
      diagnostics: { islands: [{ islandId: 'reef-fresh-arch' }] },
      meshNavigation: {
        movementBudget: { maxNodeVisits: 2048, maxTriangleTests: 4096 },
        queryCapsule: generalQuery,
        queryCapsuleForSpecies: { 'ocellaris-clownfish': clownQuery },
      },
    }

    const services = [
      service('occluded-tang', 'yellow-tang'),
      service('visible-tang', 'blue-tang'),
      service('hosting-clown', 'ocellaris-clownfish'),
    ]
    await start(services)
    await vi.waitFor(() => expect(state.reefNavigationIslandIds.length).toBeGreaterThan(0))
    await new Promise(resolve => setTimeout(resolve, 0))

    // Place all three fish in front of the mock rock box at distinct X lanes facing +Z so raycasting hits each mesh,
    // while the BVH query represents solid reef occlusion on occluded-tang and host-anemone envelope on hosting-clown.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const occludedFish = state.created.find(f => f.id === 'occluded-tang')!
    const visibleFish = state.created.find(f => f.id === 'visible-tang')!
    const hostingClown = state.created.find(f => f.id === 'hosting-clown')!
    occludedFish.position = { x: -2.0, y: 0.0, z: 1.5 }; occludedFish.yaw = 0
    visibleFish.position = { x: 0.0, y: 0.0, z: 1.5 }; visibleFish.yaw = 0
    hostingClown.position = { x: 2.0, y: 0.0, z: 1.5 }; hostingClown.yaw = 0
    for (const [id, fish] of [['occluded-tang', occludedFish], ['visible-tang', visibleFish], ['hosting-clown', hostingClown]] as const) {
      const root = rootFor(id)
      root.position.set(fish.position.x, fish.position.y, fish.position.z)
      root.rotation.set(0, 0, 0)
      root.updateMatrixWorld(true)
    }
    // Pause so positions stay fixed during visibility and click-picking checks.
    controller.update(services, true)

    const occludedAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="occluded-tang"]')!
    const visibleAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="visible-tang"]')!
    const clownAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="hosting-clown"]')!

    // Occluded fish: label suppressed, removed from tab order/a11y tree, cannot activate.
    expect(occludedAnchor.dataset.occluded).toBe('true')
    expect(occludedAnchor.getAttribute('aria-hidden')).toBe('true')
    expect(occludedAnchor.tabIndex).toBe(-1)
    expect(occludedAnchor.querySelector<HTMLElement>('.fish-name')!.style.visibility).toBe('hidden')
    expect(controller.canActivate('occluded-tang')).toBe(false)

    // Visible open-water fish: label visible, focusable, native href intact.
    expect(visibleAnchor.dataset.occluded).toBe('false')
    expect(visibleAnchor.getAttribute('aria-hidden')).toBe('false')
    expect(visibleAnchor.tabIndex).toBe(0)
    expect(visibleAnchor.querySelector<HTMLElement>('.fish-name')!.style.visibility).toBe('visible')
    expect(visibleAnchor.href).toBe('https://visible-tang.example.test/')
    expect(controller.canActivate('visible-tang')).toBe(true)

    // Hosting clownfish inside its soft host anemone: remains visible and keeps its native href.
    expect(clownAnchor.dataset.occluded).toBe('false')
    expect(clownAnchor.getAttribute('aria-hidden')).toBe('false')
    expect(clownAnchor.tabIndex).toBe(0)
    expect(clownAnchor.href).toBe('https://hosting-clown.example.test/')
    expect(controller.canActivate('hosting-clown')).toBe(true)

    // Verify pointer body picking at each fish's exact projected skinned triangle centroid:
    // occluded-tang's body click is rejected by the BVH check, while visible-tang and hosting-clown resolve cleanly.
    const zoom = controller.getCameraZoom()
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const toClient = (id: string) => {
      const mesh = meshFor(id)
      mesh.updateWorldMatrix(true, false)
      const centroid = new THREE.Vector3()
      const v = new THREE.Vector3()
      for (let i = 0; i < 3; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
        centroid.add(v)
      }
      centroid.multiplyScalar(1 / 3).project(cam)
      return { x: (centroid.x * 0.5 + 0.5) * 1440, y: (1 - (centroid.y * 0.5 + 0.5)) * 900 }
    }
    const occludedPt = toClient('occluded-tang')
    const visiblePt = toClient('visible-tang')
    const clownPt = toClient('hosting-clown')
    expect(controller.serviceAt(occludedPt.x, occludedPt.y)).toBeUndefined()
    expect(controller.canActivate('occluded-tang', occludedPt.x, occludedPt.y)).toBe(false)
    expect(controller.serviceAt(visiblePt.x, visiblePt.y)).toBe('visible-tang')
    expect(controller.canActivate('visible-tang', visiblePt.x, visiblePt.y)).toBe(true)
    expect(controller.serviceAt(clownPt.x, clownPt.y)).toBe('hosting-clown')
    expect(controller.canActivate('hosting-clown', clownPt.x, clownPt.y)).toBe(true)
  })

  it('keeps WebGL fallback lights, fog, background, and exposure unchanged across lighting mode switches (AQ-171)', async () => {
    await start([service('webgl-lighting-check')])
    const scene = state.renderer!.scene!
    const bgBefore = (scene.background as THREE.Color).getHex()
    const fogBefore = (scene.fog as THREE.Fog).color.getHex()
    const lights = scene.children.filter((o): o is THREE.Light => o instanceof THREE.Light)
    const snapshot = () => lights.map(light => ({ color: light.color.getHex(), intensity: light.intensity }))
    const before = snapshot()

    controller.setLightingMode?.('actinic')
    advance()
    expect((scene.background as THREE.Color).getHex()).toBe(bgBefore)
    expect((scene.fog as THREE.Fog).color.getHex()).toBe(fogBefore)
    expect(snapshot().map(l => l.color)).toEqual(before.map(l => l.color))

    controller.setLightingMode?.('sunset')
    advance()
    expect((scene.background as THREE.Color).getHex()).toBe(bgBefore)
    expect((scene.fog as THREE.Fog).color.getHex()).toBe(fogBefore)
    expect(snapshot().map(l => l.color)).toEqual(before.map(l => l.color))
  })

  it('drives WebGPU photoperiod weights, lights, probe refresh, and obeys Pause in Auto mode (AQ-171)', async () => {
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const render = vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera))
    const capture = vi.fn()
    const setPhotoperiodWeights = vi.fn((weights: { daylight: number; sunset: number; actinic: number }) => ({
      exposure: weights.actinic > 0.5 ? 0.96 : 0.90,
      backgroundLinear: weights.actinic > 0.5 ? [0.001, 0.003, 0.01] : [0.002, 0.005, 0.012],
      fogLinear: weights.actinic > 0.5 ? [0.004, 0.01, 0.04] : [0.006, 0.02, 0.06],
      hemiSkyLinear: [0.05, 0.15, 0.8],
      hemiGroundLinear: [0.01, 0.02, 0.1],
      hemiIntensity: weights.actinic > 0.5 ? 0.13 : 0.16,
      keyColorLinear: weights.sunset > 0.5 ? [1.0, 0.4, 0.15] : weights.actinic > 0.5 ? [0.02, 0.1, 1.0] : [0.7, 0.85, 1.0],
      keyIntensityScale: weights.actinic > 0.5 ? 0.5 : 1.0,
      keyPositionOffset: weights.sunset > 0.5 ? [1.55, -0.95, 0.6] : [0, 0, 0],
      fillColorLinear: [0.02, 0.12, 0.9],
      fillIntensityScale: weights.actinic > 0.5 ? 1.45 : 1.0,
      rimColorLinear: [0.1, 0.3, 0.95],
      rimIntensity: 0.24,
    }))
    const gpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      capture,
      particles: vi.fn(),
      getBufferSizes: vi.fn(),
      setFishShadows: vi.fn(),
      setPhotoperiodWeights,
      dispose: vi.fn(),
      render,
    } as unknown as ReefWebGPU

    controller = createAquarium(
      host.querySelector('canvas')!,
      overlay,
      [],
      false,
      status,
      undefined,
      undefined,
      undefined,
      true,
      gpu,
    )
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    // Pausing mid-transition freezes the blend instead of jumping to the target.
    const tick = state.renderer!.loop!
    tick(0)
    controller.setLightingMode?.('sunset')
    tick(40)
    const blend = setPhotoperiodWeights.mock.lastCall![0]
    expect(blend.sunset).toBeGreaterThan(0)
    expect(blend.sunset).toBeLessThan(1)
    controller.update([], true)
    expect(setPhotoperiodWeights.mock.lastCall![0]).toEqual(blend)

    // Switching while paused snaps immediately and refreshes the water radiance probe.
    capture.mockClear()
    setPhotoperiodWeights.mockClear()
    controller.setLightingMode?.('actinic')
    expect(setPhotoperiodWeights).toHaveBeenCalledWith({ daylight: 0, sunset: 0, actinic: 1 })
    expect(capture).toHaveBeenCalled()
    expect(renderer.toneMappingExposure).toBeCloseTo(0.96, 4)

    // In Auto mode while paused, advancing the wall clock must not drift photoperiod weights.
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0))
      controller.setLightingMode?.('auto')
      expect(setPhotoperiodWeights.mock.lastCall?.[0]).toEqual({ daylight: 1, sunset: 0, actinic: 0 })

      vi.setSystemTime(new Date(2026, 5, 15, 22, 0, 0))
      setPhotoperiodWeights.mockClear()
      controller.update([], true)
      expect(setPhotoperiodWeights.mock.lastCall?.[0]).toEqual({ daylight: 1, sunset: 0, actinic: 0 })
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders synchronously before canvas.toBlob in captureSnapshot for WebGL and WebGPU and returns null after dispose (AQ-180)', async () => {
    await start([service('tang', 'yellow-tang')])
    const canvas = host.querySelector('canvas')!
    canvas.width = 1440
    canvas.height = 900
    const order: string[] = []
    const renderSpy = vi.spyOn(state.renderer as unknown as { render: (...args: unknown[]) => void }, 'render').mockImplementation(() => {
      order.push('webgl-render')
    })
    const expectedBlob = new Blob(['fake-png'], { type: 'image/png' })
    canvas.toBlob = vi.fn((cb: BlobCallback, type?: string) => {
      order.push(`toBlob:${type}`)
      cb(expectedBlob)
    })

    const blob = await controller.captureSnapshot!()
    expect(blob).toBe(expectedBlob)
    expect(order).toEqual(['webgl-render', 'toBlob:image/png'])
    renderSpy.mockRestore()

    // Disposed controller refuses snapshot cleanly without throwing.
    controller.dispose()
    expect(await controller.captureSnapshot!()).toBeNull()
  })

  it('triggers WebGPU gpu.render synchronously before canvas.toBlob in captureSnapshot (AQ-180)', async () => {
    const order: string[] = []
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const fakeGpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      prepareFish: vi.fn(),
      capture: vi.fn(),
      particles: vi.fn(() => new THREE.Group()),
      getBufferSizes: vi.fn(() => ({ depth: [1440, 900], shaft: [720, 450] })),
      setFishShadows: vi.fn(),
      dispose: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => {
        order.push('webgpu-render')
        renderer.render(scene, camera)
      }),
    } as unknown as ReefWebGPU

    const canvas = host.querySelector('canvas')!
    controller = createAquarium(canvas, overlay, [], false, status, undefined, undefined, undefined, true, fakeGpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    canvas.width = 1440
    canvas.height = 900
    order.length = 0
    const expectedBlob = new Blob(['webgpu-png'], { type: 'image/png' })
    canvas.toBlob = vi.fn((cb: BlobCallback, type?: string) => {
      order.push(`toBlob:${type}`)
      cb(expectedBlob)
    })

    const blob = await controller.captureSnapshot!()
    expect(blob).toBe(expectedBlob)
    expect(order).toEqual(['webgpu-render', 'toBlob:image/png'])
  })

  it('mounts, inspects, avoids captions, and disposes the 3D disk reservoir on WebGPU only (AQ-177)', async () => {
    const reservoirDisplay = diskReservoirDisplay({
      enabled: true,
      scope: 'media',
      sources: [{ id: 'media', label: 'Media pool' }],
      reading: {
        scopeId: 'media',
        status: 'fresh',
        totalBytes: String(4n * 1024n ** 4n),
        availableBytes: String(2n * 1024n ** 4n),
        availablePercent: 50,
        observedAt: '2026-12-26T16:00:00.000Z',
      },
    })!

    // WebGL ignores setDiskReservoir so the 2D overlay owns fallback rendering.
    await start([service('webgl-fish')])
    controller.setDiskReservoir?.(reservoirDisplay)
    expect(state.renderer!.scene!.getObjectByName('DiskReservoir')).toBeUndefined()
    controller.dispose()
    status.mockClear()
    state.forceLabelExposure = true

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: { width: 512, height: 232 },
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 24 }),
    } as unknown as CanvasRenderingContext2D)

    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const gpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      prepareFish: vi.fn(),
      bindPectorals: vi.fn(),
      capture: vi.fn(),
      particles: vi.fn(() => new THREE.Object3D()),
      getBufferSizes: vi.fn(),
      setFishShadows: vi.fn(),
      dispose: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera)),
    } as unknown as ReefWebGPU

    const services = [service('gpu-fish')]
    anchors(services)
    const layoutSpy = vi.spyOn(labelLayout, 'resolveLabelDeconflicts')
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status, () => null, undefined, undefined, true, gpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    controller.setDiskReservoir?.(reservoirDisplay)
    const reservoirGroup = state.renderer!.scene!.getObjectByName('DiskReservoir')!
    expect(reservoirGroup).toBeDefined()
    expect(reservoirGroup.visible).toBe(true)

    const screen = reservoirGroup.getObjectByName('ReservoirDisplay') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    const restBrightness = screen.material.color.r

    // Register projected 3D reservoir bounds as a caption HUD obstacle.
    state.renderer!.loop?.(0)
    state.renderer!.loop?.(300)
    const extraBodies = layoutSpy.mock.calls.at(-1)?.[2] ?? []
    expect(extraBodies.some(entry => entry.id === `${labelLayout.HUD_OBSTACLE_ID_PREFIX}reservoir`)).toBe(true)

    // Hover and click over the reservoir brighten its readout without blocking fish links.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const body = reservoirGroup.getObjectByName('ReservoirHousing')!
    const center = new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3())
    const zoom = controller.getCameraZoom()
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const projected = center.clone().project(cam)
    const clientX = (projected.x * 0.5 + 0.5) * 1440
    const clientY = (1 - (projected.y * 0.5 + 0.5)) * 900

    host.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX, clientY }))
    expect(screen.material.color.r).toBeGreaterThan(restBrightness)

    // Clicking a fish anchor never gets intercepted by the reservoir.
    const fishAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="gpu-fish"]')!
    const fishClick = new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })
    fishAnchor.dispatchEvent(fishClick)
    expect(fishClick.defaultPrevented).toBe(false)
    expect(screen.material.color.r).toBeCloseTo(restBrightness)

    // Direct tap on the reservoir brightens it and prevents background feeding/zoom-reset click.
    const tapEvent = new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })
    host.dispatchEvent(tapEvent)
    expect(tapEvent.defaultPrevented).toBe(true)
    expect(screen.material.color.r).toBeGreaterThan(restBrightness)

    // Clearing hides it cleanly.
    controller.setDiskReservoir?.(undefined)
    expect(reservoirGroup.visible).toBe(false)
    expect(screen.material.color.r).toBeCloseTo(restBrightness)
  })

  it('couples WebGPU rear powerhead plume and reef flow to live telemetry, obeys Pause/Hidden/stale/reduced-motion, and leaves WebGL unchanged (AQ-172)', async () => {
    const ctxSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: { width: 510, height: 230 },
      fillRect: vi.fn(),
      fillText: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 25 }),
    } as unknown as CanvasRenderingContext2D)

    const source = { id: 'lan', label: 'Home LAN' }
    const freshReading: NetworkPumpReading = {
      status: 'fresh',
      sourceId: source.id,
      label: source.label,
      unit: 'B/s',
      ingressBytesPerSecond: 45_000_000,
      egressBytesPerSecond: 30_000_000,
      observedAt: '2026-12-26T18:00:00Z',
      ageMs: 0,
    }
    const staleReading: NetworkPumpReading = {
      ...freshReading,
      status: 'stale',
      ageMs: 120_000,
      message: 'Stale sample',
    }
    const mkDisplay = (reading: NetworkPumpReading | undefined, paused = false, selection = NETWORK_PUMP_AUTO) =>
      networkPumpDisplay({ enabled: true, selection, sources: [source], reading }, paused)

    try {
      // 1. WebGL fallback: never creates powerhead or discharge plume.
      await start([service('first')])
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(state.renderer!.scene!.getObjectByName('NetworkPump')).toBeUndefined()
      expect(state.renderer!.scene!.getObjectByName('PumpJetPlume')).toBeUndefined()
      controller.dispose()

      // 2. WebGPU: couples plume + shared coral flow uniforms and respects lifecycle states.
      const mql = { matches: false, addEventListener() {}, removeEventListener() {} }
      vi.stubGlobal('matchMedia', () => mql)
      const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
      const setReefFlow = vi.fn()
      const plumeParticles = vi.fn((geom: THREE.BufferGeometry, style: THREE.PointsMaterial) => new THREE.Points(geom, style))
      const gpu = {
        renderer,
        environment: () => undefined,
        prepare: vi.fn(),
        capture: vi.fn(),
        particles: vi.fn((geom: THREE.BufferGeometry, style: THREE.PointsMaterial) => new THREE.Points(geom, style)),
        plumeParticles,
        setReefFlow,
        getBufferSizes: vi.fn(),
        setFishShadows: vi.fn(),
        dispose: vi.fn(),
        render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera)),
      } as unknown as ReefWebGPU

      controller = createAquarium(
        host.querySelector('canvas')!,
        overlay,
        [service('first')],
        false,
        status,
        undefined,
        undefined,
        undefined,
        true,
        gpu,
      )
      await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeParticles).toHaveBeenCalledTimes(2)
      const pumpGroup = state.renderer!.scene!.getObjectByName('NetworkPump')!
      const plumeGroup = state.renderer!.scene!.getObjectByName('PumpJetPlume')!
      expect(pumpGroup.visible).toBe(true)
      expect(plumeGroup.visible).toBe(true)

      const tick = state.renderer!.loop!
      let now = 0
      for (let i = 0; i < 45; i++) tick(now += 1000 / 60)

      expect(setReefFlow).toHaveBeenCalled()
      const [phaseOffset, ampScale, leanX] = setReefFlow.mock.lastCall as [number, number, number]
      expect(phaseOffset).toBeGreaterThan(0)
      expect(ampScale).toBeGreaterThan(1)
      expect(ampScale).toBeLessThanOrEqual(1.10)
      expect(leanX).toBeGreaterThan(0)
      expect(leanX).toBeLessThanOrEqual(0.08)

      // Pause stops the loop and freezes live reef flow without resetting coral phase.
      setReefFlow.mockClear()
      controller.setNetworkPump?.(mkDisplay(freshReading, true))
      controller.update([service('first')], true)
      expect(state.renderer!.loop).toBeNull()
      expect(plumeGroup.visible).toBe(true)
      expect(setReefFlow).not.toHaveBeenCalled()

      // Resume and transition to Stale -> plume hides immediately, flow relaxes toward baseline.
      controller.update([service('first')], false)
      controller.setNetworkPump?.(mkDisplay(staleReading, false))
      expect(plumeGroup.visible).toBe(false)
      const activeTick = state.renderer!.loop!
      for (let i = 0; i < 200; i++) activeTick(now += 1000 / 60)
      const [, staleAmp, staleLean] = setReefFlow.mock.lastCall as [number, number, number]
      expect(staleAmp).toBeCloseTo(1, 2)
      expect(staleLean).toBeCloseTo(0, 3)

      // Hidden / demo (undefined) hides powerhead + plume immediately.
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeGroup.visible).toBe(true)
      controller.setNetworkPump?.(mkDisplay(freshReading, false, NETWORK_PUMP_HIDDEN))
      expect(pumpGroup.visible).toBe(false)
      expect(plumeGroup.visible).toBe(false)

      // Reduced motion hides plume immediately and resets reef flow uniforms to calm baseline.
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeGroup.visible).toBe(true)
      setReefFlow.mockClear()
      mql.matches = true
      controller.update([service('first')], true)
      expect(plumeGroup.visible).toBe(false)
      expect(setReefFlow).toHaveBeenLastCalledWith(0, 1, 0)
    } finally {
      ctxSpy.mockRestore()
    }
  })
})

describe('WebGPU 3D wall heater lifecycle, navigation clearance, and inspection (AQ-176)', () => {
  function mockWebGPU() {
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 4 })
    let capturedScene: THREE.Scene | undefined
    const gpu = {
      renderer,
      dispose: vi.fn(),
      setFishShadows: vi.fn(),
      prepareFish: vi.fn(),
      bindPectorals: vi.fn(),
      getBufferSizes: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => {
        capturedScene = scene
        renderer.render(scene, camera)
      }),
      particles: vi.fn(() => new THREE.Group()),
      capture: vi.fn(),
      prepare: vi.fn(),
      environment: vi.fn(() => undefined),
    } as unknown as ReefWebGPU
    return { gpu, getScene: () => capturedScene }
  }

  it('ignores setWallHeater on WebGL fallback and mounts/updates/clears the 3D heater on WebGPU', async () => {
    const canvasCtx = {
      canvas: { width: 512, height: 268 },
      fillRect: vi.fn(),
      fillText: vi.fn(),
      fillStyle: '',
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      shadowColor: '',
      shadowBlur: 0,
    } as unknown as CanvasRenderingContext2D
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvasCtx)

    // WebGL path: setWallHeater is a no-op and never inserts a WallHeater mesh.
    await start([service('clown')])
    const frontDisplay = wallHeaterDisplay({
      placement: 'front',
      sensorId: 'coretemp.0:package-id-0',
      reading: {
        status: 'fresh',
        sensorId: 'coretemp.0:package-id-0',
        chip: 'coretemp',
        label: 'Package id 0',
        value: 47.5,
        unit: '°C',
        observedAt: '2026-12-26T18:00:00.000Z',
        ageMs: 100,
      },
    })!
    controller.setWallHeater?.(frontDisplay)
    expect(state.renderer!.scene!.getObjectByName('WallHeater')).toBeUndefined()
    controller.dispose()

    // WebGPU path: mounts WallHeater, registers collision obstacle, wraps mesh navigation, and brightens on hover/tap.
    const webgpu = mockWebGPU()
    const services = [service('clown')]
    anchors(services)
    state.meshNavigationResult = readyMeshNavigation(['reef-fresh-arch'])
    status = vi.fn()
    controller = createAquarium(
      host.querySelector('canvas')!,
      overlay,
      services,
      false,
      status,
      () => null,
      undefined,
      undefined,
      true,
      webgpu.gpu,
    )
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    await new Promise(resolve => setTimeout(resolve, 0))

    controller.setWallHeater?.(frontDisplay)
    const scene = webgpu.getScene()!
    const heaterGroup = scene.getObjectByName('WallHeater') as THREE.Group
    expect(heaterGroup).toBeDefined()
    expect(heaterGroup.visible).toBe(true)

    // Side-glass switch updates orientation and exposes heater obstacle to fish navigation.
    const sideDisplay = wallHeaterDisplay({
      placement: 'side',
      sensorId: 'coretemp.0:package-id-0',
      reading: {
        status: 'fresh',
        sensorId: 'coretemp.0:package-id-0',
        chip: 'coretemp',
        label: 'Package id 0',
        value: 66.2,
        unit: '°C',
        observedAt: '2026-12-26T18:00:00.000Z',
        ageMs: 100,
      },
    })!
    controller.setWallHeater?.(sideDisplay)
    expect(heaterGroup.rotation.y).toBeGreaterThan(0.5)

    // Verify stepSwimmingSchool receives habitat with wall-heater obstacle and wrapped mesh query.
    advance()
    const lastHabitat = vi.mocked(stepSwimmingSchool).mock.calls.at(-1)?.[1]
    expect(lastHabitat?.obstacles.some(obs => obs.id === WALL_HEATER_OBSTACLE_ID)).toBe(true)
    const heaterObstacle = lastHabitat!.obstacles.find(obs => obs.id === WALL_HEATER_OBSTACLE_ID)!
    const center = {
      x: (heaterObstacle.bounds.min.x + heaterObstacle.bounds.max.x) / 2,
      y: (heaterObstacle.bounds.min.y + heaterObstacle.bounds.max.y) / 2,
      z: (heaterObstacle.bounds.min.z + heaterObstacle.bounds.max.z) / 2,
    }
    expect(
      lastHabitat!.meshNavigation!.queryCapsule!(center, center, 0.04, { maxNodeVisits: 100, maxTriangleTests: 100 }).status,
    ).toBe('blocked')

    // Verify hover brightening works on the 3D heater without intercepting fish link clicks.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    const zoom = controller.getCameraZoom()
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const projected = new THREE.Vector3(center.x, center.y, center.z).project(cam)
    const clientX = (projected.x * 0.5 + 0.5) * 1440
    const clientY = (1 - (projected.y * 0.5 + 0.5)) * 900
    const screen = heaterGroup.getObjectByName('HeaterDisplay') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
    const baseBrightness = screen.material.color.r
    host.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX, clientY, bubbles: true }))
    expect(screen.material.color.r).toBeGreaterThan(baseBrightness)
    host.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', bubbles: true }))
    expect(screen.material.color.r).toBe(baseBrightness)

    // Clicking a fish anchor never triggers heater interception.
    const anchorEl = overlay.querySelector<HTMLAnchorElement>('a')!
    const anchorClick = new MouseEvent('click', { clientX, clientY, bubbles: true, cancelable: true })
    anchorEl.dispatchEvent(anchorClick)
    expect(anchorClick.defaultPrevented).toBe(false)
    expect(screen.material.color.r).toBe(baseBrightness)

    // Tapping the 3D heater directly brightens it and suppresses upper-water feeding gesture.
    const heaterTap = new MouseEvent('click', { clientX, clientY, bubbles: true, cancelable: true })
    host.dispatchEvent(heaterTap)
    expect(heaterTap.defaultPrevented).toBe(true)
    expect(screen.material.color.r).toBeGreaterThan(baseBrightness)

    // Zooming clears heater inspection and dragging to pan from the heater never gets intercepted.
    controller.zoomToFocalArea('left-reef')
    expect(screen.material.color.r).toBe(baseBrightness)
    const beforePan = controller.getCameraZoom()
    host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX, clientY, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: clientX + 90, clientY, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, clientX: clientX + 90, clientY, bubbles: true }))
    expect(screen.material.color.r).toBe(baseBrightness)
    for (let i = 0; i < 6; i++) state.renderer!.loop?.(500 + i * 100)
    expect(controller.getCameraZoom().targetX).not.toBeCloseTo(beforePan.targetX, 2)

    // Hiding removes the heater obstacle and unblocks mesh navigation through that space.
    controller.setWallHeater?.(undefined)
    expect(heaterGroup.visible).toBe(false)
    expect(lastHabitat!.obstacles.some(obs => obs.id === WALL_HEATER_OBSTACLE_ID)).toBe(false)
    expect(
      lastHabitat!.meshNavigation!.queryCapsule!(center, center, 0.04, { maxNodeVisits: 100, maxTriangleTests: 100 }).status,
    ).toBe('clear')
  })
})  it('keeps WebGL fallback lights, fog, background, and exposure unchanged across lighting mode switches (AQ-171)', async () => {
    await start([service('webgl-lighting-check')])
    const scene = state.renderer!.scene!
    const bgBefore = (scene.background as THREE.Color).getHex()
    const fogBefore = (scene.fog as THREE.Fog).color.getHex()
    const lights = scene.children.filter((o): o is THREE.Light => o instanceof THREE.Light)
    const snapshot = () => lights.map(light => ({ color: light.color.getHex(), intensity: light.intensity }))
    const before = snapshot()

    controller.setLightingMode?.('actinic')
    advance()
    expect((scene.background as THREE.Color).getHex()).toBe(bgBefore)
    expect((scene.fog as THREE.Fog).color.getHex()).toBe(fogBefore)
    expect(snapshot().map(l => l.color)).toEqual(before.map(l => l.color))

    controller.setLightingMode?.('sunset')
    advance()
    expect((scene.background as THREE.Color).getHex()).toBe(bgBefore)
    expect((scene.fog as THREE.Fog).color.getHex()).toBe(fogBefore)
    expect(snapshot().map(l => l.color)).toEqual(before.map(l => l.color))
  })

  it('drives WebGPU photoperiod weights, lights, probe refresh, and obeys Pause in Auto mode (AQ-171)', async () => {
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const render = vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera))
    const capture = vi.fn()
    const setPhotoperiodWeights = vi.fn((weights: { daylight: number; sunset: number; actinic: number }) => ({
      exposure: weights.actinic > 0.5 ? 0.96 : 0.90,
      backgroundLinear: weights.actinic > 0.5 ? [0.001, 0.003, 0.01] : [0.002, 0.005, 0.012],
      fogLinear: weights.actinic > 0.5 ? [0.004, 0.01, 0.04] : [0.006, 0.02, 0.06],
      hemiSkyLinear: [0.05, 0.15, 0.8],
      hemiGroundLinear: [0.01, 0.02, 0.1],
      hemiIntensity: weights.actinic > 0.5 ? 0.13 : 0.16,
      keyColorLinear: weights.sunset > 0.5 ? [1.0, 0.4, 0.15] : weights.actinic > 0.5 ? [0.02, 0.1, 1.0] : [0.7, 0.85, 1.0],
      keyIntensityScale: weights.actinic > 0.5 ? 0.5 : 1.0,
      keyPositionOffset: weights.sunset > 0.5 ? [1.55, -0.95, 0.6] : [0, 0, 0],
      fillColorLinear: [0.02, 0.12, 0.9],
      fillIntensityScale: weights.actinic > 0.5 ? 1.45 : 1.0,
      rimColorLinear: [0.1, 0.3, 0.95],
      rimIntensity: 0.24,
    }))
    const gpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      capture,
      particles: vi.fn(),
      getBufferSizes: vi.fn(),
      setFishShadows: vi.fn(),
      setPhotoperiodWeights,
      dispose: vi.fn(),
      render,
    } as unknown as ReefWebGPU

    controller = createAquarium(
      host.querySelector('canvas')!,
      overlay,
      [],
      false,
      status,
      undefined,
      undefined,
      undefined,
      true,
      gpu,
    )
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    // Pausing mid-transition freezes the blend instead of jumping to the target.
    const tick = state.renderer!.loop!
    tick(0)
    controller.setLightingMode?.('sunset')
    tick(40)
    const blend = setPhotoperiodWeights.mock.lastCall![0]
    expect(blend.sunset).toBeGreaterThan(0)
    expect(blend.sunset).toBeLessThan(1)
    controller.update([], true)
    expect(setPhotoperiodWeights.mock.lastCall![0]).toEqual(blend)

    // Switching while paused snaps immediately and refreshes the water radiance probe.
    capture.mockClear()
    setPhotoperiodWeights.mockClear()
    controller.setLightingMode?.('actinic')
    expect(setPhotoperiodWeights).toHaveBeenCalledWith({ daylight: 0, sunset: 0, actinic: 1 })
    expect(capture).toHaveBeenCalled()
    expect(renderer.toneMappingExposure).toBeCloseTo(0.96, 4)

    // In Auto mode while paused, advancing the wall clock must not drift photoperiod weights.
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0))
      controller.setLightingMode?.('auto')
      expect(setPhotoperiodWeights.mock.lastCall?.[0]).toEqual({ daylight: 1, sunset: 0, actinic: 0 })

      vi.setSystemTime(new Date(2026, 5, 15, 22, 0, 0))
      setPhotoperiodWeights.mockClear()
      controller.update([], true)
      expect(setPhotoperiodWeights.mock.lastCall?.[0]).toEqual({ daylight: 1, sunset: 0, actinic: 0 })
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders synchronously before canvas.toBlob in captureSnapshot for WebGL and WebGPU and returns null after dispose (AQ-180)', async () => {
    await start([service('tang', 'yellow-tang')])
    const canvas = host.querySelector('canvas')!
    canvas.width = 1440
    canvas.height = 900
    const order: string[] = []
    const renderSpy = vi.spyOn(state.renderer as unknown as { render: (...args: unknown[]) => void }, 'render').mockImplementation(() => {
      order.push('webgl-render')
    })
    const expectedBlob = new Blob(['fake-png'], { type: 'image/png' })
    canvas.toBlob = vi.fn((cb: BlobCallback, type?: string) => {
      order.push(`toBlob:${type}`)
      cb(expectedBlob)
    })

    const blob = await controller.captureSnapshot!()
    expect(blob).toBe(expectedBlob)
    expect(order).toEqual(['webgl-render', 'toBlob:image/png'])
    renderSpy.mockRestore()

    // Disposed controller refuses snapshot cleanly without throwing.
    controller.dispose()
    expect(await controller.captureSnapshot!()).toBeNull()
  })

  it('triggers WebGPU gpu.render synchronously before canvas.toBlob in captureSnapshot (AQ-180)', async () => {
    const order: string[] = []
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const fakeGpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      prepareFish: vi.fn(),
      capture: vi.fn(),
      particles: vi.fn(() => new THREE.Group()),
      getBufferSizes: vi.fn(() => ({ depth: [1440, 900], shaft: [720, 450] })),
      setFishShadows: vi.fn(),
      dispose: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => {
        order.push('webgpu-render')
        renderer.render(scene, camera)
      }),
    } as unknown as ReefWebGPU

    const canvas = host.querySelector('canvas')!
    controller = createAquarium(canvas, overlay, [], false, status, undefined, undefined, undefined, true, fakeGpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    canvas.width = 1440
    canvas.height = 900
    order.length = 0
    const expectedBlob = new Blob(['webgpu-png'], { type: 'image/png' })
    canvas.toBlob = vi.fn((cb: BlobCallback, type?: string) => {
      order.push(`toBlob:${type}`)
      cb(expectedBlob)
    })

    const blob = await controller.captureSnapshot!()
    expect(blob).toBe(expectedBlob)
    expect(order).toEqual(['webgpu-render', 'toBlob:image/png'])
  })

  it('mounts, inspects, avoids captions, and disposes the 3D disk reservoir on WebGPU only (AQ-177)', async () => {
    const reservoirDisplay = diskReservoirDisplay({
      enabled: true,
      scope: 'media',
      sources: [{ id: 'media', label: 'Media pool' }],
      reading: {
        scopeId: 'media',
        status: 'fresh',
        totalBytes: String(4n * 1024n ** 4n),
        availableBytes: String(2n * 1024n ** 4n),
        availablePercent: 50,
        observedAt: '2026-12-26T16:00:00.000Z',
      },
    })!

    // WebGL ignores setDiskReservoir so the 2D overlay owns fallback rendering.
    await start([service('webgl-fish')])
    controller.setDiskReservoir?.(reservoirDisplay)
    expect(state.renderer!.scene!.getObjectByName('DiskReservoir')).toBeUndefined()
    controller.dispose()
    status.mockClear()
    state.forceLabelExposure = true

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: { width: 512, height: 232 },
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      fillText: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 24 }),
    } as unknown as CanvasRenderingContext2D)

    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
    const gpu = {
      renderer,
      environment: () => undefined,
      prepare: vi.fn(),
      prepareFish: vi.fn(),
      bindPectorals: vi.fn(),
      capture: vi.fn(),
      particles: vi.fn(() => new THREE.Object3D()),
      getBufferSizes: vi.fn(),
      setFishShadows: vi.fn(),
      dispose: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera)),
    } as unknown as ReefWebGPU

    const services = [service('gpu-fish')]
    anchors(services)
    const layoutSpy = vi.spyOn(labelLayout, 'resolveLabelDeconflicts')
    controller = createAquarium(host.querySelector('canvas')!, overlay, services, false, status, () => null, undefined, undefined, true, gpu)
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

    controller.setDiskReservoir?.(reservoirDisplay)
    const reservoirGroup = state.renderer!.scene!.getObjectByName('DiskReservoir')!
    expect(reservoirGroup).toBeDefined()
    expect(reservoirGroup.visible).toBe(true)

    const screen = reservoirGroup.getObjectByName('ReservoirDisplay') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    const restBrightness = screen.material.color.r

    // Register projected 3D reservoir bounds as a caption HUD obstacle.
    state.renderer!.loop?.(0)
    state.renderer!.loop?.(300)
    const extraBodies = layoutSpy.mock.calls.at(-1)?.[2] ?? []
    expect(extraBodies.some(entry => entry.id === `${labelLayout.HUD_OBSTACLE_ID_PREFIX}reservoir`)).toBe(true)

    // Hover and click over the reservoir brighten its readout without blocking fish links.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const body = reservoirGroup.getObjectByName('ReservoirHousing')!
    const center = new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3())
    const zoom = controller.getCameraZoom()
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const projected = center.clone().project(cam)
    const clientX = (projected.x * 0.5 + 0.5) * 1440
    const clientY = (1 - (projected.y * 0.5 + 0.5)) * 900

    host.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX, clientY }))
    expect(screen.material.color.r).toBeGreaterThan(restBrightness)

    // Clicking a fish anchor never gets intercepted by the reservoir.
    const fishAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="gpu-fish"]')!
    const fishClick = new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })
    fishAnchor.dispatchEvent(fishClick)
    expect(fishClick.defaultPrevented).toBe(false)
    expect(screen.material.color.r).toBeCloseTo(restBrightness)

    // Direct tap on the reservoir brightens it and prevents background feeding/zoom-reset click.
    const tapEvent = new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY })
    host.dispatchEvent(tapEvent)
    expect(tapEvent.defaultPrevented).toBe(true)
    expect(screen.material.color.r).toBeGreaterThan(restBrightness)

    // Clearing hides it cleanly.
    controller.setDiskReservoir?.(undefined)
    expect(reservoirGroup.visible).toBe(false)
    expect(screen.material.color.r).toBeCloseTo(restBrightness)
  })

  it('couples WebGPU rear powerhead plume and reef flow to live telemetry, obeys Pause/Hidden/stale/reduced-motion, and leaves WebGL unchanged (AQ-172)', async () => {
    const ctxSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: { width: 510, height: 230 },
      fillRect: vi.fn(),
      fillText: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 25 }),
    } as unknown as CanvasRenderingContext2D)

    const source = { id: 'lan', label: 'Home LAN' }
    const freshReading: NetworkPumpReading = {
      status: 'fresh',
      sourceId: source.id,
      label: source.label,
      unit: 'B/s',
      ingressBytesPerSecond: 45_000_000,
      egressBytesPerSecond: 30_000_000,
      observedAt: '2026-12-26T18:00:00Z',
      ageMs: 0,
    }
    const staleReading: NetworkPumpReading = {
      ...freshReading,
      status: 'stale',
      ageMs: 120_000,
      message: 'Stale sample',
    }
    const mkDisplay = (reading: NetworkPumpReading | undefined, paused = false, selection = NETWORK_PUMP_AUTO) =>
      networkPumpDisplay({ enabled: true, selection, sources: [source], reading }, paused)

    try {
      // 1. WebGL fallback: never creates powerhead or discharge plume.
      await start([service('first')])
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(state.renderer!.scene!.getObjectByName('NetworkPump')).toBeUndefined()
      expect(state.renderer!.scene!.getObjectByName('PumpJetPlume')).toBeUndefined()
      controller.dispose()

      // 2. WebGPU: couples plume + shared coral flow uniforms and respects lifecycle states.
      const mql = { matches: false, addEventListener() {}, removeEventListener() {} }
      vi.stubGlobal('matchMedia', () => mql)
      const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 1 })
      const setReefFlow = vi.fn()
      const plumeParticles = vi.fn((geom: THREE.BufferGeometry, style: THREE.PointsMaterial) => new THREE.Points(geom, style))
      const gpu = {
        renderer,
        environment: () => undefined,
        prepare: vi.fn(),
        capture: vi.fn(),
        particles: vi.fn((geom: THREE.BufferGeometry, style: THREE.PointsMaterial) => new THREE.Points(geom, style)),
        plumeParticles,
        setReefFlow,
        getBufferSizes: vi.fn(),
        setFishShadows: vi.fn(),
        dispose: vi.fn(),
        render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => renderer.render(scene, camera)),
      } as unknown as ReefWebGPU

      controller = createAquarium(
        host.querySelector('canvas')!,
        overlay,
        [service('first')],
        false,
        status,
        undefined,
        undefined,
        undefined,
        true,
        gpu,
      )
      await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))

      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeParticles).toHaveBeenCalledTimes(2)
      const pumpGroup = state.renderer!.scene!.getObjectByName('NetworkPump')!
      const plumeGroup = state.renderer!.scene!.getObjectByName('PumpJetPlume')!
      expect(pumpGroup.visible).toBe(true)
      expect(plumeGroup.visible).toBe(true)

      const tick = state.renderer!.loop!
      let now = 0
      for (let i = 0; i < 45; i++) tick(now += 1000 / 60)

      expect(setReefFlow).toHaveBeenCalled()
      const [phaseOffset, ampScale, leanX] = setReefFlow.mock.lastCall as [number, number, number]
      expect(phaseOffset).toBeGreaterThan(0)
      expect(ampScale).toBeGreaterThan(1)
      expect(ampScale).toBeLessThanOrEqual(1.10)
      expect(leanX).toBeGreaterThan(0)
      expect(leanX).toBeLessThanOrEqual(0.08)

      // Pause stops the loop and freezes live reef flow without resetting coral phase.
      setReefFlow.mockClear()
      controller.setNetworkPump?.(mkDisplay(freshReading, true))
      controller.update([service('first')], true)
      expect(state.renderer!.loop).toBeNull()
      expect(plumeGroup.visible).toBe(true)
      expect(setReefFlow).not.toHaveBeenCalled()

      // Resume and transition to Stale -> plume hides immediately, flow relaxes toward baseline.
      controller.update([service('first')], false)
      controller.setNetworkPump?.(mkDisplay(staleReading, false))
      expect(plumeGroup.visible).toBe(false)
      const activeTick = state.renderer!.loop!
      for (let i = 0; i < 200; i++) activeTick(now += 1000 / 60)
      const [, staleAmp, staleLean] = setReefFlow.mock.lastCall as [number, number, number]
      expect(staleAmp).toBeCloseTo(1, 2)
      expect(staleLean).toBeCloseTo(0, 3)

      // Hidden / demo (undefined) hides powerhead + plume immediately.
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeGroup.visible).toBe(true)
      controller.setNetworkPump?.(mkDisplay(freshReading, false, NETWORK_PUMP_HIDDEN))
      expect(pumpGroup.visible).toBe(false)
      expect(plumeGroup.visible).toBe(false)

      // Reduced motion hides plume immediately and resets reef flow uniforms to calm baseline.
      controller.setNetworkPump?.(mkDisplay(freshReading, false))
      expect(plumeGroup.visible).toBe(true)
      setReefFlow.mockClear()
      mql.matches = true
      controller.update([service('first')], true)
      expect(plumeGroup.visible).toBe(false)
      expect(setReefFlow).toHaveBeenLastCalledWith(0, 1, 0)
    } finally {
      ctxSpy.mockRestore()
    }
  })

  it('suppresses occluded fish labels and click targets behind solid reef BVH while preserving visible native links and hosting clownfish visibility (AQ-58)', async () => {
    state.highPolyReefFreshRock = true
    const blockedBox = { minX: -2.6, maxX: -1.4, minY: -0.6, maxY: 0.6 }
    const hostBox = { minX: 1.4, maxX: 2.6, minY: -0.6, maxY: 0.6 }
    const inRegion = (p: { x: number; y: number }, r: typeof blockedBox) =>
      p.x >= r.minX && p.x <= r.maxX && p.y >= r.minY && p.y <= r.maxY
    const work = { nodeVisits: 4, triangleTests: 2 }
    const generalQuery = (_start: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }) => {
      if (inRegion(end, blockedBox)) return { status: 'blocked' as const, reason: 'surface-contact', work }
      if (inRegion(end, hostBox)) return { status: 'blocked' as const, reason: 'coral-envelope', work }
      return { status: 'clear' as const, reason: 'all-static-meshes-clear', work }
    }
    const clownQuery = (_start: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }) => {
      if (inRegion(end, blockedBox)) return { status: 'blocked' as const, reason: 'surface-contact', work }
      return { status: 'clear' as const, reason: 'all-static-meshes-clear', work }
    }
    state.meshNavigationResult = {
      status: 'ready',
      diagnostics: { islands: [{ islandId: 'reef-fresh-arch' }] },
      meshNavigation: {
        movementBudget: { maxNodeVisits: 2048, maxTriangleTests: 4096 },
        queryCapsule: generalQuery,
        queryCapsuleForSpecies: { 'ocellaris-clownfish': clownQuery },
      },
    }

    const services = [
      service('occluded-tang', 'yellow-tang'),
      service('visible-tang', 'blue-tang'),
      service('hosting-clown', 'ocellaris-clownfish'),
    ]
    await start(services)
    await vi.waitFor(() => expect(state.reefNavigationIslandIds.length).toBeGreaterThan(0))
    await new Promise(resolve => setTimeout(resolve, 0))

    // Place all three fish in front of the mock rock box at distinct X lanes facing +Z so raycasting hits each mesh,
    // while the BVH query represents solid reef occlusion on occluded-tang and host-anemone envelope on hosting-clown.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const occludedFish = state.created.find(f => f.id === 'occluded-tang')!
    const visibleFish = state.created.find(f => f.id === 'visible-tang')!
    const hostingClown = state.created.find(f => f.id === 'hosting-clown')!
    occludedFish.position = { x: -2.0, y: 0.0, z: 1.5 }; occludedFish.yaw = 0
    visibleFish.position = { x: 0.0, y: 0.0, z: 1.5 }; visibleFish.yaw = 0
    hostingClown.position = { x: 2.0, y: 0.0, z: 1.5 }; hostingClown.yaw = 0
    for (const [id, fish] of [['occluded-tang', occludedFish], ['visible-tang', visibleFish], ['hosting-clown', hostingClown]] as const) {
      const root = rootFor(id)
      root.position.set(fish.position.x, fish.position.y, fish.position.z)
      root.rotation.set(0, 0, 0)
      root.updateMatrixWorld(true)
    }
    // Pause so positions stay fixed during visibility and click-picking checks.
    controller.update(services, true)

    const occludedAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="occluded-tang"]')!
    const visibleAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="visible-tang"]')!
    const clownAnchor = overlay.querySelector<HTMLAnchorElement>('a[data-service-id="hosting-clown"]')!

    // Occluded fish: label suppressed, removed from tab order/a11y tree, cannot activate.
    expect(occludedAnchor.dataset.occluded).toBe('true')
    expect(occludedAnchor.getAttribute('aria-hidden')).toBe('true')
    expect(occludedAnchor.tabIndex).toBe(-1)
    expect(occludedAnchor.querySelector<HTMLElement>('.fish-name')!.style.visibility).toBe('hidden')
    expect(controller.canActivate('occluded-tang')).toBe(false)

    // Visible open-water fish: label visible, focusable, native href intact.
    expect(visibleAnchor.dataset.occluded).toBe('false')
    expect(visibleAnchor.getAttribute('aria-hidden')).toBe('false')
    expect(visibleAnchor.tabIndex).toBe(0)
    expect(visibleAnchor.querySelector<HTMLElement>('.fish-name')!.style.visibility).toBe('visible')
    expect(visibleAnchor.href).toBe('https://visible-tang.example.test/')
    expect(controller.canActivate('visible-tang')).toBe(true)

    // Hosting clownfish inside its soft host anemone: remains visible and keeps its native href.
    expect(clownAnchor.dataset.occluded).toBe('false')
    expect(clownAnchor.getAttribute('aria-hidden')).toBe('false')
    expect(clownAnchor.tabIndex).toBe(0)
    expect(clownAnchor.href).toBe('https://hosting-clown.example.test/')
    expect(controller.canActivate('hosting-clown')).toBe(true)

    // Verify pointer body picking at each fish's exact projected skinned triangle centroid:
    // occluded-tang's body click is rejected by the BVH check, while visible-tang and hosting-clown resolve cleanly.
    const zoom = controller.getCameraZoom()
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const toClient = (id: string) => {
      const mesh = meshFor(id)
      mesh.updateWorldMatrix(true, false)
      const centroid = new THREE.Vector3()
      const v = new THREE.Vector3()
      for (let i = 0; i < 3; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
        centroid.add(v)
      }
      centroid.multiplyScalar(1 / 3).project(cam)
      return { x: (centroid.x * 0.5 + 0.5) * 1440, y: (1 - (centroid.y * 0.5 + 0.5)) * 900 }
    }
    const occludedPt = toClient('occluded-tang')
    const visiblePt = toClient('visible-tang')
    const clownPt = toClient('hosting-clown')
    expect(controller.serviceAt(occludedPt.x, occludedPt.y)).toBeUndefined()
    expect(controller.canActivate('occluded-tang', occludedPt.x, occludedPt.y)).toBe(false)
    expect(controller.serviceAt(visiblePt.x, visiblePt.y)).toBe('visible-tang')
    expect(controller.canActivate('visible-tang', visiblePt.x, visiblePt.y)).toBe(true)
    expect(controller.serviceAt(clownPt.x, clownPt.y)).toBe('hosting-clown')
    expect(controller.canActivate('hosting-clown', clownPt.x, clownPt.y)).toBe(true)
  })
})

describe('WebGPU 3D wall heater lifecycle, navigation clearance, and inspection (AQ-176)', () => {
  function mockWebGPU() {
    const renderer = Object.assign(new THREE.WebGLRenderer({}), { getMaxAnisotropy: () => 4 })
    let capturedScene: THREE.Scene | undefined
    const gpu = {
      renderer,
      dispose: vi.fn(),
      setFishShadows: vi.fn(),
      prepareFish: vi.fn(),
      bindPectorals: vi.fn(),
      getBufferSizes: vi.fn(),
      render: vi.fn((scene: THREE.Scene, camera: THREE.Camera) => {
        capturedScene = scene
        renderer.render(scene, camera)
      }),
      particles: vi.fn(() => new THREE.Group()),
      capture: vi.fn(),
      prepare: vi.fn(),
      environment: vi.fn(() => undefined),
    } as unknown as ReefWebGPU
    return { gpu, getScene: () => capturedScene }
  }

  it('ignores setWallHeater on WebGL fallback and mounts/updates/clears the 3D heater on WebGPU', async () => {
    const canvasCtx = {
      canvas: { width: 512, height: 268 },
      fillRect: vi.fn(),
      fillText: vi.fn(),
      fillStyle: '',
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      shadowColor: '',
      shadowBlur: 0,
    } as unknown as CanvasRenderingContext2D
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvasCtx)

    // WebGL path: setWallHeater is a no-op and never inserts a WallHeater mesh.
    await start([service('clown')])
    const frontDisplay = wallHeaterDisplay({
      placement: 'front',
      sensorId: 'coretemp.0:package-id-0',
      reading: {
        status: 'fresh',
        sensorId: 'coretemp.0:package-id-0',
        chip: 'coretemp',
        label: 'Package id 0',
        value: 47.5,
        unit: '°C',
        observedAt: '2026-12-26T18:00:00.000Z',
        ageMs: 100,
      },
    })!
    controller.setWallHeater?.(frontDisplay)
    expect(state.renderer!.scene!.getObjectByName('WallHeater')).toBeUndefined()
    controller.dispose()

    // WebGPU path: mounts WallHeater, registers collision obstacle, wraps mesh navigation, and brightens on hover/tap.
    const webgpu = mockWebGPU()
    const services = [service('clown')]
    anchors(services)
    state.meshNavigationResult = readyMeshNavigation(['reef-fresh-arch'])
    status = vi.fn()
    controller = createAquarium(
      host.querySelector('canvas')!,
      overlay,
      services,
      false,
      status,
      () => null,
      undefined,
      undefined,
      true,
      webgpu.gpu,
    )
    await vi.waitFor(() => expect(status).toHaveBeenLastCalledWith('ready'))
    await new Promise(resolve => setTimeout(resolve, 0))

    controller.setWallHeater?.(frontDisplay)
    const scene = webgpu.getScene()!
    const heaterGroup = scene.getObjectByName('WallHeater') as THREE.Group
    expect(heaterGroup).toBeDefined()
    expect(heaterGroup.visible).toBe(true)

    // Side-glass switch updates orientation and exposes heater obstacle to fish navigation.
    const sideDisplay = wallHeaterDisplay({
      placement: 'side',
      sensorId: 'coretemp.0:package-id-0',
      reading: {
        status: 'fresh',
        sensorId: 'coretemp.0:package-id-0',
        chip: 'coretemp',
        label: 'Package id 0',
        value: 66.2,
        unit: '°C',
        observedAt: '2026-12-26T18:00:00.000Z',
        ageMs: 100,
      },
    })!
    controller.setWallHeater?.(sideDisplay)
    expect(heaterGroup.rotation.y).toBeGreaterThan(0.5)

    // Verify stepSwimmingSchool receives habitat with wall-heater obstacle and wrapped mesh query.
    advance()
    const lastHabitat = vi.mocked(stepSwimmingSchool).mock.calls.at(-1)?.[1]
    expect(lastHabitat?.obstacles.some(obs => obs.id === WALL_HEATER_OBSTACLE_ID)).toBe(true)
    const heaterObstacle = lastHabitat!.obstacles.find(obs => obs.id === WALL_HEATER_OBSTACLE_ID)!
    const center = {
      x: (heaterObstacle.bounds.min.x + heaterObstacle.bounds.max.x) / 2,
      y: (heaterObstacle.bounds.min.y + heaterObstacle.bounds.max.y) / 2,
      z: (heaterObstacle.bounds.min.z + heaterObstacle.bounds.max.z) / 2,
    }
    expect(
      lastHabitat!.meshNavigation!.queryCapsule!(center, center, 0.04, { maxNodeVisits: 100, maxTriangleTests: 100 }).status,
    ).toBe('blocked')

    // Verify hover brightening works on the 3D heater without intercepting fish link clicks.
    const canvas = host.querySelector('canvas')!
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 1440, height: 900, right: 1440, bottom: 900, x: 0, y: 0, toJSON() { return {} },
    })
    const cam = new THREE.PerspectiveCamera(OVERVIEW_CAMERA_FOV_DEGREES, 1440 / 900, 0.1, 60)
    const zoom = controller.getCameraZoom()
    cam.position.set(zoom.targetX, zoom.targetY, zoom.targetZ + zoom.distance)
    cam.lookAt(zoom.targetX, zoom.targetY, zoom.targetZ)
    cam.updateMatrixWorld(true)
    const projected = new THREE.Vector3(center.x, center.y, center.z).project(cam)
    const clientX = (projected.x * 0.5 + 0.5) * 1440
    const clientY = (1 - (projected.y * 0.5 + 0.5)) * 900
    const screen = heaterGroup.getObjectByName('HeaterDisplay') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
    const baseBrightness = screen.material.color.r
    host.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX, clientY, bubbles: true }))
    expect(screen.material.color.r).toBeGreaterThan(baseBrightness)
    host.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', bubbles: true }))
    expect(screen.material.color.r).toBe(baseBrightness)

    // Clicking a fish anchor never triggers heater interception.
    const anchorEl = overlay.querySelector<HTMLAnchorElement>('a')!
    const anchorClick = new MouseEvent('click', { clientX, clientY, bubbles: true, cancelable: true })
    anchorEl.dispatchEvent(anchorClick)
    expect(anchorClick.defaultPrevented).toBe(false)
    expect(screen.material.color.r).toBe(baseBrightness)

    // Tapping the 3D heater directly brightens it and suppresses upper-water feeding gesture.
    const heaterTap = new MouseEvent('click', { clientX, clientY, bubbles: true, cancelable: true })
    host.dispatchEvent(heaterTap)
    expect(heaterTap.defaultPrevented).toBe(true)
    expect(screen.material.color.r).toBeGreaterThan(baseBrightness)

    // Zooming clears heater inspection and dragging to pan from the heater never gets intercepted.
    controller.zoomToFocalArea('left-reef')
    expect(screen.material.color.r).toBe(baseBrightness)
    const beforePan = controller.getCameraZoom()
    host.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, clientX, clientY, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: clientX + 90, clientY, bubbles: true }))
    host.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, clientX: clientX + 90, clientY, bubbles: true }))
    expect(screen.material.color.r).toBe(baseBrightness)
    for (let i = 0; i < 6; i++) state.renderer!.loop?.(500 + i * 100)
    expect(controller.getCameraZoom().targetX).not.toBeCloseTo(beforePan.targetX, 2)

    // Hiding removes the heater obstacle and unblocks mesh navigation through that space.
    controller.setWallHeater?.(undefined)
    expect(heaterGroup.visible).toBe(false)
    expect(lastHabitat!.obstacles.some(obs => obs.id === WALL_HEATER_OBSTACLE_ID)).toBe(false)
    expect(
      lastHabitat!.meshNavigation!.queryCapsule!(center, center, 0.04, { maxNodeVisits: 100, maxTriangleTests: 100 }).status,
    ).toBe('clear')
  })
})
