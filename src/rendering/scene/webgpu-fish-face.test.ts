import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { bindFishFlexToModel, updateFishFlex } from './fish-flex-material'
import {
  bindWebGPUFishFace, evaluatePelletMouthStrike, MAX_WEBGPU_JAW_STRIKE_RAD, WEBGPU_AUTHORED_FACE_MARGIN_BL,
} from './webgpu-fish-face'
import { preparePectoralSweep } from './webgpu-fish-fins'
import { prepareBlueTang } from './webgpu-blue-tang'
import { prepareYellowTang } from './webgpu-yellow-tang'

const dt = 1 / 60
const perched = { speedNorm: 0, state: 'idle', maneuverStage: 'none', startleSeconds: 0 } as const

function loadFish(folder: 'fish' | 'splat-fish', species: string) {
  const loader = new GLTFLoader().register(() => ({
    name: 'skipTextures', loadMaterial: async () => new THREE.MeshStandardMaterial(),
  }))
  const bytes = readFileSync(new URL(`../assets/${folder}/${species}.glb`, import.meta.url))
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '')
}

const authoredFaceSpecies = [
  'ocellaris-clownfish', 'desjardins-sailfin-tang', 'blue-tang', 'yellow-tang', 'flagtail-grouper',
  'royal-gramma', 'banggai-cardinalfish', 'mandarin-dragonet', 'lyretail-anthias', 'flame-angelfish',
  'copperband-butterflyfish',
]

function authoredFaceDisplacementBound(scene: THREE.Object3D, clip: THREE.AnimationClip): number {
  const span = new Map<string, number>()
  for (const name of ['jaw', 'operculum_L', 'operculum_R']) {
    const track = clip.tracks.find(track => track.name === `${name}.quaternion`)!
    const closed = new THREE.Quaternion().fromArray(track.values).normalize()
    const sample = new THREE.Quaternion()
    let range = 0
    for (let i = 4; i < track.values.length; i += 4) {
      range = Math.max(range, closed.angleTo(sample.fromArray(track.values, i).normalize()))
    }
    // Relative to any sampled or interpolated clip pose, angular change
    // cannot exceed the sum of excursions from the first keyframe.
    const maximum = name === 'jaw' ? Math.max(range, MAX_WEBGPU_JAW_STRIKE_RAD) : range
    span.set(name, 2 * Math.sin((range + maximum) / 2))
  }

  const point = new THREE.Vector3()
  const meshes = scene.getObjectsByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh[]
  const bounds = new THREE.Box3()
  let worst = 0
  for (const mesh of meshes) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes
    mesh.geometry.computeBoundingBox()
    bounds.union(mesh.geometry.boundingBox!)
    const chords = mesh.skeleton.bones.map(bone => span.get(bone.name) ?? 0)
    for (let i = 0; i < position.count; i++) {
      let displacement = 0
      for (let influence = 0; influence < 4; influence++) {
        const slot = skinIndex.getComponent(i, influence)
        if (chords[slot] === 0) continue
        // A rotation moves a point no more than its radius times the unit
        // chord. Linear skinning blends each weighted contribution.
        const radius = point.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix)
          .applyMatrix4(mesh.skeleton.boneInverses[slot]).length()
        displacement += skinWeight.getComponent(i, influence) * radius * chords[slot]
      }
      worst = Math.max(worst, displacement)
    }
  }
  return worst / (bounds.max.z - bounds.min.z)
}

