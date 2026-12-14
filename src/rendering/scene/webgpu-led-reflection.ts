import * as THREE from 'three'
import { WATER_SURFACE_Y } from './underwater-optics'
import { WEBGPU_FIXTURE } from './webgpu-fixture'

const { spacing, z: fixtureZ } = WEBGPU_FIXTURE

// One panel in linear light, shared by all three positions. A bright core
// needs headroom over the cyan halo, so reconstruct the gain after filtering.
const spanX = 3.2
const spanZ = 2.6
export const LED_RADIANCE = 4

export function createLedReflection() {
  const width = 256
  const height = 192
  const pixels = new Uint8Array(width * height * 4)
  const encode = (value: number) => Math.round(Math.min(1, value / LED_RADIANCE) * 255)
  for (let j = 0; j < height; j++) {
    const z = ((j + 0.5) / height - 0.5) * spanZ
    const row = THREE.MathUtils.clamp(Math.round(z / 0.24), -1, 1)
    for (let i = 0; i < width; i++) {
      // Three banks of staggered diodes. Only the nearest lens contributes
      // a sharp core. The diffuser contributes a wider continuous blue glow.
      const x = ((i + 0.5) / width - 0.5) * spanX
      const u = x - row * 0.03
      const column = THREE.MathUtils.clamp(Math.round(u / 0.16), -6, 6)
      const dx = (u - column * 0.16) / 0.036
      const dz = (z - row * 0.24) / 0.061
      const r2 = dx * dx + dz * dz
      const core = Math.exp(-r2)
      const halo = Math.exp(-r2 * 0.33)
      const glow = Math.exp(-((Math.max(0, Math.abs(x) - 0.83) / 0.34) ** 2 + (z / 0.53) ** 2))
      const white = (column + row) % 2 === 0
      const offset = 4 * (j * width + i)
      pixels[offset] = encode((white ? 1.85 : 0.11) * core + 0.028 * glow)
      pixels[offset + 1] = encode((white ? 2.7 : 0.40) * core + 0.17 * halo + 0.092 * glow)
      pixels[offset + 2] = encode(2.6 * core + 0.66 * halo + 0.29 * glow)
      pixels[offset + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height)
  texture.name = 'Reef LED reflection'
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// At this grazing angle a physical ray sees the reef via total internal
// reflection. Suggest light leaking through moving facets with a virtual
// image just behind each fixture. Sample the dark border between panels.
// Fold the outer panels across the gaps to avoid mip seams.
export const ledProjectionShader = `
fn ledProjection(p: vec3f, n: vec3f, v: vec3f) -> vec2f {
  let x = p.x + 0.88 * n.x + 0.37 * n.z - 0.32 * v.x;
  let z = p.z + 2.92 * n.z + 0.65 * n.x + 1.2 * (p.y - ${WATER_SURFACE_Y}) + 1.10 * v.z;
  let panelX = x - sign(x) * max(0.0, 2.0 * abs(x) - ${spacing});
  return vec2f(0.5) + vec2f(panelX / ${spanX}, (z - (${fixtureZ})) / ${spanZ});
}
`
