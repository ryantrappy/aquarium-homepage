import * as THREE from 'three'
import type { SolidObstacleVolume } from '../../simulation/habitat-navigation'
import type { RioNegroSpeciesId } from '../../lib/rio-negro-species'
import { getRioNegroSpeciesById } from '../../lib/rio-negro-species'
import { evaluateAragoniteSandTilt, evaluateAragoniteSandWorldY, type RockFootprint } from './aragonite-sand'
import { disposeTree } from './dispose-tree'
import { TANK_UNITS_PER_INCH } from './fish-scale'

export const RIO_NEGRO_HARDSCAPE_URLS = Object.freeze({
  buttressLeft: new URL('../assets/freshwater/rn-buttress-root-left.glb', import.meta.url).href,
  galhadaRight: new URL('../assets/freshwater/rn-galhada-branch-right.glb', import.meta.url).href,
  surfaceCurtain: new URL('../assets/freshwater/rn-surface-root-curtain.glb', import.meta.url).href,
  backgroundForest: new URL('../assets/freshwater/rn-background-forest.glb', import.meta.url).href,
  leafLitterKit: new URL('../assets/freshwater/rn-leaf-litter-kit.glb', import.meta.url).href,
  floatingFrogbit: new URL('../assets/freshwater/rn-floating-frogbit.glb', import.meta.url).href,
  igapoBranches: new URL('../assets/freshwater/rn-igapo-branches.glb', import.meta.url).href,
  submergedPlants: new URL('../assets/freshwater/rn-submerged-plants.glb', import.meta.url).href,
})

export const RIO_NEGRO_FISH_MODEL_URLS: Readonly<Record<RioNegroSpeciesId, string>> = Object.freeze({
  'heckel-discus': new URL('../assets/freshwater/heckel-discus.glb', import.meta.url).href,
  'alenquer-discus': new URL('../assets/freshwater/alenquer-discus.glb', import.meta.url).href,
  'rio-negro-angelfish': new URL('../assets/freshwater/rio-negro-angelfish.glb', import.meta.url).href,
  'cardinal-tetra': new URL('../assets/freshwater/cardinal-tetra.glb', import.meta.url).href,
  'rummy-nose-tetra': new URL('../assets/freshwater/rummy-nose-tetra.glb', import.meta.url).href,
  'adolfos-cory': new URL('../assets/freshwater/adolfos-cory.glb', import.meta.url).href,
  'starlight-bristlenose': new URL('../assets/freshwater/starlight-bristlenose.glb', import.meta.url).href,
  'marbled-hatchetfish': new URL('../assets/freshwater/marbled-hatchetfish.glb', import.meta.url).href,
  'hockeystick-pencilfish': new URL('../assets/freshwater/hockeystick-pencilfish.glb', import.meta.url).href,
  'flag-cichlid': new URL('../assets/freshwater/flag-cichlid.glb', import.meta.url).href,
  'cupid-eartheater': new URL('../assets/freshwater/cupid-eartheater.glb', import.meta.url).href,
  'natterers-twig-catfish': new URL('../assets/freshwater/natterers-twig-catfish.glb', import.meta.url).href,
  'checkerboard-cichlid': new URL('../assets/freshwater/checkerboard-cichlid.glb', import.meta.url).href,
  'rio-negro-dwarf-cichlid': new URL('../assets/freshwater/rio-negro-dwarf-cichlid.glb', import.meta.url).href,
})

/** Measured nose-to-tail swim-axis length of each Rio Negro GLB (~1.93-2.04 canonical units). */
export const RIO_NEGRO_SWIM_AXIS_LENGTH: Readonly<Record<RioNegroSpeciesId, number>> = Object.freeze({
  'heckel-discus': 2.0,
  'alenquer-discus': 1.9909,
  'rio-negro-angelfish': 1.9305,
  'cardinal-tetra': 2.0,
  'rummy-nose-tetra': 2.0,
  'adolfos-cory': 2.0,
  'starlight-bristlenose': 2.0398,
  'marbled-hatchetfish': 1.9961,
  'hockeystick-pencilfish': 1.9961,
  'flag-cichlid': 1.9892,
  'cupid-eartheater': 1.9902,
  'natterers-twig-catfish': 1.9902,
  'checkerboard-cichlid': 1.9823,
  'rio-negro-dwarf-cichlid': 1.9902,
})

export function rioNegroFishRenderLength(speciesId: RioNegroSpeciesId): number {
  const sp = getRioNegroSpeciesById(speciesId)
  return (sp?.renderLengthInches ?? 3.0) * TANK_UNITS_PER_INCH
}

export function rioNegroFishModelScale(speciesId: RioNegroSpeciesId): number {
  return rioNegroFishRenderLength(speciesId) / (RIO_NEGRO_SWIM_AXIS_LENGTH[speciesId] || 2.0)
}

/** Root-foot contact footprints on the pale quartz silica sand floor (for subtle contact AO & leaf clustering). */
export function rioNegroContactFootprints(narrow: boolean): readonly RockFootprint[] {
  if (narrow) {
    return Object.freeze([
      Object.freeze({ x: -1.18, z: -1.42, radiusX: 0.92, radiusZ: 0.76 }),
      Object.freeze({ x: 1.24, z: -1.52, radiusX: 0.84, radiusZ: 0.72 }),
    ])
  }
  return Object.freeze([
    Object.freeze({ x: -3.25, z: -1.25, radiusX: 1.35, radiusZ: 1.10 }),
    Object.freeze({ x: -1.45, z: -0.95, radiusX: 0.85, radiusZ: 0.75 }),
    Object.freeze({ x: 3.10, z: -1.35, radiusX: 1.30, radiusZ: 1.05 }),
  ])
}

/**
 * Navigation obstacle AABBs matching the primary submerged tree buttress and fallen galhada limbs
 * while keeping the central sunlit quartz clearing and left navigable root arch completely open.
 */
export function createRioNegroCollisionObstacles(narrow: boolean): SolidObstacleVolume[] {
  if (narrow) {
    return [
      {
        id: 'rn-buttress-trunk-narrow',
        bounds: { min: { x: -2.4, y: -2.6, z: -2.6 }, max: { x: -1.2, y: 2.8, z: -0.9 } },
      },
      {
        id: 'rn-galhada-upper-narrow',
        bounds: { min: { x: 1.15, y: -1.2, z: -2.5 }, max: { x: 2.4, y: 2.8, z: -0.9 } },
      },
    ]
  }
  return [
    // Left gnarled tree trunk pier (leaves the open arch under x = -2.2..-0.85 navigable!)
    {
      id: 'rn-buttress-trunk-left',
      bounds: { min: { x: -4.4, y: -2.6, z: -2.45 }, max: { x: -2.85, y: 2.8, z: -0.95 } },
    },
    // Right fallen upper hardwood trunk
    {
      id: 'rn-galhada-trunk-right',
      bounds: { min: { x: 2.75, y: -1.6, z: -2.45 }, max: { x: 4.35, y: 2.8, z: -1.0 } },
    },
  ]
}

export type RioNegroHardscapeTemplates = Readonly<{
  buttressLeft: THREE.Object3D
  galhadaRight: THREE.Object3D
  surfaceCurtain: THREE.Object3D
  backgroundForest?: THREE.Object3D
  leafLitterKit: THREE.Object3D
  floatingFrogbit?: THREE.Object3D
  igapoBranches?: THREE.Object3D
  submergedPlants?: THREE.Object3D
}>

export const RIO_NEGRO_SURFACE_LEAF_COUNTS = Object.freeze({
  desktop: 12,
  narrow: 6,
})

export const RIO_NEGRO_SURFACE_LEAF_Y = 2.775

export const RIO_NEGRO_HUMIC_MOTE_COUNTS = Object.freeze({
  desktop: 68,
  narrow: 34,
})

export type HumicMoteSeed = Readonly<{
  baseX: number
  baseY: number
  baseZ: number
  radius: number
  driftSpeed: number
  bobPhase: number
  bobAmp: number
  spinSpeed: number
}>

export type HumicMoteTransform = Readonly<{
  x: number
  y: number
  z: number
  rotX: number
  rotY: number
  rotZ: number
  scaleX: number
  scaleY: number
  scaleZ: number
}>

/**
 * Evaluates a drifting suspended Rio Negro humic tannin micro-fleck's transform (`AQ-229`).
 * Wraps smoothly across `[-spanHalfX, +spanHalfX]` with soft edge tapering and gentle vertical convection.
 */
