import { expandZoanthids } from './zoanthids'
import { hammerMaterial, hammerTissue } from './hammer-coral'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { createCaustics } from './caustics'
import { getSurfaceInputs } from './surface-inputs'
import { applyReefFreshCoralMotion, assembleReefFreshScene, REEF_FRESH_CORAL_ENTRIES } from './reef-fresh'
import { layerMontipora, seatChaliceSupports, shapeBranchCrown, shapeTentacles } from './reef-growth'
import { BRANCH_POLYP_REACH, extendCitrine, installBranchShadowRange, joinBranchSeams, shapeRadialCups } from './branch-tissue'
import { finishMontipora } from './montipora-polyps'
import { extendCushionTips } from './cushion-polyps'
import { growChalice } from './chalice-growth'
import { openCandyCanes } from './candy-cane'
import { growTentacles } from './reef-tentacles'
import { ACAN_REACH, inflateAcan } from './acan-tissue'
import { extendScrollPolyps } from './scroll-polyps'
import { mountedAnemoneHosts } from './anemone-host'
import { prepareWebGPUAnemone } from './webgpu-anemone'
import { coralMotion, createWebGPUCoralPolypUniforms } from './webgpu-motion'
import { createFeatherDusterColonyController, splitFeatherCrownsBySlot } from './feather-duster-colony'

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
  return readGeometry('public/reef-fresh-hq/' + REEF_FRESH_CORAL_ENTRIES[id].glb_path)
}

function readGeometry(file: string, primitive = 0) {
  const bytes = readFileSync(file)
  const size = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + size))
  const prim = gltf.meshes[0].primitives[primitive]
  const source = new THREE.BufferGeometry()
  for (const [name, key] of [
    ['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD_0'],
    ['uv1', 'TEXCOORD_1'], ['color', 'COLOR_0'], ['index', ''],
  ]) {
    const a = gltf.accessors[key ? prim.attributes[key] : prim.indices]
    if (!a) continue
    const width = a.type === 'SCALAR' ? 1 : Number(a.type.slice(-1))
    const view = gltf.bufferViews[a.bufferView]
    const ArrayType = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array
    const data = new ArrayType(bytes.buffer, bytes.byteOffset + 28 + size + (view.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * width)
    if (key) source.setAttribute(name, new THREE.BufferAttribute(data, width, a.normalized))
    else source.setIndex(new THREE.BufferAttribute(data, 1))
  }
  return source
}

const duster = 'src/rendering/assets/corals/custom-colonies/reef-feather-duster-colony.glb'

it('folds the actual feather crowns inside the narrowest tube while the current leaves their roots pinned', () => {
  const source = readGeometry(duster)
  const material = new THREE.MeshStandardMaterial()
  const fans = splitFeatherCrownsBySlot(source, material)
  expect(fans).toHaveLength(3)
  expect(fans.reduce((n, fan) => n + fan.mesh.geometry.attributes.position.count, 0)).toBe(source.attributes.position.count)
  for (const { mesh, localAxis } of fans) {
    const [bundle, surge, cross] = mesh.geometry.morphAttributes.position!
    const position = mesh.geometry.attributes.position
    const p = new THREE.Vector3(), delta = new THREE.Vector3()
    let width = 0, reach = 0, pinned = 0
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).add(delta.fromBufferAttribute(bundle, i))
      const rise = p.dot(localAxis)
      reach = Math.max(reach, rise)
      width = Math.max(width, p.addScaledVector(localAxis, -rise).length())
      if (delta.lengthSq() === 0) {
        pinned++
        if (delta.fromBufferAttribute(surge, i).lengthSq() || delta.fromBufferAttribute(cross, i).lengthSq()) {
          throw new Error('Feather base separated from its rim')
        }
      }
    }
    expect(pinned).toBeGreaterThan(0)
    expect(width).toBeLessThan(.0088 * .74)
    expect(reach).toBeLessThan(.021)
    mesh.geometry.dispose()
  }
  source.dispose()
  material.dispose()
})

it.each([
  'public/reef-fresh-hq/reef-fresh-liverock-hq.glb',
  'public/reef-fresh-medium/reef-fresh-liverock-medium.glb',
  'src/rendering/assets/reef-fresh/reef-fresh-liverock.glb',
])('embeds both feather duster feet and leaves tube mouths outside the mounted rock in %s', file => {
  const rock = new THREE.Mesh(readGeometry(file), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))
  const light = createCaustics(8)
  const reef = assembleReefFreshScene({
    liverockSource: rock, webgpu: true, caustics: light, narrow: false, paused: false, reducedMotion: false,
    coralSources: new Map(),
  })
  reef.reefGroup.updateMatrixWorld(true)
  const surface = reef.reefGroup.getObjectByName('reef_fresh_live_rock')!
  const template = new THREE.Mesh(readGeometry(duster), new THREE.MeshStandardMaterial({ name: 'FeatherDuster_Crown' }))
  const colony = createFeatherDusterColonyController()
  colony.mountTemplate(template, false)
  const ray = new THREE.Raycaster()
  const point = new THREE.Vector3()
  expect(colony.group.children).toHaveLength(2)
  for (const cluster of colony.group.children) {
    expect(cluster.children).toHaveLength(3)
    for (const object of [cluster, ...cluster.children]) {
      object.getWorldPosition(point)
      ray.set(new THREE.Vector3(point.x, point.y, 2), new THREE.Vector3(0, 0, -1))
      const ahead = ray.intersectObject(surface, false).filter(hit => hit.point.z > point.z)
      if (object === cluster) {
        expect(ahead.length % 2).toBe(1)
        expect(ahead[0].point.z - point.z).toBeGreaterThan(.025)
      } else expect(ahead).toHaveLength(0)
    }
  }
  colony.dispose()
  template.geometry.dispose()
  template.material.dispose()
  reef.dispose()
  rock.geometry.dispose()
  rock.material.dispose()
  light.dispose()
})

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
    expect(reefFreshSwayMarginM).toBeGreaterThan(1.6 * amplitude)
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

