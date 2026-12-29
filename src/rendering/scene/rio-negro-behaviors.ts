import type { RioNegroSpeciesId } from '../../lib/rio-negro-species'
import type { PistolSandPuffParticle } from './pistol-shrimp-symbiosis'

/** ~42° head-up oblique hover angle for Nannostomus eques (negative pitch = nose up in Three.js YXZ). */
export const HOCKEYSTICK_OBLIQUE_HOVER_PITCH_RAD = -(42 * Math.PI) / 180
/** Faster forward darts relax the oblique pitch slightly toward ~26°. */
export const HOCKEYSTICK_FAST_SWIM_PITCH_RAD = -(26 * Math.PI) / 180
/** Flag cichlid (Mesonauta insignis) characteristic subtle ~11° head-up canopy poise. */
export const FLAG_CICHLID_CANOPY_POISE_PITCH_RAD = -(11 * Math.PI) / 180
/** Cupid eartheater (Biotodoma wavrini) snout-down quartz sand-sifting scoop pitch (+27°). */
export const CUPID_EARTHEATER_SIFT_DIP_PITCH_RAD = (27 * Math.PI) / 180
/** Natterer's twig catfish (Farlowella nattereri) diagonal branch-clinging camouflage pitch (~30° head-up). */
export const TWIG_CATFISH_BRANCH_CLING_PITCH_RAD = -(30 * Math.PI) / 180
/** Twig catfish relaxes pitch toward ~8° during smooth wood-to-wood glides. */
export const TWIG_CATFISH_GLIDE_PITCH_RAD = -(8 * Math.PI) / 180
/** Dwarf cichlids (Dicrossus / Apistogramma) gentle nose-down leaf-litter inspection tilt (+7°). */
export const DWARF_CICHLID_LEAF_INSPECT_PITCH_RAD = (7 * Math.PI) / 180

export const RIO_NEGRO_MAX_SAND_SIFT_PARTICLES = 72

export type CupidSandSiftPhase = 'cruise' | 'dip' | 'winnow'

export type RioNegroSandSiftActor = Readonly<{
  id: string
  speciesId: RioNegroSpeciesId
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  renderLength: number
  sandY: number
}>

export type RioNegroSpeciesPostureOverride = Readonly<{
  pitchOffsetRad: number
  yOffsetM: number
  phase: CupidSandSiftPhase
}>

