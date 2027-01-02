import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  formatThermometerLcd,
  type CpuTemperatureReading,
  type ThermometerPlacement,
} from '../../lib/thermometer-settings'
import type { AxisAlignedBox, SolidObstacleVolume, Vec3 } from '../../simulation/habitat-navigation'
import { DEFAULT_CAMERA_DISTANCE_M, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'
import type { glassEnclosureLayout } from './glass-enclosure'
import { resolvePhotoperiodWeights, type PhotoperiodWeights } from '../../lib/lighting-settings'
import { hardwareLighting } from './hardware-lighting'
import { segmentIntersectsInflatedBox } from './reef-mesh-navigation'

export const WALL_HEATER_OBSTACLE_ID = 'wall-heater'

const TAU = 2 * Math.PI
const SIDE_PLACEMENT_YAW = 0.72
const SCREEN_WIDTH = 0.84
const SCREEN_HEIGHT = 0.44
const SCREEN_CENTER_Y = -0.04
const SCREEN_FACE_Z = 0.522
const PILOT_LED_Y = 0.275
const PILOT_LED_Z = 0.528
const OBSTACLE_PADDING_M = 0.06

const WARM_THRESHOLD_C = 55
const HOT_THRESHOLD_C = 75

export type WallHeaterThermalState = 'cool' | 'warm' | 'hot' | 'stale' | 'unavailable'

export type WallHeaterInput = {
  placement: ThermometerPlacement
  sensorId: string
  reading?: CpuTemperatureReading
  enabled?: boolean
}

export type WallHeaterDisplay = {
  placement: 'front' | 'side'
  thermalState: WallHeaterThermalState
  status: 'fresh' | 'stale' | 'unavailable'
  temperatureC?: number
  digits: string
  sensorLabel: string
  statusBadge?: string
  digitColor: string
  pilotColor: string
  pilotGlowOpacity: number
  elementEmissive: string
  elementEmissiveIntensity: number
  ariaText: string
}

export function wallHeaterDisplay(input: WallHeaterInput): WallHeaterDisplay | undefined {
  if (input.enabled === false || input.placement === 'hidden') return undefined
  const reading = input.reading?.sensorId === input.sensorId ? input.reading : undefined
  const lcd = formatThermometerLcd(reading, input.sensorId)
  const sensorLabel = lcd.sensorText.toUpperCase()

  if (lcd.status === 'unavailable' || !reading || reading.status === 'unavailable') {
    return {
      placement: input.placement,
      thermalState: 'unavailable',
      status: 'unavailable',
      digits: '--.-°C',
      sensorLabel,
      statusBadge: 'UNAVAILABLE',
      digitColor: '#7e93a1',
      pilotColor: '#4a5d6a',
      pilotGlowOpacity: 0,
      elementEmissive: '#000000',
      elementEmissiveIntensity: 0,
      ariaText: lcd.ariaText,
    }
  }

  if (lcd.status === 'stale' || reading.status === 'stale') {
    return {
      placement: input.placement,
      thermalState: 'stale',
      status: 'stale',
      digits: lcd.displayValue,
      sensorLabel,
      statusBadge: lcd.statusText,
      digitColor: '#d4a657',
      pilotColor: '#c49040',
      pilotGlowOpacity: 0.08,
      elementEmissive: '#000000',
      elementEmissiveIntensity: 0,
      ariaText: lcd.ariaText,
    }
  }

  const value = reading.value
  if (value >= HOT_THRESHOLD_C) {
    return {
      placement: input.placement,
      thermalState: 'hot',
      status: 'fresh',
      temperatureC: value,
      digits: lcd.displayValue,
      sensorLabel,
      digitColor: '#ff7262',
      pilotColor: '#ff5447',
      pilotGlowOpacity: 0.42,
      elementEmissive: '#ff4426',
      elementEmissiveIntensity: 0.34,
      ariaText: lcd.ariaText,
    }
  }

  if (value >= WARM_THRESHOLD_C) {
    return {
      placement: input.placement,
      thermalState: 'warm',
      status: 'fresh',
      temperatureC: value,
      digits: lcd.displayValue,
      sensorLabel,
      digitColor: '#ffc466',
      pilotColor: '#ffa93a',
      pilotGlowOpacity: 0.28,
      elementEmissive: '#ff8c28',
      elementEmissiveIntensity: 0.18,
      ariaText: lcd.ariaText,
    }
  }

  return {
    placement: input.placement,
    thermalState: 'cool',
    status: 'fresh',
    temperatureC: value,
    digits: lcd.displayValue,
    sensorLabel,
    digitColor: '#6cf4d8',
    pilotColor: '#34eab8',
    pilotGlowOpacity: 0.14,
    elementEmissive: '#000000',
    elementEmissiveIntensity: 0,
    ariaText: lcd.ariaText,
  }
}

function roundedRectShape(halfWidth: number, halfHeight: number, radius: number) {
  return new THREE.Shape()
    .moveTo(-halfWidth + radius, -halfHeight)
    .lineTo(halfWidth - radius, -halfHeight)
    .quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + radius)
    .lineTo(halfWidth, halfHeight - radius)
    .quadraticCurveTo(halfWidth, halfHeight, halfWidth - radius, halfHeight)
    .lineTo(-halfWidth + radius, halfHeight)
    .quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - radius)
    .lineTo(-halfWidth, -halfHeight + radius)
    .quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + radius, -halfHeight)
}

