import { readFileSync } from 'node:fs'
import { MeshBasicMaterial, SkinnedMesh } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'

async function loadFish(species: string) {
  const bytes = readFileSync(new URL(`./splat-fish/${species}.glb`, import.meta.url))
  const loader = new GLTFLoader().register(() => ({
    name: 'geometry-only',
    loadMaterial: async () => new MeshBasicMaterial(),
  }))
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  const meshes: SkinnedMesh[] = []
  scene.traverse(node => { if (node instanceof SkinnedMesh) meshes.push(node) })
  return meshes
}

// Bind-space Y below the pelvic root, +Z forward of the anal fin. Check actual
// triangle edges, including UV splits, rather than relying on the overall bounds.
it.each([
  ['firefish', -0.231, 0.30, -0.333],
  ['tailspot-blenny', -0.198, 0.18, -0.275],
  ['royal-gramma', -0.265, 0.07, -0.434],
  ['yellow-watchman-goby', -0.221, 0.125, -0.34],
] as const)('%s has a closed pelvic tip at the intended depth', async (species, root, aft, tip) => {
  const [body] = await loadFish(species)
  const positions = body.geometry.getAttribute('position')
  const index = body.geometry.index!
  const edges = new Map<string, number>()
  let lowest = Infinity
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    for (const [j, a] of triangle.entries()) {
      const b = triangle[(j + 1) % 3]
      if (positions.getZ(a) < aft || positions.getZ(b) < aft) continue
      const y = Math.min(positions.getY(a), positions.getY(b))
      if (y >= root - 1e-5) continue
      lowest = Math.min(lowest, y)
      const key = [a, b].map(v => [positions.getX(v), positions.getY(v), positions.getZ(v)].join(',')).sort().join('/')
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  expect(lowest).toBeCloseTo(tip, 3)
  expect([...edges.values()].filter(count => count !== 2)).toEqual([])
})
