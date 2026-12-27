import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error Exercise pure exported override inspector without separate declaration file.
import { extractShapeGuideFromOverride } from '../../../scripts/sync-blender-override.mjs'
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

const AQ169_SPECIES = [
  {
    id: 'flame-angelfish',
    clipName: 'flame_angelfish_reef_swim',
    builderRel: 'src/rendering/modeling/build_fish_flame_angelfish.py',
    expectedLength: 1.994135,
    adultInches: 3.75,
  },
  {
    id: 'copperband-butterflyfish',
    clipName: 'copperband_butterflyfish_glide_swim',
    builderRel: 'src/rendering/modeling/build_fish_copperband_butterflyfish.py',
    expectedLength: 1.994089,
    adultInches: 6.5,
  },
  {
    id: 'mandarin-dragonet',
    clipName: 'mandarin_dragonet_hover_swim',
    builderRel: 'src/rendering/modeling/build_fish_mandarin_dragonet.py',
    expectedLength: 1.99434,
    adultInches: 2.5,
  },
  {
    id: 'lyretail-anthias',
    clipName: 'lyretail_anthias_school_swim',
    builderRel: 'src/rendering/modeling/build_fish_lyretail_anthias.py',
    expectedLength: 1.988816,
    adultInches: 2.5,
  },
] as const

describe('AQ-169 photorealistic studio-profile fish quartet', () => {
  it.each(AQ169_SPECIES)(
    'ships identical canonical runtime and override GLBs within envelope and budget contracts for $id',
    ({ id, clipName, builderRel, expectedLength, adultInches }) => {
      const runtimeGlbPath = resolve(root, `src/rendering/assets/fish/${id}.glb`)
      const overrideGlbPath = resolve(root, `src/rendering/assets/splat-fish/overrides/${id}.glb`)
      const inspectionPath = resolve(root, `src/rendering/assets/splat-fish/overrides/fish-${id}-inspection.json`)

      expect(existsSync(runtimeGlbPath)).toBe(true)
      expect(existsSync(overrideGlbPath)).toBe(true)

      const runtimeBytes = readFileSync(runtimeGlbPath)
      const overrideBytes = readFileSync(overrideGlbPath)
      expect(runtimeBytes.byteLength).toBeLessThanOrEqual(1.15 * 1024 * 1024)
      expect(sha256(runtimeBytes)).toBe(sha256(overrideBytes))

      const doc = readGlbJson(runtimeBytes)
      expect(doc.meshes).toHaveLength(1)
      expect(doc.meshes[0].primitives).toHaveLength(2)

      const [p0, p1] = doc.meshes[0].primitives
      expect(p1.attributes.POSITION).toBe(p0.attributes.POSITION)
      expect(p1.attributes.JOINTS_0).toBe(p0.attributes.JOINTS_0)
      expect(p1.attributes.WEIGHTS_0).toBe(p0.attributes.WEIGHTS_0)

      const triCount = doc.meshes[0].primitives.reduce((sum, p) => sum + doc.accessors[p.indices].count / 3, 0)
      expect(triCount).toBeGreaterThan(5_000)
      expect(triCount).toBeLessThanOrEqual(16_000)

      expect(doc.skins).toHaveLength(1)
      expect(doc.skins[0].joints).toHaveLength(11)
      const jointNames = doc.skins[0].joints.map(i => doc.nodes[i].name)
      expect(jointNames).toEqual([
        'spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5',
        'pectoral_L', 'pectoral_R', 'jaw', 'operculum_L', 'operculum_R',
      ])

      expect(doc.animations).toHaveLength(1)
      expect(doc.animations[0].name).toBe(clipName)
      for (const ch of doc.animations[0].channels) {
        expect(ch.target.path).toBe('rotation')
      }

      const rootNode = doc.nodes[doc.scenes?.[0]?.nodes[0] ?? 0]
      const reefAsset = rootNode.extras?.reefAsset
      expect(reefAsset).toBeDefined()
      expect(reefAsset!.schema).toBe('reef-asset-v1')
      expect(reefAsset!.kind).toBe('fish')
      expect(reefAsset!.id).toBe(`fish-${id}`)

      const posAcc = doc.accessors[p0.attributes.POSITION]
      expect(posAcc.max![2] - posAcc.min![2]).toBeCloseTo(expectedLength, 4)
      const envelope = analyzeFishClipEnvelope(runtimeBytes, {
        expectedSha256: sha256(runtimeBytes),
        clipName: doc.animations[0].name,
        sourceReference: {
          lengthAxis: '+Z',
          lengthM: posAcc.max![2] - posAcc.min![2],
          authority: `AQ-169 Blender studio profile from caudal tip to snout (${id})`,
        },
        adultLengthM: adultInches * 0.0254,
        composition: 'single-clip',
      })
      expect(envelope.status, envelope.status === 'unavailable' ? envelope.reason : '').toBe('ready')

      const guide = extractShapeGuideFromOverride(id, overrideGlbPath)
      expect(guide.longitudinalMultipliers).toHaveLength(16)
      expect(guide.dorsoventralMultipliers).toHaveLength(10)

      const inspection = JSON.parse(readFileSync(inspectionPath, 'utf8')) as {
        extras: { reefAsset: { id: string; dimensionsM: number[]; provenance: { license: string; sourceSha256: string } } }
        boundsM: { min: number[]; max: number[] }
        silhouetteReference?: { relativeDeviationPct: number }
      }
      expect(validateAssetContract(inspection).valid).toBe(true)
      expect(inspection.extras.reefAsset).toEqual(reefAsset)
      expect(inspection.extras.reefAsset.provenance.license).toBe('original')
      expect(inspection.extras.reefAsset.provenance.sourceSha256).toBe(
        sha256(readFileSync(resolve(root, builderRel))),
      )
      expect(inspection.silhouetteReference?.relativeDeviationPct).toBeLessThanOrEqual(8)
    },
  )

  it.each(AQ169_SPECIES)(
    'persists uncompressed Blender source and compact 600x400 studio WebP thumbnail for $id',
    ({ id }) => {
      const blendPath = resolve(root, `src/rendering/assets/splat-fish/blend/${id}.blend`)
      const webpPath = resolve(root, `public/fish/${id}.webp`)
      expect(existsSync(blendPath)).toBe(true)
      expect(readFileSync(blendPath).subarray(0, 7).toString('ascii')).toBe('BLENDER')

      expect(existsSync(webpPath)).toBe(true)
      expect(statSync(webpPath).size).toBeLessThan(75 * 1024)
      const provenance = JSON.parse(readFileSync(resolve(root, 'docs/fish-art-provenance.json'), 'utf8'))
      const profile = provenance.new_generated_png_candidates.find(
        (item: { species_id: string }) => item.species_id === id,
      )
      expect(profile).toBeDefined()
      expect(sha256(readFileSync(resolve(root, profile.archived_original_path)))).toBe(profile.sha256)
      expect(sha256(readFileSync(webpPath))).toBe(profile.optimized_webp.sha256)
      const webp = readFileSync(webpPath)
      expect(webp.toString('ascii', 12, 16)).toBe('VP8X')
      expect(webp[20] & 0x10).toBe(0x10)
      expect([webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1]).toEqual([600, 400])
    },
  )
})
