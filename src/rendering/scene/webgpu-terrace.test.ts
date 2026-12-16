import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  type WebGPURenderer,
} from 'three/webgpu'
import { applyCoralRawMaskMaterial } from './coral-material'
import { getSurfaceInputs } from './surface-inputs'
import {
  evaluateTerraceSunGate,
  getWebGPUTerraceColonyId,
  prepareWebGPUTerraceCoral,
} from './webgpu-terrace'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-terrace (AQ-70.11.7)', () => {
  it('sun-gates terrace transmission & glow so shaded undersides stay grounded', () => {
    expect(evaluateTerraceSunGate(-0.8)).toBeCloseTo(0.16, 4)
    expect(evaluateTerraceSunGate(0.2)).toBeGreaterThan(0.45)
    expect(evaluateTerraceSunGate(0.2)).toBeLessThan(0.8)
    expect(evaluateTerraceSunGate(0.8)).toBeCloseTo(1.0, 4)
    expect(evaluateTerraceSunGate(Number.NaN)).toBeCloseTo(0.15, 4)
  })

  it('tracks AQ-122 terrace colonies by material and wires colony-specific WebGPU shading', () => {
    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())

    for (const id of [
      'reef-turbinaria-honeycomb',
      'reef-caulastraea-mint',
      'reef-echinophyllia-lagoon',
    ] as const) {
      const mat = new MeshStandardMaterial({ color: 0x80c0a0 })
      const { depthMaterial } = applyCoralRawMaskMaterial(mat, {
        role: 'coral-rigid',
        subsurfaceStrength: 0.14,
        fluorescenceStrength: 0.07,
        paletteOverride: { surfaceMode: 'baked-pbr', regradeStrength: 0, baseColor: '#ffffff', tipColor: '#ffb453' },
      })
      const mesh = new Mesh(new BoxGeometry(), mat)
      mesh.userData.reefPrimitive = { id, role: 'coral-rigid' }
      prepareWebGPUTerraceCoral(mesh)
      expect(getWebGPUTerraceColonyId(mat)).toBe(id)

      const inputs = getSurfaceInputs(mat)!
      library.bind(mat, inputs)
      const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
      expect(node.aoNode).not.toBeNull()
      expect(node.roughnessNode).not.toBeNull()

      mesh.geometry.dispose()
      mat.dispose()
      depthMaterial.dispose()
    }
  })
})
