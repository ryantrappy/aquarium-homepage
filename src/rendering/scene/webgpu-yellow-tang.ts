import * as THREE from 'three'
import { fishRenderLength } from './fish-scale'
import { bindPectoralStroke, type PectoralStroke } from './fish-pectoral'
import type { FishTurningRig } from './fish-turning'

// Zebrasoma flavescens usually has 15 pectoral rays (FAO, see fish-assets.md).
// The candidate GLB has two 6 × 21 surfaces and 19 eight-vertex ray strips
// on each side. Keep the outer surface and interpolate the original strips.
const rows = 6, columns = 21
const sheetSize = rows * columns
const rays = 15, sourceRays = 19, stripSize = 8
const stripIndices = 18
const gillRings = 13, ringSize = 9

function thinMembrane(geometry: THREE.BufferGeometry) {
  const indices = geometry.index!.array
  const sheet: number[] = []
  for (let i = 0; i < indices.length; i += 3) {
    if (Math.min(indices[i], indices[i + 1], indices[i + 2]) >= sheetSize) {
      sheet.push(indices[i], indices[i + 1], indices[i + 2])
    }
  }
  geometry.setIndex(sheet)
  const tint: number[] = []
  for (let i = 0; i < 2 * sheetSize; i++) {
    const radius = Math.floor(i % sheetSize / columns) / (rows - 1)
    const ray = (i % columns) / (columns - 1)
    const edge = THREE.MathUtils.smoothstep(radius, .24, 1)
    // Keep pigment near the insertion and along the stiffer leading edge.
    tint.push(1, 1, 1, (1 - .77 * edge) * (.87 + .13 * ray))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
}

function spaceRays(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute('position')
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  const tint = new Float32Array(p.count * 4)
  // Walk forward so the source for each interpolation is still untouched.
  for (let ray = 0; ray < rays; ray++) {
    const src = ray * (sourceRays - 1) / (rays - 1)
    for (let k = 0; k < stripSize; k++) {
      a.fromBufferAttribute(p, Math.floor(src) * stripSize + k)
      b.fromBufferAttribute(p, Math.ceil(src) * stripSize + k)
      a.lerp(b, src % 1)
      p.setXYZ(ray * stripSize + k, a.x, a.y, a.z)
      tint.set([1, 1, 1, [1, .96, .77, .36][Math.floor(k / 2)]], 4 * (ray * stripSize + k))
    }
  }
  // Subpixel strips break into bright dots as the fan sweeps. Spread the
  // same pigment across a slightly wider, lower-opacity strip at the rim.
  for (let i = 0; i < rays * stripSize; i += 2) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1)
    const width = [.0011, .0052, .0056, .0035][(i % stripSize) / 2]
    const half = b.clone().sub(a).setLength(width / 2)
    const center = a.lerp(b, .5)
    p.setXYZ(i, center.x - half.x, center.y - half.y, center.z - half.z)
    p.setXYZ(i + 1, center.x + half.x, center.y + half.y, center.z + half.z)
  }
  geometry.setIndex(Array.from(geometry.index!.array.slice(0, rays * stripIndices)))
  geometry.computeVertexNormals()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
}

// The gill cover ends in a thin, round tube. Its subpixel highlight
// breaks into dots. Spread the lip along the cheek, retaining the depth
// and skin weights of each ring, then fade the rim and both endpoints.
function softenGillEdge(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute('position')
  const n = geometry.getAttribute('normal')
  const rgba: number[] = []
  for (let i = 0; i < p.count; i++) {
    const along = Math.floor(i / ringSize) / (gillRings - 1)
    const taper = along === 1 ? 0 : Math.sin(Math.PI * along)
    const width = .005 * taper
    p.setY(i, p.getY(i) + n.getY(i) * width)
    p.setZ(i, p.getZ(i) + n.getZ(i) * width)
    const facing = Math.max(0, n.getX(i) * Math.sign(p.getX(i)))
    rgba.push(1, 1, 1, facing * taper)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4))
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

