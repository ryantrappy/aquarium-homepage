// @vitest-environment happy-dom
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { alphaMaskDimensions, canTapClam, handleArtworkTextureFailure, MAX_ALPHA_MASK_DIMENSION, nearestVisibleIntersection, readArtworkAlpha, textureAlphaAt, type AlphaMask, type SpriteMasks } from './alpha-picking'

function fixture() {
  const texture = new THREE.Texture(); texture.magFilter = THREE.NearestFilter
  const preview = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .2, side: THREE.DoubleSide }))
  preview.position.z = 1; preview.userData.serviceId = 'preview'
  const fish = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); fish.userData.serviceId = 'real-fish'
  const masks: SpriteMasks = new WeakMap()
  masks.set(preview, { texture, pixels: { width: 2, height: 2, alpha: new Uint8Array([0, 255, 255, 255]) } })
  const hit = (x: number, y: number, objects: THREE.Object3D[]) => {
    objects.forEach(object => object.updateMatrixWorld(true))
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1))
    return nearestVisibleIntersection(ray.intersectObjects(objects, false), masks)
  }
  return { texture, preview, fish, masks, hit }
}

describe('direct clam picking', () => {
  it('yields to a foreground fish or opaque preview, including at equal depth, and restores the shared ray', () => {
    const { fish, preview, masks } = fixture()
    const clam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    const ray = new THREE.Raycaster(new THREE.Vector3(-.5, .5, 3), new THREE.Vector3(0, 0, -1), 0, 10)
    const tap = () => canTapClam(ray, [clam], [fish, preview], masks, [clam])
    preview.updateMatrixWorld()
    for (const z of [1, 0, -1]) {
      fish.position.z = z
      fish.updateMatrixWorld()
      expect(tap()).toBe(z < 0)
      expect(ray.far).toBe(10)
    }
    ray.ray.origin.x = .5
    expect(tap()).toBe(false)
    preview.visible = false
    expect(tap()).toBe(true)
    expect(ray.far).toBe(10)
  })

  it('tests rendered surfaces in front only and skips the surroundings on a miss', () => {
    const clam = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    const reef = new THREE.Group()
    const rock = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
    reef.add(rock)
    const rockTest = vi.spyOn(rock, 'raycast')
    const ray = new THREE.Raycaster(new THREE.Vector3(2, 0, 3), new THREE.Vector3(0, 0, -1))
    const tap = () => canTapClam(ray, [clam], [], new WeakMap(), [reef, clam])
    expect(tap()).toBe(false)
    expect(rockTest).not.toHaveBeenCalled()
    ray.ray.origin.x = 0
    rock.position.z = -1
    reef.updateMatrixWorld()
    expect(tap()).toBe(true)
    rock.position.z = 1
    reef.updateMatrixWorld()
    expect(tap()).toBe(false)
    reef.visible = false
    expect(tap()).toBe(true)
    clam.visible = false
    expect(tap()).toBe(false)
  })
})

