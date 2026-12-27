import * as THREE from 'three'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'

export type OverviewFaces = Record<string, { signature: number; faces: string }>
/** Tag placed on WebGPU's primary HDR scene target so overview culling activates on the main pass (`AQ-182`). */
export const WEBGPU_MAIN_RENDER_TARGET_TAG = 'reef-webgpu-main-hdr'
export const overviewEye = new THREE.Vector3(
  DEFAULT_CAMERA_TARGET.x, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z + DEFAULT_CAMERA_DISTANCE_M,
)

// A replacement asset or new placement must fall back to drawing every face.
// Include the bitset itself so a damaged mask cannot punch holes in a colony.
export function overviewSignature(mesh: THREE.Mesh, bits: string): number {
  let hash = 2166136261
  const mix = (word: number) => { hash = Math.imul(hash ^ word, 16777619) }
  for (const v of [...mesh.matrixWorld.elements, ...overviewEye.toArray()]) mix(Math.round(v * 1e6))
  const position = mesh.geometry.getAttribute('position').array
  const words = new Uint32Array(position.buffer, position.byteOffset, position.byteLength / 4)
  for (let i = 0; i < words.length; i++) mix(words[i])
  const indices = mesh.geometry.index!.array
  for (let i = 0; i < indices.length; i++) mix(indices[i])
  for (let i = 0; i < bits.length; i++) mix(bits.charCodeAt(i))
  return hash >>> 0
}

// Keep the original face order (including depth ties) for zoom, shadows and
// picking. Three binds the alternate index only while drawing the overview.
export function installOverviewIndex(mesh: THREE.Mesh, record: OverviewFaces[string]): (() => void) | undefined {
  const geometry = mesh.geometry
  const source = geometry.index
  const position = geometry.getAttribute('position')
  const material = mesh.material
  if (!source || source.count % 3 || !mesh.userData.shaftStaticOccluder || !(material instanceof THREE.MeshStandardMaterial)
    || mesh.onBeforeRender !== THREE.Mesh.prototype.onBeforeRender || mesh.onAfterRender !== THREE.Mesh.prototype.onAfterRender
    || mesh instanceof THREE.SkinnedMesh || mesh instanceof THREE.InstancedMesh || mesh.morphTargetInfluences?.length
    || geometry.groups.length || geometry.drawRange.start || geometry.drawRange.count !== Infinity
    || !(position instanceof THREE.BufferAttribute) || !(position.array instanceof Float32Array)) return
  let bits: string
  try { bits = atob(record.faces) } catch { return }
  if (bits.length !== Math.ceil(source.count / 24) || record.signature !== overviewSignature(mesh, bits)) return
  const visible = (i: number) => bits.charCodeAt(i >> 3) & (1 << (i & 7))
  let count = 0
  for (let i = 0; i < source.count / 3; i++) if (visible(i)) count += 3
  if (!count || count === source.count) return

  const indices = source.array.slice(0, count)
  let next = 0
  for (let i = 0; i < source.count; i += 3) {
    if (!visible(i / 3)) continue
    for (let k = 0; k < 3; k++) indices[next++] = source.array[i + k]
  }
  const overview = new THREE.BufferAttribute(indices, 1)
  const transform = mesh.matrixWorld.clone()
  const positionVersion = position.version
  const indexVersion = source.version
  const restore = () => {
    if (geometry.index === overview) geometry.setIndex(source)
  }
  mesh.onBeforeRender = (renderer, scene, camera, current, surface) => {
    const renderTarget = renderer.getRenderTarget()
    const isMainTarget = !renderTarget || renderTarget.texture?.name === WEBGPU_MAIN_RENDER_TARGET_TAG
    const materialMatches = surface === material
      || (Boolean((surface as { isNodeMaterial?: boolean } | null)?.isNodeMaterial) && mesh.material === material)
    if (current !== geometry || !materialMatches || scene.overrideMaterial || !isMainTarget
      || geometry.index !== source || source.version !== indexVersion || !transform.equals(mesh.matrixWorld)
      || geometry.getAttribute('position') !== position || position.version !== positionVersion
      || material.displacementMap || material.clippingPlanes?.length || material.alphaHash
      || material.side !== THREE.DoubleSide || material.transparent || material.alphaTest > 0 || material.wireframe
      || !(camera instanceof THREE.PerspectiveCamera) || camera.fov !== OVERVIEW_CAMERA_FOV_DEGREES
      || !camera.position.equals(overviewEye) || camera.parent || camera.zoom !== 1
      // At smaller sizes the subpixel guard in the bake may be insufficient.
      || camera.near > 0.1 || renderer.domElement.height < 900) return
    geometry.setIndex(overview)
  }
  mesh.onAfterRender = restore
  return restore
}
