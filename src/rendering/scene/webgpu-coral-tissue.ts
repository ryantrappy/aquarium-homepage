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

// Approximate the path through a rounded wall by its view chord. The
// pigment filters light on the far side most strongly through the centre.
// Keep this term under the same exposure and fixture gates as diffuse.
function throughTissue(rim: Node<'float'>, sun: Node<'float'>, thickness: Node<'float'>) {
  const chord = rim.oneMinus().mul(.86).add(.14)
  return chord.mul(thickness).negate().exp().mul(sun.mul(-.68).add(1))
}

function shadeBubble(
  node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  const mask = uv(1), t = mask.x, seed = mask.y
  const sky = attribute('exposure', 'float')
  const grain = corallites(map, .0051).b.mul(2).sub(1)
  const thread = strandRibs(uv(), mask, grain, float(9)) as Node<'float'>
  const rose = seed.mul(27).sin().mul(.5).add(.5)
  const warm = seed.mul(46).cos().mul(.5).add(.5)
  const sun = smoothstep(-.68, .80, up)
  const reach = smoothstep(.14, STRAND_SHOULDER.bubble, t)

  // Pigment follows the moving neck and narrows to a pale ring around
  // the papilla. Keep the colour on the sheltered side of each clear tip.
  const height = t.sub(STRAND_SHOULDER.bubble).div(1 - STRAND_SHOULDER.bubble)
  const mantle = height.add(grain.mul(.081)).add(warm.sub(.5).mul(.23)).add(thread.mul(.056))
  const cap = smoothstep(.38, .80, mantle)
  const nipple = smoothstep(.83, 1, height)
  const base = vec3(.43, .127, .060)
  const stem = mix(vec3(.94, .35, .135), vec3(.79, .095, .087), rose)
  const shaft = mix(base, stem, reach)
  const pearl = mix(vec3(.96, .246, .194), vec3(1.05, .595, .335), warm)
  const crest = mix(pearl, vec3(.99, .65, .56), nipple.mul(warm.mul(.47).add(.22)))
  const striae = thread.mul(reach).mul(cap.oneMinus())
  const tissue = mix(shaft, crest, cap).mul(grain.mul(.21).add(1))
    .add(vec3(.131, .095, .067).mul(striae))
  const freckles = smoothstep(.46, .93, grain).mul(reach)
  node.vertexColors = false
  node.normalNode = reliefNormal(grain.mul(.00013).mul(reach).add(striae.mul(.00018)))
  node.roughnessNode = mix(float(.58), float(.208), reach).add(grain.mul(.032)).add(rose.mul(.043))

  // Scattered light warms the backlit column. Thin edges and the free
  // end pass more of the cool overhead light than the common fleshy disc.
  const edge = rim.pow(1.75).mul(reach)
  const wrap = reach.mul(sun.mul(-.70).add(1.13)).add(.29)
  const glow = mix(vec3(1.18, .23, .179), vec3(1.19, .52, .27), warm)
  const thickness = reach.mul(-1.14).add(2.05).add(cap.mul(warm.mul(.72).add(.33)))
  const transmitted = throughTissue(rim, sun, thickness).mul(reach).mul(1.52)
  const highlights = edge.mul(.48).add(cap.mul(sun.mul(.51).add(.23))).add(transmitted)
  let emission = tissue.mul(wrap).add(glow.mul(highlights)).add(freckles.mul(.17))
  const stemFluoro = mix(vec3(.99, .15, .21), vec3(1.09, .305, .157), rose)
  let fluorescence = stemFluoro.mul(reach.mul(.39).add(edge.mul(.4)))
    .add(glow.mul(cap).mul(.65)).mul(sky.mul(.75).add(.25))
  if (polypResponse) {
    fluorescence = fluorescence.mul(liveScalar(polypResponse.nightFluoro).mul(.16).add(1))
    emission = emission.add(glow.mul(cap.mul(.70).add(reach.mul(.20))).mul(liveScalar(polypResponse.feedingPuff)).mul(.16))
  }
  return { color: tissue.mul(reach.mul(.35).add(.57)).mul(sky), emission: emission.mul(sky.mul(.78).add(.22)), fluorescence }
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
  const petal = growth.negate().clamp()
  const pit = grain.g.mul(.51).add(detail.g.mul(.36)).mul(petal.oneMinus())
  const porous = rust.mul(nodules).mul(top.mul(.25).add(.75)).mul(pit.oneMinus())
  // Broken growth bands cross the fan and end at the white calcifying lip.
  const p = positionGeometry
  const rings = p.xz.length().mul(154).add(p.y.mul(67)).add(detail.b.mul(3.2)).sin()
  const banded = porous.mul(rings.mul(.18).add(.94)).add(vec3(.22, .075, .038).mul(detail.r))
  const tissue = mix(banded, vec3(.81, .314, .139).mul(fleck.mul(.58).add(.93)), petal)
  const ivory = vec3(1.12, .89, .72).mul(fleck.mul(.37).add(.98))
  const color = mix(tissue, ivory, lip.mul(top.mul(.31).add(.68)))
  node.normalNode = reliefNormal(detail.a.mul(.0053).add(grain.a.mul(.0033)).sub(pit.mul(.0037)).add(rings.mul(.00087)).mul(lip.mul(-.40).add(1)))
  node.roughnessNode = detail.b.mul(.15).add(.68).sub(petal.mul(.29))
  const scatter = mix(vec3(.64, .48, .31), vec3(.24, .19, .10), top)
  const edgeLight = lip.mul(top.mul(.41).add(.12)).add(rim.pow(2.2).mul(.038))
  const emission = color.mul(scatter.add(petal.mul(.49))).add(ivory.mul(edgeLight))
  const fluorescence = vec3(1.10, .32, .15).mul(detail.r.mul(.26).add(lip.mul(.61)).add(petal.mul(.59)))
    .mul(top.mul(.70).add(.30))
  return { color, emission, fluorescence }
}

