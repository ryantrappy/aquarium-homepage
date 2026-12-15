import { expandZoanthids } from './zoanthids'
import { hammerMaterial, hammerTissue } from './hammer-coral'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { expect, it } from 'vitest'
import { createCaustics } from './caustics'
import { getSurfaceInputs } from './surface-inputs'
import { applyReefFreshCoralMotion, assembleReefFreshScene, REEF_FRESH_CORAL_ENTRIES } from './reef-fresh'
import { shapeBranchCrown, shapeTentacles } from './reef-growth'

it.each([true, false])('reshapes a planted strand and preserves phase and the supplied asset (torch %s)', torch => {
  const src = new THREE.PlaneGeometry(0.01, 0.2, 1, 3)
  const uv = src.getAttribute('uv').clone()
  const colors = new THREE.Float32BufferAttribute(new Float32Array(24).fill(0.2), 3)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, [0, 0.5, torch ? 0.92 : 0.94, 1][i >> 1], 0.21)
  src.setAttribute('uv1', uv)
  src.setAttribute('color', colors)
  // Opposite sides of each ring share their sweep. Isolate the change in radius.
  for (let i = 1; i < uv.count; i += 2) src.getAttribute('normal').setZ(i, -1)
  const shaped = shapeTentacles(src, torch)
  const p = shaped.getAttribute('position')
  const before = src.getAttribute('position')
  const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i)
  expect(vertex(0)).toEqual(new THREE.Vector3().fromBufferAttribute(before, 0))
  expect(p.getX(2)).not.toBe(before.getX(2))
  expect(p.getZ(2) - p.getZ(3)).toBeLessThan(-0.002)
  expect((p.getZ(6) - p.getZ(7)) * (torch ? 1 : -1)).toBeGreaterThan(0.001)
  expect(shaped.getAttribute('color').getY(6)).toBeGreaterThan(colors.getY(6))
  expect(shaped.getAttribute('uv1').getY(6)).toBe(uv.getY(6))
  expect(shaped.getAttribute('uv1').getX(4)).toBe(1)
  expect(uv.getX(4)).toBeLessThan(1)
  expect(shaped.boundingBox!.containsPoint(vertex(6))).toBe(true)
  const mat = new THREE.MeshStandardMaterial()
  const controller = applyReefFreshCoralMotion(new THREE.Mesh(shaped, mat), REEF_FRESH_CORAL_ENTRIES[torch ? 3 : 13].motion, torch)!
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof mat.onBeforeCompile>[0]
  mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
  expect(shader.uniforms.uReefFreshMode.value).toBe(torch ? -1 : 0)
  expect(shader.vertexShader).toContain('1.48 * rfWeight')
  controller.update(2, false, false)
  controller.update(3, true, false)
  expect(shader.uniforms.uReefFreshTime.value).toBe(2)
  controller.update(4, false, true)
  expect(shader.uniforms.uReefFreshTime.value).toBe(0)
})

function maxColony(id: number) {
  const bytes = readFileSync('public/reef-fresh-hq/' + REEF_FRESH_CORAL_ENTRIES[id].glb_path)
  const size = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + size))
  const prim = gltf.meshes[0].primitives[0]
  const source = new THREE.BufferGeometry()
  for (const [name, key, width] of [['position', 'POSITION', 3], ['normal', 'NORMAL', 3], ['uv1', 'TEXCOORD_1', 2], ['color', 'COLOR_0', 3], ['index', '', 1]] as const) {
    const a = gltf.accessors[key ? prim.attributes[key] : prim.indices]
    if (!a) continue
    const view = gltf.bufferViews[a.bufferView]
    const ArrayType = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array
    const data = new ArrayType(bytes.buffer, bytes.byteOffset + 28 + size + (view.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * width)
    if (key) source.setAttribute(name, new THREE.BufferAttribute(data, width))
    else source.setIndex(new THREE.BufferAttribute(data, 1))
  }
  return source
}

