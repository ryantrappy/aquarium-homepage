import {
  DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardNodeMaterial, NeutralToneMapping,
  PerspectiveCamera, Scene, WebGPURenderer, type Material,
} from 'three/webgpu'
import { abs, dot, float, materialColor, materialEmissive, normalViewGeometry, normalWorldGeometry, positionViewDirection, texture, vec4 } from 'three/tsl'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { measureFishPreview } from './fish-preview-framing'
import { disposeTree } from './dispose-tree'
import { classifyFishMaterialPartRole } from './fish-flex-material'
import { fishModelUrl } from './fish-models'
import { validateAquariumModel } from './model-validation'
import { applyWebGPUSpeciesPolish, getWebGPUFishSpecies, registerWebGPUFishSpecies, tagWebGPUFishSpecies } from './webgpu-species-polish'

const CACHE_SIZE = 4

// Cache compressed GLBs, never decoded maps, geometry or renderer state.
export function createFishPreviewCache() {
  const entries = new Map<string, ArrayBuffer>()
  const invalid = new Set<string>()
  return {
    async read(url: string, signal: AbortSignal) {
      signal.throwIfAborted()
      const cached = entries.get(url)
      if (cached) {
        entries.delete(url)
        entries.set(url, cached)
        return cached
      }
      const response = await fetch(url, { signal, cache: invalid.has(url) ? 'reload' : 'default' })
      if (!response.ok) throw new Error('Fish preview could not be downloaded')
      const bytes = await response.arrayBuffer()
      signal.throwIfAborted()
      return bytes
    },
    remember(url: string, bytes: ArrayBuffer) {
      invalid.delete(url)
      entries.delete(url)
      entries.set(url, bytes)
      if (entries.size > CACHE_SIZE) entries.delete(entries.keys().next().value!)
    },
    forget(url: string, bytes: ArrayBuffer) {
      const current = entries.get(url)
      if (current && current !== bytes) return
      entries.delete(url)
      invalid.add(url)
    },
  }
}

type FishPreviewCache = ReturnType<typeof createFishPreviewCache>

export type FishPreview = {
  setSpinning(spinning: boolean): void
  rotate(radians: number): void
  dispose(): void
}

function studioLight(scene: Scene, color: string, intensity: number, x: number, y: number, z: number) {
  const light = new DirectionalLight(color, intensity)
  light.position.set(x, y, z)
  scene.add(light)
}

function finishMaterials(renderer: WebGPURenderer, root: Group, speciesId: string, webgpu: boolean) {
  if (!webgpu && speciesId !== 'ocellaris-clownfish') return
  tagWebGPUFishSpecies(speciesId, root)
  const replacements = new Map<Material, Map<string, Material>>()
  root.traverse(object => {
    if (!(object instanceof Mesh)) return
    registerWebGPUFishSpecies(object)
    const prepare = (source: Material) => {
      const species = getWebGPUFishSpecies(source)
      if (!species) return source
      const role = classifyFishMaterialPartRole(object.name, source.name)
      const variants = replacements.get(source) ?? new Map<string, Material>()
      const existing = variants.get(role)
      if (existing) return existing
      const material = renderer.library.fromMaterial(source)
      if (!(material instanceof MeshStandardNodeMaterial)) return source
      material.defines = { ...material.defines }
      if (role === 'eye') material.defines.FISH_EYE = true
      if (role === 'fin') material.defines.FISH_FIN = true
      const rim = abs(dot(normalViewGeometry, positionViewDirection)).clamp().oneMinus()
      const polish = applyWebGPUSpeciesPolish(material, species, materialColor.rgb, normalWorldGeometry.y, rim, materialEmissive)
      material.colorNode = vec4(polish.color, material.map ? texture(material.map).a : float(1))
      material.emissiveNode = polish.emission
      variants.set(role, material)
      replacements.set(source, variants)
      return material
    }
    object.material = Array.isArray(object.material) ? object.material.map(prepare) : prepare(object.material)
  })
  for (const source of replacements.keys()) source.dispose()
}

