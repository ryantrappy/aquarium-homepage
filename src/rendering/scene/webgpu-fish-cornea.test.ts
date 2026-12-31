import { NodeIO } from '@gltf-transform/core'
import { DataTexture, MeshPhysicalNodeMaterial } from 'three/webgpu'
import { vec3 } from 'three/tsl'
import { expect, it } from 'vitest'
import { reefCornealLight, REEF_EYE_PROFILES } from './webgpu-fish-cornea'
import { WEBGPU_FISH_FIN_PROFILES } from './webgpu-fish-fins'

const io = new NodeIO()

it.each(Object.entries(REEF_EYE_PROFILES))('locates the mapped %s cornea on both sides of the head', async (id, profile) => {
  // The species tag comes through the same registry as the fin material.
  expect(Object.hasOwn(WEBGPU_FISH_FIN_PROFILES, id)).toBe(true)
  const model = await io.read(`src/rendering/assets/fish/${id}.glb`)
  const body = model.getRoot().listMeshes()[0].listPrimitives().find(p => p.getMaterial()?.getAlphaMode() === 'OPAQUE')!
  const map = body.getMaterial()!.getMetallicRoughnessTexture()!
  expect(map.getName()).toBe(`${id}-orm`)
  expect(map.getSize()).toEqual([603, 402])
  const pos = body.getAttribute('POSITION')!, uv = body.getAttribute('TEXCOORD_0')!
  const [x, y, rx, ry] = profile
  const nearest = [Infinity, Infinity]
  const p: number[] = [], t: number[] = []
  for (const index of new Set(body.getIndices()!.getArray()!)) {
    uv.getElement(index, t)
    const distance = Math.hypot((t[0] * 1206 - x) / rx, (t[1] * 804 - y) / ry)
    if (distance > 1) continue
    pos.getElement(index, p)
    // No tail, mouth seam or other UV island can receive an eye reflection.
    expect(p[2]).toBeGreaterThan(.40)
    expect(Math.abs(p[0])).toBeGreaterThan(.04)
    const side = p[0] > 0 ? 1 : 0
    nearest[side] = Math.min(nearest[side], distance)
  }
  expect(Math.max(...nearest)).toBeLessThan(.35)
})

it('only adds fixture reflections to the matching body atlas, leaving the maps and roughness intact', () => {
  const node = new MeshPhysicalNodeMaterial()
  const pigment = vec3(.12, .10, .04)
  const albedo = new DataTexture(), orm = new DataTexture()
  orm.name = 'yellow-tang-orm'
  const shade = (id = 'yellow-tang') => reefCornealLight(node, id, pigment)
  expect(shade()).toBeUndefined()
  node.map = albedo
  node.roughnessMap = orm
  expect(shade()?.isNode).toBe(true)
  expect(node.roughnessNode).toBeNull()
  expect(node.roughnessMap).toBe(orm)
  expect(node.map).toBe(albedo)
  expect(shade('blue-tang')).toBeUndefined()
  expect(shade('cardinal-tetra')).toBeUndefined()
  expect(shade('snowflake-moray-eel')).toBeUndefined()
  for (const role of ['FISH_EYE', 'FISH_FIN']) {
    node.defines = { [role]: 1 }
    expect(shade()).toBeUndefined()
  }
  albedo.dispose()
  orm.dispose()
  node.dispose()
})
