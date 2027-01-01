import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { describe, expect, it } from 'vitest'
import {
  BoxGeometry,
  CubeTexture,
  DataTexture,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  Quaternion,
  SkinnedMesh,
  Vector3,
  type WebGPURenderer,
} from 'three/webgpu'
import {
  DEFAULT_WEBGPU_FISH_FIN_PROFILE,
  WEBGPU_FISH_FIN_PROFILES,
  evaluateMedianFinMask,
  evaluatePectoralFinOpacity,
  getWebGPUFishFinProfile,
  getWebGPUFishFinSpecies,
  preparePectoralSweep,
  registerWebGPUFishFins,
  tagWebGPUFishFins,
} from './webgpu-fish-fins'
import { bindWebGPUPectorals, preparePectoralFlex } from './webgpu-fin-flex'
import { RIO_NEGRO_FISH_FIN_PROFILES } from './rio-negro-species-polish'
import { createFishClipPlayer } from './fish-animation'
import { applyFishTurningRigOverlay, bindFishTurningRig } from './fish-turning'
import type { FishFlexUniforms } from './fish-flex-material'
import { setSurfaceInputs } from './surface-inputs'
import { createSurfaceLibrary } from './webgpu-surfaces'

const studioFish = [
  'blue-tang', 'yellow-tang', 'royal-gramma', 'banggai-cardinalfish', 'flagtail-grouper',
  'ocellaris-clownfish', 'desjardins-sailfin-tang',
  'mandarin-dragonet', 'lyretail-anthias', 'flame-angelfish', 'copperband-butterflyfish',
  'blue-green-chromis', 'firefish', 'mccoskers-flasher-wrasse',
  'yellow-watchman-goby', 'tailspot-blenny', 'six-line-wrasse', 'longnose-hawkfish',
]
const swimmers = [...studioFish, ...Object.keys(RIO_NEGRO_FISH_FIN_PROFILES)]

async function loadSwimmer(species: string) {
  const folder = studioFish.includes(species) ? 'fish' : 'freshwater'
  const bytes = readFileSync(new URL(`../assets/${folder}/${species}.glb`, import.meta.url))
  const loader = new GLTFLoader().register(parser => ({
    name: 'skipTextures',
    loadMaterial: async (index: number) => new MeshStandardMaterial({
      name: parser.json.materials[index].name,
      transparent: parser.json.materials[index].alphaMode === 'BLEND',
    }),
  }))
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '')
  const meshes: SkinnedMesh[] = []
  scene.traverse(node => { if (node instanceof SkinnedMesh) meshes.push(node) })
  const fin = meshes.find(mesh => !Array.isArray(mesh.material) && mesh.material.transparent)!
  const body = meshes.find(mesh => mesh !== fin)!
  // Both GLB primitives can share the entire POSITION buffer. Only their indices separate the two.
  const indices = [...new Set(fin.geometry.index!.array)]
  return { scene, clip: animations[0], fin, body, indices }
}

it.each(swimmers)('matches both %s shoulders and the indexed fan edges', async species => {
  const { scene, fin, indices, clip } = await loadSwimmer(species)
  const tracks = clip.tracks.map(track => track.values)
  preparePectoralSweep(species, scene, clip)
  clip.tracks.forEach((track, i) => expect(track.values).toBe(tracks[i]))
  const p = fin.geometry.attributes.position
  const profile = getWebGPUFishFinProfile(species)
  for (const side of [1, -1]) {
    const root = scene.getObjectByName(side > 0 ? 'pectoral_L' : 'pectoral_R')!.getWorldPosition(new Vector3())
    expect(profile.pectoralRootY).toBeCloseTo(root.y, 4)
    expect(profile.pectoralRootZ).toBeCloseTo(root.z, 4)
    const span = indices.filter(i => side * p.getX(i) > 0)
      .map(i => Math.hypot(p.getY(i) - root.y, p.getZ(i) - root.z))
    expect(profile.pectoralRadius).toBeCloseTo(Math.max(...span), 4)
  }
})

