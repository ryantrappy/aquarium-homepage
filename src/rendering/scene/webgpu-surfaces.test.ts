import { expect, it } from 'vitest'
import {
  BoxGeometry, CubeTexture, DataTexture, Mesh, MeshStandardMaterial, MeshStandardNodeMaterial,
  ShaderMaterial, type NodeBuilder, type WebGPURenderer,
} from 'three/webgpu'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { applyReefFreshCoralMotion, REEF_FRESH_CORAL_ENTRIES } from './reef-fresh'
import { getSurfaceInputs } from './surface-inputs'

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
