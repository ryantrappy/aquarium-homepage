import * as THREE from 'three'
import { glassEnclosureLayout } from './glass-enclosure'
import { SURFACE_WAVE_GLSL } from './surface-waves'
import { SUN_DIRECTION } from './underwater-optics'

const WATER_SURFACE_WIDTH_SEGMENTS = 96
const WATER_SURFACE_DEPTH_SEGMENTS = 48
export const WATER_TO_AIR_ETA = 1.3333333
const WATER_TO_AIR_CRITICAL_COSINE = Math.sqrt(1 - 1 / WATER_TO_AIR_ETA ** 2)
export const TIR_RADIANCE_PROXY_DEPTH = 0.9
export const TIR_RADIANCE_PROXY_MAX_TRAVEL = 2.4
export const TIR_CORAL_REAR_START_OFFSET = 3.8
export const TIR_CORAL_REAR_END_OFFSET = 5.6
export const TIR_CORAL_GRAZING_NOV_START = 0.52
export const TIR_CORAL_GRAZING_NOV_END = 0.76

/** Fraction of analytic/captured reef color used for a TIR reflection. */
export function evaluateTirCoralRadianceWeight(worldZ: number, noV: number, backZ: number): number {
  if (![worldZ, noV, backZ].every(Number.isFinite)) return 0
  const rearMidWeight = 1 - THREE.MathUtils.smoothstep(
    worldZ,
    backZ + TIR_CORAL_REAR_START_OFFSET,
    backZ + TIR_CORAL_REAR_END_OFFSET,
  )
  const grazingWeight = 1 - THREE.MathUtils.smoothstep(noV, TIR_CORAL_GRAZING_NOV_START, TIR_CORAL_GRAZING_NOV_END)
  return rearMidWeight * grazingWeight
}

type WaterSurfaceLayout = ReturnType<typeof glassEnclosureLayout>

type WaterSurfaceUniforms = {
  uTime: { value: number }
  uRadianceProbe: { value: THREE.CubeTexture | null }
  uUseRadianceProbe: { value: number }
  uKeyLightDirection: { value: THREE.Vector3 }
  uFrontZ: { value: number }
  uBackZ: { value: number }
  uHalfWidth: { value: number }
}

/** GLSL `refract(I, N, eta)` reference; normalizes finite nonzero inputs. */
export function evaluateWaterToAirRefraction(
  incident: THREE.Vector3,
  normal: THREE.Vector3,
): THREE.Vector3 | undefined {
  if (![incident.x, incident.y, incident.z, normal.x, normal.y, normal.z].every(Number.isFinite)
    || incident.lengthSq() < 1e-12 || normal.lengthSq() < 1e-12) return undefined
  const unitIncident = incident.clone().normalize()
  const unitNormal = normal.clone().normalize()
  const cosine = unitNormal.dot(unitIncident)
  const k = 1 - WATER_TO_AIR_ETA * WATER_TO_AIR_ETA * (1 - cosine * cosine)
  if (k < 0) return undefined
  return unitIncident.multiplyScalar(WATER_TO_AIR_ETA)
    .addScaledVector(unitNormal, -(WATER_TO_AIR_ETA * cosine + Math.sqrt(k)))
}

/** Bounded proxy lookup point along a TIR-reflected view ray (legacy units). */
export function projectTirRadianceProbe(
  point: THREE.Vector2,
  reflectedRay: THREE.Vector3,
  layout: WaterSurfaceLayout,
): THREE.Vector2 {
  if (![point.x, point.y, reflectedRay.x, reflectedRay.y, reflectedRay.z,
    layout.halfWidth, layout.backZ, layout.frontZ].every(Number.isFinite)
    || reflectedRay.lengthSq() < 1e-12 || layout.halfWidth <= 0 || layout.backZ >= layout.frontZ) {
    throw new RangeError('TIR radiance probe requires finite point, ray, and layout bounds')
  }
  const ray = reflectedRay.clone().normalize()
  const travel = Math.min(
    TIR_RADIANCE_PROXY_DEPTH / Math.max(-ray.y, 0.2),
    TIR_RADIANCE_PROXY_MAX_TRAVEL,
  )
  const startX = THREE.MathUtils.clamp(point.x, -layout.halfWidth, layout.halfWidth)
  const startZ = THREE.MathUtils.clamp(point.y, layout.backZ, layout.frontZ)
  return new THREE.Vector2(
    startX + ray.x * travel,
    startZ + ray.z * travel,
  )
}

