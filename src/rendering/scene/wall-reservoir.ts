import type { PhotoperiodWeights } from '../../lib/lighting-settings'
import { hardwareLighting } from './hardware-lighting'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { DiskReservoirDisplay } from '../../lib/disk-reservoir'
import { DEFAULT_CAMERA_DISTANCE_M, DEFAULT_CAMERA_TARGET, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import type { glassEnclosureLayout } from './glass-enclosure'

const TAU = 2 * Math.PI
export const RESERVOIR_CHAMBER_BOTTOM_Y = 0.145
export const RESERVOIR_CHAMBER_HEIGHT = 1.1
export const RESERVOIR_TICK_FRACTIONS = [0.25, 0.5, 0.75, 1] as const

const tubeZ = -0.17
const tubeOuterRadius = 0.125
const fluidRadius = 0.104
const chamberTopY = RESERVOIR_CHAMBER_BOTTOM_Y + RESERVOIR_CHAMBER_HEIGHT
const screenWidth = 0.82
const screenHeight = 0.36
const screenCenterX = 0.6
const screenCenterY = 0.26
const screenFaceZ = -0.068

const localMinX = -0.155
const restBacklight = 1.12
const inspectBacklight = 1.92

const freshPalette = {
  waterColor: '#29d4e4',
  waterEmissive: '#0e6d7e',
  waterOpacity: 0.72,
  meniscusColor: '#d0fbff',
  meniscusEmissive: '#6ee9f8',
  meniscusOpacity: 0.94,
} as const

const stalePalette = {
  waterColor: '#b79353',
  waterEmissive: '#58421a',
  waterOpacity: 0.58,
  meniscusColor: '#eed39a',
  meniscusEmissive: '#947032',
  meniscusOpacity: 0.8,
} as const

function normalizeGeometry(geometry: THREE.BufferGeometry) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry
  if (part.getAttribute('uv')) part.deleteAttribute('uv')
  if (!part.getAttribute('normal')) part.computeVertexNormals()
  return part
}

function roundedRectShape(halfW: number, halfH: number, radius: number) {
  return new THREE.Shape()
    .moveTo(-halfW + radius, -halfH)
    .lineTo(halfW - radius, -halfH)
    .quadraticCurveTo(halfW, -halfH, halfW, -halfH + radius)
    .lineTo(halfW, halfH - radius)
    .quadraticCurveTo(halfW, halfH, halfW - radius, halfH)
    .lineTo(-halfW + radius, halfH)
    .quadraticCurveTo(-halfW, halfH, -halfW, halfH - radius)
    .lineTo(-halfW, -halfH + radius)
    .quadraticCurveTo(-halfW, -halfH, -halfW + radius, -halfH)
}

function buildRearSightShield() {
  // Curved matte-graphite spine hugging the rear ~112 deg of the sight tube so
  // the translucent water column and silver-cyan meniscus contrast crisply over
  // sunlit coral or dark background water.
  const arcHalf = 0.98
  const innerR = tubeOuterRadius + 0.004
  const outerR = tubeOuterRadius + 0.017
  const shape = new THREE.Shape()
  const segments = 14
  for (let i = 0; i <= segments; i++) {
    const a = Math.PI - arcHalf + (2 * arcHalf * i) / segments
    const x = outerR * Math.sin(a)
    const y = outerR * Math.cos(a)
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  for (let i = segments; i >= 0; i--) {
    const a = Math.PI - arcHalf + (2 * arcHalf * i) / segments
    shape.lineTo(innerR * Math.sin(a), innerR * Math.cos(a))
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth: RESERVOIR_CHAMBER_HEIGHT,
    bevelEnabled: false,
    curveSegments: 1,
  })
    .rotateX(Math.PI / 2)
    .translate(0, chamberTopY, tubeZ)
}

