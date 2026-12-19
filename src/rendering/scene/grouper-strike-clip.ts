import * as THREE from 'three'
import strikeData from '../assets/fish/flagtail-grouper-strike-clip.json'

type StrikeClipJson = {
  schema: string
  speciesId: string
  clipName: string
  fps: number
  duration: number
  lungeStartS: number
  suctionStartS: number
  gulpMomentS: number
  tracks: Array<{ bone: string; times: number[]; values: number[] }>
}

const data = strikeData as StrikeClipJson

export const GROUPER_STRIKE_TIMING = Object.freeze({
  durationS: data.duration,
  lungeStartS: data.lungeStartS,
  suctionStartS: data.suctionStartS,
  gulpMomentS: data.gulpMomentS,
})

let cachedStrikeClip: THREE.AnimationClip | undefined

/** Returns a cached Three.js AnimationClip for the premade Flagtail grouper predation strike. */
export function getGrouperStrikeClip(): THREE.AnimationClip {
  if (cachedStrikeClip) return cachedStrikeClip
  const tracks = data.tracks.map(
    track => new THREE.QuaternionKeyframeTrack(`${track.bone}.quaternion`, track.times, track.values),
  )
  cachedStrikeClip = new THREE.AnimationClip(data.clipName, data.duration, tracks)
  return cachedStrikeClip
}
