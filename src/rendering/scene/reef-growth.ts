import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import { markBranchGrowth } from './branch-growth'
import { joinBranchSeams, shapeRadialCups } from './branch-tissue'

// The exporter encodes normalized distance and one random seed per strand.
// Keep the terminal bead rigidly attached at the torch shaft's last ring
// (0.92). Work on the assembled copy so navigation and the bake see it too.
export function shapeTentacles(source: THREE.BufferGeometry, torch: boolean): THREE.BufferGeometry {
  const geometry = source.clone()
  const pos = geometry.getAttribute('position')
  const motion = geometry.getAttribute('uv1')
  const normal = geometry.getAttribute('normal')
  const color = geometry.getAttribute('color')
  const point = new THREE.Vector3()
  const n = new THREE.Vector3()
  const capTint = torch ? new THREE.Color('#a5ffe0') : new THREE.Color('#98f7e8')
  const cap = new THREE.Color()
  const green = new THREE.Color('#79d94e')
  const length = torch ? 0.92 : 0.94
  // The supplied double-sided tubes wind inward, but the separate torch
  // beads and basal cores wind outward. Orient the assembled copy consistently
  // so lighting, rim highlights and the probe bias agree on the exposed side.
  const index = geometry.index
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      if (motion.getY(a) === 0 || (torch && motion.getX(a) > 0.96)) continue
      index.setX(i + 1, c)
      index.setX(i + 2, b)
    }
  }
  for (let i = 0; i < pos.count; i++) {
    const weight = motion.getX(i)
    if (weight <= 0.001 || motion.getY(i) === 0) continue
    const t = Math.min(1, weight / length)
    const phase = motion.getY(i) * 2 * Math.PI
    const bend = Math.sin(Math.PI * t)
    const curl = Math.sin(phase * 3 + 5.4 * t)
    const spread = Math.cos(phase * 7)
    const tip = THREE.MathUtils.smoothstep(weight, torch ? 0.935 : 0.86, torch ? 0.99 : 0.94)
    point.fromBufferAttribute(pos, i)
    n.fromBufferAttribute(normal, i)
    // Broader tissue low on the stem, a fine neck and rounded terminal dome.
    const swell = ((torch ? 0.0036 : 0.0019) + 0.0008 * spread) * bend + (0.0026 + 0.0009 * spread) * tip
    point.addScaledVector(n, torch && weight > 0.96 ? swell : -swell)
    if (torch) {
      // Arch up out of the socket, then curve together into the current.
      // Converge the outer fan progressively. The last ring and bead both
      // reach t = 1, so their offset stays continuous through the bend.
      const wave = Math.sin(phase * 2.5 + 6.4 * t)
      point.x += t * (-0.24 * point.x - 0.056 + 0.041 * curl) + 0.039 * bend
      point.z += t * (-0.17 * point.z + 0.039 * Math.cos(phase * 3 + 4.2 * t))
      point.y += bend * (0.062 + 0.024 * Math.sin(phase)) +
        t * (0.063 + 0.043 * spread + 0.041 * wave - 0.18 * point.y)
      if (color) {
        cap.fromBufferAttribute(color, i).lerp(green,
          THREE.MathUtils.smoothstep(t, 0.1, 0.68) * (0.70 + spread * 0.19) * (1 - tip))
        color.setXYZ(i, cap.r, cap.g, cap.b)
      }
    } else {
      const sweep = 0.032
      point.x += sweep * t * (0.65 + 0.78 * curl + 0.54 * bend * Math.sin(phase))
      point.z += sweep * t * (0.58 * Math.cos(phase * 3 + 4.2 * t) + 0.35 * spread)
      point.y += sweep * (0.55 * bend * Math.sin(phase * 2) + t * t * (0.87 * spread + 0.23))
    }
    pos.setXYZ(i, point.x, point.y, point.z)
    if (color && tip > 0) {
      cap.fromBufferAttribute(color, i).lerp(capTint, tip * (0.68 + 0.17 * spread))
      color.setXYZ(i, cap.r, cap.g, cap.b)
    }
    // Preserve the authored per-strand phase while coupling cap and stem motion.
    motion.setX(i, t)
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

// Average the surface direction over the width of a twig. Retracting each
// individual normal would turn the much smaller corallites inside out.
// Trilinear scatter and gather give UV seams the same displacement and
// keep adjacent branches independent without an all-pairs search.
function branchDirections(source: THREE.BufferGeometry, height: number) {
  const p = source.getAttribute('position'), n = source.getAttribute('normal')
  const bounds = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute)
  const extent = bounds.getSize(new THREE.Vector3())
  const cell = Math.max(0.012, height * 0.031, extent.length() / 96)
  const width = 2 + Math.ceil(extent.x / cell)
  const area = width * (2 + Math.ceil(extent.y / cell))
  const grid = new Float32Array(area * (2 + Math.ceil(extent.z / cell)) * 4)
  const result = new THREE.Vector3()
  function sample(i: number, write: boolean) {
    const x = (p.getX(i) - bounds.min.x) / cell
    const y = (p.getY(i) - bounds.min.y) / cell
    const z = (p.getZ(i) - bounds.min.z) / cell
    const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z)
    const fx = x - a, fy = y - b, fz = z - c
    result.set(0, 0, 0)
    for (let k = 0; k < 8; k++) {
      const j = 4 * (a + (k & 1) + width * (b + (k >> 1 & 1)) + area * (c + (k >> 2)))
      const w = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy) * (k & 4 ? fz : 1 - fz)
      if (write) {
        grid[j] += w * n.getX(i)
        grid[j + 1] += w * n.getY(i)
        grid[j + 2] += w * n.getZ(i)
        grid[j + 3] += w
      } else if (grid[j + 3]) {
        const s = w / grid[j + 3]
        result.x += grid[j] * s
        result.y += grid[j + 1] * s
        result.z += grid[j + 2] * s
      }
    }
    return result
  }
  for (let i = 0; i < p.count; i++) sample(i, true)
  return (i: number) => sample(i, false)
}

