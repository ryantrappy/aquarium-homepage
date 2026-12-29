import type { SurfaceInputs } from './surface-inputs'
import { corallites, reliefNormal } from './webgpu-corallites'
import type { WebGPUCoralPolypUniforms } from './webgpu-motion'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { attribute, float, mix, positionGeometry, reference, smoothstep, uv, vec3, vertexColor, wgslFn } from 'three/tsl'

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

function shadeTentacles(
  node: MeshStandardNodeMaterial, map: DataTexture, torch: boolean, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  const mask = uv(1), t = mask.x, seed = mask.y
  const light = smoothstep(-.7, .72, up)
  const { grain, stripe } = tentacleDetail(map)
  const hue = seed.mul(27).sin().mul(.5).add(.5)
  const warm = seed.mul(46).cos().mul(.5).add(.5)
  const base = torch ? vec3(.139, .208, .043) : vec3(.44, .215, .195)
  const stem = torch
    ? mix(vec3(.265, .391, .044), vec3(.125, .329, .080), hue)
    : mix(vec3(.78, .323, .202), vec3(.46, .354, .225), hue)
  const crown = torch
    ? mix(vec3(.307, .608, .061), vec3(.057, .452, .124), seed)
    : mix(vec3(1.15, .173, .188), vec3(1.22, .328, .14), seed)
  const cap = torch ? smoothstep(.914, .966, t) : smoothstep(.867, .994, t.add(hue.mul(.03).sub(.02)))
  const pearl = torch
    ? mix(vec3(.36, .78, .63), vec3(.72, .91, .54), warm)
    : mix(vec3(.089, .81, .46), vec3(.99, .633, .32), warm)
  let color = mix(base, stem, smoothstep(.02, .52, t))
  color = mix(color, crown, smoothstep(torch ? .31 : .444, .84, t))
  color = mix(color, pearl, cap)
  color = color.mul(grain.mul(.33).add(1)).add(stripe.mul(torch ? .052 : .285))
  if (!torch) {
    // A pinpoint of rose pigment at the apex of the pale papilla.
    color = mix(color, vec3(.84, .17, .225), smoothstep(.976, .999, t).mul(.67))
  }
  // Scattered light carries pigment onto the shadowed side. Keep it weak at
  // the root, where light passes through more layers of neighboring tissue.
  const exposed = smoothstep(torch ? .065 : .18, .95, t)
  const wrap = exposed.mul(light.mul(-.24).add(.46)).add(t.mul(.13))
  const edge = rim.pow(2).mul(exposed).mul(torch ? .58 : .87)
  const tipResponse = cap.mul(light.mul(.37).add(.15))
  const glow = torch ? vec3(.12, .45, .32) : vec3(.41, .52, .32)
  const transmission = wrap.add(torch ? smoothstep(.014, .37, t).mul(.48) : smoothstep(.05, .52, t).mul(.39))
  const freckles = smoothstep(.52, .96, grain).mul(smoothstep(.46, .8, t))
  let emission = color.mul(transmission.add(edge)).add(glow.mul(tipResponse)).add(freckles.mul(torch ? .08 : .37))
  node.roughnessNode = mix(float(.62), float(.42), exposed).add(grain.mul(.073))
  const sky = attribute('exposure', 'float')
  const stemFluoro = torch
    ? mix(vec3(.08, .94, .24), vec3(.28, 1.06, .16), hue).mul(exposed.mul(.34).add(edge.mul(.38)))
    : mix(vec3(1.06, .20, .34), vec3(1.18, .36, .14), hue).mul(exposed.mul(.36).add(edge.mul(.42)))
  const tipFluoro = torch
    ? mix(vec3(.10, 1.18, .72), vec3(.48, 1.24, .28), warm).mul(cap.mul(.96).add(freckles.mul(.24)))
    : mix(vec3(1.24, .32, .42), vec3(1.28, .56, .18), warm).mul(cap.mul(.84).add(stripe.mul(.18)))
  let fluorescence = stemFluoro.add(tipFluoro).mul(sky.mul(.75).add(.25))
  if (polypResponse) {
    const nightFluoro = liveScalar(polypResponse.nightFluoro)
    const feedPuff = liveScalar(polypResponse.feedingPuff)
    const nightBoost = nightFluoro.mul(torch ? .24 : .16).add(1)
    fluorescence = fluorescence.mul(nightBoost)
    if (torch) {
      const sweeper = sweeperStrandMask(seed).mul(cap.mul(.78).add(rim.pow(2).mul(exposed).mul(.36)))
      fluorescence = fluorescence.add(vec3(.28, 1.22, .96).mul(sweeper).mul(nightFluoro).mul(.62))
      emission = emission.add(vec3(.20, .86, .68).mul(sweeper).mul(nightFluoro).mul(.24))
    }
    emission = emission.add(glow.mul(cap.mul(.70).add(exposed.mul(.20))).mul(feedPuff).mul(torch ? .22 : .16))
  }
  return { color: color.mul(exposed.mul(.34).add(.57)).mul(sky), emission: emission.mul(sky.mul(.68).add(.32)), fluorescence }
}