it.each(swimmers)('bends both %s fin edges clear of the flank while steering', async species => {
  const { scene, clip, fin, body, indices } = await loadSwimmer(species)
  preparePectoralSweep(species, scene, clip)
  const oldBones = body.skeleton.bones.length
  const hullIndices = body.geometry.attributes.skinIndex, hullWeights = body.geometry.attributes.skinWeight
  const before = fin.geometry.attributes.skinWeight.clone()
  const originalIndices = fin.geometry.attributes.skinIndex.clone()
  preparePectoralFlex(species, scene)
  expect(fin.skeleton.bones).toHaveLength(oldBones + 2)
  expect(body.geometry.attributes.skinIndex).toBe(hullIndices)
  expect(body.geometry.attributes.skinWeight).toBe(hullWeights)
  const rig = bindFishTurningRig(scene, species)
  const stroke = bindWebGPUPectorals(species, scene, rig)!
  expect(stroke).toBeDefined()
  rig.pectoralStroke = stroke
  const shoulder = rig.pectoralLeft!.parent!
  const root = rig.pectoralLeft!.getWorldPosition(new Vector3())
  const p = fin.geometry.attributes.position
  const length = root.z - Math.min(...indices.map(i => p.getZ(i)))
  const { skinIndex, skinWeight } = fin.geometry.attributes
  expect(skinIndex).toBe(hullIndices)
  expect(skinWeight).toBe(hullWeights)
  const web = new Set(indices)
  for (let i = 0; i < skinWeight.count; i++) {
    if (web.has(i)) continue
    for (let k = 0; k < 4; k++) {
      if (skinWeight.getComponent(i, k) !== before.getComponent(i, k)
        || skinIndex.getComponent(i, k) !== originalIndices.getComponent(i, k)) {
        throw new Error(`Changed body skin at vertex ${i} influence ${k}`)
      }
    }
  }
  let error = 0, rootInfluence = 0
  for (const i of indices) {
    let sum = 0
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k)
      sum += w - before.getComponent(i, k)
      if (root.z - p.getZ(i) < length * .1 && skinIndex.getComponent(i, k) >= oldBones) {
        rootInfluence = Math.max(rootInfluence, w)
      }
    }
    error = Math.max(error, Math.abs(sum))
  }
  expect(rootInfluence).toBe(0)
  expect(error).toBeLessThan(1e-6)
  const edges = indices.filter(i => root.z - p.getZ(i) > length * .75)
  const sides = [1, -1].map(sign => ({ sign, edge: edges.filter(i => p.getX(i) * sign > 0) }))
  // A conservative upper bound on the trunk in the shoulder region, measured from its own primitive.
  const trunk = body.geometry.attributes.position
  const width = Math.max(...[...new Set(body.geometry.index!.array)]
    .filter(i => Math.abs(trunk.getZ(i) - root.z) < length).map(i => Math.abs(trunk.getX(i))))
  expect(width).toBeGreaterThan(0)
  for (const { edge } of sides) expect(edge.length).toBeGreaterThan(2)
  const player = createFishClipPlayer(scene, clip)
  stroke.seek(0)
  const inverse = new Matrix4()
  const point = new Vector3()
  const left = rig.pectoralLeft!.position.clone(), right = rig.pectoralRight!.position.clone()
  let drift = 0, clearance = Infinity
  const lag = [0, 0], identity = new Quaternion()
  for (const turn of [0, -1, 1]) {
    const reach: number[][] = [[], []]
    for (let frame = 0; frame < 96; frame++) {
      const speed = frame < 24 ? .08 : frame < 48 ? 1 : frame < 72 ? .23 : 1.64
      const escape = frame >= 72
      player.advance(1 / 60)
      stroke.afterClip!(speed, escape, 1 / 60, 1, species === 'longnose-hawkfish' && frame < 24)
      applyFishTurningRigOverlay(rig, {
        turnCurvature: turn, turnCurvatureDelayed: turn, yawRateRadPerSec: turn,
        smoothedYawRate: turn, turnPhase: frame / 10, speed,
        maneuverStage: 'none', exitStrokeSeconds: 0, startleSeconds: 0,
      }, false, 1 / 60)
      scene.updateMatrixWorld(true)
      drift = Math.max(drift, left.distanceTo(rig.pectoralLeft!.position), right.distanceTo(rig.pectoralRight!.position))
      inverse.copy(shoulder.matrixWorld).invert().multiply(fin.matrixWorld)
      sides.forEach(({ sign, edge }, side) => {
        lag[side] = Math.max(lag[side], fin.skeleton.bones[oldBones + side].quaternion.angleTo(identity))
        const lateral = edge.map(i => fin.getVertexPosition(i, point).applyMatrix4(inverse).x * sign)
        clearance = Math.min(clearance, Math.min(...lateral) - width)
        reach[side].push(Math.max(...lateral))
      })
    }
    for (const path of reach) expect(Math.max(...path) - Math.min(...path)).toBeGreaterThan(.02)
  }
  expect(drift).toBeLessThan(1e-6)
  expect(clearance).toBeGreaterThan(0)
  for (const angle of lag) {
    expect(angle).toBeGreaterThan(.055)
    expect(angle).toBeLessThan(.5)
  }
  player.dispose()
})

