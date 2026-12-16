import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  Color,
  CubeTexture,
  DataTexture,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import { createAragoniteSandBed } from './aragonite-sand'
import { getSurfaceInputs } from './surface-inputs'
import {
  WEBGPU_SAND_CREST_TINT,
  WEBGPU_SAND_TROUGH_TINT,
  WEBGPU_SCATTER_SCALE_BANDS,
  computeWebGPUScatterRescale,
  enhanceWebGPUSandScatter,
  evaluateWebGPUSandRipple,
} from './webgpu-sand'
import { createSurfaceLibrary } from './webgpu-surfaces'

describe('webgpu-sand (AQ-70.12.1)', () => {
  it('defines warm natural aragonite crests and cool reef-blue troughs', () => {
    const [cr, cg, cb] = WEBGPU_SAND_CREST_TINT
    const [tr, tg, tb] = WEBGPU_SAND_TROUGH_TINT
    // Crests compensate for 16,000K reef LEDs (warm ivory: R > G > B).
    expect(cr).toBeGreaterThan(cg)
    expect(cg).toBeGreaterThan(cb)
    // Troughs shift cool underwater blue (B > G > R).
    expect(tb).toBeGreaterThan(tg)
    expect(tg).toBeGreaterThan(tr)
  })

  it('evaluates bounded asymmetric sand ripples with finite outputs', () => {
    const samples: number[] = []
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * 0.65 - 2.2
      const z = Math.floor(i / 8) * 0.55 - 2.0
      const v = evaluateWebGPUSandRipple(x, z)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
      samples.push(v)
    }
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.45)
    expect(evaluateWebGPUSandRipple(Number.NaN, 0)).toBe(0.5)
  })

  it('wires ripple micro-normals and grain roughness onto WebGPU sand materials', () => {
    const renderer = {
      library: { fromMaterial: () => new MeshStandardNodeMaterial() },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())
    const sandBed = createAragoniteSandBed({ textureSize: 64 })
    const mat = sandBed.sandMesh.material as MeshStandardMaterial
    const inputs = getSurfaceInputs(mat)!
    expect(inputs.sand).toBeDefined()
    library.bind(mat, inputs)

    const node = renderer.library.fromMaterial(mat) as MeshStandardNodeMaterial
    expect(node.colorNode).not.toBeNull()
    expect(node.normalNode).not.toBeNull()
    expect(node.roughnessNode).not.toBeNull()
    sandBed.dispose()
  })

  it('upgrades sub-pixel scatter instances on WebGPU idempotently and survives setLayout repopulation', () => {
    const sandBed = createAragoniteSandBed({ textureSize: 64 })
    const { rubbleInstances, shellInstances, corallineInstances } = sandBed
    const readScales = (mesh: InstancedMesh) => {
      const m = new Matrix4()
      const p = new Vector3()
      const q = new Quaternion()
      const s = new Vector3()
      const scales: number[] = []
      const ys: number[] = []
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m)
        m.decompose(p, q, s)
        scales.push(s.x)
        ys.push(p.y)
      }
      return { scales, ys }
    }

    const beforeShells = readScales(shellInstances)
    expect(Math.max(...beforeShells.scales)).toBeLessThan(0.01)

    enhanceWebGPUSandScatter(rubbleInstances)
    enhanceWebGPUSandScatter(shellInstances)
    enhanceWebGPUSandScatter(corallineInstances)

    const afterShells = readScales(shellInstances)
    expect(Math.min(...afterShells.scales)).toBeGreaterThanOrEqual(
      WEBGPU_SCATTER_SCALE_BANDS.AragoniteShellInstances.minSmall - 1e-6,
    )
    // Fragments sink slightly rather than floating above the sand.
    afterShells.ys.forEach((y, i) => {
      expect(y).toBeLessThanOrEqual(beforeShells.ys[i]! + 1e-6)
    })

    // Second call with unchanged instanceMatrix.version is a strict no-op (no compounding!).
    enhanceWebGPUSandScatter(shellInstances)
    const afterSecondCall = readScales(shellInstances)
    expect(afterSecondCall.scales).toEqual(afterShells.scales)

    // After setLayout repopulates matrices, onBeforeRender re-applies cleanly once.
    sandBed.setLayout(true)
    const repopulatedRaw = readScales(shellInstances)
    expect(Math.max(...repopulatedRaw.scales)).toBeLessThan(0.01)
    shellInstances.onBeforeRender(
      null as never,
      null as never,
      null as never,
      shellInstances.geometry,
      shellInstances.material as never,
      null as never,
    )
    const afterRelayoutRender = readScales(shellInstances)
    expect(Math.min(...afterRelayoutRender.scales)).toBeGreaterThanOrEqual(
      WEBGPU_SCATTER_SCALE_BANDS.AragoniteShellInstances.minSmall - 1e-6,
    )

    // Pure helper preserves already-large fragments unchanged.
    expect(computeWebGPUScatterRescale('AragoniteRubbleInstances', 0.04, 0.5)).toEqual({ factor: 1, sinkY: 0 })

    // Warm rubble color lifting never leaves near-black coal specks.
    const col = new Color()
    for (let i = 0; i < rubbleInstances.count; i++) {
      rubbleInstances.getColorAt(i, col)
      const luma = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b
      expect(luma).toBeGreaterThan(0.42)
    }

    // Non-scatter InstancedMesh objects are untouched.
    const other = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 2)
    other.name = 'UnrelatedInstances'
    enhanceWebGPUSandScatter(other)
    expect(other.userData.webgpuScatterHooked).toBeUndefined()

    other.geometry.dispose()
    ;(other.material as MeshStandardMaterial).dispose()
    sandBed.dispose()
  })
})
