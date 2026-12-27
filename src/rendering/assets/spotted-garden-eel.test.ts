import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { validateAssetContract } from './contract'
import { analyzeFishClipEnvelope } from './fish-clip-envelope'

const root = resolve(__dirname, '../../..')
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

type GlbDoc = {
  meshes: Array<{
    primitives: Array<{
      attributes: { POSITION: number; JOINTS_0: number; WEIGHTS_0: number }
      indices: number
    }>
  }>
  accessors: Array<{ count: number; min?: number[]; max?: number[] }>
  skins: Array<{ joints: number[] }>
  nodes: Array<{ name?: string; extras?: { reefAsset?: { schema: string; kind: string; dimensionsM: number[]; id: string } } }>
  animations: Array<{ name: string; channels: Array<{ target: { path: string } }> }>
  scenes?: Array<{ nodes: number[] }>
}

function readGlbJson(bytes: Buffer): GlbDoc {
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67)
  const jsonLength = bytes.readUInt32LE(12)
  return JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8')) as GlbDoc
}

describe('AQ-170 original Spotted garden eel asset contract', () => {
  it('ships identical canonical runtime and override GLBs with burrow armature and sway clip', () => {
    const id = 'spotted-garden-eel'
    const runtimeGlbPath = resolve(root, `src/rendering/assets/fish/${id}.glb`)
    const overrideGlbPath = resolve(root, `src/rendering/assets/splat-fish/overrides/${id}.glb`)
    const inspectionPath = resolve(root, `src/rendering/assets/splat-fish/overrides/fish-${id}-inspection.json`)
    const builderPath = resolve(root, 'src/rendering/modeling/build_fish_spotted_garden_eel.py')

    expect(existsSync(runtimeGlbPath)).toBe(true)
    expect(existsSync(overrideGlbPath)).toBe(true)

    const runtimeBytes = readFileSync(runtimeGlbPath)
    const overrideBytes = readFileSync(overrideGlbPath)
    expect(runtimeBytes.byteLength).toBeLessThanOrEqual(1.0 * 1024 * 1024)
    expect(sha256(runtimeBytes)).toBe(sha256(overrideBytes))

    const doc = readGlbJson(runtimeBytes)
    expect(doc.meshes).toHaveLength(1)
    expect(doc.meshes[0].primitives).toHaveLength(2)

    const [p0, p1] = doc.meshes[0].primitives
    expect(p1.attributes.POSITION).toBe(p0.attributes.POSITION)
    expect(p1.attributes.JOINTS_0).toBe(p0.attributes.JOINTS_0)
    expect(p1.attributes.WEIGHTS_0).toBe(p0.attributes.WEIGHTS_0)

    expect(doc.skins).toHaveLength(1)
    const jointNames = doc.skins[0].joints.map(i => doc.nodes[i].name)
    expect(jointNames).toEqual([
      'burrow_0', 'burrow_1', 'burrow_2', 'burrow_3', 'burrow_4', 'burrow_5', 'neck', 'head', 'jaw',
    ])

    expect(doc.animations).toHaveLength(1)
    expect(doc.animations[0].name).toBe('garden_eel_burrow_sway')
    for (const ch of doc.animations[0].channels) {
      expect(ch.target.path).toBe('rotation')
    }

    const rootNode = doc.nodes[doc.scenes?.[0]?.nodes[0] ?? 0]
    const reefAsset = rootNode.extras?.reefAsset
    expect(reefAsset?.schema).toBe('reef-asset-v1')
    expect(reefAsset?.kind).toBe('fish')
    expect(reefAsset?.id).toBe('fish-spotted-garden-eel')

    const posAcc = doc.accessors[p0.attributes.POSITION]
    expect(posAcc.max![2] - posAcc.min![2]).toBeCloseTo(2.0, 4)
    const envelope = analyzeFishClipEnvelope(runtimeBytes, {
      expectedSha256: sha256(runtimeBytes),
      clipName: 'garden_eel_burrow_sway',
      sourceReference: {
        lengthAxis: '+Z',
        lengthM: posAcc.max![2] - posAcc.min![2],
        authority: 'AQ-170 Blender Spotted garden eel (Heteroconger hassi)',
      },
      adultLengthM: 9 * 0.0254,
      composition: 'single-clip',
    })
    expect(envelope.status, envelope.status === 'unavailable' ? envelope.reason : '').toBe('ready')

    const inspection = JSON.parse(readFileSync(inspectionPath, 'utf8'))
    expect(validateAssetContract(inspection).valid).toBe(true)
    expect(inspection.extras.reefAsset.provenance.license).toBe('original')
    expect(inspection.extras.reefAsset.provenance.sourceSha256).toBe(sha256(readFileSync(builderPath)))
  })

  it('persists uncompressed Blender source and 600x400 WebP thumbnail recorded in provenance JSON', () => {
    const blendPath = resolve(root, 'src/rendering/assets/splat-fish/blend/spotted-garden-eel.blend')
    const webpPath = resolve(root, 'public/fish/spotted-garden-eel.webp')
    expect(existsSync(blendPath)).toBe(true)
    expect(readFileSync(blendPath).subarray(0, 7).toString('ascii')).toBe('BLENDER')
    expect(existsSync(webpPath)).toBe(true)
    expect(statSync(webpPath).size).toBeLessThan(75 * 1024)

    const webp = readFileSync(webpPath)
    expect(webp.toString('ascii', 12, 16)).toBe('VP8X')
    expect(webp[20] & 0x10).toBe(0x10)
    expect([webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1]).toEqual([600, 400])

    const provenance = JSON.parse(readFileSync(resolve(root, 'docs/fish-art-provenance.json'), 'utf8'))
    const entry = provenance.original_blender_studio_thumbnails.find(
      (item: { species_id: string }) => item.species_id === 'spotted-garden-eel',
    )
    expect(entry).toBeDefined()
    expect(sha256(webp)).toBe(entry.sha256)
  })
})
