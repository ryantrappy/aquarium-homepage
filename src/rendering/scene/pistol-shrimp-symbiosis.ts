import * as THREE from 'three'
import type { BehaviorState } from '../../lib/fish-behavior'
import type { AxisAlignedBox, Vec3 } from '../../simulation/habitat-navigation'
import { evaluateAragoniteSandWorldY, FRONT_SAND_EDGE_Z, type RockFootprint } from './aragonite-sand'
import { FISH_RENDER_LENGTH_INCHES, fishRenderLength } from './fish-scale'
import { seedForId } from './motion'

export const PISTOL_SHRIMP_SPECIES_ID = 'candy-stripe-pistol-shrimp' as const
export const WATCHMAN_GOBY_SPECIES_ID = 'yellow-watchman-goby' as const

export type PistolBurrowPhase = 'emerge' | 'bulldoze' | 'pause-antenna' | 'retreat' | 'alert'

export type PistolShrimpBurrowSite = Readonly<{
  x: number
  sandY: number
  z: number
  /** World-space yaw pointing out of the rock-edge burrow toward open foreground sand. */
  facingYaw: number
}>

export type PistolSymbiosisActor = Readonly<{
  id: string
  speciesId: string
  position: Vec3
  yaw: number
  speed: number
  stopped: boolean
  startled: boolean
  hunting?: boolean
}>

export type PistolSymbiosisPoseOverride = Readonly<{
  role: 'pistol-shrimp' | 'sentinel-goby'
  phase: PistolBurrowPhase
  position: Vec3
  yaw: number
  pitch: number
  bank: number
  speed: number
  effortMultiplier: number
  behaviorState: BehaviorState
  pairedWithId?: string
}>

export type PistolSandPuffParticle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  maxAge: number
  radius: number
  sandY: number
  active: boolean
}

export type PistolBurrowPairingState = {
  readonly shrimpId: string
  readonly burrow: PistolShrimpBurrowSite
  /** Seconds within the ~7.6 s bulldozing cycle. */
  cycleSeconds: number
  /** Remaining threat crouch hold timer (seconds). */
  alertSeconds: number
  /** Current normalized forward excursion from burrow threshold [0..1]. */
  excursion: number
  /** Whether a puff burst has already fired during the current bulldoze push. */
  puffFiredInCycle: boolean
  /** Currently paired Yellow watchman goby service ID, if one is present and eligible. */
  sentinelGobyId?: string
  /** Current phase label for inspection/tests. */
  phase: PistolBurrowPhase
}

export type PistolSymbiosisSnapshot = Readonly<{
  burrows: readonly Readonly<{
    shrimpId: string
    sentinelGobyId?: string
    phase: PistolBurrowPhase
    excursion: number
    burrow: PistolShrimpBurrowSite
  }>[]
  activeSandPuffs: number
}>

export const PISTOL_BURROW_CYCLE_SECONDS = 7.6
export const PISTOL_BURROW_ROCK_CLEARANCE_M = 0.16
export const PISTOL_BURROW_EXCURSION_M = 0.16
export const PISTOL_SENTINEL_SIDE_OFFSET_M = 0.17
export const PISTOL_SENTINEL_FWD_OFFSET_M = 0.08
export const PISTOL_THREAT_RADIUS_M = 1.25
export const PISTOL_MAX_SAND_PUFF_PARTICLES = 36

type RawBurrowSpot = Readonly<{ x: number; z: number; facingYaw: number }>

// Curated foreground rock-base burrow aprons in wide laptop & narrow phone layouts,
// hugging the arch & island rock feet so the shrimp bulldozes outward into clear sand
// while its paired Yellow watchman goby stands sentinel in full view.
const WIDE_PISTOL_BURROWS: readonly RawBurrowSpot[] = Object.freeze([
  { x: -0.48, z: -0.34, facingYaw: 0.44 },
  { x: 0.54, z: -0.26, facingYaw: -0.46 },
  { x: -1.24, z: 0.22, facingYaw: 0.34 },
  { x: 1.16, z: 0.20, facingYaw: -0.38 },
])

const NARROW_PISTOL_BURROWS: readonly RawBurrowSpot[] = Object.freeze([
  { x: -0.32, z: -0.18, facingYaw: 0.38 },
  { x: 0.34, z: -0.14, facingYaw: -0.42 },
  { x: -0.72, z: 0.22, facingYaw: 0.30 },
])

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

