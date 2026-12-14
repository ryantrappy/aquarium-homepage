import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { bindFishFlexToModel } from './fish-flex-material'
import { prepareYellowTang } from './webgpu-yellow-tang'

async function loadTang() {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async (i: number) => new THREE.MeshStandardMaterial({ transparent: i >= 2 }),
  }))
  const bytes = readFileSync(new URL('../proof/candidate-real-tang.glb', import.meta.url))
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
}

it('retains 15 tapered ray strips and one web per yellow tang shoulder', async () => {
  const { scene } = await loadTang()
  const body = scene.getObjectByName('Cube003_Material001_0') as THREE.SkinnedMesh
  const index = body.geometry.index
  prepareYellowTang(scene)
  prepareYellowTang(scene)
  expect(body.geometry.index).toBe(index)
  const flex = bindFishFlexToModel(scene, 'yellow-tang', 7)!
  const sides = new Set<number>()
  let webCount = 0
  scene.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !mesh.name.startsWith('Experimental_pectoral_membrane')) return
    const { geometry, material } = mesh
    expect(material.transparent && material.vertexColors && !material.depthWrite).toBe(true)
    const { color, position } = geometry.attributes
    expect(color.count).toBe(position.count)
    const indices = geometry.index!.array
    if (position.count === 252) {
      webCount++
      expect(indices.length).toBe(5 * 20 * 6)
      expect(Math.min(...indices)).toBe(126)
      expect(color.getW(231)).toBeLessThan(color.getW(126) * .3)
    } else {
      sides.add(Math.sign(position.getX(0)))
      expect(indices.length).toBe(15 * 18)
      for (let i = 0; i < 15; i++) {
        const strip = indices.slice(i * 18, (i + 1) * 18)
        expect(Math.min(...strip)).toBe(i * 8)
        expect(Math.max(...strip)).toBe(i * 8 + 7)
        expect(color.getW(i * 8 + 7)).toBeLessThan(color.getW(i * 8))
        if (i) expect(position.getY(i * 8 + 7)).toBeGreaterThan(position.getY((i - 1) * 8 + 7))
      }
    }
  })
  expect(sides).toEqual(new Set([-1, 1]))
  expect(webCount).toBe(2)
  flex.dispose()
})
