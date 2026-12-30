import type { SurfaceInputs } from './surface-inputs'
import { STRAND_SHOULDER } from './strand-flow'
import { corallites, reliefNormal } from './webgpu-corallites'
import type { WebGPUCoralPolypUniforms } from './webgpu-motion'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { attribute, float, mix, modelWorldMatrix, positionGeometry, reference, smoothstep, uv, vec3, vec4, vertexColor, wgslFn } from 'three/tsl'

function liveScalar(source: { value: number }): Node<'float'> {
  return reference('value', 'float', source) as Node<'float'>
}

function sweeperStrandMask(seed: Node<'float'>): Node<'float'> {
  return smoothstep(0.74, 0.94, seed.mul(73.1).add(1.37).sin().mul(43758.5453).fract()) as Node<'float'>
}

// A narrow pale streak follows the long axis of the inflated tissue. Filter
// against the actual width of a pixel on the stalk, including at silhouette.
const filaments = wgslFn<[Node, Node, Node]>(`
fn filaments(crossSection: vec2f, mask: vec2f, fleck: f32) -> f32 {
  let angle = atan2(crossSection.y, crossSection.x + 0.0001);
  let w = mask.x;
  let phase = mask.y * 37.0;
  let line = sin(angle * 19.0 + phase + 0.52 * sin(5.0 * angle - w * 12.0) + 0.33 * fleck);
  let fade = 1.0 - smoothstep(0.18, 0.62, length(fwidth(crossSection)));
  return smoothstep(0.55, 0.99, line) * fade * smoothstep(0.73, 0.88, w) * (0.55 + 0.45 * fleck);
}`)

// The same filtered mottling used between coral cups breaks up the long
// pale lines. Sample in the resting shape so the pigment moves with the tip.
function tentacleDetail(map: DataTexture) {
  const grain = corallites(map, .008).b.mul(2).sub(1)
  const stripe = filaments(uv(), uv(1), grain) as Node<'float'>
  return { grain, stripe }
}

function shadeBubble(
  node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  const mask = uv(1), t = mask.x, seed = mask.y
  const light = smoothstep(-.68, .74, up)
  const { grain, stripe } = tentacleDetail(map)
  const hue = seed.mul(27).sin().mul(.5).add(.5)
  const warm = seed.mul(46).cos().mul(.5).add(.5)
  // Deep plum-rose core transitioning smoothly into warm translucent coral-peach
  // stalks and glowing pearlescent apricot-ivory tips (matching the reef guide).
  const base = vec3(.44, .215, .195)
  const core = mix(vec3(.22, .062, .068), base, smoothstep(.02, .32, t))
  const stem = mix(vec3(.74, .235, .215), vec3(.60, .255, .195), hue)
  const crown = mix(vec3(.96, .33, .265), vec3(1.04, .44, .225), seed)
  const cap = smoothstep(.845, .988, t.add(hue.mul(.035).sub(.02)))
  const pearl = mix(vec3(1.0, .74, .62), vec3(.98, .86, .70), warm)
  let color = mix(core, stem, smoothstep(.06, .52, t))
  color = mix(color, crown, smoothstep(.42, .82, t))
  color = mix(color, pearl, cap.mul(.86))
  color = color.mul(grain.mul(.28).add(1)).add(stripe.mul(.22))
  // A delicate pinpoint of rose-crimson pigment at the apex of the translucent papilla.
  color = mix(color, vec3(.88, .17, .23), smoothstep(.972, .999, t).mul(.62))
  // Soft water-filled subsurface scatter across the upper stalks and pearl tips
  // while keeping the shaded core grounded and rich.
  const exposed = smoothstep(.18, .94, t)
  const wrap = exposed.mul(light.mul(-.20).add(.42)).add(t.mul(.10))
  const edge = rim.pow(1.9).mul(exposed).mul(.84)
  const tipResponse = cap.mul(light.mul(.34).add(.16))
  const glow = vec3(.96, .58, .44)
  const transmission = wrap.add(smoothstep(.08, .56, t).mul(.32))
  const freckles = smoothstep(.54, .96, grain).mul(smoothstep(.44, .82, t))
  let emission = color.mul(transmission.add(edge)).add(glow.mul(tipResponse)).add(freckles.mul(.26))
  node.roughnessNode = mix(float(.58), float(.34), exposed).add(grain.mul(.065))
  const sky = attribute('exposure', 'float')
  const stemFluoro = mix(vec3(1.12, .20, .30), vec3(1.22, .34, .14), hue).mul(exposed.mul(.38).add(edge.mul(.44)))
  const tipFluoro = mix(vec3(1.26, .42, .38), vec3(1.30, .62, .22), warm).mul(cap.mul(.88).add(stripe.mul(.18)))
  let fluorescence = stemFluoro.add(tipFluoro).mul(sky.mul(.75).add(.25))
  if (polypResponse) {
    fluorescence = fluorescence.mul(liveScalar(polypResponse.nightFluoro).mul(.16).add(1))
    emission = emission.add(glow.mul(cap.mul(.70).add(exposed.mul(.20))).mul(liveScalar(polypResponse.feedingPuff)).mul(.16))
  }
  return { color: color.mul(exposed.mul(.36).add(.54)).mul(sky), emission: emission.mul(sky.mul(.66).add(.34)), fluorescence }
}

