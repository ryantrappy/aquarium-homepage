import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import {
  SHAFT_BEAM_CELL_M,
  SHAFT_BEAM_GLSL,
  SHAFT_DEPTH_FADE_PER_M,
  SHAFT_WARP_STRENGTH,
  VERIFIED_PINNACLE_CAMERA_FRAMING,
  createVolumetricGodRayCones,
  evaluateGodRayEdgeFade,
  evaluateShaftBeamPattern,
  evaluateVoronoiF1,
  RaymarchedShaftPass,
} from './light-shafts'

function passFixture() {
  let target: THREE.WebGLRenderTarget | null = new THREE.WebGLRenderTarget(8, 8)
  const originalTarget = target
  const draws: Array<{ scene: THREE.Scene; target: THREE.WebGLRenderTarget | null; autoClear: boolean }> = []
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(1440, 900),
    getRenderTarget: () => target,
    setRenderTarget: (next: THREE.WebGLRenderTarget | null) => { target = next },
    render: vi.fn((scene: THREE.Scene) => { draws.push({ scene, target, autoClear: renderer.autoClear }) }),
  }
  return { renderer, originalTarget, draws }
}

describe('shaft render pass compositing and recovery', () => {
  it('stores weighted radiance without blending and adds it once without source-alpha attenuation', () => {
    const { renderer, originalTarget, draws } = passFixture()
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    pass.renderShafts()
    const march = (draws[0].scene.children[0] as THREE.Mesh).material as THREE.ShaderMaterial
    const composite = (draws[1].scene.children[0] as THREE.Mesh).material as THREE.ShaderMaterial
    expect(march.blending).toBe(THREE.NoBlending)
    expect(composite.blending).toBe(THREE.AdditiveBlending)
    expect(composite.premultipliedAlpha).toBe(true)
    // Three WebGLState uses ONE/ONE for premultiplied additive output.
    // A radiance of 0.02 must remain 0.02, rather than 0.02 * sourceAlpha.
    const sourceRadiance = 0.02
    const sourceAlpha = 0.1
    const sourceFactor = composite.premultipliedAlpha ? 1 : sourceAlpha
    expect(sourceRadiance * sourceFactor).toBe(sourceRadiance)
    expect(draws[1].target).toBe(originalTarget)
    expect(draws[1].autoClear).toBe(false)
    expect(renderer.getRenderTarget()).toBe(originalTarget)
    expect(renderer.autoClear).toBe(true)
    pass.dispose()
    originalTarget.dispose()
  })

  it('caches only rigid silhouettes and refreshes them after changes to the camera, reef or target', () => {
    const { renderer, draws, originalTarget } = passFixture()
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera()
    const rock = new THREE.Mesh(new THREE.BoxGeometry()), fish = new THREE.Mesh(new THREE.BoxGeometry())
    rock.userData.shaftStaticOccluder = true
    const mount = new THREE.Group()
    mount.add(rock)
    scene.add(mount, fish)
    const samples: boolean[] = []
    const draw = renderer.render.getMockImplementation()!
    renderer.render.mockImplementation(s => {
      if (s === scene) {
        samples.push(rock.visible)
        expect(fish.visible).toBe(true)
      }
      draw(s)
    })
    const frame = () => {
      const prior = draws.length
      pass.renderDepth(scene, camera)
      expect(renderer.getRenderTarget()).toBe(originalTarget)
      return draws.length - prior
    }
    expect(frame()).toBe(1) // First frame uses combined depth.
    expect(frame()).toBe(2) // Stationary camera, build the cache once.
    const cached = draws[1].target!
    expect(cached.depthTexture).not.toBe(draws[2].target!.depthTexture)
    expect(draws[1].scene.children).toHaveLength(1)
    expect((draws[1].scene.children[0] as THREE.Mesh).geometry).toBe(rock.geometry)
    fish.position.x++
    expect(frame()).toBe(1)
    expect(samples).toEqual([true, false, false])
    expect(rock.visible).toBe(true)
    mount.position.x++
    expect(frame()).toBe(2)
    camera.position.z++
    expect(frame()).toBe(1)
    expect(samples.at(-1)).toBe(true)
    expect(frame()).toBe(2)
    camera.fov = 38
    camera.updateProjectionMatrix()
    expect(frame()).toBe(1)
    expect(frame()).toBe(2)
    pass.setSize(402, 874)
    expect(frame()).toBe(2)
    expect(cached.width).toBe(402)
    pass.invalidateDepth()
    expect(frame()).toBe(2)
    mount.visible = false
    expect(frame()).toBe(1)
    expect(draws[1].scene.children).toHaveLength(0)
    mount.visible = true
    expect(frame()).toBe(2)
    const dispose = vi.spyOn(cached, 'dispose')
    const geometryDispose = vi.spyOn(rock.geometry, 'dispose')
    pass.dispose()
    expect(dispose).toHaveBeenCalledOnce()
    expect(geometryDispose).not.toHaveBeenCalled()
    originalTarget.dispose()
  })

  it('restores the original mesh and retries if building static depth fails', () => {
    const { renderer, originalTarget } = passFixture()
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera()
    const rock = new THREE.Mesh()
    rock.userData.shaftStaticOccluder = true
    scene.add(rock)
    pass.renderDepth(scene, camera)
    renderer.render.mockImplementationOnce(() => { throw new Error('cache unavailable') })
    expect(() => pass.renderDepth(scene, camera)).toThrow('cache unavailable')
    expect(rock.visible).toBe(true)
    expect(renderer.getRenderTarget()).toBe(originalTarget)
    expect(scene.overrideMaterial).toBeNull()
    pass.renderDepth(scene, camera)
    expect(renderer.render).toHaveBeenCalledTimes(4)
    pass.dispose()
    originalTarget.dispose()
  })

  it('restores scene visibility, override material and render target when depth rendering fails', () => {
    const { renderer, originalTarget } = passFixture()
    const visible = new THREE.Object3D(), alreadyHidden = new THREE.Object3D()
    alreadyHidden.visible = false
    const scene = new THREE.Scene()
    const previousMaterial = new THREE.MeshBasicMaterial()
    scene.overrideMaterial = previousMaterial
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer, { nonOccluders: [visible, alreadyHidden] })
    renderer.render.mockImplementation(() => { throw new Error('depth unavailable') })
    expect(() => pass.renderDepth(scene, new THREE.PerspectiveCamera())).toThrow('depth unavailable')
    expect(visible.visible).toBe(true)
    expect(alreadyHidden.visible).toBe(false)
    expect(scene.overrideMaterial).toBe(previousMaterial)
    expect(renderer.getRenderTarget()).toBe(originalTarget)
    pass.dispose()
    originalTarget.dispose()
    previousMaterial.dispose()
  })

  it.each([true, false])('uses a single final composite when the screen filter succeeds (%s)', accepted => {
    const { renderer, originalTarget, draws } = passFixture()
    renderer.setRenderTarget(null)
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    const filter = vi.fn(() => accepted)
    pass.renderShafts(filter)
    expect(filter).toHaveBeenCalledExactlyOnceWith(renderer, draws[0].target!.texture)
    expect(draws).toHaveLength(accepted ? 1 : 2)
    if (!accepted) expect(draws[1]).toMatchObject({ target: null, autoClear: false })
    expect(renderer.getRenderTarget()).toBeNull()
    expect(renderer.autoClear).toBe(true)
    pass.dispose()
    originalTarget.dispose()
  })

  it('keeps the independent shaft copy for offscreen targets', () => {
    const { renderer, originalTarget, draws } = passFixture()
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    const filter = vi.fn(() => true)
    pass.renderShafts(filter)
    expect(filter).not.toHaveBeenCalled()
    expect(draws[1].target).toBe(originalTarget)
    pass.dispose()
    originalTarget.dispose()
  })

  it.each([1, 2])('restores render target and clearing policy after shaft draw failure %i', failedDraw => {
    const { renderer, originalTarget } = passFixture()
    const pass = new RaymarchedShaftPass(renderer as unknown as THREE.WebGLRenderer)
    let draw = 0
    renderer.render.mockImplementation(() => { if (++draw === failedDraw) throw new Error('shaft unavailable') })
    expect(() => pass.renderShafts()).toThrow('shaft unavailable')
    expect(renderer.getRenderTarget()).toBe(originalTarget)
    expect(renderer.autoClear).toBe(true)
    pass.dispose()
    originalTarget.dispose()
  })
})

