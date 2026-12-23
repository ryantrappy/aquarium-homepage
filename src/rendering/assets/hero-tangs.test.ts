import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { validateAssetContract } from './contract'
import { analyzeFishClipEnvelope } from './fish-clip-envelope'
import { createFishClipPlayer } from '../scene/fish-animation'
import { fishRenderLength } from '../scene/fish-scale'
import { applyFishTurningRigOverlay, bindFishTurningRig } from '../scene/fish-turning'
import { bindYellowTangGait, prepareYellowTang } from '../scene/webgpu-yellow-tang'
import { BLUE_TANG_FIN, bindBlueTangGait, prepareBlueTang } from '../scene/webgpu-blue-tang'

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

const HERO_TANGS = [
  {
    id: 'yellow-tang',
    clipName: 'yellow_tang_labriform_swim',
    builderPath: 'src/rendering/modeling/build_fish_yellow_tang.py',
    adultLengthM: 6.5 * 0.0254,
    expectedTriangles: 7816,
  },
  {
    id: 'blue-tang',
    clipName: 'blue_tang_labriform_swim',
    builderPath: 'src/rendering/modeling/build_fish_blue_tang.py',
    adultLengthM: 9 * 0.0254,
    expectedTriangles: 8228,
  },
] as const

describe('Photorealistic Hero Tangs (AQ-70.9)', () => {
  it.each(HERO_TANGS)(
    'ships identical canonical runtime and override GLBs within envelope and budget contracts for $id',
    ({ id, clipName, builderPath, adultLengthM, expectedTriangles }) => {
      const runtimeGlbPath = resolve(root, `src/rendering/assets/fish/${id}.glb`)
      const overrideGlbPath = resolve(root, `src/rendering/assets/splat-fish/overrides/${id}.glb`)
      const blendPath = resolve(root, `src/rendering/assets/splat-fish/blend/${id}.blend`)
      const inspectionPath = resolve(root, `src/rendering/assets/splat-fish/overrides/fish-${id}-inspection.json`)
      const webpPath = resolve(root, `public/fish/${id}.webp`)

      expect(existsSync(runtimeGlbPath)).toBe(true)
      expect(existsSync(overrideGlbPath)).toBe(true)

      const runtimeBytes = readFileSync(runtimeGlbPath)
      const overrideBytes = readFileSync(overrideGlbPath)
      expect(runtimeBytes.byteLength).toBeLessThanOrEqual(1.2 * 1024 * 1024)
      expect(sha256(runtimeBytes)).toBe(sha256(overrideBytes))

      const doc = readGlbJson(runtimeBytes)
      expect(doc.meshes).toHaveLength(1)
      expect(doc.meshes[0].primitives).toHaveLength(2)

      const [p0, p1] = doc.meshes[0].primitives
      expect(p1.attributes.POSITION).toBe(p0.attributes.POSITION)
      expect(p1.attributes.JOINTS_0).toBe(p0.attributes.JOINTS_0)
      expect(p1.attributes.WEIGHTS_0).toBe(p0.attributes.WEIGHTS_0)

      const triCount = doc.meshes[0].primitives.reduce((sum, p) => sum + doc.accessors[p.indices].count / 3, 0)
      expect(triCount).toBe(expectedTriangles)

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
      const envelope = analyzeFishClipEnvelope(runtimeBytes, {
        expectedSha256: sha256(runtimeBytes),
        clipName: doc.animations[0].name,
        sourceReference: {
          lengthAxis: '+Z', lengthM: posAcc.max![2] - posAcc.min![2],
          authority: `AQ-70.9 Blender profile for ${id}`,
        },
        adultLengthM,
        composition: 'single-clip',
      })
      expect(envelope.status, envelope.status === 'unavailable' ? envelope.reason : '').toBe('ready')
      for (let axis = 0; axis < 3; axis++) {
        expect(posAcc.max![axis] - posAcc.min![axis]).toBeCloseTo(reefAsset!.dimensionsM[axis], 5)
      }

      const inspection = JSON.parse(readFileSync(inspectionPath, 'utf8')) as {
        extras: { reefAsset: { id: string; dimensionsM: number[] } }
        boundsM: { min: number[]; max: number[] }
      }
      expect(validateAssetContract(inspection).valid).toBe(true)
      expect(inspection.extras.reefAsset).toEqual(reefAsset)
      expect(reefAsset).toMatchObject({
        provenance: { sourceSha256: sha256(readFileSync(resolve(root, builderPath))) },
      })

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

  function loadTang(id: typeof HERO_TANGS[number]['id']) {
    const bytes = readFileSync(resolve(root, `src/rendering/assets/fish/${id}.glb`))
    const loader = new GLTFLoader().register(() => ({
      name: 'skipTextures',
      loadMaterial: async (i: number) => new THREE.MeshStandardMaterial({ transparent: i === 1 }),
    }))
    return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  }

  it('keeps the blue tang forehead sloping into a narrow snout (AQ-157)', async () => {
    const { scene } = await loadTang('blue-tang')
    const body = scene.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh
    const positions = body.geometry.getAttribute('position')
    body.geometry.computeBoundingBox()
    const bounds = body.geometry.boundingBox!
    const length = bounds.max.z - bounds.min.z
    const snout = new THREE.Box3()
    const forehead = new THREE.Box3()
    const vertex = new THREE.Vector3()
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i)
      const fromTip = (bounds.max.z - vertex.z) / length
      if (fromTip <= 0.06) snout.expandByPoint(vertex)
      if (fromTip <= 0.18) forehead.expandByPoint(vertex)
    }
    // Across the front 6% of body length, the pre-113 snout was 7.6% wide
    // and 18.3% deep. The rounded replacement reached 11.1% and 21.9%.
    const size = snout.getSize(new THREE.Vector3()).divideScalar(length)
    expect(size.x).toBeLessThan(0.10)
    expect(size.y).toBeLessThan(0.20)
    expect((forehead.max.y - snout.max.y) / length).toBeGreaterThan(0.095)
  })

  it('binds authored-socket WebGPU pectoral gaits cleanly on both new 11-bone hero tang GLBs', async () => {
    for (const id of ['yellow-tang', 'blue-tang'] as const) {
      const { scene, animations } = await loadTang(id)
      if (id === 'yellow-tang') {
        prepareYellowTang(scene)
        expect(scene.getObjectByName('Experimental_pectoral_membrane')).toBeUndefined()
      } else {
        prepareBlueTang(scene)
        expect(scene.getObjectByName(BLUE_TANG_FIN)).toBeUndefined()
      }
      const rig = bindFishTurningRig(scene, id)
      const gait = id === 'yellow-tang' ? bindYellowTangGait(rig, true)! : bindBlueTangGait(rig, true)!
      expect(gait).toBeDefined()
      rig.pectoralStroke = gait
      const leftRestPos = rig.pectoralLeft!.position.clone()
      const player = createFishClipPlayer(scene, animations[0])
      const cruiseSpeed = fishRenderLength(id)
      const quats: THREE.Quaternion[] = []
      for (let i = 0; i < 45; i++) {
        player.advance(1 / 60)
        gait.afterClip!(cruiseSpeed, false, 1 / 60)
        applyFishTurningRigOverlay(rig, {
          turnCurvature: 0, turnCurvatureDelayed: 0, yawRateRadPerSec: 0,
          smoothedYawRate: 0, turnPhase: 0, speed: cruiseSpeed,
          maneuverStage: 'none', exitStrokeSeconds: 0, startleSeconds: 0,
        }, false, 1 / 60)
        // Pivoting at the authored socket keeps the bone root anchored exactly at its bind socket.
        expect(rig.pectoralLeft!.position.distanceTo(leftRestPos)).toBeLessThan(1e-5)
        quats.push(rig.pectoralLeft!.quaternion.clone())
      }
      // Verify the pectoral bone actually sweeps across the stroke cycle.
      const maxAngle = Math.max(...quats.map(q => q.angleTo(quats[0])))
      expect(maxAngle).toBeGreaterThan(0.15)
      player.dispose()
    }
  })

  it('preserves legacy WebGL fallback tang assets untouched on disk', () => {
    expect(existsSync(resolve(root, 'src/rendering/proof/candidate-real-tang.glb'))).toBe(true)
    expect(existsSync(resolve(root, 'src/rendering/assets/splat-fish/blue-tang.glb'))).toBe(true)
  })
})
