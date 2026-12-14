import { LIGHT_SHAFT_BAND_CENTERS, WATER_SURFACE_Y } from './underwater-optics'

// Use the same three modules for the light shafts, incident light and rear spill.
const centers = LIGHT_SHAFT_BAND_CENTERS.map(x => x.toFixed(2)).join(', ')
const waterDepth = (WATER_SURFACE_Y + 2.8).toFixed(2)
export const REEF_LED_Z = -1.3

// Shared scalar math for the two native shader languages. Apply in linear
// light after the existing PBR shading, so shadows and tissue detail survive.
export function fixtureShader(language: 'wgsl' | 'glsl') {
  const gpu = language === 'wgsl'
  const scalar = gpu ? 'let' : 'float'
  const vector = gpu ? 'let' : 'vec3'
  const v3 = gpu ? 'vec3f' : 'vec3'
  return `
${gpu ? 'fn reefFixture(p: vec3f, up: f32, fish: f32) -> vec3f' : 'vec3 reefFixture(vec3 p, float up, float fish)'} {
  ${scalar} depth = clamp((${WATER_SURFACE_Y} - p.y) / ${waterDepth}, 0.0, 1.0);
  ${vector} dx = (${v3}(p.x) - ${v3}(${centers})) / (1.04 + 0.82 * depth);
  ${scalar} dz = (p.z - (${REEF_LED_Z})) / (2.15 + 1.4 * depth);
  ${scalar} pool = dot(exp(-dx * dx), ${v3}(0.98, 1.08, 0.95)) * exp(-dz * dz);
  ${scalar} crown = smoothstep(-0.38, 0.76, up);
  ${scalar} reach = (0.38 + 0.92 * pool) * (1.12 - 0.55 * depth * depth);
  ${vector} shade = ${v3}(0.32, 0.41, 0.60);
  ${vector} daylight = ${v3}(0.99, 1.10, 1.28);
  ${vector} lit = mix(shade, daylight, crown) * reach;
  return mix(lit, mix(${v3}(0.63, 0.69, 0.83), daylight, crown) * (0.86 + 0.30 * pool), fish);
}
`
}

// Dark rear glass retains a little scattered fixture light near the top.
// Avoid an independent animated light pattern behind the volumetric shafts.
export function rearWaterShader(language: 'wgsl' | 'glsl') {
  const gpu = language === 'wgsl'
  const scalar = gpu ? 'let' : 'float'
  const vector = gpu ? 'let' : 'vec3'
  const v3 = gpu ? 'vec3f' : 'vec3'
  return `
${gpu ? 'fn rearWater(p: vec3f) -> vec3f' : 'vec3 rearWater(vec3 p)'} {
  ${scalar} h = clamp((p.y + 2.8) / ${waterDepth}, 0.0, 1.0);
  ${vector} dx = (${v3}(p.x) - ${v3}(${centers})) / 2.2;
  ${scalar} spill = dot(exp(-dx * dx), ${v3}(0.82, 1.0, 0.76));
  ${vector} deep = ${v3}(0.0012, 0.005, 0.012);
  ${vector} scatter = ${v3}(0.0015, 0.029, 0.044) * smoothstep(0.20, 1.0, h);
  ${vector} glow = ${v3}(0.002, 0.063, 0.095) * pow(h, 6.0);
  return deep + (scatter + glow) * spill;
}
`
}
