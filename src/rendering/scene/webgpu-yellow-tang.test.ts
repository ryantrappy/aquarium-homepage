import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { createFishClipPlayer } from './fish-animation'
import { fishRenderLength } from './fish-scale'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'
import { bindFishFlexToModel, updateFishFlex } from './fish-flex-material'
import { bindYellowTangGait, prepareYellowTang, yellowTangDrive } from './webgpu-yellow-tang'

async function loadTang() {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async (i: number) => new THREE.MeshStandardMaterial({ transparent: i >= 2 }),
  }))
  const bytes = readFileSync(new URL('../proof/candidate-real-tang.glb', import.meta.url))
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
}

it('softens both gill rims without moving the hinge ends, changing cheek depth or detaching skin', async () => {
  const { scene } = await loadTang()
  const rims = ['L', 'R'].map(side => {
    const mesh = scene.getObjectByName('Experimental_operculum_' + side) as THREE.SkinnedMesh
    return { mesh, before: mesh.geometry.clone(), skeleton: mesh.skeleton }
  })
  prepareYellowTang(scene)
  const flex = bindFishFlexToModel(scene, 'yellow-tang', 7)!
  for (const { mesh, before, skeleton } of rims) {
    const { geometry, material } = mesh
    expect(mesh.skeleton).toBe(skeleton)
    expect(geometry.index!.array).toEqual(before.index!.array)
    for (const key of ['skinIndex', 'skinWeight']) {
      expect(geometry.attributes[key].array).toEqual(before.attributes[key].array)
    }
    expect(material).toMatchObject({ transparent: true, vertexColors: true, depthWrite: false, side: THREE.FrontSide })
    const { color, position } = geometry.attributes
    const source = before.attributes.position
    let spread = 0, peak = 0
    for (let i = 0; i < position.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(position, i)
      const distance = point.distanceTo(new THREE.Vector3().fromBufferAttribute(source, i))
      expect(point.x).toBe(source.getX(i))
      expect(geometry.boundingBox!.containsPoint(point)).toBe(true)
      if (i < 9 || i >= position.count - 9) {
        expect(distance).toBe(0)
        expect(color.getW(i)).toBe(0)
      }
      spread = Math.max(spread, distance)
      peak = Math.max(peak, color.getW(i))
    }
    expect(spread).toBeGreaterThan(.004)
    expect(spread).toBeLessThan(.0051)
    expect(peak).toBeGreaterThan(.8)
  }
  flex.dispose()
})

it('retains 15 tapered ray strips and one web per yellow tang shoulder', async () => {
  const { scene } = await loadTang()
  const body = scene.getObjectByName('Cube003_Material001_0') as THREE.SkinnedMesh
  const index = body.geometry.index
  prepareYellowTang(scene)
  prepareYellowTang(scene)
  expect(body.geometry.index).toBe(index)
  const flex = bindFishFlexToModel(scene, 'yellow-tang', 7)!
  const sides = new Set<number>()
  let webCount = 0
  scene.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !mesh.name.startsWith('Experimental_pectoral_membrane')) return
    const { geometry, material } = mesh
    expect(material.transparent && material.vertexColors && !material.depthWrite).toBe(true)
    const { color, position } = geometry.attributes
    expect(color.count).toBe(position.count)
    const indices = geometry.index!.array
    if (position.count === 252) {
      webCount++
      expect(indices.length).toBe(5 * 20 * 6)
      expect(Math.min(...indices)).toBe(126)
      expect(color.getW(231)).toBeLessThan(color.getW(126) * .3)
    } else {
      sides.add(Math.sign(position.getX(0)))
      expect(indices.length).toBe(15 * 18)
      for (let i = 0; i < 15; i++) {
        const strip = indices.slice(i * 18, (i + 1) * 18)
        expect(Math.min(...strip)).toBe(i * 8)
        expect(Math.max(...strip)).toBe(i * 8 + 7)
        expect(color.getW(i * 8 + 7)).toBeLessThan(color.getW(i * 8))
        if (i) expect(position.getY(i * 8 + 7)).toBeGreaterThan(position.getY((i - 1) * 8 + 7))
      }
    }
  })
  expect(sides).toEqual(new Set([-1, 1]))
  expect(webCount).toBe(2)
  flex.dispose()
})

it('blends from pectorals to body and tail over the observed yellow tang speed range', () => {
  const drive = (speed: number) => yellowTangDrive(speed * fishRenderLength('yellow-tang'), false)
  expect(drive(1).clip).toBe(drive(2.5).clip)
  expect(drive(1).hz).toBeGreaterThan(drive(0).hz)
  expect(drive(3.5).clip).toBeCloseTo((drive(2.5).clip + drive(4.5).clip) / 2)
  expect(drive(4.5).clip).toBe(1)
  expect(drive(4.5).sweep).toBeLessThan(drive(1).sweep)
  expect(yellowTangDrive(.01, true).clip).toBe(1)
})