function shadePlate(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
) {
  const detail = corallites(map, .0078)
  const grain = corallites(map, .0037)
  const growth = attribute('plateMargin', 'float')
  const top = smoothstep(-.44, .52, up)
  const fleck = detail.b.add(grain.b).sub(1)
  const lip = smoothstep(.62, .98, growth.add(fleck.mul(.41)).sub(detail.g.mul(.21)))
  const nodules = detail.r.mul(.75).sub(detail.g.mul(.63)).add(grain.r.mul(.41))
    .add(fleck.mul(.56)).add(.82)
  const velvetBase = base.mul(vec3(0.88, 0.34, 0.30)).min(vec3(.56, .17, .075))
  const rust = velvetBase.mul(vec3(.92, .98, .65)).add(vec3(.24, .083, .014))
  const tissue = rust.mul(nodules).mul(top.mul(.25).add(.75))
  const ivory = vec3(1.12, .89, .72).mul(fleck.mul(.37).add(.98))
  const color = mix(tissue, ivory, lip.mul(top.mul(.31).add(.68)))
  node.normalNode = reliefNormal(detail.a.mul(.0053).add(grain.a.mul(.0033)).mul(lip.mul(-.40).add(1)))
  node.roughnessNode = detail.b.mul(.15).add(.58).sub(lip.mul(.08))
  const scatter = mix(vec3(.64, .48, .31), vec3(.24, .19, .10), top)
  const edgeLight = lip.mul(top.mul(.41).add(.12)).add(rim.pow(2.2).mul(.038))
  const emission = color.mul(scatter).add(ivory.mul(edgeLight))
  const fluorescence = vec3(1.10, .32, .15).mul(detail.r.mul(.26).add(lip.mul(.61)))
    .mul(top.mul(.70).add(.30))
  return { color, emission, fluorescence }
}