// Local +Z faces the viewer, +Y rises toward the water surface, and the twin
// suction cups sit flush at z = 0 against the mounting glass pane.
function housing() {
  const parts: THREE.BufferGeometry[] = []
  function add(geometry: THREE.BufferGeometry, hex: string) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry
    const count = part.getAttribute('position').count
    const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
    const color = new THREE.Color(hex)
    for (let i = 0; i < count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    part.setAttribute('color', colors)
    parts.push(part)
  }

  const rubber = '#0a1016'
  const graphite = '#1d2730'
  const edge = '#3b4e5a'

  // Twin black rubber suction cups + mounting rail + C-clip bracket.
  const suctionCupProfile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.21, 0),
    new THREE.Vector2(0.21, 0.022),
    new THREE.Vector2(0.132, 0.068),
    new THREE.Vector2(0.072, 0.088),
    new THREE.Vector2(0.072, 0.175),
    new THREE.Vector2(0.001, 0.175),
  ]
  for (const cupY of [0.24, -1.24]) {
    add(
      new THREE.LatheGeometry(suctionCupProfile, 32)
        .rotateX(Math.PI / 2)
        .translate(0, cupY, 0),
      rubber,
    )
    add(new THREE.BoxGeometry(0.13, 0.11, 0.13).translate(0, cupY, 0.21), rubber)
  }
  add(new THREE.BoxGeometry(0.11, 1.54, 0.055).translate(0, -0.5, 0.16), rubber)
  // Lower C-clip bracket hugging the protective fish-guard sleeve.
  add(
    new THREE.TorusGeometry(0.242, 0.028, 10, 36)
      .rotateX(Math.PI / 2)
      .translate(0, -1.24, 0.3),
    rubber,
  )

  // Waterproof stepped strain-relief cable boot + submerged cord rising toward the waterline.
  const bootProfile = [
    new THREE.Vector2(0.155, 0.36),
    new THREE.Vector2(0.148, 0.44),
    new THREE.Vector2(0.118, 0.45),
    new THREE.Vector2(0.114, 0.52),
    new THREE.Vector2(0.094, 0.53),
    new THREE.Vector2(0.090, 0.60),
    new THREE.Vector2(0.074, 0.61),
    new THREE.Vector2(0.068, 0.69),
    new THREE.Vector2(0.054, 0.76),
    new THREE.Vector2(0.001, 0.76),
  ]
  add(new THREE.LatheGeometry(bootProfile, 28).translate(0, 0, 0.3), rubber)
  add(
    new THREE.TorusGeometry(0.152, 0.014, 8, 32)
      .rotateX(Math.PI / 2)
      .translate(0, 0.38, 0.3),
    edge,
  )
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.74, 0.3),
    new THREE.Vector3(-0.04, 0.85, 0.24),
    new THREE.Vector3(-0.14, 0.94, 0.14),
    new THREE.Vector3(-0.26, 0.99, 0.05),
  ])
  add(new THREE.TubeGeometry(cordCurve, 14, 0.034, 10, false), rubber)

  // Upper Fluval/Hygger-style digital controller head.
  add(new RoundedBoxGeometry(1.0, 0.76, 0.34, 4, 0.095).translate(0, 0, 0.34), graphite)
  // Recessed bezel frame around an actual opening so the OLED plane sits recessed.
  const bezel = roundedRectShape(SCREEN_WIDTH / 2 + 0.045, SCREEN_HEIGHT / 2 + 0.045, 0.075)
  bezel.holes.push(roundedRectShape(SCREEN_WIDTH / 2 + 0.008, SCREEN_HEIGHT / 2 + 0.008, 0.042))
  add(
    new THREE.ExtrudeGeometry(bezel, {
      depth: 0.044,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 3,
      curveSegments: 6,
    }).translate(0, SCREEN_CENTER_Y, 0.506),
    graphite,
  )
  add(
    new RoundedBoxGeometry(SCREEN_WIDTH + 0.04, SCREEN_HEIGHT + 0.04, 0.012, 2, 0.004)
      .translate(0, SCREEN_CENTER_Y, 0.512),
    rubber,
  )
  // Forehead thermostat LED surround bezel.
  add(new RoundedBoxGeometry(0.24, 0.088, 0.034, 2, 0.028).translate(0, PILOT_LED_Y, 0.514), rubber)
  add(new RoundedBoxGeometry(0.26, 0.104, 0.018, 2, 0.032).translate(0, PILOT_LED_Y, 0.508), edge)

  // Head-to-barrel transition collar.
  add(new THREE.CylinderGeometry(0.265, 0.238, 0.09, 36).translate(0, -0.405, 0.3), graphite)
  add(
    new THREE.TorusGeometry(0.246, 0.014, 8, 36)
      .rotateX(Math.PI / 2)
      .translate(0, -0.435, 0.3),
    edge,
  )

  // Slotted matte-black protective fish-guard sleeve with open viewing slots
  // exposing the brushed titanium core inside.
  for (let i = 0; i < 10; i++) {
    const angle = (i + 0.5) * (TAU / 10)
    const bar = new THREE.BoxGeometry(0.032, 1.24, 0.036)
      .translate(0, -1.05, 0.214)
      .rotateY(angle)
      .translate(0, 0, 0.3)
    add(bar, graphite)
  }
  for (const bandY of [-0.47, -0.76, -1.05, -1.34, -1.62]) {
    add(
      new THREE.TorusGeometry(0.218, 0.019, 8, 36)
        .rotateX(Math.PI / 2)
        .translate(0, bandY, 0.3),
      graphite,
    )
  }
  // Armored lateral bumper rails flanking the slotted guard.
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(0.044, 1.22, 0.056).translate(side * 0.222, -1.05, 0.3), rubber)
  }

  // Bottom protective rubber bumper end-cap.
  const bottomCapProfile = [
    new THREE.Vector2(0.001, -1.82),
    new THREE.Vector2(0.14, -1.82),
    new THREE.Vector2(0.21, -1.795),
    new THREE.Vector2(0.242, -1.74),
    new THREE.Vector2(0.242, -1.64),
    new THREE.Vector2(0.001, -1.64),
  ]
  add(new THREE.LatheGeometry(bottomCapProfile, 32).translate(0, 0, 0.3), rubber)
  add(
    new THREE.TorusGeometry(0.24, 0.012, 8, 36)
      .rotateX(Math.PI / 2)
      .translate(0, -1.645, 0.3),
    edge,
  )

  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.18,
      envMapIntensity: 0.72,
    }),
  )
  mesh.name = 'HeaterHousing'
  return mesh
}

