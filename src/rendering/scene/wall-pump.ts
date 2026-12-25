import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { formatTrafficRate, type NetworkPumpDisplay } from '../../lib/network-pump'
import type { glassEnclosureLayout } from './glass-enclosure'
import { DEFAULT_CAMERA_DISTANCE_M, OVERVIEW_CAMERA_FOV_DEGREES } from './camera-zoom'

const TAU = 2 * Math.PI
const mountDrop = .85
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
  const rubber = '#0b131b', graphite = '#263441', trim = '#647d87'
  function disc(radius: number, depth: number, z: number, color: string) {
    add(new THREE.CylinderGeometry(radius, radius, depth, 48).rotateX(Math.PI / 2).translate(0, 0, z), color)
  }
  function ring(radius: number, thickness: number, z: number, color: string) {
    add(new THREE.TorusGeometry(radius, thickness, 8, 56).translate(0, 0, z), color)
  }
  disc(.5, .09, .045, rubber)
  ring(.46, .033, .086, graphite)
  disc(.29, .2, .17, graphite)
  disc(.425, .11, .28, graphite)
  ring(.416, .024, .32, trim)
  disc(.365, .15, .39, rubber)
  // The open slots let the intake and the spinning vanes show through.
  for (let i = 0; i < 28; i++) {
    add(new THREE.BoxGeometry(.043, .042, .29).translate(0, .423, .465).rotateZ(i * TAU / 28), graphite)
  }
  ring(.42, .041, .605, graphite)
  ring(.396, .012, .64, trim)
  ring(.295, .012, .65, graphite)
  ring(.18, .012, .65, graphite)
  for (let i = 0; i < 7; i++) {
    add(new THREE.BoxGeometry(.024, .358, .026).translate(0, .235, .65).rotateZ(i * TAU / 7), graphite)
  }
  disc(.089, .05, .65, graphite)
  ring(.073, .008, .676, trim)
  disc(.026, .012, .677, '#59bac3')

  // Captive cable, strain relief and the controller clipped under the motor.
  add(new THREE.CylinderGeometry(.022, .022, mountDrop - .5, 10).translate(0, (mountDrop + .5) / 2, .05), rubber)
  add(new THREE.CylinderGeometry(.046, .068, .14, 12).translate(0, .51, .075), graphite)
  add(new RoundedBoxGeometry(.42, .36, .13, 2, .03).translate(0, -.49, .075), rubber)
  add(new RoundedBoxGeometry(1.59, .75, .18, 3, .08).translate(0, -.93, .1), graphite)
  add(new RoundedBoxGeometry(1.51, .67, .04, 2, .018).translate(0, -.93, .189), rubber)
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
  vane.rotateX(-.26)
  const geometry = mergeGeometries(Array.from({ length: 5 }, (_, i) => vane.clone().rotateZ(i * TAU / 5)))
  const rotor = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: '#8cb7be', metalness: .45, roughness: .32, envMapIntensity: .66,
  }))
  rotor.position.z = .555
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
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, .7), 1.5)
  const matrix = new THREE.Matrix4()
  let phase = 0
  function advance(dt: number, duration: number) {
    mesh.visible = duration > 0
    if (!mesh.visible) return
    phase = (phase + dt / duration) % 1
    for (let i = 0; i < mesh.count; i++) {
      const t = (phase + i / mesh.count) % 1
      const lane = i % 3 - 1
      const size = .014 * Math.sin(Math.PI * t)
      if (incoming) {
        matrix.makeScale(size, size * 2, size)
        matrix.setPosition(-.13 + .15 * lane - .18 * (1 - t) ** 2, .36 + .44 * (1 - t), .43)
      } else {
        matrix.makeScale(size * 2.6, size, size)
        matrix.setPosition(-.08 - t * 1.32, (.11 + .17 * t) * lane - .1 * t, .7 + t * .45)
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
  screen.position.set(0, -.93, .211)
  const body = housing()
  group.add(body, rotor, screen, inlet.mesh, outlet.mesh)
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
    group, screen, advance,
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
      if (!next) return
      drawScreen(ctx, next)
      texture.needsUpdate = true
      advance(0)
    },
    setLayout(layout: ReturnType<typeof glassEnclosureLayout>, aspect: number, height: number) {
      // Use only the overview frustum. A dolly or pan must leave the mount fixed.
      const scale = THREE.MathUtils.clamp(750 / height, 1, 1.65)
      const halfSpan = (DEFAULT_CAMERA_DISTANCE_M - layout.backZ) * Math.tan(OVERVIEW_CAMERA_FOV_DEGREES * Math.PI / 360) * aspect
      group.scale.set(scale, scale, 1)
      group.position.set(Math.min(halfSpan, layout.halfWidth) - 1.4 * scale, layout.surfaceY - mountDrop * scale, layout.backZ)
      group.updateMatrixWorld()
      // Reserve the solid equipment for captions, leaving fish and their links free to pass in front.
      bounds.setFromObject(body)
      bounds.max.y = group.position.y + .5 * scale
    },
  }
}