// The short filaments already have a pinned base and two moving rows.
// Carve deep shaded emerald polyp valleys and billowing sunlit lime-chartreuse mounds.
function shadeCushion(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  const detail = corallites(map, .0088)
  const extension = uv(1).x, seed = uv(1).y
  const tip = smoothstep(.28, 1, extension)
  const light = smoothstep(-.55, .68, up)
  const p = positionGeometry.mul(31)
  const patch = p.x.add(p.z.sin()).sin().mul(p.z.sub(p.y).cos()).mul(.44).add(.48)
  // Match the sculpted macro mounds in sculptGreenCushion() so inter-mound
  // crevices stay deep shadowed emerald while sunlit hill crests glow lime-gold.
  const moundWave = positionGeometry.x.mul(14.5).add(positionGeometry.z.mul(6.2)).add(.6).sin()
    .mul(positionGeometry.z.mul(11).sub(positionGeometry.x.mul(4.8)).sub(.3).cos()).mul(.56)
    .add(positionGeometry.x.mul(21).sub(positionGeometry.z.mul(13)).add(1.1).cos().mul(.44))
  const moundLight = smoothstep(-.55, .68, moundWave)
  const deepValley = mix(vec3(.028, .115, .036), vec3(.018, .145, .072), patch)
  const base = vertexColor().rgb.mul(vec3(.46, .70, .32)).add(deepValley.mul(.70))
  const pigment = mix(vec3(.28, .80, .14), vec3(.86, 1.0, .14), seed)
  const rimColor = mix(vec3(.42, .84, .14), vec3(.22, .72, .26), patch)
  const valleyShade = detail.b.mul(.62).add(.54).sub(detail.g.mul(.84)).clamp(0.18, 1.38)
    .mul(moundLight.mul(.50).add(.50))
  const sunTips = pigment.mul(tip).mul(moundLight.mul(.50).add(.58)).mul(light.mul(.44).add(.58))
  const color = base.mul(valleyShade).add(rimColor.mul(detail.r).mul(.58)).add(sunTips.mul(1.06))
    .mul(light.mul(.28).add(.72))
  node.vertexColors = false
  node.roughnessNode = mix(float(.78), float(.36), tip.mul(moundLight.mul(.4).add(.6)))
  node.normalNode = reliefNormal(detail.a.mul(.0046))
  const velvetRim = rim.pow(1.85).mul(.36).mul(moundLight.mul(.45).add(.55))
  const glow = light.mul(.24).add(.14).add(velvetRim)
  const gfp = mix(vec3(.14, 1.14, .22), vec3(.62, 1.28, .10), seed)
  const fluorescence = gfp.mul(tip.mul(.92).add(detail.r.mul(.32)).add(rim.pow(2.0).mul(.28)))
    .mul(moundLight.mul(.42).add(.58)).mul(light.mul(.62).add(.38))
  return { color, emission: color.mul(tip.mul(glow).add(detail.r.mul(.18)).add(light.mul(.05).add(.035))), fluorescence }
}

// Work in the moving cup's own coordinates. Fade ridges where their arc
// length falls below a pixel, especially on the foreshortened back row.
const oralDisc = wgslFn<[Node, Node, Node]>(`
fn oralDisc(p: vec2f, phase: f32, grain: f32) -> vec4f {
  let angle = atan2(p.y, p.x + 0.0001);
  let r = length(p);
  let pixel = max(length(dpdx(p)), length(dpdy(p)));
  let bend = sin(angle * 5.0 + r * 6.0 + phase * 43.0);
  let edge = r + (0.038 * bend + 0.052 * grain) * min(1.0, r * 2.5);
  let visible = 1.0 - smoothstep(0.055, 0.20, pixel / max(r, 0.08));
  let ribs = cos(24.0 * angle + 0.69 * bend + phase * 31.0 + 1.4 * grain);
  let folds = ribs * visible * smoothstep(0.16, 0.40, r) * (1.0 - smoothstep(0.76, 0.97, r));
  let axis = vec2f(cos(phase * 9.0), sin(phase * 9.0));
  let slit = length(vec2f(dot(p, axis), dot(p, vec2f(-axis.y, axis.x)) * 0.34));
  let mouth = 1.0 - smoothstep(0.014, 0.050 + 0.36 * pixel, slit);
  let lip = 1.0 - smoothstep(0.02, 0.15, abs(edge - 0.17));
  return vec4f(edge, folds, mouth * (1.0 - smoothstep(0.10, 0.32, pixel)), lip);
}`)

