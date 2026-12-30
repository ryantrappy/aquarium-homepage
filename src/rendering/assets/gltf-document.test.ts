import { describe, expect, it } from 'vitest'
import {
  GLB_CHUNK_BIN,
  GLB_CHUNK_JSON,
  GLB_MAGIC,
  GLB_VERSION_2,
  isPlainRecord,
  parseGlbBuffer,
} from './gltf-document'

function makeChunk(type: number, payload: Buffer, padByte = 0x00, forceUnpadded = false): Buffer {
  const paddedLength = forceUnpadded ? payload.length : Math.ceil(payload.length / 4) * 4
  const body = Buffer.alloc(paddedLength, padByte)
  payload.copy(body)
  const header = Buffer.alloc(8)
  header.writeUInt32LE(paddedLength, 0)
  header.writeUInt32LE(type, 4)
  return Buffer.concat([header, body])
}

function makeGlb(chunks: Buffer[], overrides?: { magic?: number; version?: number; totalLength?: number }): Buffer {
  const body = Buffer.concat(chunks)
  const header = Buffer.alloc(12)
  header.writeUInt32LE(overrides?.magic ?? GLB_MAGIC, 0)
  header.writeUInt32LE(overrides?.version ?? GLB_VERSION_2, 4)
  header.writeUInt32LE(overrides?.totalLength ?? 12 + body.length, 8)
  return Buffer.concat([header, body])
}

describe('gltf-document GLB parser (AQ-225)', () => {
  it('parses a valid glTF 2.0 binary buffer into typed JSON and BIN slices', () => {
    const jsonBytes = Buffer.from(JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ byteLength: 4 }],
      nodes: [{ name: 'root' }],
    }), 'utf8')
    const binBytes = Buffer.from([1, 2, 3, 4])
    const glb = makeGlb([
      makeChunk(GLB_CHUNK_JSON, jsonBytes, 0x20),
      makeChunk(GLB_CHUNK_BIN, binBytes, 0x00),
    ])

    const parsed = parseGlbBuffer(glb, {
      requireJsonFirst: true,
      requireFourByteChunkAlignment: true,
      requireExactlyTwoChunks: true,
    })

    expect(parsed.doc.asset?.version).toBe('2.0')
    expect(parsed.doc.nodes?.[0]?.name).toBe('root')
    expect(parsed.binary).toEqual(binBytes)
    expect(parsed.binaryChunkLength).toBe(4)
    expect(parsed.firstChunkType).toBe(GLB_CHUNK_JSON)
    expect(parsed.chunkCount).toBe(2)
  })

  it('rejects malformed GLB headers, truncated chunks, duplicate chunks, and non-object JSON', () => {
    const validJson = makeChunk(GLB_CHUNK_JSON, Buffer.from('{"asset":{"version":"2.0"}}'), 0x20)
    const validBin = makeChunk(GLB_CHUNK_BIN, Buffer.from([0, 0, 0, 0]))

    expect(() => parseGlbBuffer(new Uint8Array(8))).toThrow(/invalid GLB magic/i)
    expect(() => parseGlbBuffer(makeGlb([validJson, validBin], { magic: 0xdeadbeef }))).toThrow(/invalid GLB magic/i)
    expect(() => parseGlbBuffer(makeGlb([validJson, validBin], { version: 1 }))).toThrow(/glTF 2\.0/i)
    expect(() => parseGlbBuffer(makeGlb([validJson, validBin], { totalLength: 999 }))).toThrow(/length/i)

    // Duplicate JSON chunk
    expect(() => parseGlbBuffer(makeGlb([validJson, validJson, validBin]))).toThrow(/multiple JSON/i)
    // Duplicate BIN chunk
    expect(() => parseGlbBuffer(makeGlb([validJson, validBin, validBin]))).toThrow(/multiple BIN/i)
    // Missing BIN chunk when required
    expect(() => parseGlbBuffer(makeGlb([validJson]), { requireBinaryChunk: true })).toThrow(/Missing BIN/i)
    // BIN before JSON when JSON-first is required
    expect(() => parseGlbBuffer(makeGlb([validBin, validJson]), { requireJsonFirst: true })).toThrow(/first GLB chunk/i)
    // Unaligned chunk when 4-byte alignment is required
    const unalignedBin = makeChunk(GLB_CHUNK_BIN, Buffer.from([1, 2, 3]), 0x00, true)
    expect(() => parseGlbBuffer(makeGlb([validJson, unalignedBin]), { requireFourByteChunkAlignment: true })).toThrow(/alignment/i)
    // Extra unknown chunk when exactly two chunks required
    const extraChunk = makeChunk(0x12345678, Buffer.from([0, 0, 0, 0]))
    expect(() => parseGlbBuffer(makeGlb([validJson, validBin, extraChunk]), { requireExactlyTwoChunks: true })).toThrow(/exactly one JSON and one BIN/i)
    // Array JSON payload instead of glTF object
    const arrayJson = makeChunk(GLB_CHUNK_JSON, Buffer.from('[1,2,3]'), 0x20)
    expect(() => parseGlbBuffer(makeGlb([arrayJson, validBin]))).toThrow(/decode to an object/i)
  })

  it('distinguishes plain object records from arrays and primitives', () => {
    expect(isPlainRecord({ a: 1 })).toBe(true)
    expect(isPlainRecord(null)).toBe(false)
    expect(isPlainRecord([1, 2])).toBe(false)
    expect(isPlainRecord('hello')).toBe(false)
  })
})