it('varies real mint cup heights while leaving every supporting branch fixed', () => {
  const source = readGeometry('src/rendering/assets/corals/custom-colonies/reef-caulastraea-mint.glb')
  const { position, color } = source.attributes
  const before = position.array.slice()
  const grown = openCandyCanes(source)!
  verifySkin(grown)
  const out = grown.getAttribute('position')
  const heights: number[] = []
  let stationary = 0
  for (let i = 0; i < out.count; i++) {
    if (color.getY(i) < .05) {
      if (out.getX(i) !== position.getX(i) || out.getY(i) !== position.getY(i)
          || out.getZ(i) !== position.getZ(i)) throw new Error('Moved a supporting branch')
      stationary++
    }
    if (color.getY(i) > .97) heights.push(out.getY(i) - position.getY(i))
  }
  expect(stationary).toBeGreaterThan(2000)
  expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(.014)
  expect(position.array.every((x, i) => x === before[i])).toBe(true)
})

it('gives WebGPU hammer tips volume, distinct pigment and a thinner brown column at the same triangle count', () => {
  const source = maxColony(4)
  const fallback = hammerTissue(source)!
  const native = hammerTissue(source, true)!
  expect(fallback.hasAttribute('strandFlow')).toBe(false)
  expect(fallback.hasAttribute('exposure')).toBe(false)
  expect(native.index!.count).toBe(fallback.index!.count)
  expect(native.boundingSphere!.radius).toBeLessThan(.36)
  const mask = native.getAttribute('uv1')
  const color = native.getAttribute('color')
  const tips = new Set<number>()
  const columns = new Set<number>()
  const feet = [], shafts = [], crowns = [], green = [], brown = [], light = []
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
      light.push(native.getAttribute('exposure').getX(i))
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
  expect(Math.min(...light)).toBeGreaterThan(0)
  expect(Math.max(...light) - Math.min(...light)).toBeGreaterThan(.3)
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

it('joins identical branch corners, preserving close neighbours and the supplied colours', () => {
  const source = new THREE.BufferGeometry()
  source.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1e-7], 3))
  source.setAttribute('color', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1], 3))
  source.setIndex([0, 1, 2, 3, 2, 4, 0, 3, 4])
  source.computeVertexNormals()
  const joined = joinBranchSeams(source)!
  expect(Array.from(joined.index!.array)).toEqual([0, 1, 2, 0, 2, 3])
  expect(joined.attributes.position.count).toBe(4)
  expect(joined.attributes.color.getX(0)).toBe(.5)
  expect(joined.attributes.color.getY(0)).toBe(.5)
  expect(source.attributes.color.getX(0)).toBe(1)
  expect(source.index!.count).toBe(9)
  source.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(10), 2))
  expect(joinBranchSeams(source)).toBeUndefined()
})

it('rolls the lips on real staghorn cups, preserving the six basal corners and face orientation', () => {
  const source = maxColony(0)
  const joined = joinBranchSeams(source)!
  const before = joined.attributes.position.clone()
  const lips = shapeRadialCups(joined)
  const p = lips.attributes.position
  const degree = new Uint16Array(before.count)
  for (const i of joined.index!.array) degree[i]++
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  let changed = 0, movedRoots = 0
  for (let i = 0; i < before.count; i++) {
    if (a.fromBufferAttribute(p, i).equals(b.fromBufferAttribute(before, i))) continue
    changed++
    if (degree[i] === 3) movedRoots++
  }
  expect(movedRoots).toBe(0)
  expect(changed).toBe(2100 * 12)
  expect(p.count).toBeLessThan(source.attributes.position.count / 2)
  expect(lips.index!.count).toBeGreaterThan(joined.index!.count)
  const bent = shapeBranchCrown(source, -1, REEF_FRESH_CORAL_ENTRIES[0].dimensions_three[1], true)
  const tissue = bent.getAttribute('branchTissue')
  const branch = bent.getAttribute('position')
  expect(source.hasAttribute('branchTissue')).toBe(false)
  expect(tissue.count).toBe(branch.count)
  expect(tissue.normalized).toBe(true)
  let rims = 0, recesses = 0, tips = 0, lowerTips = 0, basalGrowth = 0
  for (let i = 0; i < tissue.count; i++) {
    rims += tissue.getY(i)
    recesses += tissue.getZ(i)
    if (tissue.getX(i) > .60) {
      tips++
      if (branch.getY(i) < .4 && Math.abs(branch.getX(i)) > .31) lowerTips++
    }
    if (branch.getY(i) < .035) basalGrowth += tissue.getX(i)
  }
  expect(rims).toBe(2100 * 6)
  expect(recesses).toBe(2100 * 6)
  expect(tips).toBeLessThan(tissue.count * .18)
  expect(lowerTips).toBeGreaterThan(0)
  expect(basalGrowth).toBe(0)
  const index = bent.index!.array
  const cross = (points: typeof p, i: number, out: THREE.Vector3) => {
    a.fromBufferAttribute(points, index[i])
    b.fromBufferAttribute(points, index[i + 1])
    c.fromBufferAttribute(points, index[i + 2])
    return out.crossVectors(a.sub(c), b.sub(c))
  }
  const previous = new THREE.Vector3(), current = new THREE.Vector3()
  let invalid = 0
  for (let i = 0; i < bent.index!.count; i += 3) {
    cross(bent.attributes.position, i, current)
    if (!(current.lengthSq() > 1e-24)) invalid++
    if (i < joined.index!.count && cross(before, i, previous).dot(current) <= 0) invalid++
  }
  expect(invalid).toBe(0)
})

