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
// Emphasize dominant top-down overhead LED illumination with rich overhang & ventral shadow contrast.
export const fixtureShader = `
fn reefFixture(p: vec3f, up: f32, fish: f32, shade: vec3f, crownColor: vec3f, fishShade: vec3f, fishCrown: vec3f) -> vec3f {
  let depth = clamp((${WATER_SURFACE_Y} - p.y) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / (1.02 + 0.80 * depth);
  let dz = (p.z - (${z})) / (2.10 + 1.35 * depth);
  let pool = dot(exp(-dx * dx), vec3f(0.98, 1.08, 0.95)) * exp(-dz * dz);
  let crown = smoothstep(-0.20, 0.78, up);
  let reach = (0.25 + 1.08 * pool) * (1.16 - 0.50 * depth * depth);
  let lit = mix(shade * 0.84, crownColor * 1.06, crown) * reach;
  let fishLit = mix(fishShade * 0.72, fishCrown * 1.10, crown) * (0.76 + 0.40 * pool);
  return mix(lit, fishLit, fish);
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

// Physically grounded deep-navy aquarium back glass panel: cohesive lateral LED
// wall illumination reaches into the upper-left and upper-right corners consistently
// with the illuminated lower-reef flanks instead of dropping into pitch-black void (AQ-240).
export const rearWaterShader = `
fn rearWater(p: vec3f, bottomCol: vec3f, midCol: vec3f, upperCol: vec3f, crownCol: vec3f, archCol: vec3f) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / 2.70;
  let spill = dot(exp(-dx * dx), vec3f(0.84, 1.00, 0.82));
  let broadSpill = 0.56 + 0.44 * clamp(spill, 0.0, 1.08);
  let sideWall = 0.42 + 0.58 * clamp(spill, 0.0, 1.0);
  let deepNavy = bottomCol * 0.72;
  let midSapphire = midCol * 0.62 * smoothstep(0.04, 0.82, h) * broadSpill;
  let upperTeal = upperCol * 0.48 * smoothstep(0.36, 1.0, h) * sideWall;
  let crownGlow = crownCol * 0.52 * pow(h, 4.4) * sideWall;
  let d = vec2f(p.x / 1.85, (h - 0.18) / 0.24);
  let archDepth = exp(-dot(d, d)) * archCol * 0.42;
  let seamTuck = mix(0.82, 1.0, smoothstep(0.0, 0.24, h));
  return (deepNavy + midSapphire + upperTeal + crownGlow + archDepth) * seamTuck;
}
`

// The rear glass panel catches faint fixture glare, subtle glass biofilm/mineral
// variation, occasional tiny lower-pane coralline specks, and soft pale sand return
// right above the substrate join so the rear floor blends organically into the back wall.
export const reefReturnShader = `
fn reefReturn(p: vec3f, wave: vec4f, daylight: f32) -> vec3f {
  let h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  let dx = (vec3f(p.x) - vec3f(${centers})) / mix(2.55, 1.45, h);
  let panel = dot(exp(-dx * dx), vec3f(0.84, 1.0, 0.82));
  let fill = 0.48 + 0.52 * min(panel, 1.0);
  let height = max(0.0, p.y - (${REAR_SAND.y}));
  let st = vec2f(p.x - 0.07 * height, p.y);
  let drift = returnNoise(st * vec2f(2.4, 1.7) + wave.yz * 0.7);
  let grain = returnNoise(st * 83.0);
  let ripple = returnNoise(vec2f(st.x * 11.3 + drift * 0.87, st.y * 1.27 + wave.x * 4.0));
  // Subtle physical acrylic/glass panel sheen + faint lower-wall coralline micro-specks.
  let paneFilm = returnNoise(p.xy * vec2f(4.6, 3.8));
  let speckField = returnNoise(p.xy * vec2f(17.5, 19.0)) * returnNoise(p.xy * vec2f(7.2, 6.4) + vec2f(3.1, 1.7));
  let corallineSpecks = smoothstep(0.68, 0.82, speckField) * (1.0 - smoothstep(0.18, 0.56, h)) * fill;
  let scatter = vec3f(0.018, 0.022, 0.038) * fill * (0.76 + 0.24 * paneFilm + 0.14 * grain)
    + vec3f(0.026, 0.010, 0.024) * corallineSpecks;
  let focus = 0.42 + 0.52 * ripple + 0.20 * wave.w;
  let glint = smoothstep(0.66, 1.08, ripple + 0.24 * wave.w + 0.10 * grain);
  let hot = 0.42 * glint * smoothstep(0.70, 1.0, h) * panel;
  let crown = vec3f(0.014, 0.056, 0.108) * (focus + hot) * (0.45 + 0.55 * panel) * pow(h, 4.6);
  let bed = mix(returnNoise(p.xy * vec2f(27.0, 55.0) + wave.yz), 0.5, daylight * 0.56);
  let bounce = exp(-height * 2.05) * (0.56 + 0.44 * bed + 0.16 * wave.w);
  let contact = 0.58 + 0.42 * smoothstep(0.0, 0.26, height + (bed - 0.5) * 0.09);
  let reflected = vec3f(0.018, 0.070, 0.132) * bounce * fill;
  // Diffuse sand return feathers smoothly above the rear sand join under the fixtures.
  let lift = daylight * 0.46 * exp(-height * 2.35) * (0.40 + 0.60 * panel);
  let backscatter = vec3f(0.020, 0.078, 0.108) * lift * (0.72 + 0.46 * drift);
  let spill = mix(contact, 1.0, daylight * 0.36);
  return (scatter + crown + reflected + backscatter) * spill;
}
`

// Discrete overhead LED fixture footprints: localized cones beneath each
// fixture bank instead of one overlapping full-width ocean light curtain.
export const shaftFootprintShader = `
fn shaftFootprint(p: vec3f) -> f32 {
  let depth = max(0.0, ${WATER_SURFACE_Y} - p.y);
  let dx = min(abs(p.x), abs(abs(p.x) - ${spacing})) / (0.84 + 0.18 * depth);
  let dz = (p.z - (${z})) / (1.42 + 0.25 * depth);
  return 1.0 - smoothstep(0.04, 1.0, dx * dx + dz * dz);
}
`
