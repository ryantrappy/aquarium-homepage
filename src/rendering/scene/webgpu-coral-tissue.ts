import type { SurfaceInputs } from './surface-inputs'
import { corallites, reliefNormal } from './webgpu-corallites'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { attribute, float, mix, positionGeometry, smoothstep, uv, vec3, vertexColor, wgslFn } from 'three/tsl'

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
  const emission = color.mul(transmission.add(edge)).add(glow.mul(tipResponse)).add(freckles.mul(torch ? .08 : .37))
  node.roughnessNode = mix(float(.62), float(.42), exposed).add(grain.mul(.073))
  const sky = attribute('exposure', 'float')
  return { color: color.mul(exposed.mul(.34).add(.57)).mul(sky), emission: emission.mul(sky.mul(.68).add(.32)) }
}

function shadePlate(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
) {
  const detail = corallites(map, .0084)
  const top = smoothstep(-.62, .52, up)
  // Pick out the pale rose-ivory calcifying growth margin along thin outer plate lips.
  const marginSignal = base.r.mul(.38).add(base.g.mul(.62)).add(rim.mul(.26)).add(detail.b.mul(.14).sub(.07))
  const lip = smoothstep(.42, .86, marginSignal).mul(smoothstep(-.15, .35, up))
  const flesh = base.mul(vec3(1.16, .86, .72)).min(vec3(.74, .22, .15)).add(vec3(.13, .028, .024))
  const plate = mix(flesh, vec3(1.14, .82, .74), lip.mul(.85))
  const stipple = detail.b.mul(.52).add(.78).add(detail.r.mul(.62)).sub(detail.g.mul(.66))
  const color = plate.mul(stipple).mul(top.mul(.48).add(.56))
  node.normalNode = reliefNormal(detail.a.mul(.0052))
  node.roughnessNode = detail.a.mul(-.18).add(.58).sub(lip.mul(.08))
  const rimSss = vec3(.96, .58, .50).mul(rim.pow(2.1).mul(.24).add(lip.mul(.28)))
  return { color, emission: color.mul(top.mul(.08).add(.18)).add(rimSss.mul(top.mul(.65).add(.35))) }
}

