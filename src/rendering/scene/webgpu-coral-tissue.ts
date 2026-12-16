import type { SurfaceInputs } from './surface-inputs'
import { corallites, reliefNormal } from './webgpu-corallites'
import type { DataTexture, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { attribute, float, mix, positionGeometry, smoothstep, uv, vec3, vertexColor, wgslFn } from 'three/tsl'

// A narrow pale streak follows the long axis of the inflated tissue. Filter
// against the actual width of a pixel on the stalk, including at silhouette.
const filaments = wgslFn<[Node, Node, Node]>(`
fn filaments(crossSection: vec2f, mask: vec2f, p: vec3f) -> vec2f {
  let angle = atan2(crossSection.y, crossSection.x + 0.0001);
  let w = mask.x;
  let phase = mask.y * 37.0;
  let fleck = sin(p.x * 640.0 + sin(p.y * 340.0 + phase)) * cos(p.y * 510.0 - p.z * 420.0);
  let line = sin(angle * 19.0 + phase + 0.52 * sin(5.0 * angle - w * 12.0) + 0.33 * fleck);
  let fade = 1.0 - smoothstep(0.18, 0.62, length(fwidth(crossSection)));
  let stripe = smoothstep(0.55, 0.99, line) * fade * smoothstep(0.73, 0.88, w) * (0.55 + 0.45 * fleck);
  let grain = fleck * (1.0 - smoothstep(0.7, 2.6, length(fwidth(p * 580.0))));
  return vec2f(stripe, grain);
}`)

function shadeTentacles(
  node: MeshStandardNodeMaterial, torch: boolean, up: Node<'float'>, rim: Node<'float'>,
) {
  const mask = uv(1), t = mask.x, seed = mask.y
  const light = smoothstep(-.7, .72, up)
  const detail = filaments(uv(), mask, positionGeometry) as Node<'vec2'>
  const hue = seed.mul(27).sin().mul(.5).add(.5)
  const warm = seed.mul(46).cos().mul(.5).add(.5)
  const base = torch ? vec3(.315, .138, .016) : vec3(.31, .172, .083)
  const stem = torch
    ? mix(vec3(.63, .299, .032), vec3(.39, .44, .045), hue)
    : mix(vec3(.78, .323, .202), vec3(.46, .354, .225), hue)
  const crown = torch
    ? mix(vec3(.38, .64, .024), vec3(.043, .56, .149), seed)
    : mix(vec3(1.15, .173, .188), vec3(1.22, .328, .14), seed)
  const cap = torch ? smoothstep(.891, .982, t) : smoothstep(.888, .996, t.add(hue.mul(.03).sub(.02)))
  const pearl = torch
    ? mix(vec3(.22, .79, .57), vec3(.57, .95, .52), warm)
    : mix(vec3(.089, .81, .46), vec3(.99, .633, .32), warm)
  let color = mix(base, stem, smoothstep(.02, .52, t))
  color = mix(color, crown, smoothstep(torch ? .48 : .444, .84, t))
  color = mix(color, pearl, cap)
  color = color.mul(detail.y.mul(.14).add(1)).add(detail.x.mul(torch ? .107 : .289))
  // Scattered light carries pigment onto the shadowed side. Keep it weak at
  // the root, where light passes through more layers of neighboring tissue.
  const exposed = smoothstep(.18, .95, t)
  const wrap = exposed.mul(light.mul(-.24).add(.46)).add(t.mul(.13))
  const edge = rim.pow(2).mul(exposed).mul(torch ? .86 : .94)
  const tipResponse = cap.mul(light.mul(.37).add(.15))
  const glow = torch ? vec3(.12, .45, .32) : vec3(.41, .52, .32)
  const transmission = wrap.add(smoothstep(.05, .52, t).mul(torch ? .29 : .39))
  const freckles = smoothstep(.76, .97, detail.y).mul(smoothstep(.46, .8, t))
  const emission = color.mul(transmission.add(edge)).add(glow.mul(tipResponse)).add(freckles.mul(torch ? .08 : .37))
  node.roughnessNode = mix(float(.62), float(.42), exposed).add(detail.y.mul(.073))
  const sky = attribute('exposure', 'float')
  return { color: color.mul(exposed.mul(.34).add(.57)).mul(sky), emission: emission.mul(sky.mul(.68).add(.32)) }
}

function shadePlate(
  node: MeshStandardNodeMaterial, map: DataTexture, base: Node<'vec3'>, up: Node<'float'>,
) {
  const detail = corallites(map, .0093)
  const top = smoothstep(-.68, .50, up)
  // The bright part of the supplied albedo marks the calcifying edge.
  const lip = smoothstep(.50, .97, base.g.add(detail.b.mul(.16).sub(.08)))
  const flesh = base.mul(vec3(1.12, .82, .64)).min(vec3(.62, .133, .068)).add(vec3(.12, .019, .012))
  const plate = mix(flesh, vec3(1.03, .63, .48), lip)
  const stipple = detail.b.mul(.54).add(.78).add(detail.r.mul(.54)).sub(detail.g.mul(.72))
  const color = plate.mul(stipple).mul(top.mul(.54).add(.53))
  node.normalNode = reliefNormal(detail.a.mul(.0034))
  node.roughnessNode = detail.a.mul(-.18).add(.72)
  return { color, emission: color.mul(top.mul(.08).add(.2).add(lip.mul(.22))) }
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

function shadeZoanthids(node: MeshStandardNodeMaterial, up: Node<'float'>, rim: Node<'float'>) {
  node.vertexColors = false
  const tissue = vertexColor().rgb, weight = uv(1).x, seed = uv(1).y
  const disc = oralDisc(uv(), seed) as Node<'vec3'>
  const hue = seed.mul(28).cos().mul(.5).add(.5)
  const mouth = smoothstep(.082, .282, disc.x).oneMinus()
  const lip = smoothstep(.72, .95, disc.x)
  const column = smoothstep(.14, .31, weight)
  const lash = smoothstep(.33, .4, weight)
  const center = mix(vec3(.16, .79, .32), vec3(.81, .70, .062), hue)
  const fringe = tissue.mul(vec3(.99, .78, .47)).add(vec3(.072, .029, .008))
  const violet = mix(vec3(.085, .019, .047), tissue, hue.mul(.041).add(.008))
  const eye = smoothstep(.12, .28, disc.x).mul(smoothstep(.29, .65, disc.x).oneMinus())
  let face = violet.add(tissue.mul(eye.mul(.179))).add(vec3(.21, .126, .081).mul(disc.y.mul(.28)))
  face = mix(face, center.mul(disc.z.mul(-.44).add(1)), mouth)
  const edge = fringe.mul(hue.mul(.53).add(.67)).mul(weight.mul(.46).add(.64))
  let color = mix(face, edge, lip)
  const p = positionGeometry.mul(237)
  const grain = p.x.add(p.y.mul(.72)).sin().mul(p.z.sub(p.y.mul(.62)).cos())
    .add(p.x.mul(1.63).add(p.z).sin().mul(.54))
  const stalk = mix(vec3(.161, .084, .035), vec3(.127, .067, .088), hue)
  color = mix(stalk.add(tissue.mul(.096)).add(disc.y.mul(.017)), color, column)
    .mul(grain.mul(column.mul(-.25).add(.35)).add(1))
  color = color.add(vec3(.193, .136, .034).mul(smoothstep(.64, .95, weight)))
  const sun = smoothstep(-.56, .7, up)
  const wrap = rim.mul(rim).mul(.39).add(sun.mul(.26).add(.309))
  const glow = mouth.mul(.86).add(lash.mul(.28)).add(wrap).mul(column).add(column.oneMinus().mul(.62))
  node.roughnessNode = mix(float(.64), float(.53), column)
  return { color, emission: color.mul(glow) }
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
function shadeHammer(node: MeshStandardNodeMaterial, up: Node<'float'>, rim: Node<'float'>) {
  node.vertexColors = false
  const tissue = vertexColor(), t = uv(1).x, seed = uv(1).y
  const thin = tissue.a.oneMinus()
  const sun = smoothstep(-.63, .71, up)
  const detail = filaments(uv(), uv(1), positionGeometry) as Node<'vec2'>
  const exposed = smoothstep(.31, .77, t)
  const face = t.add(uv().x.mul(uv().x).mul(.059)).add(detail.y.mul(.015))
  const lip = smoothstep(.853, .929, face)
  const center = smoothstep(.904, .995, face)
  const mint = mix(vec3(.16, .39, .204), vec3(.57, .41, .093), seed)
  const honey = mix(vec3(.17, .51, .14), vec3(.92, .45, .037), seed)
  const shaft = mix(tissue.rgb, vec3(.194, .132, .058), smoothstep(.42, .8, t).mul(.86))
  const stalk = mix(shaft, mint, exposed.mul(.29).add(detail.x.mul(.44)))
  const tip = mix(vec3(.037, .273, .241), honey, center)
  const color = mix(stalk, tip, lip).mul(detail.y.mul(.26).add(1)).add(detail.x.mul(.069))
  const edge = rim.pow(2).mul(exposed)
  const fill = thin.mul(1.07).add(lip.mul(.24)).add(edge.mul(.42))
  const glow = lip.mul(center.oneMinus().mul(.44).add(.07)).add(edge.mul(.42))
  node.opacityNode = thin.mul(rim.mul(-.34).add(.82)).mul(lip.mul(-.93).add(1)).oneMinus()
  node.roughnessNode = mix(float(.58), float(.42), lip)
  const emission = color.mul(fill).add(vec3(.128, .51, .44).mul(glow).mul(sun.mul(.36).add(.64)))
  return { color, emission }
}

export function shadeCoralTissue(
  node: MeshStandardNodeMaterial,
  tissue: NonNullable<SurfaceInputs['tissue']> | 'hammer',
  map: DataTexture, base: Node<'vec3'>, up: Node<'float'>, rim: Node<'float'>,
) {
  switch (tissue) {
    case 'hammer': return shadeHammer(node, up, rim)
    case 'acan': return shadeAcan(node, map, base, up, rim)
    case 'zoanthid': return shadeZoanthids(node, up, rim)
    case 'cushion': return shadeCushion(node, map, up, rim)
    case 'plate': return shadePlate(node, map, base, up)
    case 'torch':
    case 'bubble': return shadeTentacles(node, tissue === 'torch', up, rim)
  }
}