it('extends the citrine brush from its own terminal rings without moving the supplied stems', () => {
  const source = readGeometry('src/rendering/assets/corals/custom-colonies/reef-acropora-citrine.glb')
  const original = source.getAttribute('position').array.slice()
  const grown = extendCitrine(source)!
  verifySkin(grown)
  const { position, color, branchPolyp } = grown.attributes
  const rigid = source.getAttribute('position').count
  expect(source.hasAttribute('branchPolyp')).toBe(false)
  expect(branchPolyp.array.subarray(0, 4 * rigid).every(x => x === 0)).toBe(true)
  expect(position.array.slice(0, 3 * rigid).every((x, i) => x === original[i])).toBe(true)
  expect(color.normalized).toBe(true)
  const count = (position.count - rigid) / 60
  expect(count).toBeGreaterThan(100)
  expect(count).toBeLessThan(369)
  expect(Number.isInteger(count)).toBe(true)
  for (let i = rigid; i < position.count; i += 60) {
    expect(branchPolyp.getW(i)).toBe(0)
    expect(branchPolyp.getW(i + 9)).toBeGreaterThan(0)
    expect(color.getX(i + 9)).toBeGreaterThan(.70)
  }
  const damaged = source.clone()
  damaged.deleteAttribute('uv')
  expect(extendCitrine(damaged)).toBeUndefined()
})

