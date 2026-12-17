import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { REEF_FRESH_CORAL_ENTRIES } from './reef-fresh'
import { expandZoanthids } from './zoanthids'
import { growTentacles } from './reef-tentacles'
import { inflateAcan } from './acan-tissue'
import { hammerTissue } from './hammer-coral'

function readMaxColony(index: number) {
  const bytes = readFileSync('public/reef-fresh-hq/' + REEF_FRESH_CORAL_ENTRIES[index].glb_path)
  const size = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + size))
  const prim = gltf.meshes[0].primitives[0]
  const source = new THREE.BufferGeometry()
  for (const [name, key] of [
    ['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD_0'],
    ['uv1', 'TEXCOORD_1'], ['color', 'COLOR_0'], ['index', ''],
  ]) {
    const a = gltf.accessors[key ? prim.attributes[key] : prim.indices]
    if (!a) continue
    const width = a.type === 'SCALAR' ? 1 : Number(a.type.slice(-1))
    const view = gltf.bufferViews[a.bufferView]
    const ArrayType = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array
    const data = new ArrayType(bytes.buffer, bytes.byteOffset + 28 + size + (view.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * width)
    if (key) source.setAttribute(name, new THREE.BufferAttribute(data, width, a.normalized))
    else source.setIndex(new THREE.BufferAttribute(data, 1))
  }
  return source
}

describe('webgpu Standard-tier compact procedural coral LOD', () => {
  it('cuts procedural WebGPU triangle count by >40% on Standard while preserving silhouettes and Max full density', () => {
    const pairs: Array<[string, THREE.BufferGeometry, THREE.BufferGeometry]> = [
      ['zoanthid', expandZoanthids(readMaxColony(15), true, false)!, expandZoanthids(readMaxColony(15), true, true)!],
      ['anemone', growTentacles(readMaxColony(13), false, false)!, growTentacles(readMaxColony(13), false, true)!],
      ['torch', growTentacles(readMaxColony(3), true, false)!, growTentacles(readMaxColony(3), true, true)!],
      ['acan', inflateAcan(readMaxColony(5), false)!, inflateAcan(readMaxColony(5), true)!],
      ['hammer', hammerTissue(readMaxColony(4), true, false)!, hammerTissue(readMaxColony(4), true, true)!],
    ]
    let fullTris = 0
    let compactTris = 0
    for (const [label, full, compact] of pairs) {
      expect(full.index, `${label} full`).not.toBeNull()
      expect(compact.index, `${label} compact`).not.toBeNull()
      const fTris = full.index!.count / 3
      const cTris = compact.index!.count / 3
      fullTris += fTris
      compactTris += cTris
      expect(cTris, `${label} compact < 65% full`).toBeLessThan(fTris * 0.65)
      // Bounding silhouettes stay virtually identical (< 1.5 cm drift).
      expect(Math.abs(compact.boundingSphere!.radius - full.boundingSphere!.radius)).toBeLessThan(0.015)
    }
    expect(compactTris / fullTris).toBeLessThan(0.55)
  })
})
