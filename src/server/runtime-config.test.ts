import { describe, expect, it } from 'vitest'
import {
  readServerRuntimeConfig,
  resolveServerDefaultHabitat,
  resolveServerDefaultReefQuality,
} from './runtime-config'

describe('server runtime-config (AQ-215 / AQ-234)', () => {
  it('prefers runtime REEF_DEFAULT_QUALITY over VITE_REEF_DEFAULT_QUALITY and standard fallback', () => {
    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: 'max',
      VITE_REEF_DEFAULT_QUALITY: 'medium',
    }, undefined, '')).toEqual({
      defaultReefQuality: 'max',
      defaultReefQualitySource: 'env',
      defaultHabitat: 'reef',
      defaultHabitatSource: 'fallback',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: ' HIGH ',
      VITE_REEF_DEFAULT_QUALITY: 'max',
    }, undefined, '')).toEqual({
      defaultReefQuality: 'medium',
      defaultReefQualitySource: 'env',
      defaultHabitat: 'reef',
      defaultHabitatSource: 'fallback',
    })
  })

  it('falls back to VITE_REEF_DEFAULT_QUALITY when REEF_DEFAULT_QUALITY is unset, blank, or invalid', () => {
    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: '',
      VITE_REEF_DEFAULT_QUALITY: 'medium',
    }, undefined, '')).toEqual({
      defaultReefQuality: 'medium',
      defaultReefQualitySource: 'build',
      defaultHabitat: 'reef',
      defaultHabitatSource: 'fallback',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_QUALITY: 'not-a-tier',
    }, 'max', '')).toEqual({
      defaultReefQuality: 'max',
      defaultReefQualitySource: 'build',
      defaultHabitat: 'reef',
      defaultHabitatSource: 'fallback',
    })
  })

  it('prefers runtime REEF_DEFAULT_HABITAT over VITE_REEF_DEFAULT_HABITAT and reef fallback', () => {
    expect(readServerRuntimeConfig({
      REEF_DEFAULT_HABITAT: 'rio-negro',
      VITE_REEF_DEFAULT_HABITAT: 'reef',
    }, '')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
      defaultHabitat: 'rio-negro',
      defaultHabitatSource: 'env',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_HABITAT: ' BLACKWATER ',
    }, '')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
      defaultHabitat: 'rio-negro',
      defaultHabitatSource: 'env',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_HABITAT: '',
      VITE_REEF_DEFAULT_HABITAT: 'freshwater',
    }, '')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
      defaultHabitat: 'rio-negro',
      defaultHabitatSource: 'build',
    })

    expect(readServerRuntimeConfig({
      REEF_DEFAULT_HABITAT: 'not-a-habitat',
    }, '', 'rio-negro')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
      defaultHabitat: 'rio-negro',
      defaultHabitatSource: 'build',
    })
  })

  it('falls back cleanly to standard and reef when neither env var is set', () => {
    expect(readServerRuntimeConfig({}, '', '')).toEqual({
      defaultReefQuality: 'standard',
      defaultReefQualitySource: 'fallback',
      defaultHabitat: 'reef',
      defaultHabitatSource: 'fallback',
    })
    expect(resolveServerDefaultReefQuality({}, '')).toBe('standard')
    expect(resolveServerDefaultHabitat({}, '')).toBe('reef')
  })
})
