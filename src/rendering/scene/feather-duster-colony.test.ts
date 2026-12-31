import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  createFeatherDusterColonyController,
  splitFeatherCrownsBySlot,
} from './feather-duster-colony'

function buildMockColonyTemplate(): THREE.Group {
  const root = new THREE.Group()

  // Static rigid tubes primitive
  const tubeGeo = new THREE.BoxGeometry(0.08, 0.1, 0.08)
  const tubeMat = new THREE.MeshStandardMaterial({ name: 'FeatherDuster_Tube' })
  const tubes = new THREE.Mesh(tubeGeo, tubeMat)
  tubes.userData.reefPrimitive = { id: 'feather_duster_tubes', role: 'coral-rigid', maskSchema: 'coral-raw-masks-v1' }
  root.add(tubes)

  // Three feather crown slots encoded via COLOR_0.b = 0.16, 0.50, 0.84
  const positions: number[] = []
  const colors: number[] = []
  const centers: readonly [number, number, number, number][] = [
    [-0.04, 0.10, 0.02, 0.16],
    [0.04, 0.09, 0.01, 0.50],
    [0.0, 0.08, -0.03, 0.84],
  ]
  for (const [cx, cy, cz, bSlot] of centers) {
    // 1 triangle per slot with base R=0 and tip R=1
    positions.push(cx, cy, cz, cx + 0.03, cy + 0.04, cz, cx - 0.03, cy + 0.04, cz)
    colors.push(0, 0, bSlot, 1, 1, 1, bSlot, 1, 1, 1, bSlot, 1)
  }
  const crownGeo = new THREE.BufferGeometry()
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  crownGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  const crownMat = new THREE.MeshStandardMaterial({ name: 'FeatherDuster_Crown' })
  const crowns = new THREE.Mesh(crownGeo, crownMat)
  crowns.userData.reefPrimitive = { id: 'feather_duster_crowns', role: 'coral-soft', maskSchema: 'coral-raw-masks-v1' }
  root.add(crowns)

  return root
}

describe('feather-duster-colony (AQ-196)', () => {
  it('splits the 3 crown slots from COLOR_0.b and pivots each cleanly at its tube orifice', () => {
    const template = buildMockColonyTemplate()
    const crownMesh = template.children[1] as THREE.Mesh
    const split = splitFeatherCrownsBySlot(crownMesh.geometry, crownMesh.material)
    expect(split).toHaveLength(3)
    expect(split[0]!.localOrigin.x).toBeCloseTo(-0.04, 4)
    expect(split[1]!.localOrigin.x).toBeCloseTo(0.04, 4)
    expect(split[2]!.localOrigin.z).toBeCloseTo(-0.03, 4)
    for (const part of split) part.mesh.geometry.dispose()
  })

  it('snaps crowns closed rapidly on overhead fish shadow/proximity and gradually unfurls after danger passes', () => {
    const template = buildMockColonyTemplate()
    const ctrl = createFeatherDusterColonyController()
    ctrl.mountTemplate(template, false)
    const initial = ctrl.getSnapshot()
    expect(initial.crowns).toHaveLength(6) // 2 clusters x 3 crowns
    expect(initial.crowns.every(c => c.extension === 1)).toBe(true)

    const left = ctrl.group.children[0].children[1] as THREE.Mesh
    const right = ctrl.group.children[1].children[1] as THREE.Mesh
    expect(left.geometry).toBe(right.geometry)
    expect(left.morphTargetInfluences).not.toBe(right.morphTargetInfluences)
    const origin = left.position.clone()
    const wave = left.morphTargetInfluences!.slice()
    ctrl.step(.1, { paused: false, reducedMotion: false, elapsedSeconds: 1, swimmers: [] })
    expect(left.morphTargetInfluences).not.toEqual(wave)
    expect(left.position).toEqual(origin)
    const swimmer = { id: 'passing-fish', ...left.getWorldPosition(new THREE.Vector3()), radius: .12 }
    ctrl.step(.04, { paused: false, reducedMotion: false, elapsedSeconds: 1.04, swimmers: [swimmer] })
    expect(left.morphTargetInfluences![0]).toBeGreaterThan(0)
    expect(left.position).toEqual(origin)
    ctrl.step(.06, { paused: false, reducedMotion: false, elapsedSeconds: 1.1, swimmers: [] })
    expect(left.morphTargetInfluences![0]).toBe(1)
    expect(left.position.y).toBeLessThan(origin.y)
    expect(right.morphTargetInfluences![0]).toBe(0)
    for (let i = 0; i < 6; i++) {
      ctrl.step(0.04, { paused: false, reducedMotion: false, elapsedSeconds: i * 0.04, swimmers: [] })
    }
    const retractedSnap = ctrl.getSnapshot()
    const leftCrowns = retractedSnap.crowns.filter(c => c.clusterId === 'crevice-left-pier')
    const rightCrowns = retractedSnap.crowns.filter(c => c.clusterId === 'crevice-right-pier')
    expect(leftCrowns.every(c => c.retracted)).toBe(true)
    expect(rightCrowns.every(c => c.extension === 1)).toBe(true)

    // Gradual re-extension once hide timer expires (~7s total)
    for (let i = 0; i < 160; i++) {
      ctrl.step(0.05, { paused: false, reducedMotion: false, elapsedSeconds: 0.3 + i * 0.05, swimmers: [] })
    }
    const recovered = ctrl.getSnapshot().crowns.filter(c => c.clusterId === 'crevice-left-pier')
    expect(recovered.every(c => c.extension > 0.95)).toBe(true)

    ctrl.dispose()
  })

  it('freezes cleanly on Pause and holds calmly extended under prefers-reduced-motion', () => {
    const template = buildMockColonyTemplate()
    const ctrl = createFeatherDusterColonyController()
    ctrl.mountTemplate(template, true) // 1 narrow cluster = 3 crowns
    expect(ctrl.getSnapshot().crowns).toHaveLength(3)

    ctrl.triggerFlinch()
    ctrl.step(0.08, { paused: false, reducedMotion: false, elapsedSeconds: 0.08, swimmers: [] })
    const midSnap = ctrl.getSnapshot()
    const crown = ctrl.group.children[0].children[1] as THREE.Mesh
    const midPose = crown.morphTargetInfluences!.slice()
    ctrl.step(1.0, { paused: true, reducedMotion: false, elapsedSeconds: 1.08, swimmers: [] })
    expect(ctrl.getSnapshot()).toEqual(midSnap)
    expect(crown.morphTargetInfluences).toEqual(midPose)

    ctrl.step(0.2, { paused: false, reducedMotion: true, elapsedSeconds: 1.28, swimmers: [] })
    expect(ctrl.getSnapshot().crowns.every(c => c.extension === 1 && !c.retracted)).toBe(true)
    expect(crown.morphTargetInfluences!.every(w => w === 0)).toBe(true)
    ctrl.dispose()
  })
})
