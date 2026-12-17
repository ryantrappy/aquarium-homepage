// Run with Node from the repo root. --check rebuilds in memory and compares
// against the shipped Standard WebGPU files without overwriting anything.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import draco from 'draco3dgltf'
import * as THREE from 'three'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { createServer } from 'vite'

const output = 'src/rendering/assets/reef-fresh/branches-webgpu'
const check = process.argv.includes('--check')
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const bits = { POSITION: 17, NORMAL: 11, COLOR: 10 }
const attributes = { position: 'POSITION', normal: 'NORMAL', color: 'COLOR_0' }
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco.createEncoderModule(),
  'draco3d.decoder': await draco.createDecoderModule(),
})
await MeshoptSimplifier.ready

// A twig forms one closed surface. Each small cup is a separate patch with
// a deliberately open basal ring. Keep the entire patch during reduction.
function components(geometry) {
  const faces = geometry.index.array
  const n = geometry.attributes.position.count
  const parent = Uint32Array.from({ length: n }, (_, i) => i)
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]]
      i = parent[i]
    }
    return i
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = root(faces[i])
    parent[root(faces[i + 1])] = a
    parent[root(faces[i + 2])] = a
  }
  const sizes = new Uint32Array(n)
  for (let i = 0; i < n; i++) sizes[root(i)]++
  return {
    locked: Uint8Array.from(parent, (_, i) => Number(sizes[root(i)] <= 18)),
    cups: sizes.filter(size => size === 18).length,
    bodies: sizes.filter(size => size > 18).length,
  }
}

// Check edge incidence and orientation after the actual runtime crown bend.
// A thin sliver that's harmless at rest can invert on the inside of a bend.
function inspect(geometry, grown) {
  const faces = geometry.index.array
  const p = geometry.attributes.position, q = grown.attributes.position
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), before = a.clone(), after = a.clone()
  const edges = new Map(), failed = new Set()
  function edge(x, y) {
    const key = Math.min(x, y) * p.count + Math.max(x, y)
    const count = (edges.get(key) ?? 0) + 1
    edges.set(key, count)
    if (count > 2) failed.add(x).add(y)
  }
  function area(points, i, out) {
    a.fromBufferAttribute(points, faces[i])
    b.fromBufferAttribute(points, faces[i + 1])
    c.fromBufferAttribute(points, faces[i + 2])
    return out.crossVectors(a.sub(c), b.sub(c))
  }
  for (let i = 0; i < faces.length; i += 3) {
    const x = faces[i], y = faces[i + 1], z = faces[i + 2]
    edge(x, y)
    edge(y, z)
    edge(z, x)
    if (!(area(p, i, before).dot(area(q, i, after)) > 0)) failed.add(x).add(y).add(z)
  }
  const { locked, cups, bodies } = components(geometry)
  assert.equal(bodies, 1)
  let open = 0
  for (const [key, count] of edges) {
    if (count !== 1) continue
    if (!locked[Math.floor(key / p.count)] || !locked[key % p.count]) throw Error('Open edge on twig')
    open++
  }
  assert.equal(open, 6 * cups, 'Only the six edges beneath each cup may be open')
  return { failed, cups }
}

function simplify(source, target, locked, bend) {
  const original = source.index.array
  for (let attempt = 0; attempt < 8; attempt++) {
    const [indices] = MeshoptSimplifier.simplifyWithAttributes(
      Uint32Array.from(original), source.attributes.position.array, 3, source.attributes.normal.array, 3,
      [.002, .002, .002], locked, target * 3, .025, ['LockBorder', 'Regularize'],
    )
    const [remap, count] = MeshoptSimplifier.compactMesh(indices)
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(indices, 1))
    for (const name of Object.keys(attributes)) {
      const values = source.attributes[name].array
      const compact = new Float32Array(3 * count)
      for (let i = 0; i < remap.length; i++) {
        if (remap[i] < count) compact.set(values.subarray(3 * i, 3 * i + 3), 3 * remap[i])
      }
      geometry.setAttribute(name, new THREE.BufferAttribute(compact, 3))
    }
    const { failed } = inspect(geometry, bend(geometry))
    if (!failed.size) return geometry
    // Preserve the one-ring neighbourhood of any new fold or pinched edge.
    for (let i = 0; i < original.length; i += 3) {
      const a = original[i], b = original[i + 1], c = original[i + 2]
      if (failed.has(remap[a]) || failed.has(remap[b]) || failed.has(remap[c])) locked[a] = locked[b] = locked[c] = 1
    }
  }
  throw Error('Unable to reduce branches without damaging the surface')
}