function deterministicUnit(seed: number): number {
  let h = seed >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function isPistolBurrowClearOfFootprints(
  x: number,
  z: number,
  footprints: readonly RockFootprint[],
  clearanceM = PISTOL_BURROW_ROCK_CLEARANCE_M,
): boolean {
  for (const fp of footprints) {
    const rx = Math.max(0.05, fp.radiusX + clearanceM)
    const rz = Math.max(0.05, fp.radiusZ + clearanceM)
    const dx = (x - fp.x) / rx
    const dz = (z - fp.z) / rz
    if (dx * dx + dz * dz < 1) return false
  }
  return true
}

export function resolvePistolShrimpBurrowSites(
  count: number,
  narrow: boolean,
  footprints: readonly RockFootprint[],
  waterBounds: AxisAlignedBox,
  sandHeightAt: (x: number, z: number) => number = (x, z) => evaluateAragoniteSandWorldY(x, z, narrow, footprints),
): PistolShrimpBurrowSite[] {
  if (count <= 0) return []
  const candidates = narrow ? NARROW_PISTOL_BURROWS : WIDE_PISTOL_BURROWS
  const chosen: PistolShrimpBurrowSite[] = []
  const minX = waterBounds.min.x + 0.34
  const maxX = waterBounds.max.x - 0.34
  const minZ = Math.max(waterBounds.min.z + 0.35, -0.35)
  const maxZ = Math.min(waterBounds.max.z - 0.22, FRONT_SAND_EDGE_Z - 0.14)

  const tryPlace = (cand: RawBurrowSpot): PistolShrimpBurrowSite | undefined => {
    const baseX = clamp(cand.x, minX, maxX)
    const baseZ = clamp(cand.z, minZ, maxZ)
    // Try primary spot, then slight outward nudge along sand apron if a rock footprint shifts slightly
    for (let step = 0; step <= 6; step++) {
      const z = clamp(baseZ + step * 0.08, minZ, maxZ)
      const x = clamp(baseX + (step % 2 === 0 ? 0 : (baseX < 0 ? 0.06 : -0.06)), minX, maxX)
      if (!isPistolBurrowClearOfFootprints(x, z, footprints)) continue
      if (chosen.some(existing => Math.hypot(existing.x - x, existing.z - z) < 0.42)) continue
      return {
        x,
        sandY: sandHeightAt(x, z),
        z,
        facingYaw: cand.facingYaw,
      }
    }
    return undefined
  }

  for (const cand of candidates) {
    if (chosen.length >= count) break
    const site = tryPlace(cand)
    if (site) chosen.push(site)
  }

  // Deterministic open-sand fallback if all curated rock-base spots are taken
  for (let i = chosen.length; i < count; i++) {
    const x = clamp(-0.5 + i * 0.48, minX, maxX)
    const z = clamp(0.45, minZ, maxZ)
    chosen.push({
      x,
      sandY: sandHeightAt(x, z),
      z,
      facingYaw: x < 0 ? 0.36 : -0.36,
    })
  }
  return chosen
}

function createSoftRadialAlphaTexture(innerAlpha: number): THREE.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  grad.addColorStop(0, `rgba(255,255,255,${innerAlpha.toFixed(2)})`)
  grad.addColorStop(0.55, `rgba(255,255,255,${(innerAlpha * 0.52).toFixed(2)})`)
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

export function createPistolBurrowMoundMesh(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'pistol_shrimp_burrow_mound'

  // Feathered soft-edged dark cavern recess tucked smoothly into the sand (no hard disc rim)
  const pitGeo = new THREE.CircleGeometry(0.088, 22)
  pitGeo.rotateX(-Math.PI / 2)
  const pitAlphaMap = createSoftRadialAlphaTexture(0.88)
  const pitMat = new THREE.MeshStandardMaterial({
    color: 0x0d131a,
    roughness: 0.98,
    metalness: 0,
    transparent: true,
    opacity: pitAlphaMap ? 0.92 : 0.72,
    ...(pitAlphaMap ? { alphaMap: pitAlphaMap } : {}),
    depthWrite: false,
  })
  const pit = new THREE.Mesh(pitGeo, pitMat)
  pit.position.set(0, 0.002, -0.022)
  pit.scale.set(1.22, 1, 0.82)
  group.add(pit)

  // Sculpted crescent aragonite sand berm bulldozed around the burrow mouth
  const bermGeo = new THREE.TorusGeometry(0.082, 0.028, 10, 24, Math.PI * 1.25)
  bermGeo.rotateX(Math.PI / 2)
  bermGeo.rotateY(-Math.PI * 0.12)
  const posAttr = bermGeo.attributes.position
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i)
    const vy = posAttr.getY(i)
    const vz = posAttr.getZ(i)
    const ripple = 1 + 0.18 * Math.sin(vx * 42 + vz * 31)
    posAttr.setY(i, Math.max(-0.004, vy * 0.48 * ripple))
  }
  bermGeo.computeVertexNormals()
  const bermMat = new THREE.MeshStandardMaterial({
    color: 0xd8ceb8,
    roughness: 0.93,
    metalness: 0,
  })
  const berm = new THREE.Mesh(bermGeo, bermMat)
  berm.position.set(0, 0.003, 0.012)
  berm.scale.set(1.22, 0.95, 1.02)
  group.add(berm)

  // Small crushed coral-rubble chips reinforcing the burrow lintel & apron (classic Alpheus architecture)
  const rubbleMat = new THREE.MeshStandardMaterial({
    color: 0xbcae98,
    roughness: 0.9,
    metalness: 0,
  })
  const rubbleSpecs: readonly [number, number, number, number, number, number][] = [
    [-0.072, 0.011, -0.036, 0.024, 0.014, 0.018],
    [0.068, 0.010, -0.032, 0.022, 0.012, 0.016],
    [-0.024, 0.013, -0.068, 0.032, 0.016, 0.022],
    [0.034, 0.008, 0.044, 0.016, 0.009, 0.014],
  ]
  for (const [rx, ry, rz, sx, sy, sz] of rubbleSpecs) {
    const chipGeo = new THREE.DodecahedronGeometry(1, 0)
    const chip = new THREE.Mesh(chipGeo, rubbleMat)
    chip.position.set(rx, ry, rz)
    chip.scale.set(sx, sy, sz)
    chip.rotation.set(rx * 11, rz * 17, rx * 7)
    group.add(chip)
  }

  return group
}