/**
 * Pure TypeScript reference for the upward-sun gate on zoanthid fluorescence &
 * stalk bounce so sunlit reef-crest mats stay vibrant while shadowed vertical
 * rock-wall patches integrate organically instead of glowing like cutout decals.
 */
export function evaluateZoanthidSunGate(upY: number): number {
  if (!Number.isFinite(upY)) return 0.22
  const t = Math.max(0, Math.min(1, (upY - -0.28) / (0.46 - -0.28)))
  const s = t * t * (3 - 2 * t)
  return 0.22 + 0.78 * s
}

function shadeZoanthids(
  node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  node.vertexColors = false
  const tissue = vertexColor().rgb, weight = uv(1).x, seed = uv(1).y
  const grain = corallites(map, .014).b.mul(2).sub(1)
  const disc = oralDisc(uv(), seed, grain) as Node<'vec4'>
  const column = smoothstep(.14, .31, weight)
  const lash = smoothstep(.33, .84, weight)
  const sun = smoothstep(-.28, .46, up)
  const sunGate = sun.mul(.78).add(.22)
  const sky = attribute('exposure', 'float')

  // The vertex rings already carry this polyp's three pigments. Darken
  // the fold beneath the fringe rather than painting a second set of rings.
  const fleck = grain.mul(.37).add(seed.mul(32).cos().mul(.09)).add(1)
  const crease = smoothstep(.50, .70, disc.x).mul(smoothstep(.70, .86, disc.x).oneMinus())
  const relief = disc.y.mul(.14).add(disc.w.mul(.54)).sub(crease.mul(.52)).add(.80)
  const throat = disc.z.mul(-.78).add(1)
  const tips = smoothstep(.38, 1, weight)
  const pulp = tissue.mul(vec3(1.11, .95, .78)).mul(relief).add(vec3(.046, .036, .031))
    .add(vec3(.23, .16, .074).mul(tips)).mul(throat)
  const stem = vec3(.15, .10, .092).add(tissue.mul(.14))
  const color = mix(stem, pulp, column).mul(fleck)
  node.normalNode = reliefNormal(disc.y.mul(.00039).add(disc.w.mul(.0012))
    .sub(disc.z.mul(.0014)).add(grain.mul(.00065)).mul(column))
  node.roughnessNode = mix(float(.70), float(.52), column).add(grain.mul(.069)).sub(disc.w.mul(.09))

  // The back of a thin lash can be lit through the crown even when its own
  // normal points down. The same colony on a steep wall sees less sky.
  const axis = modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz.normalize()
  const overhead = smoothstep(.24, .94, axis.y)
  const wrap = rim.mul(rim).mul(.29).add(.21)
  const through = sun.oneMinus().mul(lash.mul(.72).add(.44)).mul(overhead.mul(.85).add(.15))
  const crownGlow = disc.w.mul(.58).add(lash.mul(.37)).add(wrap).mul(sunGate).add(through)
  const glow = crownGlow.mul(column).add(column.oneMinus().mul(.14).mul(sunGate))
  const excitation = column.mul(sunGate).mul(sky.mul(.62).add(.38)).mul(overhead.mul(.48).add(.52))
  const eye = smoothstep(.19, .54, disc.x).oneMinus().mul(throat)
  let fluorescence = tissue.mul(disc.w.mul(.65).add(eye.mul(.47)).add(lash.mul(.77))).mul(excitation)
  let outColor = color.mul(sky.mul(.62).add(.38)).mul(overhead.mul(.24).add(.76))
  if (polypResponse) {
    const skirtDim = liveScalar(polypResponse.nightMotion).mul(lash).mul(-.26).add(1)
    outColor = outColor.mul(skirtDim)
    fluorescence = fluorescence.mul(skirtDim)
      .add(tissue.mul(eye).mul(.64).mul(excitation).mul(liveScalar(polypResponse.nightFluoro)))
  }
  return { color: outColor, emission: color.mul(glow).mul(sky.mul(.48).add(.52)), fluorescence }
}

