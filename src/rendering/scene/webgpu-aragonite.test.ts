import { BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, RepeatWrapping } from 'three/webgpu'
import { describe, expect, it } from 'vitest'
import { createAragoniteSandBed, evaluateAragoniteSandWorldY } from './aragonite-sand'
import { createReefSandMaps } from './webgpu-aragonite'

describe('reef aragonite', () => {
  it('repeats filtered pigment and relief together and recreates identical grains', () => {
    const a = createReefSandMaps()
    const b = createReefSandMaps()
    try {
      expect(a.grains.generateMipmaps).toBe(true)
      expect(a.grains.wrapS).toBe(RepeatWrapping)
      expect(a.grains.wrapT).toBe(RepeatWrapping)
      const bytes = a.grains.image.data, other = b.grains.image.data
      if (!bytes || !other) throw new Error('Expected grain pixels')
      expect(bytes.every((v, i) => v === other[i])).toBe(true)
      expect(bytes.some((v, i) => i % 4 === 3 && v > 210)).toBe(true)
      expect(bytes.some((v, i) => i % 4 === 3 && v < 64)).toBe(true)
      expect(bytes.some((v, i) => i % 4 === 0 && v > bytes[i + 1] * 2)).toBe(true)
    } finally {
      a.dispose()
      b.dispose()
    }
  })

  it('keeps a tight shell imprint at the sand line without baking in the moving mantle', () => {
    const bed = createAragoniteSandBed({ textureSize: 32 })
    const maps = createReefSandMaps()
    const shell = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ name: 'Mat_Tridacna_Shell_glTF' }))
    const mantle = new Mesh(shell.geometry, new MeshBasicMaterial({ name: 'Mat_Tridacna_Mantle_glTF' }))
    try {
      bed.rubbleInstances.count = bed.shellInstances.count = bed.corallineInstances.count = 0
      const { data, width, height } = maps.contact.image
      const sample = (x: number) => data![Math.floor(.75 * height) * width + Math.floor((x + 8) / 16 * width)]
      shell.geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, .3, .5, 0], 3))
      shell.position.set(1, evaluateAragoniteSandWorldY(1, 0), 0)
      mantle.name = 'Coral_17_Tridacna_Shell_1'
      mantle.position.set(-1, evaluateAragoniteSandWorldY(0, 0) - shell.position.y, 0)
      shell.add(mantle)
      shell.updateMatrixWorld()
      maps.updateContacts(bed, undefined, false, undefined, shell)
      expect(sample(1)).toBeGreaterThan(180)
      expect(sample(1.03)).toBeLessThan(sample(1))
      expect(sample(1.3)).toBe(0)
      expect(sample(0)).toBe(0)
      maps.updateContacts(bed)
      expect(sample(1)).toBe(0)
    } finally {
      shell.geometry.dispose()
      shell.material.dispose()
      mantle.material.dispose()
      bed.dispose()
      maps.dispose()
    }
  })

  it('follows placed fragments, ignores high surfaces and removes stale contacts after a layout change', () => {
    const bed = createAragoniteSandBed({ textureSize: 32 })
    const maps = createReefSandMaps()
    const { data, width, height } = maps.contact.image
    if (!data) throw new Error('Expected contact pixels')
    const sample = (x: number) => data[Math.floor(0.75 * height) * width + Math.floor((x + 8) / 16 * width)]
    const rubble = new Mesh(new BufferGeometry(), new MeshBasicMaterial())
    try {
      bed.rubbleInstances.count = 1
      bed.shellInstances.count = bed.corallineInstances.count = 0
      bed.rubbleInstances.setMatrixAt(0, new Matrix4().makeScale(0.03, 0.01, 0.03).setPosition(-1, -2.6, 0))
      rubble.geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3))
      rubble.position.set(1, evaluateAragoniteSandWorldY(1, 0), 0)
      rubble.updateMatrixWorld()
      maps.updateContacts(bed, rubble)
      expect(sample(-1)).toBeGreaterThan(0)
      expect(sample(1)).toBeGreaterThan(sample(1.03))
      expect(sample(0)).toBe(0)
      rubble.position.y += 0.5
      rubble.updateMatrixWorld()
      maps.updateContacts(bed, rubble)
      expect(sample(1)).toBe(0)
      expect(sample(-1)).toBeGreaterThan(0)
      maps.updateContacts()
      expect(sample(-1)).toBe(0)
    } finally {
      rubble.geometry.dispose()
      rubble.material.dispose()
      bed.dispose()
      maps.dispose()
    }
  })
})
