import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  evaluateLighthillFlexParams,
  evaluateMouthArticulationBL,
  evaluateOperculumArticulationBL,
} from './fish-body-flex'
import {
  bindFishFlexToModel,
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

  it.each([
    ['blue-green-chromis', 'blue-green-chromis_Mat', true],
    ['blue-green-chromis', 'replacement-body', false],
    ['lyretail-anthias', 'lyretail-anthias_Mat', true],
    ['lyretail-anthias', 'replacement-body', false],
    ['blue-tang', 'blue-tang_Mat', false],
  ] as const)('scopes membrane shading to calibrated meshes (%s, %s)', (species, name, hasFinShading) => {
    const { root, mesh, material } = makeSkinnedFish()
    material.name = name
    const binding = bindFishFlexToModel(root, species, 1)!
    const shader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: {},
    }
    const activeMaterial = mesh.material as THREE.MeshPhysicalMaterial
    activeMaterial.onBeforeCompile(shader as never, undefined as never)

    const hasChromisLighting = hasFinShading && species === 'blue-green-chromis'
    const cacheSuffix = hasChromisLighting ? ':chromis-fin-membrane' : hasFinShading ? ':fin-membrane' : ''
    expect(activeMaterial.customProgramCacheKey()).toBe(`fish-flex-v1${cacheSuffix}`)
    expect(shader.vertexShader.includes('vFishFinRestPosition = position;')).toBe(hasFinShading)
    expect(shader.fragmentShader.includes('outgoingLight = mix(outgoingLight,')).toBe(hasFinShading)
    expect(shader.fragmentShader.includes('dot(nonPerturbedNormal, directionalLights[0].direction)')).toBe(hasChromisLighting)
    expect(shader.fragmentShader.includes('material.clearcoat *= 1.0 - finMembrane')).toBe(hasFinShading)
    expect(shader.fragmentShader.includes('material.sheenColor *= 1.0 - finMembrane')).toBe(hasFinShading)
    expect(activeMaterial.transparent).toBe(false)
    expect(activeMaterial.depthWrite).toBe(true)
    expect(shader.fragmentShader).toContain('#include <opaque_fragment>')
    binding.dispose()
    material.dispose()
    mesh.geometry.dispose()
  })

  it.each([
    ['yellow-watchman-goby', 'yellow-watchman-goby_Mat', true, true],
    ['yellow-watchman-goby', 'yellow-watchman-goby_Mat', false, false],
    ['yellow-watchman-goby', 'replacement-body', true, false],
    ['blue-green-chromis', 'yellow-watchman-goby_Mat', true, false],
  ] as const)('scopes spots, iris and dorsal shading to the mapped goby body (%s, %s, map=%s)', (species, name, mapped, hasGobyShading) => {
    const { root, mesh, material } = makeSkinnedFish()
    material.name = name
    if (mapped) material.map = new THREE.Texture()
    const binding = bindFishFlexToModel(root, species, 1)!
    const shader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: {},
    }
    const activeMaterial = mesh.material as THREE.MeshPhysicalMaterial
    activeMaterial.onBeforeCompile(shader as never, undefined as never)
    expect(activeMaterial.customProgramCacheKey()).toBe(hasGobyShading ? 'fish-flex-v1:watchman-atlas' : 'fish-flex-v1')
    expect(shader.fragmentShader.includes('float gobySpot')).toBe(hasGobyShading)
    expect(shader.fragmentShader.includes('float gobyEye')).toBe(hasGobyShading)
    expect(shader.fragmentShader.includes('material.specularColorBlended *= 1.0 - 0.78 * gobyEye')).toBe(hasGobyShading)
    expect(shader.fragmentShader.includes('float dorsalSpan')).toBe(hasGobyShading)
    expect(shader.vertexShader.includes('vFishFinRestPosition = position;')).toBe(hasGobyShading)
    expect(shader.fragmentShader.match(/#include <lights_physical_fragment>/g)).toHaveLength(1)
    expect(shader.fragmentShader).toContain('#include <map_fragment>')
    binding.dispose()
    material.map?.dispose()
    material.dispose()
    mesh.geometry.dispose()
  })

  it.each([
    ['yellow-tang', 'Cube003_Material001_0', true, true],
    ['yellow-tang', 'Cube003_Material001_0', false, false],
    ['yellow-tang', 'pectoral_fin', true, false],
    ['blue-tang', 'Cube003_Material001_0', true, false],
  ] as const)('scopes the atlas cornea to the mapped yellow tang body (%s, %s, map=%s)', (species, name, mapped, hasCornea) => {
    const { root, mesh, material } = makeSkinnedFish()
    mesh.name = name
    material.name = 'Material.001'
    if (mapped) material.map = new THREE.Texture()
    const binding = bindFishFlexToModel(root, species, 1)!
    const shader = {
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
      uniforms: {},
    }
    const activeMaterial = mesh.material as THREE.MeshPhysicalMaterial
    activeMaterial.onBeforeCompile(shader as never, undefined as never)
    expect(activeMaterial.customProgramCacheKey()).toBe(hasCornea ? 'fish-flex-v1:yellow-tang-cornea' : 'fish-flex-v1')
    expect(shader.fragmentShader.includes('float cornea')).toBe(hasCornea)
    expect(shader.vertexShader).toContain('flexS')
    binding.dispose()
    material.map?.dispose()
    material.dispose()
    mesh.geometry.dispose()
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
})