// Local +Z faces the viewer and touches FrontClearGlass at z = 0; hardware extends
// inward into the water column (z <= 0) along the lower-left interior edge.
function housing() {
  const parts: THREE.BufferGeometry[] = []
  function add(geometry: THREE.BufferGeometry, hex: string) {
    const part = normalizeGeometry(geometry)
    const count = part.getAttribute('position').count
    const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
    const color = new THREE.Color(hex)
    for (let i = 0; i < count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    part.setAttribute('color', colors)
    parts.push(part)
  }

  const rubber = '#0b1119'
  const graphite = '#24313b'
  const edge = '#485d6a'
  const shield = '#142029'

  function capCylinder(rTop: number, rBot: number, height: number, yCenter: number, color: string) {
    add(new THREE.CylinderGeometry(rTop, rBot, height, 36).translate(0, yCenter, tubeZ), color)
  }
  function capRing(radius: number, thickness: number, y: number, color: string) {
    add(new THREE.TorusGeometry(radius, thickness, 8, 36).rotateX(Math.PI / 2).translate(0, y, tubeZ), color)
  }

  // Bottom sump cap, intake fitting stub, and O-ring seal
  capCylinder(0.055, 0.048, 0.032, 0.016, rubber)
  capCylinder(0.148, 0.142, 0.112, 0.088, graphite)
  capRing(0.144, 0.011, 0.036, edge)
  capRing(0.132, 0.012, RESERVOIR_CHAMBER_BOTTOM_Y - 0.002, rubber)

  // Top end-cap, O-ring seal, and compact RODI breather/top-off barb
  capRing(0.132, 0.012, chamberTopY + 0.002, rubber)
  capCylinder(0.142, 0.148, 0.118, chamberTopY + 0.06, graphite)
  capRing(0.142, 0.01, chamberTopY + 0.116, edge)
  capCylinder(0.036, 0.042, 0.045, chamberTopY + 0.142, graphite)
  capRing(0.039, 0.007, chamberTopY + 0.16, edge)

  // Rear curved contrast spine behind the acrylic sight tube
  add(buildRearSightShield(), shield)

  // Flush magnetic/suction interior glass brackets at top & bottom caps only
  // (leaving the full sight chamber unobstructed from the front view).
  for (const capY of [0.088, chamberTopY + 0.06]) {
    add(new RoundedBoxGeometry(0.165, 0.062, 0.155, 2, 0.016).translate(0, capY, -0.095), graphite)
    // Flush circular EPDM suction/magnet pad contacting FrontClearGlass at z = 0
    add(new THREE.CylinderGeometry(0.076, 0.082, 0.026, 28)
      .rotateX(Math.PI / 2)
      .translate(0, capY, -0.013), rubber)
    add(new THREE.TorusGeometry(0.074, 0.007, 8, 28).translate(0, capY, -0.028), edge)
  }

  // Solid coupling bridge joining the lower cap to the recessed digital bezel
  add(new RoundedBoxGeometry(0.18, 0.13, 0.14, 2, 0.022).translate(0.13, 0.105, -0.155), graphite)

  // Integrated recessed digital readout bezel beside the lower cap (matching wall-pump.ts)
  add(new RoundedBoxGeometry(screenWidth + 0.12, screenHeight + 0.1, 0.17, 4, 0.032)
    .translate(screenCenterX, screenCenterY, -0.158), graphite)
  add(new RoundedBoxGeometry(screenWidth + 0.06, screenHeight + 0.056, 0.022, 2, 0.01)
    .translate(screenCenterX, screenCenterY, -0.084), rubber)

  const bezel = roundedRectShape(screenWidth / 2 + 0.042, screenHeight / 2 + 0.036, 0.044)
  bezel.holes.push(roundedRectShape(screenWidth / 2 + 0.006, screenHeight / 2 + 0.006, 0.024))
  add(new THREE.ExtrudeGeometry(bezel, {
    depth: 0.034,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 6,
  }).translate(screenCenterX, screenCenterY, screenFaceZ - 0.012), graphite)

  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  const mesh = new THREE.Mesh(merged!, new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.23,
    envMapIntensity: 0.62,
  }))
  mesh.name = 'ReservoirHousing'
  return mesh
}

function acrylicTube() {
  const parts: THREE.BufferGeometry[] = [
    normalizeGeometry(
      new THREE.CylinderGeometry(tubeOuterRadius, tubeOuterRadius, RESERVOIR_CHAMBER_HEIGHT, 36, 1, true)
        .translate(0, RESERVOIR_CHAMBER_BOTTOM_Y + RESERVOIR_CHAMBER_HEIGHT / 2, tubeZ),
    ),
    normalizeGeometry(
      new THREE.TorusGeometry(tubeOuterRadius - 0.004, 0.005, 8, 36)
        .rotateX(Math.PI / 2)
        .translate(0, RESERVOIR_CHAMBER_BOTTOM_Y + 0.008, tubeZ),
    ),
    normalizeGeometry(
      new THREE.TorusGeometry(tubeOuterRadius - 0.004, 0.005, 8, 36)
        .rotateX(Math.PI / 2)
        .translate(0, chamberTopY - 0.008, tubeZ),
    ),
  ]
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  const mesh = new THREE.Mesh(merged!, new THREE.MeshPhysicalMaterial({
    color: '#d2f4fc',
    transparent: true,
    opacity: 0.22,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.2,
    depthWrite: false,
  }))
  mesh.name = 'ReservoirAcrylicTube'
  mesh.renderOrder = 3
  return mesh
}

