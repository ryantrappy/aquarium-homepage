import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../../..')

describe('standalone Blender starter & license-clean fish overrides (AQ-91 / AQ-168)', () => {
  it('preserves existing WebGL fallback proof and download testing files alongside upgraded AQ-168 WebGPU models', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, 'src/rendering/proof/candidate-real-tang.glb'))).toBe(true)
    expect(
      fs.existsSync(path.join(REPO_ROOT, 'src/rendering/assets/fish/download_testing_copies/clownfish-copy.glb')),
    ).toBe(true)
    expect(
      fs.existsSync(
        path.join(REPO_ROOT, 'src/rendering/assets/fish/download_testing_copies/zebrasoma_desjardinii-copy.glb'),
      ),
    ).toBe(true)
  })
})