it('holds real staghorn cups and arm roots still as the tips retract toward their collars', () => {
  const source = maxColony(0)
  const skeleton = joinBranchSeams(source)!
  const rigid = skeleton.attributes.position.count
  const bent = shapeBranchCrown(source, -1, REEF_FRESH_CORAL_ENTRIES[0].dimensions_three[1], true)
  const arm = bent.getAttribute('branchPolyp')
  expect(source.hasAttribute('branchPolyp')).toBe(false)
  expect(arm.normalized).toBe(true)
  expect(arm.array).toBeInstanceOf(Int8Array)
  expect(arm.array.subarray(0, 4 * rigid).every(v => v === 0)).toBe(true)
  // Each open whorl has six arms. The longest extensions carry a
  // second whorl. Preserve the former total of 388 whorls or more.
  const whorls = (arm.count - rigid) / (6 * 10)
  expect(Number.isInteger(whorls)).toBe(true)
  expect(whorls).toBeGreaterThan(388)
  const p = bent.getAttribute('position')
  const a = new THREE.Vector3(), b = new THREE.Vector3(), travel = new THREE.Vector3()
  const phases = new Set<number>()
  let invalid = 0, saturated = 0
  for (let i = rigid; i < arm.count; i += 10) {
    const timing = arm.getW(i + 9)
    phases.add(timing)
    travel.fromBufferAttribute(arm, i + 9)
    if (Math.max(Math.abs(travel.x), Math.abs(travel.y), Math.abs(travel.z)) === 1) saturated++
    for (let j = 0; j < 10; j++) {
      a.fromBufferAttribute(arm, i + j)
      if (j < 3) {
        if (a.lengthSq() || arm.getW(i + j)) invalid++
      } else if (!a.equals(travel) || arm.getW(i + j) !== (j < 6 ? -timing : timing)) invalid++
    }
    // Even at the shortest daylight extension, the end ring stays
    // beyond the middle and the cap remains on the outward side.
    travel.multiplyScalar(BRANCH_POLYP_REACH)
    for (let k = 0; k < 3; k++) {
      a.fromBufferAttribute(p, i + 6 + k).addScaledVector(travel, -.62)
      b.fromBufferAttribute(p, i + 3 + k).addScaledVector(travel, -.62 * .18)
      if (a.sub(b).dot(travel) <= 0) invalid++
      a.fromBufferAttribute(p, i + 9)
      b.fromBufferAttribute(p, i + 6 + k)
      if (a.sub(b).dot(travel) <= 0) invalid++
    }
  }
  expect(saturated).toBe(0)
  expect(phases.size).toBeGreaterThan(100)
  expect(invalid).toBe(0)
  const mesh = new THREE.Mesh(bent)
  const restore = installBranchShadowRange(mesh)!
  const shadow = mesh.onBeforeShadow as () => void
  shadow()
  expect(bent.drawRange.count).toBe(skeleton.index!.count)
  restore()
  expect(bent.drawRange.count).toBe(Infinity)
  shadow()
  ;(mesh.onAfterShadow as () => void)()
  expect(bent.drawRange.count).toBe(Infinity)
  bent.setDrawRange(0, 60)
  shadow()
  restore()
  expect(bent.drawRange.count).toBe(60)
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

function verifySkin(surface: THREE.BufferGeometry) {
  const count = surface.getAttribute('position').count
  for (const attribute of Object.values(surface.attributes)) {
    expect(attribute.count).toBe(count)
    expect(attribute.array.every(Number.isFinite)).toBe(true)
  }
  expect(surface.index!.array.every(index => index < count)).toBe(true)
  expect(surface.index!.count % 3).toBe(0)
}

it.each([3, 4, 13])('gives each strand a single root-to-tip current profile at colony index %i', id => {
  const source = maxColony(id)
  const surface = id === 4 ? hammerTissue(source, true)! : growTentacles(source, id === 3)!
  const { uv1, strandFlow } = surface.attributes
  expect(source.hasAttribute('strandFlow')).toBe(false)
  expect(strandFlow.itemSize).toBe(4)
  expect(strandFlow.count).toBe(uv1.count)
  const profiles = new Map<number, THREE.Vector4>()
  const sample = new THREE.Vector4()
  const roots = new Set<number>(), tips = new Set<number>()
  for (let i = 0; i < uv1.count; i++) {
    const w = uv1.getX(i), phase = uv1.getY(i)
    sample.fromArray(strandFlow.array, 4 * i)
    // The hammer's immobile pedestal reuses the polyp phases. The
    // anemone's folded disc moves as one surface under its tentacles.
    if (sample.lengthSq() === 0) {
      if ((id === 4 && w === 0) || (id === 13 && phase === .5 && w < .58)) continue
      throw new Error('Missing strand profile')
    }
    if (w === 0) roots.add(phase)
    if (w === 1) tips.add(phase)
    if (!profiles.has(phase)) profiles.set(phase, sample.clone())
    if (!profiles.get(phase)!.equals(sample)) throw new Error('A ring or tip can shear away from its stalk')
  }
  expect(roots).toEqual(tips)
  expect(roots.size).toBe(profiles.size)
  expect(roots.size).toBeGreaterThan(200)
  const delays = [...profiles.values()].map(v => v.x)
  const lengths = [...profiles.values()].map(v => Math.hypot(v.y, v.z, v.w))
  expect(Math.max(...delays) - Math.min(...delays)).toBeGreaterThan(1)
  expect(Math.min(...lengths)).toBeGreaterThan(0)
  expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(.3)
  expect(lengths.reduce((sum, n) => sum + n, 0) / lengths.length).toBeCloseTo(1)
})

it.each([3, 13])('keeps the original pinned strand phases and caps every new tip at colony index %i', id => {
  const torch = id === 3
  const source = maxColony(id)
  const motion = source.getAttribute('uv1')
  const original = source.getAttribute('position').array.slice()
  const phases = new Set<number>()
  for (let i = 0; i < motion.count; i++) if (motion.getX(i) === 0) phases.add(motion.getY(i))
  const surface = growTentacles(source, torch)!
  verifySkin(surface)
  const { position, normal, uv1, exposure } = surface.attributes
  const roots = new Set<number>(), tips = new Set<number>()
  const light: number[] = []
  let lowest = Infinity, tilt = Infinity
  for (let i = 0; i < position.count; i++) {
    if (uv1.getX(i) === 0) {
      roots.add(uv1.getY(i))
      if (exposure.getX(i) !== 1) throw new Error('Tip occlusion reached the attachment')
    }
    if (uv1.getX(i) !== 1) continue
    tips.add(uv1.getY(i))
    light.push(exposure.getX(i))
    lowest = Math.min(lowest, position.getY(i))
    tilt = Math.min(tilt, normal.getY(i))
  }
  expect(tips.size).toBeGreaterThan(400)
  expect(light.every(n => n > 0 && n <= 1)).toBe(true)
  expect(Math.max(...light) - Math.min(...light)).toBeGreaterThan(.2)
  expect([...tips].every(seed => phases.has(seed) && roots.has(seed))).toBe(true)
  expect(surface.boundingBox!.min.y).toBeCloseTo(0)
  expect(surface.index!.count).toBeLessThan(source.index!.count)
  if (!torch) {
    // Keep the rose anemone in a domed cluster without hanging or inverted bulbs.
    expect(tilt).toBeGreaterThan(0)
    expect(lowest).toBeGreaterThan(.08)
    expect(surface.boundingBox!.getSize(new THREE.Vector3()).x).toBeLessThan(.59)
  }
  expect(source.getAttribute('position').array.every((value, i) => value === original[i])).toBe(true)
})

it('keeps separate, variably inflated rose tips in the same place on both detail levels', () => {
  const source = maxColony(13)
  function crowns(compact: boolean) {
    const skin = growTentacles(source, false, compact)!
    const { position, uv1, strandCenter } = skin.attributes
    const centers = new Map<number, THREE.Vector3>()
    const lengths: number[] = [], widths: number[] = []
    const p = new THREE.Vector3(), c = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) {
      const w = uv1.getX(i)
      if (w < .90) continue
      c.fromBufferAttribute(strandCenter, i)
      p.fromBufferAttribute(position, i)
      // The equator sits just above the bulb center. The single cap
      // vertex measures the reach along the final bent tangent.
      if (w < .93) widths.push(p.distanceTo(c))
      if (w !== 1) continue
      lengths.push(p.distanceTo(c))
      centers.set(uv1.getY(i), c.clone())
    }
    expect(centers.size).toBeGreaterThan(400)
    expect(Math.max(...lengths) - Math.min(...lengths)).toBeGreaterThan(.008)
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(.003)
    skin.dispose()
    return centers
  }
  const full = crowns(false)
  expect(crowns(true)).toEqual(full)
  const tips = [...full.values()]
  let gap = Infinity
  for (let i = 1; i < tips.length; i++) {
    for (let j = 0; j < i; j++) gap = Math.min(gap, tips[i].distanceTo(tips[j]))
  }
  expect(gap).toBeGreaterThan(.02149)
  source.dispose()
})

it.each([false, true])('lofts six Acan mouths over the supplied stationary skeleton with separate feeding tips (compact %s)', compact => {
  const source = maxColony(5)
  const original = source.getAttribute('color').array.slice()
  const surface = inflateAcan(source, compact)!
  verifySkin(surface)
  const { uv, uv1, color } = surface.attributes
  const mouths = new Set<number>(), tips = new Map<number, number>()
  const foldCounts = new Set<number>()
  let fixed = 0, samples = 0, maxError = 0
  for (let i = 0; i < uv.count; i++) {
    const phase = uv1.getY(i)
    if (uv1.getX(i) === 0) fixed++
    else if (uv.getX(i) === .5 && uv.getY(i) === .5) mouths.add(phase)
    if (color.getW(i) === 0) tips.set(phase, (tips.get(phase) ?? 0) + 1)
    // Sample a complete inflated ring on every head. V increases down
    // the texture, and reversing that angle reverses the smaller beads.
    const x = uv.getX(i) - .5, y = .5 - uv.getY(i)
    const r = Math.hypot(x, y)
    if (Math.abs(r - .33) > 1e-5 || uv1.getX(i) === 0) continue
    const a = Math.atan2(y, x), p = phase * 23
    const wave = Math.sin(4 * a - p - 6 * r) - .43 * Math.cos(7 * a + p - 10 * r)
    const septa = 14 + 2 * Math.round(2 + 2 * Math.sin(phase * 53))
    foldCounts.add(septa)
    const ridge = septa * a - p + 1.11 * wave
    const bead = Math.sin(137 * r + Math.sin(ridge * .5) + p)
    maxError = Math.max(maxError, Math.abs(2 * color.getY(i) - 1 - Math.cos(ridge)),
      Math.abs(2 * color.getZ(i) - 1 - bead))
    samples++
  }
  expect(foldCounts.size).toBeGreaterThanOrEqual(3)
  expect(fixed).toBeGreaterThan(1000)
  expect(mouths.size).toBe(6)
  expect(samples).toBe(6 * (compact ? 72 : 144))
  expect(maxError).toBeLessThan(.00002)
  expect(source.getAttribute('color').array.every((v, i) => v === original[i])).toBe(true)
  expect([...mouths].every(seed => tips.get(seed) === 18)).toBe(true)
  expect(surface.index!.count).toBeLessThan(source.index!.count)
})

it.each([false, true])('keeps the whole Acan feeding stroke within bounds and rooted on six axes (compact %s)', compact => {
  const source = maxColony(5)
  const surface = inflateAcan(source, compact)!
  const { position, uv1, acanGrowth, color } = surface.attributes
  expect(source.hasAttribute('acanGrowth')).toBe(false)
  expect(acanGrowth.normalized).toBe(true)
  const heads = new Map<number, THREE.Vector3>()
  const tips = new Map<number, number[]>()
  const axis = new THREE.Vector3(), point = new THREE.Vector3()
  let leaks = 0, looseRoots = 0, maxSpread = 0
  for (let i = 0; i < position.count; i++) {
    const phase = uv1.getY(i)
    const lift = acanGrowth.getW(i)
    if (!uv1.getX(i)) {
      if (lift) looseRoots++
      continue
    }
    axis.fromBufferAttribute(acanGrowth, i)
    if (!heads.has(phase)) heads.set(phase, axis.clone())
    maxSpread = Math.max(maxSpread, axis.distanceTo(heads.get(phase)!))
    point.fromBufferAttribute(position, i).addScaledVector(axis, ACAN_REACH * lift)
    if (!surface.boundingBox!.containsPoint(point)
      || point.distanceTo(surface.boundingSphere!.center) > surface.boundingSphere!.radius + 1e-6) leaks++
    if (color.getW(i) === 0) {
      if (!tips.has(phase)) tips.set(phase, [])
      tips.get(phase)!.push(lift)
    }
  }
  expect(looseRoots).toBe(0)
  expect(leaks).toBe(0)
  expect(maxSpread).toBe(0)
  expect(heads.size).toBe(6)
  expect(new Set([...heads.values()].map(v => v.x))).toHaveLength(6)
  for (const [phase, direction] of heads) {
    expect(direction.length()).toBeCloseTo(1, 2)
    const travel = tips.get(phase)!
    expect(travel).toHaveLength(18)
    expect(Math.min(...travel)).toBeGreaterThan(.5)
    expect(Math.max(...travel) - Math.min(...travel)).toBeGreaterThan(.35)
  }
})

it.each([
  'public/reef-fresh-hq/reef-fresh-liverock-hq.glb',
  'public/reef-fresh-medium/reef-fresh-liverock-medium.glb',
  'src/rendering/assets/reef-fresh/reef-fresh-liverock.glb',
])('seats the rose host in stone and keeps the shaded arch free of zoanthids on WebGPU in %s', file => {
  const rock = new THREE.Mesh(readGeometry(file), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))
  const caustics = createCaustics(8)
  const coralSources = new Map([8, 13, 18].map(i => [
    REEF_FRESH_CORAL_ENTRIES[i].id, new THREE.Mesh(maxColony(i), new THREE.MeshStandardMaterial()),
  ]))
  for (const webgpu of [true, false]) {
    const reef = assembleReefFreshScene({
      liverockSource: rock, coralSources, caustics, webgpu, narrow: false, paused: true, reducedMotion: false,
    })
    const mounts = reef.mountedCorals
    const patch = 'reef_fresh_polyp_patch_3'
    expect(mounts.some(m => m.socketName === patch)).toBe(!webgpu)
    expect(reef.reefGroup.getObjectByName(patch) !== undefined).toBe(!webgpu)
    expect(mounts.filter(m => m.socketName.startsWith('reef_fresh_polyp_patch_'))).toHaveLength(webgpu ? 5 : 6)
    const host = mounts.find(m => m.coralAssetId === REEF_FRESH_CORAL_ENTRIES[13].id)!
    expect(mountedAnemoneHosts(mounts, 'reef')).toHaveLength(1)
    if (webgpu) {
      const stone = reef.reefGroup.getObjectByName('reef_fresh_live_rock')!
      const foot = host.root.getWorldPosition(new THREE.Vector3())
      const hits = new THREE.Raycaster(foot, new THREE.Vector3(0, 1, 0)).intersectObject(stone)
      expect(hits.length % 2).toBe(1)
      const height = hits[0].distance / reef.reefGroup.scale.y
      expect(height).toBeGreaterThan(.018)
      expect(height).toBeLessThan(.095)
    } else {
      const [x, , z] = REEF_FRESH_CORAL_ENTRIES[13].reef_local_pivot_three
      expect(host.root.position.x).toBe(x)
      expect(host.root.position.z).toBe(z)
    }
    reef.dispose()
  }
  rock.geometry.dispose()
  rock.material.dispose()
  for (const mesh of coralSources.values()) {
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
  caustics.dispose()
})

it('seats every Acan support in the actual terrace without moving the source or compatibility mount', () => {
  const caustics = createCaustics(32)
  const source = new THREE.Mesh(maxColony(5), new THREE.MeshStandardMaterial())
  const rock = new THREE.Mesh(readGeometry('public/reef-fresh-hq/reef-fresh-liverock-hq.glb'),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }))
  const entry = REEF_FRESH_CORAL_ENTRIES[5]
  const mount = (webgpu: boolean) => assembleReefFreshScene({
    liverockSource: rock, coralSources: new Map([[entry.id, source]]), webgpu, caustics,
    narrow: false, paused: false, reducedMotion: false,
  })
  const reef = mount(true), gl = mount(false)
  const mounted = reef.mountedCorals[0].root.children[0] as THREE.Mesh<THREE.BufferGeometry>
  const compatibility = gl.mountedCorals[0].root.children[0] as THREE.Mesh
  expect(compatibility.geometry).toBe(source.geometry)
  expect(compatibility.position.toArray()).toEqual([0, 0, 0])
  expect(source.position.toArray()).toEqual([0, 0, 0])
  const stone = reef.reefGroup.getObjectByName('reef_fresh_live_rock')!
  const { position, uv1 } = mounted.geometry.attributes
  const embedded = new Set<number>()
  const ray = new THREE.Raycaster()
  ray.ray.direction.set(0, 0, 1)
  // Odd crossing count from the point to the front glass = inside this
  // closed rock. Six individual corallites share one additional foot.
  for (let i = 0; i < position.count && embedded.size < 7; i += 11) {
    const seed = uv1.getY(i)
    if (uv1.getX(i) || embedded.has(seed)) continue
    ray.ray.origin.fromBufferAttribute(position, i).applyMatrix4(mounted.matrixWorld)
    if (ray.intersectObject(stone, false).length % 2) embedded.add(seed)
  }
  expect(embedded.size).toBe(7)
  reef.dispose()
  gl.dispose()
  caustics.dispose()
})

