export const GLB_MAGIC = 0x46546c67 // 'glTF'
export const GLB_VERSION_2 = 2
export const GLB_CHUNK_JSON = 0x4e4f534a // 'JSON'
export const GLB_CHUNK_BIN = 0x004e4942 // 'BIN\0'

export type GltfExtensions = Record<string, unknown>

export type ReefAssetMetadata = {
  schema?: unknown
  kind?: unknown
  id?: unknown
  units?: unknown
  upAxis?: unknown
  origin?: unknown
  dimensionsM?: unknown
  [key: string]: unknown
}

export type ReefPrimitiveMetadata = {
  id?: unknown
  role?: unknown
  [key: string]: unknown
}

export type ReefSocketIntent = {
  role?: unknown
  parentMesh?: unknown
  archetype?: unknown
  footprintRadiusM?: unknown
  clearanceRadiusM?: unknown
  [key: string]: unknown
}

export type GltfNodeExtras = {
  reefAsset?: ReefAssetMetadata
  reefSocket?: ReefSocketIntent
  reefPrimitive?: ReefPrimitiveMetadata
  [key: string]: unknown
}

export type GltfPrimitiveExtras = {
  reefPrimitive?: ReefPrimitiveMetadata
  [key: string]: unknown
}

export type GltfBuffer = {
  uri?: string
  byteLength: number
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfBufferView = {
  buffer: number
  byteOffset?: number
  byteLength: number
  byteStride?: number
  target?: number
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfImage = {
  uri?: string
  mimeType?: string
  bufferView?: number
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfAccessor = {
  bufferView?: number
  byteOffset?: number
  componentType: number
  normalized?: boolean
  count: number
  type: string
  max?: number[]
  min?: number[]
  sparse?: Record<string, unknown>
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfPrimitive = {
  attributes: Record<string, number>
  indices?: number
  material?: number
  mode?: number
  targets?: Array<Record<string, number>>
  extensions?: GltfExtensions
  extras?: GltfPrimitiveExtras
}

export type GltfMesh = {
  name?: string
  primitives: GltfPrimitive[]
  weights?: number[]
  extensions?: GltfExtensions
  extras?: GltfPrimitiveExtras
}

export type GltfNode = {
  name?: string
  camera?: number
  children?: number[]
  skin?: number
  matrix?: number[]
  mesh?: number
  rotation?: number[]
  scale?: number[]
  translation?: number[]
  weights?: number[]
  extensions?: GltfExtensions
  extras?: GltfNodeExtras
}

export type GltfSkin = {
  inverseBindMatrices?: number
  skeleton?: number
  joints: number[]
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfAnimationChannel = {
  sampler: number
  target: {
    node?: number
    path: string
    extensions?: GltfExtensions
    extras?: Record<string, unknown>
  }
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfAnimationSampler = {
  input: number
  interpolation?: string
  output: number
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfAnimation = {
  name?: string
  channels: GltfAnimationChannel[]
  samplers: GltfAnimationSampler[]
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfScene = {
  name?: string
  nodes?: number[]
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type GltfMaterial = {
  name?: string
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
  [key: string]: unknown
}

export type GltfDocument = {
  asset?: {
    version?: string
    generator?: string
    [key: string]: unknown
  }
  scene?: number
  scenes?: GltfScene[]
  nodes?: GltfNode[]
  meshes?: GltfMesh[]
  skins?: GltfSkin[]
  animations?: GltfAnimation[]
  accessors?: GltfAccessor[]
  bufferViews?: GltfBufferView[]
  buffers?: GltfBuffer[]
  images?: GltfImage[]
  materials?: GltfMaterial[]
  extensionsUsed?: string[]
  extensionsRequired?: string[]
  extensions?: GltfExtensions
  extras?: Record<string, unknown>
}

export type ParseGlbOptions = Readonly<{
  /** Reject GLB files whose first chunk is not JSON. */
  requireJsonFirst?: boolean
  /** Reject GLB chunks whose byte length is not a multiple of 4. */
  requireFourByteChunkAlignment?: boolean
  /** Reject GLB files with more or fewer than 2 chunks (1 JSON + 1 BIN). */
  requireExactlyTwoChunks?: boolean
  /** Reject GLB files without an embedded BIN chunk (default: true). */
  requireBinaryChunk?: boolean
}>

export type ParsedGlb = Readonly<{
  doc: GltfDocument
  binary: Buffer
  binaryChunkLength: number
  firstChunkType: number
  chunkCount: number
}>

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Decodes and validates a glTF 2.0 binary (`.glb`) buffer into its typed JSON
 * document and embedded binary chunk.
 */
export function parseGlbBuffer(bytes: Uint8Array, options: ParseGlbOptions = {}): ParsedGlb {
  const {
    requireJsonFirst = false,
    requireFourByteChunkAlignment = false,
    requireExactlyTwoChunks = false,
    requireBinaryChunk = true,
  } = options

  const buffer = Buffer.isBuffer(bytes)
    ? bytes
    : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  if (buffer.length < 20 || buffer.readUInt32LE(0) !== GLB_MAGIC) {
    throw new Error('Expected a glTF 2.0 binary file (invalid GLB magic)')
  }
  if (buffer.readUInt32LE(4) !== GLB_VERSION_2) {
    throw new Error('Only glTF 2.0 binary files are supported')
  }
  if (buffer.readUInt32LE(8) !== buffer.length) {
    throw new Error('declared GLB length does not match file length')
  }

  let offset = 12
  let firstChunkType = 0
  let chunkCount = 0
  let jsonChunk: Buffer | undefined
  let binChunk: Buffer | undefined

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) {
      throw new Error('Truncated GLB chunk header')
    }
    const chunkLength = buffer.readUInt32LE(offset)
    const chunkType = buffer.readUInt32LE(offset + 4)
    offset += 8

    if (requireFourByteChunkAlignment && chunkLength % 4 !== 0) {
      throw new Error('Invalid GLB chunk length alignment')
    }
    if (offset + chunkLength > buffer.length) {
      throw new Error('Truncated GLB chunk')
    }
    if (chunkCount === 0) {
      firstChunkType = chunkType
    }
    chunkCount += 1

    const slice = buffer.subarray(offset, offset + chunkLength)
    offset += chunkLength

    if (chunkType === GLB_CHUNK_JSON) {
      if (jsonChunk !== undefined) {
        throw new Error('GLB contains multiple JSON chunks')
      }
      jsonChunk = slice
    } else if (chunkType === GLB_CHUNK_BIN) {
      if (binChunk !== undefined) {
        throw new Error('GLB contains multiple BIN chunks')
      }
      binChunk = slice
    }
  }

  if (requireJsonFirst && firstChunkType !== GLB_CHUNK_JSON) {
    throw new Error('Expected the first GLB chunk to be JSON')
  }
  if (!jsonChunk) {
    throw new Error('Missing JSON chunk in GLB')
  }
  if (requireBinaryChunk && !binChunk) {
    throw new Error('Missing BIN chunk in GLB')
  }
  if (requireExactlyTwoChunks && chunkCount !== 2) {
    throw new Error('Expected exactly one JSON and one BIN GLB chunk')
  }

  const parsed: unknown = JSON.parse(jsonChunk.toString('utf8').trimEnd())
  if (!isPlainRecord(parsed)) {
    throw new Error('GLB JSON chunk must decode to an object')
  }

  return {
    doc: parsed as GltfDocument,
    binary: binChunk ?? Buffer.alloc(0),
    binaryChunkLength: binChunk ? binChunk.length : 0,
    firstChunkType,
    chunkCount,
  }
}
