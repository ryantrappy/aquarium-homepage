import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { selectDemoServices } from '../../lib/demo-services'
import { fishModelUrl, modelUrls } from '../scene/fish-models'
import { EXAMPLE_SERVICES } from '../../lib/services'
import { reefFreshAssetUrls } from '../scene/reef-fresh'
import {
  ADAPTIVE_STEP_DOWN_EMA_MS,
  ADAPTIVE_STEP_DOWN_P95_MS,
  ADAPTIVE_STEP_UP_EMA_MS,
  phase0SpeciesIds,
} from '../scene/runtime-quality'
import {
  ASSET_CLASS_BUDGETS,
  DOWNLOAD_BUDGETS,
  FRAME_TIME_BUDGET,
  REEF_DOWNLOAD_BUDGETS,
  GRANDFATHERED_UNCOMPRESSED_ASSET_IDS,
  SUPPLIED_UNCOMPRESSED_ASSET_EXCEPTIONS,
  estimateGpuTextureBytes,
  evaluateAssetBudget,
  evaluateSceneBudgets,
  type AssetBudgetClass,
  type BudgetTexture,
} from './budgets'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../../..')
const ASSETS_DIR = path.join(REPO_ROOT, 'src/rendering/assets')

const pngTexture = (overrides: Partial<BudgetTexture> = {}): BudgetTexture => ({
  mimeType: 'image/png',
  widthPx: 512,
  heightPx: 512,
  bytes: 100_000,
  ...overrides,
})

const ktx2Texture = (overrides: Partial<BudgetTexture> = {}): BudgetTexture => ({
  mimeType: 'image/ktx2',
  widthPx: 512,
  heightPx: 512,
  bytes: 25_000,
  ...overrides,
})

describe('estimateGpuTextureBytes', () => {
  it('costs PNG/JPEG as RGBA8 with mipmaps and KTX2 as BC7', () => {
    // 512x512 RGBA8 + mipmaps: 512*512*4*4/3 = 1,398,101 (floored).
    expect(estimateGpuTextureBytes(pngTexture())).toBe(1_398_101)
    // Same dimensions as BC7: 512*512*1*4/3 = 349,525 (floored) — ~4x smaller.
    expect(estimateGpuTextureBytes(ktx2Texture())).toBe(349_525)
    expect(estimateGpuTextureBytes(pngTexture({ mimeType: 'image/jpeg' }))).toBe(1_398_101)
    // Unknown formats cost as RGBA8: fail closed rather than undercounting.
    expect(estimateGpuTextureBytes(pngTexture({ mimeType: 'image/webp' }))).toBe(1_398_101)
  })
})