it('draws out the 6,200 mound tips without opening their seams or moving the mat', () => {
  const source = maxColony(12)
  const { position, uv1 } = source.attributes
  const grown = extendCushionTips(source)!
  verifySkin(grown)
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  const tips = new Map<string, THREE.Vector3>()
  let min = Infinity, max = 0, errors = 0
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    q.fromBufferAttribute(grown.attributes.position, i)
    if (uv1.getX(i) < .98) {
      if (!p.equals(q)) errors++
      continue
    }
    const key = p.toArray().join('/')
    if (tips.has(key) && !tips.get(key)!.equals(q)) errors++
    tips.set(key, q.clone())
    min = Math.min(min, p.distanceTo(q))
    max = Math.max(max, p.distanceTo(q))
  }
  expect(errors).toBe(0)
  expect(tips.size).toBe(6200)
  expect(min).toBeGreaterThan(0)
  expect(max - min).toBeGreaterThan(.008)
  expect(max).toBeLessThan(.021)
})

it.each([7, 8, 10, 15, 18])('plants zoanthid buds below the parent collars at colony index %i', id => {
  const source = maxColony(id)
  const motion = source.getAttribute('uv1')
  const parents = new Set<number>()
  for (let i = 0; i < motion.count; i++) if (motion.getX(i) === 0) parents.add(motion.getY(i))
  const grown = expandZoanthids(source, true)!
  verifySkin(grown)
  const { uv, uv1 } = grown.attributes
  const mouths = new Set<number>(), planted = new Set<number>()
  let tips = 0
  for (let i = 0; i < uv.count; i++) {
    if (uv1.getX(i) === 0) planted.add(uv1.getY(i))
    if (uv1.getX(i) === 1) tips++
    if (uv.getX(i) === 0 && uv.getY(i) === 0) mouths.add(uv1.getY(i))
  }
  expect(mouths.size).toBeGreaterThan(parents.size)
  expect([...parents].every(seed => mouths.has(seed))).toBe(true)
  expect(mouths).toEqual(planted)
  expect(tips).toBeGreaterThan(mouths.size * 18)
  expect(grown.boundingSphere!.radius).toBeLessThan(.30)
})

