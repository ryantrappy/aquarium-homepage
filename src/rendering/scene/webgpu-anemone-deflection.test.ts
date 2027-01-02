import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  ANEMONE_DEFLECTION_LIMITS,
  CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
  CLOWNFISH_DEFLECTOR_RADIUS_M,
  WEBGPU_ANEMONE_DEFLECTOR_SLOTS,
  createAnemoneDeflectionController,
  evaluateAnemoneProximityWeight,
  evaluateWebGPUAnemoneDeflection,
  type WebGPUAnemoneDeflectorSlot,
} from './anemone-deflection'
import {
  createWebGPUAnemoneDeflectionUniforms,
  writeWebGPUAnemoneDeflectionUniforms,
} from './webgpu-anemone'
import { mountedAnemoneCrownZones } from './anemone-host'
import { growTentacles } from './reef-tentacles'
import type { AssembledCoralBinding } from './reef-assembly'

const HOST_ZONE = { x: 1.2, y: -1.1, z: 0.4, radius: 0.42 }

describe('AQ-197 WebGPU rose BTA anemone tentacle deflection', () => {
  it('releases the bulb against the flank while the upper shaft parts around it', () => {
    const contact = (t: number) => evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.2, -1.1, .47], axisWorld: [0, 1, 0], radialWorld: [0, 0, 1],
      uv1: [t, .3], strandLenLocal: .28, meshScale: 1.2, hasStrandFlow: true,
      slots: [{ ...HOST_ZONE, radius: .115, halfAxisX: .1, halfAxisY: 0, halfAxisZ: 0, weight: 1 }],
    })
    expect(contact(.64).dz).toBeGreaterThan(contact(.80).dz)
    expect(contact(.80).dz).toBeGreaterThan(0)
    expect(contact(.80)).toEqual(contact(1))
  })

  it('clears the mounted host tint on a reef swap', () => {
    const uniforms = createWebGPUAnemoneDeflectionUniforms()
    writeWebGPUAnemoneDeflectionUniforms(uniforms, [], HOST_ZONE)
    expect(uniforms.host.value.toArray()).toEqual([1.2, -1.1, .4, .42])
    writeWebGPUAnemoneDeflectionUniforms(uniforms, [])
    expect(uniforms.host.value.toArray()).toEqual([0, 0, 0, 0])
  })

  it('returns exact zero displacement when no clownfish is hosting or at the oral disc base', () => {
    const emptySlots: WebGPUAnemoneDeflectorSlot[] = []
    const rest = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.3, -0.9, 0.45],
      axisWorld: [0, 1, 0],
      radialWorld: [0.1, 0, 0.05],
      uv1: [0.85, 0.4],
      strandLenLocal: 0.35,
      meshScale: 1.2,
      hasStrandFlow: true,
      slots: emptySlots,
    })
    expect(rest.dx).toBe(0)
    expect(rest.dy).toBe(0)
    expect(rest.dz).toBe(0)
    expect(rest.contactDamp).toBe(0)

    const activeSlot: WebGPUAnemoneDeflectorSlot = {
      id: 'clown-1',
      x: 1.25,
      y: -0.92,
      z: 0.42,
      radius: CLOWNFISH_DEFLECTOR_RADIUS_M,
      halfAxisX: 0.08,
      halfAxisY: 0,
      halfAxisZ: 0.04,
      weight: 1,
    }
    // Oral disc base (uv1.x near 0) must stay 100% anchored with zero tearing.
    const base = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.26, -1.08, 0.42],
      axisWorld: [0, 1, 0],
      radialWorld: [0.06, 0, 0.02],
      uv1: [0.02, 0.4],
      strandLenLocal: 0.35,
      meshScale: 1.2,
      hasStrandFlow: true,
      slots: [activeSlot],
    })
    expect(base.flex).toBe(0)
    expect(base.dx).toBe(0)
    expect(base.dy).toBe(0)
    expect(base.dz).toBe(0)
  })

  it('deflects tentacle tips radially outward away from the hosting clownfish within non-inversion bounds', () => {
    const meshScale = 1.4
    const clownSlot: WebGPUAnemoneDeflectorSlot = {
      id: 'clown-1',
      x: 1.2,
      y: -0.9,
      z: 0.4,
      radius: CLOWNFISH_DEFLECTOR_RADIUS_M,
      halfAxisX: CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
      halfAxisY: 0,
      halfAxisZ: 0,
      weight: 1,
    }

    const rightTip = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.34, -0.88, 0.46],
      axisWorld: [0.15, 0.98, 0.1],
      radialWorld: [0.14, 0, 0.06],
      uv1: [0.85, 0.3],
      strandLenLocal: 0.32,
      meshScale,
      hasStrandFlow: true,
      slots: [clownSlot],
    })
    const leftTip = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.06, -0.88, 0.34],
      axisWorld: [-0.15, 0.98, -0.1],
      radialWorld: [-0.14, 0, -0.06],
      uv1: [0.85, 0.7],
      strandLenLocal: 0.32,
      meshScale,
      hasStrandFlow: true,
      slots: [clownSlot],
    })

    // Tentacles on opposite sides part outward in opposite directions.
    expect(rightTip.dx).toBeGreaterThan(0.01)
    expect(rightTip.dz).toBeGreaterThan(0.01)
    expect(leftTip.dx).toBeLessThan(-0.01)
    expect(leftTip.dz).toBeLessThan(-0.01)
    expect(rightTip.contactDamp).toBeGreaterThan(0)
    expect(rightTip.contactDamp).toBeLessThanOrEqual(1)

    // Combined displacement is strictly bounded below MAX_LOCAL_TOTAL_DEFLECTION * meshScale * maxFlex.
    const overloaded = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [1.21, -0.89, 0.41],
      axisWorld: [0, 1, 0],
      radialWorld: [0.1, 0, 0.1],
      uv1: [0.95, 0.5],
      strandLenLocal: 0.4,
      meshScale,
      hasStrandFlow: true,
      slots: [clownSlot, { ...clownSlot, id: 'clown-2' }, { ...clownSlot, id: 'clown-3' }],
    })
    const dispLen = Math.hypot(overloaded.dx, overloaded.dy, overloaded.dz)
    expect(dispLen).toBeLessThanOrEqual(ANEMONE_DEFLECTION_LIMITS.MAX_LOCAL_TOTAL_DEFLECTION * meshScale * 1.15)
    expect(Number.isFinite(dispLen)).toBe(true)
  })

  it('handles NaN and degenerate inputs safely without non-finite outputs', () => {
    const out = evaluateWebGPUAnemoneDeflection({
      sampleWorld: [Number.NaN, 0, 0],
      axisWorld: [0, 0, 0],
      radialWorld: [0, 0, 0],
      uv1: [0.9, 0.5],
      strandLenLocal: 0.3,
      meshScale: 1,
      hasStrandFlow: true,
      slots: [{ id: 'bad', x: Number.NaN, y: 0, z: 0, radius: 99, halfAxisX: 99, halfAxisY: 0, halfAxisZ: 0, weight: 5 }],
    })
    expect(out).toEqual({ dx: 0, dy: 0, dz: 0, contactDamp: 0, flex: 0 })
  })

  it('smoothly ramps host activation, freezes during Pause, dampens under reduced motion, and decays to exact 0', () => {
    const ctrl = createAnemoneDeflectionController()
    const nearCandidate = {
      id: 'svc-clown',
      x: HOST_ZONE.x + 0.05,
      y: HOST_ZONE.y + 0.1,
      z: HOST_ZONE.z,
      radius: CLOWNFISH_DEFLECTOR_RADIUS_M,
      axisX: 1,
      axisY: 0,
      axisZ: 0,
      halfSpan: CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
    }

    expect(evaluateAnemoneProximityWeight(nearCandidate.x, nearCandidate.y, nearCandidate.z, [HOST_ZONE]).weight).toBe(1)
    expect(evaluateAnemoneProximityWeight(HOST_ZONE.x + 3, HOST_ZONE.y, HOST_ZONE.z, [HOST_ZONE]).weight).toBe(0)

    // First frame ramps smoothly (never pops straight to 1).
    ctrl.step(1 / 60, { zones: [HOST_ZONE], candidates: [nearCandidate] })
    const w1 = ctrl.getSlots()[0]!.weight
    expect(w1).toBeGreaterThan(0)
    expect(w1).toBeLessThan(0.2)

    // Settles near 1 over ~1.5 s.
    for (let i = 0; i < 90; i++) {
      ctrl.step(1 / 60, { zones: [HOST_ZONE], candidates: [nearCandidate] })
    }
    const wSettled = ctrl.getSlots()[0]!.weight
    expect(wSettled).toBeGreaterThan(0.95)

    // Pause freezes both slot weight and world position identically.
    const movedCandidate = { ...nearCandidate, x: nearCandidate.x + 0.3 }
    const beforePause = { ...ctrl.getSlots()[0]! }
    ctrl.step(0.5, { paused: true, zones: [HOST_ZONE], candidates: [movedCandidate] })
    expect(ctrl.getSlots()[0]!.weight).toBe(beforePause.weight)
    expect(ctrl.getSlots()[0]!.x).toBe(beforePause.x)

    // Reduced motion smoothly dampens weight toward REDUCED_MOTION_WEIGHT_SCALE.
    for (let i = 0; i < 180; i++) {
      ctrl.step(1 / 60, { reducedMotion: true, zones: [HOST_ZONE], candidates: [nearCandidate] })
    }
    expect(ctrl.getSlots()[0]!.weight).toBeCloseTo(ANEMONE_DEFLECTION_LIMITS.REDUCED_MOTION_WEIGHT_SCALE, 2)

    // Fish departing clears the slot smoothly to exact 0 (bit-identical resting sway parity).
    for (let i = 0; i < 240; i++) {
      ctrl.step(1 / 60, { zones: [HOST_ZONE], candidates: [] })
    }
    expect(ctrl.getSlots()[0]!.weight).toBe(0)
    expect(ctrl.getSlots()[0]!.id).toBeUndefined()
  })

  it('preserves slot identity across turnaround without collapsing the capsule axis', () => {
    const ctrl = createAnemoneDeflectionController()
    const base = {
      id: 'clown-a',
      x: HOST_ZONE.x,
      y: HOST_ZONE.y,
      z: HOST_ZONE.z,
      radius: CLOWNFISH_DEFLECTOR_RADIUS_M,
      axisX: 1,
      axisY: 0,
      axisZ: 0,
      halfSpan: CLOWNFISH_DEFLECTOR_HALF_SPAN_M,
    }
    for (let i = 0; i < 30; i++) ctrl.step(1 / 60, { zones: [HOST_ZONE], candidates: [base] })
    // Fish reverses heading (-1, 0, 0); capsule half-axis stays full length instead of passing through 0.
    ctrl.step(1 / 60, { zones: [HOST_ZONE], candidates: [{ ...base, axisX: -1 }] })
    const s = ctrl.getSlots()[0]!
    expect(Math.hypot(s.halfAxisX, s.halfAxisY, s.halfAxisZ)).toBeCloseTo(CLOWNFISH_DEFLECTOR_HALF_SPAN_M, 3)
  })

  it('sanitizes uniform uploads cleanly into 3 Vector4 pairs', () => {
    const uniforms = createWebGPUAnemoneDeflectionUniforms()
    writeWebGPUAnemoneDeflectionUniforms(uniforms, [
      {
        id: 'ok',
        x: 1,
        y: -1,
        z: 0.5,
        radius: 99,
        halfAxisX: 5,
        halfAxisY: 0,
        halfAxisZ: 0,
        weight: 2,
      },
      {
        id: 'inactive',
        x: 1,
        y: 2,
        z: 3,
        radius: 0.1,
        halfAxisX: 0.05,
        halfAxisY: 0,
        halfAxisZ: 0,
        weight: 0,
      },
    ])
    expect(uniforms.posRadius.length).toBe(WEBGPU_ANEMONE_DEFLECTOR_SLOTS)
    expect(uniforms.posRadius[0].value.w).toBe(ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_RADIUS_M)
    expect(uniforms.axisWeight[0].value.x).toBeCloseTo(ANEMONE_DEFLECTION_LIMITS.MAX_DEFLECTOR_HALF_SPAN_M, 5)
    expect(uniforms.axisWeight[0].value.w).toBe(1)
    expect(uniforms.posRadius[1].value.toArray()).toEqual([0, 0, 0, 0])
    expect(uniforms.axisWeight[1].value.toArray()).toEqual([0, 0, 0, 0])
    expect(uniforms.posRadius[2].value.toArray()).toEqual([0, 0, 0, 0])
  })

  it('extracts mounted anemone crown zones and attaches strandCenter only to bubble anemones', () => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshStandardMaterial())
    mesh.userData.reefPrimitive = { id: 'anemone_tentacle_crown', role: 'coral-soft' }
    const root = new THREE.Group()
    root.position.set(1.5, -1.0, 0.3)
    root.add(mesh)
    const bindings: AssembledCoralBinding[] = [
      { coralAssetId: 'coral_14_anemone_goniopora_rightfront', socketName: 's1', root } as AssembledCoralBinding,
      { coralAssetId: 'coral_01_torch_left', socketName: 's2', root: new THREE.Group() } as AssembledCoralBinding,
    ]
    const zones = mountedAnemoneCrownZones(bindings)
    expect(zones).toHaveLength(1)
    expect(zones[0]!.x).toBeCloseTo(1.5, 2)
    expect(zones[0]!.y).toBeCloseTo(-1.0, 2)
    expect(zones[0]!.radius).toBeGreaterThan(0.25)

    // Verify growTentacles attaches strandCenter on bubble anemone (torch=false) and not on torch (torch=true).
    const strandSrc = new THREE.BufferGeometry()
    const positions: number[] = []
    const normals: number[] = []
    const uv1s: number[] = []
    const colors: number[] = []
    const ringW = [0.005, 0.46, 0.99]
    const ringY = [0, 0.09, 0.18]
    for (let s = 0; s < 3; s++) {
      const ox = (s - 1) * 0.06
      const phase = 0.21 + s * 0.23
      for (let r = 0; r < 3; r++) {
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2
          positions.push(ox + Math.cos(a) * 0.008, ringY[r]!, Math.sin(a) * 0.008)
          normals.push(Math.cos(a), 0.1, Math.sin(a))
          uv1s.push(ringW[r]!, phase)
          colors.push(0.8, 0.3, 0.3)
        }
      }
    }
    strandSrc.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    strandSrc.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    strandSrc.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1s, 2))
    strandSrc.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const bubbleGeo = growTentacles(strandSrc, false, true)
    const torchGeo = growTentacles(strandSrc, true, true)
    expect(bubbleGeo).toBeDefined()
    expect(torchGeo).toBeDefined()
    expect(bubbleGeo!.getAttribute('strandCenter')).toBeDefined()
    expect(bubbleGeo!.getAttribute('strandCenter').itemSize).toBe(3)
    expect(torchGeo!.getAttribute('strandCenter')).toBeUndefined()
    strandSrc.dispose()
    bubbleGeo!.dispose()
    torchGeo!.dispose()
  })
})
