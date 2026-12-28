// @vitest-environment happy-dom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFishPreviewCache, mountFishPreview, type FishPreview } from './fish-preview'

const fake = vi.hoisted(() => ({
  rendererInit: vi.fn(),
  rendererDispose: vi.fn(),
  render: vi.fn(),
  decode: vi.fn(),
  dracoDispose: vi.fn(),
  loseDevice: vi.fn(),
}))

vi.mock('three/webgpu', async importOriginal => ({
  ...await importOriginal<typeof import('three/webgpu')>(),
  WebGPURenderer: class {
    backend = { isWebGLBackend: true }
    domElement = document.createElement('canvas')
    init = fake.rendererInit
    dispose = fake.rendererDispose
    render = fake.render
    onDeviceLost?: () => void
    constructor() { fake.loseDevice.mockImplementation(() => this.onDeviceLost?.()) }
    setPixelRatio() {}
    setSize() {}
  },
}))

vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    setDRACOLoader() { return this }
    parseAsync = fake.decode
  },
}))

vi.mock('three/addons/loaders/DRACOLoader.js', () => ({
  DRACOLoader: class {
    setDecoderPath() { return this }
    dispose = fake.dracoDispose
  },
}))

const live: FishPreview[] = []

beforeEach(() => {
  vi.resetAllMocks()
  fake.rendererInit.mockResolvedValue(undefined)
  fake.rendererDispose.mockResolvedValue(undefined)
  vi.stubGlobal('ImageBitmap', DecodedBitmap)
})

afterEach(() => {
  for (const preview of live.splice(0)) preview.dispose()
  vi.unstubAllGlobals()
})

class DecodedBitmap {
  close = vi.fn()
}

function testModel() {
  const geometry = new BoxGeometry()
  const map = new Texture()
  // Map disposal also owns the bitmap produced by GLTFLoader.
  const image = new DecodedBitmap()
  map.source.data = image
  const material = new MeshStandardMaterial({ map })
  const scene = new Group().add(new Mesh(geometry, material))
  return {
    gltf: { scene } as GLTF,
    disposeGeometry: vi.spyOn(geometry, 'dispose'),
    disposeMaterial: vi.spyOn(material, 'dispose'),
    disposeTexture: vi.spyOn(map, 'dispose'),
    closeImage: image.close,
  }
}

function fakeCache() {
  return {
    read: vi.fn<ReturnType<typeof createFishPreviewCache>['read']>().mockResolvedValue(new ArrayBuffer(4)),
    remember: vi.fn(),
    forget: vi.fn(),
  }
}

function startPreview(cache: ReturnType<typeof createFishPreviewCache> = fakeCache()) {
  const host = document.createElement('div')
  Object.defineProperties(host, {
    clientWidth: { value: 130 },
    clientHeight: { value: 92 },
  })
  const status = vi.fn()
  const preview = mountFishPreview(host, 'yellow-tang', cache, status, false)
  live.push(preview)
  return { preview, host, status }
}