describe('evaluateAssetBudget', () => {
  const base = {
    id: 'test-fish',
    assetClass: 'hero-fish' as AssetBudgetClass,
    fileBytes: 1_400_000,
    triangles: 17_000,
    textures: [pngTexture(), pngTexture(), pngTexture()],
    grandfathered: true,
  }

  it('passes an asset inside every cap', () => {
    expect(evaluateAssetBudget(base)).toEqual([])
  })

  it('fails an oversized file, too many triangles, and an oversized texture', () => {
    const violations = evaluateAssetBudget({
      ...base,
      fileBytes: ASSET_CLASS_BUDGETS['hero-fish'].maxFileBytes + 1,
      triangles: ASSET_CLASS_BUDGETS['hero-fish'].maxTriangles + 1,
      textures: [pngTexture({ bytes: ASSET_CLASS_BUDGETS['hero-fish'].maxTextureBytes + 1 })],
    })
    expect(violations.map((v) => v.path)).toEqual(
      expect.arrayContaining(['test-fish.fileBytes', 'test-fish.triangles', 'test-fish.textures[0].bytes']),
    )
  })

  it('fails a texture over the dimension cap and too many maps', () => {
    const violations = evaluateAssetBudget({
      ...base,
      textures: [
        pngTexture({ widthPx: 2048, heightPx: 2048 }),
        pngTexture(),
        pngTexture(),
        pngTexture(),
        pngTexture(),
      ],
    })
    expect(violations.map((v) => v.path)).toEqual(
      expect.arrayContaining(['test-fish.textures[0]', 'test-fish.textures']),
    )
  })

  it('fails GPU texture memory over the per-asset cap', () => {
    // Three 1024 px RGBA8 maps are exactly 16 MiB; a fourth map tips it over.
    const violations = evaluateAssetBudget({
      ...base,
      textures: [
        pngTexture({ widthPx: 1024, heightPx: 1024 }),
        pngTexture({ widthPx: 1024, heightPx: 1024 }),
        pngTexture({ widthPx: 1024, heightPx: 1024 }),
        pngTexture({ widthPx: 1024, heightPx: 1024 }),
      ],
    })
    expect(violations.map((v) => v.path)).toContain('test-fish.gpuTextureBytes')
  })

  it('fails a non-grandfathered asset whose textures are not KTX2', () => {
    const violations = evaluateAssetBudget({ ...base, grandfathered: false })
    expect(violations).toHaveLength(1)
    expect(violations[0].path).toBe('test-fish.textures')
    expect(violations[0].message).toContain('KTX2')
  })

  it('passes a non-grandfathered asset whose textures are all KTX2', () => {
    expect(evaluateAssetBudget({ ...base, grandfathered: false, textures: [ktx2Texture(), ktx2Texture()] })).toEqual([])
  })

  it('scopes the supplied moray PNG exception to its exact GLB hash', () => {
    const moray = {
      ...base,
      id: 'snowflake-moray-eel',
      assetClass: 'supplied-fish' as const,
      fileBytes: 1_294_560,
      triangles: 6_712,
      sha256: SUPPLIED_UNCOMPRESSED_ASSET_EXCEPTIONS['snowflake-moray-eel']!.sha256,
      grandfathered: false,
      textures: [
        pngTexture({ widthPx: 512, heightPx: 512, bytes: 250_476 }),
        pngTexture({ widthPx: 1024, heightPx: 1024, bytes: 745_807 }),
        pngTexture({ widthPx: 256, heightPx: 256, bytes: 44_359 }),
      ],
    }
    expect(evaluateAssetBudget(moray)).toEqual([])
    expect(evaluateAssetBudget({ ...moray, sha256: '0'.repeat(64) }).map((issue) => issue.path))
      .toEqual(expect.arrayContaining(['snowflake-moray-eel.sha256', 'snowflake-moray-eel.textures']))
    expect(evaluateAssetBudget({ ...moray, sha256: '0'.repeat(64), textures: [ktx2Texture()] })).toEqual([])
  })

  it('passes a grandfathered asset with uncompressed textures', () => {
    expect(evaluateAssetBudget(base)).toEqual([])
  })

  it('fails closed on invalid measurements', () => {
    const violations = evaluateAssetBudget({ ...base, fileBytes: -1, triangles: Number.NaN, textures: 'nope' as never })
    expect(violations.length).toBeGreaterThanOrEqual(3)
  })
})

describe('evaluateSceneBudgets', () => {
  const base = {
    phase0FishBytes: 2_786_052,
    totalFishGlbBytes: 19_210_848,
    totalSceneGlbBytes: 35_287_324,
    runtimeGpuTextureBytes: 205_520_866,
  }

  it('passes the measured current scene', () => {
    expect(evaluateSceneBudgets(base)).toEqual([])
  })

  it('fails each total over its budget', () => {
    const violations = evaluateSceneBudgets({
      phase0FishBytes: DOWNLOAD_BUDGETS.phase0FishMaxBytes + 1,
      totalFishGlbBytes: DOWNLOAD_BUDGETS.totalFishGlbMaxBytes + 1,
      totalSceneGlbBytes: DOWNLOAD_BUDGETS.totalSceneGlbMaxBytes + 1,
      runtimeGpuTextureBytes: DOWNLOAD_BUDGETS.runtimeGpuTextureMaxBytes + 1,
    })
    expect(violations.map((v) => v.path)).toEqual([
      'phase0FishBytes',
      'totalFishGlbBytes',
      'totalSceneGlbBytes',
      'runtimeGpuTextureBytes',
    ])
  })
})