function shadePlate(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
) {
  const detail = corallites(map, .0084)
  const top = smoothstep(-.62, .52, up)
  // Rich deep burgundy-terracotta Montipora capricornis body contrasted against a crisp,
  // narrow luminous blush-ivory calcifying outer growth rim (matching the reef guide).
  const marginSignal = base.r.mul(.38).add(base.g.mul(.62)).add(rim.mul(.26)).add(detail.b.mul(.12).sub(.06))
  const lip = smoothstep(.60, .92, marginSignal).mul(smoothstep(-.10, .38, up))
  const velvetBase = base.mul(vec3(0.88, 0.34, 0.30)).min(vec3(0.58, 0.12, 0.11)).add(vec3(0.14, 0.022, 0.024))
  const polypNodules = vec3(0.76, 0.24, 0.22).mul(detail.r.mul(0.42))
  const flesh = velvetBase.add(polypNodules)
  const plate = mix(flesh, vec3(1.06, 0.86, 0.80), lip.mul(.88))
  const stipple = detail.b.mul(.48).add(.78).add(detail.r.mul(.44)).sub(detail.g.mul(.70))
  const color = plate.mul(stipple).mul(top.mul(.46).add(.54))
  node.normalNode = reliefNormal(detail.a.mul(.0056))
  node.roughnessNode = detail.a.mul(-.18).add(.54).sub(lip.mul(.10))
  const rimSss = vec3(.98, .56, .48).mul(rim.pow(2.2).mul(.20).add(lip.mul(.32)))
  const fluorescence = vec3(1.12, .24, .48).mul(lip.mul(.82).add(rim.pow(2.2).mul(.24)))
    .add(vec3(1.16, .34, .18).mul(detail.r).mul(.38))
    .mul(top.mul(.68).add(.32))
  return { color, emission: color.mul(top.mul(.07).add(.12)).add(rimSss.mul(top.mul(.68).add(.32))), fluorescence }
}

// The short filaments already have a pinned base and two moving rows.
// Carve deep shaded emerald polyp valleys so sunlit emerald-chartreuse tips read individually.
function shadeCushion(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  const detail = corallites(map, .0092)
  const extension = uv(1).x, seed = uv(1).y
  const tip = smoothstep(.34, 1, extension)
  const light = smoothstep(-.60, .64, up)
  const p = positionGeometry.mul(31)
  const patch = p.x.add(p.z.sin()).sin().mul(p.z.sub(p.y).cos()).mul(.44).add(.48)
  const deepValley = mix(vec3(.028, .115, .036), vec3(.018, .145, .072), patch)
  const base = vertexColor().rgb.mul(vec3(.42, .62, .40)).add(deepValley.mul(.78))
  const pigment = mix(vec3(.14, .62, .20), vec3(.58, .82, .14), seed)
  const rimColor = mix(vec3(.20, .54, .16), vec3(.16, .62, .34), patch)
  const valleyShade = detail.b.mul(.68).add(.58).sub(detail.g.mul(.84)).clamp(0.18, 1.35)
  const color = base.mul(valleyShade).add(rimColor.mul(detail.r).mul(.62)).add(pigment.mul(tip).mul(.76))
    .mul(light.mul(.34).add(.66))
  node.vertexColors = false
  node.roughnessNode = mix(float(.76), float(.44), tip)
  node.normalNode = reliefNormal(detail.a.mul(.0042))
  const glow = light.mul(.22).add(.14).add(rim.pow(2.1).mul(.30))
  const gfp = mix(vec3(.08, 1.05, .28), vec3(.46, 1.18, .12), seed)
  const fluorescence = gfp.mul(tip.mul(.88).add(detail.r.mul(.32)).add(rim.pow(2.1).mul(.26))).mul(light.mul(.65).add(.35))
  return { color, emission: color.mul(tip.mul(glow).add(detail.r.mul(.20)).add(light.mul(.055).add(.045))), fluorescence }
}