describe('fish turntable', () => {
  it('renders the selected GLB and disposes its renderer, canvas and all model resources exactly once', async () => {
    const model = testModel()
    fake.decode.mockResolvedValue(model.gltf)
    const { preview, host, status } = startPreview()

    await vi.waitFor(() => expect(status).toHaveBeenCalledWith('ready'))
    expect(host.querySelector('canvas')).not.toBeNull()
    expect(fake.render).toHaveBeenCalledTimes(1)
    preview.rotate(Math.PI / 3)
    expect(fake.render).toHaveBeenCalledTimes(2)

    preview.dispose()
    preview.dispose()
    expect(host.querySelector('canvas')).toBeNull()
    for (const dispose of [fake.rendererDispose, fake.dracoDispose, model.disposeGeometry, model.disposeMaterial, model.disposeTexture, model.closeImage]) {
      expect(dispose).toHaveBeenCalledTimes(1)
    }
  })

  it('aborts pending I/O and disposes a decoded GLB that arrives after teardown', async () => {
    const model = testModel()
    let resolveModel!: (model: GLTF) => void
    fake.decode.mockReturnValue(new Promise<GLTF>(resolve => { resolveModel = resolve }))
    const cache = fakeCache()
    const { preview, host, status } = startPreview(cache)

    await vi.waitFor(() => expect(fake.decode).toHaveBeenCalledTimes(1))
    preview.dispose()
    expect(cache.read.mock.calls[0][1].aborted).toBe(true)
    expect(fake.rendererDispose).toHaveBeenCalledTimes(1)
    resolveModel(model.gltf)
    await vi.waitFor(() => expect(model.closeImage).toHaveBeenCalledTimes(1))
    expect(model.disposeGeometry).toHaveBeenCalledTimes(1)
    expect(model.disposeMaterial).toHaveBeenCalledTimes(1)
    expect(model.disposeTexture).toHaveBeenCalledTimes(1)
    expect(fake.dracoDispose).toHaveBeenCalledTimes(1)
    expect(status).not.toHaveBeenCalled()
    expect(cache.remember).not.toHaveBeenCalled()
    expect(cache.forget).not.toHaveBeenCalled()
    expect(host.querySelector('canvas')).toBeNull()
  })

  it('does not request a model when both preview backends are unavailable', async () => {
    fake.rendererInit.mockRejectedValue(new Error('Context unavailable'))
    const cache = fakeCache()
    const { host, status } = startPreview(cache)

    await vi.waitFor(() => expect(status).toHaveBeenCalledExactlyOnceWith('unavailable'))
    expect(fake.rendererDispose).toHaveBeenCalledTimes(1)
    expect(cache.read).not.toHaveBeenCalled()
    expect(host.querySelector('canvas')).toBeNull()
  })

  it('disposes a renderer that is still initializing and skips its model request', async () => {
    let finishInit!: () => void
    fake.rendererInit.mockReturnValue(new Promise<void>(resolve => { finishInit = resolve }))
    const cache = fakeCache()
    const { preview, host, status } = startPreview(cache)
    await vi.waitFor(() => expect(fake.rendererInit).toHaveBeenCalledTimes(1))

    preview.dispose()
    finishInit()
    await Promise.resolve()
    expect(fake.rendererDispose).toHaveBeenCalledTimes(1)
    expect(cache.read).not.toHaveBeenCalled()
    expect(status).not.toHaveBeenCalled()
    expect(host.querySelector('canvas')).toBeNull()
  })

  it('switches to fallback and disposes the live model if the preview device is lost', async () => {
    const model = testModel()
    fake.decode.mockResolvedValue(model.gltf)
    const { host, status } = startPreview()
    await vi.waitFor(() => expect(status).toHaveBeenCalledExactlyOnceWith('ready'))

    fake.loseDevice()
    fake.loseDevice()
    expect(status.mock.calls).toEqual([['ready'], ['unavailable']])
    expect(fake.rendererDispose).toHaveBeenCalledTimes(1)
    expect(model.closeImage).toHaveBeenCalledTimes(1)
    expect(host.querySelector('canvas')).toBeNull()
  })

  it('retries a failed model on reselection and disposes the invalid mesh', async () => {
    const invalid = testModel()
    const valid = testModel()
    const invalidMesh = invalid.gltf.scene.children[0] as Mesh
    invalidMesh.geometry.deleteAttribute('position')
    const fetchModel = vi.fn(async () => new Response('glTF'))
    vi.stubGlobal('fetch', fetchModel)
    fake.decode.mockResolvedValueOnce(invalid.gltf).mockResolvedValueOnce(valid.gltf)
    const cache = createFishPreviewCache()

    const first = startPreview(cache)
    await vi.waitFor(() => expect(first.status).toHaveBeenCalledExactlyOnceWith('unavailable'))
    expect(invalid.disposeGeometry).toHaveBeenCalledTimes(1)
    expect(invalid.disposeMaterial).toHaveBeenCalledTimes(1)
    expect(invalid.disposeTexture).toHaveBeenCalledTimes(1)
    expect(invalid.closeImage).toHaveBeenCalledTimes(1)

    const second = startPreview(cache)
    await vi.waitFor(() => expect(second.status).toHaveBeenCalledExactlyOnceWith('ready'))
    expect(fetchModel).toHaveBeenCalledTimes(2)
    expect(fetchModel).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ cache: 'reload' }))
    expect(second.host.querySelector('canvas')).not.toBeNull()
  })

  it('protects a newly validated response when an older buffer fails later', async () => {
    const fetchModel = vi.fn(async () => new Response('glTF'))
    vi.stubGlobal('fetch', fetchModel)
    const cache = createFishPreviewCache()
    const { signal } = new AbortController()
    const earlier = await cache.read('/tang.glb', signal)
    const current = await cache.read('/tang.glb', signal)
    cache.remember('/tang.glb', current)
    cache.forget('/tang.glb', earlier)
    expect(await cache.read('/tang.glb', signal)).toBe(current)
    expect(fetchModel).toHaveBeenCalledTimes(2)
  })

  it('reuses recent compressed GLBs and evicts the least recently used response', async () => {
    const fetchModel = vi.fn(async () => new Response('glTF'))
    vi.stubGlobal('fetch', fetchModel)
    const cache = createFishPreviewCache()
    const { signal } = new AbortController()

    const clown = await cache.read('/clown.glb', signal)
    cache.remember('/clown.glb', clown)
    for (const id of ['tang', 'grouper', 'wrasse']) {
      const url = `/${id}.glb`
      cache.remember(url, await cache.read(url, signal))
    }
    expect(await cache.read('/clown.glb', signal)).toBe(clown)
    expect(fetchModel).toHaveBeenCalledTimes(4)
    cache.remember('/firefish.glb', await cache.read('/firefish.glb', signal))
    await cache.read('/tang.glb', signal)
    expect(fetchModel).toHaveBeenCalledTimes(6)
  })
})
