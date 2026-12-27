import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  evaluateLighthillFlexParams,
  evaluateMouthArticulationBL,
  evaluateOperculumArticulationBL,
} from './fish-body-flex'
import {
  bindFishFlexToModel,
  CLOWNFISH_ORANGE,
  classifyFishMaterialPartRole,
  evaluateFishFlexVertex,
  patchFishFlexShader,
  SPECIES_OPTICAL_PROFILES,
  updateFishFlex,
  upgradeFishMaterialForPhotorealism,
  type FishFlexUniforms,
} from './fish-flex-material'
import { SPECIES_LOCOMOTION_SIGNATURES } from './species-locomotion-extensions'

function makeSkinnedFish(): { root: THREE.Group; mesh: THREE.SkinnedMesh; material: THREE.MeshStandardMaterial } {
  // Minimal skinned fish: long axis Z (snout +Z → tail −Z), lateral X.
  const geometry = new THREE.BoxGeometry(0.4, 0.6, 2)
  const material = new THREE.MeshStandardMaterial({ color: '#ff8800' })
  const mesh = new THREE.SkinnedMesh(geometry, material)
  const bones: THREE.Bone[] = []
  let parent: THREE.Object3D = mesh
  for (let i = 0; i < 6; i++) {
    const bone = new THREE.Bone()
    bone.name = `spine_${i}`
    bone.position.set(0, i === 0 ? 0 : 0.3, i === 0 ? 1 : 0)
    parent.add(bone)
    bones.push(bone)
    parent = bone
  }
  const skeleton = new THREE.Skeleton(bones)
  mesh.add(bones[0])
  mesh.bind(skeleton)
  const root = new THREE.Group()
  root.add(mesh)
  return { root, mesh, material }
}

const swimInput = {
  speedNorm: 1,
  state: 'swim' as const,
  maneuverStage: 'none' as const,
  startleSeconds: 0,
}