/** --- Live-manifest enforcement (AQ-70.3 AC #2) ---
 * Reads the real manifests and GLBs and fails the suite when any asset
 * exceeds its class budget or a non-grandfathered asset lacks compressed
 * texture delivery. This is the automated check: adding or rebuilding an
 * asset must fit the budgets in docs/photorealism-budgets.md. */

function parseGlb(buf: Buffer) {
  expect(buf.readUInt32LE(0)).toBe(0x46546c67)
  expect(buf.readUInt32LE(4)).toBe(2)
  const jsonLen = buf.readUInt32LE(12)
  const doc = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const binLen = buf.readUInt32LE(20 + jsonLen)
  const binary = buf.subarray(20 + jsonLen + 8, 20 + jsonLen + 8 + binLen)
  return { doc, binary }
}

function pngDimensions(chunk: Buffer): { widthPx: number; heightPx: number } | null {
  if (chunk.length < 24 || !chunk.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return null
  return { widthPx: chunk.readUInt32BE(16), heightPx: chunk.readUInt32BE(20) }
}

function webpDimensions(chunk: Buffer) {
  if (chunk.length < 30 || chunk.toString('ascii', 0, 4) !== 'RIFF' || chunk.toString('ascii', 8, 12) !== 'WEBP') return null
  switch (chunk.toString('ascii', 12, 16)) {
    case 'VP8 ':
      return { widthPx: chunk.readUInt16LE(26) & 0x3fff, heightPx: chunk.readUInt16LE(28) & 0x3fff }
    case 'VP8L': {
      const bits = chunk.readUInt32LE(21)
      return { widthPx: (bits & 0x3fff) + 1, heightPx: ((bits >>> 14) & 0x3fff) + 1 }
    }
    case 'VP8X':
      return { widthPx: chunk.readUIntLE(24, 3) + 1, heightPx: chunk.readUIntLE(27, 3) + 1 }
    default: return null
  }
}

function jpegDimensions(chunk: Buffer): { widthPx: number; heightPx: number } | null {
  // Walk JPEG markers to the first baseline/extended SOF segment.
  let i = 2
  while (i + 9 < chunk.length) {
    if (chunk[i] !== 0xff) {
      i += 1
      continue
    }
    const marker = chunk[i + 1]
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2
      continue
    }
    const length = chunk.readUInt16BE(i + 2)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { heightPx: chunk.readUInt16BE(i + 5), widthPx: chunk.readUInt16BE(i + 7) }
    }
    i += 2 + length
  }
  return null
}

const BASIS_EXTENSION = 'KHR_texture_basisu'
const KTX2_IDENTIFIER = Buffer.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a])

function ktx2Dimensions(chunk: Buffer): { widthPx: number; heightPx: number } | null {
  // KTX2 uses an 80-byte header. Basis data has vkFormat = VK_FORMAT_UNDEFINED.
  if (chunk.length < 80 || !chunk.subarray(0, 12).equals(KTX2_IDENTIFIER) || chunk.readUInt32LE(12) !== 0) return null
  const supercompression = chunk.readUInt32LE(44)
  const descriptorOffset = chunk.readUInt32LE(48)
  const descriptorLength = chunk.readUInt32LE(52)
  if (descriptorOffset < 80 || descriptorLength < 28 || descriptorOffset + descriptorLength > chunk.length) return null
  // Color model follows the descriptor's total size and 8-byte block header.
  const colorModel = chunk[descriptorOffset + 12]
  const isEtc1s = colorModel === 163 && supercompression === 1 // ETC1S + BasisLZ
  const isUastc = colorModel === 166 && (supercompression === 0 || supercompression === 2) // UASTC, optionally Zstd
  if (!isEtc1s && !isUastc) return null
  return { widthPx: chunk.readUInt32LE(20), heightPx: chunk.readUInt32LE(24) }
}