it.each(authoredFaceSpecies)(
  'uses the authored %s cheek and jaw pivots and holds their current pose when stopped',
  async species => {
    const { scene, animations: [clip] } = await loadFish('fish', species)
    preparePectoralSweep(species, scene, clip)
    if (species === 'blue-tang') prepareBlueTang(scene)
    if (species === 'yellow-tang') prepareYellowTang(scene)
    expect(authoredFaceDisplacementBound(scene, clip)).toBeLessThanOrEqual(WEBGPU_AUTHORED_FACE_MARGIN_BL)
    const face = bindWebGPUFishFace(scene, clip, 2, 0)
    const gill = scene.getObjectByName('operculum_L')!
    const jaw = scene.getObjectByName('jaw')!
    const closed = (name: string) =>
      new THREE.Quaternion().fromArray(clip.tracks.find(track => track.name === `${name}.quaternion`)!.values).normalize()
    const closedGill = closed(gill.name)
    const closedJaw = closed(jaw.name)
    const gillAngles = Array.from({ length: 90 }, () => {
      face.advance(dt, 0, 0)
      return gill.quaternion.angleTo(closedGill)
    })
    expect(Math.max(...gillAngles) - Math.min(...gillAngles)).toBeGreaterThan(0.008)
    expect(Math.max(...gillAngles)).toBeLessThan(0.04)
    const respiration = jaw.quaternion.angleTo(closedJaw)
    const body = scene.getObjectsByProperty('isSkinnedMesh', true)[0] as THREE.SkinnedMesh
    const positions = body.geometry.getAttribute('position')
    const joints = body.geometry.getAttribute('skinIndex')
    const jawIndex = body.skeleton.bones.findIndex(bone => bone === jaw)
    let lip = -1
    for (let i = 0; i < positions.count; i++) {
      if (joints.getX(i) === jawIndex && (lip < 0 || positions.getZ(i) > positions.getZ(lip))) lip = i
    }
    expect(lip).toBeGreaterThanOrEqual(0)
    const lipHeight = () => {
      scene.updateMatrixWorld(true)
      return body.getVertexPosition(lip, new THREE.Vector3()).y
    }
    const beforeBite = lipHeight()
    face.advance(dt, 0, 0.8)
    const contact = jaw.quaternion.clone()
    expect(lipHeight()).toBeLessThan(beforeBite - 0.001)
    expect(contact.angleTo(closedJaw)).toBeGreaterThan(respiration + 0.009)
    expect(contact.angleTo(closedJaw)).toBeLessThanOrEqual(MAX_WEBGPU_JAW_STRIKE_RAD + 0.00001)
    face.advance(0, 1, 0)
    expect(jaw.quaternion.equals(contact)).toBe(true)
    face.advance(dt, 0, 0)
    expect(jaw.quaternion.angleTo(closedJaw)).toBeLessThan(respiration + 0.006)
    expect(face.uniforms.gill.value).toBe(0)
    expect(face.uniforms.mouth.value).toBe(0)
  },
)

it('uses a local fallback for rigs without facial joints and preserves the WebGL pose', async () => {
  const { scene: native, animations: [clip] } = await loadFish('splat-fish', 'yellow-watchman-goby')
  const { scene: fallback } = await loadFish('splat-fish', 'yellow-watchman-goby')
  const createProbe = (scene: THREE.Object3D, webgpuClip?: THREE.AnimationClip) => {
    const binding = bindFishFlexToModel(scene, 'yellow-watchman-goby', 42, webgpuClip)!
    const mesh = scene.getObjectsByProperty('isSkinnedMesh', true)[0] as THREE.SkinnedMesh
    const atLip = () => {
      const lip = new THREE.Vector3(0, -0.022, 1)
      binding.vertexDeformerFor(mesh)?.(lip)
      return lip
    }
    const breathe = (duration: number, pulse: number, reduced = false) =>
      updateFishFlex(binding, 'yellow-watchman-goby', perched, duration, reduced, 1, pulse)
    return { atLip, breathe }
  }
  const webgpu = createProbe(native, clip)
  const webgl = createProbe(fallback)
  webgpu.breathe(dt, 0)
  webgl.breathe(dt, 0)
  const restLip = webgpu.atLip()
  const webglRest = webgl.atLip()
  webgpu.breathe(dt, 0.8)
  webgl.breathe(dt, 0.8)
  const bite = webgpu.atLip()
  expect(bite.y).toBeLessThan(restLip.y - 0.012)
  expect(webgl.atLip()).toEqual(webglRest)
  webgpu.breathe(0, 0)
  expect(webgpu.atLip()).toEqual(bite)
  // Reduced motion stops simulation on the same zero-delta path as Pause.
  webgpu.breathe(dt, 0)
  expect(webgpu.atLip().y).toBeGreaterThan(bite.y + 0.012)
})

it('opens after contact and closes within the existing feeding pulse', () => {
  expect(evaluatePelletMouthStrike(0)).toBe(0)
  expect(evaluatePelletMouthStrike(1)).toBeGreaterThan(0.5)
  expect(evaluatePelletMouthStrike(0.8)).toBe(1)
  expect(evaluatePelletMouthStrike(0.3)).toBeLessThan(0.25)
  expect(evaluatePelletMouthStrike(NaN)).toBe(0)
})
