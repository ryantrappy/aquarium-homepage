import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { computeFishClipPlaybackRate, createFishClipPlayer } from './fish-animation'
import { fishRenderLength } from './fish-scale'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'
import { bindGrouperGait } from './webgpu-grouper'

const species = 'flagtail-grouper'
const length = fishRenderLength(species)
const range = (values: number[]) => Math.max(...values) - Math.min(...values)

async function loadGrouper() {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL('../assets/fish/flagtail-grouper.glb', import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const rig = bindFishTurningRig(scene, species)
  const gait = bindGrouperGait(rig)!
  rig.pectoralStroke = gait
  const player = createFishClipPlayer(scene, animations[0])
  const [body, fins] = scene.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]
  const extremum = (mesh: THREE.SkinnedMesh, key: 'getX' | 'getZ', sign: number) => {
    const pos = mesh.geometry.getAttribute('position')
    let best = mesh.geometry.index!.getX(0)
    for (const i of mesh.geometry.index!.array) if (sign * pos[key](i) > sign * pos[key](best)) best = i
    return best
  }
  const tip = extremum(body, 'getZ', -1), nose = extremum(body, 'getZ', 1)
  const left = extremum(fins, 'getX', 1), right = extremum(fins, 'getX', -1)
  const p = new THREE.Vector3()
  const dt = 1 / 60
  function run(speed: number, escape = false, turn = 0) {
    const tail: number[] = [], snout: number[] = [], reach: number[] = [], asymmetry: number[] = [], thrust: number[] = []
    const rate = computeFishClipPlaybackRate(length, speed, escape ? 1.68 : 1)
    const motion = {
      turnCurvature: turn, turnCurvatureDelayed: turn, yawRateRadPerSec: turn,
      smoothedYawRate: turn, turnPhase: 0, speed, maneuverStage: 'none' as const,
      exitStrokeSeconds: 0, startleSeconds: escape ? .2 : 0,
    }
    // Ignore the transition, then sample multiple beats on the actual skin.
    for (let i = 0; i < 330; i++) {
      player.advance(dt * rate)
      const gain = gait.afterClip!(speed, escape, dt)
      applyFishTurningRigOverlay(rig, motion, false, dt)
      if (i < 60) continue
      scene.updateMatrixWorld(true)
      body.getVertexPosition(tip, p)
      tail.push(p.x)
      body.getVertexPosition(nose, p)
      snout.push(p.x)
      fins.getVertexPosition(left, p)
      reach.push(p.x)
      fins.getVertexPosition(right, p)
      asymmetry.push(Math.abs(p.x + reach.at(-1)!))
      thrust.push(gait.thrust!)
      expect(gain).toBe(0)
    }
    const before = rig.pectoralLeft!.quaternion.clone()
    player.advance(0)
    applyFishTurningRigOverlay(rig, motion, true, dt)
    expect(rig.pectoralLeft!.quaternion.equals(before)).toBe(true)
    return {
      travel: range(tail) / 2, head: range(snout) / 2, reach: range(reach), thrust: range(thrust),
      meanTail: tail.reduce((a, b) => a + b) / tail.length, asymmetry: Math.max(...asymmetry),
    }
  }
  return { run, player, gait }
}

it('sculls while hovering, drives with the tail on patrol and tucks the paired fins for a dart', async () => {
  const { run, player, gait } = await loadGrouper()
  const hover = run(.035)
  const patrol = run(.22)
  const dart = run(.75, true)
  expect(hover.reach).toBeGreaterThan(.075)
  expect(hover.asymmetry).toBeGreaterThan(.05)
  expect(hover.travel).toBeLessThan(.02)
  expect(patrol.travel).toBeGreaterThan(.08)
  expect(patrol.head).toBeLessThan(.018)
  expect(patrol.thrust).toBeGreaterThan(.35)
  expect(dart.travel).toBeGreaterThan(patrol.travel)
  expect(dart.reach).toBeLessThan(.3 * patrol.reach)
  gait.seek(0)
  expect(gait.thrust).toBe(1)
  player.dispose()
})

it('trails the head through both turns without carrying the bend into the next glide', async () => {
  const { run, player } = await loadGrouper()
  const left = run(.17, false, .3)
  const right = run(.17, false, -.3)
  const glide = run(.04)
  // With the head turning toward +X, the aft chain must stay to the
  // right of the new backwards axis to follow the earlier heading.
  expect(left.meanTail).toBeGreaterThan(.18)
  expect(right.meanTail).toBeLessThan(-.18)
  expect(Math.abs(glide.meanTail)).toBeLessThan(.01)
  player.dispose()
})