// Lean the crowns away from the arch and vary extension across the canopy.
// The basal fifth stays fixed at its authored attachment.
export function shapeBranchCrown(source: THREE.BufferGeometry, side: number, height: number, webgpu = false) {
  const joined = webgpu ? joinBranchSeams(source) : undefined
  if (joined) source = joined
  const geometry = source.clone()
  const p = geometry.getAttribute('position')
  const direction = branchDirections(source, height)
  const normal = source.getAttribute('normal'), color = geometry.getAttribute('color')
  const n = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const top = THREE.MathUtils.smoothstep(y / height, 0.20, 1)
    if (!top) continue
    const lobe = Math.sin(11 * x + 6 * z + side) * Math.cos(8 * z - 1.6 * y)
    const twig = Math.sin(34 * x - 19 * z + 12 * y) * Math.cos(27 * z + 13 * y)
    const outward = direction(i)
    const taper = top * (0.0028 + 0.007 * height) * (0.91 + 0.18 * twig)
    p.setXYZ(i,
      x + top * height * (side * 0.074 + lobe * 0.046 + 0.016 * twig) - taper * outward.x,
      y + top * height * (0.105 + 0.102 * lobe - side * 0.06 * x + 0.024 * twig) - taper * outward.y,
      z + top * height * 0.055 * Math.sin(8 * x + 4 * y + 0.26 * twig) - taper * outward.z)
    if (color) {
      // Pick out raised cup rims where normals turn away from the stem.
      n.fromBufferAttribute(normal, i)
      const rim = THREE.MathUtils.smoothstep(1 - n.dot(outward.normalize()), 0.18, 0.83)
      // Pale calcifying corallite lips catch the actinic light. Use the
      // original normals before their seams are softened by the new crown.
      const lift = webgpu
        ? rim * (.23 + .45 * top) * (.80 + .20 * n.y)
        : rim * (0.32 + 0.47 * top) * (0.72 + 0.28 * n.y)
      color.setXYZ(i, color.getX(i) + lift * 0.39, color.getY(i) + lift * 0.34, color.getZ(i) + lift * 0.29)
    }
  }
  geometry.computeVertexNormals()
  if (webgpu) {
    // Preserve the smooth original normals through the bend.
    const bent = geometry.getAttribute('normal')
    const original = new THREE.Vector3()
    for (let i = 0; i < bent.count; i++) {
      n.fromBufferAttribute(bent, i).lerp(original.fromBufferAttribute(normal, i), .72).normalize()
      bent.setXYZ(i, n.x, n.y, n.z)
    }
  }
  if (joined) return shapeRadialCups(geometry)
  if (webgpu) markBranchGrowth(geometry)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  return geometry
}

