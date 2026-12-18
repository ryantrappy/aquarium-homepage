import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { expect, it } from 'vitest'
import { createFishClipPlayer } from './fish-animation'
import { bindFishFlexToModel } from './fish-flex-material'
import { bindPectoralStroke } from './fish-pectoral'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'
import { BLUE_TANG_FIN, BLUE_TANG_STROKE, bindBlueTangGait, blueTangDrive, blueTangFinMap, prepareBlueTang } from './webgpu-blue-tang'
import { fishRenderLength } from './fish-scale'

it('keeps 16 ray peaks across the membrane, a dark base and a clear margin past yellow pigment', () => {
  const texture = blueTangFinMap()
  const { data, width, height } = texture.image
  if (!data) throw new Error('Empty pectoral texture')
  const pixel = (x: number, y: number) => (y * width + x) * 4
  let peaks = 0
  for (let i = 1; i < width; i++) {
    const k = pixel(i, height - 1) + 3
    if (data[k] >= 45 && data[k - 4] < 45) peaks++
  }
  expect(peaks).toBe(16)
  const patch = pixel(210, 84)
  expect(data[pixel(210, 0)]).toBeLessThan(12)
  expect(data[patch]).toBeGreaterThan(220)
  expect(data[patch + 1]).toBeGreaterThan(115)
  expect(data[patch + 2]).toBeLessThan(40)
  expect(data[pixel(210, height - 1) + 3]).toBeLessThan(40)
  texture.dispose()
})

it('keeps both blue tang pectorals attached and moving independently of the gill cover', async () => {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL('../assets/splat-fish/blue-tang.glb', import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  prepareBlueTang(scene)
  prepareBlueTang(scene)
  const model = clone(scene)
  const fin = model.getObjectByName(BLUE_TANG_FIN) as THREE.SkinnedMesh
  const body = model.getObjectByName('blue-tang_Mesh') as THREE.SkinnedMesh
  expect(fin.geometry.getAttribute('position').count).toBe(426)
  expect(fin.skeleton.bones.every((bone, i) => bone === body.skeleton.bones[i])).toBe(true)
  const rig = bindFishTurningRig(model, 'blue-tang')
  const left = rig.pectoralLeft!, right = rig.pectoralRight!
  const pectorals = [left, right].map(b => body.skeleton.bones.indexOf(b as THREE.Bone))
  const { skinIndex, skinWeight } = body.geometry.attributes
  for (const i of new Set(body.geometry.index!.array)) {
    for (let k = 0; k < 4; k++) {
      if (skinWeight.getComponent(i, k) > 0 && pectorals.includes(skinIndex.getComponent(i, k))) {
        throw new Error(`Body vertex ${i} moves with a pectoral`)
      }
    }
  }
  const stroke = bindPectoralStroke('blue-tang', left, right, BLUE_TANG_STROKE)!
  rig.pectoralStroke = stroke
  const player = createFishClipPlayer(model, animations[0])
  fin.castShadow = true
  const flex = bindFishFlexToModel(model, 'blue-tang', 3)!
  expect(fin.castShadow).toBe(false)
  expect((fin.material as THREE.Material).transparent).toBe(true)
  expect((body.material as THREE.Material).transparent).toBe(false)
  const { position, uv } = fin.geometry.attributes
  const point = new THREE.Vector3(), inverse = new THREE.Matrix4()
  const anchors = new THREE.Vector3().set(BLUE_TANG_STROKE.x, BLUE_TANG_STROKE.y, BLUE_TANG_STROKE.z)
  for (const turn of [0, 1, -1]) {
    const ranges = [new THREE.Box3(), new THREE.Box3()]
    let minReach = Infinity
    for (let frame = 0; frame < 60; frame++) {
      player.advance(1 / 60)
      const state = {
        turnCurvature: turn, turnCurvatureDelayed: turn, yawRateRadPerSec: turn,
        smoothedYawRate: turn, turnPhase: frame / 10, speed: 1,
        maneuverStage: 'none' as const, exitStrokeSeconds: 0, startleSeconds: 0,
      }
      applyFishTurningRigOverlay(rig, state, false, 1 / 60)
      const q = left.quaternion.clone()
      applyFishTurningRigOverlay(rig, state, true, 1 / 60)
      expect(left.quaternion.equals(q)).toBe(true)
      model.updateMatrixWorld(true)
      inverse.copy(left.parent!.matrixWorld).invert()
      const rootDistances = [Infinity, Infinity]
      for (let i = 0; i < position.count; i++) {
        const side = position.getX(i) < 0 ? 1 : 0
        fin.getVertexPosition(i, point).applyMatrix4(fin.matrixWorld).applyMatrix4(inverse)
        if (side) point.x *= -1
        rootDistances[side] = Math.min(rootDistances[side], point.distanceTo(anchors))
        if (uv.getY(i) > .6) minReach = Math.min(minReach, point.x)
        if (uv.getY(i) > .96 && uv.getX(i) > .9) ranges[side].expandByPoint(point)
      }
      expect(Math.max(...rootDistances)).toBeLessThan(.02)
    }
    expect(minReach).toBeGreaterThan(.14)
    for (const range of ranges) expect(range.max.x - range.min.x).toBeGreaterThan(.10)
  }
  flex.dispose()
  player.dispose()
})

it('couples blue tang pectoral rate and effort to swimming speed and rows horizontally without windshield-wiper lift', async () => {
  const hover = blueTangDrive(0, false)
  const cruise = blueTangDrive(fishRenderLength('blue-tang'), false)
  const escape = blueTangDrive(fishRenderLength('blue-tang'), true)
  expect(hover.hz).toBeLessThan(1.0)
  expect(cruise.hz).toBeGreaterThan(hover.hz + 0.3)
  expect(cruise.sweep).toBeGreaterThan(hover.sweep + 0.15)
  expect(escape.sweep).toBeLessThan(cruise.sweep)

  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL('../assets/splat-fish/blue-tang.glb', import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  prepareBlueTang(scene)
  const model = clone(scene)
  const fin = model.getObjectByName(BLUE_TANG_FIN) as THREE.SkinnedMesh
  const rig = bindFishTurningRig(model, 'blue-tang')
  const gait = bindBlueTangGait(rig)!
  rig.pectoralStroke = gait
  const player = createFishClipPlayer(model, animations[0])
  const cruiseSpeed = fishRenderLength('blue-tang')
  const dt = 1 / 60
  const xs: number[] = [], ys: number[] = []
  const point = new THREE.Vector3()
  for (let i = 0; i < 120; i++) {
    player.advance(dt)
    gait.afterClip!(cruiseSpeed, false, dt)
    applyFishTurningRigOverlay(rig, {
      turnCurvature: 0, turnCurvatureDelayed: 0, yawRateRadPerSec: 0,
      smoothedYawRate: 0, turnPhase: 0, speed: cruiseSpeed,
      maneuverStage: 'none', exitStrokeSeconds: 0, startleSeconds: 0,
    }, false, dt)
    model.updateMatrixWorld(true)
    fin.getVertexPosition(120, point)
    if (i >= 30) { xs.push(point.x); ys.push(point.y) }
  }
  const dx = Math.max(...xs) - Math.min(...xs)
  const dy = Math.max(...ys) - Math.min(...ys)
  expect(dx).toBeGreaterThan(0.10)
  expect(dy / dx).toBeLessThan(0.65)
  player.dispose()
})
