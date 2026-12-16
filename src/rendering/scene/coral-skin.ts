import * as THREE from 'three'

// Collect many small continuous tubes and discs into one indexed colony.
// Rings run counter-clockwise when viewed from the growing end.
export class CoralSkin {
  private positions: number[] = []
  private coords: number[] = []
  private motion: number[] = []
  private colors: number[] = []
  private index: number[] = []

  constructor(private colorWidth: 3 | 4 = 3) {}

  get vertexCount() {
    return this.positions.length / 3
  }

  point(p: THREE.Vector3, u: number, v: number, weight: number, phase: number, pigment?: THREE.Color, opacity = 1) {
    this.positions.push(p.x, p.y, p.z)
    this.coords.push(u, v)
    this.motion.push(weight, phase)
    if (pigment) {
      this.colors.push(pigment.r, pigment.g, pigment.b)
      if (this.colorWidth === 4) this.colors.push(opacity)
    }
  }

  join(sides: number) {
    const start = this.positions.length / 3 - sides
    for (let side = 0; side < sides; side++) {
      const i = start + side, j = start + (side + 1) % sides
      this.index.push(i - sides, j - sides, i, i, j - sides, j)
    }
  }

  close(sides: number) {
    const cap = this.positions.length / 3 - 1
    for (let i = 0; i < sides; i++) this.index.push(cap - sides + i, cap - sides + (i + 1) % sides, cap)
  }

  // Keep the authored immobile skeleton underneath the new living surface.
  pedestal(source: THREE.BufferGeometry) {
    const { position, uv, uv1, color } = source.attributes
    const index = source.index!
    const ids = new Map<number, number>()
    const point = new THREE.Vector3(), pigment = new THREE.Color()
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2)
      if (Math.max(uv1.getX(a), uv1.getX(b), uv1.getX(c)) > .001) continue
      for (const id of [a, b, c]) {
        if (!ids.has(id)) {
          ids.set(id, this.positions.length / 3)
          this.point(point.fromBufferAttribute(position, id), uv.getX(id), uv.getY(id), 0, uv1.getY(id),
            pigment.fromBufferAttribute(color, id))
        }
        this.index.push(ids.get(id)!)
      }
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.coords, 2))
    geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(this.motion, 2))
    if (this.colors.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, this.colorWidth))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}