// Silky current-swept Green Star Polyps (Briareum) emerging from a fleshy
// dusty-purple/plum encrusting stolon mat rather than dark spiky turf.
function shadeCushion(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  const detail = corallites(map, .0058)
  const extension = uv(1).x, seed = uv(1).y
  const tip = smoothstep(.18, .78, extension)
  const crown = smoothstep(.48, .94, extension)
  const light = smoothstep(-.60, .64, up)
  const p = positionGeometry.mul(29)
  const patch = p.x.add(p.z.sin()).sin().mul(p.z.sub(p.y).cos()).mul(.46).add(.48)
  const deepValley = mix(vec3(.028, .115, .036), vec3(.018, .145, .072), patch)
  // Authentic dusty-plum/mauve Briareum encrusting stolon mat confined to the
  // base crevices and retracted valleys beneath silky glowing green star polyps.
  const stolon = mix(vec3(.23, .082, .175), vec3(.41, .145, .28), patch.mul(.62).add(detail.b.mul(.38)))
  const matMask = smoothstep(.10, .54, extension).oneMinus()
  const base = mix(vertexColor().rgb.mul(vec3(.22, .42, .18)).add(deepValley.mul(.44)), stolon, matMask.mul(.82))
  const starHeart = smoothstep(.62, .94, seed.mul(17).sin().mul(.5).add(.5)).mul(crown)
  const pigment = mix(vec3(.07, .60, .12), vec3(.68, 1.24, .14), patch.mul(.74).add(seed.mul(.26)))
  const petalTip = mix(pigment, vec3(.94, 1.12, .52), starHeart.mul(.36))
  const rimColor = mix(vec3(.20, .78, .18), vec3(.28, .92, .36), patch)
  const valleyShade = detail.b.mul(.54).add(.68).sub(detail.g.mul(.30)).clamp(0.46, 1.32)
  const color = base.mul(valleyShade).add(rimColor.mul(detail.r).mul(.44).mul(tip))
    .add(petalTip.mul(tip).mul(1.02))
    .mul(light.mul(.32).add(.68))
  node.vertexColors = false
  // Wet hydrated mucus sheen on silky emerald star-polyp filaments and fleshy plum mat.
  node.roughnessNode = mix(float(.34), float(.16), tip).add(detail.b.mul(.04)).clamp(.13, .42)
  node.normalNode = reliefNormal(detail.a.mul(.0030).sub(detail.g.mul(.0016)).mul(matMask))
  const glow = light.mul(.18).add(.30).add(rim.pow(1.85).mul(.38))
  const gfp = mix(vec3(.12, 1.24, .28), vec3(.56, 1.36, .12), seed)
  const fluorescence = gfp.mul(tip.mul(.98).add(crown.mul(.44)).add(rim.pow(1.9).mul(.34))).mul(light.mul(.68).add(.32))
  const transmitted = petalTip.mul(extension).mul(light.mul(-.38).add(.90))
    .add(stolon.mul(matMask).mul(.24))
  return { color, emission: color.mul(tip.mul(glow).add(detail.r.mul(.16)).add(.11)).add(transmitted), fluorescence }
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

  // The vertex rings already carry this polyp's three pigments. Add subtle
  // world-position morph warmth so adjacent mats read as distinct natural colonies.
  const colonyPos = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz
  const morphShift = colonyPos.x.mul(3.7).add(colonyPos.z.mul(5.3)).sin().mul(.5).add(.5)
  const morphTint = mix(vec3(1.16, .92, .74), vec3(.96, 1.06, 1.04), morphShift)
  const fleck = grain.mul(.34).add(seed.mul(32).cos().mul(.12)).add(1)
  const crease = smoothstep(.50, .70, disc.x).mul(smoothstep(.70, .86, disc.x).oneMinus())
  const relief = disc.y.mul(.12).add(disc.w.mul(.44)).sub(crease.mul(.34)).add(.82)
  const throat = disc.z.mul(-.74).add(1)
  const tips = smoothstep(.38, 1, weight)
  const pulp = tissue.mul(morphTint).mul(relief).add(vec3(.042, .034, .030))
    .add(vec3(.135, .112, .072).mul(tips)).mul(throat)
  const stem = vec3(.145, .085, .092).add(tissue.mul(.32)).mul(grain.mul(.18).add(1))
  const color = mix(stem, pulp, column).mul(fleck)
  node.normalNode = reliefNormal(disc.y.mul(.00034).add(disc.w.mul(.00135))
    .sub(disc.z.mul(.0013)).add(grain.mul(.00058)).mul(column))
  // Wet gelatinous mucus sheen across rounded buds, oral domes, and soft skirt lashes.
  node.roughnessNode = mix(float(.34), float(.14), column).add(lash.mul(.04)).add(grain.mul(.032)).sub(disc.w.mul(.05)).clamp(.10, .42)

  // The back of a thin lash can be lit through the crown even when its own
  // normal points down. The same colony on a steep wall sees less sky.
  const axis = modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz.normalize()
  const overhead = smoothstep(.24, .94, axis.y)
  const wrap = rim.pow(1.75).mul(.42).add(.24)
  const through = sun.oneMinus().mul(lash.mul(1.22).add(.42)).mul(overhead.mul(.85).add(.15))
  const crownGlow = disc.w.mul(.64).add(lash.mul(.44)).add(wrap).mul(sunGate).add(through)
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

// Rotate an elliptical opening with each head. The narrow slit sits inside
// a softer rim, recessed below the oral disc.
const acanMouth = wgslFn<[Node, Node, Node]>(`
fn acanMouth(disc: vec2f, seed: f32, grain: f32) -> vec2f {
  let axis = vec2f(cos(seed * 33.0), sin(seed * 33.0));
  let along = dot(axis, disc);
  let across = dot(vec2f(-axis.y, axis.x), disc) + 0.004 * grain + 0.006 * sin(61.0 * along + seed * 13.0);
  let width = 0.034 + 0.007 * cos(seed * 37.0);
  let p = vec2f(along / 0.077, across / width);
  let lip = 1.0 - smoothstep(0.66, 1.30, length(p));
  let slit = 1.0 - smoothstep(0.44, 0.96, length(p * vec2f(1.22, 3.2)));
  return vec2f(lip, slit);
}`)

function shadeAcan(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  node.vertexColors = false
  const disc = uv().sub(.5), r = disc.length(), seed = uv(1).y
  const fold = vertexColor(), tips = fold.a.oneMinus()
  const flesh = smoothstep(.05, .38, uv(1).x)
  const detail = corallites(map, .004)
  const grain = detail.b.mul(2).sub(1)
  const mottling = corallites(map, .013)
  const patch = mottling.b.add(grain.mul(.18))
  const mouth = acanMouth(disc, seed, grain) as Node<'vec2'>
  const hue = seed.mul(31).sin().mul(.5).add(.5)
  const warm = seed.mul(17).sin().mul(.5).add(.5)
  const roll = r.add(patch.sub(.5).mul(.038)).add(hue.sub(.5).mul(.039))
  const oral = smoothstep(.115, .189, roll).oneMinus()
  const wall = smoothstep(.426, .485, roll)
  const cushion = oral.oneMinus().mul(wall.oneMinus()).mul(fold.a)

  // The crests and beads are the actual displacements from inflateAcan.
  // Restore the small cyan flecks in the baked pigment between larger folds.
  const crest = fold.g, bead = fold.b
  const speck = smoothstep(.10, .48, base.b.add(grain.mul(.091)))
  const ridge = smoothstep(.855, 1.06, crest.add(grain.mul(.21)))
  const breakup = smoothstep(.24, .81, patch.add(bead.sub(.5).mul(.49)))
  const stripeWidth = warm.mul(.48).add(.28)
  const band = ridge.mul(breakup).mul(stripeWidth).add(speck.mul(.29)).clamp().mul(cushion)
  const granules = smoothstep(.08, .71, detail.g.add(detail.r.mul(.28)).add(grain.mul(.18)))
    .mul(bead.mul(.35).add(.74)).mul(cushion)
  const red = mix(vec3(.76, .033, .029), vec3(1.16, .193, .031), hue)
  const stripe = mix(vec3(.097, .71, .73), vec3(.57, .84, .60), warm)
  const contact = fold.r.mul(.55).add(.45)
  let color = red.mul(.72).add(base.mul(vec3(.21, .11, .055)))
  color = mix(color, stripe, band).mul(crest.mul(.32).add(.70))
  color = color.mul(grain.mul(.32).add(patch.mul(.42)).add(.57)).add(red.mul(granules.mul(.91)))
  color = mix(color, vec3(.26, .032, .015), wall.mul(.70))

  const basin = mix(vec3(.154, .021, .041), vec3(.39, .061, .029), hue)
  const throat = mix(basin, vec3(.027, .103, .083), crest.mul(.24).add(speck.mul(.24)))
  const lip = mix(vec3(.657, .128, .055), vec3(.732, .298, .168), warm)
  color = mix(color, throat, oral.mul(.987))
  color = mix(color, lip, mouth.x).mul(mouth.y.mul(-.93).add(1))
  const collar = smoothstep(.005, .034, roll.sub(.175).abs()).oneMinus()
  const membrane = mix(red.mul(.61), stripe, patch.mul(.68).add(.12))
  const feeder = mix(membrane, vec3(.89, .78, .52), smoothstep(.71, .997, tips))
  color = mix(color, feeder, collar.mul(.64).add(tips).clamp()).mul(contact)
  // The common foot has a single UV. Carry pits and mottled encrusting
  // pigment across it in model space, including in the gaps between heads.
  const skeleton = mix(vec3(.022, .018, .017), vec3(.25, .13, .104), smoothstep(.24, .87, patch))
    .mul(mottling.g.mul(-.64).add(.81)).add(fold.rgb.mul(.29))
  color = mix(skeleton, color, flesh)

  // Keep the existing baked normal and use much less relief on top of the
  // already raised ribs. Only the soft tissue carries fine granules.
  const vesicle = smoothstep(.51, .94, detail.r.add(grain.mul(.28))).mul(cushion)
  const height = granules.mul(.0012).add(vesicle.mul(.00094)).add(crest.mul(bead).mul(cushion).mul(.00071))
    .sub(mouth.y.mul(.0018))
  node.normalNode = reliefNormal(mix(mottling.a.mul(.006), height, flesh))
  node.roughnessNode = float(.81).sub(flesh.mul(.50)).sub(vesicle.mul(.067)).sub(crest.mul(flesh).mul(.049)).add(grain.mul(.036))

  const light = smoothstep(-.66, .78, up)
  const edge = rim.mul(rim)
  const fill = light.mul(-.28).add(.48).add(edge.mul(.37))
  // Light crosses the thinner tissue between septa and warms the
  // neighbouring pleat. Keep the mouth and the skeleton in shadow.
  const transmitted = throughTissue(rim, light, crest.mul(.99).add(.93))
    .mul(cushion).mul(contact).mul(bead.mul(.42).add(.94))
  const tipLight = tips.pow(3)
  let emission = color.mul(fill.add(tipLight.mul(.49))).add(stripe.mul(band).mul(.67))
    .add(red.mul(vec3(1.53, 2.15, 1.23)).mul(transmitted)).mul(flesh)
  const bodyGlow = mix(vec3(1.16, .16, .10), vec3(1.26, .36, .08), hue)
  const feederGlow = mix(vec3(.14, .96, .92), vec3(1.12, .86, .24), hue)
  let fluorescence = bodyGlow.mul(cushion.mul(.20).add(edge.mul(.18)).add(granules.mul(.25)).add(.062))
    .add(stripe.mul(band.mul(.88)))
    .add(lip.mul(mouth.x).mul(mouth.y.oneMinus()).mul(1.3))
    .add(feederGlow.mul(tipLight.mul(.49))).mul(flesh)
  if (polypResponse) {
    const night = liveScalar(polypResponse.nightFluoro)
    const feed = liveScalar(polypResponse.feedingPuff)
    const nightFeeder = tips.pow(2.2).mul(flesh).mul(night)
    fluorescence = fluorescence.mul(night.mul(.14).add(1)).add(feederGlow.mul(nightFeeder).mul(.68))
    emission = emission.add(feederGlow.mul(nightFeeder).mul(.20))
      .add(color.mul(mouth.x.mul(.55).add(tips.mul(.45))).mul(flesh).mul(feed).mul(.22))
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
  const lip = hammer ? smoothstep(.57, .966, face) : smoothstep(.19, .66, face)
  const crest = smoothstep(.912, 1.04, face)
  const column = reach.mul(lip.oneMinus())
  const thread = stripe.mul(column)
  const edge = rim.pow(2.1).mul(reach)
  const shaft = hammer
    ? mix(vertexColor().rgb.mul(vec3(.63, .53, .38)), vec3(.29, .128, .048), reach.mul(.95))
    : mix(vec3(.37, .125, .024), vec3(.28, .155, .026), hue)
  const neck = hammer
    ? mix(vec3(.249, .152, .032), vec3(.412, .20, .046), hue)
    : mix(vec3(.425, .389, .021), vec3(.106, .355, .039), warm)
  const tint = hammer
    ? mix(vec3(.015, .56, .48), vec3(.15, .69, .33), warm)
    : mix(vec3(.085, .593, .52), vec3(.224, .65, .396), hue)
  const ivory = hammer ? vec3(.47, .57, .32) : vec3(.78, .82, .72)
  const tintWeight = smoothstep(.58, shoulder + .03, t.add(grain.mul(.091)))
  const stalk = mix(shaft, neck, tintWeight.mul(.82).add(thread.mul(.16)))
  const tip = mix(tint, ivory, crest.mul(hammer ? .79 : .56))
  const color = mix(stalk, tip, lip).mul(grain.mul(hammer ? .25 : .43).add(1))
    .add((hammer ? vec3(.021, .061, .045) : vec3(.06, .082, .014)).mul(thread))
  const thin = hammer ? vertexColor().a.oneMinus() : reach.mul(.61)
  if (hammer) {
    // The sorted membrane already carries its thickness in vertex alpha.
    node.vertexColors = false
    const wall = smoothstep(.69, shoulder + .09, t).mul(-.22).add(1)
    node.opacityNode = thin.mul(rim.mul(-.41).add(.89)).mul(wall).oneMinus()
  }
  node.normalNode = reliefNormal(grain.mul(.00021).mul(reach).add(thread.mul(.00016)))
  node.roughnessNode = mix(float(.48), float(.224), lip).add(grain.mul(.044)).sub(thread.mul(.058))

  // Light scattered through a shaded wall carries the color of the column.
  // Restrict the cooler halo to the margin and the edge facing the lamp.
  const thickness = thin.mul(-1.49).add(2.05).sub(crest.mul(.55))
  const through = throughTissue(rim, sun, thickness).mul(reach).mul(1.42).add(edge.mul(.43))
  const glow = lip.mul(sun.mul(.28).add(.52)).add(edge.mul(sun.mul(.35).add(.25)))
    .add(column.mul(sun.oneMinus()).mul(hammer ? .43 : .59))
  const bounce = hammer ? column.mul(.31).add(.24) : reach.mul(-.28).add(.48)
  let emission = color.mul(through.add(bounce)).add(tint.mul(glow))
  const fluor = hammer
    ? mix(vec3(.064, 1.09, .64), vec3(.49, 1.21, .23), warm)
    : mix(vec3(.12, 1.18, .77), vec3(.48, 1.22, .34), hue)
  const veins = column.mul(hammer ? .09 : .28).add(thread.mul(.22))
  let fluorescence = fluor.mul(lip.mul(hammer ? 1.23 : 1.24).add(edge.mul(.45)).add(veins)).mul(sky.mul(.72).add(.28))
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
