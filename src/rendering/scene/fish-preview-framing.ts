import { Box3, MathUtils, Mesh, Vector3, type Object3D, type PerspectiveCamera } from 'three'

const ELEVATION = Math.PI / 24
const SCREEN_FILL = 0.89

export function measureFishPreview(root: Object3D) {
  const point = new Vector3()
  const bounds = new Box3()
  const positions: number[] = []
  root.parent?.updateWorldMatrix(true, false)
  root.updateMatrixWorld(true)
  root.traverseVisible(object => {
    if (!(object instanceof Mesh)) return
    const count = object.geometry.getAttribute('position').count
    for (let index = 0; index < count; index++) {
      object.getVertexPosition(index, point).applyMatrix4(object.matrixWorld)
      bounds.expandByPoint(point)
      positions.push(point.x, point.y, point.z)
    }
  })

  const size = bounds.getSize(point).lengthSq()
  if (!Number.isFinite(size) || size <= 0) throw new Error('Invalid fish preview bounds')
  const center = bounds.getCenter(new Vector3())
  const rings = new Float64Array(positions.length / 3 * 2)
  for (let source = 0, ring = 0; source < positions.length; source += 3, ring += 2) {
    rings[ring] = positions[source + 1] - center.y
    rings[ring + 1] = Math.hypot(positions[source] - center.x, positions[source + 2] - center.z)
  }

  return {
    center,
    fitCamera(camera: PerspectiveCamera, aspect: number) {
      const vertical = Math.tan(MathUtils.degToRad(camera.fov / 2)) * SCREEN_FILL
      const horizontal = vertical * aspect
      const up = Math.sin(ELEVATION)
      const forward = Math.cos(ELEVATION)
      const horizontalSupport = Math.hypot(forward, 1 / horizontal)
      const topHeight = up + forward / vertical
      const topRadius = Math.abs(forward - up / vertical)
      const bottomHeight = up - forward / vertical
      const bottomRadius = Math.abs(forward + up / vertical)
      let distance = 0
      let front = -Infinity
      let back = Infinity

      // Each vertex sweeps a horizontal circle. Solve depth plus the projected
      // offset divided by the screen slope for the circle's extreme at each edge.
      for (let index = 0; index < rings.length; index += 2) {
        const height = rings[index]
        const radius = rings[index + 1]
        const depth = height * up
        distance = Math.max(distance,
          depth + radius * horizontalSupport,
          height * topHeight + radius * topRadius,
          height * bottomHeight + radius * bottomRadius,
        )
        front = Math.max(front, depth + radius * forward)
        back = Math.min(back, depth - radius * forward)
      }

      const padding = distance * 0.02
      camera.aspect = aspect
      camera.near = Math.max(distance * 0.001, distance - front - padding)
      camera.far = distance - back + padding
      camera.position.set(0, distance * up, distance * forward)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
    },
  }
}