function save(file, bytes) {
  const path = join(output, file)
  if (check) assert.ok(readFileSync(path).equals(bytes), 'Rebuild ' + path)
  else writeFileSync(path, bytes)
}

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, optimizeDeps: { noDiscovery: true } })
try {
  const { REEF_FRESH_CORAL_ENTRIES } = await vite.ssrLoadModule('/src/rendering/scene/reef-fresh.ts')
  const { joinBranchSeams } = await vite.ssrLoadModule('/src/rendering/scene/branch-tissue.ts')
  const { shapeBranchCrown } = await vite.ssrLoadModule('/src/rendering/scene/reef-growth.ts')
  const primitive = doc => doc.getRoot().listMeshes()[0].listPrimitives()[0]
  function read(prim) {
    const mesh = new THREE.BufferGeometry()
    for (const [key, semantic] of Object.entries(attributes)) {
      mesh.setAttribute(key, new THREE.BufferAttribute(prim.getAttribute(semantic).getArray(), 3))
    }
    return joinBranchSeams(mesh.setIndex(new THREE.BufferAttribute(prim.getIndices().getArray(), 1)))
  }
  const assets = []
  if (!check) mkdirSync(output, { recursive: true })
  for (const entry of REEF_FRESH_CORAL_ENTRIES) {
    if (entry.decimate_ratio >= .999 || !entry.id.includes('_acropora_')) continue
    const source = join('public/reef-fresh-hq', entry.glb_path)
    const path = basename(source)
    const input = readFileSync(source)
    const doc = await io.readBinary(input)
    const prim = primitive(doc)
    const full = read(prim)
    const { locked, cups } = components(full)
    const fallback = readFileSync(join('src/rendering/assets/reef-fresh', entry.glb_path))
    const budget = read(primitive(await io.readBinary(fallback))).index.count / 3
    const bend = mesh => shapeBranchCrown(mesh, Math.sign(entry.reef_local_pivot_three[0]), entry.dimensions_three[1], true)
    // Leave room for the new feeding tissue within the original triangle count.
    const reduced = simplify(full, budget - cups * 6, locked, bend)
    for (const [key, semantic] of Object.entries(attributes)) prim.getAttribute(semantic).setArray(reduced.attributes[key].array)
    prim.getIndices().setArray(reduced.attributes.position.count < 65535
      ? Uint16Array.from(reduced.index.array) : reduced.index.array)
    doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({
      encodeSpeed: 4, decodeSpeed: 5, quantizationBits: bits,
    })
    const bytes = await io.writeBinary(doc)
    const result = read(primitive(await io.readBinary(bytes)))
    const mounted = bend(result)
    const inspected = inspect(result, mounted)
    assert.equal(inspected.failed.size, 0, 'Fold or non-manifold edge after Draco compression')
    assert.equal(inspected.cups, cups)
    assert.ok(bytes.length < fallback.length && mounted.index.count / 3 <= budget, 'Standard branch budget exceeded')
    assets.push({
      id: entry.id, source, sourceSha256: sha256(input), sourceBytes: input.length, sourceTriangles: full.index.count / 3,
      path, sha256: sha256(bytes), bytes: bytes.length, triangles: result.index.count / 3, cups,
    })
    save(path, bytes)
    console.log(entry.name, cups, 'cups,', bytes.length, 'bytes,', mounted.index.count / 3, 'mounted triangles')
  }
  const manifest = {
    source: 'Original Reef Fresh Max colonies in this repository. Geometry and vertex pigments only, no textures.',
    generator: 'node scripts/pack-reef-branches.mjs',
    tools: 'Three r' + THREE.REVISION + ' MeshoptSimplifier, glTF Transform 4.5.1, Draco 1.5.9',
    changes: 'Join colour seams. Lock complete radial cups. Simplify the closed branch surface and encode with Draco.',
    quantizationBits: bits, assets,
  }
  save('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'))
} finally {
  await vite.close()
}
