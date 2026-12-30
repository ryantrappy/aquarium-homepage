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
})

export const RIO_NEGRO_FISH_MODEL_URLS: Readonly<Record<RioNegroSpeciesId, string>> = Object.freeze({
  'heckel-discus': new URL('../assets/freshwater/heckel-discus.glb', import.meta.url).href,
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
}>

export const RIO_NEGRO_SURFACE_LEAF_COUNTS = Object.freeze({
  desktop: 12,
  narrow: 6,
})

export const RIO_NEGRO_SURFACE_LEAF_Y = 2.775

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
  surfaceLeafBatch?: THREE.InstancedMesh
  obstacles: SolidObstacleVolume[]
  footprints: readonly RockFootprint[]
  leafInstanceCount: number
  surfaceLeafCount: number
  update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean): void
  dispose(): void
}>

function deterministicRand(seedRef: { s: number }): number {
  seedRef.s = (Math.imul(seedRef.s, 1664525) + 1013904223) >>> 0
  return seedRef.s / 4294967296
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

  // 4. GPU-instanced multi-stage curled broadleaf litter & twigs clustered around root feet & eddies
  //    (leaving ~50% of the sunlit central pale quartz sand clearing open!)
  const leafTemplates = collectLeafMeshes(templates.leafLitterKit)
  const instancedBatches: THREE.InstancedMesh[] = []
  const seedRef = { s: narrow ? 21107 : 21191 }
  let leafInstanceCount = 0

  if (leafTemplates.length > 0) {
    const totalLeaves = narrow ? 78 : 148
    const perVariantCounts = leafTemplates.map((_, idx) => {
      // Twigs/pods (last variant) get fewer instances (~14%); curled leaves get the majority
      if (idx === leafTemplates.length - 1 && leafTemplates.length > 1) {
        return Math.max(8, Math.round(totalLeaves * 0.14))
      }
      return Math.max(12, Math.round((totalLeaves * 0.86) / Math.max(1, leafTemplates.length - 1)))
    })

    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const halfX = narrow ? 2.1 : 4.65

    // Natural leaf-litter accumulation pockets around root bases & rear eddies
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

    leafTemplates.forEach((tmpl, variantIdx) => {
      const count = perVariantCounts[variantIdx]!
      const srcMat = Array.isArray(tmpl.material) ? tmpl.material[0] : tmpl.material
      const mat = srcMat instanceof THREE.MeshStandardMaterial ? srcMat.clone() : new THREE.MeshStandardMaterial({ color: '#7a4420', roughness: 0.76 })
      mat.vertexColors = false
      mat.color.setRGB(1.48, 1.32, 1.12)
      mat.side = THREE.DoubleSide
      mat.metalness = 0
      mat.roughness = Math.max(0.76, Math.min(0.95, mat.roughness))
      mat.envMapIntensity = 0.22

      const batch = new THREE.InstancedMesh(tmpl.geometry.clone(), mat, count)
      batch.name = `RioNegroLeafBatch_${variantIdx}`
      batch.castShadow = false
      batch.receiveShadow = true
      batch.raycast = () => {}

      for (let i = 0; i < count; i++) {
        const usePocket = deterministicRand(seedRef) < 0.82
        let wx: number
        let wz: number
        if (usePocket) {
          const pocket = pockets[Math.floor(deterministicRand(seedRef) * pockets.length)]!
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
        const scale = (narrow ? 0.78 : 0.92) * (0.72 + deterministicRand(seedRef) * 0.62)

        dummy.position.set(wx, wy + 0.004 + deterministicRand(seedRef) * 0.008, wz)
        dummy.rotation.set(
          tilt.pitch + (deterministicRand(seedRef) - 0.5) * 0.14,
          yaw,
          tilt.roll + (deterministicRand(seedRef) - 0.5) * 0.14,
        )
        dummy.scale.set(scale, scale, scale)
        dummy.updateMatrix()
        batch.setMatrixAt(i, dummy.matrix)

        // Subtle organic shade variation per leaf instance (warm copper/amber/sepia)
        const shade = 0.88 + deterministicRand(seedRef) * 0.42
        color.setRGB(shade * 1.08, shade * 0.96, shade * 0.84)
        batch.setColorAt(i, color)
      }

      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
      group.add(batch)
      instancedBatches.push(batch)
      leafInstanceCount += count
    })
  }

  // 5. Sparse GPU-instanced drifting surface canopy leaves riding the waterline underside (AQ-220)
  let surfaceLeafBatch: THREE.InstancedMesh | undefined
  const surfaceLeafSeeds: SurfaceCanopyLeafSeed[] = []
  const surfaceLeafSpanHalfX = narrow ? 2.05 : 5.25
  const surfaceLeafDummy = new THREE.Object3D()

  if (leafTemplates.length > 0) {
    const surfaceCount = narrow ? RIO_NEGRO_SURFACE_LEAF_COUNTS.narrow : RIO_NEGRO_SURFACE_LEAF_COUNTS.desktop
    const leafTmpl = leafTemplates[0]!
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

  let disposed = false
  return {
    group,
    surfaceCurtain,
    backgroundForest,
    surfaceLeafBatch,
    obstacles,
    footprints,
    leafInstanceCount,
    surfaceLeafCount: surfaceLeafSeeds.length,
    update(elapsedSeconds: number, paused: boolean, reducedMotion: boolean) {
      if (disposed || paused || reducedMotion) return
      // Gentle laminar Amazon riverine drift on the hanging upper surface rootlets
      surfaceCurtain.rotation.z = Math.sin(elapsedSeconds * 0.52) * 0.014 + Math.sin(elapsedSeconds * 1.13) * 0.005
      surfaceCurtain.rotation.x = Math.cos(elapsedSeconds * 0.38) * 0.008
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
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const batch of instancedBatches) {
        batch.dispose()
      }
      instancedBatches.length = 0
      disposeTree(group)
    },
  }
}
