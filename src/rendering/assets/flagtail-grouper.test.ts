import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const runtimeGlbPath = resolve(root, 'src/rendering/assets/fish/flagtail-grouper.glb')
const overrideGlbPath = resolve(root, 'src/rendering/assets/splat-fish/overrides/flagtail-grouper.glb')
const blendPath = resolve(root, 'src/rendering/assets/splat-fish/blend/flagtail-grouper.blend')
const inspectionPath = resolve(root, 'src/rendering/assets/splat-fish/overrides/fish-flagtail-grouper-inspection.json')
const strikeClipPath = resolve(root, 'src/rendering/assets/fish/flagtail-grouper-strike-clip.json')
const webpPath = resolve(root, 'public/fish/flagtail-grouper.webp')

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

describe('Flagtail grouper assets (AQ-151)', () => {
  it('ships identical canonical runtime and override GLBs within envelope and budget contracts', () => {
    expect(existsSync(runtimeGlbPath)).toBe(true)
    expect(existsSync(overrideGlbPath)).toBe(true)

    const runtimeBytes = readFileSync(runtimeGlbPath)
    const overrideBytes = readFileSync(overrideGlbPath)
    expect(runtimeBytes.byteLength).toBeLessThanOrEqual(1.5 * 1024 * 1024)
    expect(sha256(runtimeBytes)).toBe(sha256(overrideBytes))

    const doc = readGlbJson(runtimeBytes)
    expect(doc.meshes).toHaveLength(1)
    expect(doc.meshes[0].primitives).toHaveLength(2)

    const [p0, p1] = doc.meshes[0].primitives
    expect(p1.attributes.POSITION).toBe(p0.attributes.POSITION)
    expect(p1.attributes.JOINTS_0).toBe(p0.attributes.JOINTS_0)
    expect(p1.attributes.WEIGHTS_0).toBe(p0.attributes.WEIGHTS_0)

    const triCount = doc.meshes[0].primitives.reduce((sum, p) => sum + doc.accessors[p.indices].count / 3, 0)
    expect(triCount).toBe(7382)

    expect(doc.skins).toHaveLength(1)
    expect(doc.skins[0].joints).toHaveLength(11)
    const jointNames = doc.skins[0].joints.map(i => doc.nodes[i].name)
    expect(jointNames).toEqual(expect.arrayContaining(['spine_0', 'jaw', 'operculum_L', 'operculum_R', 'pectoral_L', 'pectoral_R']))

    expect(doc.animations).toHaveLength(1)
    expect(doc.animations[0].name).toBe('flagtail_grouper_swim')
    for (const ch of doc.animations[0].channels) {
      expect(ch.target.path).toBe('rotation')
    }

    const rootNode = doc.nodes[doc.scenes?.[0]?.nodes[0] ?? 0]
    const reefAsset = rootNode.extras?.reefAsset
    expect(reefAsset).toBeDefined()
    expect(reefAsset!.schema).toBe('reef-asset-v1')
    expect(reefAsset!.kind).toBe('fish')
    expect(reefAsset!.id).toBe('fish-flagtail-grouper')

    const posAcc = doc.accessors[p0.attributes.POSITION]
    for (let axis = 0; axis < 3; axis++) {
      expect(posAcc.max![axis] - posAcc.min![axis]).toBeCloseTo(reefAsset!.dimensionsM[axis], 5)
    }

    const inspection = JSON.parse(readFileSync(inspectionPath, 'utf8')) as {
      extras: { reefAsset: { id: string; dimensionsM: number[] } }
      boundsM: { min: number[]; max: number[] }
    }
    expect(inspection.extras.reefAsset.id).toBe('fish-flagtail-grouper')
    for (let axis = 0; axis < 3; axis++) {
      expect(inspection.extras.reefAsset.dimensionsM[axis]).toBeCloseTo(reefAsset!.dimensionsM[axis], 5)
      expect(inspection.boundsM.max[axis] - inspection.boundsM.min[axis]).toBeCloseTo(reefAsset!.dimensionsM[axis], 4)
    }
  })

  it('persists uncompressed Blender source and compact studio WebP thumbnail', () => {
    expect(existsSync(blendPath)).toBe(true)
    const blendHeader = readFileSync(blendPath).subarray(0, 7).toString('ascii')
    expect(blendHeader).toBe('BLENDER')

    expect(existsSync(webpPath)).toBe(true)
    expect(statSync(webpPath).size).toBeLessThan(75 * 1024)
  })

  it('ships a valid unit-quaternion premade predation strike clip JSON', () => {
    expect(existsSync(strikeClipPath)).toBe(true)
    const clip = JSON.parse(readFileSync(strikeClipPath, 'utf8')) as {
      schema: string
      speciesId: string
      clipName: string
      duration: number
      lungeStartS: number
      suctionStartS: number
      gulpMomentS: number
      tracks: Array<{ bone: string; times: number[]; values: number[] }>
    }
    expect(clip.schema).toBe('fish-strike-clip-v1')
    expect(clip.speciesId).toBe('flagtail-grouper')
    expect(clip.clipName).toBe('flagtail_grouper_strike')
    expect(clip.duration).toBeGreaterThan(2)
    expect(clip.lungeStartS).toBeGreaterThan(0)
    expect(clip.suctionStartS).toBeGreaterThan(clip.lungeStartS)
    expect(clip.gulpMomentS).toBeGreaterThan(clip.suctionStartS)
    expect(clip.gulpMomentS).toBeLessThan(clip.duration)

    expect(clip.tracks).toHaveLength(11)
    const bones = clip.tracks.map(t => t.bone)
    expect(bones).toEqual(expect.arrayContaining(['jaw', 'operculum_L', 'operculum_R']))
    for (const track of clip.tracks) {
      expect(track.values.length).toBe(track.times.length * 4)
      for (let i = 0; i < track.values.length; i += 4) {
        const len = Math.hypot(track.values[i], track.values[i + 1], track.values[i + 2], track.values[i + 3])
        expect(len).toBeCloseTo(1, 3)
      }
    }
  })
})
