import { SPECIES_BEHAVIOR_IDS, type BehaviorState, type SpeciesBehaviorId } from '../../lib/fish-behavior'
import type { FishFlexGaitParams } from './fish-body-flex'
import {
  MAX_EXTENSION_PLAYBACK_RATE,
  type FishAnimationExtension,
  type FishBehaviorExtension,
  type FishBehaviorIntent,
  type FishExtensionConfig,
  type FishExtensionLayer,
  type FishExtensionSnapshot,
} from '../../simulation/fish-extensions'

export type SpeciesLocomotionSignature = Readonly<{
  speciesId: SpeciesBehaviorId
  basePlaybackByState: Readonly<Record<BehaviorState, number>>
  pulseAmplitude: number
  pulseFrequencyHz: number
  speedPlaybackGain: number
  /**
   * Lighthill travelling-wave gait (AQ-12 / AQ-49). Additive only: the
   * existing basePlaybackByState / pulse behaviour above is untouched.
   * Frequencies and amplitudes are visual-tuning starting points seeded
   * from pulseFrequencyHz — not measured kinematics (Root to confirm).
   */
  gait: FishFlexGaitParams
  opportunityTrigger?: 'foraging-opportunity' | 'display-opportunity'
  opportunityIntervalSeconds: number
}>

export const SPECIES_LOCOMOTION_SIGNATURES: Readonly<
  Record<SpeciesBehaviorId, SpeciesLocomotionSignature>