function heatingElement() {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.146, 1.24, 32).translate(0, -1.05, 0.3),
    new THREE.MeshStandardMaterial({
      color: '#8395a3',
      metalness: 0.8,
      roughness: 0.26,
      envMapIntensity: 0.88,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    }),
  )
  mesh.name = 'HeaterElement'
  return mesh
}

function createPilotGlowTexture() {
  const size = 32
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size * 2 - 1
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size * 2 - 1
      const r2 = nx * nx + ny * ny
      const alpha = r2 >= 1 ? 0 : Math.round(Math.exp(-r2 * 5.2) * (1 - r2) * 255)
      const offset = (y * size + x) * 4
      data[offset] = 255
      data[offset + 1] = 255
      data[offset + 2] = 255
      data[offset + 3] = alpha
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function drawScreen(ctx: CanvasRenderingContext2D, display: WallHeaterDisplay) {
  const { width, height } = ctx.canvas
  ctx.fillStyle = '#040e14'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#0c1f29'
  ctx.fillRect(8, 8, width - 16, 4)
  ctx.fillRect(8, height - 12, width - 16, 4)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'

  const compactSensor =
    display.sensorLabel.length > 15
      ? `${display.sensorLabel.slice(0, 14)}…`
      : display.sensorLabel

  if (display.statusBadge) {
    ctx.shadowColor = display.digitColor
    ctx.shadowBlur = 7
    ctx.fillStyle = display.status === 'stale' ? display.digitColor : '#607988'
    ctx.font = 'bold 104px ui-monospace, SFMono-Regular, Menlo, system-ui'
    ctx.fillText(display.digits, width / 2, height * 0.34, width - 36)

    ctx.shadowBlur = 4
    ctx.fillStyle = display.status === 'stale' ? '#d8aa5b' : '#7b93a2'
    ctx.font = 'bold 42px system-ui'
    ctx.fillText(display.statusBadge, width / 2, height * 0.67, width - 36)

    ctx.shadowBlur = 0
    ctx.fillStyle = '#6b8896'
    ctx.font = '600 34px system-ui'
    ctx.fillText(compactSensor, width / 2, height * 0.88, width - 36)
    return
  }

  ctx.shadowColor = display.digitColor
  ctx.shadowBlur = 14
  ctx.fillStyle = display.digitColor
  ctx.font = 'bold 118px ui-monospace, SFMono-Regular, Menlo, system-ui'
  ctx.fillText(display.digits, width / 2, height * 0.41, width - 36)
  ctx.shadowBlur = 5

  ctx.fillStyle = '#89adb9'
  ctx.font = '600 42px system-ui'
  ctx.fillText(compactSensor, width / 2, height * 0.82, width - 36)
  ctx.shadowBlur = 0
}

export function createWallHeater() {
  const group = new THREE.Group()
  group.visible = false
  group.name = 'WallHeater'

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 268
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_WIDTH, SCREEN_HEIGHT),
    new THREE.MeshBasicMaterial({ map: texture }),
  )
  screen.name = 'HeaterDisplay'
  screen.position.set(0, SCREEN_CENTER_Y, SCREEN_FACE_Z)

  // Submerged wet acrylic faceplate over the recessed OLED adds physical specular glaze and water softening.
  const screenGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN_WIDTH + 0.012, SCREEN_HEIGHT + 0.012),
    new THREE.MeshStandardMaterial({
      color: '#0b2230',
      roughness: 0.08,
      metalness: 0.10,
      envMapIntensity: 0.95,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  )
  screenGlass.name = 'HeaterDisplayGlass'
  screenGlass.position.set(0, SCREEN_CENTER_Y, SCREEN_FACE_Z + 0.008)

  const pilotLed = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.13, 6, 12).rotateZ(Math.PI / 2).scale(1, 1, 0.45),
    new THREE.MeshBasicMaterial({ color: '#4a5d6a' }),
  )
  pilotLed.name = 'HeaterPilotLed'
  pilotLed.position.set(0, PILOT_LED_Y, PILOT_LED_Z)

  const pilotGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.15),
    new THREE.MeshBasicMaterial({
      map: createPilotGlowTexture(),
      color: '#4a5d6a',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  pilotGlow.name = 'HeaterPilotGlow'
  pilotGlow.position.set(0, PILOT_LED_Y, PILOT_LED_Z + 0.012)
  pilotGlow.visible = false

  const body = housing()
  const element = heatingElement()
  const unit = new THREE.Group()
  unit.name = 'HeaterUnit'
  unit.add(body, element, pilotLed, pilotGlow, screen, screenGlass)
  group.add(unit)

  const bounds = new THREE.Box3()
  const clip = new THREE.Matrix4()
  const projected = new THREE.Box3()

  let display: WallHeaterDisplay | undefined
  let placement: 'front' | 'side' = 'front'
  let inspecting = false
  let pulsePhase = 0
  let light = resolvePhotoperiodWeights('daylight')
  const nightAmber = new THREE.Color('#ff9a38')
  let lastLayout:
    | { layout: ReturnType<typeof glassEnclosureLayout>; aspect: number; height: number }
    | undefined

  function applyThermalAppearance() {
    const lighting = hardwareLighting(light, display?.temperatureC)
    screen.material.color.setScalar((inspecting ? 2 : 1) * lighting.oledGain)
    if (!display) {
      pilotGlow.visible = false
      pilotGlow.material.opacity = 0
      element.material.emissive.set('#000000')
      element.material.emissiveIntensity = 0
      return
    }
    pilotLed.material.color.set(display.pilotColor)
    pilotGlow.material.color.set(display.pilotColor)
    const pulse =
      display.status === 'fresh'
        ? 1 + 0.16 * Math.sin(pulsePhase)
        : 1
    const baseGlow = display.pilotGlowOpacity * (inspecting ? 1.35 : 1)
    pilotGlow.material.opacity = Math.min(0.65, baseGlow * pulse)
    pilotGlow.visible = pilotGlow.material.opacity > 0.005
    const dayIntensity = display.elementEmissiveIntensity * (1 - lighting.amberMix)
    const intensity = dayIntensity + lighting.amberIntensity
    element.material.emissive.set(display.elementEmissive)
    if (intensity > 0) element.material.emissive.lerp(nightAmber, lighting.amberIntensity / intensity)
    element.material.emissiveIntensity = intensity * pulse
  }

  function applyLayout() {
    if (!lastLayout) return
    const { layout, aspect, height } = lastLayout
    const scale = 0.67 * THREE.MathUtils.clamp(790 / height, 1, 1.65)
    const halfTan = Math.tan((OVERVIEW_CAMERA_FOV_DEGREES * Math.PI) / 360)

    if (placement === 'side') {
      const z = layout.backZ + 1.45 * scale
      const frontEdgeZ = z + 0.58 * scale
      const halfSpan = (DEFAULT_CAMERA_DISTANCE_M - frontEdgeZ) * halfTan * aspect
      const x = -Math.min(layout.halfWidth, halfSpan) + 0.76 * scale
      group.rotation.set(0, SIDE_PLACEMENT_YAW, 0)
      group.scale.setScalar(scale)
      group.position.set(x, layout.surfaceY - 1.32 * scale, z)
    } else {
      const faceZ = layout.backZ + SCREEN_FACE_Z * scale
      const halfSpan = (DEFAULT_CAMERA_DISTANCE_M - faceZ) * halfTan * aspect
      const x = -Math.min(layout.halfWidth, halfSpan) + 1.1 * scale
      group.rotation.set(0, 0, 0)
      group.scale.setScalar(scale)
      group.position.set(x, layout.surfaceY - 1.06 * scale, layout.backZ)
    }

    group.updateMatrixWorld(true)
    bounds.setFromObject(body)
  }

  function paddedObstacleBounds(): AxisAlignedBox | undefined {
    if (!group.visible || bounds.isEmpty()) return undefined
    return {
      min: {
        x: bounds.min.x - OBSTACLE_PADDING_M,
        y: bounds.min.y - OBSTACLE_PADDING_M,
        z: bounds.min.z - OBSTACLE_PADDING_M,
      },
      max: {
        x: bounds.max.x + OBSTACLE_PADDING_M,
        y: bounds.max.y + OBSTACLE_PADDING_M,
        z: bounds.max.z + OBSTACLE_PADDING_M,
      },
    }
  }

  function inspect(show: boolean) {
    // Inspection only raises the OLED backlight & pilot clarity. The display stays recessed in the bezel.
    const next = Boolean(group.visible && show)
    if (inspecting === next) return false
    inspecting = next
    applyThermalAppearance()
    return true
  }

  function advance(dt: number) {
    if (!display || display.status !== 'fresh' || !(dt > 0) || !Number.isFinite(dt)) return
    const hz = display.thermalState === 'cool' ? 0.45 : 0.7
    pulsePhase = (pulsePhase + TAU * hz * dt) % TAU
    applyThermalAppearance()
  }

  return {
    group,
    unit,
    body,
    element,
    pilotLed,
    pilotGlow,
    screen,
    advance,
    hit(ray: THREE.Ray) {
      return group.visible && !bounds.isEmpty() && ray.intersectsBox(bounds)
    },
    inspect,
    setPhotoperiod(weights: PhotoperiodWeights) {
      light = weights
      applyThermalAppearance()
    },
    obstacle(): SolidObstacleVolume | undefined {
      const box = paddedObstacleBounds()
      return box ? { id: WALL_HEATER_OBSTACLE_ID, bounds: box } : undefined
    },
    intersectsCapsule(start: Vec3, end: Vec3, radiusM: number) {
      const box = paddedObstacleBounds()
      if (!box) return false
      return segmentIntersectsInflatedBox(start, end, box, radiusM)
    },
    labelObstacle(camera: THREE.PerspectiveCamera, width: number, height: number) {
      if (!group.visible || bounds.isEmpty()) return undefined
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      const { min, max } = projected.copy(bounds).applyMatrix4(clip)
      if (min.x > 1 || max.x < -1 || min.y > 1 || max.y < -1) return undefined
      return {
        x: ((1 + min.x) * width) / 2,
        y: ((1 - max.y) * height) / 2,
        width: ((max.x - min.x) * width) / 2,
        height: ((max.y - min.y) * height) / 2,
      }
    },
    setDisplay(next: WallHeaterDisplay | undefined) {
      group.visible = Boolean(next)
      display = next
      if (!next) {
        inspect(false)
        applyThermalAppearance()
        return false
      }
      const placementChanged = placement !== next.placement
      placement = next.placement
      if (placementChanged) applyLayout()
      drawScreen(ctx, next)
      texture.needsUpdate = true
      applyThermalAppearance()
      return placementChanged
    },
    setLayout(layout: ReturnType<typeof glassEnclosureLayout>, aspect: number, height: number) {
      lastLayout = { layout, aspect, height }
      applyLayout()
    },
  }
}