function glbTextures(doc: any, binary: Buffer): BudgetTexture[] {
  const bufferViews: any[] = doc.bufferViews ?? []
  const basisSources = new Set<number>()
  for (const texture of doc.textures ?? []) {
    const basis = texture.extensions?.[BASIS_EXTENSION]
    if (!basis) continue
    expect(doc.extensionsUsed ?? []).toContain(BASIS_EXTENSION)
    if (texture.source === undefined) expect(doc.extensionsRequired ?? []).toContain(BASIS_EXTENSION)
    expect(doc.images?.[basis.source]?.mimeType, 'Basis texture source must be a KTX2 image').toBe('image/ktx2')
    basisSources.add(basis.source)
  }
  return (doc.images ?? []).map((image: any, index: number) => {
    const view = bufferViews[image.bufferView]
    const offset = view?.byteOffset ?? 0
    const length = view?.byteLength
    const label = `image ${image.name ?? image.bufferView}`
    expect(view?.buffer, `${label} must reference an embedded GLB buffer view`).toBe(0)
    expect(Number.isSafeInteger(offset) && offset >= 0 && Number.isSafeInteger(length) && length > 0 && offset + length <= binary.length,
      `${label} buffer view must fit in the GLB binary chunk`).toBe(true)
    const chunk = binary.subarray(offset, offset + length)
    const mimeType: string = image.mimeType ?? ''
    if (mimeType === 'image/ktx2') expect(basisSources.has(index), `${label} must use KHR_texture_basisu`).toBe(true)
    const dims =
      mimeType === 'image/png'
        ? pngDimensions(chunk)
        : mimeType === 'image/jpeg'
          ? jpegDimensions(chunk)
          : mimeType === 'image/ktx2'
            ? ktx2Dimensions(chunk)
            : mimeType === 'image/webp' ? webpDimensions(chunk) : null
    expect(dims, `${label} (${mimeType}) must have parseable dimensions`).not.toBeNull()
    return { mimeType, widthPx: dims!.widthPx, heightPx: dims!.heightPx, bytes: length }
  })
}

function glbTriangles(doc: any): number {
  let triangles = 0
  for (const mesh of doc.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4
      if (mode !== 4 && mode !== 5 && mode !== 6) continue // Points and lines do not contribute triangles.
      const accessorIndex = primitive.indices ?? primitive.attributes?.POSITION
      const count = doc.accessors?.[accessorIndex]?.count
      expect(Number.isSafeInteger(count) && count >= 3 && (mode !== 4 || count % 3 === 0),
        'triangle primitive requires a valid accessor count').toBe(true)
      triangles += mode === 4 ? count / 3 : count - 2
    }
  }
  return triangles
}