// Shared plush septa field in the rosette's exact polar UV orientation
// (atan2(-disc.y, disc.x) matches acan-tissue.ts angle) so pigment marbling,
// wet specular highlights, and normal relief ride cleanly along the 3D lobes.
const septa = wgslFn<[Node, Node]>(`
fn septa(disc: vec2f, seed: f32) -> vec4f {
  let r = length(disc);
  let angle = atan2(-disc.y, disc.x + 0.00001);
  let phase = seed * 23.0;
  let warp = 0.85 * sin(3.0 * angle + phase + 4.5 * r) + 0.42 * cos(5.0 * angle - phase * 0.7 + 7.5 * r);
  let lobePhase = 13.0 * angle + phase + 1.05 * warp;
  let pillow = 0.5 + 0.5 * cos(lobePhase);
  let plush = pow(pillow, 0.58);
  let subFold = 0.5 + 0.5 * cos(26.0 * angle + phase * 1.4 - 1.3 * warp + 8.0 * r);
  let papilla = 0.5 + 0.5 * sin(92.0 * r + 1.45 * sin(lobePhase * 0.5) + phase + 2.2 * sin(3.0 * angle - phase));
  let sectorSwell = 0.5 + 0.5 * sin(4.0 * angle - phase * 1.3 + 3.0 * r);
  let visible = smoothstep(0.06, 0.20, r) * (1.0 - smoothstep(0.452, 0.484, r));
  // Narrow, broken, organic radial flames & speckled rings riding only along
  // the raised inner-to-mid pillow shoulders so the vivid scarlet body dominates.
  let crownZone = smoothstep(0.13, 0.26, r) * (1.0 - smoothstep(0.37, 0.465, r));
  let breakUp = 0.52 + 0.48 * sin(5.0 * angle - phase * 1.7 + 14.0 * r);
  let flame = smoothstep(0.68, 0.99, plush * (0.76 + 0.24 * sectorSwell) + 0.20 * (subFold - 0.5) + 0.16 * (papilla - 0.5)) * breakUp * crownZone;
  let relief = (plush - 0.46) + 0.22 * (subFold - 0.5) * plush;
  let slit = abs(disc.x * cos(phase) + disc.y * sin(phase));
  return vec4f(visible * relief, flame, papilla * (0.45 + 0.55 * plush) * visible, slit);
}`)

