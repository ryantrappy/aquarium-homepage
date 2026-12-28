import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { fishModelUrl } from './fish-models'
import { measureFishPreview } from './fish-preview-framing'

async function readAuthoredFish(speciesId: string) {
  const document = await new NodeIO().read(fileURLToPath(fishModelUrl(speciesId, true)))
  const model = new Group()
  document.getRoot().getDefaultScene()!.traverse(node => {
    const world = new Matrix4().fromArray(node.getWorldMatrix())
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const positions = primitive.getAttribute('POSITION')!
      const data = new Float32Array(positions.getArray()!)
      const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(data, 3))
      const mesh = new Mesh(geometry)
      mesh.applyMatrix4(world)
      model.add(mesh)
    }
  })
  return model
}

it.each([
  { speciesId: 'ocellaris-clownfish', profileAxis: 'x', minimumFill: 0.55 },
  { speciesId: 'snowflake-moray-eel', profileAxis: 'x', minimumFill: 0.75 },
  { speciesId: 'desjardins-sailfin-tang', profileAxis: 'y', minimumFill: 0.73 },
] as const)('fits the $speciesId through a full turn at both preview sizes', async ({ speciesId, profileAxis, minimumFill }) => {
  const model = await readAuthoredFish(speciesId)
  const turntable = new Group().add(model)
  const framing = measureFishPreview(model)
  model.position.sub(framing.center)

  const camera = new PerspectiveCamera(37)
  const vertex = new Vector3()
  for (const aspect of [152 / 92, 128 / 80]) {
    framing.fitCamera(camera, aspect)
    let largestProjection = 0
    let nearestClip = 0
    let largestProfile = 0
    for (let degrees = 0; degrees < 360; degrees += 5) {
      turntable.rotation.y = degrees * Math.PI / 180
      turntable.updateMatrixWorld(true)
      let minimum = Infinity
      let maximum = -Infinity
      model.traverse(object => {
        if (!(object instanceof Mesh)) return
        const positions = object.geometry.getAttribute('position')
        for (let index = 0; index < positions.count; index++) {
          vertex.fromBufferAttribute(positions, index).applyMatrix4(object.matrixWorld).project(camera)
          largestProjection = Math.max(largestProjection, Math.abs(vertex.x), Math.abs(vertex.y))
          nearestClip = Math.max(nearestClip, Math.abs(vertex.z))
          minimum = Math.min(minimum, vertex[profileAxis])
          maximum = Math.max(maximum, vertex[profileAxis])
        }
      })
      largestProfile = Math.max(largestProfile, (maximum - minimum) / 2)
    }
    expect(largestProjection).toBeLessThan(0.891)
    expect(nearestClip).toBeLessThan(1)
    expect(largestProfile).toBeGreaterThan(minimumFill)
  }
})