function geometryFor(layout: WaterSurfaceLayout): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(
    layout.halfWidth * 2,
    layout.frontZ - layout.backZ,
    WATER_SURFACE_WIDTH_SEGMENTS,
    WATER_SURFACE_DEPTH_SEGMENTS,
  )
}

export function createWaterSurface(initialLayout: WaterSurfaceLayout) {
  const uniforms: WaterSurfaceUniforms = {
    uTime: { value: 0 },
    uRadianceProbe: { value: null },
    uUseRadianceProbe: { value: 0 },
    uKeyLightDirection: { value: new THREE.Vector3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z) },
    uFrontZ: { value: initialLayout.frontZ },
    uBackZ: { value: initialLayout.backZ },
    uHalfWidth: { value: initialLayout.halfWidth },
  }
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uFrontZ;
      varying vec3 vSurfaceWorldPos;
      ${SURFACE_WAVE_GLSL}
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float frontCalm = 1.0 - smoothstep(uFrontZ - 0.64, uFrontZ, worldPos.z);
        vec3 displaced = position;
        // Local -z maps to world +y on this horizontal underside-facing plane.
        displaced.z -= surfaceWaveHeight(worldPos.xz, uTime) * 1.15 * frontCalm;
        vec4 displacedWorldPos = modelMatrix * vec4(displaced, 1.0);
        vSurfaceWorldPos = displacedWorldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * displacedWorldPos;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform samplerCube uRadianceProbe;
      uniform float uUseRadianceProbe;
      uniform vec3 uKeyLightDirection;
      uniform float uFrontZ;
      uniform float uBackZ;
      uniform float uHalfWidth;
      varying vec3 vSurfaceWorldPos;
      ${SURFACE_WAVE_GLSL}

      // Unresolved, phase-coherent capillary height gradients in legacy scene
      // units. fwidth(phase) suppresses frequencies below the pixel footprint;
      // world distance alone would erase visible detail along the rear waterline.
      vec2 screenFilteredMicrofacetSlope(vec2 p, float t) {
        const float k1 = 13.9626, w1 = 11.7020;
        const float k2 = 18.4800, w2 = 13.4670;
        const float k3 = 25.1327, w3 = 15.7070;
        const float k4 = 33.0694, w4 = 18.0140;
        vec2 microfacetCoord = vec2(p.x * 0.32, p.y);
        float macroHeight = surfaceWaveHeight(p, t);
        vec2 macroGradient = surfaceWaveSlope(p, t);
        float warp1 = 10.0, warp2 = -14.0, warp3 = 18.0, warp4 = -22.0;
        float phase1 = dot(microfacetCoord, vec2(1.0, 0.0)) * k1 - w1 * t + 0.4 + warp1 * macroHeight;
        float phase2 = dot(microfacetCoord, vec2(0.6, 0.8)) * k2 - w2 * t + 2.0 + warp2 * macroHeight;
        float phase3 = dot(microfacetCoord, vec2(-0.8, 0.6)) * k3 - w3 * t + 4.1 + warp3 * macroHeight;
        float phase4 = dot(microfacetCoord, vec2(0.0, 1.0)) * k4 - w4 * t + 5.2 + warp4 * macroHeight;
        // These are the analytic gradients of the warped height phases, so
        // each microfacet remains an integrable height-field normal.
        vec2 phaseGradient1 = k1 * vec2(0.32, 0.0) + warp1 * macroGradient;
        vec2 phaseGradient2 = k2 * vec2(0.6 * 0.32, 0.8) + warp2 * macroGradient;
        vec2 phaseGradient3 = k3 * vec2(-0.8 * 0.32, 0.6) + warp3 * macroGradient;
        vec2 phaseGradient4 = k4 * vec2(0.0, 1.0) + warp4 * macroGradient;
        float fade1 = 1.0 - smoothstep(1.0, 2.4, fwidth(phase1));
        float fade2 = 1.0 - smoothstep(1.0, 2.4, fwidth(phase2));
        float fade3 = 1.0 - smoothstep(1.0, 2.4, fwidth(phase3));
        float fade4 = 1.0 - smoothstep(1.0, 2.4, fwidth(phase4));
        vec2 slope = vec2(0.0);
        slope += 0.0035 * cos(phase1) * phaseGradient1 * fade1;
        slope += 0.0028 * cos(phase2) * phaseGradient2 * fade2;
        slope += 0.0019 * cos(phase3) * phaseGradient3 * fade3;
        slope += 0.0012 * cos(phase4) * phaseGradient4 * fade4;
        return slope;
      }

      vec3 lateralRadianceRow(vec3 left, vec3 center, vec3 right, float x01) {
        if (x01 < 0.5) return mix(left, center, smoothstep(0.0, 0.5, x01));
        return mix(center, right, smoothstep(0.5, 1.0, x01));
      }

      void main() {
        vec2 p = vSurfaceWorldPos.xz;
        float distToCam = length(cameraPosition - vSurfaceWorldPos);

        // Boost canonical macro slopes and filter capillary detail before it aliases at distance.
        float detailFade = 1.0 - smoothstep(5.5, 15.5, distToCam);
        vec2 macroSlope = surfaceWaveSlope(p, uTime) * 2.6 * mix(0.28, 1.0, detailFade);
        vec2 ripSlope = screenFilteredMicrofacetSlope(p, uTime);
        vec2 totalSlope = macroSlope + ripSlope;

        // The underside normal points down into the aquarium water column.
        vec3 N = normalize(vec3(totalSlope.x, -1.0, totalSlope.y));
        vec3 V = normalize(cameraPosition - vSurfaceWorldPos);
        float NoV = clamp(dot(N, V), 0.0, 1.0);

        // Reverse-trace the view through water to air. The .53/.76 transition
        // is unchanged, but no fixture energy is used when GLSL refract reports TIR.
        vec3 transmittedRay = refract(-V, N, ${WATER_TO_AIR_ETA.toFixed(7)});
        float transmittedRayLength = length(transmittedRay);
        float refractionValid = step(0.0001, transmittedRayLength);
        vec3 safeTransmittedRay = transmittedRay / max(transmittedRayLength, 0.0001);

        // A softened transition centered around the underwater critical-angle cosine (~0.66).
        float focus = surfaceWaveFocus(p, uTime);
        float snellWindow = smoothstep(0.53, 0.76, NoV + max(focus, 0.0) * 0.07);
        // GLSL refract jumps from a zero vector to a grazing ray at the
        // critical angle. Ramp in its contribution rather than its length.
        float criticalFade = smoothstep(${WATER_TO_AIR_CRITICAL_COSINE.toFixed(7)},
          ${(WATER_TO_AIR_CRITICAL_COSINE + 0.065).toFixed(7)}, NoV);
        float transmissionWindow = snellWindow * refractionValid * criticalFade;
        float tirFactor = 1.0 - transmissionWindow;

        // TIR returns radiance from within the tank. Project that ray a bounded
        // distance into an analytic broad reef-palette field; this is a visual
        // proxy, not a ray hit against coral or habitat geometry.
        vec3 reflectedRay = normalize(reflect(-V, N));
        float proxyTravel = min(${TIR_RADIANCE_PROXY_DEPTH.toFixed(3)} / max(-reflectedRay.y, 0.2), ${TIR_RADIANCE_PROXY_MAX_TRAVEL.toFixed(3)});
        vec2 proxyPoint = p + reflectedRay.xz * proxyTravel;
        float proxyHalfWidth = uHalfWidth + ${TIR_RADIANCE_PROXY_MAX_TRAVEL.toFixed(3)};
        float lateral = clamp((proxyPoint.x + proxyHalfWidth) / (2.0 * proxyHalfWidth), 0.0, 1.0);
        vec3 deepRow = lateralRadianceRow(vec3(0.010, 0.048, 0.135), vec3(0.014, 0.068, 0.165), vec3(0.012, 0.048, 0.125), lateral);
        vec3 midRow = lateralRadianceRow(vec3(0.240, 0.380, 0.095), vec3(0.420, 0.175, 0.240), vec3(0.265, 0.115, 0.420), lateral);
        vec3 brightRow = lateralRadianceRow(vec3(0.420, 0.560, 0.110), vec3(0.540, 0.220, 0.360), vec3(0.360, 0.165, 0.540), lateral);
        float depth01 = clamp((proxyPoint.y - (uBackZ - ${TIR_RADIANCE_PROXY_MAX_TRAVEL.toFixed(3)}))
                           / (uBackZ + 3.6 - (uBackZ - ${TIR_RADIANCE_PROXY_MAX_TRAVEL.toFixed(3)})), 0.0, 1.0);
        vec3 proxyRadiance = depth01 < 0.5
          ? mix(deepRow, midRow, smoothstep(0.0, 0.5, depth01))
          : mix(midRow, brightRow, smoothstep(0.5, 1.0, depth01));
        vec3 analyticTirRadiance = mix(vec3(0.008, 0.038, 0.108), proxyRadiance, 0.94);
        // reflectedRay and CubeCamera faces share world axes. Render-target
        // cube samples are linear radiance; colorspace_fragment encodes once.
        vec3 capturedTirRadiance = textureCube(uRadianceProbe, reflectedRay).rgb;
        // Blend a steeper downward canopy lookup from the same zero-cost static
        // coral cube probe so reef corals below the arch shimmer inside surface ripples.
        vec3 coralCanopyRay = normalize(vec3(reflectedRay.x * 1.05, min(reflectedRay.y - 0.34, -0.26), reflectedRay.z * 0.68));
        vec3 capturedCanopy = textureCube(uRadianceProbe, coralCanopyRay).rgb;
        vec3 rawCaptured = mix(capturedTirRadiance, max(capturedTirRadiance, capturedCanopy * 1.28), 0.72);
        // Keep vivid coral reef hues (green torch, magenta SPS, orange LPS, blue clam) in TIR ripples.
        float capturedLuma = dot(rawCaptured, vec3(0.2126, 0.7152, 0.0722));
        vec3 reflectedCoral = clamp(mix(vec3(capturedLuma), rawCaptured, 1.48) * 1.24, 0.0, 1.65);
        vec3 tirRadianceSource = mix(analyticTirRadiance, reflectedCoral, uUseRadianceProbe);
        // Reef-colored reflection is limited to grazing views of rear/mid water.
        // Outside that region, TIR falls back to deep water. The offsets retain
        // full weight over the overview's visible rear strip while suppressing
        // coral color toward the front glass and at near-normal facets.
        float rearMidCoralWeight = 1.0 - smoothstep(
          uBackZ + ${TIR_CORAL_REAR_START_OFFSET.toFixed(2)},
          uBackZ + ${TIR_CORAL_REAR_END_OFFSET.toFixed(2)},
          p.y);
        float grazingCoralWeight = 1.0 - smoothstep(
          ${TIR_CORAL_GRAZING_NOV_START.toFixed(2)},
          ${TIR_CORAL_GRAZING_NOV_END.toFixed(2)},
          NoV);
        float tirCoralWeight = rearMidCoralWeight * grazingCoralWeight;
        // Rippled TIR breaks coral reflections into organic shimmering pools over deep sapphire water.
        float coralRippleMask = smoothstep(-0.14, 0.18, totalSlope.y + max(focus, 0.0) * 0.20);
        vec3 tirBase = mix(vec3(0.007, 0.052, 0.158), tirRadianceSource * 1.32, tirCoralWeight * (0.10 + 0.58 * coralRippleMask * coralRippleMask));

        // Trace the view ray back through the interface only when water-to-air
        // refraction is valid. Outside the tank is a dark indoor room lit only by
        // discrete overhead aquarium LED fixture clusters shining straight down.
        vec3 keyRay = normalize(uKeyLightDirection);
        vec3 rearPanelRay = normalize(vec3(0.0, 5.0, -4.0) - vSurfaceWorldPos);
        vec3 ledLeftRay = normalize(vec3(-2.35, 4.45, -1.65) - vSurfaceWorldPos);
        vec3 ledCenterRay = normalize(vec3(0.0, 4.55, -1.55) - vSurfaceWorldPos);
        vec3 ledRightRay = normalize(vec3(2.35, 4.45, -1.65) - vSurfaceWorldPos);
        float keyAlignment = max(dot(safeTransmittedRay, keyRay), 0.0) * refractionValid;
        float rearPanelAlignment = max(dot(safeTransmittedRay, rearPanelRay), 0.0) * refractionValid;
        float ledFixtureAlign = max(
          max(max(dot(safeTransmittedRay, ledLeftRay), 0.0), max(dot(safeTransmittedRay, ledCenterRay), 0.0)),
          max(dot(safeTransmittedRay, ledRightRay), 0.0)
        ) * refractionValid;
        float ledHalo = pow(ledFixtureAlign, 14.0) * 0.72 + pow(keyAlignment, 12.0) * 0.28;
        float ledCore = pow(ledFixtureAlign, 56.0) * 0.88 + pow(keyAlignment, 40.0) * 0.35 + pow(rearPanelAlignment, 28.0) * 0.16;
        float waveSparkle = smoothstep(0.28, 0.84, focus) * (0.16 + 0.84 * ledHalo);
        // Dark room ambient outside the tank + tight cyan-white / actinic LED pools directly under fixtures.
        vec3 transmitted = vec3(0.004, 0.020, 0.062)
                         + vec3(0.07, 0.30, 0.58) * (ledHalo * 0.62 + waveSparkle * 0.28)
                         + vec3(0.90, 0.98, 1.08) * ledCore * 1.45;

        vec3 col = mix(tirBase, transmitted, transmissionWindow);
        // Crisp overhead aquarium LED glints & actinic capillary micro-sparkles strictly on sharp wave crests
        // under the light bar (no broad swimming-pool daylight wash).
        float ledBandX = exp(-pow((p.x + 2.25) / 1.35, 2.0))
                       + exp(-pow(p.x / 1.55, 2.0))
                       + exp(-pow((p.x - 2.25) / 1.35, 2.0));
        float ledFootprint = clamp(ledBandX * 0.72 + 0.12, 0.12, 1.0);
        vec3 ledDownDir = normalize(vec3(0.06, 0.96, 0.24));
        vec3 crestHalf = normalize(V + ledDownDir);
        float microCrest = max(dot(-N, crestHalf), 0.0);
        // A strip of LEDs lights a narrow range of facet slopes. Integrate
        // across the pixel footprint so distant glints fade instead of
        // becoming white plates or flashing between neighboring pixels.
        float alignment = totalSlope.y - (0.09 + 0.05 * V.x * V.x);
        float facetWidth = 0.015 + 0.45 * fwidth(alignment);
        float slopeOffset = alignment / facetWidth;
        float glintCoverage = exp(-slopeOffset * slopeOffset) * (0.015 / facetWidth);
        float crestFocus = smoothstep(0.12, 0.77, focus + 2.5 * ripSlope.x);
        float crispRippleRing = glintCoverage * crestFocus * ledFootprint;
        float pinpointSparkle = pow(microCrest, 48.0) * smoothstep(0.05, 0.24, length(ripSlope) * 1.85 + max(focus, 0.0) * 0.22) * ledFootprint;
        float actinicRim = pow(smoothstep(0.14, 0.30, totalSlope.y + length(ripSlope) * 1.4), 2.6) * (0.30 + 0.70 * ledFootprint);
        col += vec3(0.16, 0.30, 0.74) * actinicRim * 0.18;
        col += vec3(0.39, 0.77, 1.08) * crispRippleRing * 1.65;
        col += vec3(0.98, 1.00, 1.08) * pinpointSparkle * 1.45;
        float troughCrease = 1.0 - smoothstep(0.02, 0.22, abs(totalSlope.y + 0.07));
        col = mix(col, vec3(0.004, 0.026, 0.095), troughCrease * tirFactor * 0.42);

        // Keep the meniscus fully inside the front-glass plane and side bounds.
        float frontClip = 1.0 - smoothstep(uFrontZ - 0.02, uFrontZ, p.y);
        float meniscusSides = 1.0 - smoothstep(uHalfWidth - 0.14, uHalfWidth, abs(p.x));
        float meniscusDistance = (p.y - (uFrontZ - 0.015)) / 0.018;
        float frontMeniscus = exp(-meniscusDistance * meniscusDistance) * meniscusSides;
        float clippedFrontMeniscus = frontMeniscus * frontClip;
        col = mix(col, vec3(0.45, 0.78, 0.98), clippedFrontMeniscus * 0.78);

        // Smooth quadratic rear waterline feather so the far-rear water ceiling blends seamlessly
        // into the deep sapphire rear backdrop in tall 402x874 portrait FOV (AQ-117).
        float rearBase = smoothstep(uBackZ, uBackZ + 2.15, p.y);
        float rearFade = rearBase * smoothstep(uBackZ + 0.15, uBackZ + 3.25, p.y);
        float sideFade = 1.0 - smoothstep(uHalfWidth - 0.12, uHalfWidth, abs(p.x));
        // Match the top of aquarium.ts's deep sapphire-marine rear-water backdrop gradient (cTop).
        col = mix(vec3(0.009, 0.067, 0.165), col, rearFade);

        float baseAlpha = mix(0.88, 0.82, transmissionWindow);
        float alpha = clamp(baseAlpha * rearFade * frontClip * sideFade + clippedFrontMeniscus * 0.88, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })

  const mesh = new THREE.Mesh(geometryFor(initialLayout), material)
  mesh.name = 'AquariumWaterSurface'
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(0, initialLayout.surfaceY, (initialLayout.frontZ + initialLayout.backZ) / 2)
  mesh.raycast = () => {}

  let currentLayout = initialLayout
  let disposed = false

  return {
    mesh,
    uniforms,
    updateTime(timeSeconds: number) {
      uniforms.uTime.value = Number.isFinite(timeSeconds) ? timeSeconds : 0
    },
    /** Borrows a linear scene-capture cube texture; ownership remains with its caller. */
    setRadianceProbe(texture: THREE.CubeTexture | null) {
      if (disposed) return
      uniforms.uRadianceProbe.value = texture
      uniforms.uUseRadianceProbe.value = texture === null ? 0 : 1
    },
    setLayout(layout: WaterSurfaceLayout) {
      if (disposed) return
      if (layout.halfWidth !== currentLayout.halfWidth
        || layout.frontZ !== currentLayout.frontZ
        || layout.backZ !== currentLayout.backZ) {
        const previousGeometry = mesh.geometry
        mesh.geometry = geometryFor(layout)
        previousGeometry.dispose()
      }
      uniforms.uFrontZ.value = layout.frontZ
      uniforms.uBackZ.value = layout.backZ
      uniforms.uHalfWidth.value = layout.halfWidth
      mesh.position.set(0, layout.surfaceY, (layout.frontZ + layout.backZ) / 2)
      currentLayout = layout
    },
    dispose() {
      if (disposed) return
      disposed = true
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}
