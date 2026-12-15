import * as THREE from 'three'
import { WATER_SURFACE_Y } from './underwater-optics'
import { WEBGPU_FIXTURE } from './webgpu-fixture'

const { spacing, z: fixtureZ } = WEBGPU_FIXTURE

// One diffused reef LED fixture in linear light, shared across all three
// overhead positions. A bright optical core needs headroom over the softer
// actinic halo, so reconstruct the gain after bilinear/mip filtering.
const spanX = 3.2
const spanZ = 2.6
export const LED_RADIANCE = 4

export function createLedReflection() {
  const width = 256
  const height = 192
  const pixels = new Uint8Array(width * height * 4)
  const encode = (value: number) => Math.round(Math.min(1, Math.max(0, value) / LED_RADIANCE) * 255)
  for (let j = 0; j < height; j++) {
    const z = ((j + 0.5) / height - 0.5) * spanZ
    const row = THREE.MathUtils.clamp(Math.round(z / 0.24), -1, 1)
    for (let i = 0; i < width; i++) {
      // Softly diffused multi-channel reef LED pucks with an organic elliptical
      // lens envelope so the overhead light dissolves smoothly into rippled
      // water instead of stamping a hard rectangular diode checkerboard.
      const x = ((i + 0.5) / width - 0.5) * spanX
      const u = x - row * 0.028
      const column = THREE.MathUtils.clamp(Math.round(u / 0.16), -5, 5)
      const dx = (u - column * 0.16) / 0.068
      const dz = (z - row * 0.24) / 0.088
      const r2 = dx * dx + dz * dz

      // Taper outer emitter clusters smoothly so no corner ever clips into a box.
      const radialX = x / 0.78
      const radialZ = z / 0.42
      const ellipse = radialX * radialX + radialZ * radialZ
      const softEnvelope = Math.exp(-ellipse * 1.15) * (1 - THREE.MathUtils.smoothstep(ellipse, 0.55, 2.15))
      // Strict dark border between adjacent fixtures to prevent seam bleeding.
      const borderFade =
        (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.96, 1.38)) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(z), 0.72, 1.12))

      const core = Math.exp(-r2) * softEnvelope
      const halo = Math.exp(-r2 * 0.28) * softEnvelope
      const diffuser = Math.exp(-((x / 0.68) ** 2 + (z / 0.38) ** 2)) * borderFade
      const actinicPool = Math.exp(-((x / 0.92) ** 2 + (z / 0.52) ** 2)) * borderFade

      const white = (column + row) % 2 === 0
      // Keep the central cluster punchy daylight white and neighboring optics rich royal blue.
      const r = ((white ? 2.15 : 0.08) * core + (white ? 0.26 : 0.02) * halo + 0.18 * diffuser + 0.015 * actinicPool) * borderFade
      const g = ((white ? 2.85 : 0.36) * core + (white ? 0.52 : 0.18) * halo + 0.42 * diffuser + 0.11 * actinicPool) * borderFade
      const b = ((white ? 2.95 : 2.35) * core + 0.88 * halo + 0.72 * diffuser + 0.36 * actinicPool) * borderFade

      const offset = 4 * (j * width + i)
      pixels[offset] = encode(r)
      pixels[offset + 1] = encode(g)
      pixels[offset + 2] = encode(b)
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

// At grazing underwater incidence, moving capillary wave facets refract
// overhead fixture radiance across Snell's boundary. Stronger slope-coupled
// displacement breaks each fixture pool into dancing liquid highlights while
// folding outer panels cleanly across dark inter-fixture gaps.
export const ledProjectionShader = `
fn ledProjection(p: vec3f, n: vec3f, v: vec3f) -> vec2f {
  let slopeWarpX = 1.62 * n.x + 0.58 * n.z;
  let slopeWarpZ = 4.35 * n.z + 1.05 * n.x;
  let x = p.x + slopeWarpX - 0.30 * v.x;
  let z = p.z + slopeWarpZ + 1.45 * (p.y - ${WATER_SURFACE_Y}) + 1.08 * v.z;
  let panelX = x - sign(x) * max(0.0, 2.0 * abs(x) - ${spacing});
  return vec2f(0.5) + vec2f(panelX / ${spanX}, (z - (${fixtureZ})) / ${spanZ});
}
`
