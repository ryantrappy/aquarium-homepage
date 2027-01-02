import { expect, it } from 'vitest'
import {
  BoxGeometry, CubeTexture, Data3DTexture, DataTexture, Mesh, MeshStandardMaterial, MeshStandardNodeMaterial,
  ShaderMaterial, Vector4, type NodeBuilder, type WebGPURenderer,
} from 'three/webgpu'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { applyReefFreshCoralMotion, REEF_FRESH_CORAL_ENTRIES } from './reef-fresh'
import { getSurfaceInputs } from './surface-inputs'
import { applyCaustics, createCaustics } from './caustics'

it('refreshes live WebGPU nodes when the builder still sees a stationary source mesh', () => {
  const renderer = {
    library: { fromMaterial: () => new MeshStandardNodeMaterial() },
  } as unknown as WebGPURenderer
  const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
  const coral = new MeshStandardMaterial()
  const mesh = new Mesh(new BoxGeometry(), coral)
  mesh.geometry.setAttribute('uv1', mesh.geometry.getAttribute('uv'))
  const motion = applyReefFreshCoralMotion(mesh, REEF_FRESH_CORAL_ENTRIES[3].motion, true)!
  const inputs = getSurfaceInputs(coral)!
  library.bind(coral, inputs)
  const water = new ShaderMaterial({ uniforms: {
    uTime: { value: 0 }, uHalfWidth: { value: 1 }, uFrontZ: { value: 0 }, uBackZ: { value: -1 },
  } })
  library.bind(water, { layer: 'water' })

  // Exercise Three's actual observer. Its builder has the ordinary source
  // material even though the program was built from a converted material.
  const observer = (material: MeshStandardMaterial | ShaderMaterial) => {
    const node = renderer.library.fromMaterial(material)
    return node.setupObserver({ material, object: mesh, context: {} } as unknown as NodeBuilder)
  }
  expect(observer(new MeshStandardMaterial()).hasNode).toBe(false)
  expect(observer(coral).hasNode).toBe(true)
  expect(observer(water).hasNode).toBe(true)
  expect(mesh.material).toBe(coral)
  const clock = inputs.sway!.uReefFreshTime
  motion.update(2, false, false)
  motion.update(3, true, false)
  expect(clock.value).toBe(2)
  motion.update(4, false, true)
  expect(clock.value).toBe(0)
})

it('wires live per-renderer WebGPU reef flow uniforms into surge and sway coral materials (AQ-172)', () => {
  const renderer = {
    library: { fromMaterial: () => new MeshStandardNodeMaterial() },
  } as unknown as WebGPURenderer
  const reefFlow = { phaseOffset: { value: 0.4 }, ampScale: { value: 1.08 }, leanX: { value: 0.06 } }
  const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture(), undefined, undefined, reefFlow)

  const torchMat = new MeshStandardMaterial()
  const torchMesh = new Mesh(new BoxGeometry(), torchMat)
  torchMesh.geometry.setAttribute('uv1', torchMesh.geometry.getAttribute('uv'))
  applyReefFreshCoralMotion(torchMesh, REEF_FRESH_CORAL_ENTRIES[3].motion, true)
  library.bind(torchMat, getSurfaceInputs(torchMat)!)

  const zoaMat = new MeshStandardMaterial()
  const zoaMesh = new Mesh(new BoxGeometry(), zoaMat)
  zoaMesh.geometry.setAttribute('uv1', zoaMesh.geometry.getAttribute('uv'))
  applyReefFreshCoralMotion(zoaMesh, REEF_FRESH_CORAL_ENTRIES[7].motion, false)
  library.bind(zoaMat, getSurfaceInputs(zoaMat)!)

  const torchNode = renderer.library.fromMaterial(torchMat) as MeshStandardNodeMaterial
  const zoaNode = renderer.library.fromMaterial(zoaMat) as MeshStandardNodeMaterial
  expect(torchNode.positionNode).toBeDefined()
  expect(zoaNode.positionNode).toBeDefined()
  expect(torchNode.setupObserver({ material: torchMat, object: torchMesh, context: {} } as unknown as NodeBuilder).hasNode).toBe(true)
  expect(zoaNode.setupObserver({ material: zoaMat, object: zoaMesh, context: {} } as unknown as NodeBuilder).hasNode).toBe(true)
  library.dispose()
})