export function evaluateHumicMoteTransform(
  seed: HumicMoteSeed,
  elapsedSeconds: number,
  spanHalfX: number,
): HumicMoteTransform {
  const safeSpan = Math.max(0.5, spanHalfX)
  const fullSpan = safeSpan * 2
  const t = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0
  const rawX = seed.baseX + t * seed.driftSpeed
  const wrapped = ((((rawX + safeSpan) % fullSpan) + fullSpan) % fullSpan) - safeSpan
  const edgeDist = safeSpan - Math.abs(wrapped)
  const edgeFade = Math.min(1, Math.max(0, edgeDist / 0.65))
  const smoothFade = edgeFade * edgeFade * (3 - 2 * edgeFade)

  const bob = Math.sin(t * 0.68 + seed.bobPhase) * seed.bobAmp
  const crossZ = Math.cos(t * 0.34 + seed.bobPhase * 1.4) * 0.09
  const s = seed.radius * smoothFade
  return {
    x: wrapped,
    y: seed.baseY + bob,
    z: seed.baseZ + crossZ,
    rotX: seed.bobPhase + t * seed.spinSpeed * 0.7,
    rotY: seed.bobPhase * 1.3 + t * seed.spinSpeed,
    rotZ: seed.bobPhase * 0.6 - t * seed.spinSpeed * 0.5,
    scaleX: s * 1.25,
    scaleY: s * 0.58,
    scaleZ: s * 1.05,
  }
}

export type SurfaceCanopyLeafSeed = Readonly<{
  baseX: number
  baseZ: number
  scale: number
  driftSpeed: number
  baseYaw: number
  spinSpeed: number
  bobPhase: number
  bobAmp: number
  tiltX: number
  tiltZ: number
}>

export type SurfaceCanopyLeafTransform = Readonly<{
  x: number
  y: number
  z: number
  rotX: number
  rotY: number
  rotZ: number
  scale: number
}>

/**
 * Evaluates a drifting Rio Negro surface canopy leaf's waterline transform (AQ-220).
 * Wraps smoothly left-to-right across `[-spanHalfX, +spanHalfX]` with soft edge scale
 * tapering so leaves never visibly pop at tank boundaries.
 */
export function evaluateSurfaceCanopyLeafTransform(
  seed: SurfaceCanopyLeafSeed,
  elapsedSeconds: number,
  spanHalfX: number,
): SurfaceCanopyLeafTransform {
  const safeSpan = Math.max(0.5, spanHalfX)
  const fullSpan = safeSpan * 2
  const t = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0
  const rawX = seed.baseX + t * seed.driftSpeed
  const wrapped = ((((rawX + safeSpan) % fullSpan) + fullSpan) % fullSpan) - safeSpan
  const edgeDist = safeSpan - Math.abs(wrapped)
  const edgeFade = Math.min(1, Math.max(0, edgeDist / 0.55))
  const smoothFade = edgeFade * edgeFade * (3 - 2 * edgeFade)

  const bob = Math.sin(t * 1.18 + seed.bobPhase) * seed.bobAmp
  const crossDrift = Math.sin(t * 0.42 + seed.bobPhase * 1.3) * 0.08
  return {
    x: wrapped,
    y: RIO_NEGRO_SURFACE_LEAF_Y + bob,
    z: seed.baseZ + crossDrift,
    rotX: seed.tiltX + Math.sin(t * 0.95 + seed.bobPhase) * 0.055,
    rotY: seed.baseYaw + t * seed.spinSpeed,
    rotZ: seed.tiltZ + Math.cos(t * 0.82 + seed.bobPhase) * 0.055,
    scale: seed.scale * smoothFade,
  }
}

export type RioNegroHabitatAssembly = Readonly<{
  group: THREE.Group
  surfaceCurtain: THREE.Object3D
  backgroundForest?: THREE.Object3D
  igapoBranchesGroup?: THREE.Group
  submergedPlantsGroup?: THREE.Group
  floatingFrogbitGroup?: THREE.Group
  humicDetritusGroup?: THREE.Group
  snaggedLeafBatches?: readonly THREE.InstancedMesh[]
  surfaceLeafBatch?: THREE.InstancedMesh
  humicMoteBatch?: THREE.InstancedMesh
  obstacles: SolidObstacleVolume[]
  footprints: readonly RockFootprint[]
  leafInstanceCount: number
  snaggedLeafCount: number
  humicDetritusPatchCount: number
  surfaceLeafCount: number
  humicMoteCount: number
  floatingFrogbitCount: number
  igapoBranchCount: number
  submergedPlantCount: number
  update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean): void
  dispose(): void
}>

function deterministicRand(seedRef: { s: number }): number {
  seedRef.s = (Math.imul(seedRef.s, 1664525) + 1013904223) >>> 0
  return seedRef.s / 4294967296
}

/**
 * Generates a deterministic procedural RGBA soft-feathered organic humic mulm/silt DataTexture
 * (`AQ-232`) with zero DOM/canvas dependency so root-base leaf pockets blend organically into
 * pale quartz silica sand without square borders.
 */
function createHumicMulmTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size
    const dy = (v - 0.5) * 2
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size
      const dx = (u - 0.5) * 2
      const r = Math.hypot(dx, dy)
      // Organic wavy silt-finger noise across multiple spatial scales
      const n1 = Math.sin(u * 15.7 + Math.cos(v * 12.3)) * Math.cos(v * 14.1 - u * 6.2)
      const n2 = Math.sin((u * 29.4 + v * 23.1) + 1.3) * Math.cos((u * 18.8 - v * 27.5))
      const n3 = Math.sin(u * 53.0 - v * 47.0 + n1 * 2.1)
      const cloud = 0.5 + 0.28 * n1 + 0.14 * n2 + 0.08 * n3
      const warpedR = r + (cloud - 0.5) * 0.34
      const radialFade = Math.max(0, Math.min(1, (0.90 - warpedR) / 0.62))
      const smooth = radialFade * radialFade * (3 - 2 * radialFade)
      const speckle = 0.80 + 0.20 * Math.max(0, Math.min(1, 0.5 + 0.5 * n3))
      const alpha = Math.max(0, Math.min(1, smooth * (0.48 + 0.32 * cloud) * speckle))

      // Warm dark organic peat-umber humic silt tones
      const tone = 0.65 + 0.35 * cloud
      const idx = (y * size + x) * 4
      data[idx] = Math.round(Math.min(255, 58 * tone))
      data[idx + 1] = Math.round(Math.min(255, 33 * tone))
      data[idx + 2] = Math.round(Math.min(255, 13 * tone))
      data[idx + 3] = Math.round(alpha * 255)
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

function cloneAndNormalizeWood(
  source: THREE.Object3D,
  brightness: readonly [number, number, number] = [1.56, 1.36, 1.10],
  roughnessMin = 0.72,
  emissiveTint?: Readonly<{ hex: string; intensity: number }>,
): THREE.Object3D {
  const cloned = source.clone(true)
  cloned.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    node.castShadow = true
    node.receiveShadow = true
    const mats = Array.isArray(node.material) ? node.material : [node.material]
    const fresh = mats.map(mat => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat
      const copy = mat.clone()
      // Never inherit accidental vertexColors darkening from GLB attributes
      copy.vertexColors = false
      copy.color.setRGB(brightness[0], brightness[1], brightness[2])
      copy.metalness = 0
      // Matte-satin submerged hardwood bark so close-ups never reflect marine cyan glare
      copy.roughness = Math.max(roughnessMin, Math.min(0.95, copy.roughness))
      copy.envMapIntensity = 0.22
      copy.normalScale.set(1.22, 1.22)
      if (emissiveTint) {
        copy.emissive = new THREE.Color(emissiveTint.hex)
        copy.emissiveIntensity = emissiveTint.intensity
      }
      return copy
    })
    node.material = Array.isArray(node.material) ? fresh : fresh[0]!
  })
  return cloned
}

function collectLeafMeshes(kit: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  kit.traverse(node => {
    if (node instanceof THREE.Mesh) meshes.push(node)
  })
  return meshes
}

/**
 * Assembles the complete Rio Negro blackwater flooded-forest (*igapó*) scene:
 * - Left gnarled tree buttress with open navigable root arch
 * - Right fallen canopy branch tangle (*galhada*)
 * - Hanging waterline surface root curtain with subtle laminar drift sway
 * - GPU-instanced multi-stage curled broadleaf litter & sunken twigs seated onto the pale quartz sand floor
 */
