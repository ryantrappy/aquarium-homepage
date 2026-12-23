import * as THREE from 'three'
import { fishRenderLength } from './fish-scale'
import { bindPectoralStroke, type PectoralStroke, type StrokeProfile } from './fish-pectoral'
import type { FishTurningRig } from './fish-turning'

// Paracanthurus hepatus has 16 pectoral rays, a dark insertion, yellow
// pigmentation and a clear free edge. Coordinates follow the fin rays,
// independent of the body atlas. See the species accounts in docs/fish-assets.md.
export const BLUE_TANG_RAYS = 16
export const BLUE_TANG_FIN = 'Blue tang pectoral fins'

// Coordinates in spine_1 space (+Y aft, +Z up). Uses anatomical horizontal
// rowing with spanwise feathering twist and gentle hover alternation rather
// than a vertical windshield-wiper lift.
export const BLUE_TANG_STROKE: StrokeProfile = {
  x: .134, y: -.01, z: -.09, clearance: 0,
  minimum: .15, amplitude: .275, lift: .13, hz: 1.45,
  feather: .22, hoverAsymmetry: .42, maxSweep: .86,
}

/**
 * Computes speed-coupled pectoral stroke rate and sweep effort for Blue Tang
 * (`Paracanthurus hepatus`): calm, unhurried sculling at hover rising smoothly
 * into synchronous power rowing at cruise, and tucking back smoothly during
 * body-caudal escape bursts.
 */
export function blueTangDrive(speed: number, escape: boolean): { hz: number; sweep: number } {
  const lengths = Math.max(0, speed) / fishRenderLength('blue-tang')
  const cruise = THREE.MathUtils.smoothstep(lengths, 0, 1.8)
  const axial = escape ? 1 : THREE.MathUtils.smoothstep(lengths, 2.2, 4.0)
  return {
    hz: .84 + .86 * cruise - .25 * axial,
    sweep: (.58 + .44 * cruise) * (1 - .42 * axial),
  }
}

export function bindBlueTangGait(rig: FishTurningRig, authoredSocket = false): PectoralStroke | undefined {
  const { pectoralLeft, pectoralRight } = rig
  if (!pectoralLeft || !pectoralRight) return
  const stroke = bindPectoralStroke('blue-tang', pectoralLeft, pectoralRight, authoredSocket
    ? {
      x: pectoralLeft.position.x, y: pectoralLeft.position.y, z: pectoralLeft.position.z,
      clearance: 0, minimum: -.06, amplitude: .32, lift: .15, hz: 1.45,
      feather: .22, hoverAsymmetry: .42, maxSweep: .82,
    }
    : BLUE_TANG_STROKE)
  if (!stroke) return
  let drive = blueTangDrive(0, false)
  let initialized = false
  return {
    seek: stroke.seek,
    afterClip(speed, escape, dt) {
      const target = blueTangDrive(speed, escape)
      if (!initialized || dt === 0) {
        drive = { ...target }
        initialized = true
      } else {
        const stepDt = dt !== undefined && Number.isFinite(dt) && dt > 0 ? dt : 1 / 60
        const alpha = 1 - Math.exp(-stepDt * 5.0)
        drive = {
          hz: drive.hz + (target.hz - drive.hz) * alpha,
          sweep: drive.sweep + (target.sweep - drive.sweep) * alpha,
        }
      }
      return undefined
    },
    advance(dt, steering) {
      stroke.advance(dt * drive.hz / BLUE_TANG_STROKE.hz, steering, drive.sweep)
    },
  }
}