describe('GLB budget measurements', () => {
  it('counts indexed, non-indexed, strip and fan triangles while excluding lines', () => {
    const doc = {
      accessors: [{ count: 90_000 }, { count: 6 }, { count: 5 }],
      meshes: [{ primitives: [
        { attributes: { POSITION: 0 } },
        { attributes: { POSITION: 0 }, indices: 1 },
        { attributes: { POSITION: 2 }, mode: 5 },
        { attributes: { POSITION: 0 }, indices: 1, mode: 6 },
        { attributes: { POSITION: 1 }, indices: 1, mode: 1 },
      ] }],
    }
    expect(glbTriangles(doc)).toBe(30_009)
  })

  it('rejects missing triangle accessor counts rather than undercounting', () => {
    expect(() => glbTriangles({ meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }] }))
      .toThrow('triangle primitive requires a valid accessor count')
  })

  const doc = {
    extensionsUsed: [BASIS_EXTENSION],
    extensionsRequired: [BASIS_EXTENSION],
    textures: [{ extensions: { [BASIS_EXTENSION]: { source: 0 } } }],
    images: [{ mimeType: 'image/ktx2', bufferView: 0 }],
    bufferViews: [{ buffer: 0, byteLength: 148 }],
  }

  function uastcContainer() {
    const bytes = Buffer.alloc(148)
    bytes.set(KTX2_IDENTIFIER)
    bytes.writeUInt32LE(1, 16) // type size
    bytes.writeUInt32LE(4, 20)
    bytes.writeUInt32LE(4, 24)
    bytes.writeUInt32LE(1, 36) // face count
    bytes.writeUInt32LE(1, 40) // level count
    bytes.writeUInt32LE(104, 48) // data format descriptor offset
    bytes.writeUInt32LE(28, 52) // data format descriptor byte length
    bytes.writeBigUInt64LE(132n, 80) // level data offset
    bytes.writeBigUInt64LE(16n, 88) // level byte length
    bytes.writeBigUInt64LE(16n, 96) // uncompressed level byte length
    bytes.writeUInt32LE(28, 104) // data format descriptor total size
    bytes[116] = 166 // UASTC color model
    return bytes
  }

  it('measures an embedded Basis texture referenced by the glTF extension', () => {
    const uastc = uastcContainer()
    const etc1s = uastcContainer()
    etc1s.writeUInt32LE(1, 44) // BasisLZ supercompression
    etc1s[116] = 163 // ETC1S color model
    const expected = [{ mimeType: 'image/ktx2', widthPx: 4, heightPx: 4, bytes: 148 }]
    expect(glbTextures(doc, uastc)).toEqual(expected)
    expect(glbTextures(doc, etc1s)).toEqual(expected)
  })

  it('rejects a MIME-only KTX2 claim and a KTX2 image without a Basis reference', () => {
    const fakeContainer = uastcContainer()
    fakeContainer[0] = 0
    expect(() => glbTextures(doc, fakeContainer)).toThrow('must have parseable dimensions')
    expect(() => glbTextures({ ...doc, textures: [{ source: 0 }] }, uastcContainer())).toThrow('must use KHR_texture_basisu')
  })

  it('rejects KTX2 containers that claim an uncompressed color format', () => {
    const rawRgbaContainer = uastcContainer()
    rawRgbaContainer.writeUInt32LE(37, 12) // VK_FORMAT_R8G8B8A8_UNORM
    expect(() => glbTextures(doc, rawRgbaContainer)).toThrow('must have parseable dimensions')
    const rawColorModel = uastcContainer()
    rawColorModel[116] = 1 // RGBSDA
    expect(() => glbTextures(doc, rawColorModel)).toThrow('must have parseable dimensions')
  })
})

function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

interface LiveAsset {
  id: string
  assetClass: AssetBudgetClass
  fileBytes: number
  triangles: number
  textures: BudgetTexture[]
  sha256: string
  grandfathered: boolean
}
type RuntimeSuppliedAssetManifestEntry = {
  id: string
  path: string
  assetClass: AssetBudgetClass
  bytes: number
  sha256: string
  triangles: number
  textures: BudgetTexture[]
}