function scaleTicks() {
  const parts: THREE.BufferGeometry[] = []
  const radius = tubeOuterRadius + 0.0035
  const ticks: ReadonlyArray<{ fraction: number; major: boolean }> = [
    { fraction: 0.125, major: false },
    { fraction: 0.25, major: true },
    { fraction: 0.375, major: false },
    { fraction: 0.5, major: true },
    { fraction: 0.625, major: false },
    { fraction: 0.75, major: true },
    { fraction: 0.875, major: false },
    { fraction: 1.0, major: true },
  ]
  for (const tick of ticks) {
    const halfArc = tick.major ? 0.44 : 0.23
    const height = tick.major ? 0.012 : 0.0075
    const y = RESERVOIR_CHAMBER_BOTTOM_Y + tick.fraction * RESERVOIR_CHAMBER_HEIGHT
    parts.push(normalizeGeometry(
      new THREE.CylinderGeometry(radius, radius, height, 10, 1, true, -halfArc, halfArc * 2)
        .translate(0, y, tubeZ),
    ))
  }
  const merged = mergeGeometries(parts, false)
  for (const part of parts) part.dispose()
  const mesh = new THREE.Mesh(merged!, new THREE.MeshBasicMaterial({
    color: '#ddf8ff',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  }))
  mesh.name = 'ReservoirScaleTicks'
  mesh.renderOrder = 2
  return mesh
}