const straight = {
  pectoralLeftFlareRad: 0, pectoralRightFlareRad: 0, pectoralLeftPitchRad: 0, pectoralRightPitchRad: 0,
}

it('leaves a template with overlapping hull and membrane indices entirely untouched', async () => {
  const id = 'blue-tang'
  const { scene, fin, body, indices } = await loadSwimmer(id)
  const original = fin.skeleton
  body.geometry.index!.setX(0, indices.at(-1)!)
  const { skinWeight, skinIndex } = fin.geometry.attributes
  const before = skinWeight.array.slice(), joints = skinIndex.array.slice()
  preparePectoralFlex(id, scene)
  expect(fin.skeleton).toBe(original)
  expect(skinWeight.array).toEqual(before)
  expect(skinIndex.array).toEqual(joints)
  expect(scene.getObjectByName('pectoral_L_free_ray')).toBeUndefined()
  const stroke = bindWebGPUPectorals(id, scene, bindFishTurningRig(scene, id))
  expect(stroke).toBeDefined()
})

it('lags the actual free edge in both directions without moving a sibling or jumping on seek', async () => {
  const id = 'mandarin-dragonet'
  const { scene, fin, indices } = await loadSwimmer(id)
  const p = fin.geometry.attributes.position
  const edge = indices.filter(i => p.getX(i) > 0).sort((a, b) => p.getZ(a) - p.getZ(b))[0]
  preparePectoralFlex(id, scene)
  const prepared = fin.skeleton
  preparePectoralFlex(id, scene)
  expect(fin.skeleton).toBe(prepared)
  const copy = clone(scene)
  const web = copy.getObjectByName(fin.name) as SkinnedMesh
  const rig = bindFishTurningRig(copy, id)
  const stroke = bindWebGPUPectorals(id, copy, rig)!
  const tip = web.skeleton.bones.at(-2)!
  const point = () => {
    copy.updateMatrixWorld(true)
    return web.getVertexPosition(edge, new Vector3())
  }
  stroke.seek(.1)
  const start = point()
  const offsets: number[] = []
  for (let i = 0; i < 60; i++) {
    stroke.advance(1 / 60, straight)
    const bent = point(), saved = tip.quaternion.clone()
    tip.quaternion.identity()
    offsets.push(bent.x - point().x)
    tip.quaternion.copy(saved)
  }
  expect(Math.max(...offsets)).toBeGreaterThan(.025)
  expect(Math.min(...offsets)).toBeLessThan(-.025)
  expect(fin.skeleton.bones.at(-2)!.quaternion.angleTo(new Quaternion())).toBe(0)
  const paused = point()
  for (const dt of [0, -1, NaN, Infinity]) {
    stroke.advance(dt, straight)
    expect(point()).toEqual(paused)
  }
  stroke.seek(.1)
  expect(point()).toEqual(start)
})

