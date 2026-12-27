import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { formatTrafficRate, type NetworkPumpDisplay } from '../../lib/network-pump'
import type { glassEnclosureLayout } from './glass-enclosure'
import { DEFAULT_CAMERA_DISTANCE_M, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'

const TAU = 2 * Math.PI
const outletZ = 1.26
const spindleDepth = .49
const screenWidth = 1.02
const screenHeight = .46
const screenFace = .404
const intake = '#66e3f6'
const discharge = '#ffbb65'

// The head's local +Z axis runs along the jet (tank left). Local +X
// faces the viewer, with the rear pane at -spindleDepth.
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
  // The pad sits flush against the back glass. A sealed controller replaces
  // the rear half of the motor capsule, leaving the intake ribs open.
  add(new THREE.CylinderGeometry(.34, .34, .11, 48)
    .rotateZ(Math.PI / 2).translate(.055 - spindleDepth, 0, 0), rubber)
  add(new RoundedBoxGeometry(.79, .66, 1.16, 4, .135).translate(-.005, 0, 0), graphite)
  // A bevel around an actual opening keeps the lit surface recessed.
  const rim = (x: number, y: number, r: number) => new THREE.Shape()
    .moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r)
    .lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r)
    .lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y)
  const bezel = rim(screenWidth / 2 + .04, screenHeight / 2 + .04, .09)
  bezel.holes.push(rim(screenWidth / 2 + .008, screenHeight / 2 + .008, .052))
  add(new THREE.ExtrudeGeometry(bezel, {
    depth: .064, bevelThickness: .009, bevelSize: .009, bevelSegments: 3, curveSegments: 6,
  }).rotateY(Math.PI / 2).translate(screenFace - .055, 0, 0), graphite)
  add(new RoundedBoxGeometry(.104, screenHeight + .06, screenWidth + .06, 2, .04)
    .translate(screenFace - .055, 0, 0), rubber)
  disc(.386, .13, .505, graphite)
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
  const { reading, statusBadge, label } = display
  const { width, height } = ctx.canvas
  ctx.fillStyle = '#031218'
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'middle'
  if (!reading || reading.status !== 'fresh') {
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd299'
    ctx.font = 'bold 72px system-ui'
    ctx.fillText(statusBadge ?? 'Unavailable', width / 2, height * .3, width - 32)
    ctx.fillStyle = '#adcad6'
    ctx.font = '600 64px system-ui'
    const source = label.length > 14 ? label.slice(0, 13) + '…' : label
    ctx.fillText(source, width / 2, height * .73, width - 32)
    return
  }
  function rate(direction: string, color: string, value: number, y: number) {
    ctx.textAlign = 'left'
    ctx.fillStyle = color
    ctx.font = 'bold 92px system-ui'
    ctx.fillText(direction, 10, y)
    ctx.textAlign = 'right'
    ctx.font = 'bold 86px system-ui'
    ctx.fillText(formatTrafficRate(value), width - 16, y, width - 114)
  }
  rate('↓', intake, reading.ingressBytesPerSecond, height * .26)
  rate('↑', discharge, reading.egressBytesPerSecond, height * .75)
  if (statusBadge === 'Paused') {
    ctx.fillStyle = '#def2ff'
    ctx.fillRect(34, height / 2 - 16, 10, 32)
    ctx.fillRect(54, height / 2 - 16, 10, 32)
  }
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
  canvas.width = 510
  canvas.height = 230
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenWidth, screenHeight), new THREE.MeshBasicMaterial({ map: texture }))
  screen.name = 'PowerheadDisplay'
  screen.rotation.y = Math.PI / 2
  screen.position.x = screenFace
  const body = housing()
  const head = new THREE.Group()
  head.name = 'Powerhead'
  head.rotation.y = -Math.PI / 2
  head.position.z = spindleDepth
  head.add(body, rotor, inlet.mesh, outlet.mesh, screen)
  group.add(head)
  const bounds = new THREE.Box3()
  const clip = new THREE.Matrix4()
  const projected = new THREE.Box3()
  let display: NetworkPumpDisplay | undefined
  let inspecting = false
  function inspect(show: boolean) {
    // Inspection only raises the backlight. The display never leaves the casing.
    if (inspecting === show) return false
    inspecting = show
    screen.material.color.setScalar(inspecting ? 2 : 1)
    return true
  }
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
    inspect,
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
    setDisplay(next: NetworkPumpDisplay | undefined) {
      group.visible = Boolean(next)
      display = next
      if (!next) {
        inspect(false)
        return
      }
      drawScreen(ctx, next)
      texture.needsUpdate = true
      advance(0)
    },
    setLayout(layout: ReturnType<typeof glassEnclosureLayout>, aspect: number, height: number) {
      // Position the pad on the rear pane once per layout. Use the overview
      // frustum at the instrument face so the digits stay clear of the edge.
      const scale = .67 * THREE.MathUtils.clamp(790 / height, 1, 1.65)
      const faceZ = layout.backZ + (spindleDepth + screenFace) * scale
      const halfSpan = (DEFAULT_CAMERA_DISTANCE_M - faceZ) * Math.tan(OVERVIEW_CAMERA_FOV_DEGREES * Math.PI / 360) * aspect
      const x = Math.min(layout.halfWidth, halfSpan) - 1.68 * scale
      group.scale.setScalar(scale)
      group.position.set(x, layout.surfaceY - 1.42 * scale, layout.backZ)
      group.updateMatrixWorld()
      bounds.setFromObject(body)
    },
  }
}