> = Object.freeze({
  'ocellaris-clownfish': {
    speciesId: 'ocellaris-clownfish',
    basePlaybackByState: { idle: 0.88, swim: 1.08, forage: 1.05, display: 1.22, burst: 1.48, retreat: 1.58 },
    pulseAmplitude: 0.07,
    pulseFrequencyHz: 1.25,
    speedPlaybackGain: 0.16,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 1.25,
      fMinHz: 0.4,
      fMaxHz: 3.0,
      fSpeedGainHz: 1.1,
      tailAmplitudeCruiseBL: 0.038,
      tailAmplitudeMaxBL: 0.075,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 7.5,
  },
  'yellow-tang': {
    speciesId: 'yellow-tang',
    basePlaybackByState: { idle: 0.78, swim: 1.12, forage: 1.24, display: 1.28, burst: 1.6, retreat: 1.72 },
    pulseAmplitude: 0.08,
    pulseFrequencyHz: 1.1,
    speedPlaybackGain: 0.22,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.1,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.0,
  },
  // Second Zebrasoma: same labriform grazer gait as the yellow tang, tuned
  // a touch slower for its size (lower cruise tail-beat, longer graze
  // interval). The swim clip in the desjardinii copy is `zebrasoma_labriform_swim`.
  'desjardins-sailfin-tang': {
    speciesId: 'desjardins-sailfin-tang',
    basePlaybackByState: { idle: 0.78, swim: 1.1, forage: 1.22, display: 1.28, burst: 1.58, retreat: 1.7 },
    pulseAmplitude: 0.08,
    pulseFrequencyHz: 1.0,
    speedPlaybackGain: 0.22,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.0,
      fMinHz: 0.4,
      fMaxHz: 2.4,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.5,
  },
  'blue-tang': {
    speciesId: 'blue-tang',
    basePlaybackByState: { idle: 0.82, swim: 1.18, forage: 1.22, display: 1.3, burst: 1.65, retreat: 1.78 },
    pulseAmplitude: 0.09,
    pulseFrequencyHz: 1.25,
    speedPlaybackGain: 0.24,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.25,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.5,
  },
  'royal-gramma': {
    speciesId: 'royal-gramma',
    basePlaybackByState: { idle: 0.68, swim: 1.02, forage: 1.04, display: 1.22, burst: 1.50, retreat: 1.66 },
    pulseAmplitude: 0.05,
    pulseFrequencyHz: 0.90,
    speedPlaybackGain: 0.15,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 0.90,
      fMinHz: 0.4,
      fMaxHz: 3.0,
      fSpeedGainHz: 1.1,
      tailAmplitudeCruiseBL: 0.036,
      tailAmplitudeMaxBL: 0.072,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 8.5,
  },
  'banggai-cardinalfish': {
    speciesId: 'banggai-cardinalfish',
    basePlaybackByState: { idle: 0.52, swim: 0.88, forage: 0.94, display: 0.98, burst: 1.35, retreat: 1.45 },
    pulseAmplitude: 0.04,
    pulseFrequencyHz: 0.65,
    speedPlaybackGain: 0.12,
    gait: {
      gaitMode: 'banner_hoverer',
      fCruiseHz: 0.65,
      fMinHz: 0.3,
      fMaxHz: 1.2,
      fSpeedGainHz: 0.4,
      tailAmplitudeCruiseBL: 0.008,
      tailAmplitudeMaxBL: 0.015,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 10.0,
  },
  'blue-green-chromis': {
    speciesId: 'blue-green-chromis',
    basePlaybackByState: { idle: 0.92, swim: 1.20, forage: 1.22, display: 1.28, burst: 1.56, retreat: 1.70 },
    pulseAmplitude: 0.07,
    pulseFrequencyHz: 1.55,
    speedPlaybackGain: 0.20,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 1.55,
      fMinHz: 0.4,
      fMaxHz: 3.0,
      fSpeedGainHz: 1.1,
      tailAmplitudeCruiseBL: 0.038,
      tailAmplitudeMaxBL: 0.078,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.5,
  },
  firefish: {
    speciesId: 'firefish',
    basePlaybackByState: { idle: 0.68, swim: 1.02, forage: 1.04, display: 1.20, burst: 1.60, retreat: 1.75 },
    pulseAmplitude: 0.06,
    pulseFrequencyHz: 1.15,
    speedPlaybackGain: 0.14,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 1.15,
      fMinHz: 0.4,
      fMaxHz: 2.8,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.032,
      tailAmplitudeMaxBL: 0.065,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 7.0,
  },
  'yellow-watchman-goby': {
    speciesId: 'yellow-watchman-goby',
    basePlaybackByState: { idle: 0.45, swim: 1.22, forage: 1.05, display: 1.18, burst: 1.5, retreat: 1.65 },
    pulseAmplitude: 0.05,
    pulseFrequencyHz: 0.8,
    speedPlaybackGain: 0.2,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 0.8,
      fMinHz: 0.3,
      fMaxHz: 2.4,
      fSpeedGainHz: 0.8,
      tailAmplitudeCruiseBL: 0.03,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 9.0,
  },
  'mandarin-dragonet': {
    speciesId: 'mandarin-dragonet',
    basePlaybackByState: { idle: 1.05, swim: 1.22, forage: 1.34, display: 1.42, burst: 1.54, retreat: 1.62 },
    pulseAmplitude: 0.06,
    pulseFrequencyHz: 1.75,
    speedPlaybackGain: 0.1,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.75,
      fMinHz: 0.3,
      fMaxHz: 2.4,
      fSpeedGainHz: 0.8,
      tailAmplitudeCruiseBL: 0.024,
      tailAmplitudeMaxBL: 0.052,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 5.5,
  },
  'tailspot-blenny': {
    speciesId: 'tailspot-blenny',
    basePlaybackByState: { idle: 0.52, swim: 1.12, forage: 1.18, display: 1.14, burst: 1.48, retreat: 1.62 },
    pulseAmplitude: 0.05,
    pulseFrequencyHz: 1.25,
    speedPlaybackGain: 0.16,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 1.25,
      fMinHz: 0.4,
      fMaxHz: 3.0,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.030,
      tailAmplitudeMaxBL: 0.068,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.5,
  },
  'six-line-wrasse': {
    speciesId: 'six-line-wrasse',
    basePlaybackByState: { idle: 0.92, swim: 1.24, forage: 1.32, display: 1.35, burst: 1.6, retreat: 1.74 },
    pulseAmplitude: 0.1,
    pulseFrequencyHz: 1.7,
    speedPlaybackGain: 0.2,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.7,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 5.8,
  },
  'mccoskers-flasher-wrasse': {
    speciesId: 'mccoskers-flasher-wrasse',
    basePlaybackByState: { idle: 0.94, swim: 1.22, forage: 1.25, display: 1.55, burst: 1.66, retreat: 1.78 },
    pulseAmplitude: 0.14,
    pulseFrequencyHz: 1.9,
    speedPlaybackGain: 0.22,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.9,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 6.2,
  },
  'lyretail-anthias': {
    speciesId: 'lyretail-anthias',
    basePlaybackByState: { idle: 0.96, swim: 1.28, forage: 1.3, display: 1.42, burst: 1.62, retreat: 1.76 },
    pulseAmplitude: 0.12,
    pulseFrequencyHz: 1.8,
    speedPlaybackGain: 0.22,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 1.8,
      fMinHz: 0.4,
      fMaxHz: 3.2,
      fSpeedGainHz: 1.2,
      tailAmplitudeCruiseBL: 0.05,
      tailAmplitudeMaxBL: 0.09,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 6.8,
  },
  'flame-angelfish': {
    speciesId: 'flame-angelfish',
    basePlaybackByState: { idle: 0.84, swim: 1.14, forage: 1.22, display: 1.26, burst: 1.54, retreat: 1.7 },
    pulseAmplitude: 0.08,
    pulseFrequencyHz: 1.2,
    speedPlaybackGain: 0.18,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 1.2,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0.008,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.4,
  },
  'copperband-butterflyfish': {
    speciesId: 'copperband-butterflyfish',
    basePlaybackByState: { idle: 0.66, swim: 0.94, forage: 1.06, display: 1.08, burst: 1.38, retreat: 1.52 },
    pulseAmplitude: 0.06,
    pulseFrequencyHz: 0.85,
    speedPlaybackGain: 0.14,
    gait: {
      gaitMode: 'labriform',
      fCruiseHz: 0.85,
      fMinHz: 0.4,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.02,
      tailAmplitudeMaxBL: 0.06,
      envelopeA: 0.1,
      envelopeP: 2.0,
      wavelengthBL: 0.9,
      gaitTransitionSpeedNorm: 1.15,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0.008,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 7.2,
  },
  // Total-map placeholder only: the AQ-106 scene path bypasses this gait,
  // body-flex binding, playback cadence, and behavior-opportunity trigger.
  'snowflake-moray-eel': {
    speciesId: 'snowflake-moray-eel',
    basePlaybackByState: { idle: 1, swim: 1, forage: 1, display: 1, burst: 1, retreat: 1 },
    pulseAmplitude: 0,
    pulseFrequencyHz: 1,
    speedPlaybackGain: 0,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 0.1,
      fMinHz: 0.1,
      fMaxHz: 0.1,
      fSpeedGainHz: 0,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityIntervalSeconds: 8,
  },
  'flagtail-grouper': {
    speciesId: 'flagtail-grouper',
    basePlaybackByState: { idle: 0.72, swim: 0.96, forage: 1.02, display: 1.18, burst: 1.68, retreat: 1.62 },
    pulseAmplitude: 0.06,
    pulseFrequencyHz: 0.92,
    speedPlaybackGain: 0.18,
    gait: {
      gaitMode: 'subcarangiform',
      fCruiseHz: 0.92,
      fMinHz: 0.35,
      fMaxHz: 2.6,
      fSpeedGainHz: 1.0,
      tailAmplitudeCruiseBL: 0.034,
      tailAmplitudeMaxBL: 0.082,
      envelopeA: 0.12,
      envelopeP: 2.0,
      wavelengthBL: 0.92,
      gaitTransitionSpeedNorm: 1.0,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0.006,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 7.4,
  },
  'banded-trochus-snail': {
    speciesId: 'banded-trochus-snail',
    basePlaybackByState: { idle: 0.72, swim: 1.0, forage: 0.88, display: 0.9, burst: 1.15, retreat: 1.15 },
    pulseAmplitude: 0.05,
    pulseFrequencyHz: 0.55,
    speedPlaybackGain: 0.18,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 0.55,
      fMinHz: 0.3,
      fMaxHz: 1.1,
      fSpeedGainHz: 0.25,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 9.0,
  },
  'scarlet-reef-hermit-crab': {
    speciesId: 'scarlet-reef-hermit-crab',
    basePlaybackByState: { idle: 0.78, swim: 1.16, forage: 1.05, display: 1.1, burst: 1.35, retreat: 1.35 },
    pulseAmplitude: 0.09,
    pulseFrequencyHz: 1.15,
    speedPlaybackGain: 0.24,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.15,
      fMinHz: 0.5,
      fMaxHz: 1.8,
      fSpeedGainHz: 0.45,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 7.0,
  },
  'emerald-mithrax-crab': {
    speciesId: 'emerald-mithrax-crab',
    basePlaybackByState: { idle: 0.76, swim: 1.08, forage: 1.12, display: 1.05, burst: 1.28, retreat: 1.28 },
    pulseAmplitude: 0.08,
    pulseFrequencyHz: 0.95,
    speedPlaybackGain: 0.20,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 0.95,
      fMinHz: 0.45,
      fMaxHz: 1.6,
      fSpeedGainHz: 0.4,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.5,
  },
  'scarlet-skunk-cleaner-shrimp': {
    speciesId: 'scarlet-skunk-cleaner-shrimp',
    basePlaybackByState: { idle: 0.96, swim: 1.18, forage: 1.14, display: 1.28, burst: 1.42, retreat: 1.42 },
    pulseAmplitude: 0.11,
    pulseFrequencyHz: 1.4,
    speedPlaybackGain: 0.22,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.4,
      fMinHz: 0.7,
      fMaxHz: 2.2,
      fSpeedGainHz: 0.55,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 6.0,
  },
  'candy-stripe-pistol-shrimp': {
    speciesId: 'candy-stripe-pistol-shrimp',
    basePlaybackByState: { idle: 0.88, swim: 1.12, forage: 1.38, display: 1.18, burst: 1.32, retreat: 1.32 },
    pulseAmplitude: 0.10,
    pulseFrequencyHz: 1.15,
    speedPlaybackGain: 0.18,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.15,
      fMinHz: 0.6,
      fMaxHz: 1.9,
      fSpeedGainHz: 0.45,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 5.5,
  },
  'blood-red-fire-shrimp': {
    speciesId: 'blood-red-fire-shrimp',
    basePlaybackByState: { idle: 0.90, swim: 1.12, forage: 1.08, display: 1.24, burst: 1.38, retreat: 1.38 },
    pulseAmplitude: 0.10,
    pulseFrequencyHz: 1.25,
    speedPlaybackGain: 0.20,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.25,
      fMinHz: 0.65,
      fMaxHz: 2.0,
      fSpeedGainHz: 0.5,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'display-opportunity',
    opportunityIntervalSeconds: 6.4,
  },
  'blue-tuxedo-urchin': {
    speciesId: 'blue-tuxedo-urchin',
    basePlaybackByState: { idle: 0.58, swim: 0.82, forage: 0.88, display: 0.78, burst: 0.95, retreat: 0.72 },
    pulseAmplitude: 0.05,
    pulseFrequencyHz: 0.45,
    speedPlaybackGain: 0.10,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 0.45,
      fMinHz: 0.25,
      fMaxHz: 0.95,
      fSpeedGainHz: 0.18,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 8.0,
  },
  'spotted-garden-eel': {
    speciesId: 'spotted-garden-eel',
    basePlaybackByState: { idle: 0.72, swim: 0.84, forage: 1.15, display: 0.9, burst: 1.1, retreat: 0.55 },
    pulseAmplitude: 0.06,
    pulseFrequencyHz: 0.45,
    speedPlaybackGain: 0.05,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 0.45,
      fMinHz: 0.25,
      fMaxHz: 0.95,
      fSpeedGainHz: 0.15,
      tailAmplitudeCruiseBL: 0,
      tailAmplitudeMaxBL: 0,
      envelopeA: 0,
      envelopeP: 2,
      wavelengthBL: 1,
      gaitTransitionSpeedNorm: 1,
      gaitTransitionWidthNorm: 0.3,
      finRippleAmpBL: 0,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 5.5,
  },
  'longnose-hawkfish': {
    speciesId: 'longnose-hawkfish',
    basePlaybackByState: { idle: 0.56, swim: 1.24, forage: 1.32, display: 1.15, burst: 1.56, retreat: 1.48 },
    pulseAmplitude: 0.14,
    pulseFrequencyHz: 1.35,
    speedPlaybackGain: 0.36,
    gait: {
      gaitMode: 'benthic_percher',
      fCruiseHz: 1.65,
      fMinHz: 0.55,
      fMaxHz: 3.1,
      fSpeedGainHz: 1.4,
      tailAmplitudeCruiseBL: 0.052,
      tailAmplitudeMaxBL: 0.092,
      envelopeA: 0.16,
      envelopeP: 1.85,
      wavelengthBL: 0.92,
      gaitTransitionSpeedNorm: 0.52,
      gaitTransitionWidthNorm: 0.24,
      finRippleAmpBL: 0.016,
    },
    opportunityTrigger: 'foraging-opportunity',
    opportunityIntervalSeconds: 6.2,
  },
})

function clampPlaybackRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1
  return Math.min(MAX_EXTENSION_PLAYBACK_RATE, Math.max(0.25, rate))
}

function createSpeciesAnimationExtension(signature: SpeciesLocomotionSignature): FishAnimationExtension {
  const id = `locomotion-cadence-${signature.speciesId}`
  return {
    kind: 'animation',
    id,
    create(initialSnapshot: FishExtensionSnapshot) {
      let elapsedTotal = (initialSnapshot.instanceId.length * 0.37) % 10
      let smoothedRate = signature.basePlaybackByState[initialSnapshot.state] ?? 1
      return {
        step(snapshot: FishExtensionSnapshot, elapsedSeconds: number) {
          elapsedTotal = (elapsedTotal + elapsedSeconds) % 3600
          const base = signature.basePlaybackByState[snapshot.state] ?? 1
          const pulse =
            signature.pulseAmplitude *
            Math.sin(elapsedTotal * Math.PI * 2 * signature.pulseFrequencyHz)
          const speedBoost = Math.min(0.35, snapshot.speed * signature.speedPlaybackGain)
          const targetRate = clampPlaybackRate(base + pulse + speedBoost)
          const blend = Math.min(1, Math.max(0, elapsedSeconds) * 4.5)
          smoothedRate += (targetRate - smoothedRate) * blend
          return {
            playbackRate: clampPlaybackRate(smoothedRate),
          }
        },
      }
    },
  }
}

function createSpeciesBehaviorExtension(signature: SpeciesLocomotionSignature): FishBehaviorExtension {
  const id = `reef-opportunity-${signature.speciesId}`
  return {
    kind: 'behavior',
    id,
    create() {
      let timer = 0
      return {
        step(snapshot: FishExtensionSnapshot, elapsedSeconds: number): readonly FishBehaviorIntent[] {
          if (!signature.opportunityTrigger) return []
          if (snapshot.state !== 'swim' && snapshot.state !== 'idle') {
            timer = 0
            return []
          }
          timer += elapsedSeconds
          if (timer >= signature.opportunityIntervalSeconds) {
            timer = 0
            return [
              {
                type: 'behavior-opportunity',
                trigger: signature.opportunityTrigger,
              },
            ]
          }
          return []
        },
      }
    },
  }
}

function buildSpeciesLayer(signature: SpeciesLocomotionSignature): FishExtensionLayer {
  const animExt = createSpeciesAnimationExtension(signature)
  const behExt = createSpeciesBehaviorExtension(signature)
  return Object.freeze({
    [animExt.id]: { operation: 'add' as const, extension: animExt },
    [behExt.id]: { operation: 'add' as const, extension: behExt },
  })
}

/**
 * Complete opt-in `FishExtensionConfig` providing species-specific locomotion cadence
 * modulation and reef opportunity triggers across the standard reef species;
 * the AQ-106 resident has only a zero-amplitude map entry for total coverage.
 */
export const SPECIES_LOCOMOTION_EXTENSIONS: FishExtensionConfig = Object.freeze({
  species: Object.freeze(
    Object.fromEntries(
      SPECIES_BEHAVIOR_IDS.map(speciesId => [
        speciesId,
        buildSpeciesLayer(SPECIES_LOCOMOTION_SIGNATURES[speciesId]),
      ]),
    ) as Record<SpeciesBehaviorId, FishExtensionLayer>,
  ),
})