it.each([true, false])('reserves the actual hammer and torch travel and freezes their clocks together (WebGPU %s)', webgpu => {
  const caustics = createCaustics(32)
  const coralSources = new Map([3, 4].map(i => [
    REEF_FRESH_CORAL_ENTRIES[i].id, new THREE.Mesh(maxColony(i), new THREE.MeshStandardMaterial()),
  ]))
  const reef = assembleReefFreshScene({
    liverockSource: new THREE.Group(), coralSources, webgpu, caustics,
    narrow: false, paused: false, reducedMotion: false,
  })
  const clocks = reef.mountedCorals.map(({ root }) => {
    const mesh = root.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    const { hammer, sway } = getSurfaceInputs(mesh.material)!
    const amplitude = hammer ? (webgpu ? .010 : .006) : .032
    expect(sway!.uReefFreshAmp.value).toBe(amplitude)
    expect(sway!.uReefFreshMode.value).toBe(hammer ? 0 : -1)
    const { reefFreshSwayMarginM, reefFreshBaseSphereRadius } = mesh.geometry.userData
    expect(reefFreshSwayMarginM).toBeGreaterThan(1.31 * amplitude)
    expect(mesh.geometry.boundingSphere!.radius).toBeCloseTo(reefFreshBaseSphereRadius + reefFreshSwayMarginM)
    return sway!.uReefFreshTime
  })
  reef.update(2, false, false)
  reef.update(3, true, false)
  expect(clocks.map(c => c.value)).toEqual([2, 2])
  reef.update(5, false, false)
  expect(clocks.map(c => c.value)).toEqual([5, 5])
  reef.update(6, false, true)
  expect(clocks.map(c => c.value)).toEqual([0, 0])
  reef.dispose()
  caustics.dispose()
})

it('gives WebGPU hammer tips volume, distinct pigment and a thinner brown column at the same triangle count', () => {
  const source = maxColony(4)
  const fallback = hammerTissue(source)!
  const native = hammerTissue(source, true)!
  expect(native.index!.count).toBe(fallback.index!.count)
  expect(native.boundingSphere!.radius).toBeLessThan(.36)
  const mask = native.getAttribute('uv1')
  const color = native.getAttribute('color')
  const tips = new Set<number>()
  const columns = new Set<number>()
  const feet = [], shafts = [], crowns = [], green = [], brown = []
  const position = native.getAttribute('position')
  for (let i = 0; i < mask.count; i++) {
    const w = mask.getX(i)
    if (w === 0) {
      feet.push(color.getW(i))
      continue
    }
    if (w > .45 && w < .55) {
      shafts.push(color.getW(i))
      columns.add(mask.getY(i))
      brown.push(color.getX(i) - color.getY(i))
    }
    if (w === 1) {
      crowns.push(color.getW(i))
      tips.add(mask.getY(i))
      green.push(color.getY(i) - color.getX(i))
    }
  }
  expect(tips.size).toBeGreaterThan(220)
  expect(columns).toEqual(tips)
  expect(Math.min(...feet)).toBe(1)
  expect(Math.max(...shafts)).toBeLessThan(.45)
  expect(Math.min(...crowns)).toBeGreaterThan(.5)
  expect(Math.max(...crowns)).toBeLessThan(.7)
  expect(Math.min(...brown)).toBeGreaterThan(0)
  expect(Math.min(...green)).toBeGreaterThan(0)
  // Compare opposite flanks across the short axis near the widest ring.
  const section = (p: typeof position, i: number) => new THREE.Vector3().fromBufferAttribute(p, i + 4)
    .distanceTo(new THREE.Vector3().fromBufferAttribute(p, i + 14))
  const widths = []
  for (let i = 0; i < mask.count; i += 18) {
    if (Math.abs(mask.getX(i) - .90) < 1e-5) widths.push(section(position, i) / section(fallback.getAttribute('position'), i))
  }
  expect(widths.length).toBe(tips.size)
  expect(Math.min(...widths)).toBeGreaterThan(1.15)
})

it('keeps the hammer pedestal and grows distinct curved, capped tips from the moving heads', () => {
  const source = maxColony(4)
  const grown = hammerTissue(source)!
  source.computeBoundingBox()
  expect(grown.boundingBox!.min.y).toBeCloseTo(source.boundingBox!.min.y, 4)
  const uv = grown.getAttribute('uv1')
  const p = grown.getAttribute('position')
  const color = grown.getAttribute('color')
  expect(color.itemSize).toBe(4)
  expect(color.count).toBe(p.count)
  const tipAlpha = [], baseAlpha = [], tipHeight = []
  const tipSeeds = new Set<number>()
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) === 0) baseAlpha.push(color.getW(i))
    if (uv.getX(i) === 1) {
      tipSeeds.add(uv.getY(i))
      tipAlpha.push(color.getW(i))
      tipHeight.push(p.getY(i))
    }
  }
  expect(tipSeeds.size).toBeGreaterThan(220)
  expect(Math.min(...baseAlpha)).toBe(1)
  expect(Math.min(...tipAlpha)).toBeLessThan(.7)
  expect(Math.max(...tipAlpha)).toBeLessThan(.9)
  expect(Math.max(...tipHeight) - Math.min(...tipHeight)).toBeGreaterThan(.18)
  const tissue = hammerMaterial()
  expect(tissue.vertexColors && tissue.transparent && tissue.depthWrite).toBe(true)
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<typeof tissue.onBeforeCompile>[0]
  tissue.onBeforeCompile(shader, {} as THREE.WebGLRenderer)
  expect(shader.fragmentShader).toContain('1.0 - diffuseColor.a')
  tissue.dispose()
  expect(grown.index!.count).toBeLessThan(source.index!.count)
  expect(uv.count).toBe(p.count)
  expect(grown.boundingSphere!.radius).toBeLessThan(0.36)
  expect(hammerTissue(new THREE.BoxGeometry())).toBeUndefined()
})

