import * as THREE from 'three'
import { FEEDING_LIMITS, type FeedingVisualSnapshot } from './feeding'

export type FeedingVisuals = Readonly<{
  group: THREE.Group
  pelletMesh: THREE.InstancedMesh
  flakeMesh: THREE.InstancedMesh
  bloodwormMesh: THREE.InstancedMesh
  waferMesh: THREE.InstancedMesh
  planktonMesh: THREE.InstancedMesh
  rippleMesh: THREE.InstancedMesh
  bubbleMesh: THREE.InstancedMesh
  crumbMesh: THREE.InstancedMesh
  update(snapshot: FeedingVisualSnapshot): void
  dispose(): void
}>

/**
 * Builds an irregular extruded-pellet geometry with subtle deterministic bumps
 * so marine pellets read organically up close without extra asset files.
 */
function createOrganicPelletGeometry(): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(0.031, 1)
  const pos = geom.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const bump = 1
      + 0.16 * Math.sin(x * 130 + y * 75)
      + 0.11 * Math.cos(z * 110 - y * 92)
    // Slight cylindrical/oval pellet elongation along Y.
    pos.setXYZ(i, x * bump * 0.94, y * bump * 1.18, z * bump * 0.92)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

/**
 * Builds a thin, gently curved irregular flake geometry that catches overhead
 * reef LED specular glints as it flutters and tumbles down through the water.
 */
function createOrganicFlakeGeometry(): THREE.BufferGeometry {
  const ringCount = 7
  const radii = [0.048, 0.041, 0.052, 0.037, 0.046, 0.040, 0.045]
  const vertices: number[] = [0, 0.0032, 0]
  const indices: number[] = []
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2
    const r = radii[i]!
    const x = Math.cos(angle) * r
    const z = Math.sin(angle) * r * 0.82
    // Gentle saddle curl so flakes catch light across viewing angles.
    const y = (x * x - z * z) * 3.8
    vertices.push(x, y, z)
  }
  for (let i = 0; i < ringCount; i++) {
    const next = ((i + 1) % ringCount) + 1
    indices.push(0, i + 1, next)
  }
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Builds a slender organic S-curved bloodworm (chironomid larva) geometry for
 * Rio Negro blackwater freshwater feeding (AQ-220).
 */
function createOrganicBloodwormGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.078, -0.015, -0.010),
    new THREE.Vector3(-0.028, 0.019, 0.013),
    new THREE.Vector3(0.028, -0.018, -0.009),
    new THREE.Vector3(0.078, 0.015, 0.010),
  ])
  const geom = new THREE.TubeGeometry(curve, 12, 0.015, 6, false)
  const pos = geom.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    // Taper head/tail tips slightly for organic larval silhouette
    const endT = Math.min(1, Math.abs(x) / 0.078)
    const taper = 1 - 0.56 * endT * endT
    const cx = Math.sin(x * 42) * 0.003
    pos.setXYZ(i, x, (y - cx) * taper + cx, z * taper)
  }
  pos.needsUpdate = true
  geom.computeVertexNormals()
  return geom
}

/**
 * Generates a soft-feathered concentric underwater surface ripple texture.
 * Used with additive blending so each instanced ring fades cleanly via
 * per-instance color intensity across both WebGPU and WebGL.
 */
function createSurfaceRippleTexture(size = 64): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const center = (size - 1) * 0.5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - center) / center
      const dy = (y - center) / center
      const r = Math.hypot(dx, dy)
      // Primary crisp ring crest near r = 0.80 + faint secondary inner echo at r = 0.52.
      const primary = Math.exp(-Math.pow((r - 0.80) / 0.095, 2))
      const inner = 0.32 * Math.exp(-Math.pow((r - 0.52) / 0.085, 2))
      const edgeClip = r < 1 ? 1 - Math.max(0, (r - 0.92) / 0.08) : 0
      const intensity = Math.max(0, Math.min(1, (primary + inner) * edgeClip))
      const idx = (y * size + x) * 4
      const v = Math.round(intensity * 255)
      data[idx] = v
      data[idx + 1] = v
      data[idx + 2] = v
      data[idx + 3] = v
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.needsUpdate = true
  return texture
}

