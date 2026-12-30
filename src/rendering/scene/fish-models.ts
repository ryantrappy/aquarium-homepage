import { FLAGTAIL_GROUPER_ID, SNOWFLAKE_MORAY_EEL_ID } from '../../lib/fish.ts'

// Vite resolves these literal URLs for the browser. The asset budget and
// clip verifier import the same registry in Node, where the URLs point to disk.
export const modelUrls: Readonly<Record<string, string>> = {
  'ocellaris-clownfish': new URL('../assets/fish/ocellaris-clownfish.glb', import.meta.url).href,
  'yellow-tang': new URL('../assets/fish/yellow-tang.glb', import.meta.url).href,
  'desjardins-sailfin-tang': new URL('../assets/fish/desjardins-sailfin-tang.glb', import.meta.url).href,
  'blue-tang': new URL('../assets/fish/blue-tang.glb', import.meta.url).href,
  'royal-gramma': new URL('../assets/fish/royal-gramma.glb', import.meta.url).href,
  'banggai-cardinalfish': new URL('../assets/fish/banggai-cardinalfish.glb', import.meta.url).href,
  'mandarin-dragonet': new URL('../assets/fish/mandarin-dragonet.glb', import.meta.url).href,
  'blue-green-chromis': new URL('../assets/fish/blue-green-chromis.glb', import.meta.url).href,
  firefish: new URL('../assets/fish/firefish.glb', import.meta.url).href,
  'yellow-watchman-goby': new URL('../assets/fish/yellow-watchman-goby.glb', import.meta.url).href,
  'tailspot-blenny': new URL('../assets/fish/tailspot-blenny.glb', import.meta.url).href,
  'six-line-wrasse': new URL('../assets/fish/six-line-wrasse.glb', import.meta.url).href,
  'mccoskers-flasher-wrasse': new URL('../assets/fish/mccoskers-flasher-wrasse.glb', import.meta.url).href,
  'lyretail-anthias': new URL('../assets/fish/lyretail-anthias.glb', import.meta.url).href,
  'flame-angelfish': new URL('../assets/fish/flame-angelfish.glb', import.meta.url).href,
  'copperband-butterflyfish': new URL('../assets/fish/copperband-butterflyfish.glb', import.meta.url).href,
  'flagtail-grouper': new URL('../assets/fish/flagtail-grouper.glb', import.meta.url).href,
  'spotted-garden-eel': new URL('../assets/fish/spotted-garden-eel.glb', import.meta.url).href,
  'longnose-hawkfish': new URL('../assets/fish/longnose-hawkfish.glb', import.meta.url).href,
  [SNOWFLAKE_MORAY_EEL_ID]: new URL('../assets/fish/snowflake-moray-eel.glb', import.meta.url).href,
  'banded-trochus-snail': new URL('../assets/invertebrates/invertebrate-banded-trochus-snail.glb', import.meta.url).href,
  'scarlet-reef-hermit-crab': new URL('../assets/invertebrates/invertebrate-scarlet-reef-hermit-crab.glb', import.meta.url).href,
  'emerald-mithrax-crab': new URL('../assets/invertebrates/invertebrate-emerald-mithrax-crab.glb', import.meta.url).href,
  'scarlet-skunk-cleaner-shrimp': new URL('../assets/invertebrates/invertebrate-scarlet-skunk-cleaner-shrimp.glb', import.meta.url).href,
  'candy-stripe-pistol-shrimp': new URL('../assets/invertebrates/invertebrate-candy-stripe-pistol-shrimp.glb', import.meta.url).href,
  'blood-red-fire-shrimp': new URL('../assets/invertebrates/invertebrate-blood-red-fire-shrimp.glb', import.meta.url).href,
  'blue-tuxedo-urchin': new URL('../assets/invertebrates/invertebrate-blue-tuxedo-urchin.glb', import.meta.url).href,
}

// Preserve legacy WebGL fallback meshes and measured swim axes unchanged when WebGPU is unavailable.
export const webglFallbackModels: Readonly<Record<string, { url: string; swimAxisLength: number }>> = {
  [FLAGTAIL_GROUPER_ID]: {
    url: new URL('../assets/fish/flagtail-grouper-webgl.glb', import.meta.url).href,
    swimAxisLength: 1.991844,
  },
  'yellow-tang': {
    url: new URL('../proof/candidate-real-tang.glb', import.meta.url).href,
    swimAxisLength: 1.985423,
  },
  'blue-tang': {
    url: new URL('../assets/splat-fish/blue-tang.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'royal-gramma': {
    url: new URL('../assets/splat-fish/royal-gramma.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'banggai-cardinalfish': {
    url: new URL('../assets/splat-fish/banggai-cardinalfish.glb', import.meta.url).href,
    swimAxisLength: 1.999464,
  },
  'flame-angelfish': {
    url: new URL('../assets/splat-fish/flame-angelfish.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'copperband-butterflyfish': {
    url: new URL('../assets/splat-fish/copperband-butterflyfish.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'mandarin-dragonet': {
    url: new URL('../assets/splat-fish/mandarin-dragonet.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'lyretail-anthias': {
    url: new URL('../assets/splat-fish/lyretail-anthias.glb', import.meta.url).href,
    swimAxisLength: 1.99474,
  },
  'blue-green-chromis': {
    url: new URL('../assets/splat-fish/blue-green-chromis.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  firefish: {
    url: new URL('../assets/splat-fish/firefish.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'mccoskers-flasher-wrasse': {
    url: new URL('../assets/splat-fish/mccoskers-flasher-wrasse.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'yellow-watchman-goby': {
    url: new URL('../assets/splat-fish/yellow-watchman-goby.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'tailspot-blenny': {
    url: new URL('../assets/splat-fish/tailspot-blenny.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
  'six-line-wrasse': {
    url: new URL('../assets/splat-fish/six-line-wrasse.glb', import.meta.url).href,
    swimAxisLength: 2,
  },
}

export function fishModelUrl(id: string, webgpu: boolean): string {
  return webgpu ? modelUrls[id] : (webglFallbackModels[id]?.url ?? modelUrls[id])
}
