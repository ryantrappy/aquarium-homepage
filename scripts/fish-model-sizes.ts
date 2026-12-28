import { statSync } from 'node:fs'
import { fishModelUrl, modelUrls } from '../src/rendering/scene/fish-models.ts'

// Run when Vite reads its config. Only byte counts reach the client, so
// choosing the first models costs no HEAD requests and reads no GLB contents.
function measureModels(webgpu: boolean) {
  return Object.fromEntries(Object.keys(modelUrls).map(id => [
    id, statSync(new URL(fishModelUrl(id, webgpu))).size,
  ]))
}

export const fishModelDefines = {
  __FISH_MODEL_BYTES__: JSON.stringify({ webgpu: measureModels(true), webgl: measureModels(false) }),
}