export function mountFishPreview(
  host: HTMLDivElement,
  speciesId: string,
  cache: FishPreviewCache,
  setStatus: (status: 'ready' | 'unavailable') => void,
  spinning: boolean,
): FishPreview {
  const abort = new AbortController()
  const scene = new Scene()
  const specimen = new Group()
  const camera = new PerspectiveCamera(37, 1, 0.01, 100)
  scene.add(specimen, new HemisphereLight('#e9f4ff', '#4f656a', 1.65))
  studioLight(scene, '#fff4e6', 2.4, -3, 4, 5)
  studioLight(scene, '#b9e1fc', 1.35, 2, 2, -4)

  let renderer: WebGPURenderer | undefined
  let device: GPUDevice | undefined
  let framing: ReturnType<typeof measureFishPreview> | undefined
  let frame = 0
  let previousTime: number | undefined
  let ready = false
  let observer: ResizeObserver | undefined

  function dispose() {
    if (abort.signal.aborted) return
    abort.abort()
    cancelAnimationFrame(frame)
    observer?.disconnect()
    disposeTree(specimen)
    specimen.clear()
    renderer?.domElement.remove()
    // Three owns the internally created WebGL canvas and releases its context.
    // The native WebGPU device is ours, including when renderer.init rejects.
    const ownedDevice = device
    if (renderer) void renderer.dispose().catch(() => {}).finally(() => ownedDevice?.destroy())
    else ownedDevice?.destroy()
  }

  function fail() {
    if (abort.signal.aborted) return
    dispose()
    setStatus('unavailable')
  }

  function draw() {
    if (!ready || abort.signal.aborted) return
    try {
      renderer?.render(scene, camera)
    } catch {
      fail()
    }
  }

  function tick(now: number) {
    frame = 0
    if (!ready || !spinning || abort.signal.aborted) return
    const elapsed = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05)
    previousTime = now
    specimen.rotation.y += elapsed * 0.52
    draw()
    startLoop()
  }

  function startLoop() {
    if (ready && spinning && !frame && !abort.signal.aborted) frame = requestAnimationFrame(tick)
  }

  function resize() {
    const { clientWidth, clientHeight } = host
    if (!renderer || !clientWidth || !clientHeight || abort.signal.aborted) return
    renderer.setSize(clientWidth, clientHeight, false)
    framing?.fitCamera(camera, clientWidth / clientHeight)
    draw()
  }

  async function acquireDevice() {
    if (!navigator.gpu || new URLSearchParams(location.search).get('renderer') === 'webgl') return
    try {
      const adapter = await navigator.gpu.requestAdapter()
      if (!abort.signal.aborted) return await adapter?.requestDevice()
    } catch {
      // Three's WebGL backend can still provide the turntable.
    }
  }

  void (async () => {
    const acquiredDevice = await acquireDevice()
    if (abort.signal.aborted) {
      acquiredDevice?.destroy()
      return
    }
    device = acquiredDevice
    renderer = new WebGPURenderer({ alpha: true, antialias: true, device, forceWebGL: !device })
    renderer.onDeviceLost = fail
    renderer.onError = fail
    await renderer.init()
    if (abort.signal.aborted) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.toneMapping = NeutralToneMapping

    const webgpu = 'isWebGPUBackend' in renderer.backend
    const url = fishModelUrl(speciesId, webgpu)
    if (!url) throw new Error('Missing fish preview model')
    const bytes = await cache.read(url, abort.signal)
    if (abort.signal.aborted) return

    const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`)
    let model
    try {
      const loader = new GLTFLoader().setDRACOLoader(draco)
      model = await loader.parseAsync(bytes, new URL('.', url).href)
      if (abort.signal.aborted) {
        disposeTree(model.scene)
        return
      }
      // Own the model before validating it so the failure path disposes it too.
      specimen.add(model.scene)
      validateAquariumModel(model)
      framing = measureFishPreview(model.scene)
      model.scene.position.sub(framing.center)
      specimen.rotation.y = Math.PI * 0.45
      cache.remember(url, bytes)
    } catch (error) {
      if (!abort.signal.aborted) cache.forget(url, bytes)
      throw error
    } finally {
      draco.dispose()
    }

    finishMaterials(renderer, model.scene, speciesId, webgpu)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.append(renderer.domElement)
    observer = new ResizeObserver(resize)
    observer.observe(host)
    ready = true
    resize()
    if (abort.signal.aborted) return
    setStatus('ready')
    startLoop()
  })().catch(fail)

  return {
    setSpinning(next) {
      spinning = next
      if (!spinning) {
        cancelAnimationFrame(frame)
        frame = 0
        previousTime = undefined
      } else {
        startLoop()
      }
    },
    rotate(radians) {
      specimen.rotation.y += radians
      draw()
    },
    dispose,
  }
}