it('lets the yellow tang scull at cruise, hold its pose, steer and use the full tail for escapes', async () => {
  const { scene, animations } = await loadTang()
  prepareYellowTang(scene)
  const rig = bindFishTurningRig(scene, 'yellow-tang')
  const gait = bindYellowTangGait(rig)!
  rig.pectoralStroke = gait
  const player = createFishClipPlayer(scene, animations[0])
  const flex = bindFishFlexToModel(scene, 'yellow-tang', 1)!
  const trunk = scene.getObjectByName('Cube003_Material001_0') as THREE.SkinnedMesh
  const web = scene.getObjectByName('Experimental_pectoral_membrane') as THREE.SkinnedMesh
  const pos = trunk.geometry.getAttribute('position')
  let tip = 0
  for (let i = 1; i < pos.count; i++) if (pos.getZ(i) < pos.getZ(tip)) tip = i
  const point = new THREE.Vector3()
  const dt = 1 / 60
  function measure(lengths: number, escape = false, turn = 0) {
    const speed = lengths * fishRenderLength('yellow-tang')
    const startleSeconds = escape ? .2 : 0
    const tail: number[] = [], reach: number[] = []
    for (let i = 0; i < 180; i++) {
      player.advance(dt)
      const gain = gait.afterClip!(speed, escape)
      updateFishFlex(flex, 'yellow-tang', {
        speedNorm: lengths, state: 'swim', maneuverStage: 'none', startleSeconds,
      }, dt, false, gain)
      const kinematics = {
        turnCurvature: turn, turnCurvatureDelayed: turn, yawRateRadPerSec: turn,
        smoothedYawRate: turn, turnPhase: 0, speed, maneuverStage: 'none' as const,
        exitStrokeSeconds: 0, startleSeconds,
      }
      applyFishTurningRigOverlay(rig, kinematics, false, dt)
      scene.updateMatrixWorld(true)
      if (i < 30) continue
      trunk.getVertexPosition(tip, point)
      flex.vertexDeformerFor(trunk)!(point)
      tail.push(point.x)
      web.getVertexPosition(241, point)
      reach.push(point.x)
      const pose = rig.pectoralLeft!.quaternion.clone()
      player.advance(0)
      applyFishTurningRigOverlay(rig, kinematics, true, dt)
      expect(rig.pectoralLeft!.quaternion.equals(pose)).toBe(true)
    }
    return {
      travel: (Math.max(...tail) - Math.min(...tail)) / flex.bodyLength,
      reach: Math.max(...reach) - Math.min(...reach),
      offset: tail.reduce((a, b) => a + b, 0) / tail.length,
    }
  }
  const cruise = measure(1)
  const fast = measure(4.5)
  const escape = measure(1, true)
  expect(cruise.travel).toBeLessThan(.035)
  expect(cruise.reach).toBeGreaterThan(.10)
  expect(fast.travel).toBeGreaterThan(.10)
  expect(escape.travel).toBeGreaterThan(.10)
  expect(Math.abs(measure(1, false, 1).offset)).toBeGreaterThan(.04)
  flex.dispose()
  player.dispose()
})

it('damps yellow tang drive smoothly across escape transitions and rows horizontally without vertical windshield-wiper lift', async () => {
  const { scene, animations } = await loadTang()
  prepareYellowTang(scene)
  const rig = bindFishTurningRig(scene, 'yellow-tang')
  const gait = bindYellowTangGait(rig)!
  rig.pectoralStroke = gait
  const player = createFishClipPlayer(scene, animations[0])
  const web = scene.getObjectByName('Experimental_pectoral_membrane') as THREE.SkinnedMesh
  const dt = 1 / 60
  const cruiseSpeed = fishRenderLength('yellow-tang')

  // First frame initializes smoothly at cruise; sudden escape flag ramps instead of 1-frame snapping to 0.50.
  const cruiseGain = gait.afterClip!(cruiseSpeed, false, dt)!
  const escapeFrame1 = gait.afterClip!(cruiseSpeed, true, dt)!
  const escapeFrame15 = (() => {
    let g = escapeFrame1
    for (let i = 0; i < 14; i++) g = gait.afterClip!(cruiseSpeed, true, dt)!
    return g
  })()
  expect(escapeFrame1).toBeGreaterThan(cruiseGain)
  expect(escapeFrame1 - cruiseGain).toBeLessThan(0.1)
  expect(escapeFrame15).toBeGreaterThan(escapeFrame1 + 0.15)

  // Measure horizontal vs vertical tip excursion over a cruise stroke cycle.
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
    scene.updateMatrixWorld(true)
    web.getVertexPosition(238, point)
    if (i >= 30) { xs.push(point.x); ys.push(point.y) }
  }
  const dx = Math.max(...xs) - Math.min(...xs)
  const dy = Math.max(...ys) - Math.min(...ys)
  expect(dx).toBeGreaterThan(0.10)
  expect(dy / dx).toBeLessThan(0.65)
  player.dispose()
})
