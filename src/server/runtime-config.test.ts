import { describe, expect, it } from 'vitest'
import { readServerRuntimeConfig, resolveServerDefaultReefQuality } from './runtime-config'

describe('server runtime-config (AQ-215)', () => {
  it('prefers runtime REEF_DEFAULT_QUALITY over VITE_REEF_DEFAULT_QUALITY and standard fallback', () => {
    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: 'max',
      VITE_REEF_DEFAULT_QUALITY: 'medium',
    })).toEqual({
      defaultReefQuality: 'max',
      defaultReefQualitySource: 'env',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: ' HIGH ',
      VITE_REEF_DEFAULT_QUALITY: 'max',
    })).toEqual({
      defaultReefQuality: 'medium',
      defaultReefQualitySource: 'env',
    })
  })

  it('falls back to VITE_REEF_DEFAULT_QUALITY when REEF_DEFAULT_QUALITY is unset, blank, or invalid', () => {
    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: '',
      VITE_REEF_DEFAULT_QUALITY: 'medium',
    })).toEqual({
      defaultReefQuality: 'medium',
      defaultReefQualitySource: 'build',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: 'not-a-tier',
    }, 'max')).toEqual({
      defaultReefQuality: 'max',
      defaultReefQualitySource: 'build',
    })
  })

  it('falls back cleanly to standard when neither env var is set', () => {
    expect(readServerRuntimeConfig({}, '')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
    })
    expect(resolveServerDefaultReefQuality({}, '')).toBe('standard')
  })
})
