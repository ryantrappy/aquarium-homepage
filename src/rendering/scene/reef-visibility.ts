import { setSurfaceInputs } from './surface-inputs'
import * as THREE from 'three'
import type { ReefFreshLayoutTransform } from './reef-fresh'

// Regenerate with node scripts/bake-reef-light.mjs (add --webgpu for the native colonies).
// The grid uses reef coordinates, so reduced meshes and narrow layouts can share it.
export async function loadReefVisibility(webgpu = false): Promise<THREE.Data3DTexture | undefined> {
  if (typeof DecompressionStream === 'undefined') return
  try {
    const response = await fetch(webgpu
      ? new URL('../assets/reef-fresh/visibility-webgpu.bin', import.meta.url)
      : new URL('../assets/reef-fresh/visibility.bin', import.meta.url))
    if (!response.ok || !response.body) return
    const decoded = response.body.pipeThrough(new DecompressionStream('gzip'))
    const bytes = new Uint8Array(await new Response(decoded).arrayBuffer())
    if (bytes.length !== 160 * 80 * 64 * 3) return
    // WebGPU has no sampled RGB8 3D format. Expand once per layout, never per draw.
    const data = webgpu ? new Uint8Array(160 * 80 * 64 * 4) : bytes
    if (webgpu) {
      for (let i = 0, j = 0; i < bytes.length; i += 3, j += 4) {
        data[j] = bytes[i]
        data[j + 1] = bytes[i + 1]
        data[j + 2] = bytes[i + 2]
        data[j + 3] = 255
      }
    }
    const texture = new THREE.Data3DTexture(data, 160, 80, 64)
    if (!webgpu) {
      texture.format = THREE.RGBFormat
      texture.internalFormat = 'RGB8'
    }
    texture.minFilter = texture.magFilter = THREE.LinearFilter
    texture.needsUpdate = true
    return texture
  } catch {
    // Optional enrichment. Preserve full live lighting if offline or corrupt.
    return
  }
}

// Install after applyCaustics to share its world coordinates, including GPU sway.
export function applyReefVisibility(material: THREE.MeshStandardMaterial, grid: THREE.Data3DTexture, layout: ReefFreshLayoutTransform) {
  setSurfaceInputs(material, { visibility: { grid, layout } })
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey
  const { origin, scale } = layout
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer)
    shader.uniforms.uReefVisibility = { value: grid }
    shader.uniforms.uReefFrame = { value: new THREE.Vector4(origin.x, origin.y, origin.z, scale) }
    shader.fragmentShader = 'uniform highp sampler3D uReefVisibility;\nuniform vec4 uReefFrame;\n' +
      shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
vec3 reefP = (vCausticWorldPos - uReefFrame.xyz) / uReefFrame.w;
// Bias by roughly half a cell into the water to avoid sampling inside the rock.
vec3 probe = (reefP + 0.018 * vCausticWorldNormal + vec3(2.5, 0.125, 1.0)) / vec3(5., 2.5, 2.);
vec3 visibility = texture(uReefVisibility, probe).rgb;
float contact = smoothstep(0.32, 0.96, visibility.r);
float sky = visibility.g;
float fixture = visibility.b;
reflectedLight.indirectDiffuse *= mix(vec3(0.51, 0.63, 0.82), vec3(1.26, 1.32, 1.40), sky)
  * mix(0.67, 1.0, contact);
reflectedLight.indirectSpecular *= 0.46 + 0.54 * contact;
// Retain dynamic shadows. The bake fills exposed faces and softens ambient
// spill under low colonies excluded from the real-time shadow pass.
reflectedLight.directDiffuse *= (0.76 + 0.33 * fixture) * (0.78 + 0.22 * contact);
reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.08, 0.115, 0.16) * sky * contact;
totalEmissiveRadiance *= 0.68 + 0.32 * fixture;`)
  }
  material.customProgramCacheKey = () => key.call(material) + ':reef-visibility-1'
}
