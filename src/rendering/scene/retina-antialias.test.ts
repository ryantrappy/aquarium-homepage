import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { createRetinaAntialias } from './retina-antialias'

function fixture() {
  const size = new THREE.Vector2(2880, 1800)
  const copy = vi.fn((_texture: THREE.FramebufferTexture) => {})
  const draw = vi.fn((_quad: THREE.Mesh) => {})
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: (target: THREE.Vector2) => target.copy(size),
    copyFramebufferToTexture: copy,
    render: draw,
  } as unknown as THREE.WebGLRenderer
  return { pass: createRetinaAntialias(), renderer, size, copy, draw }
}

it('reuses one full-size image, replacing it only on a real resize', () => {
  const { pass, renderer, size, copy, draw } = fixture()
  pass.render(renderer)
  const texture = copy.mock.calls[0][0]
  const dispose = vi.spyOn(texture, 'dispose')
  const material = draw.mock.calls[0][0].material as THREE.ShaderMaterial
  expect(texture.image).toMatchObject({ width: 2880, height: 1800 })
  expect(material.toneMapped).toBe(false)
  expect(material.depthWrite).toBe(false)
  expect(material.uniforms.texelSize.value.toArray()).toEqual([1 / 2880, 1 / 1800])
  pass.render(renderer)
  expect(copy.mock.calls[1][0]).toBe(texture)
  expect(dispose).not.toHaveBeenCalled()
  size.set(0, 0)
  pass.render(renderer)
  expect(copy).toHaveBeenCalledTimes(2)
  size.set(1800, 1200)
  pass.render(renderer)
  expect(dispose).toHaveBeenCalledOnce()
  const resized = copy.mock.calls[2][0]
  expect(resized.image).toMatchObject({ width: 1800, height: 1200 })
  expect(material.uniforms.tDiffuse.value).toBe(resized)
  const release = vi.spyOn(resized, 'dispose')
  const releaseShader = vi.spyOn(material, 'dispose')
  pass.dispose()
  expect(release).toHaveBeenCalledOnce()
  expect(releaseShader).toHaveBeenCalledOnce()
})

it('preserves the original frame and stops retrying on a failed filter draw', () => {
  const { pass, renderer, copy, draw } = fixture()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  draw.mockImplementationOnce(() => {
    expect(renderer.autoClear).toBe(false)
    throw new Error('filter failed')
  })
  try {
    pass.render(renderer)
    expect(renderer.autoClear).toBe(true)
    pass.render(renderer)
    expect(copy).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledOnce()
  } finally {
    warn.mockRestore()
    pass.dispose()
  }
})

it('adds the current shaft radiance once and clears it when raymarching stops', () => {
  const { pass, renderer, draw } = fixture()
  const shafts = new THREE.Texture()
  expect(pass.render(renderer, shafts)).toBe(true)
  const material = draw.mock.calls[0][0].material as THREE.ShaderMaterial
  expect(material.uniforms.hasShaft.value).toBe(true)
  expect(material.uniforms.tShaft.value).toBe(shafts)
  expect(material.transparent).toBe(false)
  expect(pass.render(renderer)).toBe(true)
  expect(material.uniforms.hasShaft.value).toBe(false)
  expect(material.uniforms.tShaft.value).toBeNull()
  pass.dispose()
  shafts.dispose()
})