export type PistolSandPuffVisual = {
  readonly mesh: THREE.InstancedMesh
  sync(particles: readonly PistolSandPuffParticle[]): void
  dispose(): void
}

export function createPistolSandPuffVisual(maxParticles = PISTOL_MAX_SAND_PUFF_PARTICLES): PistolSandPuffVisual {
  const geometry = new THREE.IcosahedronGeometry(1, 0)
  const material = new THREE.MeshStandardMaterial({
    color: 0xeee4ce,
    roughness: 0.88,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, maxParticles)
  mesh.name = 'pistol_shrimp_sand_puffs'
  mesh.frustumCulled = false
  mesh.count = 0
  const dummy = new THREE.Object3D()

  return {
    mesh,
    sync(particles) {
      let visible = 0
      for (let i = 0; i < particles.length && visible < maxParticles; i++) {
        const p = particles[i]!
        if (!p.active) continue
        const lifeT = clamp(p.age / Math.max(0.05, p.maxAge), 0, 1)
        const expand = 0.75 + 0.65 * Math.sin(lifeT * Math.PI)
        const fade = lifeT < 0.14 ? lifeT / 0.14 : 1 - (lifeT - 0.14) / 0.86
        const scale = p.radius * expand * Math.max(0.08, fade)
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.age * 2.1 + i, p.age * 1.7, i * 0.6)
        dummy.scale.set(scale * 1.18, scale * 0.85, scale * 1.12)
        dummy.updateMatrix()
        mesh.setMatrixAt(visible++, dummy.matrix)
      }
      mesh.count = visible
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}

export type PistolShrimpSymbiosisController = {
  syncBurrows(
    shrimpIds: readonly string[],
    narrow: boolean,
    footprints: readonly RockFootprint[],
    waterBounds: AxisAlignedBox,
    sandHeightAt?: (x: number, z: number) => number,
  ): ReadonlyMap<string, PistolShrimpBurrowSite>
  notifyGlassTap(worldPoint: Vec3): void
  step(
    dtSeconds: number,
    actors: readonly PistolSymbiosisActor[],
    options: Readonly<{
      paused: boolean
      reducedMotion: boolean
      flowDirectionX?: number
      sandHeightAt: (x: number, z: number) => number
    }>,
  ): ReadonlyMap<string, PistolSymbiosisPoseOverride>
  getSandPuffParticles(): readonly PistolSandPuffParticle[]
  getBurrowSite(shrimpId: string): PistolShrimpBurrowSite | undefined
  isControlled(actorId: string): boolean
  getSnapshot(): PistolSymbiosisSnapshot
  dispose(): void
}

export function createPistolShrimpSymbiosisController(): PistolShrimpSymbiosisController {
  const burrows = new Map<string, PistolBurrowPairingState>()
  const controlledIds = new Set<string>()
  const particles: PistolSandPuffParticle[] = Array.from({ length: PISTOL_MAX_SAND_PUFF_PARTICLES }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, maxAge: 1, radius: 0.006, sandY: -2, active: false,
  }))
  let emissionCounter = 0

  function emitSandPuff(origin: Vec3, facingYaw: number, sandY: number, flowDirectionX: number): void {
    const sinY = Math.sin(facingYaw)
    const cosY = Math.cos(facingYaw)
    const count = 18
    let spawned = 0
    for (let i = 0; i < particles.length && spawned < count; i++) {
      const p = particles[i]!
      if (p.active) continue
      const s = ++emissionCounter
      const r1 = deterministicUnit(s * 7919 + 13)
      const r2 = deterministicUnit(s * 6271 + 29)
      const r3 = deterministicUnit(s * 3571 + 47)
      const spread = (r1 - 0.5) * 0.11
      const fwd = 0.02 + r2 * 0.055
      p.x = origin.x + sinY * fwd + cosY * spread
      p.z = origin.z + cosY * fwd - sinY * spread
      p.y = sandY + 0.018 + r3 * 0.028
      const pushSpeed = 0.11 + r2 * 0.11
      p.vx = sinY * pushSpeed + cosY * (r1 - 0.5) * 0.13 + flowDirectionX * 0.036
      p.vz = cosY * pushSpeed - sinY * (r1 - 0.5) * 0.13
      p.vy = 0.18 + r3 * 0.16
      p.age = 0
      p.maxAge = 1.05 + r1 * 0.65
      p.radius = 0.009 + r2 * 0.011
      p.sandY = sandY
      p.active = true
      spawned++
    }
  }

  function stepParticles(dt: number, flowDirectionX: number): void {
    if (!(dt > 0)) return
    const drag = Math.exp(-4.0 * dt)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]!
      if (!p.active) continue
      p.age += dt
      if (p.age >= p.maxAge) {
        p.active = false
        continue
      }
      p.vx = p.vx * drag + flowDirectionX * 0.014 * dt
      p.vz *= drag
      p.vy = (p.vy - 0.36 * dt) * Math.exp(-2.1 * dt)
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      if (p.y < p.sandY + 0.003) {
        p.y = p.sandY + 0.003
        p.vy = 0
        p.vx *= 0.45
        p.vz *= 0.45
      }
    }
  }

  return {
    syncBurrows(shrimpIds, narrow, footprints, waterBounds, sandHeightAt) {
      const sites = resolvePistolShrimpBurrowSites(shrimpIds.length, narrow, footprints, waterBounds, sandHeightAt)
      const nextIds = new Set(shrimpIds)
      for (const id of [...burrows.keys()]) {
        if (!nextIds.has(id)) burrows.delete(id)
      }
      const result = new Map<string, PistolShrimpBurrowSite>()
      shrimpIds.forEach((shrimpId, idx) => {
        const site = sites[idx]!
        const existing = burrows.get(shrimpId)
        if (existing) {
          burrows.set(shrimpId, { ...existing, burrow: site })
        } else {
          // Stagger initial phase cleanly into the active bulldoze window so symbiosis reads immediately
          const seedPhase = deterministicUnit(seedForId(shrimpId) ^ 0x51a7) * 1.1
          burrows.set(shrimpId, {
            shrimpId,
            burrow: site,
            cycleSeconds: 1.55 + seedPhase,
            alertSeconds: 0,
            excursion: 0.55,
            puffFiredInCycle: false,
            phase: 'bulldoze',
          })
        }
        result.set(shrimpId, site)
      })
      return result
    },

    notifyGlassTap(worldPoint) {
      for (const state of burrows.values()) {
        const dist = Math.hypot(worldPoint.x - state.burrow.x, worldPoint.z - state.burrow.z)
        if (dist <= 2.8) {
          state.alertSeconds = Math.max(state.alertSeconds, 2.4)
        }
      }
    },

    step(dtSeconds, actors, options) {
      const overrides = new Map<string, PistolSymbiosisPoseOverride>()
      controlledIds.clear()
      if (burrows.size === 0) return overrides

      const dt = options.paused ? 0 : Math.max(0, dtSeconds)
      const flowDirX = options.flowDirectionX ?? -1
      const actorById = new Map(actors.map(actor => [actor.id, actor]))
      const claimedGobies = new Set<string>()
      const eligibleGobies = actors.filter(
        a => a.speciesId === WATCHMAN_GOBY_SPECIES_ID && !a.stopped && !a.startled,
      )

      for (const state of burrows.values()) {
        const shrimpActor = actorById.get(state.shrimpId)
        if (!shrimpActor) continue

        // Pair or retain the closest eligible Yellow watchman goby as burrow sentinel
        let gobyActor: PistolSymbiosisActor | undefined
        if (state.sentinelGobyId) {
          const prev = eligibleGobies.find(g => g.id === state.sentinelGobyId && !claimedGobies.has(g.id))
          if (prev) gobyActor = prev
        }
        if (!gobyActor) {
          let bestDist = Infinity
          for (const g of eligibleGobies) {
            if (claimedGobies.has(g.id)) continue
            const d = Math.hypot(g.position.x - state.burrow.x, g.position.z - state.burrow.z)
            if (d < bestDist) {
              bestDist = d
              gobyActor = g
            }
          }
        }
        state.sentinelGobyId = gobyActor?.id
        if (gobyActor) claimedGobies.add(gobyActor.id)

        // Check passing large-fish or predator threats near burrow entrance
        if (dt > 0 && !options.reducedMotion) {
          let threatened = shrimpActor.startled
          for (const a of actors) {
            if (a.id === state.shrimpId || a.id === state.sentinelGobyId) continue
            const lenIn = FISH_RENDER_LENGTH_INCHES[a.speciesId] ?? 3
            if (lenIn < 6.0 && !a.hunting) continue
            const dist = Math.hypot(
              a.position.x - state.burrow.x,
              a.position.y - (state.burrow.sandY + 0.12),
              a.position.z - state.burrow.z,
            )
            if (dist < (a.hunting ? PISTOL_THREAT_RADIUS_M * 1.35 : PISTOL_THREAT_RADIUS_M)) {
              threatened = true
              break
            }
          }
          if (threatened) state.alertSeconds = Math.max(state.alertSeconds, 2.2)
          else state.alertSeconds = Math.max(0, state.alertSeconds - dt)
        }

        const sinY = Math.sin(state.burrow.facingYaw)
        const cosY = Math.cos(state.burrow.facingYaw)

        // Advance bulldozing state cycle (frozen cleanly on Pause or calm static pose on reducedMotion)
        if (options.reducedMotion) {
          state.phase = 'pause-antenna'
          state.excursion = 0.62
        } else if (state.alertSeconds > 0) {
          state.phase = 'alert'
          const targetExc = 0.08
          state.excursion += (targetExc - state.excursion) * Math.min(1, dt * 6.5)
        } else {
          if (dt > 0) {
            const prevCycle = state.cycleSeconds
            state.cycleSeconds = (state.cycleSeconds + dt) % PISTOL_BURROW_CYCLE_SECONDS
            if (state.cycleSeconds < prevCycle) state.puffFiredInCycle = false
          }
          const t = state.cycleSeconds
          if (t < 1.5) {
            state.phase = 'emerge'
            const u = t / 1.5
            state.excursion = 0.14 + 0.44 * (u * u * (3 - 2 * u))
          } else if (t < 3.4) {
            state.phase = 'bulldoze'
            const u = (t - 1.5) / 1.9
            state.excursion = 0.58 + 0.42 * (u * u * (3 - 2 * u))
            if (!state.puffFiredInCycle && u >= 0.35 && dt > 0) {
              state.puffFiredInCycle = true
              const clawDist = state.excursion * PISTOL_BURROW_EXCURSION_M + fishRenderLength(PISTOL_SHRIMP_SPECIES_ID) * 0.48
              const cx = state.burrow.x + sinY * clawDist
              const cz = state.burrow.z + cosY * clawDist
              emitSandPuff({ x: cx, y: options.sandHeightAt(cx, cz), z: cz }, state.burrow.facingYaw, options.sandHeightAt(cx, cz), flowDirX)
            }
          } else if (t < 5.5) {
            state.phase = 'pause-antenna'
            state.excursion = 1.0 - 0.06 * Math.sin(((t - 3.4) / 2.1) * Math.PI)
          } else {
            state.phase = 'retreat'
            const u = (t - 5.5) / (PISTOL_BURROW_CYCLE_SECONDS - 5.5)
            state.excursion = 1.0 - 0.86 * (u * u * (3 - 2 * u))
          }
        }

        // Compute grounded pistol shrimp pose (feet sit cleanly on aragonite sand heightfield)
        const sx = state.burrow.x + sinY * (state.excursion * PISTOL_BURROW_EXCURSION_M)
        const sz = state.burrow.z + cosY * (state.excursion * PISTOL_BURROW_EXCURSION_M)
        const sy = options.sandHeightAt(sx, sz)
        const isMoving = state.phase === 'emerge' || state.phase === 'bulldoze' || state.phase === 'retreat'
        const pitchRad = state.phase === 'bulldoze' ? 0.09 : state.phase === 'alert' ? -0.05 : 0.02
        const shrimpBehavior: BehaviorState =
          state.phase === 'alert' ? 'retreat'
            : state.phase === 'bulldoze' ? 'forage'
              : state.phase === 'pause-antenna' ? 'idle'
                : 'swim'

        if (!shrimpActor.stopped) {
          overrides.set(state.shrimpId, {
            role: 'pistol-shrimp',
            phase: state.phase,
            position: { x: sx, y: sy, z: sz },
            yaw: state.burrow.facingYaw + (state.phase === 'pause-antenna' ? 0.08 * Math.sin(state.cycleSeconds * 1.4) : 0),
            pitch: pitchRad,
            bank: 0,
            speed: isMoving && !options.reducedMotion ? 0.055 : 0,
            effortMultiplier: state.phase === 'bulldoze' ? 1.42 : state.phase === 'alert' ? 1.25 : 0.88,
            behaviorState: shrimpBehavior,
            pairedWithId: state.sentinelGobyId,
          })
          controlledIds.add(state.shrimpId)
        }

        // Coordinated Yellow watchman goby sentinel pose beside the burrow entrance
        if (gobyActor) {
          const sideSign = state.burrow.x < 0 ? 1 : -1
          const crouchBack = state.phase === 'alert' ? -0.05 : 0
          const gx = state.burrow.x + cosY * (sideSign * PISTOL_SENTINEL_SIDE_OFFSET_M) + sinY * (PISTOL_SENTINEL_FWD_OFFSET_M + crouchBack)
          const gz = state.burrow.z - sinY * (sideSign * PISTOL_SENTINEL_SIDE_OFFSET_M) + cosY * (PISTOL_SENTINEL_FWD_OFFSET_M + crouchBack)
          const gobyHalfHeight = fishRenderLength(WATCHMAN_GOBY_SPECIES_ID) * 0.21
          const gy = options.sandHeightAt(gx, gz) + gobyHalfHeight + (state.phase === 'alert' ? -0.008 : 0.004)
          const sentinelYaw = state.burrow.facingYaw + sideSign * 0.26 + (options.reducedMotion ? 0 : 0.06 * Math.sin(state.cycleSeconds * 0.9))

          overrides.set(gobyActor.id, {
            role: 'sentinel-goby',
            phase: state.phase,
            position: { x: gx, y: gy, z: gz },
            yaw: sentinelYaw,
            pitch: state.phase === 'alert' ? 0.06 : -0.05,
            bank: 0,
            speed: 0,
            effortMultiplier: state.phase === 'alert' ? 1.3 : 0.72,
            behaviorState: state.phase === 'alert' ? 'retreat' : 'idle',
            pairedWithId: state.shrimpId,
          })
          controlledIds.add(gobyActor.id)
        }
      }

      if (!options.reducedMotion) {
        stepParticles(dt, flowDirX)
      }
      return overrides
    },

    getSandPuffParticles() {
      return particles
    },

    getBurrowSite(shrimpId) {
      return burrows.get(shrimpId)?.burrow
    },

    isControlled(actorId) {
      return controlledIds.has(actorId)
    },

    getSnapshot() {
      return {
        burrows: [...burrows.values()].map(b => ({
          shrimpId: b.shrimpId,
          sentinelGobyId: b.sentinelGobyId,
          phase: b.phase,
          excursion: b.excursion,
          burrow: b.burrow,
        })),
        activeSandPuffs: particles.filter(p => p.active).length,
      }
    },

    dispose() {
      burrows.clear()
      controlledIds.clear()
      for (const p of particles) p.active = false
    },
  }
}