// The two inclined support caps on the lagoon chalice intersect the faces
// of the small whorls. Their phase channels are unique in this asset.
// Seat them inside the 9 mm walls, leaving every plate vertex intact.
export function seatChaliceSupports(source: THREE.BufferGeometry) {
  const { position, color } = source.attributes
  if (!position || !color || color.itemSize !== 4) return
  let mounted: THREE.BufferGeometry | undefined
  for (let i = 0; i < position.count; i++) {
    const phase = Math.round(color.getZ(i) * 10)
    if ((phase !== 1 && phase !== 7) || color.getY(i) > .006) continue
    const top = Math.fround((phase === 1 ? .037 : .063) - .005)
    if (position.getY(i) <= top) continue
    mounted ??= source.clone()
    mounted.attributes.position.setY(i, top)
  }
  return mounted
}

// Plump the fleshy trumpet shoulders of Caulastraea furcata on WebGPU so each
// head reads as a turgid, water-filled pillow rather than a thin pleated cup.
// Keep basal calcified stalks (tip <= 0.04) pinned and triangle count identical.
export function inflateCandyCane(source: THREE.BufferGeometry) {
  const { position, normal, uv, color } = source.attributes
  if (!position || !normal || !uv || !color || color.itemSize !== 4) return
  const mounted = source.clone()
  const p = mounted.attributes.position
  const n = new THREE.Vector3()
  const smooth = THREE.MathUtils.smoothstep
  let changed = false
  for (let i = 0; i < p.count; i++) {
    const tip = color.getY(i)
    if (tip <= .04) continue
    const seed = color.getZ(i)
    const u = uv.getX(i)
    const pillow = smooth(tip, .045, .24) * (1 - smooth(tip, .66, .95))
    const mouthCup = smooth(tip, .70, .96)
    const headFull = .86 + .28 * Math.sin(seed * 27.3 + .8)
    const lobe = .80 + .20 * Math.cos(u * Math.PI * 6 + seed * 19)
    const lift = (.0058 * pillow * lobe * headFull) - (.0020 * mouthCup)
    if (Math.abs(lift) < 1e-6) continue
    n.fromBufferAttribute(normal, i).normalize()
    p.setXYZ(i, p.getX(i) + n.x * lift, p.getY(i) + n.y * lift, p.getZ(i) + n.z * lift)
    changed = true
  }
  if (!changed) {
    mounted.dispose()
    return
  }
  mounted.computeVertexNormals()
  mounted.computeBoundingBox()
  mounted.computeBoundingSphere()
  return mounted
}

// Sculpt undulating pillowy hills, deep inter-mound valleys, and extended
// feathery star-polyp tufts on the right-mid green cushion colony on WebGPU.
// Basal contact vertices (y <= 0.024) remain pinned and triangle count stays fixed.
export function sculptGreenCushion(source: THREE.BufferGeometry) {
  const { position, normal, uv1 } = source.attributes
  if (!position || !normal || !uv1) return
  const mounted = source.clone()
  const p = mounted.attributes.position
  const n = new THREE.Vector3()
  const smooth = THREE.MathUtils.smoothstep
  let changed = false
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const ext = uv1.getX(i), phase = uv1.getY(i) * Math.PI * 2
    const liftMask = smooth(y, .024, .085)
    if (liftMask <= 0 && ext <= .15) continue
    // Multi-lobe organic mounds and diagonal crevices break up the uniform dome.
    const mound = .56 * Math.sin(14.5 * x + 6.2 * z + .6) * Math.cos(11 * z - 4.8 * x - .3)
      + .44 * Math.cos(21 * x - 13 * z + 1.1)
    const radLen = Math.hypot(x, z) + 1e-5
    const billowY = .023 * mound * liftMask
    const billowOut = .010 * mound * liftMask
    // Extend and gently splay moving polyp filaments into a plush velvety canopy.
    let dx = billowOut * (x / radLen)
    let dy = billowY
    let dz = billowOut * (z / radLen)
    if (ext > .15) {
      n.fromBufferAttribute(normal, i).normalize()
      const reach = .0088 * Math.pow(ext, 1.3) * (.72 + .28 * Math.sin(phase * 5))
      const splay = .0030 * ext * ext
      dx += n.x * reach + splay * Math.cos(phase * 7)
      dy += n.y * reach
      dz += n.z * reach + splay * Math.sin(phase * 9)
    }
    p.setXYZ(i, x + dx, Math.max(0, y + dy), z + dz)
    changed = true
  }
  if (!changed) {
    mounted.dispose()
    return
  }
  mounted.computeVertexNormals()
  mounted.computeBoundingBox()
  mounted.computeBoundingSphere()
  return mounted
}

