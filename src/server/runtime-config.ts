import {
  DEFAULT_REEF_QUALITY,
  parseReefQuality,
  resolveBuildDefaultReefQuality,
  type ReefQuality,
} from '../lib/quality-settings'

export type ServerDefaultQualitySource = 'env' | 'build' | 'fallback'

export type ServerRuntimeConfig = Readonly<{
  defaultReefQuality: ReefQuality
  defaultReefQualitySource: ServerDefaultQualitySource
}>

/**
 * Resolves the server-configured default reef graphics quality tier:
 * 1. Runtime `REEF_DEFAULT_QUALITY` env var (allows Docker/homelab operators to
 *    switch tiers without rebuilding the container image)
 * 2. Build-time `VITE_REEF_DEFAULT_QUALITY` env var (for static/build-time defaults)
 * 3. Built-in `'standard'` fallback
 */
export function readServerRuntimeConfig(
  env: Readonly<Record<string, string | undefined>> | undefined = typeof process !== 'undefined' ? process.env : undefined,
  buildEnvValue?: string,
): ServerRuntimeConfig {
  const fromRuntimeEnv = parseReefQuality(env?.REEF_DEFAULT_QUALITY)
  if (fromRuntimeEnv) {
    return Object.freeze({
      defaultReefQuality: fromRuntimeEnv,
      defaultReefQualitySource: 'env',
    })
  }

  const fromBuildEnv = buildEnvValue !== undefined
    ? parseReefQuality(buildEnvValue)
    : (parseReefQuality(env?.VITE_REEF_DEFAULT_QUALITY) ?? resolveBuildDefaultReefQuality())
  if (fromBuildEnv) {
    return Object.freeze({
      defaultReefQuality: fromBuildEnv,
      defaultReefQualitySource: 'build',
    })
  }

  return Object.freeze({
    defaultReefQuality: DEFAULT_REEF_QUALITY,
    defaultReefQualitySource: 'fallback',
  })
}

export function resolveServerDefaultReefQuality(
  env?: Readonly<Record<string, string | undefined>>,
  buildEnvValue?: string,
): ReefQuality {
  return readServerRuntimeConfig(env, buildEnvValue).defaultReefQuality
}