it('shares live 3D reef sky-visibility across WebGPU sand and fish materials without shader rebuild (AQ-238)', () => {
  const renderer = {
    library: { fromMaterial: () => new MeshStandardNodeMaterial() },
  } as unknown as WebGPURenderer
  const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
  const caustics = createCaustics(32)
  const sandMat = new MeshStandardMaterial()
  applyCaustics(sandMat, caustics)
  const inputs = {
    ...getSurfaceInputs(sandMat)!,
    sand: { uContactFootprints: { value: [new Vector4(0, 0, 1, 1)] }, uContactCount: { value: 1 } },
  }
  library.bind(sandMat, inputs)

  const sandNode = renderer.library.fromMaterial(sandMat) as MeshStandardNodeMaterial
  const grid = new Data3DTexture(new Uint8Array(4).fill(128), 1, 1, 1)
  library.setReefVisibility(grid, { origin: { x: 0, y: -2.6, z: -0.9 }, scale: 1.45 })

  const boundTextures = new Set<unknown>()
  sandNode.outputNode!.traverse(child => {
    if ('value' in child) boundTextures.add(child.value)
  })
  expect(boundTextures.has(grid)).toBe(true)

  library.setReefVisibility(undefined)
  const clearedTextures = new Set<unknown>()
  sandNode.outputNode!.traverse(child => {
    if ('value' in child) clearedTextures.add(child.value)
  })
  expect(clearedTextures.has(grid)).toBe(false)

  grid.dispose()
  sandMat.dispose()
  caustics.dispose()
  library.dispose()
})

it('shares live 3D coral color bounce with WebGPU fish materials and fish shadow slots with rock materials (AQ-239)', () => {
  const renderer = {
    library: { fromMaterial: () => new MeshStandardNodeMaterial() },
  } as unknown as WebGPURenderer
  const slots = [new Vector4(0, 0.5, 0.2, 0.25)]
  const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture(), slots)
  const fishMat = new MeshStandardMaterial()
  const rockMat = new MeshStandardMaterial()
  library.bind(fishMat, {
    fish: {
      uFlexTime: { value: 0 },
      uFlexFrequencyHz: { value: 1 },
      uFlexWaveNumber: { value: 6 },
      uFlexTailAmplitude: { value: 0.04 },
      uFlexEnvelopeA: { value: 0.1 },
      uFlexEnvelopeP: { value: 2 },
      uFlexPhase: { value: 0 },
      uFlexSnoutZ: { value: 1 },
      uFlexTailZ: { value: -1 },
      uFlexBodyLength: { value: 2 },
      uFlexBodyHalfHeight: { value: 0.5 },
      uFlexFinRippleAmp: { value: 0 },
      uFlexGillAmplitude: { value: 0 },
      uFlexMouthAmplitude: { value: 0 },
      uFlexEnabled: { value: 1 },
    },
  })
  library.bind(rockMat, { grade: { kind: 'rock' } })

  const fishNode = renderer.library.fromMaterial(fishMat) as MeshStandardNodeMaterial
  const rockNode = renderer.library.fromMaterial(rockMat) as MeshStandardNodeMaterial
  const grid = new Data3DTexture(new Uint8Array(4).fill(180), 1, 1, 1)
  const contacts = new Data3DTexture(new Uint8Array([220, 40, 30, 255]), 1, 1, 1)
  library.setReefVisibility(grid, { origin: { x: 0, y: -2.6, z: -0.9 }, scale: 1.45 }, contacts)

  const fishTextures = new Set<unknown>()
  fishNode.emissiveNode!.traverse(child => {
    if ('value' in child) fishTextures.add(child.value)
  })
  expect(fishTextures.has(contacts)).toBe(true)

  const rockRefs = new Set<unknown>()
  rockNode.colorNode!.traverse(child => {
    if ('object' in child && child.object && typeof child.object === 'object' && 'value' in child.object) {
      rockRefs.add((child.object as { value: unknown }).value)
    }
  })
  expect(rockRefs.has(slots[0])).toBe(true)

  // AQ-241: close-range fish contact shadow also attenuates bounce emission behind hovering fish.
  const rockEmissiveRefs = new Set<unknown>()
  rockNode.emissiveNode!.traverse(child => {
    if ('object' in child && child.object && typeof child.object === 'object' && 'value' in child.object) {
      rockEmissiveRefs.add((child.object as { value: unknown }).value)
    }
  })
  expect(rockEmissiveRefs.has(slots[0])).toBe(true)

  grid.dispose()
  contacts.dispose()
  fishMat.dispose()
  rockMat.dispose()
  library.dispose()
})
