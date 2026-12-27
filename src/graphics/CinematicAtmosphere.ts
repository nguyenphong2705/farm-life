import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { GRAPHICS_PRESETS, type GraphicsPreset } from './CinematicPostFX';

export type CinematicMood = 'dawn' | 'goldenHour' | 'sunset' | 'moonlight';

interface MoodConfig {
  elevationDeg: number;
  azimuthDeg: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  exposure: number;
  isNight: boolean;
}

const MOOD_PRESETS: Record<CinematicMood, MoodConfig> = {
  dawn: {
    elevationDeg: 14,
    azimuthDeg: 65,
    sunColor: 0xffd2a6,
    sunIntensity: 2.3,
    hemiSky: 0xa9c5e0,
    hemiGround: 0x3b4a3e,
    hemiIntensity: 0.55,
    fogColor: 0xcbd9e6,
    fogDensity: 0.0024,
    turbidity: 4.5,
    rayleigh: 2.4,
    mieCoefficient: 0.008,
    mieDirectionalG: 0.84,
    exposure: 1.0,
    isNight: false,
  },
  goldenHour: {
    elevationDeg: 22,
    azimuthDeg: -125,
    sunColor: 0xffcf96,
    sunIntensity: 3.1,
    hemiSky: 0x8bb6db,
    hemiGround: 0x3e4d34,
    hemiIntensity: 0.5,
    fogColor: 0xcfd8de,
    fogDensity: 0.0017,
    turbidity: 3.6,
    rayleigh: 1.9,
    mieCoefficient: 0.006,
    mieDirectionalG: 0.82,
    exposure: 1.04,
    isNight: false,
  },
  sunset: {
    elevationDeg: 8,
    azimuthDeg: -105,
    sunColor: 0xff8c52,
    sunIntensity: 2.6,
    hemiSky: 0x8a7aa8,
    hemiGround: 0x352e2d,
    hemiIntensity: 0.42,
    fogColor: 0xd9a282,
    fogDensity: 0.0021,
    turbidity: 7.5,
    rayleigh: 3.1,
    mieCoefficient: 0.012,
    mieDirectionalG: 0.88,
    exposure: 0.98,
    isNight: false,
  },
  moonlight: {
    elevationDeg: 32,
    azimuthDeg: 140,
    sunColor: 0x8ab4f8,
    sunIntensity: 0.95,
    hemiSky: 0x24344f,
    hemiGround: 0x11171c,
    hemiIntensity: 0.35,
    fogColor: 0x141e2e,
    fogDensity: 0.0022,
    turbidity: 1.2,
    rayleigh: 0.45,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.72,
    exposure: 0.88,
    isNight: true,
  },
};