describe('fish flex material (AQ-12 / AQ-49 / AQ-74)', () => {
  it('softens the yellow tang scale grid and preserves tangent handedness without changing shared maps', () => {
    const source = new THREE.MeshStandardMaterial({ normalMap: new THREE.Texture() })
    source.normalScale.set(0.72, -0.72)
    const tang = upgradeFishMaterialForPhotorealism(source, 'yellow-tang')
    expect(tang.normalScale.x).toBeCloseTo(0.1584)
    expect(tang.normalScale.y).toBeCloseTo(-0.1584)
    expect(tang.clearcoatNormalScale.y).toBeCloseTo(-0.1188)
    expect(tang.clearcoatNormalMap).toBe(source.normalMap)
    expect(source.normalScale.toArray()).toEqual([0.72, -0.72])
    expect(upgradeFishMaterialForPhotorealism(source, 'firefish').normalScale).toEqual(source.normalScale)
  })

  it('keeps shadows on the body while excluding the translucent pectoral mesh', () => {
    const { root, mesh } = makeSkinnedFish()
    const fin = makeSkinnedFish()
    fin.material.name = 'pectoral_fin'
    fin.material.transparent = true
    root.add(fin.root)
    mesh.castShadow = fin.mesh.castShadow = true
    const binding = bindFishFlexToModel(root, 'firefish', 42)!
    expect(mesh.castShadow).toBe(true)
    expect(fin.mesh.castShadow).toBe(false)
    binding.dispose()
  })

  it('projects the live GPU wave, fin, gill and mouth offsets on CPU, including stopped/disposed bindings', () => {
    const {root,mesh}=makeSkinnedFish(), binding=bindFishFlexToModel(root,'ocellaris-clownfish',42)!
    updateFishFlex(binding,'ocellaris-clownfish',swimInput,1,false)
    const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,uniforms:{}}
    ;(mesh.material as THREE.MeshStandardMaterial).onBeforeCompile(shader as never,undefined as never)
    const u=shader.uniforms as FishFlexUniforms
    // Independently chosen phases isolate the lateral, gill and mouth terms.
    u.uFlexTime.value=0;u.uFlexPhase.value=Math.PI;u.uFlexFrequencyHz.value=1;u.uFlexWaveNumber.value=Math.PI
    u.uFlexTailAmplitude.value=.2;u.uFlexFinRippleAmp.value=.03;u.uFlexGillAmplitude.value=.04;u.uFlexMouthAmplitude.value=.05
    u.uFlexEnvelopeA.value=.1;u.uFlexEnvelopeP.value=2
    const tail=new THREE.Vector3(.1,.3,-1);binding.vertexDeformerFor(mesh)!(tail)
    expect(tail.x).toBeCloseTo(.07,9) // full fin mask, sin(2π−π/2)=-1
    const gill=new THREE.Vector3(.1,-.03,.58);binding.vertexDeformerFor(mesh)!(gill)
    const s=.21, wave=.2*(.1+.9*s*s)*Math.sin(Math.PI*s+Math.PI)
    expect(gill.x).toBeCloseTo(.1+wave+.02,9)
    const mouth=new THREE.Vector3(0,-.018,1);binding.vertexDeformerFor(mesh)!(mouth)
    expect(mouth.y).toBeCloseTo(-.068,9);expect(mouth.z).toBeCloseTo(1-.05*.35,9)
    const foreign=mouth.clone();expect(binding.vertexDeformerFor(new THREE.Mesh())).toBeUndefined();expect(foreign).toEqual(mouth)
    const stopped=mouth.clone();updateFishFlex(binding,'ocellaris-clownfish',swimInput,0,false)
    const first=stopped.clone();binding.vertexDeformerFor(mesh)!(first);const second=stopped.clone();binding.vertexDeformerFor(mesh)!(second);expect(first).toEqual(second)
    updateFishFlex(binding,'ocellaris-clownfish',swimInput,0,true)
    const reduced=mouth.clone();expect(binding.vertexDeformerFor(mesh)).toBeUndefined();expect(reduced).toEqual(mouth)
    binding.dispose();u.uFlexEnabled.value=1;const disposed=mouth.clone();expect(binding.vertexDeformerFor(mesh)).toBeUndefined();expect(disposed).toEqual(mouth)
    const disabled=mouth.clone();u.uFlexEnabled.value=0;evaluateFishFlexVertex(disabled,u);expect(disabled).toEqual(mouth)
  })
  it('injects the travelling-wave and buccal-opercular displacement after skinning, never before it', () => {
    const shader = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      uniforms: {},
    }
    const uniforms = {
      uFlexTime: { value: 0 },
      uFlexFrequencyHz: { value: 1.6 },
      uFlexWaveNumber: { value: 6.98 },
      uFlexTailAmplitude: { value: 0.1 },
      uFlexEnvelopeA: { value: 0.1 },
      uFlexEnvelopeP: { value: 2 },
      uFlexPhase: { value: 0.5 },
      uFlexSnoutZ: { value: 1 },
      uFlexTailZ: { value: -1 },
      uFlexBodyLength: { value: 2 },
      uFlexBodyHalfHeight: { value: 0.3 },
      uFlexFinRippleAmp: { value: 0 },
      uFlexGillAmplitude: { value: 0.004 },
      uFlexMouthAmplitude: { value: 0.003 },
      uFlexEnabled: { value: 1 },
    }
    expect(patchFishFlexShader(shader, uniforms)).toBe(true)
    expect(shader.vertexShader).toContain('uniform float uFlexTime;')
    expect(shader.vertexShader).toContain('uniform float uFlexGillAmplitude;')
    expect(shader.vertexShader).toContain('uniform float uFlexMouthAmplitude;')
    expect(shader.vertexShader).toContain('transformed.x += (flexWave + flexFin + flexGill) * uFlexEnabled;')
    expect(shader.vertexShader).toContain('transformed.y -= flexMouth * uFlexEnabled;')
    const skinningIndex = shader.vertexShader.indexOf('#include <skinning_vertex>')
    const displacementIndex = shader.vertexShader.indexOf('flexS = clamp((uFlexSnoutZ - transformed.z)')
    expect(skinningIndex).toBeGreaterThan(-1)
    expect(displacementIndex).toBeGreaterThan(skinningIndex)
    // The wave is lateral (X) and posterior-weighted; it never moves the snout laterally.
    expect(shader.vertexShader).toContain('uFlexSnoutZ - transformed.z')
  })

  it('preserves physical shading and separates thin, blended and glossy surfaces', () => {
    const source = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.8 })
    const fin = upgradeFishMaterialForPhotorealism(source, 'royal-gramma', 'fin')
    const eye = upgradeFishMaterialForPhotorealism(source, 'royal-gramma', 'eye')
    expect(fin.defines).toMatchObject({ PHYSICAL: '', FISH_FIN: 1 })
    expect(eye.defines).toMatchObject({ PHYSICAL: '', FISH_EYE: 1 })
    expect(fin.opacity).toBeCloseTo(0.624)
    const cardinalFin = upgradeFishMaterialForPhotorealism(source, 'banggai-cardinalfish', 'fin')
    expect(cardinalFin.defines?.CARDINAL_FIN).toBe(1)
    expect(cardinalFin.depthWrite).toBe(false)
    expect(cardinalFin.opacity).toBe(source.opacity)
    expect(upgradeFishMaterialForPhotorealism(source, 'banggai-cardinalfish', 'body').defines?.CARDINAL_FIN).toBeUndefined()
    expect(fin.depthWrite).toBe(false)
    expect(source.opacity).toBe(0.8)
    const shader = { ...THREE.ShaderLib.physical, uniforms: {} }
    const { root, mesh } = makeSkinnedFish()
    const flex = bindFishFlexToModel(root, 'blue-tang', 1)!
    const body = mesh.material as THREE.MeshPhysicalMaterial
    expect(body.transparent).toBe(false)
    expect(body.depthWrite).toBe(true)
    body.onBeforeCompile(shader as never, undefined as never)
    expect(shader.vertexShader).toContain('abs(position.x) / uFlexBodyLength')
    expect(shader.fragmentShader).toContain('membrane = vFinMembrane')
    expect(shader.fragmentShader).toContain('clearcoatSpecularDirect *= glint')
    flex.dispose()
  })

  it('grades only clownfish skin and fin pigment after sampling the albedo on WebGL', () => {
    const source = new THREE.MeshStandardMaterial()
    const body = upgradeFishMaterialForPhotorealism(source, 'ocellaris-clownfish')
    const fin = upgradeFishMaterialForPhotorealism(source, 'ocellaris-clownfish', 'fin')
    const eye = upgradeFishMaterialForPhotorealism(source, 'ocellaris-clownfish', 'eye')
    const sailfin = upgradeFishMaterialForPhotorealism(source, 'desjardins-sailfin-tang')
    expect(body.defines?.CLOWNFISH).toBe(1)
    expect(fin.defines?.CLOWNFISH).toBe(1)
    expect(eye.defines?.CLOWNFISH).toBeUndefined()
    expect(sailfin.defines?.CLOWNFISH).toBeUndefined()
    expect(source.defines?.CLOWNFISH).toBeUndefined()
    expect(CLOWNFISH_ORANGE.every(channel => channel > 0 && channel < 1)).toBe(true)
    expect(CLOWNFISH_ORANGE[0]).toBeGreaterThan(CLOWNFISH_ORANGE[1])
    const shader = { ...THREE.ShaderLib.physical, uniforms: {} }
    patchFishFlexShader(shader, {} as FishFlexUniforms)
    const grade = shader.fragmentShader.indexOf('#ifdef CLOWNFISH')
    expect(grade).toBeGreaterThan(shader.fragmentShader.indexOf('#include <map_fragment>'))
    expect(grade).toBeLessThan(shader.fragmentShader.indexOf('#include <lights_physical_fragment>'))
    expect(shader.fragmentShader).toContain('diffuseColor.r - diffuseColor.g')
    expect(shader.fragmentShader).toContain(`vec3(${CLOWNFISH_ORANGE.join(', ')})`)
  })

  it('leaves a shader without a skinning include unchanged', () => {
    const shader = { vertexShader: 'void main() {}', uniforms: {} }
    expect(patchFishFlexShader(shader, { uFlexTime: { value: 0 } } as never)).toBe(false)
    expect(shader.vertexShader).toBe('void main() {}')
  })

  it('clones the material per fish, measures the body, and restores the original on dispose', () => {
    const { root, mesh, material } = makeSkinnedFish()
    const binding = bindFishFlexToModel(root, 'ocellaris-clownfish', 42)
    expect(binding).toBeDefined()
    expect(binding!.bodyLength).toBeCloseTo(2, 6)
    expect(binding!.phaseRad).toBeGreaterThanOrEqual(0)
    expect(binding!.phaseRad).toBeLessThan(Math.PI * 2)
    // The mesh now uses a clone; the shared original is untouched.
    expect(mesh.material).not.toBe(material)
    expect((mesh.material as THREE.MeshStandardMaterial).color.getHex()).toBe(material.color.getHex())
    expect((mesh.material as THREE.MeshStandardMaterial).customProgramCacheKey()).toBe('fish-flex-v1')
    binding!.dispose()
    expect(mesh.material).toBe(material)
  })

  it('returns undefined for a model with no skinned mesh or an unknown species', () => {
    const plain = new THREE.Group()
    plain.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()))
    expect(bindFishFlexToModel(plain, 'ocellaris-clownfish', 1)).toBeUndefined()
    const { root } = makeSkinnedFish()
    expect(bindFishFlexToModel(root, 'not-a-species', 1)).toBeUndefined()
  })

  it('advances flex time with dt, freezes it on dt = 0, and neutralises body/gill/mouth amplitudes under reduced motion', () => {
    const { root } = makeSkinnedFish()
    const binding = bindFishFlexToModel(root, 'blue-tang', 7)!
    const gait = SPECIES_LOCOMOTION_SIGNATURES['blue-tang'].gait
    const values = evaluateLighthillFlexParams(gait, swimInput)
    updateFishFlex(binding, 'blue-tang', swimInput, 1 / 60, false)
    expect(binding.flexTimeSeconds).toBeCloseTo(1 / 60, 10)
    updateFishFlex(binding, 'blue-tang', swimInput, 0, false)
    expect(binding.flexTimeSeconds).toBeCloseTo(1 / 60, 10)
    // Reduced motion: time frozen and amplitude neutralised, without throwing.
    updateFishFlex(binding, 'blue-tang', swimInput, 1 / 60, true)
    expect(binding.flexTimeSeconds).toBeCloseTo(1 / 60, 10)
    const mesh = root.children[0] as THREE.SkinnedMesh
    const material = mesh.material as THREE.MeshStandardMaterial
    const scratch = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      uniforms: {} as Record<string, { value: number }>,
    }
    material.onBeforeCompile(scratch as never, undefined as never)
    expect(scratch.uniforms.uFlexTime.value).toBeCloseTo(1 / 60, 10)
    expect(scratch.uniforms.uFlexEnabled.value).toBe(0)
    expect(scratch.uniforms.uFlexTailAmplitude.value).toBe(0)
    expect(scratch.uniforms.uFlexGillAmplitude.value).toBe(0)
    expect(scratch.uniforms.uFlexMouthAmplitude.value).toBe(0)

    // Verify uFlexTime, gill/mouth amplitudes, and phase continuity when active.
    for (let i = 0; i < 60; i++) {
      updateFishFlex(binding, 'blue-tang', swimInput, 1 / 60, false)
    }
    expect(scratch.uniforms.uFlexTime.value).toBeCloseTo(61 / 60, 6)
    expect(scratch.uniforms.uFlexGillAmplitude.value).toBeGreaterThan(0)
    expect(scratch.uniforms.uFlexMouthAmplitude.value).toBeGreaterThan(0)
    const evalWavePhase = () =>
      -Math.PI * 2 * scratch.uniforms.uFlexFrequencyHz.value * scratch.uniforms.uFlexTime.value +
      scratch.uniforms.uFlexPhase.value
    const phaseBeforeSpeedChange = evalWavePhase()
    const slowInput = { ...swimInput, speedNorm: 0.2 }
    // Updating at dt = 0 with a new speed/frequency must not jump the shader wave phase.
    updateFishFlex(binding, 'blue-tang', slowInput, 0, false)
    const phaseAfterSpeedChange = evalWavePhase()
    const phaseDelta = Math.atan2(
      Math.sin(phaseAfterSpeedChange - phaseBeforeSpeedChange),
      Math.cos(phaseAfterSpeedChange - phaseBeforeSpeedChange),
    )
    expect(Math.abs(phaseDelta)).toBeLessThan(1e-6)

    // Verify buccal-opercular respiratory phase lag: mouth peaks at T/2, operculum peaks 90 deg later at 3T/4
    const period = 1 / values.frequencyHz
    const mouthPeak = evaluateMouthArticulationBL(0.02, -0.14, period * 0.5, values, 0)
    const mouthClosed = evaluateMouthArticulationBL(0.02, -0.14, 0, values, 0)
    expect(mouthPeak).toBeGreaterThan(0.001)
    expect(mouthClosed).toBeCloseTo(0, 8)
    const gillPeak = evaluateOperculumArticulationBL(0.22, -0.08, period * 0.75, values, 0)
    const gillAtMouthClosed = evaluateOperculumArticulationBL(0.22, -0.08, period * 0.25, values, 0)
    expect(gillPeak).toBeGreaterThan(0.001)
    expect(gillAtMouthClosed).toBeCloseTo(0, 8)

    binding.dispose()
    expect(values.frequencyHz).toBeGreaterThan(0)
  })

  it('classifies fish part names and upgrades materials to MeshPhysicalMaterial with wet clearcoat, species iridescence, and graceful map fallback (AQ-70.8 / AQ-72)', () => {
    expect(classifyFishMaterialPartRole('blue_tang_body', 'FishMaterial')).toBe('body')
    expect(classifyFishMaterialPartRole('dorsal_fin_mesh', 'fin_mat')).toBe('fin')
    expect(classifyFishMaterialPartRole('pectoral_L_fin', '')).toBe('fin')
    expect(classifyFishMaterialPartRole('cornea_dome', 'eye_gloss')).toBe('eye')

    // Missing optional maps (no normalMap, no roughnessMap) should fall back cleanly
    const bareSource = new THREE.MeshStandardMaterial({ color: '#2266dd', roughness: 0.4, metalness: 0.05 })
    const chromisBody = upgradeFishMaterialForPhotorealism(bareSource, 'blue-green-chromis', 'body')
    expect(chromisBody).toBeInstanceOf(THREE.MeshPhysicalMaterial)
    expect(chromisBody.ior).toBeCloseTo(1.35, 5)
    expect(chromisBody.clearcoat).toBeCloseTo(SPECIES_OPTICAL_PROFILES['blue-green-chromis'].clearcoat, 5)
    expect(chromisBody.iridescence).toBeCloseTo(0.48, 5)
    expect(chromisBody.iridescenceIOR).toBeCloseTo(1.83, 5)
    expect(chromisBody.clearcoatRoughnessMap).toBeNull()
    expect(chromisBody.clearcoatNormalMap).toBeNull()

    // Present optional maps (roughnessMap + normalMap) wire into clearcoat roughness & micro-normal
    const texRough = new THREE.Texture()
    const texNorm = new THREE.Texture()
    const texturedSource = new THREE.MeshStandardMaterial({
      color: '#ffaa00',
      roughnessMap: texRough,
      normalMap: texNorm,
    })
    const clownBody = upgradeFishMaterialForPhotorealism(texturedSource, 'ocellaris-clownfish', 'body')
    expect(clownBody.clearcoatRoughnessMap).toBe(texRough)
    expect(clownBody.clearcoatNormalMap).toBe(texNorm)
    expect(clownBody.iridescence).toBeLessThan(chromisBody.iridescence)

    // Fin role configures DoubleSide and backlit fin sheen
    const finMat = upgradeFishMaterialForPhotorealism(bareSource, 'lyretail-anthias', 'fin')
    expect(finMat.side).toBe(THREE.DoubleSide)
    expect(finMat.sheen).toBeGreaterThanOrEqual(0.42)
    expect(finMat.clearcoat).toBeCloseTo(0.24, 5)

    // Eye/cornea role configures ultra-low roughness and high clearcoat pin-sharp highlight
    const eyeMat = upgradeFishMaterialForPhotorealism(bareSource, 'blue-tang', 'eye')
    expect(eyeMat.roughness).toBeLessThanOrEqual(0.04)
    expect(eyeMat.clearcoat).toBeGreaterThanOrEqual(0.9)
    expect(eyeMat.clearcoatRoughness).toBeLessThanOrEqual(0.04)
  })

  it('smoothly damps body-flex frequency across abrupt state drops while keeping wave phase continuous', () => {
    const { root, mesh } = makeSkinnedFish()
    const binding = bindFishFlexToModel(root, 'blue-tang', 11)!
    const shader = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      uniforms: {} as Record<string, { value: number }>,
    }
    ;(mesh.material as THREE.MeshStandardMaterial).onBeforeCompile(shader as never, undefined as never)

    // Establish steady cruise flex frequency.
    for (let i = 0; i < 30; i++) {
      updateFishFlex(binding, 'blue-tang', swimInput, 1 / 60, false)
    }
    const cruiseFreq = shader.uniforms.uFlexFrequencyHz.value
    const evalWavePhase = () =>
      -Math.PI * 2 * shader.uniforms.uFlexFrequencyHz.value * shader.uniforms.uFlexTime.value +
      shader.uniforms.uFlexPhase.value

    // Abruptly switch to stopped idle; frequency must ramp smoothly rather than cliff-drop in 1 frame.
    let prevFreq = cruiseFreq
    let prevPhase = evalWavePhase()
    const idleStopped = { ...swimInput, state: 'idle' as const, speedNorm: 0 }
    for (let i = 0; i < 60; i++) {
      updateFishFlex(binding, 'blue-tang', idleStopped, 1 / 60, false)
      const nextFreq = shader.uniforms.uFlexFrequencyHz.value
      const nextPhase = evalWavePhase()
      expect(Math.abs(nextFreq - prevFreq)).toBeLessThan(0.15)
      // Expected phase advance is -2*pi*nextFreq*(1/60) with zero sudden jump.
      const expectedStep = -Math.PI * 2 * nextFreq * (1 / 60)
      const phaseError = Math.atan2(
        Math.sin(nextPhase - prevPhase - expectedStep),
        Math.cos(nextPhase - prevPhase - expectedStep),
      )
      expect(Math.abs(phaseError)).toBeLessThan(1e-5)
      prevFreq = nextFreq
      prevPhase = nextPhase
    }
    expect(shader.uniforms.uFlexFrequencyHz.value).toBeLessThan(cruiseFreq * 0.5)
    binding.dispose()
  })
})