it('matches the stroke at 30 and 120 Hz and lets both rays settle on a perch', async () => {
  const id = 'longnose-hawkfish'
  const { scene, fin } = await loadSwimmer(id)
  preparePectoralFlex(id, scene)
  const stroke = bindWebGPUPectorals(id, scene, bindFishTurningRig(scene, id))!
  const tips = fin.skeleton.bones.slice(-2)
  function sample(hz: number, perched = false) {
    for (let i = 0; i < hz * 2; i++) {
      stroke.afterClip!(perched ? 0 : 1, false, 1 / hz, 1, perched)
      stroke.advance(1 / hz, straight)
    }
    return tips.map(bone => bone.quaternion.clone())
  }
  stroke.seek(0)
  const slow = sample(30)
  stroke.seek(0)
  const fast = sample(120)
  expect(slow[0].angleTo(new Quaternion())).toBeGreaterThan(.08)
  expect(slow[0].angleTo(fast[0])).toBeLessThan(.003)
  for (const q of sample(60, true)) expect(q.angleTo(new Quaternion())).toBeLessThan(.0001)
})

function makeFishUniforms(): FishFlexUniforms {
  return {
    uFlexTime: { value: 0 },
    uFlexFrequencyHz: { value: 1.2 },
    uFlexWaveNumber: { value: 6.98 },
    uFlexTailAmplitude: { value: 0.04 },
    uFlexEnvelopeA: { value: 0.1 },
    uFlexEnvelopeP: { value: 2.0 },
    uFlexPhase: { value: 0 },
    uFlexSnoutZ: { value: 1.0 },
    uFlexTailZ: { value: -1.0 },
    uFlexBodyLength: { value: 2.0 },
    uFlexBodyHalfHeight: { value: 0.58 },
    uFlexFinRippleAmp: { value: 0 },
    uFlexGillAmplitude: { value: 0 },
    uFlexMouthAmplitude: { value: 0 },
    uFlexEnabled: { value: 1 },
  }
}

