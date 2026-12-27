import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import {
  createAragoniteSandBed,
  createAragoniteSandPbrTextures,
  evaluateAragoniteSandElevation,
  evaluateAragoniteSandTilt,
  evaluateAragoniteSandWorldY,
  evaluateRockBaseContactFactor,
  getRockFootprintsForViewport,
} from './aragonite-sand'
import { glassEnclosureLayout } from './glass-enclosure'

function expandShaderIncludes(source: string, depth = 0): string {
  if (depth > 32) throw new Error('Three shader chunk include expansion exceeded 32 levels')
  return source.replace(/#include <([\w\d_]+)>/g, (_match, chunkName: string) => {
    const chunk = THREE.ShaderChunk[chunkName as keyof typeof THREE.ShaderChunk]
    if (typeof chunk !== 'string') throw new Error(`Unknown Three shader chunk: ${chunkName}`)
    return expandShaderIncludes(chunk, depth + 1)
  })
}

function compileMaterialShader(material: THREE.MeshStandardMaterial) {
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  }

  material.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms,
    {} as THREE.WebGLRenderer,
  )

  return shader
}

function compileSandShader(bed: ReturnType<typeof createAragoniteSandBed>) {
  return compileMaterialShader(bed.sandMesh.material)
}

describe('photoreal aragonite sand bed (AQ-70.12)', () => {
  it('installs the scanned trio once and disposes the initial procedural maps', async () => {
    const bed = createAragoniteSandBed({ textureSize: 64 })
    const initial = vi.spyOn(bed.albedoTexture, 'dispose')
    const scan = [new THREE.Texture<HTMLImageElement>(), new THREE.Texture<HTMLImageElement>(), new THREE.Texture<HTMLImageElement>()] as const
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync')
      .mockResolvedValueOnce(scan[0]).mockResolvedValueOnce(scan[1]).mockResolvedValueOnce(scan[2])
    try {
      const request = bed.loadSurfaceMaps()
      expect(bed.loadSurfaceMaps()).toBe(request)
      await request
      expect(load).toHaveBeenCalledTimes(3)
      expect(bed.sandMesh.material.map).toBe(scan[0])
      expect(bed.frontEdgeMesh.material.map).toBe(scan[0])
      expect(bed.normalTexture).toBe(scan[1])
      expect(bed.roughnessTexture).toBe(scan[2])
      expect(scan.map(texture => texture.colorSpace)).toEqual([THREE.SRGBColorSpace, THREE.LinearSRGBColorSpace, THREE.LinearSRGBColorSpace])
      expect(scan.every(texture => texture.wrapS === THREE.RepeatWrapping && texture.wrapT === THREE.RepeatWrapping)).toBe(true)
      expect(initial).toHaveBeenCalledOnce()
    } finally {
      load.mockRestore()
      bed.dispose()
    }
  })

  it.each(['missing map', 'disposed bed'])('keeps procedural maps if the scan arrives with a %s', async failure => {
    const bed = createAragoniteSandBed({ textureSize: 64 })
    const fallback = bed.albedoTexture
    const loaded = new THREE.Texture<HTMLImageElement>()
    const release = vi.spyOn(loaded, 'dispose')
    const third = failure === 'missing map'
      ? Promise.reject(new Error('missing scan'))
      : Promise.resolve(new THREE.Texture<HTMLImageElement>())
    const load = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync')
      .mockResolvedValueOnce(loaded).mockResolvedValueOnce(new THREE.Texture<HTMLImageElement>()).mockReturnValueOnce(third)
    try {
      const request = bed.loadSurfaceMaps()
      if (failure === 'disposed bed') bed.dispose()
      await request
      expect(bed.sandMesh.material.map).toBe(fallback)
      expect(release).toHaveBeenCalledOnce()
    } finally {
      load.mockRestore()
      bed.dispose()
    }
  })

  it('generates warm cream/ivory aragonite PBR textures with correct color spaces and unit normals (AC #1 & #4)', () => {
    const { albedoTexture, normalTexture, roughnessTexture } = createAragoniteSandPbrTextures(128)

    expect(albedoTexture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(normalTexture.colorSpace).toBe(THREE.LinearSRGBColorSpace)
    expect(roughnessTexture.colorSpace).toBe(THREE.LinearSRGBColorSpace)

    const albedo = albedoTexture.image.data as Uint8Array
    const normals = normalTexture.image.data as Uint8Array
    const roughness = roughnessTexture.image.data as Uint8Array
    const pixelCount = 128 * 128

    let rSum = 0
    let gSum = 0
    let bSum = 0
    for (let i = 0; i < pixelCount; i++) {
      const p4 = i * 4
      rSum += albedo[p4]
      gSum += albedo[p4 + 1]
      bSum += albedo[p4 + 2]

      // Normal Z must remain positive (pointing out of the surface)
      expect(normals[p4 + 2]).toBeGreaterThan(128)
      // Roughness stays in porous carbonate / shell range [0.70, 0.96] -> [178, 245]
      expect(roughness[p4]).toBeGreaterThanOrEqual(175)
      expect(roughness[p4]).toBeLessThanOrEqual(246)
    }

    const rAvg = rSum / pixelCount
    const gAvg = gSum / pixelCount
    const bAvg = bSum / pixelCount

    // Warm cream/ivory aragonite rubric: R > G > B (never cold blue-grey where B > R)
    expect(rAvg).toBeGreaterThan(215)
    expect(rAvg).toBeGreaterThan(gAvg)
    expect(gAvg).toBeGreaterThan(bAvg + 10)

    albedoTexture.dispose()
    normalTexture.dispose()
    roughnessTexture.dispose()
  })

  it('uses one world-space UV blend for all PBR maps in the real Three shader structure (AC #1)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    const shader = compileSandShader(bed)
    const expandedVertex = expandShaderIncludes(shader.vertexShader)
    const expandedFragment = expandShaderIncludes(shader.fragmentShader)

    // All replacements are anchored in the installed MeshStandard shader's actual chunks.
    expect(THREE.ShaderLib.standard.fragmentShader).toContain('#include <clipping_planes_fragment>')
    expect(THREE.ShaderLib.standard.fragmentShader).toContain('#include <map_fragment>')
    expect(THREE.ShaderLib.standard.fragmentShader).toContain('#include <normal_fragment_maps>')
    expect(THREE.ShaderLib.standard.fragmentShader).toContain('#include <roughnessmap_fragment>')
    expect(shader.fragmentShader).toContain('uvPrimary')
    expect(shader.fragmentShader).toContain('uvSecondary')
    expect(shader.fragmentShader).toContain('sandMacroBlend')
    expect(shader.fragmentShader).toContain('getTangentFrame(-vViewPosition, normal, uvPrimary)')
    expect(shader.fragmentShader).toContain('getTangentFrame(-vViewPosition, normal, uvSecondary)')
    expect(expandedFragment).not.toContain('#include <')
    expect(expandedVertex).not.toContain('#include <')
    expect(bed.sandMesh.geometry.hasAttribute('tangent')).toBe(false)
    expect(expandedFragment).toContain('mat3 getTangentFrame')
    expect(expandedVertex).toContain('vSandWorldPos = sandWp.xyz')
    expect(expandedFragment).toContain('texture2D(map, uvPrimary)')
    expect(expandedFragment).toContain('texture2D(map, uvSecondary)')
    expect(expandedFragment).toContain('texture2D(normalMap, uvPrimary)')
    expect(expandedFragment).toContain('texture2D(normalMap, uvSecondary)')
    expect(expandedFragment).toContain('texture2D(roughnessMap, uvPrimary)')
    expect(expandedFragment).toContain('texture2D(roughnessMap, uvSecondary)')
    expect(expandedFragment).toContain('normalize(mix(sandNormalPrimary, sandNormalSecondary, sandMacroBlend))')
    expect(shader.fragmentShader).toContain('float troughMask = (1.0 - smoothstep(0.24, 0.56, rippleWave)) * 0.12')
    expect(shader.fragmentShader).toContain('smoothstep(-5.2, -0.4, vSandWorldPos.z)')
    expect(shader.fragmentShader).toContain('vec3 frontSandTint = vec3(0.96, 0.95, 0.92)')
    expect(shader.fragmentShader).toContain('float dRippleDx = 0.34 * cos(phase1) * 2.45')
    expect(shader.fragmentShader).toContain('float dRippleDz = 0.34 * cos(phase1)')
    expect(shader.fragmentShader).toContain('normal = normalize(normal + vec3(-dRippleDx * rippleStrength')
    expect(shader.fragmentShader).toContain('floor(vSandWorldPos.xz * 220.0 + viewDir.xz * 6.0)')
    expect(shader.fragmentShader).toContain('step(0.975, sparkleSignal)')
    expect(shader.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor, 0.08, sparkleGlint)')

    bed.dispose()
  })

  it('uses a warm, stratified front-glass cross-section', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    bed.frontEdgeMesh.material.map = null
    const shader = compileMaterialShader(bed.frontEdgeMesh.material)
    const threeWebglProgram = readFileSync(
      new URL('../../../node_modules/three/src/renderers/webgl/WebGLProgram.js', import.meta.url),
      'utf8',
    )

    // In the installed Three version, uv is always in the WebGLProgram
    // attribute prefix while vUv itself is conditional on USE_UV. The edge
    // shader therefore passes the always-present attribute through its own
    // varying instead of depending on the optional standard varying.
    expect(bed.frontEdgeMesh.material.map).toBeNull()
    const uvAttributeIndex = threeWebglProgram.indexOf("'attribute vec2 uv;'")
    expect(uvAttributeIndex).toBeGreaterThan(0)
    expect(threeWebglProgram.slice(uvAttributeIndex - 240, uvAttributeIndex)).not.toContain('#ifdef USE_UV')
    expect(THREE.ShaderChunk.uv_pars_vertex).toContain('#if defined( USE_UV ) || defined( USE_ANISOTROPY )')
    expect(THREE.ShaderChunk.uv_pars_vertex).toContain('varying vec2 vUv;')
    expect(shader.vertexShader).toContain('varying vec2 vFrontEdgeUv;')
    expect(shader.vertexShader).toContain('vFrontEdgeUv = uv;')
    expect(shader.fragmentShader).toContain('varying vec2 vFrontEdgeUv;')
    expect(shader.fragmentShader).not.toContain('vUv.')
    expect(shader.fragmentShader).toContain('smoothstep(0.80, 0.84, vFrontEdgeUv.y)')
    expect(shader.fragmentShader).toContain('vec3 oxygenatedCrustColor = vec3(0.5647, 0.4910, 0.3712)')
    expect(shader.fragmentShader).toContain('vec3 compactedBedColor = vec3(0.1529, 0.1301, 0.0976)')
    expect(shader.fragmentShader).toContain('vec3 deepBedColor = vec3(0.0194, 0.0222, 0.0369)')
    expect(shader.fragmentShader).toContain('sin(vFrontEdgeUv.y * 115.0 + sin(vFrontEdgeUv.x * 8.0) * 1.5)')
    expect(shader.fragmentShader).toContain('strataNoise * middleLayerMask')

    bed.dispose()
  })

  it('keeps the albedo mean warm cream but with a wide enough tonal swing to read as granular sand, not flat white (visual-check fix)', () => {
    const { albedoTexture } = createAragoniteSandPbrTextures(64)
    const data = albedoTexture.image.data as Uint8Array
    let sum = 0
    let min = 255
    let max = 0
    const n = data.length / 4
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]!
      sum += r
      if (r < min) min = r
      if (r > max) max = r
    }
    const mean = sum / n
    expect(mean).toBeGreaterThan(210)
    expect(mean).toBeLessThan(245)
    expect(max - min).toBeGreaterThan(35)
    albedoTexture.dispose()
  })

  it('keeps CPU contact factors in parity with shader footprint strengths and removes indigo tint (AC #2)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    const shader = compileSandShader(bed)

    // Old hand-painted indigo shadowTint blob (vec3(0.16, 0.17, 0.34)) is removed
    expect(shader.fragmentShader).not.toContain('vec3(0.16, 0.17, 0.34)')
    expect(shader.fragmentShader).toContain('warmDetritus')
    expect(shader.fragmentShader).toContain('rockContactAo')
    expect(shader.fragmentShader).toContain('float strength = i == 0 ? 0.68 : 0.65')
    expect(shader.fragmentShader).toContain('1.0 - strength * (1.0 - smoothstep(0.55, 1.55, radius))')
    expect(shader.uniforms.uContactCount.value).toBe(2)
    bed.setLayout(true)
    expect(shader.uniforms.uContactCount.value).toBe(1)
    // The macro luminance modulation survives mipmapping at overview distance (visual-check fix)
    expect(shader.fragmentShader).toContain('0.90 + 0.20 * sandMacroBlend')

    // Contact factor darkens tightly at rock footprints and stays 1.0 in open foreground sand
    expect(evaluateRockBaseContactFactor(0, 1.5, false)).toBe(1.0)
    const desktopFootprints = getRockFootprintsForViewport(false)
    const phoneFootprints = getRockFootprintsForViewport(true)
    expect(evaluateRockBaseContactFactor(desktopFootprints[0].x, desktopFootprints[0].z, false)).toBeCloseTo(0.32, 2)
    expect(evaluateRockBaseContactFactor(desktopFootprints[1].x, desktopFootprints[1].z, false)).toBeCloseTo(0.35, 2)
    expect(evaluateRockBaseContactFactor(phoneFootprints[0].x, phoneFootprints[0].z, true)).toBeCloseTo(0.32, 2)
    // The wider fade (0.55..1.55) extends the grounding ring beyond the rock edge: at r 1.45 the
    // factor is still darkened, where the old 1.30 fade had already returned to 1.0.
    const leftDesktop = desktopFootprints[0]
    expect(evaluateRockBaseContactFactor(leftDesktop.x + 1.45 * leftDesktop.radiusX * 0.92, leftDesktop.z, false)).toBeLessThan(1.0)

    bed.dispose()
  })

  it('carries no private caustic clock or ridge network: the shared cellular caustic chunk is the one caustic system (AQ-70.6 AC #1)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    const shader = compileSandShader(bed)
    expect(shader.uniforms.uSandTime).toBeUndefined()
    expect(shader.fragmentShader).not.toContain('uSandTime')
    expect(shader.fragmentShader).not.toContain('causticNet')
    expect(shader.fragmentShader).not.toContain('ridge1')
    // update() is a no-op for time now (the shared caustics chunk freezes
    // at t=0 on pause/reduced-motion); it must not throw or reintroduce a clock.
    expect(() => bed.update(12.5, false, false)).not.toThrow()
    expect(shader.uniforms.uSandTime).toBeUndefined()

    bed.dispose()
  })

  it('sculpts a back-rising aquascaping slope and rock talus mounding without encroaching on fish navigation bounds (AC #3)', () => {
    const frontOpen = evaluateAragoniteSandElevation(0, 2.5, false)
    const rearOpen = evaluateAragoniteSandElevation(0, -4.5, false)
    expect(rearOpen).toBeGreaterThan(frontOpen + 0.15)

    // Talus berm near left rock perimeter is higher than adjacent open sand at the same Z depth
    const [leftFootprint, rightFootprint] = getRockFootprintsForViewport(false)
    const atRockPerimeter = evaluateAragoniteSandElevation(leftFootprint.x + 0.75 * leftFootprint.radiusX, leftFootprint.z, false)
    const atCenterChannel = evaluateAragoniteSandElevation((leftFootprint.x + rightFootprint.x) / 2, -1.35, false)
    expect(atRockPerimeter).toBeGreaterThan(atCenterChannel)

    // Every vertex on the sand bed stays strictly below habitat.bounds.min.y = -2.25
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    const pos = bed.sandMesh.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const worldY = bed.sandMesh.position.y + pos.getZ(i)
      expect(worldY).toBeLessThan(-2.35)
    }
    bed.dispose()
  })

  it('scatters instanced rubble, shells, and coralline chips plus a front-glass sand edge with raycasting disabled (AC #3)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })

    expect(bed.rubbleInstances.count).toBe(96)
    expect(bed.shellInstances.count).toBe(64)
    expect(bed.corallineInstances.count).toBe(48)
    expect(bed.frontEdgeMesh.geometry.getAttribute('position').count).toBeGreaterThan(100)

    const instanceXScales = (mesh: THREE.InstancedMesh) => {
      const matrix = new THREE.Matrix4()
      const position = new THREE.Vector3()
      const rotation = new THREE.Quaternion()
      const scale = new THREE.Vector3()
      return Array.from({ length: mesh.count }, (_, index) => {
        mesh.getMatrixAt(index, matrix)
        matrix.decompose(position, rotation, scale)
        return scale.x
      })
    }
    for (const mesh of [bed.rubbleInstances, bed.shellInstances, bed.corallineInstances]) {
      const scales = instanceXScales(mesh)
      expect(scales.filter(scale => scale <= 0.003).length).toBeGreaterThan(scales.length * 0.8)
      expect(Math.max(...scales)).toBeLessThanOrEqual(0.01)
    }
    expect(instanceXScales(bed.rubbleInstances).some(scale => scale > 0.005)).toBe(true)

    // Raycast against the group only hits sandMesh if tested directly; scatter & front edge never intercept fish clicks
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(0, 0, 9),
      new THREE.Vector3(0, -0.3, -1).normalize(),
    )
    const scatterHits: THREE.Intersection[] = []
    bed.frontEdgeMesh.raycast(raycaster, scatterHits)
    bed.rubbleInstances.raycast(raycaster, scatterHits)
    bed.shellInstances.raycast(raycaster, scatterHits)
    bed.corallineInstances.raycast(raycaster, scatterHits)
    expect(scatterHits).toHaveLength(0)

    // Responsive layout switch updates footprint uniforms and geometry cleanly
    bed.setLayout(true)
    bed.update(12.5, false, false)
    bed.update(12.5, true, false)
    bed.dispose()
  })

  it('shares the deterministic pixel bytes across calls so scene rebuilds stay cheap (AQ-73)', () => {
    const first = createAragoniteSandPbrTextures(128)
    const second = createAragoniteSandPbrTextures(128)
    // Fresh wrappers per call, identical pixels: the ~180 ms 512²
    // generation runs once per size, not once per createAquarium call.
    expect(second.albedoTexture).not.toBe(first.albedoTexture)
    expect(second.normalTexture).not.toBe(first.normalTexture)
    expect(second.roughnessTexture).not.toBe(first.roughnessTexture)
    expect(second.albedoTexture.image.data).toBe(first.albedoTexture.image.data)
    expect(second.normalTexture.image.data).toBe(first.normalTexture.image.data)
    expect(second.roughnessTexture.image.data).toBe(first.roughnessTexture.image.data)
    // A different size still generates its own pixels.
    const other = createAragoniteSandPbrTextures(64)
    expect(other.albedoTexture.image.width).toBe(64)
    expect(other.albedoTexture.image.data).not.toBe(first.albedoTexture.image.data)
    first.albedoTexture.dispose()
    first.normalTexture.dispose()
    first.roughnessTexture.dispose()
    second.albedoTexture.dispose()
    second.normalTexture.dispose()
    second.roughnessTexture.dispose()
    other.albedoTexture.dispose()
    other.normalTexture.dispose()
    other.roughnessTexture.dispose()
  })

  it('bounds sand bed, front edge, and scatter instances to the glass enclosure in both layouts (AQ-102 AC #1)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64, narrow: false })
    const vertex = new THREE.Vector3()
    const matrix = new THREE.Matrix4()
    const instancePos = new THREE.Vector3()
    const instanceRot = new THREE.Quaternion()
    const instanceScale = new THREE.Vector3()

    const assertBounded = (narrow: boolean) => {
      const { halfWidth, backZ, frontZ } = glassEnclosureLayout(narrow, 2.6)
      bed.sandMesh.updateMatrixWorld(true)
      const sandPos = bed.sandMesh.geometry.getAttribute('position')
      for (let i = 0; i < sandPos.count; i++) {
        vertex.fromBufferAttribute(sandPos, i).applyMatrix4(bed.sandMesh.matrixWorld)
        expect(Math.abs(vertex.x)).toBeLessThanOrEqual(halfWidth + 1e-5)
        expect(vertex.z).toBeGreaterThanOrEqual(backZ - 1e-5)
        expect(vertex.z).toBeLessThanOrEqual(frontZ + 1e-5)
      }

      const edgePos = bed.frontEdgeMesh.geometry.getAttribute('position')
      for (let i = 0; i < edgePos.count; i++) {
        vertex.fromBufferAttribute(edgePos, i)
        expect(Math.abs(vertex.x)).toBeLessThanOrEqual(halfWidth + 1e-5)
        expect(vertex.z).toBeGreaterThanOrEqual(backZ - 1e-5)
        expect(vertex.z).toBeLessThanOrEqual(frontZ + 1e-5)
      }

      const instanceBounds = new THREE.Box3()
      for (const mesh of [bed.rubbleInstances, bed.shellInstances, bed.corallineInstances]) {
        mesh.geometry.computeBoundingBox()
        mesh.updateWorldMatrix(true, false)
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix)
          matrix.decompose(instancePos, instanceRot, instanceScale)
          instanceBounds.copy(mesh.geometry.boundingBox!).applyMatrix4(matrix).applyMatrix4(mesh.matrixWorld)
          expect(instanceBounds.max.y).toBeLessThan(-2.25)
          expect(Math.abs(instancePos.x)).toBeLessThanOrEqual(halfWidth)
          expect(instancePos.z).toBeGreaterThanOrEqual(backZ)
          expect(instancePos.z).toBeLessThanOrEqual(frontZ)
        }
      }
    }

    assertBounded(false)
    bed.setLayout(true)
    assertBounded(true)
    bed.setLayout(false)
    assertBounded(false)
    bed.dispose()
  })

  it('evaluates world-space sand floor height and bounded ripple slope tilt for substrate dwellers (AQ-109)', () => {
    for (const narrow of [false, true]) {
      const enclosure = glassEnclosureLayout(narrow, 2.6)
      for (const [x, z] of [
        [0, 0],
        [0.5, 0.4],
      ] as const) {
        expect(evaluateAragoniteSandWorldY(x, z, narrow)).toBeCloseTo(
          enclosure.bottomY + evaluateAragoniteSandElevation(x, z, narrow),
          6,
        )
      }

      const backClamped = evaluateAragoniteSandWorldY(0, -10, narrow)
      const frontClamped = evaluateAragoniteSandWorldY(0, 10, narrow)
      expect(Number.isFinite(backClamped)).toBe(true)
      expect(Number.isFinite(frontClamped)).toBe(true)
      expect(backClamped).toBe(evaluateAragoniteSandWorldY(0, -25, narrow))
      expect(frontClamped).toBe(evaluateAragoniteSandWorldY(0, 25, narrow))
      expect(backClamped).toBeGreaterThanOrEqual(enclosure.bottomY - 0.1)
      expect(frontClamped).toBeGreaterThanOrEqual(enclosure.bottomY - 0.1)
      expect(backClamped).toBeCloseTo(
        enclosure.bottomY + evaluateAragoniteSandElevation(0, enclosure.backZ, narrow),
        1,
      )
      expect(frontClamped).toBeCloseTo(
        enclosure.bottomY + evaluateAragoniteSandElevation(0, enclosure.frontZ, narrow),
        1,
      )
    }

    const yaw = 0.65
    const tilt = evaluateAragoniteSandTilt(0, 0, yaw, false)
    const reversedTilt = evaluateAragoniteSandTilt(0, 0, yaw + Math.PI, false)
    expect(Number.isFinite(tilt.pitch)).toBe(true)
    expect(Number.isFinite(tilt.roll)).toBe(true)
    expect(Math.abs(tilt.pitch)).toBeLessThanOrEqual(0.22)
    expect(Math.abs(tilt.roll)).toBeLessThanOrEqual(0.22)
    expect(reversedTilt.pitch).toBeCloseTo(-tilt.pitch, 6)
    expect(reversedTilt.roll).toBeCloseTo(-tilt.roll, 6)
  })

  it('expands the wide sand bed and front glass sand edge seamlessly for ultrawide mobile landscape viewports (AQ-159)', () => {
    const bed = createAragoniteSandBed({ textureSize: 64 })
    bed.setLayout(false, { halfWidth: 10.75 })
    const geom = bed.sandMesh.geometry as THREE.PlaneGeometry
    expect(geom.parameters.width).toBeCloseTo(21.5)
    const edgePos = bed.frontEdgeMesh.geometry.getAttribute('position')
    let minX = Infinity, maxX = -Infinity
    for (let i = 0; i < edgePos.count; i++) {
      const x = edgePos.getX(i)
      if (x < minX) minX = x
      if (x > maxX) maxX = x
    }
    expect(minX).toBeCloseTo(-10.75)
    expect(maxX).toBeCloseTo(10.75)
    bed.dispose()
  })
})
