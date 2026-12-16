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

// Lit deep-marine rear water gradient: luminous sapphire-teal scatter beneath
// the three overhead LED fixtures tapering smoothly to deep navy at the flanks
// and through the central arch opening (never crushed pitch-black cave).
// Avoid an independent animated light pattern behind the volumetric shafts.
export const rearWaterShader = `
fn rearWater(p: vec3f) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / 2.55;
  let spill = dot(exp(-dx * dx), vec3f(0.84, 1.04, 0.80));
  let broadSpill = 0.48 + 0.52 * clamp(spill, 0.0, 1.15);
  let deepNavy = vec3f(0.0085, 0.028, 0.062);
  let midSapphire = vec3f(0.010, 0.048, 0.096) * smoothstep(0.02, 0.78, h) * broadSpill;
  let upperTeal = vec3f(0.013, 0.075, 0.122) * smoothstep(0.32, 1.0, h) * spill;
  let crownGlow = vec3f(0.014, 0.095, 0.145) * pow(h, 4.2) * spill;
  let d = vec2f(p.x / 2.1, (h - 0.24) / 0.26);
  let archDepth = exp(-dot(d, d)) * vec3f(0.010, 0.044, 0.088);
  let seamTuck = mix(0.76, 1.0, smoothstep(0.0, 0.14, h));
  return (deepNavy + midSapphire + upperTeal + crownGlow + archDepth) * seamTuck;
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
