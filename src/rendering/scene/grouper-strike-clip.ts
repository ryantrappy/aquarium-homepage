import * as THREE from 'three'
import strikeData from '../assets/fish/flagtail-grouper-strike-clip.json'

export const GROUPER_STRIKE_TIMING = Object.freeze({
  durationS: strikeData.duration,
  lungeStartS: strikeData.lungeStartS,
  suctionStartS: strikeData.suctionStartS,
  captureS: strikeData.captureS,
  peakGapeS: strikeData.peakGapeS,
  gulpMomentS: strikeData.gulpMomentS,
  closedS: strikeData.closedS,
})

let cachedStrikeClip: THREE.AnimationClip | undefined

/** Returns a cached Three.js AnimationClip for the premade Flagtail grouper predation strike. */
export function getGrouperStrikeClip(): THREE.AnimationClip {
  if (cachedStrikeClip) return cachedStrikeClip
  const tracks = strikeData.tracks.map(
    track => new THREE.QuaternionKeyframeTrack(`${track.bone}.quaternion`, track.times, track.values),
  )
  cachedStrikeClip = new THREE.AnimationClip(strikeData.clipName, strikeData.duration, tracks)
  return cachedStrikeClip
}