type SiftState = {
  phase: CupidSandSiftPhase
  timer: number
  cooldown: number
  emittedDipPuff: boolean
  emittedWinnowPuff: boolean
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

function hashId(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

/**
 * Evaluates the species-authentic posture pitch offset (radians; negative = nose up)
 * for Rio Negro species with characteristic body orientation cues (`AQ-216`).
 */
export function evaluateRioNegroPosturePitchRad(
  speciesId: RioNegroSpeciesId | undefined,
  speed: number,
  renderLength: number,
  elapsedSeconds: number,
  siftPitchRad = 0,
): number {
  if (!speciesId) return 0
  const normSpeed = clamp(speed / Math.max(0.12, renderLength), 0, 1.5)
  if (speciesId === 'hockeystick-pencilfish') {
    const blend = clamp((normSpeed - 0.30) / 0.90, 0, 1)
    const base = HOCKEYSTICK_OBLIQUE_HOVER_PITCH_RAD + (HOCKEYSTICK_FAST_SWIM_PITCH_RAD - HOCKEYSTICK_OBLIQUE_HOVER_PITCH_RAD) * blend
    const hoverBob = Math.sin(elapsedSeconds * 1.85) * 0.032 * (1 - blend * 0.7)
    return base + hoverBob
  }
  if (speciesId === 'flag-cichlid') {
    const poiseFade = 1 - clamp((normSpeed - 0.25) / 0.85, 0, 1)
    return FLAG_CICHLID_CANOPY_POISE_PITCH_RAD * poiseFade
  }
  if (speciesId === 'cupid-eartheater') {
    return siftPitchRad
  }
  if (speciesId === 'natterers-twig-catfish') {
    const blend = clamp((normSpeed - 0.14) / 0.55, 0, 1)
    return TWIG_CATFISH_BRANCH_CLING_PITCH_RAD + (TWIG_CATFISH_GLIDE_PITCH_RAD - TWIG_CATFISH_BRANCH_CLING_PITCH_RAD) * blend
  }
  if (speciesId === 'checkerboard-cichlid' || speciesId === 'rio-negro-dwarf-cichlid') {
    const hoverWeight = 1 - clamp((normSpeed - 0.18) / 0.65, 0, 1)
    const scanWave = 0.65 + 0.35 * Math.sin(elapsedSeconds * 1.15)
    return DWARF_CICHLID_LEAF_INSPECT_PITCH_RAD * hoverWeight * scanWave
  }
  return 0
}

export type RioNegroSandSiftController = {
  step(
    dtSeconds: number,
    actors: readonly RioNegroSandSiftActor[],
    options: Readonly<{ paused: boolean; reducedMotion: boolean; elapsedSeconds: number }>,
  ): ReadonlyMap<string, RioNegroSpeciesPostureOverride>
  getSandPuffParticles(): readonly PistolSandPuffParticle[]
  reset(): void
}

/**
 * Simulates periodic quartz sand-sifting dips and pale gill-winnowing micro-puffs
 * for Rio Negro Cupid eartheaters (`Biotodoma wavrini`) along the lower sand apron.
 */
export function createRioNegroSandSiftController(
  maxParticles = RIO_NEGRO_MAX_SAND_SIFT_PARTICLES,
): RioNegroSandSiftController {
  const states = new Map<string, SiftState>()
  const overrides = new Map<string, RioNegroSpeciesPostureOverride>()
  const particles: PistolSandPuffParticle[] = Array.from({ length: maxParticles }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    maxAge: 1,
    radius: 0.005,
    sandY: -2.4,
    active: false,
  }))
  let emissionCounter = 0

  function emitQuartzPuff(originX: number, originY: number, originZ: number, yaw: number, sandY: number, count: number, isWinnow: boolean) {
    const sinY = Math.sin(yaw)
    const cosY = Math.cos(yaw)
    let spawned = 0
    for (let i = 0; i < particles.length && spawned < count; i++) {
      const p = particles[i]!
      if (p.active) continue
      emissionCounter += 1
      const s1 = ((Math.imul(emissionCounter, 1664525) + 1013904223) >>> 0) / 4294967296
      const s2 = ((Math.imul(emissionCounter + 17, 1664525) + 1013904223) >>> 0) / 4294967296
      const s3 = ((Math.imul(emissionCounter + 53, 1664525) + 1013904223) >>> 0) / 4294967296
      const side = (s1 - 0.5) * 2
      const lateralDirX = cosY * side
      const lateralDirZ = -sinY * side
      const jitter = (s2 - 0.5) * 0.05
      p.x = originX + lateralDirX * (isWinnow ? 0.035 : 0.02) + jitter
      p.y = Math.max(sandY + 0.015, originY + (s3 - 0.3) * 0.025)
      p.z = originZ + lateralDirZ * (isWinnow ? 0.035 : 0.02) + (s3 - 0.5) * 0.04
      // Gentle Rio Negro left-to-right laminar stream drift (+X) + gill winnowing scatter
      p.vx = 0.055 + lateralDirX * (isWinnow ? 0.14 : 0.09) + (s2 - 0.5) * 0.05
      p.vy = isWinnow ? 0.03 + s3 * 0.06 : 0.08 + s3 * 0.11
      p.vz = lateralDirZ * (isWinnow ? 0.12 : 0.08) + (s1 - 0.5) * 0.05
      p.age = 0
      p.maxAge = 0.75 + s2 * 0.65
      p.radius = 0.0042 + s3 * 0.0042
      p.sandY = sandY
      p.active = true
      spawned += 1
    }
  }

  return {
    step(dtSeconds, actors, options) {
      overrides.clear()
      const dt = options.paused || options.reducedMotion ? 0 : clamp(dtSeconds, 0, 0.1)

      // Advance active quartz micro-puff particles
      if (dt > 0) {
        for (const p of particles) {
          if (!p.active) continue
          p.age += dt
          if (p.age >= p.maxAge) {
            p.active = false
            continue
          }
          const drag = Math.exp(-dt * 2.6)
          p.vx = 0.045 + (p.vx - 0.045) * drag
          p.vz *= drag
          p.vy = p.vy * Math.exp(-dt * 1.9) - 0.14 * dt
          p.x += p.vx * dt
          p.y = Math.max(p.sandY + 0.008, p.y + p.vy * dt)
          p.z += p.vz * dt
        }
      }

      const seenIds = new Set<string>()
      for (const actor of actors) {
        seenIds.add(actor.id)
        if (actor.speciesId !== 'cupid-eartheater') {
          const pitch = evaluateRioNegroPosturePitchRad(
            actor.speciesId,
            actor.speed,
            actor.renderLength,
            options.elapsedSeconds,
          )
          if (pitch !== 0) {
            overrides.set(actor.id, { pitchOffsetRad: pitch, yOffsetM: 0, phase: 'cruise' })
          }
          continue
        }

        let st = states.get(actor.id)
        if (!st) {
          st = {
            phase: 'cruise',
            timer: 0,
            cooldown: 1.6 + hashId(actor.id) * 3.8,
            emittedDipPuff: false,
            emittedWinnowPuff: false,
          }
          states.set(actor.id, st)
        }

        const heightAboveSand = actor.y - actor.sandY
        const eligibleToSift = !options.reducedMotion && heightAboveSand <= 1.15 && actor.speed <= Math.max(0.28, actor.renderLength * 1.1)

        if (dt > 0) {
          if (st.phase === 'cruise') {
            st.cooldown -= dt
            if (st.cooldown <= 0 && eligibleToSift) {
              st.phase = 'dip'
              st.timer = 0
              st.emittedDipPuff = false
              st.emittedWinnowPuff = false
            }
          } else if (st.phase === 'dip') {
            st.timer += dt
            if (!st.emittedDipPuff && st.timer >= 0.34) {
              st.emittedDipPuff = true
              const snoutDist = actor.renderLength * 0.44
              emitQuartzPuff(
                actor.x + Math.sin(actor.yaw) * snoutDist,
                actor.sandY + 0.03,
                actor.z + Math.cos(actor.yaw) * snoutDist,
                actor.yaw,
                actor.sandY,
                11,
                false,
              )
            }
            if (st.timer >= 0.85) {
              st.phase = 'winnow'
              st.timer = 0
            }
          } else {
            st.timer += dt
            if (!st.emittedWinnowPuff && st.timer >= 0.28) {
              st.emittedWinnowPuff = true
              const gillDist = actor.renderLength * 0.22
              emitQuartzPuff(
                actor.x + Math.sin(actor.yaw) * gillDist,
                Math.max(actor.sandY + 0.06, actor.y - 0.04),
                actor.z + Math.cos(actor.yaw) * gillDist,
                actor.yaw,
                actor.sandY,
                7,
                true,
              )
            }
            if (st.timer >= 1.10) {
              st.phase = 'cruise'
              st.timer = 0
              st.cooldown = 4.5 + hashId(`${actor.id}:${emissionCounter}`) * 4.0
            }
          }
        }

        let siftPitch = 0
        let yOffsetM = 0
        if (st.phase === 'dip') {
          const t = clamp(st.timer / 0.85, 0, 1)
          const envelope = Math.sin(t * Math.PI)
          siftPitch = CUPID_EARTHEATER_SIFT_DIP_PITCH_RAD * envelope
          const maxDrop = clamp(heightAboveSand - 0.14, 0, 0.22)
          yOffsetM = -maxDrop * envelope
        } else if (st.phase === 'winnow') {
          const t = clamp(st.timer / 1.10, 0, 1)
          siftPitch = 0.08 * Math.sin(t * Math.PI * 2) * (1 - t)
        }

        overrides.set(actor.id, {
          pitchOffsetRad: evaluateRioNegroPosturePitchRad('cupid-eartheater', actor.speed, actor.renderLength, options.elapsedSeconds, siftPitch),
          yOffsetM,
          phase: st.phase,
        })
      }

      for (const id of states.keys()) {
        if (!seenIds.has(id)) states.delete(id)
      }
      return overrides
    },
    getSandPuffParticles() {
      return particles
    },
    reset() {
      states.clear()
      overrides.clear()
      for (const p of particles) p.active = false
    },
  }
}