describe('raymarched shaft beam pattern (AQ-98 / AQ-86)', () => {
  it('returns inverted-Voronoi-F1 columns: bright at cell centres, dark far from them', () => {
    // Find a cell centre by scanning for the pattern maximum, then check
    // the pattern falls off away from it.
    let maxValue = 0
    let maxU = 0
    let maxV = 0
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const value = evaluateShaftBeamPattern((x / 40) * 6, (y / 40) * 6, 0)
        if (value > maxValue) {
          maxValue = value
          maxU = (x / 40) * 6
          maxV = (y / 40) * 6
        }
      }
    }
    expect(maxValue).toBeGreaterThan(0.9)
    expect(evaluateShaftBeamPattern(maxU + SHAFT_BEAM_CELL_M, maxV, 0)).toBeLessThan(maxValue)
    // The field is genuinely patterned, not flat: min and max differ.
    let minValue = 1
    for (let i = 0; i < 200; i++) {
      minValue = Math.min(minValue, evaluateShaftBeamPattern(i * 0.37, i * 0.61, 0))
    }
    expect(minValue).toBeLessThan(0.3)
  })

  it('stays in [0, 1], is deterministic, and is a beam (centre-bright), not a caustic web', () => {
    for (let i = 0; i < 100; i++) {
      const value = evaluateShaftBeamPattern(i * 0.53, i * 0.29, 2.5)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
      expect(evaluateShaftBeamPattern(i * 0.53, i * 0.29, 2.5)).toBe(value)
    }
    // F1 itself is a distance: 0 at a feature point, growing away from it.
    expect(evaluateVoronoiF1(0, 0)).toBeGreaterThanOrEqual(0)
    expect(evaluateVoronoiF1(0, 0)).toBeLessThan(2)
  })

  it('drifts with time via the warp (roots stay anchored) and freezes on pause/reduced-motion', () => {
    const atT0 = evaluateShaftBeamPattern(1.3, 2.1, 0)
    const atT1 = evaluateShaftBeamPattern(1.3, 2.1, 1.2)
    const atT2 = evaluateShaftBeamPattern(1.3, 2.1, 2.7)
    expect(atT1).not.toBe(atT0)
    expect(atT2).not.toBe(atT1)
    expect(evaluateShaftBeamPattern(1.3, 2.1, 5, { paused: true })).toBe(atT0)
    expect(evaluateShaftBeamPattern(1.3, 2.1, 9, { reducedMotion: true })).toBe(atT0)
  })

  it('exports a GLSL mirror with the same beam constants', () => {
    expect(SHAFT_BEAM_GLSL).toContain('shaftBeamPattern')
    expect(SHAFT_BEAM_GLSL).toContain('shaftVoronoiF1')
    expect(SHAFT_BEAM_GLSL).toContain(SHAFT_BEAM_CELL_M.toFixed(2))
    expect(SHAFT_BEAM_GLSL).toContain(SHAFT_WARP_STRENGTH.toFixed(2))
    expect(SHAFT_DEPTH_FADE_PER_M).toBe(0.55)
  })

  it('builds 4-5 volumetric god ray cones with AdditiveBlending, view-dot-normal edge fade, upward pinnacle camera framing, and synchronous freeze (AQ-98)', () => {
    expect(evaluateGodRayEdgeFade({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 })).toBeCloseTo(1, 6)
    expect(evaluateGodRayEdgeFade({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 })).toBe(0)
    expect(evaluateGodRayEdgeFade({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 })).toBe(0)
    const oblique = evaluateGodRayEdgeFade({ x: 0.7, y: 0, z: 0.7 }, { x: 0, y: 0, z: 1 })
    expect(oblique).toBeGreaterThan(0.2)
    expect(oblique).toBeLessThan(0.8)

    expect(VERIFIED_PINNACLE_CAMERA_FRAMING.fovDeg).toBeGreaterThanOrEqual(45)
    expect(VERIFIED_PINNACLE_CAMERA_FRAMING.fovDeg).toBeLessThanOrEqual(50)
    expect(VERIFIED_PINNACLE_CAMERA_FRAMING.upwardTiltRad).toBeGreaterThan(0)
    expect(VERIFIED_PINNACLE_CAMERA_FRAMING.position.z).toBeGreaterThan(VERIFIED_PINNACLE_CAMERA_FRAMING.foregroundFishMaxZ)

    const rig = createVolumetricGodRayCones(5)
    expect(rig.cones).toHaveLength(5)
    for (const cone of rig.cones) {
      const mat = cone.material as THREE.ShaderMaterial
      expect(mat.blending).toBe(THREE.AdditiveBlending)
      expect(mat.depthWrite).toBe(false)
      expect(mat.fragmentShader).toContain('clamp(dot(viewDirection, faceNormal), 0.0, 1.0)')
    }

    rig.update(3.4)
    expect(rig.uniforms.uTime.value).toBeCloseTo(3.4, 5)
    rig.update(8.2, { paused: true })
    expect(rig.uniforms.uTime.value).toBe(0)
    rig.update(8.2, { reducedMotion: true })
    expect(rig.uniforms.uTime.value).toBe(0)
    rig.update(8.2, { hidden: true })
    expect(rig.uniforms.uTime.value).toBe(0)
    rig.dispose()
  })

  it('excludes shaftNonOccluder and transparent depthWrite=false meshes from RaymarchedShaftPass depth prepass (AQ-116)', async () => {
    const { RaymarchedShaftPass } = await import('./light-shafts')
    const scene = new THREE.Scene()
    const opaqueFish = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial())
    const fallbackSprite = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.2 }))
    fallbackSprite.userData.shaftNonOccluder = true
    const translucentFin = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false }))
    scene.add(opaqueFish, fallbackSprite, translucentFin)

    let seenDuringDepth: { opaque: boolean; sprite: boolean; fin: boolean } | undefined
    const fakeRenderer = {
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(128, 128),
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      render: () => {
        seenDuringDepth = {
          opaque: opaqueFish.visible,
          sprite: fallbackSprite.visible,
          fin: translucentFin.visible,
        }
      },
    } as unknown as THREE.WebGLRenderer

    const pass = new RaymarchedShaftPass(fakeRenderer)
    pass.renderDepth(scene, new THREE.PerspectiveCamera())
    expect(seenDuringDepth).toEqual({ opaque: true, sprite: false, fin: false })
    expect(opaqueFish.visible).toBe(true)
    expect(fallbackSprite.visible).toBe(true)
    expect(translucentFin.visible).toBe(true)
    pass.dispose()
  })

  it('suppresses duplicate shadow map updates, disables colorWrite, and caps DPR=2 depth/shaft buffers (AQ-118)', () => {
    const shadowMap = { autoUpdate: true, needsUpdate: true }
    let seenShadowState: { autoUpdate: boolean; needsUpdate: boolean; colorWrite: boolean } | undefined
    const scene = new THREE.Scene()
    const fakeRenderer = {
      shadowMap,
      getDrawingBufferSize: (v: THREE.Vector2) => v.set(2880, 1800),
      getRenderTarget: () => null,
      setRenderTarget: () => {},
      render: () => {
        seenShadowState = {
          autoUpdate: shadowMap.autoUpdate,
          needsUpdate: shadowMap.needsUpdate,
          colorWrite: (scene.overrideMaterial as THREE.Material).colorWrite,
        }
      },
    } as unknown as THREE.WebGLRenderer

    const pass = new RaymarchedShaftPass(fakeRenderer)
    expect(pass.getBufferSizes()).toEqual({ depth: [1440, 900], shaft: [720, 450] })
    pass.setSize(2880, 1800)
    expect(pass.getBufferSizes()).toEqual({ depth: [1440, 900], shaft: [720, 450] })
    pass.renderDepth(scene, new THREE.PerspectiveCamera())
    expect(seenShadowState).toEqual({ autoUpdate: false, needsUpdate: false, colorWrite: false })
    expect(shadowMap.autoUpdate).toBe(true)
    expect(shadowMap.needsUpdate).toBe(true)
    pass.dispose()
  })
})