function loadLiveAssets(): LiveAsset[] {
  const specs: { manifest: string; dir: string; assetClass: (kind: string) => AssetBudgetClass }[] = [
    { manifest: 'fish/manifest.json', dir: 'fish', assetClass: () => 'hero-fish' },
    {
      manifest: 'corals/manifest.json',
      dir: 'corals',
      assetClass: (kind) => (kind === 'rock' ? 'rock' : 'coral'),
    },
    { manifest: 'splat-fish/manifest.json', dir: 'splat-fish', assetClass: () => 'background-fish' },
  ]
  const assets: LiveAsset[] = []
  for (const spec of specs) {
    const manifest = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, spec.manifest), 'utf8')) as {
      assets: { id: string; file: string; bytes: number; sha256: string; kind: string }[]
      runtimeSuppliedAssets?: RuntimeSuppliedAssetManifestEntry[]
    }
    for (const entry of manifest.assets) {
      const glbPath = path.join(ASSETS_DIR, spec.dir, entry.file)
      const glbBytes = fs.readFileSync(glbPath)
      expect(glbBytes.length, entry.id).toBe(entry.bytes)
      expect(sha256Hex(glbBytes), entry.id).toBe(entry.sha256)
      const { doc, binary } = parseGlb(glbBytes)
      assets.push({
        id: entry.id,
        assetClass: spec.assetClass(entry.kind),
        fileBytes: glbBytes.length,
        triangles: glbTriangles(doc),
        textures: glbTextures(doc, binary),
        sha256: sha256Hex(glbBytes),
        grandfathered: GRANDFATHERED_UNCOMPRESSED_ASSET_IDS.has(entry.id),
      })
    }
    for (const entry of manifest.runtimeSuppliedAssets ?? []) {
      const glbPath = path.join(REPO_ROOT, entry.path)
      const glbBytes = fs.readFileSync(glbPath)
      expect(glbBytes.length, entry.id).toBe(entry.bytes)
      expect(sha256Hex(glbBytes), entry.id).toBe(entry.sha256)
      const { doc, binary } = parseGlb(glbBytes)
      const textures = glbTextures(doc, binary)
      expect(glbTriangles(doc), `${entry.id} triangles`).toBe(entry.triangles)
      expect(textures, `${entry.id} embedded PNG inventory`).toEqual(entry.textures.map(({ mimeType, widthPx, heightPx, bytes }) => ({ mimeType, widthPx, heightPx, bytes })))
      assets.push({
        id: entry.id,
        assetClass: entry.assetClass,
        fileBytes: glbBytes.length,
        triangles: glbTriangles(doc),
        textures,
        sha256: sha256Hex(glbBytes),
        grandfathered: GRANDFATHERED_UNCOMPRESSED_ASSET_IDS.has(entry.id),
      })
    }
  }
  return assets
}

