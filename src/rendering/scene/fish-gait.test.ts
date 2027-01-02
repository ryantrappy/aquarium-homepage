import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { describe, expect, it } from 'vitest'
import { bindFishTurningRig } from './fish-turning'
import { bindSharedFishGait, clownfishDrive } from './fish-gait'

const root = resolve(__dirname, '../../..')

describe('Shared Ocellaris clownfish gait (AQ-168)', () => {
  it('blends smoothly from anemone hover sculling to patrol waddle and burst darting', () => {
    const hover = clownfishDrive(0, false)
    const cruise = clownfishDrive(0.42, false)
    const escape = clownfishDrive(0.8, true)

    expect(hover.spine).toBeLessThan(cruise.spine)
    expect(cruise.spine).toBeLessThan(escape.spine)
    expect(hover.sweep).toBeGreaterThan(escape.sweep)
    expect(cruise.hz).toBeGreaterThan(hover.hz)
  })

  it('binds cleanly to the authored 11-bone Ocellaris clownfish GLB and keeps both fin roots fixed through a stroke', async () => {
    const bytes = readFileSync(resolve(root, 'src/rendering/assets/fish/ocellaris-clownfish.glb'))
    const loader = new GLTFLoader().register(() => ({
      name: 'SKIP_MAT',
      loadMaterial: async () => new THREE.MeshBasicMaterial(),
    }))
    const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    const rig = bindFishTurningRig(gltf.scene, 'ocellaris-clownfish')
    expect(rig).toBeDefined()
    const gait = bindSharedFishGait('ocellaris-clownfish', rig!)
    expect(gait).toBeDefined()

    const leftRoot = rig!.pectoralLeft!.position.clone()
    const rightRoot = rig!.pectoralRight!.position.clone()
    const bindLeft = rig!.pectoralLeft!.quaternion.clone()
    const bindRight = rig!.pectoralRight!.quaternion.clone()
    gait!.seek(0)
    const before = rig!.pectoralLeft!.quaternion.clone()
    gait!.advance(0.25, { pectoralLeftFlareRad: 0, pectoralRightFlareRad: 0, pectoralLeftPitchRad: 0, pectoralRightPitchRad: 0 })
    expect(rig!.pectoralLeft!.quaternion.angleTo(before)).toBeGreaterThan(0.01)

    expect(rig!.pectoralLeft!.position.distanceTo(leftRoot)).toBeLessThan(1e-6)
    expect(rig!.pectoralRight!.position.distanceTo(rightRoot)).toBeLessThan(1e-6)

    const wave = gait!.afterClip?.(0.35, false, 1 / 60)
    expect(wave).toBeGreaterThan(0)
    expect(wave).toBeLessThan(0.6)

    // AQ-240: patrol sculling keeps alternating left/right pectoral asymmetry rather than
    // converging to symmetric rigid wing flares.
    gait!.seek(0)
    gait!.afterClip?.(0.42, false, 0.5)
    gait!.advance(0.18, { pectoralLeftFlareRad: 0, pectoralRightFlareRad: 0, pectoralLeftPitchRad: 0, pectoralRightPitchRad: 0 })
    const leftAngle = rig!.pectoralLeft!.quaternion.angleTo(bindLeft)
    const rightAngle = rig!.pectoralRight!.quaternion.angleTo(bindRight)
    expect(Math.abs(leftAngle - rightAngle)).toBeGreaterThan(0.05)
  })
})
