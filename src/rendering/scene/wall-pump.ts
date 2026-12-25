import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { formatTrafficRate, type NetworkPumpDisplay } from '../../lib/network-pump'
import type { glassEnclosureLayout } from './glass-enclosure'
import { DEFAULT_CAMERA_DISTANCE_M, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'

const TAU = 2 * Math.PI
const outletZ = 1.26
const magnetRadius = .335
const screenWidth = 1.44
const screenHeight = .6
const intake = '#66e3f6'
const discharge = '#ffbb65'

// Batch the molded housing and grille into one draw. Local +Z points off
// the mounting magnet into the water, with the glass at Z = 0.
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
  const rubber = '#0b1119', graphite = '#24313b', edge = '#415460'
  function disc(radius: number, depth: number, z: number, color: string) {
    add(new THREE.CylinderGeometry(radius, radius, depth, 48).rotateX(Math.PI / 2).translate(0, 0, z), color)
  }
  function ring(radius: number, thickness: number, z: number, color: string) {
    add(new THREE.TorusGeometry(radius, thickness, 8, 56).translate(0, 0, z), color)
  }
  // Wet-side magnet, short swivel, and rounded motor capsule. The driver
  // and its power lead stay outside the water.
  disc(magnetRadius, .065, .0325, rubber)
  ring(.301, .034, .071, graphite)
  disc(.304, .055, .082, graphite)
  disc(.146, .19, .19, rubber)
  ring(.15, .023, .17, edge)
  add(new THREE.SphereGeometry(.435, 40, 24).scale(1, 1, .74).translate(0, 0, .56), graphite)
  disc(.094, .51, .93, rubber)
  ring(.434, .022, .565, rubber)
  ring(.437, .014, .595, edge)

  // Curved intake ribs form a slotted basket. Leave actual openings all
  // around the propeller, narrowing to a short, open discharge collar.
  const arc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .434, .59), new THREE.Vector3(0, .447, .73),
    new THREE.Vector3(0, .421, .88), new THREE.Vector3(0, .337, 1.035),
  ])
  const rib = new THREE.TubeGeometry(arc, 9, .017, 6)
  for (let i = 0; i < 34; i++) add(rib.clone().rotateZ(i * TAU / 34), graphite)
  ring(.44, .012, .78, graphite)
  ring(.344, .022, 1.035, graphite)
  const collar = new THREE.LatheGeometry([
    new THREE.Vector2(.352, -1.025), new THREE.Vector2(.329, -1.09),
    new THREE.Vector2(.325, -1.235), new THREE.Vector2(.318, -outletZ),
    new THREE.Vector2(.295, -outletZ), new THREE.Vector2(.295, -1.035),
    new THREE.Vector2(.352, -1.025),
  ].reverse(), 56)
  add(collar.rotateX(-Math.PI / 2), graphite)
  ring(.308, .014, outletZ, edge)
  ring(.188, .011, 1.225, graphite)
  for (let i = 0; i < 9; i++) {
    add(new THREE.BoxGeometry(.018, .27, .029).translate(0, .18, 1.226).rotateZ(i * TAU / 9), graphite)
  }
  disc(.064, .064, 1.222, graphite)
  disc(.034, .012, 1.255, rubber)
  return new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .38, metalness: .23, envMapIntensity: .62,
  }))
}

function impeller() {
  const blade = new THREE.Shape()
  blade.moveTo(.035, .025)
  blade.bezierCurveTo(.155, .01, .31, .06, .355, .16)
  blade.bezierCurveTo(.295, .25, .135, .19, .035, .025)
  const vane = new THREE.ExtrudeGeometry(blade, { depth: .022, bevelEnabled: false, curveSegments: 10 })
  vane.scale(.72, .72, 1).rotateX(-.5)
  const geometry = mergeGeometries(Array.from({ length: 3 }, (_, i) => vane.clone().rotateZ(i * TAU / 3)))
  const rotor = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#76a5af', metalness: .45, roughness: .32, envMapIntensity: .66,
  }))
  rotor.position.z = 1.145
  rotor.name = 'PumpImpeller'
  return rotor
}

function drawScreen(ctx: CanvasRenderingContext2D, display: NetworkPumpDisplay) {
  const { label, reading, statusBadge } = display
  const { width, height } = ctx.canvas
  ctx.fillStyle = '#07131a'
  ctx.fillRect(0, 0, width, height)
  ctx.font = 'bold 49px system-ui'
  ctx.textAlign = 'right'
  ctx.fillStyle = '#ffd293'
  if (statusBadge) ctx.fillText(statusBadge, width - 24, 57)
  const reserve = statusBadge ? ctx.measureText(statusBadge).width + 32 : 0
  ctx.textAlign = 'left'
  ctx.fillStyle = '#b1cbd6'
  const available = width - 48 - reserve
  let name = label.slice(0, 32)
  if (name !== label || ctx.measureText(name).width > available) {
    while (name && ctx.measureText(name + '…').width > available) name = name.slice(0, -1)
    name += '…'
  }
  ctx.fillText(name, 24, 57)
  ctx.fillStyle = '#284351'
  ctx.fillRect(24, 79, width - 48, 4)
  if (!reading || reading.status === 'unavailable') {
    ctx.fillStyle = '#b1cbd6'
    ctx.fillText(display.warmingUp ? 'Waiting for sample' : 'No live traffic', 24, 181)
    return
  }
  function rate(direction: string, color: string, value: number, y: number) {
    ctx.textAlign = 'left'
    ctx.fillStyle = color
    ctx.font = 'bold 54px system-ui'
    ctx.fillText(direction, 24, y)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#e1f5ff'
    ctx.font = 'bold 65px monospace'
    ctx.fillText(formatTrafficRate(value), width - 24, y, width - 196)
  }
  rate('IN', intake, reading.ingressBytesPerSecond, 162)
  rate('OUT', discharge, reading.egressBytesPerSecond, 244)
}