function waterColumn() {
  // Unit height along [0, 1] so `scale.y = fillRatio * RESERVOIR_CHAMBER_HEIGHT`
  // anchors the column base flush on the lower gasket without drifting.
  const geometry = new THREE.CylinderGeometry(fluidRadius, fluidRadius, 1, 32)
  geometry.translate(0, 0.5, 0)
  const material = new THREE.MeshStandardMaterial({
    color: freshPalette.waterColor,
    emissive: freshPalette.waterEmissive,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: freshPalette.waterOpacity,
    roughness: 0.12,
    metalness: 0.06,
    envMapIntensity: 0.85,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'ReservoirWaterColumn'
  mesh.position.set(0, RESERVOIR_CHAMBER_BOTTOM_Y, tubeZ)
  mesh.visible = false
  mesh.renderOrder = 1
  return mesh
}

function waterMeniscus() {
  // Real concave capillary meniscus profile dipping slightly at the center and
  // curving upward where the RODI water clings to the clear acrylic wall.
  const cup = normalizeGeometry(new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.011),
    new THREE.Vector2(fluidRadius * 0.72, -0.009),
    new THREE.Vector2(fluidRadius, 0.008),
    new THREE.Vector2(fluidRadius, 0.015),
    new THREE.Vector2(fluidRadius * 0.78, 0.001),
    new THREE.Vector2(fluidRadius * 0.35, -0.004),
    new THREE.Vector2(0.0, -0.005),
  ], 36))
  const rim = normalizeGeometry(
    new THREE.TorusGeometry(fluidRadius - 0.004, 0.0065, 8, 36)
      .rotateX(Math.PI / 2)
      .translate(0, 0.013, 0),
  )
  const merged = mergeGeometries([cup, rim], false)
  cup.dispose()
  rim.dispose()
  const material = new THREE.MeshStandardMaterial({
    color: freshPalette.meniscusColor,
    emissive: freshPalette.meniscusEmissive,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: freshPalette.meniscusOpacity,
    roughness: 0.06,
    metalness: 0.42,
    envMapIntensity: 1.35,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(merged!, material)
  mesh.name = 'ReservoirMeniscus'
  mesh.position.set(0, RESERVOIR_CHAMBER_BOTTOM_Y, tubeZ)
  mesh.visible = false
  mesh.renderOrder = 2
  return mesh
}

function truncateText(text: string, maxChars: number) {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text
}

function drawScreen(ctx: CanvasRenderingContext2D, display: DiskReservoirDisplay, inspecting: boolean) {
  const { width, height } = ctx.canvas
  const isStale = display.status === 'stale'
  const isUnavailable = display.status === 'unavailable' || !display.measured

  ctx.fillStyle = isStale ? '#161107' : isUnavailable ? '#091318' : '#03131a'
  ctx.fillRect(0, 0, width, height)

  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = inspecting
      ? (isStale ? '#ffd285' : isUnavailable ? '#94b8c4' : '#58e8fa')
      : (isStale ? '#6d5320' : isUnavailable ? '#2f454e' : '#184250')
    ctx.lineWidth = inspecting ? 8 : 4
    ctx.strokeRect(4, 4, width - 8, height - 8)
  }

  ctx.textBaseline = 'middle'

  if (isUnavailable) {
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd299'
    ctx.font = 'bold 64px system-ui'
    ctx.fillText('UNAVAILABLE', width / 2, height * 0.34, width - 36)
    ctx.fillStyle = '#adcad6'
    ctx.font = '600 50px system-ui'
    ctx.fillText(truncateText(display.compactLabel, 17), width / 2, height * 0.72, width - 36)
    return
  }

  // Top row: % free readout (plus muted amber STALE badge when degraded)
  ctx.textAlign = 'left'
  ctx.fillStyle = isStale ? '#ffd285' : '#74f2ff'
  ctx.font = 'bold 68px system-ui'
  ctx.fillText(display.percentText ?? '', 22, height * 0.25, isStale ? width - 178 : width - 56)

  if (isStale) {
    ctx.fillStyle = '#f2b955'
    ctx.fillRect(width - 148, height * 0.1, 128, height * 0.28)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#171104'
    ctx.font = 'bold 34px system-ui'
    ctx.fillText('STALE', width - 84, height * 0.245, 116)
  } else {
    ctx.fillStyle = '#53f0df'
    ctx.fillRect(width - 34, height * 0.19, 14, 14)
  }

  // Middle row: selected disk scope label
  ctx.textAlign = 'left'
  ctx.fillStyle = isStale ? '#e8d7b2' : '#dbf2f8'
  ctx.font = '600 48px system-ui'
  ctx.fillText(truncateText(display.compactLabel, 18), 22, height * 0.56, width - 44)

  // Bottom row: free / total bytes
  ctx.fillStyle = isStale ? '#c2ab7d' : '#96c5d4'
  ctx.font = '600 42px system-ui'
  ctx.fillText(display.bytesText ?? '', 22, height * 0.83, width - 44)
}

