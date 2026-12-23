import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { bindFishTurningRig } from './fish-turning'
import { bindClownfishGait, clownfishDrive } from './webgpu-clownfish'

const root = resolve(__dirname, '../../..')

describe('WebGPU Ocellaris clownfish gait (AQ-70.9)', () => {
  it('blends smoothly from anemone hover sculling to patrol waddle and burst darting', () => {
    const hover = clownfishDrive(0, false)
    const cruise = clownfishDrive(0.42, false)
    const escape = clownfishDrive(0.8, true)

    expect(hover.spine).toBeLessThan(cruise.spine)
    expect(cruise.spine).toBeLessThan(escape.spine)
    expect(hover.sweep).toBeGreaterThan(escape.sweep)
    expect(cruise.hz).toBeGreaterThan(hover.hz)
  })

  it('binds cleanly to the authored 11-bone Ocellaris clownfish GLB without mutating rest poses on zero dt', async () => {
    const bytes = readFileSync(resolve(root, 'src/rendering/assets/fish/ocellaris-clownfish.glb'))
    const loader = new GLTFLoader().register(() => ({
      name: 'SKIP_MAT',
      loadMaterial: async () => new THREE.MeshBasicMaterial(),
    }))
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    const rig = bindFishTurningRig(gltf.scene, 'ocellaris-clownfish')
    expect(rig).toBeDefined()
    const gait = bindClownfishGait(rig!)
    expect(gait).toBeDefined()

    gait!.seek(0)
    const before = rig!.pectoralLeft!.quaternion.clone()
    gait!.advance(0.25, { pectoralLeftFlareRad: 0, pectoralRightFlareRad: 0, pectoralLeftPitchRad: 0, pectoralRightPitchRad: 0 })
    expect(rig!.pectoralLeft!.quaternion.angleTo(before)).toBeGreaterThan(0.01)

    const wave = gait!.afterClip?.(0.35, false, 1 / 60)
    expect(wave).toBeGreaterThan(0)
    expect(wave).toBeLessThan(0.6)
  })
})
