import * as THREE from 'three'

// Zebrasoma flavescens usually has 15 pectoral rays (FAO, see fish-assets.md).
// The candidate GLB has two 6 × 21 surfaces and 19 eight-vertex ray strips
// on each side. Keep the outer surface and interpolate the original strips.
const rows = 6, columns = 21
const sheetSize = rows * columns
const rays = 15, sourceRays = 19, stripSize = 8
const stripIndices = 18

function thinMembrane(geometry: THREE.BufferGeometry) {
  const indices = geometry.index!.array
  const sheet: number[] = []
  for (let i = 0; i < indices.length; i += 3) {
    if (Math.min(indices[i], indices[i + 1], indices[i + 2]) >= sheetSize) {
      sheet.push(indices[i], indices[i + 1], indices[i + 2])
    }
  }
  geometry.setIndex(sheet)
  const tint: number[] = []
  for (let i = 0; i < 2 * sheetSize; i++) {
    const radius = Math.floor(i % sheetSize / columns) / (rows - 1)
    const ray = (i % columns) / (columns - 1)
    const edge = THREE.MathUtils.smoothstep(radius, .24, 1)
    // Keep pigment near the insertion and along the stiffer leading edge.
    tint.push(1, 1, 1, (1 - .77 * edge) * (.87 + .13 * ray))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
}

function spaceRays(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute('position')
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  const tint = new Float32Array(p.count * 4)
  // Walk forward so the source for each interpolation is still untouched.
  for (let ray = 0; ray < rays; ray++) {
    const src = ray * (sourceRays - 1) / (rays - 1)
    for (let k = 0; k < stripSize; k++) {
      a.fromBufferAttribute(p, Math.floor(src) * stripSize + k)
      b.fromBufferAttribute(p, Math.ceil(src) * stripSize + k)
      a.lerp(b, src % 1)
      p.setXYZ(ray * stripSize + k, a.x, a.y, a.z)
      tint.set([1, 1, 1, [1, .96, .77, .36][Math.floor(k / 2)]], 4 * (ray * stripSize + k))
    }
  }
  // Subpixel strips break into bright dots as the fan sweeps. Spread the
  // same pigment across a slightly wider, lower-opacity strip at the rim.
  for (let i = 0; i < rays * stripSize; i += 2) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1)
    const width = [.0011, .0052, .0056, .0035][(i % stripSize) / 2]
    const half = b.clone().sub(a).setLength(width / 2)
    const center = a.lerp(b, .5)
    p.setXYZ(i, center.x - half.x, center.y - half.y, center.z - half.z)
    p.setXYZ(i + 1, center.x + half.x, center.y + half.y, center.z + half.z)
  }
  geometry.setIndex(Array.from(geometry.index!.array.slice(0, rays * stripIndices)))
  geometry.computeVertexNormals()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4))
}

// The two sides can share their source materials. Set absolute intensities
// once on the template so adding another inhabitant never compounds opacity.
export function prepareYellowTang(model: THREE.Object3D) {
  model.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh) || !mesh.name.startsWith('Experimental_pectoral_membrane')) return
    const { material, geometry } = mesh
    if (!(material instanceof THREE.MeshStandardMaterial) || !geometry.index || geometry.hasAttribute('color')) return
    const count = geometry.getAttribute('position').count
    if (count === 2 * sheetSize && geometry.index.count === 1500) {
      thinMembrane(geometry)
      material.opacity = .41
    } else if (count === sourceRays * stripSize && geometry.index.count === sourceRays * stripIndices) {
      spaceRays(geometry)
      material.color.set('#f0cb45')
      material.opacity = .39
    } else return
    material.vertexColors = true
  })
}
