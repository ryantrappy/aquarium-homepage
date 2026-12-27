import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { createFishClipPlayer } from './fish-animation'
import { bindSharedFishGait } from './fish-gait'
import { bindPectoralStroke } from './fish-pectoral'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'

// Exercise the shipped skin weights, including the free edges of both fins.
it.each([
  { species: 'banggai-cardinalfish', asset: 'splat-fish/banggai-cardinalfish', edgeZ: .225, radius: .132 },
  { species: 'ocellaris-clownfish', asset: 'fish/ocellaris-clownfish', edgeZ: .25, radius: .22 },
  { species: 'desjardins-sailfin-tang', asset: 'fish/desjardins-sailfin-tang', edgeZ: .25, radius: .16 },
])('keeps $species fin edges outside the trunk during steering and recovery', async ({ species, asset, edgeZ, radius }) => {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL(`../assets/${asset}.glb`, import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const rig = bindFishTurningRig(scene, species)
  const stroke = bindSharedFishGait(species, rig)!
  rig.pectoralStroke = stroke
  const player = createFishClipPlayer(scene, animations[0])
  const edges = [rig.pectoralLeft!, rig.pectoralRight!].map(bone => {
    const vertices: { mesh: THREE.SkinnedMesh, index: number }[] = []
    scene.traverse(mesh => {
      if (!(mesh instanceof THREE.SkinnedMesh)) return
      const joint = mesh.skeleton.bones.findIndex(j => j === bone)
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i) >= edgeZ) continue
        for (let k = 0; k < 4; k++) {
          if (skinIndex.getComponent(i, k) === joint && skinWeight.getComponent(i, k) > .7) {
            vertices.push({ mesh, index: i })
          }
        }
      }
    })
    expect(vertices.length).toBeGreaterThan(10)
    return vertices
  })
  const point = new THREE.Vector3()
  const inverse = new THREE.Matrix4()
  for (const turn of [0, -1, 1]) {
    const reaches: number[][] = [[], []]
    for (let frame = 0; frame < 120; frame++) {
      player.advance(1 / 60)
      applyFishTurningRigOverlay(rig, {
        turnCurvature: turn, turnCurvatureDelayed: turn, yawRateRadPerSec: turn,
        smoothedYawRate: turn, turnPhase: frame / 10, speed: 1,
        maneuverStage: 'none', exitStrokeSeconds: 0, startleSeconds: 0,
      }, false, 1 / 60)
      scene.updateMatrixWorld(true)
      inverse.copy(rig.pectoralLeft!.parent!.matrixWorld).invert()
      edges.forEach((vertices, side) => {
        const lateral = vertices.map(({ mesh, index }) => {
          mesh.getVertexPosition(index, point).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse)
          return side ? -point.x : point.x
        })
        expect(Math.min(...lateral)).toBeGreaterThan(radius)
        reaches[side].push(Math.max(...lateral))
      })
    }
    for (const reach of reaches) expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(.07)
  }
  const fin = rig.pectoralLeft!
  stroke.seek(.25)
  const q = fin.quaternion.clone(), p = fin.position.clone()
  stroke.seek(.75)
  expect(fin.quaternion.angleTo(q)).toBeGreaterThan(.35)
  stroke.seek(.25)
  expect(fin.position.equals(p) && fin.quaternion.equals(q)).toBe(true)
  player.dispose()
})

it('feathers the pectoral blade, alternates gently at hover, converges to sync at cruise, and respects maxSweep', () => {
  const left = new THREE.Object3D()
  const right = new THREE.Object3D()
  left.position.set(0.15, 0, -0.1)
  right.position.set(-0.15, 0, -0.1)
  const stroke = bindPectoralStroke('custom-tang', left, right, {
    x: 0.14, y: 0, z: -0.1, clearance: 0,
    minimum: 0.12, amplitude: 0.30, lift: 0.14, hz: 1.4,
    feather: 0.24, hoverAsymmetry: 0.5, maxSweep: 0.72,
  })!
  const neutral = { pectoralLeftFlareRad: 0, pectoralRightFlareRad: 0, pectoralLeftPitchRad: 0, pectoralRightPitchRad: 0 }

  // At low hover effort (0.45), left and right fins exhibit gentle phase asymmetry.
  stroke.advance(0.05, neutral, 0.45)
  const hoverLeftEuler = new THREE.Euler().setFromQuaternion(left.quaternion, 'ZXY')
  const hoverRightEuler = new THREE.Euler().setFromQuaternion(right.quaternion, 'ZXY')
  expect(Math.abs(Math.abs(hoverLeftEuler.z) - Math.abs(hoverRightEuler.z))).toBeGreaterThan(0.02)
  // Spanwise feathering twist (Y) is non-zero during active stroke motion.
  expect(Math.abs(hoverLeftEuler.y)).toBeGreaterThan(0.01)

  // At full cruise effort (1.0), hover asymmetry converges to synchronous rowing.
  stroke.advance(0.12, neutral, 1.0)
  const cruiseLeftEuler = new THREE.Euler().setFromQuaternion(left.quaternion, 'ZXY')
  const cruiseRightEuler = new THREE.Euler().setFromQuaternion(right.quaternion, 'ZXY')
  expect(Math.abs(Math.abs(cruiseLeftEuler.z) - Math.abs(cruiseRightEuler.z))).toBeLessThan(1e-5)

  // Large steering flare is clamped cleanly by maxSweep.
  stroke.advance(0.01, { ...neutral, pectoralLeftFlareRad: 3.0 }, 1.0)
  const clampedEuler = new THREE.Euler().setFromQuaternion(left.quaternion, 'ZXY')
  expect(Math.abs(clampedEuler.z)).toBeLessThanOrEqual(0.72 + 1e-5)
})