export function createWallReservoir() {
  const group = new THREE.Group()
  group.visible = false
  group.name = 'DiskReservoir'

  const body = housing()
  const tube = acrylicTube()
  const ticks = scaleTicks()
  const water = waterColumn()
  const meniscus = waterMeniscus()

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 232
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false

  const screenMaterial = new THREE.MeshBasicMaterial({ map: texture })
  screenMaterial.color.setScalar(restBacklight)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenWidth, screenHeight), screenMaterial)
  screen.name = 'ReservoirDisplay'
  screen.position.set(screenCenterX, screenCenterY, screenFaceZ)

  group.add(body, water, meniscus, ticks, tube, screen)

  const bounds = new THREE.Box3()
  const clip = new THREE.Matrix4()
  const projected = new THREE.Box3()
  let display: DiskReservoirDisplay | undefined
  let inspecting = false
  let shimmerPhase = 0
  let oledGain = 1

  function applyBacklight() {
    screenMaterial.color.setScalar((inspecting ? inspectBacklight : restBacklight) * oledGain)
  }

  function applyScreenStyle() {
    applyBacklight()
    if (display) {
      drawScreen(ctx, display, inspecting)
      texture.needsUpdate = true
    }
  }

  function inspect(show: boolean) {
    if (inspecting === show) return false
    inspecting = show
    applyScreenStyle()
    return true
  }

  function advance(dt: number, paused = false) {
    if (!display || paused || display.status !== 'fresh' || !water.visible || !Number.isFinite(dt) || dt <= 0) {
      return
    }
    shimmerPhase = (shimmerPhase + dt * 1.45) % TAU
    meniscus.rotation.z = Math.sin(shimmerPhase) * 0.014
  }

  function applyFluidState(next: DiskReservoirDisplay) {
    const ratio = next.fillRatio
    const hasFluid = ratio !== null && ratio > 0
    water.visible = hasFluid
    meniscus.visible = hasFluid
    if (!hasFluid) {
      water.scale.y = 0
      meniscus.position.y = RESERVOIR_CHAMBER_BOTTOM_Y
      meniscus.rotation.z = 0
      return
    }
    const fluidHeight = ratio * RESERVOIR_CHAMBER_HEIGHT
    water.scale.y = fluidHeight
    meniscus.position.y = RESERVOIR_CHAMBER_BOTTOM_Y + fluidHeight
    const palette = next.status === 'stale' ? stalePalette : freshPalette
    water.material.color.set(palette.waterColor)
    water.material.emissive.set(palette.waterEmissive)
    water.material.opacity = palette.waterOpacity
    meniscus.material.color.set(palette.meniscusColor)
    meniscus.material.emissive.set(palette.meniscusEmissive)
    meniscus.material.opacity = palette.meniscusOpacity
    if (next.status !== 'fresh') meniscus.rotation.z = 0
  }

  return {
    group,
    body,
    tube,
    ticks,
    water,
    meniscus,
    screen,
    advance,
    hit(ray: THREE.Ray) {
      return group.visible && ray.intersectsBox(bounds)
    },
    inspect,
    setPhotoperiod(weights: PhotoperiodWeights) {
      const lighting = hardwareLighting(weights)
      oledGain = lighting.oledGain
      applyBacklight()
      water.material.emissiveIntensity = 0.45 * lighting.fluidGain
      meniscus.material.emissiveIntensity = 0.65 * lighting.fluidGain
    },
    labelObstacle(camera: THREE.PerspectiveCamera, width: number, height: number) {
      if (!group.visible) return undefined
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      const { min, max } = projected.copy(bounds).applyMatrix4(clip)
      if (min.x > 1 || max.x < -1 || min.y > 1 || max.y < -1) return undefined
      return {
        x: (1 + min.x) * width / 2,
        y: (1 - max.y) * height / 2,
        width: (max.x - min.x) * width / 2,
        height: (max.y - min.y) * height / 2,
      }
    },
    setDisplay(next: DiskReservoirDisplay | undefined) {
      group.visible = Boolean(next)
      display = next
      if (!next) {
        inspecting = false
        applyBacklight()
        water.visible = false
        meniscus.visible = false
        water.scale.y = 0
        meniscus.position.y = RESERVOIR_CHAMBER_BOTTOM_Y
        meniscus.rotation.z = 0
        return
      }
      applyFluidState(next)
      drawScreen(ctx, next, inspecting)
      texture.needsUpdate = true
    },
    setLayout(layout: ReturnType<typeof glassEnclosureLayout>, aspect: number, height: number) {
      const safeHeight = Math.max(240, Number.isFinite(height) ? height : 900)
      const safeAspect = Math.max(0.35, Number.isFinite(aspect) ? aspect : 1.6)
      const narrowAspect = safeAspect < 0.8
      // Match wall-pump's readable viewport scaling while staying slim in the
      // lower-left interior glass corner, clear above the zoom bar and clear
      // below the top-left thermometer/heater.
      const scale = 0.39 * THREE.MathUtils.clamp(790 / safeHeight, 1, 1.38) * (narrowAspect ? 0.72 : 1)
      const frontHalfHeight = (DEFAULT_CAMERA_DISTANCE_M - layout.frontZ) * Math.tan(OVERVIEW_CAMERA_FOV_DEGREES * Math.PI / 360)
      const frontHalfSpan = frontHalfHeight * safeAspect
      const leftMarginWorld = (narrowAspect ? 0.08 : 0.14) * scale
      const x = -Math.min(layout.halfWidth, frontHalfSpan) + leftMarginWorld - localMinX * scale
      const zoomClearancePx = safeHeight <= 540 ? 64 : 84
      const targetNdcBottom = -1 + (2 * zoomClearancePx) / safeHeight
      const maxY = layout.surfaceY - 1.5 * scale
      const y = THREE.MathUtils.clamp(
        DEFAULT_CAMERA_TARGET.y + targetNdcBottom * frontHalfHeight,
        layout.bottomY + 0.08,
        maxY,
      )
      group.scale.setScalar(scale)
      group.position.set(x, y, layout.frontZ)
      group.updateMatrixWorld(true)
      bounds.setFromObject(body)
    },
  }
}