describe('preview texture-alpha picking', () => {
  it('removes a failed sprite from picking and exposes its native service label', () => {
    const parent = new THREE.Group(), sprite = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial())
    parent.add(sprite)
    const texture = new THREE.Texture(), hitMeshes: THREE.Object3D[] = [sprite, sprite], masks: SpriteMasks = new WeakMap()
    masks.set(sprite, { texture, pixels: { width: 1, height: 1, alpha: new Uint8Array([255]) } })
    const anchor = document.createElement('a')
    anchor.innerHTML = '<span class="fish-name">Paperless</span>'
    document.body.append(anchor)
    const dispose = vi.spyOn(texture, 'dispose')
    handleArtworkTextureFailure(sprite, texture, hitMeshes, masks, anchor)
    expect(parent.children).not.toContain(sprite)
    expect(hitMeshes).toEqual([])
    expect(masks.get(sprite)).toBeUndefined()
    expect(dispose).toHaveBeenCalledOnce()
    expect(anchor.style.visibility).toBe('visible')
    expect(anchor.tabIndex).toBe(0)
    expect(anchor.getAttribute('aria-hidden')).toBe('false')
    expect(anchor.dataset.occluded).toBe('false')
    expect(anchor.dataset.artworkError).toBe('true')
    expect(anchor.querySelector<HTMLElement>('.fish-name')?.style.visibility).toBe('visible')
    anchor.remove()
  })

  it('bounds alpha decode buffers to proportionally downscaled dimensions', () => {
    expect(alphaMaskDimensions(2048, 2048)).toEqual({ width: 512, height: 512 })
    expect(alphaMaskDimensions(2172, 724)).toEqual({ width: 512, height: 171 })
    expect(alphaMaskDimensions(600, 400)).toEqual({ width: 512, height: 341 })
    expect(alphaMaskDimensions(1, 2)).toEqual({ width: 1, height: 2 })
    const drawImage = vi.fn()
    const getImageData = vi.fn((_: number, __: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage, getImageData } as unknown as CanvasRenderingContext2D)
    const image = document.createElement('img')
    Object.defineProperties(image, { naturalWidth: { value: 2172 }, naturalHeight: { value: 724 } })
    const mask = readArtworkAlpha(image)
    expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 512, 171)
    expect(getImageData).toHaveBeenCalledWith(0, 0, 512, 171)
    expect(mask.alpha).toHaveLength(512 * 171)
    expect(Math.max(mask.width, mask.height)).toBeLessThanOrEqual(MAX_ALPHA_MASK_DIMENSION)
    vi.restoreAllMocks()
  })
  it('rejects empty-water corners and selects the real fish behind a transparent preview', () => {
    const { preview, fish, hit } = fixture()
    expect(hit(-.5, .5, [preview])).toBeUndefined()
    expect(hit(-.5, .5, [fish, preview])?.object).toBe(fish)
    expect(hit(.5, .5, [fish, preview])?.object).toBe(preview)
  })
  it('keeps opaque reef in nearest-hit ordering after skipping a transparent preview', () => {
    const { preview, fish, hit } = fixture()
    const reef = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); reef.position.z = .5
    expect(hit(-.5, .5, [fish, reef, preview])?.object).toBe(reef)
    expect(hit(-.5, .5, [fish, reef, preview])?.object.userData.serviceId).toBeUndefined()
  })
  it('uses the same alpha cutoff including equality and material opacity', () => {
    const { preview, texture, masks, hit } = fixture()
    masks.set(preview, { texture, pixels: { width: 1, height: 1, alpha: new Uint8Array([51]) } })
    expect(hit(0, 0, [preview])?.object).toBe(preview) // 51 / 255 == 0.2
    preview.material.opacity = .5
    expect(hit(0, 0, [preview])).toBeUndefined()
    preview.material.opacity = 1
    masks.set(preview, { texture, pixels: { width: 1, height: 1, alpha: new Uint8Array([50]) } })
    expect(hit(0, 0, [preview])).toBeUndefined()
  })
  it('respects texture rotation, repeat, offset, flipY and explicit UV matrices without mutating the hit UV', () => {
    const mask: AlphaMask = { width: 2, height: 2, alpha: new Uint8Array([0, 255, 255, 255]) }
    const texture = new THREE.Texture(); texture.magFilter = THREE.NearestFilter; texture.flipY = false
    const uv = new THREE.Vector2(.25, .25)
    expect(textureAlphaAt(mask, texture, uv)).toBe(0)
    texture.center.set(.5, .5); texture.rotation = Math.PI
    expect(textureAlphaAt(mask, texture, uv)).toBe(1)
    expect(uv.toArray()).toEqual([.25, .25])
    texture.rotation = 0; texture.center.set(0, 0); texture.repeat.set(2, 1); texture.offset.set(.5, 0); texture.wrapS = THREE.RepeatWrapping
    expect(textureAlphaAt(mask, texture, new THREE.Vector2(.1, .25))).toBe(1)
    texture.offset.x = 0
    expect(textureAlphaAt(mask, texture, new THREE.Vector2(.1, .25))).toBe(0)
    texture.repeat.set(1, 1); texture.flipY = true
    expect(textureAlphaAt(mask, texture, uv)).toBe(1)
    texture.flipY = false; texture.matrixAutoUpdate = false; texture.matrix.setUvTransform(.5, 0, 1, 1, 0, 0, 0)
    expect(textureAlphaAt(mask, texture, uv)).toBe(1)
  })
  it('samples linear alpha near texel centers and fails closed until a mask has decoded', () => {
    const { preview, texture, masks, hit } = fixture()
    masks.set(preview, { texture })
    expect(hit(0, 0, [preview])).toBeUndefined()
    const mask: AlphaMask = { width: 2, height: 1, alpha: new Uint8Array([0, 255]) }
    texture.magFilter = THREE.LinearFilter; texture.flipY = false
    expect(textureAlphaAt(mask, texture, new THREE.Vector2(.34, .5))).toBeCloseTo(.18)
    expect(textureAlphaAt(mask, texture, new THREE.Vector2(.36, .5))).toBeCloseTo(.22)
    masks.set(preview, { texture, pixels: mask })
    expect(hit(-.32, 0, [preview])).toBeUndefined()
    expect(hit(-.28, 0, [preview])?.object).toBe(preview)
  })
})
