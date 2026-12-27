import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AquariumScene } from '../components/AquariumScene'
import { useAuth } from '../lib/useAuth'
import { useServices } from '../lib/useServices'
import { coralViewDistance, createCoralPreview, type CoralMeasurements } from '../rendering/scene/coral-preview'
import '../styles/coral-preview.css'

export const Route = createFileRoute('/test-coral')({
  component: ProceduralCoralTestPage,
})

type ViewMode = 'split' | 'turntable' | 'tank'

type PreviewStatus = { state: 'loading' } | { state: 'ready'; data: CoralMeasurements } | { state: 'error'; message: string }

function ProceduralCoralTestPage() {
  const { authStatus, authLoaded } = useAuth()
  const { services, isLoaded } = useServices(authStatus.canEdit)
  const [viewMode, setViewMode] = useState<ViewMode>('split')
  const [lightingPreset, setLightingPreset] = useState<'tutorial-studio' | 'reef-actinic'>('tutorial-studio')
  const [autoRotate, setAutoRotate] = useState(true)
  const [wireframe, setWireframe] = useState(false)
  const [pausedTank, setPausedTank] = useState(false)
  const [preview, setPreview] = useState<PreviewStatus>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const showStudio = viewMode !== 'tank'

  const studioCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const controlsRef = useRef({ lightingPreset, autoRotate, wireframe })
  controlsRef.current = { lightingPreset, autoRotate, wireframe }

  useEffect(() => {
    const canvas = studioCanvasRef.current
    if (!canvas || !showStudio) return

    let disposed = false
    function showFailure(error: unknown) {
      if (!disposed) setPreview({ state: 'error', message: error instanceof Error ? error.message : String(error) })
    }
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    } catch (error) {
      showFailure(error)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap

    const scene = new THREE.Scene()
    const background = new THREE.Color('#3b4e63')
    scene.background = background

    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 50)
    camera.position.set(0, 0.65, 3.1)

    const orbit = new OrbitControls(camera, canvas)
    orbit.enableDamping = true
    orbit.target.set(0, 0, 0)

    // Studio Lighting matching the YouTube tutorial:
    // 1. Bright blue circular key light on left (Strength 100 equivalent)
    const blueKeyLight = new THREE.DirectionalLight('#3b9eff', 3.4)
    blueKeyLight.position.set(-4.2, 3.2, 2.8)
    blueKeyLight.castShadow = true
    scene.add(blueKeyLight)

    // 2. Tall warm yellow rim light on opposite side (Strength 50 equivalent)
    const warmRimLight = new THREE.DirectionalLight('#fff0c7', 2.4)
    warmRimLight.position.set(4.0, 1.8, 1.6)
    scene.add(warmRimLight)

    // 3. Blue bounce reflection from underneath + ambient world fill
    const bounceHemi = new THREE.HemisphereLight('#8cb8db', '#1461d8', 1.35)
    scene.add(bounceHemi)

    const bouncePoint = new THREE.PointLight('#1461d8', 2.2, 6.0)
    bouncePoint.position.set(0, -1.55, 0.4)
    scene.add(bouncePoint)

    const coralGroup = new THREE.Group()
    scene.add(coralGroup)

    const specimen = createCoralPreview(coralGroup)
    let materials: THREE.MeshStandardMaterial[] = []
    let radius = 0, fittedDistance = 0
    new GLTFLoader().load(
      '/test-assets/procedural-coral-rock.glb',
      model => {
        try {
          const result = specimen.receive(model)
          if (!result) return
          radius = result.radius
          materials = result.materials
          resize()
          setPreview({ state: 'ready', data: result.measurements })
        } catch (error) {
          showFailure(error)
        }
      },
      undefined,
      showFailure,
    )

    function resize() {
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      renderer.setSize(rect.width, rect.height, false)
      camera.aspect = rect.width / rect.height
      camera.updateProjectionMatrix()
      if (radius) {
        const fit = coralViewDistance(radius, camera.aspect, camera.fov)
        // Preserve the orbit, pan and relative zoom when the grid changes.
        const prior = fittedDistance || camera.position.distanceTo(orbit.target)
        camera.position.sub(orbit.target).multiplyScalar(fit / prior).add(orbit.target)
        fittedDistance = fit
      }
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    let last = performance.now()
    let previousPreset: typeof lightingPreset | undefined
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const { lightingPreset: preset, autoRotate: rotate, wireframe: wf } = controlsRef.current
      if (preset !== previousPreset) {
        previousPreset = preset
        if (preset === 'tutorial-studio') {
          background.set('#42566e')
          blueKeyLight.color.set('#3b9eff')
          blueKeyLight.intensity = 3.4
          warmRimLight.color.set('#fff0c7')
          warmRimLight.intensity = 2.4
          bounceHemi.color.set('#8cb8db')
          bounceHemi.groundColor.set('#1461d8')
        } else {
          background.set('#061a36')
          blueKeyLight.color.set('#2e6be6')
          blueKeyLight.intensity = 3.8
          warmRimLight.color.set('#eef6ff')
          warmRimLight.intensity = 2.1
          bounceHemi.color.set('#3b78b8')
          bounceHemi.groundColor.set('#081b38')
        }
      }
      for (const material of materials) material.wireframe = wf

      if (rotate) {
        coralGroup.rotation.y += dt * 0.42
      }
      orbit.update()
      renderer.render(scene, camera)
    })

    return () => {
      disposed = true
      ro.disconnect()
      renderer.setAnimationLoop(null)
      orbit.dispose()
      specimen.dispose()
      blueKeyLight.shadow.dispose()
      renderer.dispose()
    }
  }, [showStudio, attempt])

  return (
    <div
      className="coral-preview"
      style={{
        minHeight: '100vh',
        background: '#081826',
        color: '#e6f1f8',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 20px',
          background: 'rgba(6, 20, 34, 0.92)',
          borderBottom: '1px solid rgba(110, 175, 225, 0.24)',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '3px 8px',
                borderRadius: '999px',
                background: 'rgba(46, 155, 255, 0.2)',
                color: '#7cc4ff',
                border: '1px solid rgba(124, 196, 255, 0.35)',
              }}
            >
              Asset preview
            </span>
            <h1 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
              Procedural coral rock
            </h1>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#9ec0d8' }}>
            Compare the interactive mesh with its Blender render and the live aquarium.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <div
            role="group"
            aria-label="Test view mode"
            style={{
              display: 'inline-flex',
              maxWidth: '100%',
              background: '#0d2438',
              padding: '3px',
              borderRadius: '8px',
              border: '1px solid rgba(124, 196, 255, 0.22)',
            }}
          >
            {(
              [
                ['split', 'Compare all'],
                ['turntable', 'Model and render'],
                ['tank', 'Tank only'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => {
                  if (mode === 'tank') setPreview({ state: 'loading' })
                  setViewMode(mode)
                }}
                style={{
                  padding: '6px 11px',
                  fontSize: '13px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  background: viewMode === mode ? '#1e6fb8' : 'transparent',
                  color: viewMode === mode ? '#ffffff' : '#a9c7df',
                  fontWeight: viewMode === mode ? 600 : 400,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <Link
            to="/"
            style={{
              padding: '7px 12px',
              fontSize: '13px',
              borderRadius: '8px',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#d8ecff',
              textDecoration: 'none',
              border: '1px solid rgba(255, 255, 255, 0.16)',
            }}
          >
            Back to aquarium
          </Link>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))',
          gap: '14px',
          padding: '14px',
        }}
      >
        {showStudio && (
          <section
            aria-label="Three.js Interactive 3D Coral Rock GLB Turntable"
            style={{
              background: '#0c2033',
              borderRadius: '12px',
              border: '1px solid rgba(124, 196, 255, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid rgba(124, 196, 255, 0.14)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div>
                <strong style={{ fontSize: '14px' }}>Interactive GLB</strong>
                <span style={{ display: 'block', fontSize: '12px', color: '#8fb4d0' }}>
                  {preview.state === 'ready' ? preview.data.maps.join(' · ') || 'Untextured mesh' : 'Procedural coral rock'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  aria-label={lightingPreset === 'tutorial-studio' ? 'Lighting, studio' : 'Lighting, actinic 14,000 K'}
                  onClick={() =>
                    setLightingPreset((p) => (p === 'tutorial-studio' ? 'reef-actinic' : 'tutorial-studio'))
                  }
                  style={{
                    padding: '5px 9px',
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(124, 196, 255, 0.3)',
                    background: '#13324d',
                    color: '#e6f1f8',
                    cursor: 'pointer',
                  }}
                >
                  {lightingPreset === 'tutorial-studio' ? 'Studio light' : 'Actinic light'}
                </button>
                <button
                  type="button"
                  aria-pressed={autoRotate}
                  onClick={() => setAutoRotate((r) => !r)}
                  style={{
                    padding: '5px 9px',
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(124, 196, 255, 0.3)',
                    background: autoRotate ? '#1b578c' : '#13324d',
                    color: '#e6f1f8',
                    cursor: 'pointer',
                  }}
                >
                  Auto-rotate
                </button>
                <button
                  type="button"
                  aria-pressed={wireframe}
                  onClick={() => setWireframe((w) => !w)}
                  style={{
                    padding: '5px 9px',
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(124, 196, 255, 0.3)',
                    background: wireframe ? '#1b578c' : '#13324d',
                    color: '#e6f1f8',
                    cursor: 'pointer',
                  }}
                >
                  Wireframe
                </button>
              </div>
            </div>

            <div style={{ position: 'relative', flex: 1, minHeight: '360px' }}>
              <canvas
                ref={studioCanvasRef}
                aria-label="Interactive 3D Procedural Coral Rock"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
              />
            </div>
            <div className="coral-preview-status" role="status">
              {preview.state === 'error' ? (
                <>
                  <strong style={{ color: '#ffd166' }}>Preview unavailable. {preview.message}</strong>
                  <button type="button" onClick={() => {
                    setPreview({ state: 'loading' })
                    setAttempt(value => value + 1)
                  }}>Reload model</button>
                </>
              ) : preview.state === 'ready' ? (
                <>
                  <strong style={{ color: '#6be6a8' }}>GLB ready · Drag to orbit, scroll to zoom</strong>
                  <span>
                    {preview.data.vertices.toLocaleString()} vertices · {preview.data.triangles.toLocaleString()} triangles ·{' '}
                    {preview.data.dimensionsM.join(' × ')} m
                  </span>
                </>
              ) : 'Loading GLB…'}
            </div>
          </section>
        )}

        {showStudio && (
          <section
            aria-label="Blender Cycles Adaptive Displacement Reference & Node Specifications"
            style={{
              background: '#0c2033',
              borderRadius: '12px',
              border: '1px solid rgba(124, 196, 255, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid rgba(124, 196, 255, 0.14)',
              }}
            >
              <strong style={{ fontSize: '14px' }}>
                Blender 5.2 Cycles Adaptive Displacement Render
              </strong>
              <span style={{ display: 'block', fontSize: '12px', color: '#8fb4d0' }}>
                Dicing scale 5.0 · Filmic, very high contrast · Displacement and bump
              </span>
            </div>

            <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
              <img
                src="/test-assets/procedural-coral-rock-cycles.png"
                alt="Blender Cycles Adaptive Displacement Render of Procedural Coral Rock"
                style={{
                  width: '100%',
                  borderRadius: '8px',
                  border: '1px solid rgba(124, 196, 255, 0.24)',
                  display: 'block',
                }}
              />

              <div
                style={{
                  fontSize: '12px',
                  lineHeight: 1.5,
                  background: 'rgba(6, 17, 28, 0.65)',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(124, 196, 255, 0.15)',
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: '6px', color: '#a8d8ff' }}>
                  Procedural coral rock shader
                </div>
                <ul className="coral-shader" style={{ margin: 0, paddingLeft: '18px', color: '#cbe0f0' }}>
                  <li>
                    <strong>Pore mask</strong> <code>Texture Coordinate (Object)</code> → <code>Noise (Scale 15, Detail 15, Rough 0.5)</code> + <code>MixRGB (Linear Light, Fac 0.010)</code> → <code>Voronoi (3D, Smooth F1, Euclidean, Scale 14, Smoothness 0.200)</code> → <code>ColorRamp (#303030 @ 0.0, #FFFFFF @ 0.535)</code>
                  </li>
                  <li>
                    <strong>Macro variation and displacement</strong> <code>Noise (Scale 2, Detail 15, Rough 0.5)</code> → <code>ColorRamp (0.353..0.561)</code> → <code>MixRGB (Fac=Macro, Color1=VoronoiRamp, Color2=#000000)</code> → <code>Displacement (Midlevel 0.500, Scale 0.140)</code>
                  </li>
                  <li>
                    <strong>Chained bump maps</strong> <code>Bump 1 (Strength 0.400, Height=VoronoiRamp)</code> → <code>Bump 2 (Strength 0.300, Height=Noise15.Fac)</code> → <code>Principled BSDF (Normal)</code>
                  </li>
                  <li>
                    <strong>Roughness and base color</strong> <code>ColorRamp (#404040..#FFFFFF)</code> on <code>Noise15.Fac</code><br /><code>Noise (Scale 8, Detail 15)</code> → <code>ColorRamp (0.208=#31140B, 0.530=#8A5D40, 0.938=#BF9B7C)</code>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        )}

        {(viewMode === 'split' || viewMode === 'tank') && (
          <section
            aria-label="Live aquarium and coral reference"
            style={{
              background: '#0c2033',
              borderRadius: '12px',
              border: '1px solid rgba(124, 196, 255, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              minHeight: viewMode === 'tank' ? '78vh' : '420px',
            }}
          >
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid rgba(124, 196, 255, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div>
                <strong style={{ fontSize: '14px' }}>Live aquarium</strong>
                <span style={{ display: 'block', fontSize: '12px', color: '#8fb4d0' }}>
                  Use the tank as a reference for scale and lighting.
                </span>
              </div>
                <button
                  type="button"
                  onClick={() => setPausedTank((p) => !p)}
                style={{
                    whiteSpace: 'nowrap',
                  padding: '5px 10px',
                  fontSize: '12px',
                  borderRadius: '6px',
                  border: '1px solid rgba(124, 196, 255, 0.3)',
                  background: '#13324d',
                  color: '#e6f1f8',
                  cursor: 'pointer',
                }}
              >
                {pausedTank ? 'Resume Tank' : 'Pause Tank'}
              </button>
            </div>

            <div className="coral-preview-tank">
              <AquariumScene
                services={services}
                paused={pausedTank}
                thermometerPlacement="hidden"
                configurationReady={authLoaded && (!authStatus.canEdit || isLoaded)}
              />
            </div>
            <div className="coral-preview-reference">
              <img src="/test-assets/procedural-coral-rock-cycles.png" alt="" width={68} height={52} />
              <div>
                <strong>Coral rock reference</strong>
                <div>The specimen is still separate from the aquarium.</div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