export function blueTangFinMap() {
  const width = 256, height = 128
  const pixels = new Uint8Array(width * height * 4)
  const smooth = THREE.MathUtils.smoothstep
  const ink = new THREE.Color('#061534')
  const gold = new THREE.Color('#ffcf16')
  const rayColor = new THREE.Color('#fff1a5')
  const edge = new THREE.Color('#456083')
  const color = new THREE.Color()
  for (let y = 0; y < height; y++) {
    const r = (y + .5) / height
    for (let x = 0; x < width; x++) {
      const s = (x + .5) / width
      const arc = s * BLUE_TANG_RAYS
      const ray = 1 - smooth(Math.abs(arc % 1 - .5), .025, .16)
      const pigment = smooth(r + .19 * s, .49, .67) * smooth(s, .30, .78)
      const clear = smooth(r, .68 + .09 * s, .98)
      color.copy(ink).lerp(gold, pigment).lerp(edge, clear)
        .lerp(rayColor, ray * (.022 + .21 * pigment))
      const alpha = (.80 - .64 * smooth(r, .24, .72) + .84 * pigment) * (1 - .94 * clear)
      const i = (y * width + x) * 4
      pixels[i] = Math.round(255 * color.r)
      pixels[i + 1] = Math.round(255 * color.g)
      pixels[i + 2] = Math.round(255 * color.b)
      pixels[i + 3] = Math.round(255 * Math.min(.96, alpha + .20 * ray))
    }
  }
  const map = new THREE.DataTexture(pixels, width, height)
  map.name = BLUE_TANG_FIN
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

// The shipped blue tang joins the body and both sides of each membrane
// in one primitive. A few operculum vertices also have low pectoral weights.
// Classify connected surfaces, never individual triangles at a weight cutoff.
function surfaceParts(geometry: THREE.BufferGeometry, left: number, right: number) {
  const { position, normal, skinIndex, skinWeight } = geometry.attributes
  const faces = geometry.index!.array
  const parents = Uint32Array.from({ length: position.count }, (_, i) => i)
  function root(i: number) {
    while (parents[i] !== i) {
      parents[i] = parents[parents[i]]
      i = parents[i]
    }
    return i
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = root(faces[i])
    parents[root(faces[i + 1])] = a
    parents[root(faces[i + 2])] = a
  }
  const parts = new Map<number, { side: number, outward: number }>()
  for (let i = 0; i < position.count; i++) {
    const id = root(i)
    const part = parts.get(id) ?? { side: 0, outward: 0 }
    part.outward += normal.getX(i)
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) < .5) continue
      const joint = skinIndex.getComponent(i, j)
      if (joint === left || joint === right) part.side = joint === left ? 1 : -1
    }
    parts.set(id, part)
  }
  const membranes = [...parts.values()].filter(part => part.side)
  // Fail open for a future export with a different rig or topology.
  if (parts.size !== 6 || membranes.length !== 4 || ![1,-1].every(side =>
    membranes.filter(p => p.side === side && p.outward * side > 0).length === 1)) return
  return (i: number) => parts.get(root(i))!
}

// Run once on the WebGPU template before cloning it for each inhabitant.
// Keep the original topology of the outer sheet. A single two-sided sheet
// avoids doubling opacity when looking through the two authored surfaces.
export function prepareBlueTang(model: THREE.Object3D) {
  const body = model.getObjectByName('blue-tang_Mesh')
  if (!(body instanceof THREE.SkinnedMesh) || !body.parent || model.getObjectByName(BLUE_TANG_FIN)) return
  const source = body.geometry
  if (!source.index) return
  const bones = body.skeleton.bones
  const joint = (name: string) => bones.findIndex((bone: THREE.Bone) => bone.name === name)
  const left = joint('pectoral_L'), right = joint('pectoral_R'), spine = joint('spine_1')
  if (Math.min(left, right, spine) < 0) return
  const partAt = surfaceParts(source, left, right)
  if (!partAt) return

  const { position, skinIndex } = source.attributes
  const points: number[] = [], coords: number[] = [], joints: number[] = [], weights: number[] = []
  const remap = new Map<number, number>()
  for (let i = 0; i < position.count; i++) {
    const { side, outward } = partAt(i)
    if (!side) {
      // Leave ventilation to the gill deformation, independent of fin beats.
      for (let k = 0; k < 4; k++) {
        const bone = skinIndex.getComponent(i, k)
        if (bone === left || bone === right) skinIndex.setComponent(i, k, spine)
      }
      continue
    }
    if (outward * side <= 0) continue
    // Rotate the upright folded sheet aft from the operculum. Rest-space
    // socket is (±.134, -.09, .49), just behind the gill cover.
    const aft = .630 - position.getZ(i)
    const rise = position.getY(i) + .222
    const angle = Math.atan2(rise, aft + .034)
    const fan = THREE.MathUtils.clamp((angle + .48) / 1.59, 0, 1)
    const reach = Math.max(0, .91 * aft + .65 * rise)
    const r = THREE.MathUtils.clamp(reach / (.148 + .16 * fan), 0, 1)
    // Soften the long upper lobe and bow the trailing margin. Stiffen
    // the leading rays while allowing the lower web to flex on recovery.
    const upper = THREE.MathUtils.smoothstep(fan, .65, 1)
    const flex = THREE.MathUtils.smoothstep(r, .04, .96 - .25 * fan)
    remap.set(i, points.length / 3)
    points.push(side * (.134 + .052 * r + .013 * Math.sin(Math.PI * r)),
      -.09 + .61 * rise - .56 * aft - .07 * upper * r * r,
      .49 - reach * (1.27 - .16 * upper))
    coords.push(fan, r)
    joints.push(side > 0 ? left : right, spine, 0, 0)
    weights.push(flex, 1 - flex, 0, 0)
  }
  const trunk: number[] = [], sheet: number[] = []
  for (const i of source.index.array) {
    if (!partAt(i).side) trunk.push(i)
    else if (remap.has(i)) sheet.push(remap.get(i)!)
  }
  source.setIndex(trunk)
  skinIndex.needsUpdate = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2))
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4))
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  geometry.setIndex(sheet)
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({
    name: BLUE_TANG_FIN, map: blueTangFinMap(), roughness: .48,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  })
  const fin = new THREE.SkinnedMesh(geometry, material)
  fin.name = BLUE_TANG_FIN
  fin.bind(body.skeleton, body.bindMatrix)
  body.parent.add(fin)
}