it.each([3, 13])('expands the actual Max strand rings and orients them outward for colony index %i', id => {
  const source = maxColony(id)
  const grown = shapeTentacles(source, id === 3)
  const uv = source.getAttribute('uv1')
  const ring: number[] = []
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) < 0.45 || uv.getX(i) > 0.48) continue
    if (!ring.length || uv.getY(i) === uv.getY(ring[0])) ring.push(i)
  }
  expect(ring.length).toBeGreaterThanOrEqual(8)
  function signedRadius(mesh: THREE.BufferGeometry) {
    const points = ring.map(i => new THREE.Vector3().fromBufferAttribute(mesh.getAttribute('position'), i))
    const center = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length)
    return points.reduce((sum, p, k) => sum + p.sub(center).dot(
      new THREE.Vector3().fromBufferAttribute(mesh.getAttribute('normal'), ring[k])), 0) / points.length
  }
  expect(signedRadius(source)).toBeLessThan(0)
  expect(signedRadius(grown)).toBeGreaterThan(Math.abs(signedRadius(source)))
})

it('extends each upper crown outward without relocating the basal attachment', () => {
  const source = new THREE.BoxGeometry(0.6, 1, 0.3).translate(0, 0.5, 0)
  const left = shapeBranchCrown(source, -1, 1)
  const right = shapeBranchCrown(source, 1, 1)
  const p = source.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const a = left.getAttribute('position')
    const b = right.getAttribute('position')
    if (p.getY(i) === 0) {
      expect(a.getY(i)).toBe(0)
      expect(b.getX(i)).toBe(p.getX(i))
    } else {
      expect(a.getX(i)).toBeLessThan(p.getX(i))
      expect(b.getX(i)).toBeGreaterThan(p.getX(i))
    }
  }
})

it('tapers a branch progressively without splitting its duplicated seam or moving its foot', () => {
  const stem = new THREE.CylinderGeometry(0.016, 0.016, 0.55, 16, 10, true).translate(0, 0.275, 0)
  const shaped = shapeBranchCrown(stem, 1, 0.55)
  const p = shaped.getAttribute('position')
  const vertex = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i)
  const width = (ring: number) => vertex(17 * ring).distanceTo(vertex(17 * ring + 8))
  expect(width(0)).toBeLessThan(width(5))
  expect(width(5)).toBeLessThan(width(10))
  expect(width(10)).toBeCloseTo(0.032, 6)
  for (let i = 0; i < p.count; i += 17) expect(vertex(i).distanceTo(vertex(i + 16))).toBeLessThan(1e-6)
})

it.each([7, 8, 10, 15, 18])('retains each zoanthid foot and adds smaller polyps at colony index %i', id => {
  const source = maxColony(id)
  const before = source.getAttribute('position')
  const uv = source.getAttribute('uv1')
  const grown = expandZoanthids(source)!
  const p = grown.getAttribute('position')
  const motion = grown.getAttribute('uv1')
  const roots = new Set<number>()
  const original = new THREE.Vector3(), output = new THREE.Vector3()
  let shift = 0, opening = 0
  for (let i = 0; i < before.count; i++) {
    const delta = original.fromBufferAttribute(before, i).distanceTo(output.fromBufferAttribute(p, i))
    if (uv.getX(i) === 0) {
      roots.add(uv.getY(i))
      shift = Math.max(shift, delta)
    } else if (uv.getX(i) === 1) opening = Math.max(opening, delta)
  }
  expect(shift).toBe(0)
  expect(opening).toBeGreaterThan(0.01)
  expect(opening).toBeLessThan(0.065)
  expect(grown.index!.count).toBeGreaterThan(source.index!.count)
  expect(grown.index!.count).toBeLessThan(source.index!.count * 1.45)
  expect(motion.count).toBe(p.count)
  expect(roots.size).toBeGreaterThan(25)
  expect(grown.boundingSphere!.radius).toBeLessThan(0.36)
})
