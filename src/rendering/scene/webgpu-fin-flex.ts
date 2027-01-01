import { Bone, MathUtils, Quaternion, Skeleton, SkinnedMesh, type Object3D } from 'three'
import { MAX_SKIN_BONES } from './fish-animation'
import { bindSharedFishGait } from './fish-gait'
import type { PectoralStroke } from './fish-pectoral'
import type { FishTurningRig } from './fish-turning'
import { BLUE_TANG_FIN, bindBlueTangGait } from './webgpu-blue-tang'
import { DEFAULT_WEBGPU_FISH_FIN_PROFILE, getWebGPUFishFinProfile } from './webgpu-fish-fins'
import { bindGrouperGait } from './webgpu-grouper'
import { bindRowingGait } from './webgpu-rowing'
import { bindYellowTangGait } from './webgpu-yellow-tang'

const TIP_SUFFIX = '_free_ray'
const RESPONSE_SECONDS = .066

// Run on the WebGPU template, before cloning. Both GLB primitives share
// the same skin arrays. Only the indexed web may use the two new joints,
// which sit at the sockets and inherit their inverse bind matrices.
export function preparePectoralFlex(id: string, model: Object3D) {
  const profile = getWebGPUFishFinProfile(id)
  if (profile === DEFAULT_WEBGPU_FISH_FIN_PROFILE) return
  const meshes: SkinnedMesh[] = []
  model.traverse(o => { if (o instanceof SkinnedMesh) meshes.push(o) })
  const fin = meshes.find(m => !Array.isArray(m.material) && m.material.name.endsWith('_pectoral_fin_Mat'))
  if (!fin?.geometry.index || meshes.some(mesh => mesh.skeleton !== fin.skeleton)) return
  const { bones, boneInverses } = fin.skeleton
  if (bones.length + 2 > MAX_SKIN_BONES) return
  const left = bones.findIndex(b => b.name === 'pectoral_L')
  const right = bones.findIndex(b => b.name === 'pectoral_R')
  if (left < 0 || right < 0 || bones.some(b => b.name.endsWith(TIP_SUFFIX))) return
  const { position: p, skinIndex: indices, skinWeight: weights } = fin.geometry.attributes
  if (!p || !indices || !weights || weights.normalized) return
  const web = new Set(fin.geometry.index.array)
  for (const mesh of meshes) {
    if (mesh === fin) continue
    const { index, attributes } = mesh.geometry
    if (attributes.skinIndex !== indices && attributes.skinWeight !== weights) continue
    if (!index || index.array.some(i => web.has(i))) return
  }

  const { pectoralRootY, pectoralRootZ, pectoralRadius } = profile
  const splits: { i: number; source: number; spare: number; side: number; share: number }[] = []
  let hasLeft = false, hasRight = false
  for (const i of web) {
    const aft = (pectoralRootZ - p.getZ(i)) / pectoralRadius
    if (aft <= .12) continue
    const side = p.getX(i) > 0 ? 0 : 1
    const socket = side ? right : left
    let source = -1, spare = -1
    for (let k = 0; k < 4; k++) {
      if (!weights.getComponent(i, k)) spare = k
      else if (indices.getComponent(i, k) === socket) source = k
    }
    if (source < 0) continue
    if (spare < 0) return
    // The stiff upper margin leads. The longer central and lower rays
    // trail progressively, cupping the fan and opening it on reversal.
    const height = (p.getY(i) - pectoralRootY) / pectoralRadius
    const give = 1 - .42 * MathUtils.smoothstep(height, -.24, .40)
    const weight = weights.getComponent(i, source)
    const share = weight * give * MathUtils.smoothstep(aft, .12, 1)
    splits.push({ i, source, spare, side, share })
    if (side === 0) hasLeft = true
    else hasRight = true
  }
  if (!hasLeft || !hasRight) return
  for (const { i, source, spare, side, share } of splits) {
    weights.setComponent(i, source, weights.getComponent(i, source) - share)
    weights.setComponent(i, spare, share)
    indices.setComponent(i, spare, bones.length + side)
  }
  const tips = [left, right].map(socket => {
    const tip = new Bone()
    tip.name = bones[socket].name + TIP_SUFFIX
    bones[socket].add(tip)
    return tip
  })
  const skin = new Skeleton([...bones, ...tips], [...boneInverses, boneInverses[left], boneInverses[right]])
  for (const mesh of meshes) mesh.bind(skin, mesh.bindMatrix)
}

function flexibleRay(socket: Object3D, tip: Object3D) {
  const previous = socket.quaternion.clone()
  const delayed = previous.clone(), target = new Quaternion()
  return {
    reset() {
      delayed.copy(socket.quaternion)
      previous.copy(delayed)
      tip.quaternion.identity()
    },
    follow(blend: number, fraction: number) {
      const now = socket.quaternion
      target.slerpQuaternions(previous, now, fraction)
      delayed.slerp(target, blend)
      previous.copy(now)
      // The new joint is a child of the driven socket. Express its
      // delayed orientation in that moving frame, even on a held perch.
      tip.quaternion.copy(now).invert().multiply(delayed).normalize()
    },
  }
}

function drive(id: string, model: Object3D, rig: FishTurningRig) {
  if (id === 'flagtail-grouper') return bindGrouperGait(rig)
  if (id === 'yellow-tang') return bindYellowTangGait(rig, !model.getObjectByName('Experimental_pectoral_membrane'))
  if (id === 'blue-tang') return bindBlueTangGait(rig, !model.getObjectByName(BLUE_TANG_FIN))
  if (id === 'ocellaris-clownfish') return bindSharedFishGait(id, rig)
  return bindRowingGait(id, rig)
}

export function bindWebGPUPectorals(id: string, model: Object3D, rig: FishTurningRig): PectoralStroke | undefined {
  const stroke = drive(id, model, rig)
  const { pectoralLeft: left, pectoralRight: right } = rig
  if (!stroke || !left || !right) return stroke
  const leftTip = left.getObjectByName(left.name + TIP_SUFFIX)
  const rightTip = right.getObjectByName(right.name + TIP_SUFFIX)
  if (!leftTip || !rightTip) return stroke
  const port = flexibleRay(left, leftTip), starboard = flexibleRay(right, rightTip)
  return {
    afterClip: stroke.afterClip,
    get thrust() { return stroke.thrust },
    seek(seconds) {
      stroke.seek(seconds)
      port.reset()
      starboard.reset()
    },
    advance(dt, steering, effort) {
      if (!(dt > 0) || !Number.isFinite(dt)) return
      stroke.advance(dt, steering, effort)
      // Integrate the motion between two samples, so a 30 Hz step does
      // not eat half a frame of delay compared with a 60 Hz step.
      const step = dt / RESPONSE_SECONDS
      const blend = -Math.expm1(-step)
      const fraction = step < 1e-4 ? .5 : 1 / blend - 1 / step
      port.follow(blend, fraction)
      starboard.follow(blend, fraction)
    },
  }
}