it('mixes contracted and spread oral discs on a daylight zoanthid mat', () => {
  const mat = expandZoanthids(maxColony(7), true)!
  const { position, uv, uv1 } = mat.attributes
  const mouths = new Map<number, THREE.Vector3>()
  const edges = new Map<number, number>()
  const p = new THREE.Vector3()
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) === 0 && uv.getY(i) === 0) {
      mouths.set(uv1.getY(i), new THREE.Vector3().fromBufferAttribute(position, i))
    }
  }
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(uv1.getX(i) - .32) > .001 || Math.abs(Math.hypot(uv.getX(i), uv.getY(i)) - 1) > .001) continue
    const id = uv1.getY(i)
    const reach = p.fromBufferAttribute(position, i).distanceTo(mouths.get(id)!)
    edges.set(id, Math.max(edges.get(id) ?? 0, reach))
  }
  expect(edges.size).toBe(mouths.size)
  expect(Math.max(...edges.values())).toBeGreaterThan(2 * Math.min(...edges.values()))
})

it.each([false, true])('keeps the five zoanthid pigment patterns in the mounted WebGPU skin (compact %s)', compact => {
  function sample(id: number) {
    const source = maxColony(id)
    const original = source.getAttribute('color').array.slice()
    const skin = expandZoanthids(source, true, compact)!
    const { color, uv, uv1 } = skin.attributes
    const mouth = new THREE.Color(0, 0, 0), face = mouth.clone(), skirt = mouth.clone()
    const pigment = new THREE.Color()
    for (let i = 0; i < uv.count; i++) {
      const radius = Math.hypot(uv.getX(i), uv.getY(i))
      if (uv1.getX(i) === 1) skirt.add(pigment.fromBufferAttribute(color, i))
      else if (radius === 0) mouth.add(pigment.fromBufferAttribute(color, i))
      else if (Math.abs(radius - .43) < .001) face.add(pigment.fromBufferAttribute(color, i))
    }
    expect(source.getAttribute('color').array).toStrictEqual(original)
    skin.dispose()
    source.dispose()
    return { mouth, face, skirt }
  }
  const orange = sample(7), mint = sample(8), arch = sample(10), lime = sample(15), violet = sample(18)
  for (const { mouth, face, skirt } of [orange, arch, lime]) {
    expect(mouth.r).toBeGreaterThan(mouth.g * 2)
    expect(face.g).toBeGreaterThan(face.r * 1.5)
    expect(skirt.r).toBeGreaterThan(skirt.g * 2)
  }
  expect(orange.face.b).toBeGreaterThan(orange.face.g * .85)
  expect(lime.face.g).toBeGreaterThan(lime.face.b * 2)
  expect(mint.skirt.g).toBeGreaterThan(mint.skirt.r)
  expect(mint.mouth.g).toBeGreaterThan(mint.mouth.r)
  expect(violet.skirt.b).toBeGreaterThan(violet.skirt.g * 2)
  expect(violet.face.b).toBeGreaterThan(violet.face.r * 1.5)
})