function flow(incoming: boolean) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial({ color: incoming ? intake : discharge }),
    9,
  )
  mesh.name = incoming ? 'PumpIntake' : 'PumpDischarge'
  // Both streams stay within this local sphere throughout their cycles.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1.45), 1.65)
  const matrix = new THREE.Matrix4()
  let phase = 0
  function advance(dt: number, duration: number) {
    mesh.visible = duration > 0
    if (!mesh.visible) return
    phase = (phase + dt / duration) % 1
    for (let i = 0; i < mesh.count; i++) {
      const t = (phase + i / mesh.count) % 1
      const lane = i % 3 - 1
      const size = .011 * Math.sin(Math.PI * t)
      if (incoming) {
        matrix.makeScale(size, size * 2, size)
        matrix.setPosition(.12 * lane, .41 + .4 * (1 - t), .81 + .09 * lane + .14 * (1 - t) ** 2)
      } else {
        matrix.makeScale(size, size, size * 3.1)
        matrix.setPosition(.12 * lane, (.13 + .18 * t) * lane - .08 * t, outletZ + t * 1.5)
      }
      mesh.setMatrixAt(i, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, advance }
}

export function createWallPump() {
  const group = new THREE.Group()
  group.visible = false
  group.name = 'NetworkPump'
  const rotor = impeller()
  const inlet = flow(true), outlet = flow(false)
  const canvas = document.createElement('canvas')
  canvas.width = 648
  canvas.height = 270
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenWidth, screenHeight), new THREE.MeshBasicMaterial({ map: texture }))
  screen.position.set(-.8, -.88, 0)
  screen.visible = false
  const body = housing()
  const head = new THREE.Group()
  head.name = 'Powerhead'
  head.rotation.y = -Math.PI / 2
  head.add(body, rotor, inlet.mesh, outlet.mesh)
  group.add(head, screen)
  const bounds = new THREE.Box3()
  const clip = new THREE.Matrix4()
  const projected = new THREE.Box3()
  let display: NetworkPumpDisplay | undefined
  function advance(dt: number) {
    if (!display) return
    const { impellerDurationSec, ingressDurationSec, egressDurationSec } = display.dynamics
    if (impellerDurationSec) rotor.rotation.z = (rotor.rotation.z - TAU * dt / impellerDurationSec) % TAU
    inlet.advance(dt, ingressDurationSec)
    outlet.advance(dt, egressDurationSec)
  }
  return {
    group, head, body, screen, advance,
    hit(ray: THREE.Ray) {
      return group.visible && ray.intersectsBox(bounds)
    },
    inspect(show: boolean) {
      const visible = group.visible && show
      if (screen.visible === visible) return false
      screen.visible = visible
      return true
    },
    labelObstacle(camera: THREE.PerspectiveCamera, width: number, height: number) {
      if (!group.visible) return undefined
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      projected.copy(bounds)
      if (screen.visible) projected.expandByObject(screen)
      const { min, max } = projected.applyMatrix4(clip)
      if (min.x > 1 || max.x < -1 || min.y > 1 || max.y < -1) return undefined
      return {
        x: (1 + min.x) * width / 2,
        y: (1 - max.y) * height / 2,
        width: (max.x - min.x) * width / 2,
        height: (max.y - min.y) * height / 2,
      }
    },
    setDisplay(next: NetworkPumpDisplay | undefined) {
      group.visible = Boolean(next)
      display = next
      if (!next) {
        screen.visible = false
        return
      }
      drawScreen(ctx, next)
      texture.needsUpdate = true
      advance(0)
    },
    setLayout(layout: ReturnType<typeof glassEnclosureLayout>, aspect: number, height: number) {
      // Frame the right-hand pane at the powerhead depth in the overview.
      // Only a tank resize moves the mount. Zoom and pan move the camera.
      const scale = THREE.MathUtils.clamp(790 / height, 1, 1.58)
      const z = layout.backZ + .65 * scale
      const nearestEdge = z + magnetRadius * scale
      const halfSpan = (DEFAULT_CAMERA_DISTANCE_M - nearestEdge) * Math.tan(OVERVIEW_CAMERA_FOV_DEGREES * Math.PI / 360) * aspect
      const rightX = Math.min(layout.halfWidth, halfSpan - .05 * scale)
      group.scale.setScalar(scale)
      group.position.set(rightX, layout.surfaceY - .98 * scale, z)
      group.updateMatrixWorld()
      bounds.setFromObject(body)
    },
  }
}