// The upper and lower UV islands meet at the outer lip. Their split
// vertices coincide on the lower edge of the bevel. Ignore the mounting
// stem, which has its own seam below the fan.
function montiporaMargin(source: THREE.BufferGeometry) {
  const { position, uv } = source.attributes
  const margin = new Float32Array(position.count)
  const index = source.index
  if (!uv || !index) return margin
  const seam = new Map<string, number>()
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    if (p.y < .16) continue
    const key = `${p.x},${p.y},${p.z}`
    const twin = seam.get(key)
    if (twin !== undefined && (uv.getX(i) < .5) !== (uv.getX(twin) < .5)) {
      margin[i] = margin[twin] = .5
    } else seam.set(key, i)
  }
  // Include the 6 mm upright face. Stop before the first inward row
  // so growth never bleeds across a fold into the next tier.
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j)
      if (margin[a] !== .5) continue
      p.fromBufferAttribute(position, a)
      for (let k = 1; k <= 2; k++) {
        const b = index.getX(i + (j + k) % 3)
        q.fromBufferAttribute(position, b)
        if (q.y > p.y && p.distanceToSquared(q) < .007 ** 2) margin[b] = 1
      }
    }
  }
  return margin
}

// Overlapping ruffled fans share the same lit material and collision root.
// Their feet branch off inside the parent cup rather than on the sand.
export function layerMontipora(source: THREE.BufferGeometry, webgpu = false) {
  // Merge the fans to retain one draw and a single conservative obstacle.
  const layers = [source]
  for (const [x, y, z, size, tilt, yaw, roll] of [
    [-0.096, 0.128, -0.035, 0.74, 0.12, 0.52, -0.14],
    [0.101, 0.178, -0.028, 0.61, 0.21, -0.73, 0.23],
    [-0.032, 0.265, -0.042, 0.43, 0.18, 1.54, 0.08],
  ]) {
    const transform = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, roll)),
      new THREE.Vector3(size, size, size))
    layers.push(source.clone().applyMatrix4(transform))
  }
  const result = mergeGeometries(layers)
  if (webgpu) {
    const profile = montiporaMargin(source)
    const margin = new Float32Array(profile.length * layers.length)
    for (let i = 0; i < layers.length; i++) margin.set(profile, i * profile.length)
    result.setAttribute('plateMargin', new THREE.BufferAttribute(margin, 1))
  }
  result.computeBoundingBox()
  result.computeBoundingSphere()
  return result
}

// Coordinates on the raised front elevation, away from the central channel,
// host and eel mouth. Final depth is measured separately on each quality tier.
export const POLYP_SITES = [
  [-1.75, 0.69, 0.58, -0.42],
  [-1.46, 0.19, 0.66, 0.91],
  [-0.52, 0.58, 0.42, 0.1],
  [0.27, 0.69, 0.70, -0.35],
  [1.06, 0.40, 0.52, 0.77],
  [1.62, 0.30, 0.82, -0.73],
] as const

export function polypPlacements(rock: THREE.Object3D) {
  rock.updateWorldMatrix(false, true)
  return POLYP_SITES.flatMap(([x, y, size, twist], index) => {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1))
    const hit = ray.intersectObject(rock, true)[0]
    if (!hit?.face) return []
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
    if (normal.z < 0) normal.negate()
    // Bias outward on steep lips. The first 25% of the polyp sits inside stone.
    normal.lerp(new THREE.Vector3(0, 0.25, 0.97), 0.55).normalize()
    const root = new THREE.Group()
    root.position.copy(hit.point).addScaledVector(normal, -0.05 * size)
    root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)
    root.rotateY(twist)
    root.scale.set(size, 0.68 * size, size)
    root.name = 'reef_fresh_polyp_patch_' + index
    return [root]
  })
}