it.each([3, 13, 15])('keeps every crown when Standard simplifies the WebGPU colony at index %i', id => {
  // Use the same input for both builds to isolate the runtime subdivision
  // count from the differences between the source GLBs.
  const source = maxColony(id)
  const caustics = createCaustics(8)
  const coralSources = new Map([[REEF_FRESH_CORAL_ENTRIES[id].id, new THREE.Mesh(source, new THREE.MeshStandardMaterial())]])
  function measure(quality: 'standard' | 'max') {
    const reef = assembleReefFreshScene({
      liverockSource: new THREE.Group(), caustics, coralSources, webgpu: true, quality,
      narrow: false, paused: true, reducedMotion: false,
    })
    const mesh = reef.mountedCorals[0].root.getObjectByProperty('isMesh', true) as THREE.Mesh<THREE.BufferGeometry>
    const geometry = mesh.geometry
    verifySkin(geometry)
    const { position, uv, uv1, exposure } = geometry.attributes
    const crowns: number[] = []
    for (let i = 0; i < position.count; i++) {
      if (uv1.getX(i) === 0 && exposure.getX(i) !== 1) throw new Error('A crown shadow moved onto the base')
      if (uv.getX(i) !== 0 || uv.getY(i) !== 0) continue
      if (id !== 15 && uv1.getX(i) !== 1) continue
      crowns.push(uv1.getY(i), position.getX(i), position.getY(i), position.getZ(i))
    }
    const count = geometry.index!.count
    reef.dispose()
    return { crowns, count }
  }
  const full = measure('max')
  const reduced = measure('standard')
  expect(reduced.crowns.length).toBeGreaterThan(100 * 4)
  expect(reduced.crowns).toEqual(full.crowns)
  expect(reduced.count).toBeLessThan(full.count * .8)
  expect(source.hasAttribute('exposure')).toBe(false)
  caustics.dispose()
})

it('preserves a replacement plate with an extra motion attribute', () => {
  const source = new THREE.BoxGeometry(.30, .25, .30)
  source.setAttribute('uv1', source.getAttribute('uv').clone())
  const plates = layerMontipora(source, true)
  const original = plates.getAttribute('position').array.slice()
  expect(finishMontipora(plates)).toBe(plates)
  expect(plates.getAttribute('position').array).toEqual(original)
})

it('grows short Montipora rosettes above the plate while keeping the bevel joined', () => {
  const layers = layerMontipora(maxColony(2), true)
  const count = layers.getAttribute('position').count
  const grown = finishMontipora(layers)
  verifySkin(grown)
  const { position, plateMargin } = grown.attributes
  const blooms = (position.count - count) / 21
  expect(Number.isInteger(blooms)).toBe(true)
  expect(blooms).toBeGreaterThan(500)
  expect(grown.index!.count - layers.index!.count).toBe(blooms * 90)
  let extended = 0
  for (let i = count; i < position.count; i++) if (plateMargin.getX(i) === -1) extended++
  expect(extended).toBe(5 * blooms)
  const seam = new Map<string, number>()
  for (let i = 0; i < count; i++) {
    if (plateMargin.getX(i) !== .5) continue
    const key = position.getX(i) + '/' + position.getZ(i)
    if (seam.has(key)) expect(position.getY(i)).toBe(seam.get(key))
    seam.set(key, position.getY(i))
  }
  expect(seam.size).toBe(112 * 4)
})

it('keeps new Montipora growth on both faces of the bevel of each WebGPU fan', () => {
  const source = maxColony(2)
  const before = source.getAttribute('position')
  const layers = layerMontipora(source, true)
  const mask = layers.getAttribute('plateMargin')
  expect(mask.count).toBe(before.count * 4)
  expect(mask.array).toBeInstanceOf(Float32Array)
  let seam = 0, bevel = 0
  for (let i = 0; i < before.count; i++) {
    const value = mask.getX(i)
    if (!value) continue
    expect(before.getY(i)).toBeGreaterThan(.20)
    if (value === .5) seam++
    else bevel++
  }
  // 112 perimeter points split over the two UV charts, plus the row above.
  expect(seam).toBe(224)
  expect(bevel).toBe(112)
  for (let i = 1; i < 4; i++) {
    expect(mask.array.slice(i * before.count, (i + 1) * before.count)).toEqual(mask.array.slice(0, before.count))
  }
  const compatibility = layerMontipora(source)
  expect(compatibility.hasAttribute('plateMargin')).toBe(false)
  expect(source.hasAttribute('plateMargin')).toBe(false)
  expect(layers.getAttribute('position').array).toEqual(compatibility.getAttribute('position').array)
  expect(layers.index!.count).toBe(source.index!.count * 4)
})

it('raises the orange mouths and curls all three lagoon rims back onto their supports', () => {
  const source = readGeometry('src/rendering/assets/corals/custom-colonies/reef-echinophyllia-lagoon.glb')
  const mesh = growChalice(source)!
  verifySkin(mesh)
  const { position, color } = mesh.attributes
  const eyes = new Set<number>(), rims = new Set<number>()
  for (let i = 0; i < position.count; i++) {
    const lift = position.getY(i) - source.attributes.position.getY(i)
    if (lift > .015 && color.getX(i) > .8) eyes.add(color.getZ(i))
    if (lift < -.021 && color.getY(i) > .015) rims.add(color.getZ(i))
  }
  expect(eyes.size).toBe(3)
  expect(rims).toEqual(eyes)
  expect(source.attributes.color.array.every((value, i) => i % 4 !== 0 || value === 0)).toBe(true)
})

