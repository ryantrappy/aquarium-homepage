import { expect, it } from 'vitest'
import {
  CubeTexture, DataTexture, Mesh, MeshStandardMaterial, type MeshStandardNodeMaterial,
  PlaneGeometry, PerspectiveCamera, WebGPURenderer, WGSLNodeBuilder,
} from 'three/webgpu'
import { applyCaustics, createCaustics } from './caustics'
import { createAragoniteSandBed } from './aragonite-sand'
import { getSurfaceInputs } from './surface-inputs'
import { glassEnclosureLayout } from './glass-enclosure'
import { createWebGPUPhotoperiodUniforms } from './webgpu-photoperiod'
import { createSurfaceLibrary } from './webgpu-surfaces'
import { createWaterDisturbances, MAX_WATER_IMPULSES } from './water-disturbances'
import { createWaterSurface } from './water-surface'

// The runtime shader builder exposes these fields even though the installed
// Three typings omit the inherited NodeBuilder members.
type ShaderBuilder = WGSLNodeBuilder & { build(): void; vertexShader: string; fragmentShader: string }

it('shares the wave field with the rear pane and limits local disturbances to water and sand', () => {
  const canvas = { width: 1, height: 1 } as HTMLCanvasElement
  const renderer = new WebGPURenderer({ canvas })
  renderer.hasFeature = () => false
  // Compile the real node graph without initializing a GPU device.
  Object.assign(renderer, { _bindings: { getSharedBindGroup: (group: unknown) => group } })
  const probe = new CubeTexture()
  const led = new DataTexture()
  const lights = createWebGPUPhotoperiodUniforms()
  const library = createSurfaceLibrary(renderer, probe, led, undefined, lights)
  const rear = new Mesh(new PlaneGeometry(), new MeshStandardMaterial())
  const surface = createWaterSurface(glassEnclosureLayout(false, 2.85))
  const floor = createAragoniteSandBed({ textureSize: 32 })
  const caustics = createCaustics(32)
  const waterDisturbances = createWaterDisturbances().uniforms
  try {
    library.bind(surface.mesh.material, { layer: 'water', waterDisturbances })
    applyCaustics(floor.sandMesh.material, caustics)
    library.bind(floor.sandMesh.material, { ...getSurfaceInputs(floor.sandMesh.material), waterDisturbances })
    caustics.uniforms.uReefWaveTime = waterDisturbances.time
    caustics.uniforms.uReefShimmerTime = waterDisturbances.shimmerTime
    library.bind(rear.material, { layer: 'rear', waterDisturbances, rearReflection: caustics.uniforms })
    const rearBuilder = new WGSLNodeBuilder(rear, renderer) as ShaderBuilder
    rearBuilder.camera = new PerspectiveCamera()
    rearBuilder.build()
    const dependencies = new Set<unknown>()
    const rearNode = renderer.library.fromMaterial(rear.material) as MeshStandardNodeMaterial
    rearNode.emissiveNode?.traverse(node => {
      dependencies.add(node)
      if ('object' in node) dependencies.add(node.object)
    })
    expect(dependencies.has(lights.blackwaterMix)).toBe(true)
    expect(dependencies.has(lights.fixtureCrown)).toBe(true)
    expect(dependencies.has(lights.reefDaylight)).toBe(true)
    expect(dependencies.has(waterDisturbances.time)).toBe(true)
    expect(rearBuilder.fragmentShader).toContain('reefReturn(')
    expect(rearBuilder.fragmentShader).toContain('waveField(')
    expect(rearBuilder.fragmentShader).toContain('textureSampleLevel(')
    expect(rearBuilder.fragmentShader).toContain('warpedCausticUV(')
    expect(rearBuilder.fragmentShader).not.toContain('reefCausticRgb(')
    expect(rearBuilder.fragmentShader).not.toContain('pelletSurfaceWave')
    const builder = new WGSLNodeBuilder(surface.mesh, renderer) as ShaderBuilder
    builder.camera = new PerspectiveCamera()
    builder.build()
    const floorBuilder = new WGSLNodeBuilder(floor.sandMesh, renderer) as ShaderBuilder
    floorBuilder.camera = builder.camera
    floorBuilder.build()
    for (const shader of [builder.vertexShader, builder.fragmentShader, floorBuilder.fragmentShader]) {
      expect(shader).toContain('pelletSurfaceWave')
      expect(shader).toContain('powerheadSurfaceWave')
      expect(shader).toContain(`array< vec4<f32>, ${MAX_WATER_IMPULSES} >`)
    }
  } finally {
    rear.geometry.dispose()
    rear.material.dispose()
    surface.dispose()
    floor.dispose()
    caustics.dispose()
    library.dispose()
    probe.dispose()
    led.dispose()
  }
})