export function assembleRioNegroHabitat(
  templates: RioNegroHardscapeTemplates,
  narrow: boolean,
): RioNegroHabitatAssembly {
  const group = new THREE.Group()
  group.name = 'RioNegroIgapoHabitat'
  const footprints = rioNegroContactFootprints(narrow)
  const obstacles = createRioNegroCollisionObstacles(narrow)

  const sandYAt = (x: number, z: number) => evaluateAragoniteSandWorldY(x, z, narrow, footprints)

  // 1. Left submerged tree buttress & navigable 3D root arch
  const buttress = cloneAndNormalizeWood(
    templates.buttressLeft,
    [1.56, 1.36, 1.10],
    0.72,
    { hex: '#2e1a09', intensity: 0.17 },
  )
  buttress.name = 'RioNegroButtressLeft'
  const leftX = narrow ? -1.42 : -2.65
  const leftZ = narrow ? -1.65 : -1.55
  const leftScale = narrow ? 0.78 : 0.98
  // Extend Y cleanly past the waterline ceiling so the fluted buttress never shows a submerged top cap
  buttress.scale.set(leftScale, leftScale * 1.07, leftScale)
  buttress.position.set(leftX, sandYAt(leftX, leftZ) - 0.04, leftZ)
  buttress.rotation.set(0, narrow ? 0.14 : 0.10, 0)
  group.add(buttress)

  // 2. Right fallen canopy hardwood crown (galhada)
  const galhada = cloneAndNormalizeWood(
    templates.galhadaRight,
    [1.60, 1.38, 1.12],
    0.72,
    { hex: '#2e1a09', intensity: 0.18 },
  )
  galhada.name = 'RioNegroGalhadaRight'
  const rightX = narrow ? 1.48 : 2.85
  const rightZ = narrow ? -1.72 : -1.62
  const rightScale = narrow ? 0.76 : 0.96
  galhada.scale.set(rightScale, rightScale * 1.06, rightScale)
  galhada.position.set(rightX, sandYAt(rightX, rightZ) - 0.04, rightZ)
  galhada.rotation.set(0, narrow ? -0.18 : -0.12, 0)
  group.add(galhada)

  // 3. Hanging aerial/surface root curtain framing the sunlit upper canopy opening softly
  const surfaceCurtain = cloneAndNormalizeWood(
    templates.surfaceCurtain,
    [1.48, 1.24, 0.96],
    0.76,
    { hex: '#38200a', intensity: 0.20 },
  )
  surfaceCurtain.name = 'RioNegroSurfaceRootCurtain'
  surfaceCurtain.scale.set(narrow ? 0.64 : 1.22, narrow ? 0.72 : 0.78, 1.0)
  surfaceCurtain.position.set(0, 2.88, -1.72)
  surfaceCurtain.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = false
      node.raycast = () => {}
    }
  })
  group.add(surfaceCurtain)

  // 3b. Distant submerged flooded-forest silhouettes veiled by Beer-Lambert humic in-scattering (AQ-228)
  let backgroundForest: THREE.Object3D | undefined
  if (templates.backgroundForest) {
    backgroundForest = cloneAndNormalizeWood(
      templates.backgroundForest,
      [1.12, 0.86, 0.56],
      0.86,
      { hex: '#6c3e15', intensity: 0.48 },
    )
    backgroundForest.name = 'RioNegroBackgroundForest'
    backgroundForest.scale.set(narrow ? 0.56 : 1.06, narrow ? 0.96 : 1.02, 1.0)
    backgroundForest.position.set(0, sandYAt(0, -4.48) - 0.06, -4.48)
    backgroundForest.traverse(node => {
      if (node instanceof THREE.Mesh) {
        node.castShadow = false
        node.receiveShadow = false
        node.raycast = () => {}
        node.userData.shaftNonOccluder = true
      }
    })
    group.add(backgroundForest)
  }

  // 3b2. Mid-ground intersecting slender flooded-forest branches, twig veils & fallen sand-bed limbs (AQ-237)
  let igapoBranchesGroup: THREE.Group | undefined
  let verticalBranchesNode: THREE.Object3D | undefined
  let igapoBranchCount = 0
  if (templates.igapoBranches) {
    igapoBranchesGroup = new THREE.Group()
    igapoBranchesGroup.name = 'RioNegroIgapoBranches'
    const branchMeshes = collectLeafMeshes(templates.igapoBranches)
    const standingTmpl = branchMeshes.find(m => /vertical/i.test(m.name)) ?? branchMeshes[0]
    const fallenTmpl = branchMeshes.find(m => /fallen/i.test(m.name)) ?? (branchMeshes.length > 1 ? branchMeshes[1] : undefined)

    if (standingTmpl) {
      const standing = cloneAndNormalizeWood(
        standingTmpl,
        [1.46, 1.24, 0.96],
        0.74,
        { hex: '#2c1908', intensity: 0.16 },
      )
      standing.name = 'RioNegroVerticalBranches'
      standing.scale.set(narrow ? 0.56 : 1.0, narrow ? 0.96 : 1.04, 1.0)
      standing.position.set(0, sandYAt(0, -2.30) - 0.06, -2.30)
      standing.traverse(node => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true
          node.receiveShadow = true
          node.raycast = () => {}
        }
      })
      igapoBranchesGroup.add(standing)
      verticalBranchesNode = standing
      igapoBranchCount += 1
    }

    if (fallenTmpl) {
      const fallenSpecs = narrow
        ? [
            { x: -0.95, z: -0.35, yaw: 0.42, scale: 0.86 },
            { x: 0.88, z: -0.58, yaw: -0.58, scale: 0.82 },
          ]
        : [
            { x: -2.42, z: -0.18, yaw: 0.36, scale: 1.06 },
            { x: -0.68, z: -0.28, yaw: -0.18, scale: 1.18 },
            { x: 1.48, z: -0.45, yaw: 0.54, scale: 1.02 },
            { x: 3.12, z: -0.12, yaw: -0.42, scale: 0.94 },
          ]
      fallenSpecs.forEach((spec, fIdx) => {
        const limb = cloneAndNormalizeWood(
          fallenTmpl,
          [1.54, 1.32, 1.04],
          0.74,
          { hex: '#301b09', intensity: 0.16 },
        )
        limb.name = `RioNegroFallenBranch_${fIdx}`
        const wy = sandYAt(spec.x, spec.z)
        const tilt = evaluateAragoniteSandTilt(spec.x, spec.z, spec.yaw, narrow, footprints)
        limb.position.set(spec.x, wy - 0.010, spec.z)
        limb.rotation.set(tilt.pitch, spec.yaw, tilt.roll)
        limb.scale.setScalar(spec.scale)
        limb.traverse(node => {
          if (node instanceof THREE.Mesh) {
            node.castShadow = false
            node.receiveShadow = true
            node.raycast = () => {}
          }
        })
        igapoBranchesGroup!.add(limb)
        igapoBranchCount += 1
      })
    }
    group.add(igapoBranchesGroup)
  }

  // 3b3. Rooted submerged Amazonian aquatic plants: chain-sword grass tufts, Amazon sword rosettes & Vallisneria ribbons (AQ-237)
  let submergedPlantsGroup: THREE.Group | undefined
  const submergedPlantSways: Array<{
    node: THREE.Object3D
    baseRotX: number
    baseRotY: number
    baseRotZ: number
    phase: number
    amp: number
  }> = []
  if (templates.submergedPlants) {
    submergedPlantsGroup = new THREE.Group()
    submergedPlantsGroup.name = 'RioNegroSubmergedPlants'
    const plantMeshes = collectLeafMeshes(templates.submergedPlants)
    const grassTmpl = plantMeshes.find(m => /chain_sword|grass|tuft/i.test(m.name)) ?? plantMeshes[0]
    const swordTmpl = plantMeshes.find(m => /amazon_sword|rosette/i.test(m.name)) ?? plantMeshes[1] ?? plantMeshes[0]
    const valTmpl = plantMeshes.find(m => /vallisneria|ribbon/i.test(m.name)) ?? plantMeshes[2] ?? plantMeshes[0]

    const clonePlantMesh = (
      tmpl: THREE.Mesh,
      name: string,
      tint: readonly [number, number, number],
      emissiveHex: string,
      emissiveIntensity: number,
    ): THREE.Mesh => {
      const srcMat = Array.isArray(tmpl.material) ? tmpl.material[0] : tmpl.material
      const mat = srcMat instanceof THREE.MeshStandardMaterial
        ? srcMat.clone()
        : new THREE.MeshStandardMaterial({ color: '#3b6d22', roughness: 0.62 })
      mat.vertexColors = false
      mat.color.setRGB(tint[0], tint[1], tint[2])
      mat.emissive = new THREE.Color(emissiveHex)
      mat.emissiveIntensity = emissiveIntensity
      mat.roughness = Math.max(0.50, Math.min(0.84, mat.roughness))
      mat.metalness = 0
      mat.envMapIntensity = 0.22
      mat.side = THREE.DoubleSide
      const mesh = new THREE.Mesh(tmpl.geometry.clone(), mat)
      mesh.name = name
      mesh.castShadow = false
      mesh.receiveShadow = true
      mesh.raycast = () => {}
      mesh.userData.shaftNonOccluder = true
      return mesh
    }

    type PlantPlacement = {
      kind: 'grass' | 'sword' | 'val'
      x: number
      z: number
      scale: number
      yaw: number
      phase: number
      amp: number
      tint: readonly [number, number, number]
    }

    const placements: PlantPlacement[] = narrow
      ? [
          // Arching grass tufts tucked around pebbles & branch bases
          { kind: 'grass', x: -1.15, z: -0.78, scale: 0.92, yaw: 0.4, phase: 0.3, amp: 0.032, tint: [1.38, 1.62, 0.90] },
          { kind: 'grass', x: 0.48, z: -0.92, scale: 1.04, yaw: 1.8, phase: 1.4, amp: 0.036, tint: [1.46, 1.72, 0.94] },
          { kind: 'grass', x: 1.08, z: -0.72, scale: 0.96, yaw: -1.1, phase: 2.5, amp: 0.034, tint: [1.36, 1.64, 0.88] },
          { kind: 'grass', x: 0.12, z: -1.52, scale: 0.88, yaw: 2.6, phase: 3.7, amp: 0.030, tint: [1.32, 1.56, 0.86] },
          { kind: 'grass', x: -0.62, z: -1.48, scale: 0.86, yaw: -2.2, phase: 4.8, amp: 0.030, tint: [1.34, 1.60, 0.88] },
          // Broad-leaf Amazon sword rosettes framing left & right root pockets
          { kind: 'sword', x: -1.48, z: -1.42, scale: 0.84, yaw: 0.65, phase: 0.9, amp: 0.020, tint: [1.34, 1.56, 0.86] },
          { kind: 'sword', x: 1.38, z: -1.48, scale: 0.88, yaw: -1.45, phase: 2.2, amp: 0.022, tint: [1.40, 1.62, 0.90] },
          { kind: 'sword', x: -0.18, z: -2.25, scale: 0.78, yaw: 1.15, phase: 3.5, amp: 0.018, tint: [1.28, 1.48, 0.82] },
          // Tall swaying Vallisneria ribbons behind branches
          { kind: 'val', x: -1.12, z: -2.35, scale: 0.84, yaw: 0.2, phase: 1.1, amp: 0.042, tint: [1.36, 1.60, 0.88] },
          { kind: 'val', x: 1.18, z: -2.40, scale: 0.88, yaw: -0.25, phase: 2.9, amp: 0.046, tint: [1.42, 1.66, 0.92] },
        ]
      : [
          // Arching Dwarf Chain-Sword / grass tufts clustered around pebbles & branch bases (matching reference center-right & flanks)
          { kind: 'grass', x: -3.22, z: -0.58, scale: 1.05, yaw: 0.35, phase: 0.2, amp: 0.032, tint: [1.38, 1.64, 0.90] },
          { kind: 'grass', x: -2.18, z: -0.78, scale: 0.96, yaw: 1.45, phase: 0.9, amp: 0.034, tint: [1.42, 1.68, 0.92] },
          { kind: 'grass', x: -1.42, z: -1.12, scale: 0.90, yaw: -0.82, phase: 1.6, amp: 0.032, tint: [1.34, 1.58, 0.86] },
          { kind: 'grass', x: 0.52, z: -1.25, scale: 1.08, yaw: 0.72, phase: 2.1, amp: 0.036, tint: [1.48, 1.76, 0.96] },
          { kind: 'grass', x: 1.08, z: -1.02, scale: 1.14, yaw: 2.10, phase: 2.7, amp: 0.038, tint: [1.50, 1.78, 0.98] },
          { kind: 'grass', x: 1.62, z: -0.94, scale: 1.06, yaw: -1.35, phase: 3.3, amp: 0.036, tint: [1.44, 1.70, 0.94] },
          { kind: 'grass', x: 2.12, z: -1.18, scale: 1.18, yaw: 0.25, phase: 3.9, amp: 0.038, tint: [1.46, 1.74, 0.95] },
          { kind: 'grass', x: 2.58, z: -0.82, scale: 0.98, yaw: -2.40, phase: 4.5, amp: 0.034, tint: [1.38, 1.64, 0.90] },
          { kind: 'grass', x: 3.34, z: -0.68, scale: 1.02, yaw: 1.12, phase: 5.1, amp: 0.032, tint: [1.36, 1.60, 0.88] },
          { kind: 'grass', x: -0.46, z: -1.78, scale: 0.92, yaw: -0.44, phase: 5.6, amp: 0.030, tint: [1.32, 1.56, 0.86] },
          { kind: 'grass', x: 1.32, z: -1.72, scale: 1.02, yaw: 1.88, phase: 0.6, amp: 0.034, tint: [1.40, 1.66, 0.92] },
          // Broad-leaf Amazon Sword rosettes (Echinodorus) adding lush planted fullness around root bases
          { kind: 'sword', x: -3.55, z: -1.35, scale: 1.08, yaw: 0.45, phase: 0.5, amp: 0.020, tint: [1.36, 1.58, 0.86] },
          { kind: 'sword', x: -2.28, z: -1.85, scale: 0.98, yaw: 1.95, phase: 1.8, amp: 0.022, tint: [1.40, 1.64, 0.90] },
          { kind: 'sword', x: 0.88, z: -2.02, scale: 1.04, yaw: -0.95, phase: 3.1, amp: 0.022, tint: [1.44, 1.68, 0.92] },
          { kind: 'sword', x: 2.48, z: -1.78, scale: 1.12, yaw: 2.35, phase: 4.3, amp: 0.020, tint: [1.38, 1.62, 0.88] },
          { kind: 'sword', x: 3.72, z: -1.28, scale: 1.02, yaw: -1.75, phase: 5.4, amp: 0.020, tint: [1.34, 1.56, 0.86] },
          // Tall Vallisneria river-ribbon clusters waving behind mid-ground branches
          { kind: 'val', x: -2.92, z: -2.65, scale: 1.06, yaw: 0.15, phase: 0.8, amp: 0.044, tint: [1.36, 1.60, 0.88] },
          { kind: 'val', x: -1.25, z: -2.85, scale: 0.98, yaw: -0.20, phase: 2.0, amp: 0.048, tint: [1.40, 1.64, 0.90] },
          { kind: 'val', x: 1.52, z: -2.75, scale: 1.10, yaw: 0.12, phase: 3.2, amp: 0.048, tint: [1.44, 1.70, 0.92] },
          { kind: 'val', x: 2.95, z: -2.55, scale: 1.08, yaw: -0.18, phase: 4.4, amp: 0.046, tint: [1.38, 1.64, 0.90] },
          { kind: 'val', x: 4.05, z: -2.18, scale: 0.96, yaw: 0.25, phase: 5.6, amp: 0.042, tint: [1.34, 1.58, 0.86] },
        ]

    placements.forEach((p, idx) => {
      const tmpl = p.kind === 'grass' ? grassTmpl : p.kind === 'sword' ? swordTmpl : valTmpl
      if (!tmpl) return
      const plant = clonePlantMesh(
        tmpl,
        `RioNegroPlant_${p.kind}_${idx}`,
        p.tint,
        p.kind === 'grass' ? '#2e5814' : '#244810',
        p.kind === 'grass' ? 0.30 : 0.24,
      )
      const wy = sandYAt(p.x, p.z)
      const tilt = evaluateAragoniteSandTilt(p.x, p.z, p.yaw, narrow, footprints)
      plant.position.set(p.x, wy - 0.008, p.z)
      const rx = tilt.pitch * 0.45
      const rz = tilt.roll * 0.45
      plant.rotation.set(rx, p.yaw, rz)
      plant.scale.setScalar(p.scale)
      submergedPlantsGroup!.add(plant)
      submergedPlantSways.push({
        node: plant,
        baseRotX: rx,
        baseRotY: p.yaw,
        baseRotZ: rz,
        phase: p.phase,
        amp: p.amp,
      })
    })
    group.add(submergedPlantsGroup)
  }

  // 3c. Living floating Amazon frogbit (Limnobium laevigatum) canopy rafts & silky trailing roots (AQ-231)
  let floatingFrogbitGroup: THREE.Group | undefined
  const frogbitRafts: Array<{
    node: THREE.Object3D
    baseX: number
    baseY: number
    baseZ: number
    baseYaw: number
    phase: number
  }> = []
  if (templates.floatingFrogbit) {
    floatingFrogbitGroup = new THREE.Group()
    floatingFrogbitGroup.name = 'RioNegroFloatingFrogbit'
    // Frame the upper waterline with lush sunlit floating greenery (especially upper-right & left-center) while preserving open sunbeam corridors
    const raftSpecs = narrow
      ? [
          { x: -1.18, z: -2.10, scale: 0.84, yaw: 0.25, phase: 0.4 },
          { x: 0.72, z: -1.85, scale: 0.86, yaw: -1.65, phase: 1.5 },
          { x: 1.38, z: -2.18, scale: 0.82, yaw: -2.15, phase: 2.4 },
          { x: -0.15, z: -3.05, scale: 0.72, yaw: 1.35, phase: 4.0 },
        ]
      : [
          { x: -3.35, z: -2.15, scale: 1.12, yaw: 0.35, phase: 0.3 },
          { x: -1.85, z: -2.45, scale: 1.02, yaw: 1.85, phase: 1.7 },
          { x: 1.42, z: -1.92, scale: 1.14, yaw: -0.85, phase: 2.5 },
          { x: 2.38, z: -2.25, scale: 1.12, yaw: -1.40, phase: 3.4 },
          { x: 3.48, z: -2.02, scale: 1.14, yaw: 2.65, phase: 4.6 },
          { x: 4.18, z: -1.88, scale: 0.96, yaw: 0.95, phase: 5.1 },
          { x: -0.22, z: -3.30, scale: 0.92, yaw: -0.55, phase: 5.8 },
        ]

    for (let i = 0; i < raftSpecs.length; i++) {
      const spec = raftSpecs[i]!
      const raft = templates.floatingFrogbit.clone(true)
      raft.name = `RioNegroFrogbitRaft_${i}`
      raft.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        node.castShadow = false
        node.receiveShadow = false
        node.raycast = () => {}
        node.userData.shaftNonOccluder = true
        const isRoot = /root/i.test(node.name)
        const mats = Array.isArray(node.material) ? node.material : [node.material]
        const fresh = mats.map(mat => {
          if (!(mat instanceof THREE.MeshStandardMaterial)) return mat
          const copy = mat.clone()
          copy.vertexColors = false
          copy.metalness = 0
          copy.envMapIntensity = 0.22
          if (isRoot) {
            // Silky pale-ivory submerged water roots softly catching overhead golden canopy light
            copy.color.setRGB(1.56, 1.40, 1.06)
            copy.emissive = new THREE.Color('#644b24')
            copy.emissiveIntensity = 0.38
            copy.roughness = Math.max(0.80, Math.min(0.95, copy.roughness))
            copy.side = THREE.FrontSide
          } else {
            // Backlit translucent sunlit emerald-olive floating frogbit undersides glowing under overhead beam
            copy.color.setRGB(1.56, 1.74, 0.94)
            copy.emissive = new THREE.Color('#648622')
            copy.emissiveIntensity = 0.74
            copy.roughness = Math.max(0.54, Math.min(0.84, copy.roughness))
            copy.side = THREE.DoubleSide
          }
          return copy
        })
        node.material = Array.isArray(node.material) ? fresh : fresh[0]!
      })
      raft.scale.set(spec.scale, spec.scale * (narrow ? 0.86 : 0.96), spec.scale)
      raft.position.set(spec.x, RIO_NEGRO_SURFACE_LEAF_Y + 0.008, spec.z)
      raft.rotation.set(0, spec.yaw, 0)
      floatingFrogbitGroup.add(raft)
      frogbitRafts.push({
        node: raft,
        baseX: spec.x,
        baseY: RIO_NEGRO_SURFACE_LEAF_Y + 0.012,
        baseZ: spec.z,
        baseYaw: spec.yaw,
        phase: spec.phase,
      })
    }
    group.add(floatingFrogbitGroup)
  }

  // 4. GPU-instanced multi-stage curled broadleaf litter & twigs clustered around root feet & eddies
  //    (leaving ~50% of the sunlit central pale quartz sand clearing open!)
  const leafTemplates = collectLeafMeshes(templates.leafLitterKit)
  const instancedBatches: THREE.InstancedMesh[] = []
  const seedRef = { s: narrow ? 21107 : 21191 }
  let leafInstanceCount = 0

  // Natural leaf-litter & organic humic mulm accumulation pockets around root bases & rear eddies
  const pockets = narrow
    ? [
        { x: -1.28, z: -1.15, rx: 0.95, rz: 0.85 },
        { x: 1.25, z: -1.20, rx: 0.95, rz: 0.85 },
        { x: -0.55, z: -2.45, rx: 1.20, rz: 0.95 },
        { x: 0.45, z: 0.35, rx: 0.85, rz: 0.55 },
      ]
    : [
        { x: -3.20, z: -0.85, rx: 1.65, rz: 1.15 },
        { x: -1.65, z: -0.35, rx: 1.15, rz: 0.95 },
        { x: 3.05, z: -0.95, rx: 1.60, rz: 1.15 },
        { x: 1.85, z: 0.15, rx: 1.10, rz: 0.85 },
        { x: -0.20, z: -2.95, rx: 2.35, rz: 0.95 },
      ]

  // 4a. Terrain-conforming feathered dark organic humic mulm/silt patches beneath leaf pockets (AQ-232)
  const humicDetritusGroup = new THREE.Group()
  humicDetritusGroup.name = 'RioNegroHumicDetritus'
  const mulmTex = createHumicMulmTexture(128)
  const mulmMat = new THREE.MeshStandardMaterial({
    map: mulmTex,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
  for (let pIdx = 0; pIdx < pockets.length; pIdx++) {
    const pocket = pockets[pIdx]!
    const w = pocket.rx * 2.15
    const d = pocket.rz * 2.15
    const patchGeo = new THREE.PlaneGeometry(w, d, 10, 10)
    patchGeo.rotateX(-Math.PI / 2)
    const posAttr = patchGeo.attributes.position as THREE.BufferAttribute
    for (let vi = 0; vi < posAttr.count; vi++) {
      const lx = posAttr.getX(vi)
      const lz = posAttr.getZ(vi)
      posAttr.setY(vi, sandYAt(pocket.x + lx, pocket.z + lz) + 0.004)
    }
    patchGeo.computeVertexNormals()
    const patchMesh = new THREE.Mesh(patchGeo, mulmMat)
    patchMesh.name = `RioNegroHumicDetritusPatch_${pIdx}`
    patchMesh.position.set(pocket.x, 0, pocket.z)
    patchMesh.castShadow = false
    patchMesh.receiveShadow = true
    patchMesh.raycast = () => {}
    patchMesh.userData.shaftNonOccluder = true
    humicDetritusGroup.add(patchMesh)
  }
  group.add(humicDetritusGroup)

  if (leafTemplates.length > 0) {
    const totalLeaves = narrow ? 84 : 158
    const hasNamedBotanicals = leafTemplates.some(m => /pebble|twig|pod|leaf/i.test(m.name))
    const hasPebbles = hasNamedBotanicals
      ? leafTemplates.some(m => /pebble/i.test(m.name))
      : leafTemplates.length >= 6
    const classifyTemplate = (tmpl: THREE.Mesh, idx: number): 'pebble' | 'twig-pod' | 'leaf' => {
      if (hasNamedBotanicals) {
        if (/pebble/i.test(tmpl.name)) return 'pebble'
        if (/twig|pod/i.test(tmpl.name)) return 'twig-pod'
        return 'leaf'
      }
      if (hasPebbles && idx === leafTemplates.length - 1) return 'pebble'
      if (
        (hasPebbles && idx === leafTemplates.length - 2) ||
        (!hasPebbles && idx === leafTemplates.length - 1 && leafTemplates.length > 1)
      ) {
        return 'twig-pod'
      }
      return 'leaf'
    }
    const kinds = leafTemplates.map((tmpl, idx) => classifyTemplate(tmpl, idx))
    const leafKindCount = Math.max(1, kinds.filter(k => k === 'leaf').length)
    const perVariantCounts = kinds.map(kind => {
      if (kind === 'pebble') return Math.max(6, Math.round(totalLeaves * 0.10))
      if (kind === 'twig-pod') return Math.max(8, Math.round(totalLeaves * 0.14))
      const leafShare = hasPebbles ? 0.76 : 0.86
      return Math.max(12, Math.round((totalLeaves * leafShare) / leafKindCount))
    })

    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const halfX = narrow ? 2.1 : 4.65

    leafTemplates.forEach((tmpl, variantIdx) => {
      const count = perVariantCounts[variantIdx]!
      const kind = kinds[variantIdx]!
      const isPebble = kind === 'pebble'
      const isTwigPod = kind === 'twig-pod'
      const srcMat = Array.isArray(tmpl.material) ? tmpl.material[0] : tmpl.material
      const mat = srcMat instanceof THREE.MeshStandardMaterial ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: '#7a4420', roughness: 0.76 })
      mat.vertexColors = false
      if (isPebble) {
        mat.color.setRGB(1.24, 1.14, 1.02)
        mat.side = THREE.FrontSide
        mat.roughness = Math.max(0.74, Math.min(0.95, mat.roughness))
      } else if (isTwigPod) {
        mat.color.setRGB(1.48, 1.28, 1.04)
        mat.side = THREE.DoubleSide
        mat.roughness = Math.max(0.76, Math.min(0.95, mat.roughness))
      } else {
        mat.color.setRGB(1.52, 1.36, 1.14)
        mat.side = THREE.DoubleSide
        mat.roughness = Math.max(0.74, Math.min(0.95, mat.roughness))
      }
      mat.metalness = 0
      mat.envMapIntensity = 0.22

      const batch = new THREE.InstancedMesh(tmpl.geometry.clone(), mat, count)
      batch.name = isPebble
        ? 'RioNegroRiverPebbles'
        : isTwigPod
          ? 'RioNegroBotanicalPods'
          : `RioNegroLeafBatch_${variantIdx}`
      batch.castShadow = false
      batch.receiveShadow = true
      batch.raycast = () => {}

      for (let i = 0; i < count; i++) {
        const usePocket = isPebble || deterministicRand(seedRef) < 0.84
        let wx: number
        let wz: number
        if (usePocket) {
          const pocketPool = isPebble ? pockets.slice(0, Math.min(4, pockets.length)) : pockets
          const pocket = pocketPool[Math.floor(deterministicRand(seedRef) * pocketPool.length)]!
          const ang = deterministicRand(seedRef) * Math.PI * 2
          const rad = Math.sqrt(deterministicRand(seedRef))
          wx = pocket.x + Math.cos(ang) * pocket.rx * rad
          wz = pocket.z + Math.sin(ang) * pocket.rz * rad
        } else {
          // Sparse stray leaves drifting near clearing edges (keeping center patch visibly crisp quartz sand)
          wx = (deterministicRand(seedRef) - 0.5) * 2 * halfX
          wz = -3.8 + deterministicRand(seedRef) * 4.7
          if (Math.abs(wx) < 0.75 && wz > -1.35 && wz < 0.55) {
            wx += wx >= 0 ? 1.15 : -1.15
          }
        }
        wx = Math.max(-halfX, Math.min(halfX, wx))
        wz = Math.max(-4.4, Math.min(0.96, wz))

        const wy = sandYAt(wx, wz)
        const yaw = deterministicRand(seedRef) * Math.PI * 2
        const tilt = evaluateAragoniteSandTilt(wx, wz, yaw, narrow, footprints)
        const scale = isPebble
          ? (narrow ? 0.92 : 1.12) * (0.76 + deterministicRand(seedRef) * 0.56)
          : isTwigPod
            ? (narrow ? 0.86 : 1.04) * (0.78 + deterministicRand(seedRef) * 0.48)
            : (narrow ? 0.76 : 0.90) * (0.70 + deterministicRand(seedRef) * 0.62)

        // Seat pebbles and leaves flush into the quartz sand slope so nothing hovers with an air gap
        const yOffset = isPebble
          ? -0.008 + deterministicRand(seedRef) * 0.003
          : isTwigPod
            ? -0.002 + deterministicRand(seedRef) * 0.004
            : -0.001 + deterministicRand(seedRef) * 0.005

        dummy.position.set(wx, wy + yOffset, wz)
        dummy.rotation.set(
          tilt.pitch + (deterministicRand(seedRef) - 0.5) * (isPebble ? 0.08 : 0.14),
          yaw,
          tilt.roll + (deterministicRand(seedRef) - 0.5) * (isPebble ? 0.08 : 0.14),
        )
        dummy.scale.set(scale, scale, scale)
        dummy.updateMatrix()
        batch.setMatrixAt(i, dummy.matrix)

        // Subtle organic shade variation per botanical instance
        const shade = 0.86 + deterministicRand(seedRef) * 0.40
        if (isPebble) {
          color.setRGB(shade * 0.96, shade * 0.92, shade * 0.88)
        } else {
          color.setRGB(shade * 1.10, shade * 0.98, shade * 0.84)
        }
        batch.setColorAt(i, color)
      }

      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
      group.add(batch)
      instancedBatches.push(batch)
      leafInstanceCount += count
    })
  }

  // 4b. Fallen broadleaf litter snagged organically in submerged buttress & galhada branch forks (AQ-232)
  const snaggedLeafBatches: THREE.InstancedMesh[] = []
  const snaggedLeafUpdates: Array<{
    batch: THREE.InstancedMesh
    anchors: ReadonlyArray<{
      x: number
      y: number
      z: number
      rotX: number
      rotY: number
      rotZ: number
      scale: number
      phase: number
    }>
  }> = []
  let snaggedLeafCount = 0
  const snaggedDummy = new THREE.Object3D()

  if (leafTemplates.length > 0) {
    const snagTmpl =
      leafTemplates.find(m => /mahogany|catappa|amber/i.test(m.name))
      ?? leafTemplates.find(m => !/pebble|twig|pod/i.test(m.name))
      ?? leafTemplates[0]!
    const srcMat = Array.isArray(snagTmpl.material) ? snagTmpl.material[0] : snagTmpl.material
    const buildSnagBatch = (
      parentWood: THREE.Object3D,
      batchName: string,
      anchors: ReadonlyArray<{
        x: number
        y: number
        z: number
        rotX: number
        rotY: number
        rotZ: number
        scale: number
        phase: number
      }>,
    ) => {
      const mat = srcMat instanceof THREE.MeshStandardMaterial
        ? srcMat.clone()
        : new THREE.MeshStandardMaterial({ color: '#8a4a20', roughness: 0.78 })
      mat.vertexColors = false
      mat.color.setRGB(1.56, 1.34, 1.06)
      mat.emissive = new THREE.Color('#3a1e09')
      mat.emissiveIntensity = 0.22
      mat.roughness = Math.max(0.74, Math.min(0.94, mat.roughness))
      mat.metalness = 0
      mat.envMapIntensity = 0.22
      mat.side = THREE.DoubleSide

      const batch = new THREE.InstancedMesh(snagTmpl.geometry.clone(), mat, anchors.length)
      batch.name = batchName
      batch.castShadow = false
      batch.receiveShadow = true
      batch.raycast = () => {}

      const c = new THREE.Color()
      anchors.forEach((a, idx) => {
        snaggedDummy.position.set(a.x, a.y, a.z)
        snaggedDummy.rotation.set(a.rotX, a.rotY, a.rotZ)
        snaggedDummy.scale.setScalar(a.scale)
        snaggedDummy.updateMatrix()
        batch.setMatrixAt(idx, snaggedDummy.matrix)
        const shade = 0.88 + (idx % 3) * 0.14
        c.setRGB(shade * 1.12, shade * 0.94, shade * 0.76)
        batch.setColorAt(idx, c)
      })
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
      parentWood.add(batch)
      instancedBatches.push(batch)
      snaggedLeafBatches.push(batch)
      snaggedLeafUpdates.push({ batch, anchors })
      snaggedLeafCount += anchors.length
    }

    // Exact model-space branch fork elbows of build_buttress_root_left & build_galhada_branch_right
    buildSnagBatch(buttress, 'RioNegroSnaggedLeavesLeft', [
      { x: -0.34, y: 2.54, z: -0.10, rotX: 0.34, rotY: 0.45, rotZ: -0.42, scale: 1.15, phase: 0.4 },
      { x: 0.24, y: 2.09, z: 0.02, rotX: 0.26, rotY: -0.82, rotZ: -0.58, scale: 1.04, phase: 1.6 },
      { x: 0.86, y: 1.59, z: 0.10, rotX: -0.22, rotY: 1.15, rotZ: -0.68, scale: 1.10, phase: 2.8 },
      { x: 1.22, y: 0.98, z: 0.20, rotX: 0.42, rotY: 2.20, rotZ: -0.54, scale: 0.98, phase: 3.9 },
      { x: -0.58, y: 3.55, z: 0.14, rotX: 0.28, rotY: -1.45, rotZ: -0.48, scale: 1.06, phase: 5.1 },
      { x: -0.44, y: 1.52, z: 0.22, rotX: -0.30, rotY: 0.72, rotZ: 0.36, scale: 0.95, phase: 0.9 },
    ])
    buildSnagBatch(galhada, 'RioNegroSnaggedLeavesRight', [
      { x: 0.24, y: 3.77, z: -0.06, rotX: 0.25, rotY: -0.55, rotZ: 0.32, scale: 1.08, phase: 1.1 },
      { x: -0.46, y: 3.44, z: 0.09, rotX: -0.28, rotY: 0.88, rotZ: 0.48, scale: 1.02, phase: 2.3 },
      { x: 0.46, y: 2.93, z: -0.08, rotX: 0.36, rotY: -1.65, rotZ: 0.52, scale: 1.14, phase: 3.5 },
      { x: 0.06, y: 2.03, z: 0.00, rotX: -0.24, rotY: 2.05, rotZ: 0.62, scale: 1.06, phase: 4.7 },
      { x: -0.24, y: 1.51, z: 0.07, rotX: 0.32, rotY: 0.35, rotZ: -0.44, scale: 0.96, phase: 5.8 },
      { x: -0.54, y: 0.99, z: 0.16, rotX: 0.22, rotY: -2.10, rotZ: 0.40, scale: 1.04, phase: 0.6 },
    ])

    // Rich hanging copper-amber dried-leaf clusters draped along the left and right flooded-forest twig veils (AQ-237)
    if (verticalBranchesNode) {
      buildSnagBatch(verticalBranchesNode, 'RioNegroDrapedBranchLeaves', [
        // Upper-left sunlit hanging dried-leaf spray
        { x: -3.86, y: 4.92, z: 0.14, rotX: 0.92, rotY: 0.35, rotZ: -0.48, scale: 1.32, phase: 0.3 },
        { x: -3.52, y: 4.65, z: 0.24, rotX: 1.08, rotY: -0.62, rotZ: -0.35, scale: 1.24, phase: 1.0 },
        { x: -3.18, y: 4.38, z: 0.31, rotX: 0.86, rotY: 1.15, rotZ: -0.52, scale: 1.38, phase: 1.7 },
        { x: -2.86, y: 4.02, z: 0.38, rotX: 1.18, rotY: -1.25, rotZ: -0.42, scale: 1.28, phase: 2.4 },
        { x: -2.56, y: 3.68, z: 0.43, rotX: 0.96, rotY: 0.78, rotZ: -0.60, scale: 1.18, phase: 3.1 },
        { x: -2.32, y: 3.24, z: 0.46, rotX: 1.12, rotY: -0.42, rotZ: -0.46, scale: 1.15, phase: 3.8 },
        // Mid-left cascading twig drape
        { x: -3.84, y: 3.88, z: 0.24, rotX: 1.04, rotY: 0.88, rotZ: 0.38, scale: 1.26, phase: 4.4 },
        { x: -3.62, y: 3.42, z: 0.35, rotX: 0.92, rotY: -1.10, rotZ: 0.52, scale: 1.20, phase: 5.0 },
        { x: -3.44, y: 2.94, z: 0.42, rotX: 1.14, rotY: 1.45, rotZ: -0.36, scale: 1.16, phase: 5.6 },
        { x: -3.32, y: 2.52, z: 0.46, rotX: 0.98, rotY: -0.55, rotZ: 0.44, scale: 1.10, phase: 0.8 },
        // Right-side sunlit dried-leaf veil cradling the leaning twigs
        { x: 3.92, y: 4.86, z: 0.08, rotX: 0.96, rotY: -0.48, rotZ: 0.46, scale: 1.34, phase: 1.3 },
        { x: 3.66, y: 4.44, z: 0.20, rotX: 1.12, rotY: 0.82, rotZ: 0.38, scale: 1.26, phase: 2.0 },
        { x: 3.38, y: 3.92, z: 0.30, rotX: 0.88, rotY: -1.35, rotZ: 0.54, scale: 1.32, phase: 2.7 },
        { x: 3.16, y: 3.36, z: 0.38, rotX: 1.08, rotY: 0.54, rotZ: -0.42, scale: 1.22, phase: 3.4 },
        { x: 2.96, y: 2.86, z: 0.44, rotX: 0.94, rotY: -0.92, rotZ: 0.48, scale: 1.18, phase: 4.1 },
        { x: 3.74, y: 3.58, z: 0.30, rotX: 1.16, rotY: 1.18, rotZ: 0.36, scale: 1.24, phase: 4.8 },
        { x: 3.52, y: 2.78, z: 0.44, rotX: 1.02, rotY: -0.68, rotZ: -0.46, scale: 1.16, phase: 5.4 },
        { x: 3.14, y: 2.18, z: 0.48, rotX: 0.90, rotY: 1.62, rotZ: 0.52, scale: 1.12, phase: 0.5 },
      ])
    }
  }

  // 5. Sparse GPU-instanced drifting surface canopy leaves riding the waterline underside (AQ-220)
  let surfaceLeafBatch: THREE.InstancedMesh | undefined
  const surfaceLeafSeeds: SurfaceCanopyLeafSeed[] = []
  const surfaceLeafSpanHalfX = narrow ? 2.05 : 5.25
  const surfaceLeafDummy = new THREE.Object3D()

  if (leafTemplates.length > 0) {
    const surfaceCount = narrow ? RIO_NEGRO_SURFACE_LEAF_COUNTS.narrow : RIO_NEGRO_SURFACE_LEAF_COUNTS.desktop
    const leafTmpl =
      leafTemplates.find(m => /catappa|amber|fresh/i.test(m.name))
      ?? leafTemplates.find(m => !/pebble|twig|pod/i.test(m.name))
      ?? leafTemplates[0]!
    const srcMat = Array.isArray(leafTmpl.material) ? leafTmpl.material[0] : leafTmpl.material
    const surfMat = srcMat instanceof THREE.MeshStandardMaterial
      ? srcMat.clone()
      : new THREE.MeshStandardMaterial({ color: '#9c622a', roughness: 0.56 })
    surfMat.vertexColors = false
    // Backlit translucent rainforest canopy underside warmed by overhead blackwater sunlight
    surfMat.color.setRGB(1.78, 1.46, 0.92)
    surfMat.emissive = new THREE.Color('#694014')
    surfMat.emissiveIntensity = 0.58
    surfMat.roughness = 0.56
    surfMat.metalness = 0
    surfMat.envMapIntensity = 0.22
    surfMat.side = THREE.DoubleSide

    const surfBatch = new THREE.InstancedMesh(leafTmpl.geometry.clone(), surfMat, surfaceCount)
    surfBatch.name = 'RioNegroSurfaceCanopyLeaves'
    surfBatch.castShadow = false
    surfBatch.receiveShadow = false
    surfBatch.frustumCulled = false
    surfBatch.raycast = () => {}
    surfBatch.userData.shaftNonOccluder = true

    const leafColor = new THREE.Color()
    for (let i = 0; i < surfaceCount; i++) {
      const slotX = -surfaceLeafSpanHalfX + ((i + 0.5) / surfaceCount) * (surfaceLeafSpanHalfX * 2)
      const jitterX = (deterministicRand(seedRef) - 0.5) * 0.55
      const seed: SurfaceCanopyLeafSeed = {
        baseX: slotX + jitterX,
        // Placed across the sunlit golden waterline ceiling band (z in [-4.45, -2.05])
        baseZ: -4.45 + deterministicRand(seedRef) * 2.40,
        scale: (narrow ? 1.58 : 1.95) * (0.85 + deterministicRand(seedRef) * 0.47),
        driftSpeed: 0.052 + deterministicRand(seedRef) * 0.036,
        baseYaw: deterministicRand(seedRef) * Math.PI * 2,
        spinSpeed: (deterministicRand(seedRef) - 0.5) * 0.14,
        bobPhase: deterministicRand(seedRef) * Math.PI * 2,
        bobAmp: 0.011 + deterministicRand(seedRef) * 0.008,
        tiltX: 0.08 + (deterministicRand(seedRef) - 0.5) * 0.24,
        tiltZ: (deterministicRand(seedRef) - 0.5) * 0.22,
      }
      surfaceLeafSeeds.push(seed)

      const initPose = evaluateSurfaceCanopyLeafTransform(seed, 0, surfaceLeafSpanHalfX)
      surfaceLeafDummy.position.set(initPose.x, initPose.y, initPose.z)
      surfaceLeafDummy.rotation.set(initPose.rotX, initPose.rotY, initPose.rotZ)
      surfaceLeafDummy.scale.setScalar(initPose.scale)
      surfaceLeafDummy.updateMatrix()
      surfBatch.setMatrixAt(i, surfaceLeafDummy.matrix)

      // Natural canopy leaf-stage tints (sunlit olive-amber, warm ochre, deep chestnut)
      const tone = 0.86 + deterministicRand(seedRef) * 0.34
      const oliveShift = deterministicRand(seedRef) * 0.14
      leafColor.setRGB(tone * (1.06 - oliveShift * 0.4), tone * (0.94 + oliveShift), tone * 0.70)
      surfBatch.setColorAt(i, leafColor)
    }

    surfBatch.instanceMatrix.needsUpdate = true
    if (surfBatch.instanceColor) surfBatch.instanceColor.needsUpdate = true
    group.add(surfBatch)
    instancedBatches.push(surfBatch)
    surfaceLeafBatch = surfBatch
  }

  // 6. Sunlit suspended humic tannin micro-motes drifting slowly through golden blackwater sunbeams (AQ-229)
  const humicMoteCount = narrow ? RIO_NEGRO_HUMIC_MOTE_COUNTS.narrow : RIO_NEGRO_HUMIC_MOTE_COUNTS.desktop
  const humicMoteSeeds: HumicMoteSeed[] = []
  const humicMoteSpanHalfX = narrow ? 2.15 : 4.85
  const humicMoteDummy = new THREE.Object3D()
  const humicMoteGeo = new THREE.IcosahedronGeometry(1, 0)
  const humicMoteMat = new THREE.MeshStandardMaterial({
    color: '#efc278',
    emissive: new THREE.Color('#df9b3c'),
    emissiveIntensity: 0.56,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.15,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  })
  const humicMoteBatch = new THREE.InstancedMesh(humicMoteGeo, humicMoteMat, humicMoteCount)
  humicMoteBatch.name = 'RioNegroHumicMotes'
  humicMoteBatch.castShadow = false
  humicMoteBatch.receiveShadow = false
  humicMoteBatch.frustumCulled = false
  humicMoteBatch.raycast = () => {}
  humicMoteBatch.userData.shaftNonOccluder = true

  const moteColor = new THREE.Color()
  for (let i = 0; i < humicMoteCount; i++) {
    // Concentrate ~60% of motes softly inside the sunlit central clearing so sunbeams feel tangible
    const inBeam = deterministicRand(seedRef) < 0.60
    const baseX = inBeam
      ? (deterministicRand(seedRef) - 0.5) * humicMoteSpanHalfX * 1.05
      : (deterministicRand(seedRef) - 0.5) * humicMoteSpanHalfX * 1.92
    const baseY = -1.95 + deterministicRand(seedRef) * 4.35
    const baseZ = -3.15 + deterministicRand(seedRef) * 4.15
    const seed: HumicMoteSeed = {
      baseX,
      baseY,
      baseZ,
      radius: 0.0065 + deterministicRand(seedRef) * 0.0095,
      driftSpeed: 0.032 + deterministicRand(seedRef) * 0.042,
      bobPhase: deterministicRand(seedRef) * Math.PI * 2,
      bobAmp: 0.045 + deterministicRand(seedRef) * 0.055,
      spinSpeed: (deterministicRand(seedRef) - 0.5) * 0.65,
    }
    humicMoteSeeds.push(seed)

    const initPose = evaluateHumicMoteTransform(seed, 0, humicMoteSpanHalfX)
    humicMoteDummy.position.set(initPose.x, initPose.y, initPose.z)
    humicMoteDummy.rotation.set(initPose.rotX, initPose.rotY, initPose.rotZ)
    humicMoteDummy.scale.set(initPose.scaleX, initPose.scaleY, initPose.scaleZ)
    humicMoteDummy.updateMatrix()
    humicMoteBatch.setMatrixAt(i, humicMoteDummy.matrix)

    const warmth = inBeam ? 0.92 + deterministicRand(seedRef) * 0.30 : 0.62 + deterministicRand(seedRef) * 0.28
    moteColor.setRGB(warmth * 1.08, warmth * 0.84, warmth * 0.48)
    humicMoteBatch.setColorAt(i, moteColor)
  }
  humicMoteBatch.instanceMatrix.needsUpdate = true
  if (humicMoteBatch.instanceColor) humicMoteBatch.instanceColor.needsUpdate = true
  group.add(humicMoteBatch)
  instancedBatches.push(humicMoteBatch)

  let disposed = false
  return {
    group,
    surfaceCurtain,
    backgroundForest,
    igapoBranchesGroup,
    submergedPlantsGroup,
    floatingFrogbitGroup,
    humicDetritusGroup,
    snaggedLeafBatches,
    surfaceLeafBatch,
    humicMoteBatch,
    obstacles,
    footprints,
    leafInstanceCount,
    snaggedLeafCount,
    humicDetritusPatchCount: pockets.length,
    surfaceLeafCount: surfaceLeafSeeds.length,
    humicMoteCount: humicMoteSeeds.length,
    floatingFrogbitCount: frogbitRafts.length,
    igapoBranchCount,
    submergedPlantCount: submergedPlantSways.length,
    update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean) {
      if (disposed || paused || reducedMotion) return
      // Gentle laminar Amazon riverine drift on the hanging upper surface rootlets
      surfaceCurtain.rotation.z = Math.sin(elapsedSeconds * 0.52) * 0.014 + Math.sin(elapsedSeconds * 1.13) * 0.005
      surfaceCurtain.rotation.x = Math.cos(elapsedSeconds * 0.38) * 0.008
      for (const plant of submergedPlantSways) {
        const wave = Math.sin(elapsedSeconds * 0.88 + plant.phase) * plant.amp
        const ripple = Math.sin(elapsedSeconds * 1.62 + plant.phase * 1.7) * (plant.amp * 0.35)
        plant.node.rotation.z = plant.baseRotZ - Math.abs(plant.amp) * 0.35 + wave + ripple
        plant.node.rotation.x = plant.baseRotX + Math.cos(elapsedSeconds * 0.64 + plant.phase) * (plant.amp * 0.45)
      }
      for (const raft of frogbitRafts) {
        raft.node.position.x = raft.baseX + Math.sin(elapsedSeconds * 0.36 + raft.phase) * 0.045
        raft.node.position.y = raft.baseY + Math.sin(elapsedSeconds * 1.05 + raft.phase * 1.4) * 0.008
        raft.node.rotation.y = raft.baseYaw + Math.sin(elapsedSeconds * 0.28 + raft.phase) * 0.055
        raft.node.rotation.z = Math.sin(elapsedSeconds * 0.64 + raft.phase) * 0.022
      }
      for (const groupSnag of snaggedLeafUpdates) {
        for (let i = 0; i < groupSnag.anchors.length; i++) {
          const a = groupSnag.anchors[i]!
          const flutter = Math.sin(elapsedSeconds * 1.35 + a.phase) * 0.024
          snaggedDummy.position.set(a.x, a.y, a.z)
          snaggedDummy.rotation.set(a.rotX + flutter * 0.6, a.rotY, a.rotZ + flutter)
          snaggedDummy.scale.setScalar(a.scale)
          snaggedDummy.updateMatrix()
          groupSnag.batch.setMatrixAt(i, snaggedDummy.matrix)
        }
        groupSnag.batch.instanceMatrix.needsUpdate = true
      }
      if (surfaceLeafBatch && surfaceLeafSeeds.length > 0) {
        for (let i = 0; i < surfaceLeafSeeds.length; i++) {
          const pose = evaluateSurfaceCanopyLeafTransform(surfaceLeafSeeds[i]!, elapsedSeconds, surfaceLeafSpanHalfX)
          surfaceLeafDummy.position.set(pose.x, pose.y, pose.z)
          surfaceLeafDummy.rotation.set(pose.rotX, pose.rotY, pose.rotZ)
          surfaceLeafDummy.scale.setScalar(pose.scale)
          surfaceLeafDummy.updateMatrix()
          surfaceLeafBatch.setMatrixAt(i, surfaceLeafDummy.matrix)
        }
        surfaceLeafBatch.instanceMatrix.needsUpdate = true
      }
      if (humicMoteSeeds.length > 0) {
        for (let i = 0; i < humicMoteSeeds.length; i++) {
          const pose = evaluateHumicMoteTransform(humicMoteSeeds[i]!, elapsedSeconds, humicMoteSpanHalfX)
          humicMoteDummy.position.set(pose.x, pose.y, pose.z)
          humicMoteDummy.rotation.set(pose.rotX, pose.rotY, pose.rotZ)
          humicMoteDummy.scale.set(pose.scaleX, pose.scaleY, pose.scaleZ)
          humicMoteDummy.updateMatrix()
          humicMoteBatch.setMatrixAt(i, humicMoteDummy.matrix)
        }
        humicMoteBatch.instanceMatrix.needsUpdate = true
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const batch of instancedBatches) {
        batch.dispose()
      }
      instancedBatches.length = 0
      mulmTex.dispose()
      disposeTree(group)
    },
  }
}
