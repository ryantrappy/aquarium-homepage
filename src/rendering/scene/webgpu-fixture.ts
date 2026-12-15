import { DEFAULT_AQUARIUM_OPTICS_CONFIG, WATER_SURFACE_Y } from './underwater-optics'

// Applied only after the native renderer has initialized. Keep the shared
// defaults intact so recovery on a fresh WebGL canvas restores its own look.
export const WEBGPU_FIXTURE = {
  spacing: 3.35,
  z: -1.3,
  exposure: 0.90,
  hemisphere: 0.16,
  rim: 0.19,
  keyColor: '#d8ecff',
  background: '#020a16',
  environment: { fish: 0.40, reef: 0.20, sand: 0.09, backdrop: 0.05 },
  sand: { maxAdd: 0.34, darkening: 0.22 },
  optics: {
    ...DEFAULT_AQUARIUM_OPTICS_CONFIG,
    depthHazeMaxAlpha: 0.10,
    lightShaftMaxAlpha: 0.13,
    shaftRaymarchAlpha: 0.105,
  },
} as const

const { spacing, z } = WEBGPU_FIXTURE
const centers = `-${spacing}, 0.0, ${spacing}`
const waterDepth = (WATER_SURFACE_Y + 2.8).toFixed(2)

// Shape the PBR result in linear light, retaining shadows and tissue detail.
export const fixtureShader = `
fn reefFixture(p: vec3f, up: f32, fish: f32) -> vec3f {
  let depth = clamp((${WATER_SURFACE_Y} - p.y) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / (1.04 + 0.82 * depth);
  let dz = (p.z - (${z})) / (2.15 + 1.4 * depth);
  let pool = dot(exp(-dx * dx), vec3f(0.98, 1.08, 0.95)) * exp(-dz * dz);
  let crown = smoothstep(-0.38, 0.76, up);
  let reach = (0.38 + 0.92 * pool) * (1.12 - 0.55 * depth * depth);
  let shade = vec3f(0.32, 0.41, 0.60);
  let daylight = vec3f(0.99, 1.10, 1.28);
  let lit = mix(shade, daylight, crown) * reach;
  return mix(lit, mix(vec3f(0.63, 0.69, 0.83), daylight, crown) * (0.86 + 0.30 * pool), fish);
}
`

// Dark rear glass retains a little scattered fixture light near the top.
// Avoid an independent animated light pattern behind the volumetric shafts.
export const rearWaterShader = `
fn rearWater(p: vec3f) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / 2.2;
  let spill = dot(exp(-dx * dx), vec3f(0.82, 1.0, 0.76));
  let deep = vec3f(0.0012, 0.005, 0.012);
  let scatter = vec3f(0.0015, 0.029, 0.044) * smoothstep(0.20, 1.0, h);
  let glow = vec3f(0.002, 0.063, 0.095) * pow(h, 6.0);
  return deep + (scatter + glow) * spill;
}
`

// The depth-limited shaft pass samples this at each step. Use a soft
// elliptical footprint under each panel, widening as the light descends.
export const shaftFootprintShader = `
fn shaftFootprint(p: vec3f) -> f32 {
  let depth = ${WATER_SURFACE_Y} - p.y;
  let dx = min(abs(p.x), abs(abs(p.x) - ${spacing})) / (1.28 + 0.26 * depth);
  let dz = (p.z - (${z})) / (1.8 + 0.34 * depth);
  return 1.0 - smoothstep(0.02, 1.0, dx * dx + dz * dz);
}
`