export class CinematicAtmosphere {
  public sky: Sky;
  public csm: CSM;
  public hemiLight: THREE.HemisphereLight;
  public sunDirection = new THREE.Vector3();
  public currentMood: CinematicMood = 'goldenHour';

  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private skyScene: THREE.Scene;
  private skyClone: Sky;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private originalEmissive = new WeakMap<THREE.MeshStandardMaterial, { color: THREE.Color; intensity: number }>();
  private originalCompile = new Map<THREE.Material, THREE.Material['onBeforeCompile']>();
  private originalCacheKey = new Map<THREE.Material, THREE.Material['customProgramCacheKey']>();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    preset: GraphicsPreset = 'high',
    maxShadowFar = 260
  ) {
    this.renderer = renderer;
    this.scene = scene;
    const cfg = GRAPHICS_PRESETS[preset];

    this.sky = new Sky();
    this.sky.scale.setScalar(1800);
    this.scene.add(this.sky);

    // Scene riêng để bake IBL nhanh bằng PMREMGenerator
    this.skyScene = new THREE.Scene();
    this.skyClone = new Sky();
    this.skyClone.scale.setScalar(100);
    this.skyScene.add(this.skyClone);
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.hemiLight = new THREE.HemisphereLight(0x8bb6db, 0x3e4d34, 0.5);
    this.scene.add(this.hemiLight);

    this.csm = new CSM({
      maxFar: maxShadowFar,
      cascades: cfg.csmCascades,
      mode: 'practical',
      parent: this.scene,
      shadowMapSize: cfg.shadowMapSize,
      lightDirection: new THREE.Vector3(-0.6, -0.5, -0.6).normalize(),
      camera,
      shadowBias: -0.00035,
    });
    this.csm.fade = true;

    this.setMood('goldenHour');
  }

  setMood(mood: CinematicMood, sceneRoot?: THREE.Object3D): void {
    this.currentMood = mood;
    const m = MOOD_PRESETS[mood];

    const phi = THREE.MathUtils.degToRad(90 - m.elevationDeg);
    const theta = THREE.MathUtils.degToRad(m.azimuthDeg);
    this.sunDirection.setFromSphericalCoords(1, phi, theta).normalize();
    this.scene.userData.farmAtmosphere = { sunDirection: this.sunDirection, isNight: m.isNight };

    const applySkyUniforms = (skyObj: Sky) => {
      const u = skyObj.material.uniforms;
      u['turbidity'].value = m.turbidity;
      u['rayleigh'].value = m.rayleigh;
      u['mieCoefficient'].value = m.mieCoefficient;
      u['mieDirectionalG'].value = m.mieDirectionalG;
      u['sunPosition'].value.copy(this.sunDirection);
    };
    applySkyUniforms(this.sky);
    applySkyUniforms(this.skyClone);

    // Cập nhật ánh sáng & hướng bóng CSM
    this.csm.lightDirection.copy(this.sunDirection).negate().normalize();
    for (const light of this.csm.lights) {
      light.color.setHex(m.sunColor);
      light.intensity = m.sunIntensity / this.csm.lights.length;
      light.shadow.normalBias = 0.035;
    }

    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(m.fogColor);
      this.scene.fog.density = m.fogDensity;
    }
    this.renderer.toneMappingExposure = m.exposure;

    // Bake lại IBL environment map
    const previous = this.envRenderTarget;
    this.envRenderTarget = this.pmremGenerator.fromScene(this.skyScene, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    previous?.dispose();
    if ('environmentIntensity' in this.scene) {
      (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = m.isNight ? 0.35 : 0.85;
    }

    if (sceneRoot) {
      this.applyNightLights(sceneRoot, m.isNight);
    }
  }

  /** Chuẩn hóa vật liệu của mọi model .glb để xóa chất "nhựa/đồ chơi" và nhận CSM shadow */
  normalizeModelMaterials(root: THREE.Object3D): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.userData.noShadow) return;
      child.castShadow = true;
      child.receiveShadow = true;

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        if (this.csm.shaders.has(mat)) continue;

        // Tăng độ sắc nét texture ở góc nhìn nghiêng
        for (const tex of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
          if (tex) {
            tex.anisotropy = maxAniso;
            tex.needsUpdate = true;
          }
        }

        // Bề mặt gỗ/đá/tường không bị bóng loáng như nhựa
        if (mat.metalness < 0.35) {
          mat.roughness = Math.max(mat.roughness, 0.76);
        }
        mat.envMapIntensity = 0.9;

        // Giảm nhẹ độ chói màu gốc (filmic look-dev)
        const hsl = { h: 0, s: 0, l: 0 };
        mat.color.getHSL(hsl);
        mat.color.setHSL(hsl.h, hsl.s * 0.88, hsl.l);

        const previous = mat.onBeforeCompile;
        const cacheKey = mat.customProgramCacheKey();
        this.originalCompile.set(mat, previous);
        this.originalCacheKey.set(mat, mat.customProgramCacheKey);
        this.csm.setupMaterial(mat);
        const csmCompile = mat.onBeforeCompile;
        mat.onBeforeCompile = function (shader, renderer) {
          previous.call(this, shader, renderer);
          csmCompile.call(this, shader, renderer);
        };
        mat.customProgramCacheKey = () => `${cacheKey}:csm`;
        mat.needsUpdate = true;
      }
    });
  }

  /** Bật ánh sáng vàng ấm cho cửa sổ công trình & đèn pha phương tiện vào ban đêm */
  applyNightLights(root: THREE.Object3D, isNight: boolean): void {
    const windowKeywords = /window|glass|lamp|lantern|headlight/i;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        const nameMatch = windowKeywords.test(child.name) || windowKeywords.test(mat.name);
        if (!nameMatch) continue;

        if (!this.originalEmissive.has(mat)) this.originalEmissive.set(mat, { color: mat.emissive.clone(), intensity: mat.emissiveIntensity });

        if (isNight) {
          mat.emissive.setHex(0xffb44c);
          mat.emissiveIntensity = 2.2; // > bloom threshold để phát quầng ấm
        } else {
          const original = this.originalEmissive.get(mat)!;
          mat.emissive.copy(original.color);
          mat.emissiveIntensity = original.intensity;
        }
      }
    });
  }

  update(): void {
    this.csm.update();
  }

  forgetMaterial(material: THREE.Material): void {
    this.csm.shaders.delete(material);
    const original = this.originalCompile.get(material);
    if (original) material.onBeforeCompile = original;
    this.originalCompile.delete(material);
    const cacheKey = this.originalCacheKey.get(material);
    if (cacheKey) material.customProgramCacheKey = cacheKey;
    this.originalCacheKey.delete(material);
    if (material.defines) {
      delete material.defines.USE_CSM;
      delete material.defines.CSM_CASCADES;
      delete material.defines.CSM_FADE;
    }
  }

  dispose(): void {
    this.csm.remove();
    for (const light of this.csm.lights) light.shadow.map?.dispose();
    this.csm.dispose();
    for (const [material, compile] of this.originalCompile) material.onBeforeCompile = compile;
    this.originalCompile.clear();
    for (const [material, key] of this.originalCacheKey) material.customProgramCacheKey = key;
    this.originalCacheKey.clear();
    this.pmremGenerator.dispose();
    if (this.scene.environment === this.envRenderTarget?.texture) this.scene.environment = null;
    delete this.scene.userData.farmAtmosphere;
    this.envRenderTarget?.dispose();
    this.scene.remove(this.sky);
    this.scene.remove(this.hemiLight);
    this.sky.geometry.dispose(); this.sky.material.dispose();
    this.skyClone.geometry.dispose(); this.skyClone.material.dispose();
  }
}
