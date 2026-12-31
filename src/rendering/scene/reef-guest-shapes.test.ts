import { readFileSync } from 'node:fs'
import { AnimationMixer, MeshStandardMaterial, SkinnedMesh, Vector3, type BufferGeometry } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { expect, it, vi } from 'vitest'
import { REEF_GUESTS } from '../../lib/reef-stocking'
import { fitReefGuest } from './reef-guest-shapes'

it.each(Object.values(REEF_GUESTS))('fits and releases the $id skin without altering the shared model', async guest => {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL(`../assets/fish/${guest.rig}.glb`, import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const model = clone(scene)
  const meshes: SkinnedMesh[] = []
  model.traverse(mesh => { if (mesh instanceof SkinnedMesh) meshes.push(mesh) })
  const templates = meshes.map(mesh => mesh.geometry)
  const before = templates.map(g => g.getAttribute('position').array.slice())
  const released = vi.fn()
  const shared = vi.fn()
  templates.forEach(g => g.addEventListener('dispose', shared))
  const release = fitReefGuest(model, guest.id)
  expect(meshes.length).toBe(2)
  meshes.forEach(({ geometry: g }, i) => {
    expect(g).not.toBe(templates[i])
    expect(g.getAttribute('skinWeight').array).toEqual(templates[i].getAttribute('skinWeight').array)
    expect(g.getAttribute('skinIndex').array).toEqual(templates[i].getAttribute('skinIndex').array)
    expect(g.getAttribute('position').array.every(Number.isFinite)).toBe(true)
    expect(templates[i].getAttribute('position').array).toEqual(before[i])
    g.addEventListener('dispose', released)
  })
  const body = meshes[0]
  function activeExtents(g: BufferGeometry) {
    const span = new Vector3()
    for (const i of g.index!.array) span.max(new Vector3().fromBufferAttribute(g.getAttribute('position'), i))
    return span
  }
  const extent = activeExtents(body.geometry)
  if (guest.id === 'moorish-idol') expect(extent.y).toBeGreaterThan(1.1)
  if (guest.id === 'longspine-porcupinefish') expect(extent.x).toBeGreaterThan(.3)
  if (guest.id === 'four-stripe-damselfish') expect(extent.y).toBeGreaterThan(.65)
  const mixer = new AnimationMixer(model)
  mixer.clipAction(animations[0]).play()
  const tail = Array.from(body.geometry.index!.array).find(i => body.geometry.attributes.position.getZ(i) < -.9)!
  const sample = (time: number) => {
    mixer.setTime(time)
    model.updateMatrixWorld(true)
    return body.getVertexPosition(tail, new Vector3())
  }
  expect(sample(0).distanceTo(sample(.21))).toBeGreaterThan(.0001)
  release()
  expect(released).toHaveBeenCalledTimes(meshes.length)
  expect(shared).not.toHaveBeenCalled()
})