it('seats both inclined chalice supports without moving the plates or changing the source geometry', () => {
  const source = readGeometry('src/rendering/assets/corals/custom-colonies/reef-echinophyllia-lagoon.glb')
  const { position, color } = source.attributes
  const original = position.array.slice()
  const mounted = seatChaliceSupports(source)!
  verifySkin(mounted)
  const after = mounted.attributes.position
  const phases = new Set<number>()
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) === after.getY(i)) continue
    phases.add(Math.round(color.getZ(i) * 10))
    expect(color.getY(i)).toBeLessThan(.006)
    expect(after.getY(i)).toBeCloseTo(position.getX(i) > 0 ? .032 : .058, 5)
    expect(after.getY(i)).toBeLessThan(position.getY(i))
  }
  expect(phases).toEqual(new Set([1, 7]))
  expect(position.array).toEqual(original)
  expect(mounted.index!.array).toEqual(source.index!.array)
  expect(seatChaliceSupports(mounted)).toBeUndefined()
})

it('keeps dimpled scroll cups on the upper faces and off the growing edge', () => {
  const source = readGeometry('src/rendering/assets/corals/custom-colonies/reef-turbinaria-honeycomb.glb')
  const surface = extendScrollPolyps(source)!
  verifySkin(surface)
  const mask = surface.getAttribute('color')
  const first = source.getAttribute('position').count
  expect(mask.normalized).toBe(true)
  expect(surface.index!.array.slice(0, source.index!.count).every((n, i) => n === source.index!.getX(i))).toBe(true)
  let tips = 0, minGrowth = 1
  for (let i = first; i < mask.count; i++) {
    if (mask.getX(i) === 1) tips++
    minGrowth = Math.min(mask.getY(i), minGrowth)
  }
  // The growing edge of the supplied whorl is at .28 cubed. Each
  // twelve-sided cup has a foot, a shoulder and a lip above the centre.
  expect(minGrowth).toBeGreaterThan(.033)
  const position = surface.getAttribute('position')
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(position, i)
  const stride = 3 * 12 + 1
  const cups = (mask.count - first) / stride
  expect(Number.isInteger(cups)).toBe(true)
  expect(cups).toBeGreaterThan(1000)
  expect(tips).toBe(cups * 12)
  let minDepth = Infinity, highTips = 0
  for (let i = first; i < mask.count; i += stride) {
    const centre = at(i + stride - 1)
    const axis = at(i + 3).sub(at(i + 9)).cross(at(i + 6).sub(at(i))).normalize()
    for (let j = 0; j < 12; j++) {
      const depth = at(i + 24 + j).sub(centre).dot(axis)
      minDepth = Math.min(minDepth, depth)
      if (depth > .0036) highTips++
    }
  }
  expect(highTips).toBeGreaterThan(cups * 2)
  expect(minDepth).toBeGreaterThan(.0001)
  expect((surface.index!.count - source.index!.count) / 3).toBeLessThan(100000)
})

it('skips native growth without the authored attributes', () => {
  const box = new THREE.BoxGeometry()
  expect(growTentacles(box, false)).toBeUndefined()
  expect(expandZoanthids(box, true)).toBeUndefined()
  expect(inflateAcan(box)).toBeUndefined()
  expect(extendScrollPolyps(box)).toBeUndefined()
})

it.each([true, false])('measures the displayed clownfish host and disposes only the mounted skin (native %s)', webgpu => {
  const source = maxColony(13)
  const sourceDispose = vi.spyOn(source, 'dispose')
  const entry = REEF_FRESH_CORAL_ENTRIES[13]
  const caustics = createCaustics(8)
  const reef = assembleReefFreshScene({
    liverockSource: new THREE.Group(), webgpu, caustics, narrow: false, paused: false, reducedMotion: false,
    coralSources: new Map([[entry.id, new THREE.Mesh(source, new THREE.MeshStandardMaterial())]]),
  })
  const host = reef.mountedCorals[0].root.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  const mounted = host.geometry
  const dispose = vi.spyOn(mounted, 'dispose')
  const inputs = getSurfaceInputs(host.material)!
  expect(inputs.tissue).toBe(webgpu ? 'bubble' : undefined)
  expect(mounted).not.toBe(source)
  if (webgpu) prepareWebGPUAnemone(host)
  expect(host.geometry).toBe(mounted)
  const anchors = mountedAnemoneHosts(reef.mountedCorals, 'reef')
  expect(anchors).toHaveLength(1)
  expect(anchors[0].compatibleSpecies).toEqual(['ocellaris-clownfish'])
  const { x, y, z } = anchors[0].position
  expect(new THREE.Box3().setFromObject(host).containsPoint(new THREE.Vector3(x, y, z))).toBe(true)
  const clock = inputs.sway!.uReefFreshTime
  if (webgpu) {
    const flow = { phaseOffset: { value: 0 }, ampScale: { value: 1 }, leanX: { value: 0 } }
    const response = createWebGPUCoralPolypUniforms()
    const motion = coralMotion(inputs.sway!, false, inputs.tissue, flow, response)
    for (const graph of [motion.position, motion.crown!]) {
      const refs = new Set<unknown>()
      graph.traverse(node => {
        if ('object' in node) refs.add(node.object)
      })
      for (const value of [clock, ...Object.values(flow), response.feedingPuff, response.feedingSway]) {
        expect(refs.has(value)).toBe(true)
      }
    }
    expect(coralMotion(inputs.sway!, false, 'torch', flow, response).crown).toBeUndefined()
  }
  expect(mounted.userData.reefFreshSwayMarginM).toBeGreaterThan(1.6 * inputs.sway!.uReefFreshAmp.value)
  reef.update(2, false, false)
  reef.update(4, true, false)
  expect(clock.value).toBe(2)
  reef.update(5, false, false)
  expect(clock.value).toBe(5)
  reef.update(6, false, true)
  expect(clock.value).toBe(0)
  reef.dispose()
  caustics.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  expect(sourceDispose).not.toHaveBeenCalled()
})
