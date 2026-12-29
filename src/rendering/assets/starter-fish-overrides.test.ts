import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../../..')

describe('standalone Blender starter & license-clean fish overrides (AQ-91 / AQ-168 / AQ-204)', () => {
  it('keeps the yellow tang WebGL fallback intact while removing superseded download_testing copies', () => {
    expect(fs.existsSync(path.join(REPO_ROOT, 'src/rendering/proof/candidate-real-tang.glb'))).toBe(true)
    expect(fs.existsSync(path.join(REPO_ROOT, 'src/rendering/assets/fish/ocellaris-clownfish.glb'))).toBe(true)
    expect(fs.existsSync(path.join(REPO_ROOT, 'src/rendering/assets/fish/desjardins-sailfin-tang.glb'))).toBe(true)
    expect(
      fs.existsSync(path.join(REPO_ROOT, 'src/rendering/assets/fish/download_testing_copies')),
    ).toBe(false)
    expect(
      fs.existsSync(path.join(REPO_ROOT, 'src/rendering/assets/fish/download_testing')),
    ).toBe(false)
  })
})