// The short filaments already have a pinned base and two moving rows.
// Let their very ends catch the light above the olive skeleton.
function shadeCushion(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  const detail = corallites(map, .0086)
  const extension = uv(1).x, seed = uv(1).y
  const tip = smoothstep(.30, 1, extension)
  const light = smoothstep(-.64, .64, up)
  const p = positionGeometry.mul(31)
  const patch = p.x.add(p.z.sin()).sin().mul(p.z.sub(p.y).cos()).mul(.42).add(.46)
  const olive = mix(vec3(.146, .267, .019), vec3(.047, .275, .091), patch)
  const base = vertexColor().rgb.mul(vec3(.75, .86, .67)).add(olive.mul(.64))
  const pigment = mix(vec3(.13, .24, .042), vec3(.48, .52, .136), seed)
  const rimColor = mix(vec3(.239, .391, .086), vec3(.21, .474, .27), patch)
  const scales = detail.b.mul(.72).add(.68).sub(detail.g.mul(.71))
  const color = base.mul(scales).add(rimColor.mul(detail.r)).add(pigment.mul(tip).mul(.68))
  node.vertexColors = false
  node.roughnessNode = mix(float(.73), float(.51), tip)
  node.normalNode = reliefNormal(detail.a.mul(.0031))
  const glow = light.mul(.19).add(.21).add(rim.pow(2).mul(.29))
  return { color, emission: color.mul(tip.mul(glow).add(detail.r.mul(.26)).add(.192)) }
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

function shadeZoanthids(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  node.vertexColors = false
  const tissue = vertexColor().rgb, weight = uv(1).x, seed = uv(1).y
  const disc = oralDisc(uv(), seed) as Node<'vec3'>
  const hue = seed.mul(28).cos().mul(.5).add(.5)
  const mouth = smoothstep(.056, .225, disc.x).oneMinus()
  const lip = smoothstep(.61, .98, disc.x)
  const column = smoothstep(.14, .31, weight)
  const lash = smoothstep(.33, .4, weight)
  const center = mix(vec3(.15, .68, .373), vec3(.495, .76, .127), hue)
  const fringe = tissue.mul(vec3(.84, .85, .57)).add(vec3(.093, .053, .017))
  // Keep oral discs fleshy plum-indigo rather than pitch-black holes inside bright rings.
  const violet = mix(vec3(.14, .058, .125), tissue.mul(.38), hue.mul(.18).add(.10))
  const eye = smoothstep(.12, .28, disc.x).mul(smoothstep(.29, .65, disc.x).oneMinus())
  let face = violet.add(vec3(.039, .087, .127).mul(eye)).add(vec3(.19, .15, .102).mul(disc.y.mul(.24)))
  face = mix(face, center.mul(disc.z.mul(-.44).add(1)), mouth)
  const edge = fringe.mul(hue.mul(.41).add(.62)).mul(weight.mul(.53).add(.53))
  let color = mix(face, edge, lip)
  const grain = corallites(map, .014).b.mul(2).sub(1)
  const stalk = mix(vec3(.135, .078, .095), vec3(.105, .068, .092), hue)
  color = mix(stalk.add(tissue.mul(.078)).add(disc.y.mul(.011)), color, column)
    .mul(grain.mul(column.mul(-.35).add(.61)).add(1))
  color = color.add(vec3(.22, .19, .072).mul(smoothstep(.39, .97, weight)))
  const sun = smoothstep(-.28, .46, up)
  const sunGate = sun.mul(.78).add(.22)
  const wrap = rim.mul(rim).mul(.32).add(sun.mul(.28).add(.14))
  const crownGlow = mouth.mul(.82).add(lash.mul(.26)).add(wrap).mul(sunGate)
  const glow = crownGlow.mul(column).add(column.oneMinus().mul(.14).mul(sunGate))
  node.roughnessNode = mix(float(.66), float(.53), column)
  const sky = attribute('exposure', 'float')
  return {
    color: color.mul(sun.mul(.18).add(.82)).mul(sky.mul(.62).add(.38)),
    emission: color.mul(glow).mul(sky.mul(.48).add(.52)),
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

function shadeAcan(node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>) {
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
  const emission = color.mul(fill.add(mouth.mul(.36)).add(bands.y.mul(.32)).add(tips.pow(4).mul(.67))).mul(flesh)
  node.roughnessNode = mix(float(.61), float(.48), bands.z)
  node.normalNode = reliefNormal(bands.x.mul(.0048).add(bands.z.mul(.0032)).add(grain.a.mul(.0021)))
  return { color, emission }
}

// A wide hammer face has a pigmented centre and a thinner luminous
// margin. The elliptic section keeps that border around the folded ends.
function shadeHammer(node: MeshStandardNodeMaterial, map: DataTexture, up: Node<'float'>, rim: Node<'float'>) {
  node.vertexColors = false
  const tissue = vertexColor(), t = uv(1).x, seed = uv(1).y
  const thin = tissue.a.oneMinus()
  const sun = smoothstep(-.63, .71, up)
  const { grain, stripe } = tentacleDetail(map)
  const exposed = smoothstep(.31, .77, t)
  const face = t.add(uv().x.mul(uv().x).mul(.023)).add(grain.mul(.012))
  const lip = smoothstep(.71, .879, face)
  const center = smoothstep(.883, .987, face.sub(seed.mul(.021)))
  const mint = mix(vec3(.16, .39, .204), vec3(.57, .41, .093), seed)
  const honey = mix(vec3(.45, .51, .077), vec3(1.08, .49, .025), seed)
  const shaft = mix(tissue.rgb, vec3(.194, .132, .058), smoothstep(.42, .8, t).mul(.86))
  const stalk = mix(shaft, mint, exposed.mul(.29).add(stripe.mul(.16)))
  const tip = mix(vec3(.057, .286, .283), honey, center)
  const color = mix(stalk, tip, lip).mul(grain.mul(.26).add(1)).add(stripe.mul(.029))
  const edge = rim.pow(1.75).mul(exposed)
  const fill = thin.mul(1.06).add(lip.mul(.30)).add(edge.mul(.48))
  const glow = lip.mul(center.oneMinus().mul(.54).add(.11)).add(edge.mul(.54))
  node.opacityNode = thin.mul(rim.mul(-.34).add(.82)).mul(lip.mul(-.93).add(1)).oneMinus()
  node.roughnessNode = mix(float(.54), float(.36), lip)
  const tipGlowTint = mix(vec3(.18, .66, .52), vec3(.78, .72, .22), seed.mul(.55))
  const emission = color.mul(fill).add(tipGlowTint.mul(glow).mul(sun.mul(.36).add(.64)))
  const sky = attribute('exposure', 'float')
  return { color: color.mul(sky.mul(.74).add(.26)), emission: emission.mul(sky.mul(.60).add(.40)) }
}

export function shadeCoralTissue(
  node: MeshStandardNodeMaterial,
  tissue: NonNullable<SurfaceInputs['tissue']> | 'hammer',
  map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
) {
  switch (tissue) {
    case 'hammer': return shadeHammer(node, map, up, rim)
    case 'acan': return shadeAcan(node, map, base, up, rim)
    case 'zoanthid': return shadeZoanthids(node, map, up, rim)
    case 'cushion': return shadeCushion(node, map, up, rim)
    case 'plate': return shadePlate(node, map, base, up, rim)
    case 'torch':
    case 'bubble': return shadeTentacles(node, map, tissue === 'torch', up, rim)
  }
}
