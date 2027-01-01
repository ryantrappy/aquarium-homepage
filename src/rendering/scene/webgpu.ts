import { WATER_RADIANCE_CUBE_SIZE } from './water-radiance-probe'
import {
  CubeCamera, CubeRenderTarget, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, PMREMGenerator, Vector4, WebGPURenderer,
  type AnimationClip, type BufferGeometry, type Object3D, type PerspectiveCamera, type PointsMaterial, type Scene,
} from 'three/webgpu'
import {
  createWebGPUParticleMaterial,
  createWebGPUPlumeParticleMaterial,
  type WebGPUPlumeParticleKind,
} from './webgpu-particles'
import type { WebGPUReefFlowUniforms } from './webgpu-motion'
import { REEF_FLOW_LIMITS } from './wall-pump-flow'
import { buildAquariumEnvironmentScene, disposeEnvironmentScene } from './environment-map'
import { getSurfaceInputs } from './surface-inputs'
import { resolveReefFreshQuality, type ReefFreshQuality } from './reef-fresh'
import { createWebGPULighting } from './webgpu-lighting'
import type { FishTurningRig } from './fish-turning'
import { bindPectoralStroke } from './fish-pectoral'
import { bindYellowTangGait, prepareYellowTang } from './webgpu-yellow-tang'
import { BLUE_TANG_FIN, bindBlueTangGait, prepareBlueTang } from './webgpu-blue-tang'
import { bindGrouperGait } from './webgpu-grouper'
import { WEBGPU_FIXTURE } from './webgpu-fixture'
import { bakeReefCaustics } from './webgpu-refraction'
import { createWebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import type { WeatherCloudModulation } from './weather-clouds'
import type { HabitatPreset } from '../../lib/habitat-preset'
import type { PhotoperiodWeights } from '../../lib/lighting-settings'
import { createLedReflection } from './webgpu-led-reflection'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { prepareWebGPUClam } from './webgpu-clam'
import { prepareWebGPUTerraceCoral } from './webgpu-terrace'
import { registerWebGPUFishSpecies, tagWebGPUFishSpecies } from './webgpu-species-polish'
import { preparePectoralSweep, registerWebGPUFishFins, tagWebGPUFishFins } from './webgpu-fish-fins'
import { prepareWebGPUMedianFinDisplay } from './webgpu-species-display'
import { prepareWebGPUJaw } from './webgpu-fish-mouth'
import {
  WEBGPU_FISH_SHADOW_SLOTS,
  enhanceWebGPUSandScatter,
  selectWebGPUFishShadowCastersInto,
  type WebGPUFishShadowCaster,
} from './webgpu-sand'
import { prepareWebGPUAnemone } from './webgpu-anemone'

export type ReefWebGPU = Awaited<ReturnType<typeof createReefWebGPU>>

/**
 * Retina displays (`devicePixelRatio >= 1.5`) already oversample 2.25×–4× pixels
 * per CSS pixel and run the linear-HDR corner antialias filter in `webgpu-lighting.ts`.
 * Disabling 4× MSAA on Retina WebGPU avoids multisampled HalfFloat HDR + DepthTexture
 * resolve stalls that previously pushed Standard off the High tier (`AQ-182`).
 */
export function shouldUseWebGPUMSAA(devicePixelRatioValue: number): boolean {
  if (!Number.isFinite(devicePixelRatioValue) || devicePixelRatioValue <= 0) return true
  return devicePixelRatioValue < 1.5
}

// Imported only if the browser exposes WebGPU. No renderer, adapter, GPU
// resource or mutable node graph is shared between aquarium instances.
export async function createReefWebGPU(
  canvas: HTMLCanvasElement,
  fallback: () => void,
  reefQuality?: ReefFreshQuality,
) {
  const max = (reefQuality ?? resolveReefFreshQuality(location.search)) === 'max'
  const renderer = new WebGPURenderer({
    canvas, alpha: false, powerPreference: 'high-performance',
    antialias: !max && shouldUseWebGPUMSAA(devicePixelRatio),
  })
  const target = new CubeRenderTarget(WATER_RADIANCE_CUBE_SIZE, { generateMipmaps: true })
  const led = createLedReflection()
  let surfaces: ReturnType<typeof createSurfaceLibrary> | undefined
  let lighting: ReturnType<typeof createWebGPULighting> | undefined
  let disposed = false
  let failed = false
  function recover(reason: unknown) {
    if (disposed || failed) return
    failed = true
    console.warn('WebGPU stopped, switching the reef to WebGL', reason)
    fallback()
  }
  renderer.onDeviceLost = recover
  renderer.onError = recover
  const dispose = () => {
    if (disposed) return
    disposed = true
    surfaces?.dispose()
    lighting?.dispose()
    led.dispose()
    target.dispose()
    void renderer.dispose().catch(error => console.warn('WebGPU cleanup failed', error))
  }
  try {
    await renderer.init()
    // Three can silently select its own WebGL backend. Use our tested GLSL
    // renderer instead, on a fresh canvas, if the native adapter was denied.
    if (!('isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend)) throw new Error('No WebGPU device')
    // Allocate before its first sample so capture never replaces a bound texture.
    renderer.initRenderTarget(target)
  } catch (error) {
    dispose()
    throw error
  }

  const fishShadowSlots = Array.from({ length: WEBGPU_FISH_SHADOW_SLOTS }, () => new Vector4(0, 0, 0, 0))
  const activeShadowCastersScratch: WebGPUFishShadowCaster[] = []
  const photoperiod = createWebGPUPhotoperiodUniforms()
  const reefFlow: WebGPUReefFlowUniforms = {
    phaseOffset: { value: 0 },
    ampScale: { value: 1 },
    leanX: { value: 0 },
  }
  surfaces = createSurfaceLibrary(renderer, target.texture, led, fishShadowSlots, photoperiod, reefFlow)
  return {
    renderer, dispose, fixture: WEBGPU_FIXTURE, bakeReefCaustics,
    setPhotoperiodWeights(weights: PhotoperiodWeights, weather?: WeatherCloudModulation, habitatPreset: HabitatPreset = 'reef') {
      return photoperiod.apply(weights, weather, habitatPreset)
    },
    setReefFlow(phaseOffset: number, ampScale: number, leanX: number) {
      reefFlow.phaseOffset.value = Number.isFinite(phaseOffset) ? phaseOffset : 0
      reefFlow.ampScale.value = Number.isFinite(ampScale)
        ? Math.min(REEF_FLOW_LIMITS.MAX_CORAL_AMPLITUDE_SCALE, Math.max(1, ampScale))
        : 1
      reefFlow.leanX.value = Number.isFinite(leanX)
        ? Math.min(REEF_FLOW_LIMITS.MAX_CORAL_LEFTWARD_LEAN, Math.max(0, leanX))
        : 0
    },
    setFishShadows(casters: readonly WebGPUFishShadowCaster[]) {
      const active = selectWebGPUFishShadowCastersInto(casters, activeShadowCastersScratch, fishShadowSlots.length)
      for (let i = 0; i < fishShadowSlots.length; i++) {
        const c = active[i]
        if (c) fishShadowSlots[i].set(c.x, c.y, c.z, c.radius)
        else fishShadowSlots[i].set(0, 0, 0, 0)
      }
    },
    prepareFish(id: string, model: Object3D, clip?: AnimationClip) {
      preparePectoralSweep(id, model, clip)
      if (id === 'blue-tang') prepareBlueTang(model)
      if (id === 'yellow-tang') prepareYellowTang(model)
      prepareWebGPUJaw(id, model)
      prepareWebGPUMedianFinDisplay(id, model)
      tagWebGPUFishSpecies(id, model)
      tagWebGPUFishFins(id, model)
    },
    bindPectorals(id: string, model: Object3D, rig: FishTurningRig) {
      if (id === 'flagtail-grouper') return bindGrouperGait(rig)
      if (id === 'yellow-tang') {
        return bindYellowTangGait(rig, !model.getObjectByName('Experimental_pectoral_membrane'))
      }
      if (id === 'blue-tang') {
        return bindBlueTangGait(rig, !model.getObjectByName(BLUE_TANG_FIN))
      }
      if (
        (
          id === 'royal-gramma'
          || id === 'banggai-cardinalfish'
          || id === 'flame-angelfish'
          || id === 'copperband-butterflyfish'
          || id === 'mandarin-dragonet'
          || id === 'lyretail-anthias'
          || id === 'blue-green-chromis'
          || id === 'firefish'
          || id === 'mccoskers-flasher-wrasse'
          || id === 'yellow-watchman-goby'
          || id === 'tailspot-blenny'
          || id === 'six-line-wrasse'
          || id === 'longnose-hawkfish'
          || id === 'heckel-discus'
          || id === 'rio-negro-angelfish'
          || id === 'cardinal-tetra'
          || id === 'rummy-nose-tetra'
          || id === 'adolfos-cory'
          || id === 'starlight-bristlenose'
          || id === 'marbled-hatchetfish'
          || id === 'hockeystick-pencilfish'
          || id === 'flag-cichlid'
          || id === 'cupid-eartheater'
          || id === 'natterers-twig-catfish'
          || id === 'checkerboard-cichlid'
          || id === 'rio-negro-dwarf-cichlid'
        )
        && rig.pectoralLeft
        && rig.pectoralRight
      ) {
        return bindPectoralStroke(id, rig.pectoralLeft, rig.pectoralRight, {
          x: rig.pectoralLeft.position.x,
          y: rig.pectoralLeft.position.y,
          z: rig.pectoralLeft.position.z,
          clearance: 0,
          minimum: id === 'mandarin-dragonet' || id === 'yellow-watchman-goby' || id === 'tailspot-blenny' || id === 'longnose-hawkfish' || id === 'adolfos-cory' || id === 'starlight-bristlenose' || id === 'natterers-twig-catfish' ? .02 : -.06,
          amplitude:
            id === 'mandarin-dragonet' ? .36
            : id === 'banggai-cardinalfish' || id === 'mccoskers-flasher-wrasse' || id === 'six-line-wrasse' || id === 'marbled-hatchetfish' ? .34
            : id === 'copperband-butterflyfish' || id === 'firefish' || id === 'yellow-watchman-goby' || id === 'heckel-discus' || id === 'rio-negro-angelfish' || id === 'flag-cichlid' || id === 'cupid-eartheater' || id === 'checkerboard-cichlid' || id === 'rio-negro-dwarf-cichlid' ? .32
            : id === 'blue-green-chromis' || id === 'tailspot-blenny' || id === 'longnose-hawkfish' || id === 'cardinal-tetra' || id === 'rummy-nose-tetra' || id === 'hockeystick-pencilfish' || id === 'natterers-twig-catfish' ? .30
            : .26,
          lift: id === 'royal-gramma' || id === 'lyretail-anthias' || id === 'blue-green-chromis' || id === 'cardinal-tetra' || id === 'rummy-nose-tetra' || id === 'marbled-hatchetfish' || id === 'hockeystick-pencilfish' ? .14 : .18,
          hz:
            id === 'mandarin-dragonet' ? 1.85
            : id === 'mccoskers-flasher-wrasse' || id === 'six-line-wrasse' || id === 'marbled-hatchetfish' ? 1.75
            : id === 'firefish' || id === 'cardinal-tetra' || id === 'rummy-nose-tetra' || id === 'hockeystick-pencilfish' || id === 'checkerboard-cichlid' || id === 'rio-negro-dwarf-cichlid' ? 1.65
            : id === 'blue-green-chromis' ? 1.55
            : id === 'yellow-watchman-goby' || id === 'tailspot-blenny' || id === 'longnose-hawkfish' || id === 'adolfos-cory' ? 1.42
            : id === 'copperband-butterflyfish' || id === 'heckel-discus' || id === 'rio-negro-angelfish' || id === 'flag-cichlid' || id === 'cupid-eartheater' ? 1.18
            : id === 'starlight-bristlenose' || id === 'natterers-twig-catfish' ? 1.10
            : id === 'banggai-cardinalfish' ? 1.35
            : 1.48,
          feather: id === 'mandarin-dragonet' || id === 'mccoskers-flasher-wrasse' || id === 'six-line-wrasse' ? .22 : .18,
          hoverAsymmetry: id === 'mandarin-dragonet' ? .55 : id === 'firefish' || id === 'yellow-watchman-goby' || id === 'hockeystick-pencilfish' || id === 'checkerboard-cichlid' || id === 'rio-negro-dwarf-cichlid' ? .48 : .40,
          maxSweep: .78,
        })
      }
    },
    getBufferSizes: () => lighting?.getBufferSizes(),
    getPassTimings: () => lighting?.getPassTimings(),
    render(scene: Scene, camera: PerspectiveCamera, seconds: number, shafts: boolean, measureTimings = false) {
      if (failed || disposed) return
      try {
        photoperiod.bioluminescenceTime.value = Number.isFinite(seconds) ? seconds : 0
        lighting ??= createWebGPULighting(renderer, scene, camera, photoperiod)
        lighting.render(seconds, shafts, measureTimings)
      } catch (error) {
        recover(error)
      }
    },
    setSandContacts: surfaces.setSandContacts,
    setClamReaction: surfaces.setClamReaction,
    setAnemoneDeflection: surfaces.setAnemoneDeflection,
    setCoralPolypResponse: surfaces.setCoralPolypResponse,
    // WebGPU point primitives are one pixel wide. Instance textured
    // camera-facing quads using the simulation's existing position array.
    particles(source: BufferGeometry, style: PointsMaterial) {
      const positions = source.getAttribute('position')
      const centers = new InstancedBufferAttribute(positions.array, 3)
      const plane = new PlaneGeometry()
      const geometry = new InstancedBufferGeometry()
      geometry.setIndex(plane.index)
      for (const [key, attr] of Object.entries(plane.attributes)) geometry.setAttribute(key, attr)
      geometry.setAttribute('center', centers)
      const material = createWebGPUParticleMaterial(style, undefined, photoperiod.particleTint, {
        fluorescenceGain: photoperiod.fluorescenceGain,
        timeNode: photoperiod.bioluminescenceTime,
      })
      const mesh = new Mesh(geometry, material)
      mesh.frustumCulled = false
      mesh.onBeforeRender = () => {
        geometry.instanceCount = Math.min(positions.count, source.drawRange.count)
        centers.needsUpdate = true
      }
      source.addEventListener('dispose', () => {
        geometry.dispose()
        material.dispose()
        style.map?.dispose()
      })
      return mesh
    },
    plumeParticles(source: BufferGeometry, style: PointsMaterial, kind: WebGPUPlumeParticleKind) {
      const positions = source.getAttribute('position')
      const plumeStates = source.getAttribute('plumeState')
      const centers = new InstancedBufferAttribute(positions.array, 3)
      const states = new InstancedBufferAttribute(plumeStates.array, 3)
      const plane = new PlaneGeometry()
      const geometry = new InstancedBufferGeometry()
      geometry.setIndex(plane.index)
      for (const [key, attr] of Object.entries(plane.attributes)) geometry.setAttribute(key, attr)
      geometry.setAttribute('center', centers)
      geometry.setAttribute('plumeState', states)
      const material = createWebGPUPlumeParticleMaterial(style, kind)
      const mesh = new Mesh(geometry, material)
      mesh.frustumCulled = false
      mesh.raycast = () => {}
      mesh.userData.shaftNonOccluder = true
      mesh.renderOrder = 3
      mesh.onBeforeRender = () => {
        geometry.instanceCount = Math.min(positions.count, source.drawRange.count)
        centers.needsUpdate = true
        states.needsUpdate = true
      }
      source.addEventListener('dispose', () => {
        geometry.dispose()
        material.dispose()
        style.map?.dispose()
      })
      return mesh
    },
    capture(scene: Scene, excluded: Object3D[]) {
      const camera = new CubeCamera(.1, 60, target)
      camera.position.set(0, 1, 0)
      const visible = excluded.map(object => object.visible)
      const previous = renderer.getRenderTarget()
      try {
        for (const object of excluded) object.visible = false
        camera.update(renderer, scene)
      } finally {
        excluded.forEach((object, i) => { object.visible = visible[i] })
        renderer.setRenderTarget(previous)
      }
    },
    prepare(root: Object3D) {
      root.traverse(object => {
        enhanceWebGPUSandScatter(object)
        prepareWebGPUClam(object)
        prepareWebGPUTerraceCoral(object)
        registerWebGPUFishSpecies(object)
        registerWebGPUFishFins(object)
        prepareWebGPUAnemone(object)
        if (!(object instanceof Mesh)) return
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          const inputs = getSurfaceInputs(material)
          if (inputs) surfaces?.bind(material, inputs)
        }
      })
    },
    environment() {
      const generator = new PMREMGenerator(renderer)
      const scene = buildAquariumEnvironmentScene()
      try {
        const target = generator.fromScene(scene, .04)
        return { texture: target.texture, dispose: () => target.dispose() }
      } finally {
        disposeEnvironmentScene(scene)
        generator.dispose()
      }
    },
  }
}