function configureNonInteractiveInstancedMesh(
  mesh: THREE.InstancedMesh,
  name: string,
  capacity: number,
  initColor: THREE.Color,
): THREE.InstancedMesh {
  mesh.name = name
  mesh.count = 0
  mesh.visible = false
  mesh.castShadow = false
  mesh.receiveShadow = false
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  mesh.userData.shaftNonOccluder = true
  // Allocate instanceColor buffer up front so WebGPU pipeline creation always
  // sees the color attribute from frame 0 without mid-session recompilation.
  for (let i = 0; i < capacity; i++) {
    mesh.setColorAt(i, initColor)
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  return mesh
}

/**
 * Instanced procedural 3D visual system for reef fish feeding (`AQ-154`):
 * - Sinking marine pellets & fluttering spirulina/brine flakes (`MeshStandardMaterial`)
 * - Expanding translucent underwater surface-entry ripple rings
 * - Entrained plunge micro-bubbles & dissolving bite crumbs
 *
 * Designed for zero draw cost when idle (`group.visible = false`, all instance
 * counts `0`) and full compatibility with both Three.js WebGPU and WebGL.
 */
export function createFeedingVisuals(): FeedingVisuals {
  const group = new THREE.Group()
  group.name = 'AquariumFeedingVisuals'
  group.visible = false

  const white = new THREE.Color(0xffffff)

  const pelletGeometry = createOrganicPelletGeometry()
  const pelletMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.68,
    metalness: 0.02,
    emissive: new THREE.Color('#3a220e'),
    emissiveIntensity: 0.44,
    envMapIntensity: 0.72,
  })
  const pelletMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(pelletGeometry, pelletMaterial, FEEDING_LIMITS.MAX_ACTIVE_MORSELS),
    'AquariumFoodPellets',
    FEEDING_LIMITS.MAX_ACTIVE_MORSELS,
    white,
  )

  const flakeGeometry = createOrganicFlakeGeometry()
  const flakeMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.52,
    metalness: 0.04,
    emissive: new THREE.Color('#2d3218'),
    emissiveIntensity: 0.46,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide,
  })
  const flakeMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(flakeGeometry, flakeMaterial, FEEDING_LIMITS.MAX_ACTIVE_MORSELS),
    'AquariumFoodFlakes',
    FEEDING_LIMITS.MAX_ACTIVE_MORSELS,
    white,
  )

  const bloodwormGeometry = createOrganicBloodwormGeometry()
  const bloodwormMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.26,
    metalness: 0.02,
    emissive: new THREE.Color('#8f1418'),
    emissiveIntensity: 0.88,
    envMapIntensity: 0.95,
  })
  const bloodwormMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(bloodwormGeometry, bloodwormMaterial, FEEDING_LIMITS.MAX_ACTIVE_MORSELS),
    'AquariumFoodBloodworms',
    FEEDING_LIMITS.MAX_ACTIVE_MORSELS,
    white,
  )

  const waferGeometry = new THREE.CylinderGeometry(0.058, 0.064, 0.027, 12, 1)
  const waferMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.86, emissive: '#263013', emissiveIntensity: 0.6,
  })
  const waferMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(waferGeometry, waferMaterial, FEEDING_LIMITS.MAX_ACTIVE_MORSELS),
    'AquariumFoodAlgaeWafers', FEEDING_LIMITS.MAX_ACTIVE_MORSELS, white,
  )
  const planktonGeometry = new THREE.IcosahedronGeometry(0.017, 0)
  planktonGeometry.scale(0.82, 1.32, 0.77)
  const planktonMaterial = new THREE.MeshBasicMaterial({ color: '#fff3dd', toneMapped: false })
  const planktonMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(planktonGeometry, planktonMaterial, FEEDING_LIMITS.MAX_ACTIVE_MORSELS),
    'AquariumFoodPlankton', FEEDING_LIMITS.MAX_ACTIVE_MORSELS, white,
  )

  const rippleTexture = createSurfaceRippleTexture(64)
  const rippleGeometry = new THREE.PlaneGeometry(2, 2)
  rippleGeometry.rotateX(-Math.PI / 2)
  const rippleMaterial = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    map: rippleTexture,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
  const rippleMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(rippleGeometry, rippleMaterial, FEEDING_LIMITS.MAX_SURFACE_RIPPLES),
    'AquariumFeedSurfaceRipples',
    FEEDING_LIMITS.MAX_SURFACE_RIPPLES,
    new THREE.Color(0x000000),
  )
  rippleMesh.renderOrder = 3

  const bubbleGeometry = new THREE.SphereGeometry(1, 10, 8)
  const bubbleMaterial = new THREE.MeshStandardMaterial({
    color: '#e4f6ff',
    roughness: 0.08,
    metalness: 0.14,
    emissive: new THREE.Color('#4288aa'),
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    envMapIntensity: 1.35,
  })
  const bubbleMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(bubbleGeometry, bubbleMaterial, FEEDING_LIMITS.MAX_FEED_BUBBLES),
    'AquariumFeedBubbles',
    FEEDING_LIMITS.MAX_FEED_BUBBLES,
    white,
  )
  bubbleMesh.renderOrder = 3

  const crumbGeometry = new THREE.IcosahedronGeometry(1, 0)
  const crumbMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.76,
    metalness: 0.02,
    emissive: new THREE.Color('#22160a'),
    emissiveIntensity: 0.3,
  })
  const crumbMesh = configureNonInteractiveInstancedMesh(
    new THREE.InstancedMesh(crumbGeometry, crumbMaterial, FEEDING_LIMITS.MAX_BITE_CRUMBS),
    'AquariumFeedCrumbs',
    FEEDING_LIMITS.MAX_BITE_CRUMBS,
    white,
  )

  group.add(pelletMesh, flakeMesh, bloodwormMesh, waferMesh, planktonMesh, rippleMesh, bubbleMesh, crumbMesh)

  const dummy = new THREE.Object3D()
  const color = new THREE.Color()
  const rippleTint = new THREE.Color(0xaee9ff)
  let disposed = false

  return Object.freeze({
    group,
    pelletMesh,
    flakeMesh,
    bloodwormMesh,
    waferMesh,
    planktonMesh,
    rippleMesh,
    bubbleMesh,
    crumbMesh,

    update(snapshot: FeedingVisualSnapshot): void {
      if (disposed) return
      let pelletCount = 0
      let flakeCount = 0
      let bloodwormCount = 0
      let waferCount = 0
      let planktonCount = 0

      for (const m of snapshot.morsels) {
        const s = m.scale * m.visibilityScale
        if (s <= 1e-4) continue
        dummy.position.set(m.position.x, m.position.y, m.position.z)
        dummy.rotation.set(m.rotation.x, m.rotation.y, m.rotation.z)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        color.setHex(m.colorHex)

        if ((m.kind === 'pellet' || m.kind === 'floating-pellet') && pelletCount < FEEDING_LIMITS.MAX_ACTIVE_MORSELS) {
          pelletMesh.setMatrixAt(pelletCount, dummy.matrix)
          pelletMesh.setColorAt(pelletCount, color)
          pelletCount++
        } else if (m.kind === 'flake' && flakeCount < FEEDING_LIMITS.MAX_ACTIVE_MORSELS) {
          flakeMesh.setMatrixAt(flakeCount, dummy.matrix)
          flakeMesh.setColorAt(flakeCount, color)
          flakeCount++
        } else if (m.kind === 'bloodworm' && bloodwormCount < FEEDING_LIMITS.MAX_ACTIVE_MORSELS) {
          bloodwormMesh.setMatrixAt(bloodwormCount, dummy.matrix)
          bloodwormMesh.setColorAt(bloodwormCount, color)
          bloodwormCount++
        } else if (m.kind === 'wafer' && waferCount < FEEDING_LIMITS.MAX_ACTIVE_MORSELS) {
          waferMesh.setMatrixAt(waferCount, dummy.matrix)
          waferMesh.setColorAt(waferCount++, color)
        } else if (m.kind === 'plankton' && planktonCount < FEEDING_LIMITS.MAX_ACTIVE_MORSELS) {
          planktonMesh.setMatrixAt(planktonCount, dummy.matrix)
          planktonMesh.setColorAt(planktonCount++, color)
        }
      }
      pelletMesh.count = pelletCount
      pelletMesh.visible = pelletCount > 0
      if (pelletCount > 0) {
        pelletMesh.instanceMatrix.needsUpdate = true
        if (pelletMesh.instanceColor) pelletMesh.instanceColor.needsUpdate = true
      }

      flakeMesh.count = flakeCount
      flakeMesh.visible = flakeCount > 0
      if (flakeCount > 0) {
        flakeMesh.instanceMatrix.needsUpdate = true
        if (flakeMesh.instanceColor) flakeMesh.instanceColor.needsUpdate = true
      }

      bloodwormMesh.count = bloodwormCount
      bloodwormMesh.visible = bloodwormCount > 0
      if (bloodwormCount > 0) {
        bloodwormMesh.instanceMatrix.needsUpdate = true
        if (bloodwormMesh.instanceColor) bloodwormMesh.instanceColor.needsUpdate = true
      }

      for (const [mesh, count] of [[waferMesh, waferCount], [planktonMesh, planktonCount]] as const) {
        mesh.count = count
        mesh.visible = count > 0
        if (count > 0) {
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
        }
      }

      let rippleCount = 0
      for (const r of snapshot.ripples) {
        if (rippleCount >= FEEDING_LIMITS.MAX_SURFACE_RIPPLES || r.opacity <= 0.005) continue
        dummy.position.set(r.x, r.y, r.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.set(r.radius, 1, r.radius)
        dummy.updateMatrix()
        color.copy(rippleTint).multiplyScalar(r.opacity)
        rippleMesh.setMatrixAt(rippleCount, dummy.matrix)
        rippleMesh.setColorAt(rippleCount, color)
        rippleCount++
      }
      rippleMesh.count = rippleCount
      rippleMesh.visible = rippleCount > 0
      if (rippleCount > 0) {
        rippleMesh.instanceMatrix.needsUpdate = true
        if (rippleMesh.instanceColor) rippleMesh.instanceColor.needsUpdate = true
      }

      let bubbleCount = 0
      for (const b of snapshot.bubbles) {
        if (bubbleCount >= FEEDING_LIMITS.MAX_FEED_BUBBLES || b.opacity <= 0.02) continue
        const s = b.radius * (0.45 + 0.55 * b.opacity)
        dummy.position.set(b.position.x, b.position.y, b.position.z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        bubbleMesh.setMatrixAt(bubbleCount, dummy.matrix)
        bubbleCount++
      }
      bubbleMesh.count = bubbleCount
      bubbleMesh.visible = bubbleCount > 0
      if (bubbleCount > 0) {
        bubbleMesh.instanceMatrix.needsUpdate = true
      }

      let crumbCount = 0
      for (const c of snapshot.crumbs) {
        if (crumbCount >= FEEDING_LIMITS.MAX_BITE_CRUMBS || c.opacity <= 0.02) continue
        const s = c.radius * Math.max(0.1, c.opacity)
        dummy.position.set(c.position.x, c.position.y, c.position.z)
        dummy.rotation.set(c.id * 0.7, c.id * 1.1, c.id * 0.4)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        color.setHex(c.colorHex)
        crumbMesh.setMatrixAt(crumbCount, dummy.matrix)
        crumbMesh.setColorAt(crumbCount, color)
        crumbCount++
      }
      crumbMesh.count = crumbCount
      crumbMesh.visible = crumbCount > 0
      if (crumbCount > 0) {
        crumbMesh.instanceMatrix.needsUpdate = true
        if (crumbMesh.instanceColor) crumbMesh.instanceColor.needsUpdate = true
      }

      group.visible = pelletCount > 0 || flakeCount > 0 || bloodwormCount > 0 || waferCount > 0 || planktonCount > 0 || rippleCount > 0 || bubbleCount > 0 || crumbCount > 0
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      pelletGeometry.dispose()
      pelletMaterial.dispose()
      flakeGeometry.dispose()
      flakeMaterial.dispose()
      bloodwormMesh.dispose()
      bloodwormGeometry.dispose()
      bloodwormMaterial.dispose()
      waferMesh.dispose()
      waferGeometry.dispose()
      waferMaterial.dispose()
      planktonMesh.dispose()
      planktonGeometry.dispose()
      planktonMaterial.dispose()
      rippleGeometry.dispose()
      rippleMaterial.dispose()
      rippleTexture.dispose()
      bubbleGeometry.dispose()
      bubbleMaterial.dispose()
      crumbGeometry.dispose()
      crumbMaterial.dispose()
    },
  })
}