describe('webgpu-fish-fins (AQ-72 natural fin optics)', () => {
  it('defines bounded fin profiles for every studio reef fish', () => {
    expect(Object.keys(WEBGPU_FISH_FIN_PROFILES).sort()).toEqual([...studioFish].sort())
    for (const speciesId of studioFish) {
      const p = getWebGPUFishFinProfile(speciesId)
      expect(p.pectoralWebAlpha, speciesId).toBeGreaterThan(0.25)
      expect(p.pectoralWebAlpha, speciesId).toBeLessThanOrEqual(p.pectoralBaseAlpha)
      expect(p.pectoralRayFreq, speciesId).toBeGreaterThanOrEqual(20)
      expect(p.dorsalStartY, speciesId).toBeLessThan(p.dorsalEdgeY)
      expect(p.caudalStartS, speciesId).toBeLessThan(p.caudalEdgeS)
      expect(p.dorsalAnalBacklight, speciesId).toBeGreaterThan(0.15)
      expect(p.caudalBacklight, speciesId).toBeGreaterThan(0.2)
      expect(p.iridescenceStrength, speciesId).toBeGreaterThan(0)
      expect(p.iridescenceStrength, speciesId).toBeLessThanOrEqual(0.28)
    }
    expect(getWebGPUFishFinProfile('unknown-species')).toBe(DEFAULT_WEBGPU_FISH_FIN_PROFILE)
  })

  it('keeps crystal-hyaline pectorals sheerer than pigmented pectorals while highlighting rays and feathering tips', () => {
    const hyaline = getWebGPUFishFinProfile('copperband-butterflyfish')
    const yellowTang = getWebGPUFishFinProfile('yellow-tang')
    const grouper = getWebGPUFishFinProfile('flagtail-grouper')
    const blueTang = getWebGPUFishFinProfile('blue-tang')

    expect(hyaline.pectoralWebAlpha).toBeLessThan(grouper.pectoralWebAlpha)
    expect(yellowTang.pectoralWebAlpha).toBeLessThan(blueTang.pectoralWebAlpha)

    // Mid-fan vs trailing tip feathering + ray boost over web.
    const midRay = evaluatePectoralFinOpacity({ y: yellowTang.pectoralRootY, z: yellowTang.pectoralRootZ - 0.16 }, 0.9, yellowTang)
    const tipEdge = evaluatePectoralFinOpacity({ y: yellowTang.pectoralRootY, z: yellowTang.pectoralRootZ - 0.35 }, 0.9, yellowTang)
    expect(midRay.finalAlpha).toBeGreaterThan(tipEdge.finalAlpha)
    expect(midRay.rayStrength).toBeGreaterThan(0.4)
    expect(tipEdge.finalAlpha).toBeGreaterThan(0)

    // Zero texture alpha stays completely transparent outside the fin silhouette.
    const outside = evaluatePectoralFinOpacity({ y: 0, z: 0.3 }, 0, yellowTang)
    expect(outside.finalAlpha).toBe(0)
  })

  it('isolates thin dorsal, anal, and caudal fins on the body mesh while excluding thick flanks and snout', () => {
    const body = { snoutZ: 1.0, bodyLength: 2.0, bodyHalfHeight: 0.65 }
    const tang = getWebGPUFishFinProfile('yellow-tang')

    const thickFlank = evaluateMedianFinMask({ x: 0.16, y: 0.1, z: 0.1 }, body, tang)
    expect(thickFlank.medianMask).toBe(0)
    expect(thickFlank.backlight).toBe(0)

    const snoutTip = evaluateMedianFinMask({ x: 0.005, y: 0.05, z: 0.92 }, body, tang)
    expect(snoutTip.medianMask).toBe(0)

    const dorsalSail = evaluateMedianFinMask({ x: 0.004, y: 0.58, z: -0.1 }, body, tang)
    expect(dorsalSail.dorsalAnalMask).toBeGreaterThan(0.8)
    expect(dorsalSail.backlight).toBeGreaterThan(0.25)

    const caudalTail = evaluateMedianFinMask({ x: 0.004, y: 0.05, z: -0.92 }, body, tang)
    expect(caudalTail.caudalMask).toBeGreaterThan(0.8)
    expect(caudalTail.backlight).toBeGreaterThan(0.3)
  })

  it('tags, registers, and builds WebGPU node materials for body and pectoral primitives across all 17 species', () => {
    const renderer = {
      library: {
        fromMaterial: (mat: MeshStandardMaterial) => {
          const node = new MeshStandardNodeMaterial()
          node.transparent = mat.transparent
          node.defines = { ...mat.defines }
          return node
        },
      },
    } as unknown as WebGPURenderer
    const library = createSurfaceLibrary(renderer, new CubeTexture(), new DataTexture())

    for (const speciesId of studioFish) {
      const root = new Object3D()
      const bodyMat = new MeshStandardMaterial({ name: `${speciesId}_Mat` })
      const finMat = new MeshStandardMaterial({
        name: `${speciesId}_pectoral_fin_Mat`,
        transparent: true,
        depthWrite: false,
      })
      finMat.defines = { FISH_FIN: 1 }
      if (speciesId === 'banggai-cardinalfish') finMat.defines.CARDINAL_FIN = 1

      const bodyMesh = new Mesh(new BoxGeometry(0.2, 0.4, 2.0), bodyMat)
      const finMesh = new Mesh(new BoxGeometry(0.1, 0.2, 0.3), finMat)
      root.add(bodyMesh, finMesh)

      tagWebGPUFishFins(speciesId, root)
      registerWebGPUFishFins(bodyMesh)
      registerWebGPUFishFins(finMesh)
      expect(getWebGPUFishFinSpecies(bodyMat)).toBe(speciesId)
      expect(getWebGPUFishFinSpecies(finMat)).toBe(speciesId)

      const uniforms = makeFishUniforms()
      setSurfaceInputs(bodyMat, { fish: uniforms })
      setSurfaceInputs(finMat, { fish: uniforms })
      library.bind(bodyMat, { fish: uniforms })
      library.bind(finMat, { fish: uniforms })

      const bodyNode = renderer.library.fromMaterial(bodyMat) as MeshStandardNodeMaterial
      const finNode = renderer.library.fromMaterial(finMat) as MeshStandardNodeMaterial
      expect(bodyNode.colorNode, `${speciesId} body color`).not.toBeNull()
      expect(bodyNode.emissiveNode, `${speciesId} body emission`).not.toBeNull()
      expect(bodyNode.transparent, `${speciesId} body stays opaque depth-writing`).toBe(false)
      expect(finNode.opacityNode, `${speciesId} pectoral opacity`).not.toBeNull()
      expect(finNode.emissiveNode, `${speciesId} pectoral emission`).not.toBeNull()
    }
    library.dispose()
  })
})