// Use the same coordinates as the oral disc for this pattern. Filter fine
// striations where several spokes project to less than a single pixel.
const oralDisc = wgslFn<[Node, Node]>(`
fn oralDisc(uv: vec2f, phase: f32) -> vec3f {
  let angle = atan2(uv.y, uv.x + 0.0001);
  let r = length(uv);
  let freq = 24.0 * angle + phase * 31.0;
  let wobble = sin(angle * 7.0 + 5.0 * r + phase * 41.0);
  let radial = sin(freq + 0.42 * wobble + sin(r * 9.0));
  let fade = 1.0 - smoothstep(0.18, 0.57, length(fwidth(uv)));
  let spoke = smoothstep(0.12, 0.92, radial) * fade * smoothstep(0.13, 0.4, r);
  let slit = abs(uv.x * cos(phase * 9.0) + uv.y * sin(phase * 9.0));
  return vec3f(r + wobble * 0.019, spoke, 1.0 - smoothstep(0.012, 0.064, slit));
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
  const disc = oralDisc(uv(), seed) as Node<'vec3'>
  const hue = seed.mul(28).cos().mul(.5).add(.5)
  // Colony-scale morph selector from spatial clusters so neighboring zoa mats show distinct
  // reef morphs (tangerine/emerald "Bam Bam" vs royal-violet/gold "Rasta") like the reef guide.
  const morph = positionGeometry.x.mul(5.2).add(positionGeometry.z.mul(4.6)).sin().mul(.5).add(.5)
  const mouth = smoothstep(.056, .225, disc.x).oneMinus()
  const lip = smoothstep(.61, .98, disc.x)
  const column = smoothstep(.14, .31, weight)
  const lash = smoothstep(.33, .4, weight)
  const center = mix(
    mix(vec3(.12, .76, .46), vec3(.58, .86, .14), hue),
    mix(vec3(.96, .52, .10), vec3(.14, .82, .72), hue),
    morph,
  )
  const morphFringe = mix(vec3(.92, .38, .08), vec3(.86, .68, .12), morph)
  const fringe = mix(tissue.mul(vec3(.88, .86, .56)).add(vec3(.09, .05, .02)), morphFringe, 0.44)
  // Keep oral discs velvety plum-indigo or deep marine-violet rather than flat black holes.
  const violet = mix(vec3(.16, .06, .18), vec3(.08, .10, .24), morph).add(tissue.mul(hue.mul(.14).add(.08)))
  const eye = smoothstep(.12, .28, disc.x).mul(smoothstep(.29, .65, disc.x).oneMinus())
  let face = violet.add(mix(vec3(.06, .14, .22), vec3(.24, .10, .20), morph).mul(eye)).add(vec3(.22, .16, .10).mul(disc.y.mul(.26)))
  face = mix(face, center.mul(disc.z.mul(-.44).add(1)), mouth)
  const edge = fringe.mul(hue.mul(.38).add(.64)).mul(weight.mul(.50).add(.54))
  let color = mix(face, edge, lip)
  const grain = corallites(map, .014).b.mul(2).sub(1)
  const stalk = mix(vec3(.125, .074, .092), vec3(.098, .064, .088), hue)
  color = mix(stalk.add(tissue.mul(.078)).add(disc.y.mul(.011)), color, column)
    .mul(grain.mul(column.mul(-.35).add(.61)).add(1))
  color = color.add(mix(vec3(.26, .16, .05), vec3(.20, .24, .08), morph).mul(smoothstep(.42, .97, weight)))
  const sun = smoothstep(-.28, .46, up)
  const sunGate = sun.mul(.78).add(.22)
  const wrap = rim.mul(rim).mul(.32).add(sun.mul(.28).add(.14))
  const crownGlow = mouth.mul(.88).add(lash.mul(.28)).add(wrap).mul(sunGate)
  const glow = crownGlow.mul(column).add(column.oneMinus().mul(.14).mul(sunGate))
  node.roughnessNode = mix(float(.66), float(.50), column)
  const sky = attribute('exposure', 'float')
  const oralFluoro = mix(
    mix(vec3(.08, 1.15, .54), vec3(.54, 1.22, .14), hue),
    mix(vec3(1.24, .44, .08), vec3(.10, 1.14, .96), hue),
    morph,
  )
  const lashFluoro = mix(vec3(1.18, .36, .08), vec3(1.06, .78, .12), morph)
  let fluorescence = oralFluoro.mul(mouth.mul(.95).add(eye.mul(.24)))
    .add(lashFluoro.mul(lip.mul(.58).add(lash.mul(.36))))
    .mul(column)
    .mul(sunGate)
    .mul(sky.mul(.62).add(.38))
  let outColor = color.mul(sun.mul(.18).add(.82)).mul(sky.mul(.62).add(.38))
  if (polypResponse) {
    const nightMotion = liveScalar(polypResponse.nightMotion)
    const nightFluoro = liveScalar(polypResponse.nightFluoro)
    // Partially closed zoanthids tuck bright skirts inward while their neon oral mouth rings glow.
    const skirtDim = nightMotion.mul(lash).mul(-.26).add(1)
    outColor = outColor.mul(skirtDim)
    fluorescence = fluorescence.mul(skirtDim)
      .add(oralFluoro.mul(mouth.mul(.42).add(eye.mul(.14))).mul(column).mul(sunGate).mul(nightFluoro))
  }
  return {
    color: outColor,
    emission: color.mul(glow).mul(sky.mul(.48).add(.52)),
    fluorescence,
  }
}

// Septal bands and beaded folds share the original rosette UVs. Vary their
// width along the tissue and avoid high-frequency stripes at the mouth.
const septa = wgslFn<[Node, Node]>(`
fn septa(disc: vec2f, seed: f32) -> vec4f {
  let r = length(disc);
  let angle = atan2(disc.y, disc.x + 0.00001);
  let phase = seed * 23.0;
  let warp = sin(4.0 * angle + phase + 6.0 * r) + 0.43 * cos(7.0 * angle - phase + 10.0 * r);
  let field = angle * 18.0 + phase + 1.11 * warp;
  let bead = 0.5 + 0.5 * sin(r * 137.0 + 1.2 * sin(field * 0.5) + phase);
  let fine = sin(3.0 * field - 0.57 * warp + r * 7.0);
  let crest = 0.5 + 0.5 * cos(field + 0.09 * fine);
  let visible = smoothstep(0.055, 0.20, r) * (1.0 - smoothstep(0.45, 0.484, r));
  let stripe = smoothstep(0.87, 1.056, crest + 0.085 * fine + 0.33 * (bead - 0.5));
  let slit = abs(disc.x * cos(phase) + disc.y * sin(phase));
  return vec4f(visible * (crest - 0.5), visible * stripe * (0.64 + 0.36 * cos(3.0 * angle + phase + r * 23.0)), bead * crest * visible, slit);
}`)

function shadeAcan(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  node.vertexColors = false
  const disc = uv().sub(.5), r = disc.length(), seed = uv(1).y
  const tips = vertexColor().a.oneMinus()
  const grain = corallites(map, .009)
  const bands = septa(disc, seed) as Node<'vec4'>
  const flesh = smoothstep(.08, .45, uv(1).x)
  const edge = smoothstep(.406, .481, r)
  const mouth = smoothstep(.026, .087, r.add(grain.b.sub(.5).mul(.017))).oneMinus()
  const oral = smoothstep(.112, .239, r).oneMinus()
  const slit = smoothstep(.007, .021, bands.w).oneMinus().mul(mouth)
  const hue = seed.mul(31).sin().mul(.5).add(.5)
  const red = mix(vec3(.63, .031, .009), vec3(.81, .124, .017), hue)
  const stripe = mix(vec3(.74, .48, .23), vec3(.11, .44, .53), hue)
  const contact = vertexColor().rgb.mul(.58).add(.42)
  let color = red.mul(.74).add(base.mul(vec3(.54, .51, .46)))
  color = mix(color, stripe, bands.y.mul(.69))
  color = color.mul(bands.x.mul(.68).add(.82)).add(stripe.mul(bands.z.mul(.146)))
  color = mix(color, vec3(.08, .22, .18), edge.mul(.34))
  color = mix(color, mix(vec3(.086, .039, .077), vec3(.23, .081, .037), hue), oral.mul(.76))
  color = mix(color, vec3(.23, .47, .164), mouth)
  color = color.mul(slit.mul(-.75).add(1)).mul(contact)
  color = color.mul(grain.b.mul(.46).add(.79)).add(grain.r.mul(.034))
  const feeder = mix(vec3(.21, .16, .077), vec3(.85, .77, .49), smoothstep(.64, .99, tips))
  color = mix(color, feeder, smoothstep(.06, .33, tips))
  color = mix(base.mul(contact), color, flesh)
  const light = smoothstep(-.66, .78, up)
  const fill = light.mul(-.23).add(.46).add(rim.pow(2).mul(.35))
  let emission = color.mul(fill.add(mouth.mul(.36)).add(bands.y.mul(.32)).add(tips.pow(4).mul(.67))).mul(flesh)
  node.roughnessNode = mix(float(.61), float(.48), bands.z)
  node.normalNode = reliefNormal(bands.x.mul(.0048).add(bands.z.mul(.0032)).add(grain.a.mul(.0021)))
  const rfpBody = mix(vec3(1.16, .16, .10), vec3(1.26, .36, .08), hue)
  const gfpMouth = vec3(.12, 1.16, .44)
  const feederGlow = mix(vec3(.14, .96, .92), vec3(1.12, .86, .24), hue)
  let fluorescence = rfpBody.mul(bands.y.mul(.76).add(rim.pow(2).mul(.30)).add(.14))
    .add(gfpMouth.mul(mouth.mul(.96)))
    .add(feederGlow.mul(tips.pow(3).mul(.72)))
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

// A wide hammer face has a glowing translucent emerald-jade / mint-gold crescent tip over
// deep fleshy olive-umber stalks — never opaque flat creamy-yellow tubes.
function shadeHammer(
  node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>,
  polypResponse?: WebGPUCoralPolypUniforms,
) {
  node.vertexColors = false
  const tissue = vertexColor(), t = uv(1).x, seed = uv(1).y
  const thin = tissue.a.oneMinus()
  const sun = smoothstep(-.63, .71, up)
  const { grain, stripe } = tentacleDetail(map)
  const exposed = smoothstep(.30, .78, t)
  const face = t.add(uv().x.mul(uv().x).mul(.024)).add(grain.mul(.012))
  const lip = smoothstep(.70, .875, face)
  const center = smoothstep(.875, .985, face.sub(seed.mul(.022)))
  const jadeStem = mix(vec3(.07, .28, .22), vec3(.14, .34, .16), seed)
  const hammerRim = mix(vec3(.06, .58, .44), vec3(.18, .72, .38), seed)
  const hammerCore = mix(vec3(.22, .84, .46), vec3(.66, .88, .28), seed)
  const shaft = mix(tissue.rgb.mul(vec3(.45, .42, .36)), vec3(.14, .10, .055), smoothstep(.35, .78, t).mul(.88))
  const stalk = mix(shaft, jadeStem, exposed.mul(.34).add(stripe.mul(.16)))
  const tip = mix(hammerRim, hammerCore, center)
  const color = mix(stalk, tip, lip).mul(grain.mul(.24).add(1)).add(stripe.mul(.026))
  const edge = rim.pow(1.85).mul(exposed)
  const fill = thin.mul(0.56).add(lip.mul(.22)).add(edge.mul(.42))
  const glow = lip.mul(center.oneMinus().mul(.52).add(.16)).add(edge.mul(.48))
  node.opacityNode = thin.mul(rim.mul(-.36).add(.84)).mul(lip.mul(-.92).add(1)).oneMinus()
  node.roughnessNode = mix(float(.52), float(.28), lip)
  const tipGlowTint = mix(vec3(.12, .76, .54), vec3(.48, .82, .26), seed.mul(.65))
  let emission = color.mul(fill).add(tipGlowTint.mul(glow).mul(sun.mul(.42).add(.58)))
  const sky = attribute('exposure', 'float')
  const hammerFluoro = mix(vec3(.06, 1.16, .62), vec3(.52, 1.24, .18), seed.mul(.72).add(center.mul(.28)))
  let fluorescence = hammerFluoro.mul(lip.mul(.94).add(edge.mul(.46)))
    .mul(sun.mul(.48).add(.52))
    .mul(sky.mul(.72).add(.28))
  if (polypResponse) {
    const nightFluoro = liveScalar(polypResponse.nightFluoro)
    const feedPuff = liveScalar(polypResponse.feedingPuff)
    const sweeper = sweeperStrandMask(seed).mul(lip.mul(.82).add(edge.mul(.38)))
    fluorescence = fluorescence.mul(nightFluoro.mul(.11).add(1))
      .add(vec3(.08, .92, .48).mul(sweeper).mul(nightFluoro).mul(.34))
    emission = emission
      .add(vec3(.06, .66, .38).mul(sweeper).mul(nightFluoro).mul(.10))
      .add(tipGlowTint.mul(lip.mul(.65).add(edge.mul(.25))).mul(feedPuff).mul(.18))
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
    case 'hammer': return shadeHammer(node, map, up, rim, polypResponse)
    case 'acan': return shadeAcan(node, map, base, up, rim, polypResponse)
    case 'zoanthid': return shadeZoanthids(node, map, up, rim, polypResponse)
    case 'cushion': return shadeCushion(node, map, up, rim)
    case 'plate': return shadePlate(node, map, base, up, rim)
    case 'torch':
    case 'bubble': return shadeTentacles(node, map, tissue === 'torch', up, rim, polypResponse)
  }
}
