import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { computeFishClipPlaybackRate, createFishClipPlayer } from './fish-animation'
import { fishRenderLength } from './fish-scale'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'
import { getGrouperStrikeClip, GROUPER_STRIKE_TIMING } from './grouper-strike-clip'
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
  return { run, player, gait, body, scene }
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

it('keeps a gently rounded trailing edge through the tail beat', async () => {
  const { player, gait, body, scene } = await loadGrouper()
  const positions = body.geometry.getAttribute('position')
  // Follow five rays on one face of the membrane. Measure the tip from
  // each chord midpoint so a sideways tail beat cannot flatten the result.
  const rays = [-.17, -.085, 0, .083, .167].map(height => {
    let tip = -1
    for (const i of body.geometry.index!.array) {
      if (positions.getX(i) <= 0 || Math.abs(positions.getY(i) - height) > .006) continue
      if (tip < 0 || positions.getZ(i) < positions.getZ(tip)) tip = i
    }
    expect(tip).toBeGreaterThanOrEqual(0)
    return tip
  })
  const points = rays.map(() => new THREE.Vector3())
  for (let frame = 0; frame < 48; frame++) {
    player.advance(1 / 24)
    gait.afterClip!(.24, false, 1 / 24)
    scene.updateMatrixWorld(true)
    rays.forEach((i, j) => body.getVertexPosition(i, points[j]))
    const [bottom, low, tip, high, top] = points
    const bow = tip.distanceTo(bottom.lerp(top, .5))
    expect(bow).toBeGreaterThan(.028)
    expect(bow).toBeLessThan(.04)
    // Halving the span of a shallow circular arc gives about a quarter
    // of the bow. A pointed corner would give half.
    expect(tip.distanceTo(low.lerp(high, .5)) / bow).toBeCloseTo(.25, 1)
  }
  player.dispose()
})

it('opens the skinned lips at the predicted contact point and closes them once', async () => {
  const { player, gait, body, scene } = await loadGrouper()
  // The opposite edges of the lip seam overlap slightly in the bind pose.
  // Find them geometrically so vertex reordering does not invalidate the test.
  const positions = body.geometry.getAttribute('position')
  const joints = body.geometry.getAttribute('skinIndex')
  const lip = (y: number, joint: string) => {
    for (const i of body.geometry.index!.array) {
      if (body.skeleton.bones[joints.getX(i)].name === joint
        && Math.abs(positions.getX(i)) < .001 && Math.abs(positions.getY(i) - y) < .0005
        && Math.abs(positions.getZ(i) - .977) < .0005) return i
    }
    throw new Error('Missing lip edge in the grouper mesh')
  }
  const top = lip(-.0282, 'spine_0'), bottom = lip(-.0256, 'jaw')
  const upper = new THREE.Vector3(), lower = new THREE.Vector3()
  const { durationS, captureS, peakGapeS, closedS } = GROUPER_STRIKE_TIMING
  player.playOneShot(getGrouperStrikeClip(), { fadeInSeconds: .125, fadeOutSeconds: .34 })
  const gape = [0]
  for (let step = 1; step <= durationS * 60; step++) {
    player.advance(1 / 60)
    gait.afterClip!(.18, false, 1 / 60)
    player.blendOneShotOverlay()
    scene.updateMatrixWorld(true)
    body.getVertexPosition(top, upper)
    body.getVertexPosition(bottom, lower)
    gape.push(upper.y - lower.y)
    if (step === captureS * 60) {
      // The model is two units long. Compare the midpoint in body lengths
      // with the intercept used by the controller in predation.test.ts.
      expect((upper.z + lower.z) / 4).toBeCloseTo(.488, 3)
      expect((upper.y + lower.y) / 4).toBeCloseTo(-.033, 3)
      expect(upper.y - lower.y).toBeGreaterThan(.20)
    }
  }
  expect(Math.max(...gape)).toBeGreaterThan(.24)
  expect(Math.abs(gape.indexOf(Math.max(...gape)) - peakGapeS * 60)).toBeLessThan(1)
  expect(gape[closedS * 60]).toBeLessThan(.004)
  // Allow the small respiratory pulse at frame 22, below 1% of body length.
  expect(Math.max(...gape.slice(closedS * 60))).toBeLessThan(.02)
  expect(player.isPlayingOneShot()).toBe(false)
  player.dispose()
})
