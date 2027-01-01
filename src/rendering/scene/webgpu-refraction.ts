import type { Texture } from 'three'

// Periodic surface patch. Each row gives the integer number of cycles
// across X and Z, the peak surface slope and a phase in radians.
const ripples = [
  [3, 1, .061, .7], [1, 3, .066, 1.3], [-2, 4, .038, 2.8],
  [4, -2, .046, 3.6], [2, 5, .024, 4.1], [5, 2, .034, 2.0],
  [6, -1, .024, 1.1], [-4, 5, .026, 5.1], [2, -6, .022, .1],
  [5, 5, .011, 3.2], [-7, 2, .009, 4.1], [-1, 7, .017, 1.6],
] as const

// Bake at a representative receiver depth of 1.93 patch widths.
const RELATIVE_DEPTH = 1.93

// Precompute the footprint of a bundle of parallel rays refracted by
// short ripples. The live, longer waves transport and focus this patch.
// Pack it into the existing map before upload, leaving the freshwater
// channel intact. There are no additional per-frame lookups or passes.
export function bakeReefCaustics(texture: Texture) {
  const { data, width: size, height } = texture.image as { data: Uint8Array, width: number, height: number }
  if (size < 16 || size !== height || !(data instanceof Uint8Array) || data.length !== size * size * 4) return
  const n = Math.min(512, 2 * size)
  const pitch = size / n
  const harmonics = ripples.map(([x, z, slope, phase]) => {
    const amplitude = slope / Math.hypot(x, z)
    const table = Float32Array.from({ length: n }, (_, i) => amplitude * Math.cos(i * Math.PI * 2 / n + phase))
    return { x, z, table }
  })
  const energy = new Float32Array(size * size)
  const eta = 1 / 1.333
  const slopeX = new Float32Array(n), slopeZ = new Float32Array(n)
  for (let j = 0; j < n; j++) {
    slopeX.fill(0)
    slopeZ.fill(0)
    for (const { x, z, table } of harmonics) {
      let phase = ((j * z) % n + n) % n
      for (let i = 0; i < n; i++) {
        const slope = table[phase]
        slopeX[i] += x * slope
        slopeZ[i] += z * slope
        phase += x
        if (phase >= n) phase -= n
        if (phase < 0) phase += n
      }
    }
    for (let i = 0; i < n; i++) {
      const dx = slopeX[i], dz = slopeZ[i]
      // Snell refraction of (0, -1, 0) at normal (-dx, 1, -dz).
      const cos = 1 / Math.sqrt(1 + dx * dx + dz * dz)
      const bend = (Math.sqrt(1 - eta * eta * (1 - cos * cos)) - eta * cos) * cos
      const travel = RELATIVE_DEPTH * size * bend / (eta + bend)
      const x = (i * pitch + dx * travel + size) % size
      const y = (j * pitch + dz * travel + size) % size
      const x0 = Math.floor(x), x1 = (x0 + 1) % size
      const y0 = Math.floor(y), y1 = (y0 + 1) % size
      const u = x - x0, v = y - y0
      energy[y0 * size + x0] += (1 - u) * (1 - v)
      energy[y0 * size + x1] += u * (1 - v)
      energy[y1 * size + x0] += (1 - u) * v
      energy[y1 * size + x1] += u * v
    }
  }
  // Two separable box filters integrate the angular spread of the fixture.
  // Transpose on each pass so the wrapped window always runs along a row.
  const radius = Math.max(1, Math.round(size / 140))
  const intermediate = new Float32Array(energy.length)
  for (let pass = 0; pass < 4; pass++) {
    const src = pass % 2 ? intermediate : energy
    const dest = pass % 2 ? energy : intermediate
    for (let row = 0; row < size; row++) {
      const start = row * size
      let sum = 0
      for (let i = -radius; i <= radius; i++) sum += src[start + (i + size) % size]
      for (let i = 0; i < size; i++) {
        dest[i * size + row] = sum / (2 * radius + 1)
        sum += src[start + (i + radius + 1) % size] - src[start + (i - radius + size) % size]
      }
    }
  }
  for (let i = 0; i < energy.length; i++) {
    const concentration = Math.max(0, energy[i] * pitch * pitch - .55)
    data[4 * i + 1] = Math.round(255 * concentration / Math.sqrt(7.5 + concentration * concentration))
  }
  texture.needsUpdate = true
}