function shadeAcan(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  node.vertexColors = false
  const disc = uv().sub(.5), r = disc.length(), seed = uv(1).y
  const tips = vertexColor().a.oneMinus()
  const grain = corallites(map, .009)
  const fineGrain = corallites(map, .0042)
  const bands = septa(disc, seed) as Node<'vec4'>
  const flesh = smoothstep(.06, .38, uv(1).x)
  const edge = smoothstep(.385, .482, r)
  const mouth = smoothstep(.022, .078, r.add(grain.b.sub(.5).mul(.015))).oneMinus()
  const oral = smoothstep(.090, .218, r).oneMinus()
  const slit = smoothstep(.006, .019, bands.w).oneMinus().mul(mouth)
  const hue = seed.mul(31).sin().mul(.5).add(.5)
  const mottle = grain.b.mul(.40).add(fineGrain.b.mul(.24)).add(.68)
  // Luminous Micromussa lordhowensis scarlet-vermilion palette matching the
  // goal guide: rich ruby-crimson in septal clefts, fiery tangerine-scarlet on
  // inflated pillow domes, and delicate broken coral-ivory / peach-silver veins.
  const valleyRed = mix(vec3(.13, .009, .007), vec3(.21, .016, .008), hue)
  const pillowRed = mix(vec3(.82, .062, .012), vec3(.94, .135, .018), hue)
  const warmFlame = mix(vec3(.98, .58, .35), vec3(.90, .70, .58), hue)
  const coolRimHint = vec3(.38, .52, .58)
  const lobeFill = bands.x.mul(1.38).add(.54).clamp(0, 1)
  const contact = vertexColor().rgb.mul(.44).add(.56)
  let color = mix(valleyRed, pillowRed, lobeFill)
  // Preserve subtle authored coral tonal variation without washing out red chroma.
  color = color.mul(.88).add(base.mul(vec3(.16, .05, .04)))
  // Broken organic radial peach-ivory marbling along raised crown crests.
  const marble = bands.y.mul(grain.b.mul(.70).add(.44)).mul(fineGrain.b.mul(.48).add(.68)).clamp(0, 1)
  color = mix(color, warmFlame, marble.mul(.72))
  // Fine bumpy vesicular sheen on raised papillae.
  color = color.add(warmFlame.mul(bands.z.mul(.095)))
  // Subtle iridescent blue-grey sheen near outer rolled lip on alternating polyps
  // (echoing the upper-left Acan sheen in the reef guide) + deep burgundy tuck.
  const lipBand = smoothstep(.33, .43, r).mul(smoothstep(.44, .484, r).oneMinus())
  color = mix(color, coolRimHint, lipBand.mul(hue.mul(.18)).mul(rim.pow(1.4)))
  color = mix(color, vec3(.14, .018, .016), edge.mul(.58))
  // Deep velvety maroon-plum oral well with subtle emerald-olive mouth slit.
  color = mix(color, mix(vec3(.075, .015, .022), vec3(.13, .026, .014), hue), oral.mul(.82))
  color = mix(color, vec3(.14, .30, .14), mouth.mul(.78))
  color = color.mul(slit.mul(-.76).add(1)).mul(contact)
  color = color.mul(mottle).add(fineGrain.r.mul(.028))
  // Soft translucent coral-peach feeder tentacles nestled around the oral rim.
  const feeder = mix(vec3(.32, .085, .045), vec3(.90, .62, .42), smoothstep(.42, .96, tips))
  color = mix(color, feeder, smoothstep(.05, .30, tips))
  // Darkened porous corallum skeleton underneath so no flat purple disc shows.
  const skeleton = mix(vec3(.055, .038, .042), vec3(.095, .068, .074), grain.b).mul(contact)
  color = mix(skeleton, color, flesh)
  const light = smoothstep(-.58, .80, up)
  // Restrained, saturated crimson-orange subsurface scatter (low enough that ACES
  // keeps deep juicy red saturation instead of desaturating to pastel peach!).
  const domeGlow = lobeFill.mul(.12).add(marble.mul(.10))
  const fill = light.mul(-.10).add(.20).add(rim.pow(2.2).mul(.36)).add(domeGlow)
  const sssTint = mix(color, vec3(.95, .14, .025), .45)
  let emission = sssTint.mul(fill.add(mouth.mul(.16)).add(tips.pow(3.2).mul(.42))).mul(flesh)
  // Glistening hydrated fleshy cushions (glossy taut crowns, velvety dark clefts).
  const fleshRough = mix(float(.62), float(.32), lobeFill.mul(.62).add(bands.z.mul(.38)).clamp(0, 1))
  node.roughnessNode = mix(float(.86), fleshRough, flesh)
  node.normalNode = reliefNormal(
    bands.x.mul(.0052).add(bands.z.mul(.0030)).add(grain.a.mul(.0024)).add(fineGrain.a.mul(.0016)),
  )
  const rfpBody = mix(vec3(1.24, .16, .06), vec3(1.32, .34, .06), hue)
  const gfpMouth = vec3(.14, 1.12, .40)
  const feederGlow = mix(vec3(1.18, .58, .18), vec3(.22, .94, .82), hue)
  let fluorescence = rfpBody.mul(marble.mul(.78).add(lobeFill.mul(.26)).add(rim.pow(2).mul(.32)).add(.10))
    .add(gfpMouth.mul(mouth.mul(.88)))
    .add(feederGlow.mul(tips.pow(2.8).mul(.66)))
    .mul(flesh)
  if (polypResponse) {
    const nightFluoro = liveScalar(polypResponse.nightFluoro)
    const feedPuff = liveScalar(polypResponse.feedingPuff)
    const nightFeeder = tips.pow(2.2).mul(flesh).mul(nightFluoro)
    fluorescence = fluorescence.mul(nightFluoro.mul(.14).add(1)).add(feederGlow.mul(nightFeeder).mul(.68))
    emission = emission
      .add(feederGlow.mul(nightFeeder).mul(.20))
      .add(color.mul(mouth.mul(.55).add(tips.mul(.45))).mul(flesh).mul(feedPuff).mul(.22))
  }
  return { color, emission, fluorescence }
}

