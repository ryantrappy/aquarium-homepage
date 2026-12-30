import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, type Node } from 'three/webgpu'
import {
  abs, cross, dFdx, dFdy, dot, materialNormal, normalGeometry, normalize, positionGeometry, positionView, texture,
} from 'three/tsl'

// Small, repeating fields of radial cups, with no photos or atlas seams.
// R = raised lips, G = recessed oral discs, B = mottled tissue, A = relief.
// Mipmapping all four together preserves the average pigment at distance.
export function createCoralliteMap() {
  const size = 256
  const pixels = new Uint8Array(size * size * 4)
  let seed = 503
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const byte = (v: number) => Math.round(255 * MathUtils.clamp(v, 0, 1))
  const at = (x: number, y: number) => ((y & (size - 1)) * size + (x & (size - 1))) * 4
  const patches = new Float32Array(size * size)
  for (const grid of [8, 32, 64]) {
    const noise = Float32Array.from({ length: grid * grid }, () => random() - .5)
    for (let y = 0; y < size; y++) {
      const v = y * grid / size, j = Math.floor(v)
      const a = j * grid, b = (j + 1) % grid * grid
      for (let x = 0; x < size; x++) {
        const u = x * grid / size, i = Math.floor(u), k = (i + 1) % grid
        const top = MathUtils.lerp(noise[a + i], noise[a + k], u - i)
        const bottom = MathUtils.lerp(noise[b + i], noise[b + k], u - i)
        patches[y * size + x] += MathUtils.lerp(top, bottom, v - j) * .48
      }
    }
  }
  for (let i = 0; i < patches.length; i++) {
    const tissue = patches[i] + (random() - .5) * .44
    pixels[4 * i + 2] = byte(.5 + tissue)
    pixels[4 * i + 3] = byte(.38 + tissue * .45)
  }
  // Jittered staggered rows keep the cups crowded without a stamped grid.
  const count = 14, pitch = size / count
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < count; i++) {
      const u = (i + .5 * (j % 2) + .59 * random()) * pitch
      const v = (j + .58 * random()) * pitch
      const radius = 4.5 + random() * 3.8, phase = 6.28 * random(), tilt = .6 * random() - .3
      const height = .64 + .36 * random()
      for (let y = Math.floor(v) - 13; y <= v + 13; y++) {
        for (let x = Math.floor(u) - 13; x <= u + 13; x++) {
          const k = at(x, y)
          const dx = x - u + tilt * (y - v), dy = (y - v) * .83
          const r = Math.sqrt(dx * dx + dy * dy) / radius
          if (r > 1.45) continue
          const theta = Math.atan2(dy, dx)
          const folds = Math.sin(12 * theta + phase + r)
          const d = r + .062 * Math.sin(theta * 3 + phase) + .041 * folds
          const lip = (1 - MathUtils.smoothstep(Math.abs(d - .72), 0, .53)) * (.86 + .14 * folds) * height
          const mouth = 1 - MathUtils.smoothstep(d, .21, .61)
          pixels[k] = Math.max(pixels[k], byte(lip))
          pixels[k + 1] = Math.max(pixels[k + 1], byte(mouth))
          pixels[k + 3] = byte(pixels[k + 3] / 255 + lip * .58 - mouth * .27)
        }
      }
    }
  }
  const map = new DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}

// Project in the undeformed colony's local space. A coral has no consistent
// world-facing side and its original colour seams are unsuitable as UVs.
export function corallites(map: DataTexture, pitch: number) {
  const p = positionGeometry.div(14 * pitch)
  const weights = abs(normalGeometry).pow(4)
  const a = texture(map, p.yz).mul(weights.x)
  const b = texture(map, p.xz).mul(weights.y)
  const c = texture(map, p.xy).mul(weights.z)
  return a.add(b).add(c).div(weights.x.add(weights.y).add(weights.z).max(.001))
}

// Surface gradient in view space, including the original baked normal map.
// Limit the slope near silhouettes and where depth changes rapidly.
export function reliefNormal(height: Node<'float'>, normal: Node<'vec3'> = materialNormal) {
  const dx = dFdx(positionView), dy = dFdy(positionView)
  const u = cross(dy, normal), v = cross(normal, dx)
  const det = dot(dx, u)
  const slope = u.mul(dFdx(height)).add(v.mul(dFdy(height)))
  const gradient = slope.mul(det.sign()).div(abs(det).max(1e-10))
  return normalize(normal.sub(gradient.div(gradient.length().mul(1.25).max(1))))
}
