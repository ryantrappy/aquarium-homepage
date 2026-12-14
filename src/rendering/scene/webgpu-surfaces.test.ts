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
