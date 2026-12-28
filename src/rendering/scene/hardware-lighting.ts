import type { PhotoperiodWeights } from '../../lib/lighting-settings'

export function hardwareLighting({ daylight, sunset, actinic }: PhotoperiodWeights, temperatureC?: number) {
  // Reduce the self-lit output as the surrounding reef dims.
  const oledGain = daylight + 0.82 * sunset + 0.62 * actinic
  const fluidGain = daylight + 0.91 * sunset + 0.74 * actinic
  const heat = temperatureC !== undefined && Number.isFinite(temperatureC)
    ? Math.min(1, Math.max(0, (temperatureC - 52) / 33))
    : 0
  return {
    oledGain,
    fluidGain,
    amberMix: actinic,
    amberIntensity: actinic * heat * 0.44,
  }
}