describe('live manifest budgets (AQ-70.3 AC #2)', () => {
  it('every manifest asset fits its class budget and the compressed-delivery rule', () => {
    const assets = loadLiveAssets()
    // Roster shape: 6 contract-validated hero candidates, one scoped
    // supplied fish, 10 reef assets (8 coral + 2 rock), and 13 background fish.
    expect(assets.filter((a) => a.assetClass === 'hero-fish')).toHaveLength(6)
    expect(assets.filter((a) => a.assetClass === 'supplied-fish')).toHaveLength(1)
    expect(assets.filter((a) => a.assetClass === 'coral')).toHaveLength(8)
    expect(assets.filter((a) => a.assetClass === 'rock')).toHaveLength(2)
    expect(assets.filter((a) => a.assetClass === 'background-fish')).toHaveLength(13)

    const violations = assets.flatMap((asset) => evaluateAssetBudget(asset))
    expect(violations).toEqual([])

    // Class totals fit too (not just each asset in isolation).
    for (const assetClass of ['hero-fish', 'background-fish', 'supplied-fish', 'coral', 'rock'] as const) {
      const members = assets.filter((a) => a.assetClass === assetClass)
      const budget = ASSET_CLASS_BUDGETS[assetClass]
      const fileTotal = members.reduce((sum, a) => sum + a.fileBytes, 0)
      const triTotal = members.reduce((sum, a) => sum + a.triangles, 0)
      const gpuTotal = members.reduce(
        (sum, a) => sum + a.textures.reduce((t, texture) => t + estimateGpuTextureBytes(texture), 0),
        0,
      )
      expect(fileTotal, `${assetClass} total file bytes`).toBeLessThanOrEqual(budget.maxTotalFileBytes)
      expect(triTotal, `${assetClass} total triangles`).toBeLessThanOrEqual(budget.maxTotalTriangles)
      expect(gpuTotal, `${assetClass} total GPU texture bytes`).toBeLessThanOrEqual(budget.maxTotalGpuTextureBytes)
    }

    // No stale grandfather entries: every grandfathered id is a live asset.
    const liveIds = new Set(assets.map((a) => a.id))
    for (const id of GRANDFATHERED_UNCOMPRESSED_ASSET_IDS) {
      expect(liveIds.has(id), `grandfathered id ${id} is not in any live manifest`).toBe(true)
    }
    const moray = assets.find((asset) => asset.id === 'snowflake-moray-eel')!
    expect(moray.grandfathered).toBe(false)
    expect(moray.sha256).toBe(SUPPLIED_UNCOMPRESSED_ASSET_EXCEPTIONS['snowflake-moray-eel']?.sha256)
    expect(moray.textures.map((texture) => texture.mimeType)).toEqual(['image/png', 'image/png', 'image/png'])
  })

  it('the contract-manifest and proof scenario fits the download and GPU totals', () => {
    const assets = loadLiveAssets()
    const gpuOf = (list: LiveAsset[]) =>
      list.reduce((sum, a) => sum + a.textures.reduce((t, texture) => t + estimateGpuTextureBytes(texture), 0), 0)
    const reefBytes = assets
      .filter((a) => a.assetClass === 'coral' || a.assetClass === 'rock')
      .reduce((sum, a) => sum + a.fileBytes, 0)
    const splatBytes = assets
      .filter((a) => a.assetClass === 'background-fish')
      .reduce((sum, a) => sum + a.fileBytes, 0)
    const splatGpu = gpuOf(assets.filter((a) => a.assetClass === 'background-fish'))
    const suppliedFish = assets.filter((a) => a.assetClass === 'supplied-fish')
    const suppliedFishBytes = suppliedFish.reduce((sum, a) => sum + a.fileBytes, 0)
    const suppliedFishGpu = gpuOf(suppliedFish)
    const reefGpu = gpuOf(assets.filter((a) => a.assetClass === 'coral' || a.assetClass === 'rock'))

    // Preserve the two licensed proof fish in this reference scenario.
    // The current production asset inventory differs from this scenario.
    const proofFiles = ['candidate-real-clown.glb', 'candidate-real-tang.glb']
    let proofBytes = 0
    let proofGpu = 0
    for (const file of proofFiles) {
      const glbBytes = fs.readFileSync(path.join(REPO_ROOT, 'src/rendering/proof', file))
      proofBytes += glbBytes.length
      const { doc, binary } = parseGlb(glbBytes)
      proofGpu += glbTextures(doc, binary).reduce((sum, texture) => sum + estimateGpuTextureBytes(texture), 0)
    }

    // Phase 0 blocks on the first 3 configured species (service order in
    // src/lib/services.ts): yellow-tang (proof), banggai-cardinalfish and
    // royal-gramma (splat). Measured 2,786,052 B at the AQ-76 write-up.
    const proofTangBytes = fs.statSync(path.join(REPO_ROOT, 'src/rendering/proof/candidate-real-tang.glb')).size
    const phase0 =
      proofTangBytes +
      assets.find((a) => a.id === 'fish-banggai-cardinalfish' && a.assetClass === 'background-fish')!.fileBytes +
      assets.find((a) => a.id === 'fish-royal-gramma' && a.assetClass === 'background-fish')!.fileBytes

    const violations = evaluateSceneBudgets({
      phase0FishBytes: phase0,
      totalFishGlbBytes: splatBytes + proofBytes + suppliedFishBytes,
      totalSceneGlbBytes: splatBytes + proofBytes + suppliedFishBytes + reefBytes,
      runtimeGpuTextureBytes: splatGpu + proofGpu + suppliedFishGpu + reefGpu,
    })
    expect(violations).toEqual([])
  })
})

describe('frame-time budget matches the runtime tier mechanism (AQ-70.3 AC #3)', () => {
  it('matches runtime thresholds and keeps 60 Hz recovery distinct from the frame target', () => {
    // The controller in runtime-quality.ts is the mechanism; the budget
    // metadata mirrors its policy while preserving a separate performance
    // target. A vsync-capped 60 Hz RAF stream is a reachable recovery signal,
    // not evidence that rendering meets the target or has spare GPU headroom.
    expect(ADAPTIVE_STEP_DOWN_P95_MS).toBe(FRAME_TIME_BUDGET.p95MaxMs)
    expect(ADAPTIVE_STEP_DOWN_EMA_MS).toBe(FRAME_TIME_BUDGET.stepDownEmaMs)
    expect(ADAPTIVE_STEP_UP_EMA_MS).toBe(FRAME_TIME_BUDGET.stepUpEmaMs)
    expect(FRAME_TIME_BUDGET.targetMs).toBe(16.7)
    expect(FRAME_TIME_BUDGET.p95MaxMs).toBe(22)
    expect(FRAME_TIME_BUDGET.stepDownEmaMs).toBe(19)
    expect(FRAME_TIME_BUDGET.stepDownEmaMs).toBeGreaterThan(FRAME_TIME_BUDGET.targetMs)
    expect(FRAME_TIME_BUDGET.stepUpEmaMs).toBeGreaterThan(1000 / 60)
    expect(FRAME_TIME_BUDGET.stepUpEmaMs).toBeLessThan(FRAME_TIME_BUDGET.stepDownEmaMs)
  })
})


