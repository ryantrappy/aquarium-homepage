// Run from the repo root with Node and uv. Export actual Max placements, including
// runtime terracing, without opening Blender or relying on a saved camera.
// Use --webgpu for the native coral shapes, including their own overview masks.
import { overviewMasks } from './reef-overview.mjs'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createServer } from 'vite'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as THREE from 'three'

async function readMesh(url) {
  const bytes = readFileSync(url.startsWith('file:') ? new URL(url) : url)
  const size = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + size))
  // Max uses uncompressed buffers. Remove images so GLTFLoader can run in Node.
  delete doc.images
  delete doc.textures
  doc.materials = doc.materials.map(() => ({}))
  bytes.fill(32, 20, 20 + size)
  bytes.write(JSON.stringify(doc), 20, size)
  return (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')).scene
}

const webgpu = process.argv.includes('--webgpu')
const temp = mkdtempSync(join(tmpdir(), 'reef-probes-'))
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } })
try {
  const { assembleReefFreshScene, reefFreshAssetUrls } = await vite.ssrLoadModule('/src/rendering/scene/reef-fresh.ts')
  const { createCaustics } = await vite.ssrLoadModule('/src/rendering/scene/caustics.ts')
  const urls = reefFreshAssetUrls('max', 'public/')
  const coralSources = new Map()
  for (const [id, url] of Object.entries(urls.corals)) coralSources.set(id, await readMesh(url))
  const { reefGroup, rubbleGroup } = assembleReefFreshScene({
    liverockSource: await readMesh(urls.liverock), rubbleSource: await readMesh(urls.rubble),
    coralSources, webgpu, narrow: false, caustics: createCaustics(8), paused: true, reducedMotion: false,
  })
  const overview = await vite.ssrLoadModule('/src/rendering/scene/reef-overview.ts')
  const masks = JSON.stringify(overviewMasks(reefGroup, overview), null, 2) + '\n'
  const maskFile = webgpu ? 'overview-webgpu.json' : 'overview.json'
  writeFileSync(join('src/rendering/assets/reef-fresh', maskFile), masks)
  let offset = 0
  const positions = [], indices = [], surfaces = []
  for (const group of [reefGroup, rubbleGroup]) {
    const inverse = group.matrixWorld.clone().invert()
    group.traverse(mesh => {
      if (!mesh.isMesh) return
      const m = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)
      const attr = mesh.geometry.attributes.position
      const p = new Float32Array(attr.count * 3)
      const v = new THREE.Vector3()
      for (let i = 0; i < attr.count; i++) v.fromBufferAttribute(attr, i).applyMatrix4(m).toArray(p, i * 3)
      const idx = mesh.geometry.index
      const f = Int32Array.from({ length: idx?.count ?? attr.count }, (_, i) => offset + (idx ? idx.getX(i) : i))
      offset += attr.count
      if (webgpu) {
        const { id, role } = mesh.userData.reefPrimitive
        surfaces.push({ id, role, triangles: f.length / 3 })
      }
      positions.push(Buffer.from(p.buffer))
      indices.push(Buffer.from(f.buffer))
    })
  }
  writeFileSync(join(temp, 'points'), Buffer.concat(positions))
  writeFileSync(join(temp, 'faces'), Buffer.concat(indices))
  if (webgpu) writeFileSync(join(temp, 'surfaces.json'), JSON.stringify(surfaces))
  const target = webgpu ? 'visibility-webgpu.bin' : 'visibility.bin'
  execFileSync('uv', ['run', 'scripts/trace-reef-light.py', temp, join('src/rendering/assets/reef-fresh', target)], { stdio: 'inherit' })
} finally {
  await vite.close()
  rmSync(temp, { recursive: true, force: true })
}
