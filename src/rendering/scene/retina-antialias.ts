import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// The canvas already contains the final tone-mapped, sRGB image.
// Add the same low-resolution shaft radiance in this pass so the renderer
// only reads and writes the full-size image once after the scene draw.
export function createRetinaAntialias() {
  const material = new THREE.ShaderMaterial({
    name: 'RetinaEdgeFilter',
    uniforms: {
      tDiffuse: { value: null },
      texelSize: { value: new THREE.Vector2() },
      tShaft: { value: null },
      hasShaft: { value: false },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 texelSize;
      uniform sampler2D tShaft;
      uniform bool hasShaft;
      varying vec2 vUv;
      const vec3 luma = vec3(.299, .587, .114);
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        vec3 west = texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.)).rgb;
        vec3 east = texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.)).rgb;
        vec3 south = texture2D(tDiffuse, vUv - vec2(0., texelSize.y)).rgb;
        vec3 north = texture2D(tDiffuse, vUv + vec2(0., texelSize.y)).rgb;
        // Stair steps have a second difference on both axes in the same
        // direction. Leave straight edges and smooth texture gradients alone.
        vec3 dx = west + east - 2.0 * c;
        vec3 dy = north + south - 2.0 * c;
        float corner = smoothstep(.003, .048, dot(dx, luma) * dot(dy, luma));
        vec3 filtered = c + (dx + dy) * (.12 * corner);
        if (hasShaft) filtered += texture2D(tShaft, vUv).rgb;
        gl_FragColor = vec4(filtered, 1.0);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  })
  const quad = new FullScreenQuad(material)
  const size = new THREE.Vector2()
  let pixels: THREE.FramebufferTexture | undefined
  let disabled = false
  return {
    render(renderer: THREE.WebGLRenderer, shafts?: THREE.Texture): boolean {
      if (disabled) return false
      renderer.getDrawingBufferSize(size)
      if (size.x < 1 || size.y < 1) return false
      if (!pixels || pixels.image.width !== size.x || pixels.image.height !== size.y) {
        pixels?.dispose()
        pixels = new THREE.FramebufferTexture(size.x, size.y)
        material.uniforms.tDiffuse.value = pixels
        material.uniforms.texelSize.value.set(1 / size.x, 1 / size.y)
      }
      const clear = renderer.autoClear
      try {
        renderer.copyFramebufferToTexture(pixels)
        renderer.autoClear = false
        material.uniforms.hasShaft.value = !!shafts
        material.uniforms.tShaft.value = shafts ?? null
        quad.render(renderer)
        return true
      } catch (error) {
        // The main pass is already on screen. Keep it if an optional copy fails.
        disabled = true
        pixels.dispose()
        pixels = undefined
        material.uniforms.tDiffuse.value = null
        console.warn('Retina edge filter unavailable, retaining the native frame', error)
        return false
      } finally {
        renderer.autoClear = clear
      }
    },
    dispose() {
      pixels?.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