describe('first-paint model selection', () => {
  it.each([true, false])('uses the active model sizes for every ordered triple (WebGPU %s)', webgpu => {
    const ids = Object.keys(modelUrls)
    const bytes = Object.fromEntries(ids.map(id => [id, fs.statSync(fileURLToPath(fishModelUrl(id, webgpu))).size]))
    const limit = REEF_DOWNLOAD_BUDGETS.standard.phase0FishMaxBytes
    for (const a of ids) for (const b of ids) for (const c of ids) {
      if (a === b || a === c || b === c) continue
      const order = [a, b, c]
      const selected = phase0SpeciesIds(order, webgpu, 'standard')
      const used = selected.reduce((total, id) => total + bytes[id], 0)
      const next = order[selected.length]
      if (selected.some((id, i) => id !== order[i]) || used > limit || (next && used + bytes[next] <= limit)) {
        throw new Error(`Wrong blocking set for ${order.join(', ')} on ${webgpu ? 'WebGPU' : 'WebGL'}`)
      }
    }
  })
})

describe.each([
  ['default public demo', selectDemoServices()],
  ['example services', EXAMPLE_SERVICES],
] as const)('reef-fresh delivery budgets for %s', (_, services) => {
  it.each([
    ['standard', false], ['standard', true], ['medium', false], ['medium', true], ['max', false], ['max', true],
  ] as const)('checks %s (WebGPU %s)', (quality, webgpu) => {
    const urls = reefFreshAssetUrls(quality, '/', webgpu)
    const reef = [urls.liverock, urls.rubble, ...Object.values(urls.corals)]
    expect(new Set(reef).size).toBe(25)
    const fish = [...new Set(services.map(service => service.fishId))]
    const files = fish.map(id => fileURLToPath(fishModelUrl(id, webgpu)))
    for (const url of reef) {
      files.push(url.startsWith('file:') ? fileURLToPath(url) : path.join(REPO_ROOT, 'public', url))
    }
    let runtimeGpuTextureBytes = 0
    const sizes = files.map(file => {
      const bytes = fs.readFileSync(file)
      const { doc, binary } = parseGlb(bytes)
      for (const texture of glbTextures(doc, binary)) runtimeGpuTextureBytes += estimateGpuTextureBytes(texture)
      return bytes.length
    })
    const sum = (length: number) => sizes.slice(0, length).reduce((a, b) => a + b, 0)
    const measured = {
      phase0FishBytes: sum(phase0SpeciesIds(fish, webgpu, quality).length),
      totalFishGlbBytes: sum(fish.length),
      totalSceneGlbBytes: sum(files.length),
      runtimeGpuTextureBytes,
    }
    if (process.env.REPORT_REEF_BUDGETS) console.info(quality, measured)
    expect(evaluateSceneBudgets(measured, quality)).toEqual([])
    const limits = REEF_DOWNLOAD_BUDGETS[quality]
    expect(evaluateSceneBudgets({
      ...measured,
      totalSceneGlbBytes: limits.totalSceneGlbMaxBytes + 1,
      runtimeGpuTextureBytes: limits.runtimeGpuTextureMaxBytes + 1,
    }, quality).map(issue => issue.path)).toEqual(['totalSceneGlbBytes', 'runtimeGpuTextureBytes'])
  })
})
