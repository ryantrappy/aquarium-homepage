import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { createFishClipPlayer } from './fish-animation'
import { bindPectoralStroke } from './fish-pectoral'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'

// Exercise the shipped skin weights, including the free edges of both fins.
it.each([
  { species: 'banggai-cardinalfish', asset: 'splat-fish/banggai-cardinalfish', edgeZ: .225, radius: .132 },
  { species: 'ocellaris-clownfish', asset: 'fish/download_testing_copies/clownfish-copy', edgeZ: .25, radius: .22 },
])('keeps $species fin edges outside the trunk during steering and recovery', async ({ species, asset, edgeZ, radius }) => {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL(`../assets/${asset}.glb`, import.meta.url))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const rig = bindFishTurningRig(scene, species)
  const stroke = bindPectoralStroke(species, rig.pectoralLeft, rig.pectoralRight)!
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
