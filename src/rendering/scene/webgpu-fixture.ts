import { DEFAULT_AQUARIUM_OPTICS_CONFIG, WATER_SURFACE_Y } from './underwater-optics'
import { glassEnclosureLayout } from './glass-enclosure'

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

// Constant-Z section of evaluateAragoniteSandElevation at the rear.
// Only the horizontal phase varies along the pane. Rock talus ends
// well in front of it. Check these coefficients against the mesh.
const { backZ, bottomY } = glassEnclosureLayout(false, WATER_SURFACE_Y)
export const REAR_SAND = {
  z: backZ, y: bottomY + .25,
  ripples: [
    { frequency: 1.35, phase: backZ * .55 + .4 * Math.sin(backZ * .9), amplitude: .030 },
    { frequency: .62, phase: Math.PI / 2 - backZ * 1.85, amplitude: .020 },
    { frequency: .45, phase: -.6, amplitude: .032 * Math.cos(backZ * .38) },
  ],
} as const

// Shape the PBR result in linear light, retaining shadows and tissue detail.
export const fixtureShader = `
fn reefFixture(p: vec3f, up: f32, fish: f32, shade: vec3f, crownColor: vec3f, fishShade: vec3f, fishCrown: vec3f) -> vec3f {
  let depth = clamp((${WATER_SURFACE_Y} - p.y) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / (1.04 + 0.82 * depth);
  let dz = (p.z - (${z})) / (2.15 + 1.4 * depth);
  let pool = dot(exp(-dx * dx), vec3f(0.98, 1.08, 0.95)) * exp(-dz * dz);
  let crown = smoothstep(-0.38, 0.76, up);
  let reach = (0.38 + 0.92 * pool) * (1.12 - 0.55 * depth * depth);
  let lit = mix(shade, crownColor, crown) * reach;
  return mix(lit, mix(fishShade, fishCrown, crown) * (0.86 + 0.30 * pool), fish);
}
`

// Overhead 450 nm royal-blue excitation field for post-fixture coral biofluorescence.
// Corals facing upward directly beneath the three LED banks glow brightest while
// shaded overhangs retain natural three-dimensional falloff.
export const fixtureExcitationShader = `
fn fixtureExcitation(p: vec3f, up: f32) -> f32 {
  let depth = clamp((${WATER_SURFACE_Y} - p.y) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / (1.35 + 0.85 * depth);
  let dz = (p.z - (${z})) / (2.45 + 1.4 * depth);
  let pool = dot(exp(-dx * dx), vec3f(0.98, 1.08, 0.95)) * exp(-dz * dz);
  let facing = smoothstep(-0.35, 0.68, up);
  return (0.42 + 0.58 * facing) * (0.58 + 0.52 * clamp(pool, 0.0, 1.15)) * (1.06 - 0.32 * depth * depth);
}
`

// Lit deep-marine rear water gradient: luminous sapphire-teal scatter beneath
// the three overhead LED fixtures tapering smoothly to deep navy at the flanks
// and through the central arch opening (never crushed pitch-black cave).
// Avoid an independent animated light pattern behind the volumetric shafts.
export const rearWaterShader = `
fn rearWater(p: vec3f, bottomCol: vec3f, midCol: vec3f, upperCol: vec3f, crownCol: vec3f, archCol: vec3f) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / 2.55;
  let spill = dot(exp(-dx * dx), vec3f(0.84, 1.04, 0.80));
  let broadSpill = 0.48 + 0.52 * clamp(spill, 0.0, 1.15);
  let deepNavy = bottomCol;
  let midSapphire = midCol * smoothstep(0.02, 0.78, h) * broadSpill;
  let upperTeal = upperCol * smoothstep(0.32, 1.0, h) * spill;
  let crownGlow = crownCol * pow(h, 4.2) * spill;
  let d = vec2f(p.x / 2.1, (h - 0.24) / 0.26);
  let archDepth = exp(-dot(d, d)) * archCol;
  let seamTuck = mix(0.76, 1.0, smoothstep(0.0, 0.14, h));
  return (deepNavy + midSapphire + upperTeal + crownGlow + archDepth) * seamTuck;
}
`

// The rear pane receives diffuse light from the fixture and pale substrate
// even where the key misses the vertical surface. In world space the return
// stays behind the arch when the camera moves. Surface convergence breaks
// up the light near the three panels and the return just above the sand.
export const reefReturnShader = `
fn reefReturn(p: vec3f, wave: vec4f, daylight: f32) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / mix(2.35, 1.25, h);
  let panel = dot(exp(-dx * dx), vec3f(0.83, 1.0, 0.79));
  let fill = 0.42 + 0.58 * min(panel, 1.0);
  let height = max(0.0, p.y - (${REAR_SAND.y}));
  let st = vec2f(p.x - 0.07 * height, p.y);
  let drift = returnNoise(st * vec2f(2.4, 1.7) + wave.yz * 0.7);
  let grain = returnNoise(st * 83.0);
  let ripple = returnNoise(vec2f(st.x * 11.3 + drift * 0.87, st.y * 1.27 + wave.x * 4.0));
  let scatter = vec3f(0.029, 0.025, 0.038) * fill * (0.81 + 0.22 * drift + 0.16 * grain);
  let focus = 0.50 + 0.54 * ripple + 0.18 * wave.w;
  let glint = smoothstep(0.63, 1.1, ripple + 0.23 * wave.w + 0.10 * grain);
  let hot = 0.42 * glint * smoothstep(0.65, 1.0, h) * panel;
  let crown = vec3f(0.020, 0.076, 0.131) * (focus + hot) * panel * pow(h, 4.2);
  let bed = mix(returnNoise(p.xy * vec2f(27.0, 55.0) + wave.yz), 0.5, daylight * 0.56);
  let bounce = exp(-height * 2.25) * (0.65 + 0.40 * bed + 0.17 * wave.w);
  let contact = 0.36 + 0.64 * smoothstep(0.0, 0.17, height + (bed - 0.5) * 0.07);
  let reflected = vec3f(0.020, 0.083, 0.143) * bounce * fill;
  // Diffuse sand return is broadest below a fixture. It falls off up
  // the back pane and reaches the water behind the arch through the gap.
  let lift = daylight * 0.57 * exp(-height * 2.9) * panel;
  let backscatter = vec3f(0.024, 0.097, 0.108) * lift * (0.72 + 0.46 * drift);
  // The directional reflection supplies the remaining light at the join.
  let spill = mix(contact, 1.0, daylight * 0.36);
  return (scatter + crown + reflected + backscatter) * spill;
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