// The two sides can share their source materials. Set absolute intensities
// once on the template so adding another inhabitant never compounds opacity.
export function prepareYellowTang(model: THREE.Object3D) {
  model.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh)) return
    const { material, geometry } = mesh
    if (!(material instanceof THREE.MeshStandardMaterial) || !geometry.index || geometry.hasAttribute('color')) return
    const count = geometry.getAttribute('position').count
    if (mesh.name.startsWith('Experimental_operculum_') && count === gillRings * ringSize && geometry.index.count === 576) {
      softenGillEdge(geometry)
      material.vertexColors = true
      material.color.set('#8a5a0a')
      material.roughness = .95
      material.transparent = true
      material.opacity = .34
      material.depthWrite = false
      material.side = THREE.FrontSide
      return
    }
    if (!mesh.name.startsWith('Experimental_pectoral_membrane')) return
    if (count === 2 * sheetSize && geometry.index.count === 1500) {
      thinMembrane(geometry)
      material.opacity = .41
    } else if (count === sourceRays * stripSize && geometry.index.count === sourceRays * stripIndices) {
      spaceRays(geometry)
      material.color.set('#f0cb45')
      material.opacity = .39
    } else return
    material.vertexColors = true
  })
}

// The observed transition from pectoral to axial swimming spans 2.5–4.5
// body lengths/s across individuals (doi:10.1007/s00360-025-01627-y).
// Use that range as a smooth visual blend while retaining subtle living spine
// and caudal suppleness during normal cruise.
export function yellowTangDrive(speed: number, escape: boolean) {
  const lengths = Math.max(0, speed) / fishRenderLength('yellow-tang')
  const axial = escape ? 1 : THREE.MathUtils.smoothstep(lengths, 2.5, 4.5)
  const cruise = THREE.MathUtils.smoothstep(lengths, 0, 2.5)
  return {
    clip: .20 + .80 * axial,
    wave: .13 + .37 * axial,
    hz: .88 + 1.12 * cruise - .50 * axial,
    sweep: (.66 + .36 * cruise) * (1 - .58 * axial),
  }
}

export function bindYellowTangGait(rig: FishTurningRig, authoredSocket = false): PectoralStroke | undefined {
  const { spineJoints, pectoralLeft, pectoralRight } = rig
  if (spineJoints.length !== 6 || !pectoralLeft || !pectoralRight) return
  const stroke = bindPectoralStroke('yellow-tang', pectoralLeft, pectoralRight, authoredSocket
    ? {
      x: pectoralLeft.position.x, y: pectoralLeft.position.y, z: pectoralLeft.position.z,
      clearance: 0, minimum: -.06, amplitude: .34, lift: .16, hz: 1.45,
      feather: .24, hoverAsymmetry: .45, maxSweep: .84,
    }
    : {
      x: .148, y: .010, z: -.140, clearance: 0,
      minimum: .10, amplitude: .30, lift: .15, hz: 1.45,
      feather: .24, hoverAsymmetry: .45, maxSweep: .88,
    })
  if (!stroke) return
  // Capture bind rotations before the mixer starts. Work on the freshly
  // sampled clip before turn steering so a slow fish can still pivot.
  const rest = spineJoints.map(bone => bone.quaternion.clone())
  let drive = yellowTangDrive(0, false)
  let initialized = false
  return {
    seek: stroke.seek,
    afterClip(speed, escape, dt) {
      const target = yellowTangDrive(speed, escape)
      if (!initialized || dt === 0) {
        drive = { ...target }
        initialized = true
      } else {
        const stepDt = dt !== undefined && Number.isFinite(dt) && dt > 0 ? dt : 1 / 60
        // Smoothly damp drive transitions (~0.13s rising into escape, ~0.22s relaxing
        // back to cruise) so exit-stroke / startle transitions never snap in 1 frame.
        const rate = target.clip > drive.clip ? 7.5 : 4.5
        const alpha = 1 - Math.exp(-stepDt * rate)
        drive = {
          clip: drive.clip + (target.clip - drive.clip) * alpha,
          wave: drive.wave + (target.wave - drive.wave) * alpha,
          hz: drive.hz + (target.hz - drive.hz) * alpha,
          sweep: drive.sweep + (target.sweep - drive.sweep) * alpha,
        }
      }
      for (let i = 1; i < spineJoints.length; i++) {
        spineJoints[i].quaternion.slerp(rest[i], 1 - drive.clip)
      }
      return drive.wave
    },
    advance(dt, steering) {
      stroke.advance(dt * drive.hz / 1.45, steering, drive.sweep)
    },
  }
}