// A few pale threads follow a strand's transported cross section. Estimate
// their angular width before atan2 so the seam cannot flicker in the flow.
const strandRibs = wgslFn<[Node, Node, Node, Node]>(`
fn strandRibs(section: vec2f, motion: vec2f, fleck: f32, ribs: f32) -> f32 {
  let p = max(length(dpdx(section)), length(dpdy(section))) * ribs;
  let fade = (1.0 - smoothstep(1.05, 3.10, p)) * smoothstep(0.52, 0.93, length(section));
  let angle = atan2(section.y, section.x + 0.0001);
  let bend = sin(3.0 * angle + motion.x * 8.0 + motion.y * 19.0);
  let wave = sin(angle * ribs + motion.y * 43.0 + 0.54 * bend + 0.63 * fleck);
  return smoothstep(0.17, 0.99, wave) * fade * (0.76 + 0.24 * bend);
}`)

function shadeEuphyllia(
  node: MeshStandardNodeMaterial, map: DataTexture, kind: 'hammer' | 'torch', up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  const hammer = kind === 'hammer'
  const shoulder = STRAND_SHOULDER[kind]
  const section = uv(), motion = uv(1), t = motion.x, seed = motion.y
  const grain = corallites(map, .0072).b.mul(2).sub(1)
  const reach = smoothstep(.045, shoulder, t)
  const sun = smoothstep(-.61, .76, up)
  const sky = attribute('exposure', 'float')
  const hue = seed.mul(29).sin().mul(.5).add(.5)
  const warm = seed.mul(47).cos().mul(.5).add(.5)
  const stripe = strandRibs(section, motion, grain, float(hammer ? 11 : 7)) as Node<'float'>

  // From the last bending ring to the apex. A hammer's pigment turns down
  // at both curled ends. On the torch it stops at the neck of the pearl.
  const profile = t.sub(shoulder).div(1 - shoulder)
  const cap = profile.add(grain.mul(.033)).add(hue.sub(.5).mul(hammer ? .07 : .23))
  const face = hammer ? cap.add(section.x.mul(section.x).mul(.068)).add(stripe.mul(.046)) : cap
  const lip = hammer ? smoothstep(.78, .994, face) : smoothstep(.34, .72, face)
  const crest = smoothstep(.912, 1.04, face)
  const column = reach.mul(lip.oneMinus())
  const thread = stripe.mul(column)
  const edge = rim.pow(1.65).mul(reach)
  const shaft = hammer
    ? mix(vertexColor().rgb.mul(vec3(.63, .53, .38)), vec3(.29, .128, .048), reach.mul(.95))
    : mix(vec3(.37, .125, .024), vec3(.28, .155, .026), hue)
  const neck = hammer
    ? mix(vec3(.249, .152, .032), vec3(.412, .20, .046), hue)
    : mix(vec3(.425, .389, .021), vec3(.106, .355, .039), warm)
  const tint = hammer
    ? mix(vec3(.027, .445, .36), vec3(.093, .548, .294), warm)
    : mix(vec3(.085, .593, .52), vec3(.224, .65, .396), hue)
  const ivory = hammer ? vec3(.60, .59, .21) : vec3(.78, .82, .72)
  const tintWeight = smoothstep(.58, shoulder + .03, t.add(grain.mul(.091)))
  const stalk = mix(shaft, neck, tintWeight.mul(.82).add(thread.mul(.16)))
  const tip = mix(tint, ivory, crest.mul(hammer ? .79 : .56))
  const color = mix(stalk, tip, lip).mul(grain.mul(hammer ? .25 : .43).add(1))
    .add((hammer ? vec3(.021, .061, .045) : vec3(.06, .082, .014)).mul(thread))
  const thin = hammer ? vertexColor().a.oneMinus() : reach.mul(.61)
  if (hammer) {
    // The sorted membrane already carries its thickness in vertex alpha.
    node.vertexColors = false
    const wall = smoothstep(.69, shoulder + .09, t).mul(-.73).add(1)
    node.opacityNode = thin.mul(rim.mul(-.41).add(.89)).mul(wall).oneMinus()
  }
  node.normalNode = reliefNormal(grain.mul(.00021).mul(reach).add(thread.mul(.00016)))
  node.roughnessNode = mix(float(.55), float(.328), lip).add(grain.mul(.055)).sub(thread.mul(.075))

  // Light scattered through a shaded wall carries the color of the column.
  // Restrict the cooler halo to the margin and the edge facing the lamp.
  const through = thin.mul(sun.mul(-.63).add(.96)).add(reach.mul(.09)).add(edge.mul(.69))
  const glow = lip.mul(sun.mul(.18).add(.092)).add(edge.mul(sun.mul(.54).add(.26)))
  const bounce = hammer ? float(.22) : reach.mul(-.28).add(.48)
  let emission = color.mul(through.add(bounce)).add(tint.mul(glow))
  const fluor = hammer
    ? mix(vec3(.064, 1.09, .64), vec3(.49, 1.21, .23), warm)
    : mix(vec3(.12, 1.18, .77), vec3(.48, 1.22, .34), hue)
  const veins = column.mul(hammer ? .09 : .28).add(thread.mul(.22))
  let fluorescence = fluor.mul(lip.mul(hammer ? .57 : .91).add(edge.mul(.45)).add(veins)).mul(sky.mul(.72).add(.28))
  if (polypResponse) {
    const night = liveScalar(polypResponse.nightFluoro)
    const feed = liveScalar(polypResponse.feedingPuff)
    const sweeper = sweeperStrandMask(seed).mul(lip.mul(.80).add(edge.mul(.37))).mul(night)
    fluorescence = fluorescence.mul(night.mul(hammer ? .11 : .24).add(1))
      .add(fluor.mul(sweeper).mul(hammer ? .34 : .62))
    emission = emission.add(fluor.mul(sweeper).mul(hammer ? .10 : .24))
      .add(tint.mul(lip.mul(.68).add(edge.mul(.23))).mul(feed).mul(.20))
  }
  return { color: color.mul(sky.mul(.84).add(.16)), emission: emission.mul(sky.mul(.66).add(.34)), fluorescence }
}

export function shadeCoralTissue(
  node: MeshStandardNodeMaterial,
  tissue: NonNullable<SurfaceInputs['tissue']> | 'hammer',
  map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  switch (tissue) {
    case 'hammer':
    case 'torch': return shadeEuphyllia(node, map, tissue, up, rim, polypResponse)
    case 'acan': return shadeAcan(node, map, base, up, rim, polypResponse)
    case 'zoanthid': return shadeZoanthids(node, map, up, rim, polypResponse)
    case 'cushion': return shadeCushion(node, map, up, rim)
    case 'plate': return shadePlate(node, map, base, up, rim)
    case 'bubble': return shadeBubble(node, map, up, rim, polypResponse)
  }
}
