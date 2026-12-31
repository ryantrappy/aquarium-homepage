import {
  DEFAULT_HABITAT_PRESET,
  parseHabitatPreset,
  resolveBuildDefaultHabitatPreset,
  type HabitatPreset,
} from '../lib/habitat-preset'
import {
  DEFAULT_REEF_QUALITY,
  parseReefQuality,
  resolveBuildDefaultReefQuality,
  type ReefQuality,
} from '../lib/quality-settings'

export type ServerDefaultSource = 'env' | 'build' | 'fallback'
export type ServerDefaultQualitySource = ServerDefaultSource
export type ServerDefaultHabitatSource = ServerDefaultSource

export type ServerRuntimeConfig = Readonly<{
  defaultReefQuality: ReefQuality
  defaultReefQualitySource: ServerDefaultQualitySource
  defaultHabitat: HabitatPreset
  defaultHabitatSource: ServerDefaultHabitatSource
}>

function resolveQualityFromEnv(
  env: Readonly<Record<string, string | undefined>> | undefined,
  buildEnvValue?: string,
): { defaultReefQuality: ReefQuality; defaultReefQualitySource: ServerDefaultQualitySource } {
  const fromRuntimeEnv = parseReefQuality(env?.REEF_DEFAULT_QUALITY)
  if (fromRuntimeEnv) {
    return {
      defaultReefQuality: fromRuntimeEnv,
      defaultReefQualitySource: 'env',
    }
  }

  const fromBuildEnv = buildEnvValue !== undefined
    ? parseReefQuality(buildEnvValue)
    : (parseReefQuality(env?.VITE_REEF_DEFAULT_QUALITY) ?? resolveBuildDefaultReefQuality())
  if (fromBuildEnv) {
    return {
      defaultReefQuality: fromBuildEnv,
      defaultReefQualitySource: 'build',
    }
  }

  return {
    defaultReefQuality: DEFAULT_REEF_QUALITY,
    defaultReefQualitySource: 'fallback',
  }
}

function resolveHabitatFromEnv(
  env: Readonly<Record<string, string | undefined>> | undefined,
  buildHabitatEnvValue?: string,
): { defaultHabitat: HabitatPreset; defaultHabitatSource: ServerDefaultHabitatSource } {
  const fromRuntimeEnv = parseHabitatPreset(env?.REEF_DEFAULT_HABITAT)
  if (fromRuntimeEnv) {
    return {
      defaultHabitat: fromRuntimeEnv,
      defaultHabitatSource: 'env',
    }
  }

  const fromBuildEnv = buildHabitatEnvValue !== undefined
    ? parseHabitatPreset(buildHabitatEnvValue)
    : (parseHabitatPreset(env?.VITE_REEF_DEFAULT_HABITAT) ?? resolveBuildDefaultHabitatPreset())
  if (fromBuildEnv) {
    return {
      defaultHabitat: fromBuildEnv,
      defaultHabitatSource: 'build',
    }
  }

  return {
    defaultHabitat: DEFAULT_HABITAT_PRESET,
    defaultHabitatSource: 'fallback',
  }
}

/**
 * Resolves server-configured aquarium defaults:
 * - Quality: `REEF_DEFAULT_QUALITY` -> `VITE_REEF_DEFAULT_QUALITY` -> `'standard'`
 * - Habitat: `REEF_DEFAULT_HABITAT` -> `VITE_REEF_DEFAULT_HABITAT` -> `'reef'`
 */
export function readServerRuntimeConfig(
  env: Readonly<Record<string, string | undefined>> | undefined = typeof process !== 'undefined' ? process.env : undefined,
  buildEnvValue?: string,
  buildHabitatEnvValue?: string,
): ServerRuntimeConfig {
  const quality = resolveQualityFromEnv(env, buildEnvValue)
  const habitat = resolveHabitatFromEnv(env, buildHabitatEnvValue)

  return Object.freeze({
    ...quality,
    ...habitat,
  })
}

export function resolveServerDefaultReefQuality(
  env?: Readonly<Record<string, string | undefined>>,
  buildEnvValue?: string,
): ReefQuality {
  return readServerRuntimeConfig(env, buildEnvValue).defaultReefQuality
}

export function resolveServerDefaultHabitat(
  env?: Readonly<Record<string, string | undefined>>,
  buildHabitatEnvValue?: string,
): HabitatPreset {
  return readServerRuntimeConfig(env, undefined, buildHabitatEnvValue).defaultHabitat
}
