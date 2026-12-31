import type { Node } from 'three/webgpu'
import { materialRoughness, mix, positionGeometry, smoothstep, vec2, vec3 } from 'three/tsl'
import type { GuestSpecies } from '../../lib/reef-stocking'

function band(axis: Node<'float'>, center: number, width: number, feather = .018) {
  return smoothstep(width - feather, width + feather, axis.sub(center).abs()).oneMinus()
}

// Masks use unposed coordinates, so the patterns follow the skinned surface
// through turns and feeding. Preserve the glossy eye in the shared ORM atlas.
export function reefGuestPigment(species: GuestSpecies, base: Node<'vec3'>, fin: boolean): Node<'vec3'> {
  const p = positionGeometry
  const dark = vec3(.009, .013, .019)
  const pearl = vec3(.94, .94, .88)
  const grain = base.r.max(base.g).max(base.b).mul(.25).add(.8)
  if (fin) return vec3(.51, .46, .31).mul(grain)
  let pigment: Node<'vec3'>
  if (species === 'moorish-idol') {
    const gold = vec3(1.12, .69, .012)
    const axis = p.z.add(p.y.mul(.16)).sub(p.y.mul(p.y).mul(.44))
    const mantle = smoothstep(.02, .12, axis.negate())
    const bar = band(axis, .495, .196).max(band(axis, -.285, .154))
    const muzzle = smoothstep(.69, .76, p.z)
    const lip = smoothstep(.914, .97, p.z)
    pigment = mix(pearl, gold, mantle)
    pigment = mix(pigment, dark, bar.max(smoothstep(.625, .71, p.z.negate())))
    pigment = mix(pigment, mix(gold, dark, lip), muzzle)
    pigment = mix(pigment, pearl, smoothstep(.62, .74, p.y))
    pigment = mix(pigment, dark, smoothstep(.94, .99, p.z.negate()).oneMinus().mul(smoothstep(.69, .75, p.z.negate())))
  } else if (species === 'four-stripe-damselfish') {
    const axis = p.z.add(p.y.mul(.12)).sub(p.y.mul(p.y).mul(.18))
    const stripes = band(axis, .742, .151).max(band(axis, .12, .142))
      .max(band(axis, -.418, .12)).max(smoothstep(.76, .8, p.z.negate()))
    pigment = mix(pearl, dark, stripes.max(smoothstep(.55, .63, p.y)))
  } else {
    const sand = vec3(.96, .83, .59)
    const back = smoothstep(-.21, .26, p.y)
    const axis = p.z.add(p.y.mul(.27)).add(p.y.mul(22).sin().mul(.016))
    const saddles = band(axis, .68, .12, .045).max(band(axis, .1, .135, .052))
      .max(band(axis, -.4, .11, .05))
    pigment = mix(sand, vec3(.42, .26, .096), back)
    pigment = mix(pigment, vec3(.082, .038, .016), saddles.mul(smoothstep(-.135, .26, p.y)))
    const cell = vec2(p.z.add(p.x.abs().mul(.2)), p.y).mul(9.2)
    const seed = cell.floor().dot(vec2(12.99, 78.23))
    const jitter = vec2(seed.sin().mul(921.7).fract(), seed.cos().mul(431.2).fract()).sub(.5).mul(.5)
    const radius = cell.fract().sub(.5).add(jitter).length()
    const spots = smoothstep(.095, .16, radius.add(seed.sin().mul(.038))).oneMinus().mul(smoothstep(-.25, -.07, p.y))
    pigment = mix(pigment, dark, spots)
    pigment = mix(pigment, vec3(.54, .37, .16), smoothstep(.64, .75, p.z.negate()))
  }
  // Retain the mouth slit and warm the thin lip against the pale snout.
  const mouth = species === 'moorish-idol' ? -.146 : species === 'four-stripe-damselfish' ? -.066 : -.125
  const slit = band(p.y, mouth, .006, .004).mul(smoothstep(.895, .962, p.z))
  pigment = mix(pigment, vec3(.065, .032, .022), slit)
  const skin = smoothstep(.095, .205, materialRoughness)
  return mix(base, pigment.mul(grain), skin)
}
