import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { GRAPHICS_PRESETS, type GraphicsPreset } from './CinematicPostFX';

// Materials can outlive a CSM instance when the graphics preset changes.
const normalizedMaterials = new WeakSet<THREE.MeshStandardMaterial>();

export type CinematicMood = 'alpineDay' | 'dawn' | 'goldenHour' | 'sunset' | 'moonlight';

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
  alpineDay: {
    elevationDeg: 44, azimuthDeg: -108, sunColor: 0xfff4db, sunIntensity: 3.3,
    hemiSky: 0x87c2f5, hemiGround: 0x3b6332, hemiIntensity: .78,
    fogColor: 0xc2def2, fogDensity: 0, turbidity: 1.9, rayleigh: 1.45,
    mieCoefficient: .0022, mieDirectionalG: .76, exposure: 1.08, isNight: false,
  },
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
  public currentMood: CinematicMood = 'alpineDay';
  public nightLevel = 0;

  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private skyScene: THREE.Scene;
  private skyClone: Sky;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private originalEmissive = new WeakMap<THREE.MeshStandardMaterial, { color: THREE.Color; intensity: number }>();
  private originalCompile = new Map<THREE.Material, THREE.Material['onBeforeCompile']>();
  private originalCacheKey = new Map<THREE.Material, THREE.Material['customProgramCacheKey']>();
  private readonly valleyCenter = new THREE.Vector3(0, 0, 4);
  private readonly blendColor = new THREE.Color();
  private readonly warmEmissive = new THREE.Color(0xffb44c);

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

    this.setMood('alpineDay');
  }

  setMood(mood: CinematicMood, sceneRoot?: THREE.Object3D): void {
    this.currentMood = mood;
    const m = MOOD_PRESETS[mood];
    this.nightLevel = m.isNight ? 1 : 0;

    const phi = THREE.MathUtils.degToRad(90 - m.elevationDeg);
    const theta = THREE.MathUtils.degToRad(m.azimuthDeg);
    this.sunDirection.setFromSphericalCoords(1, phi, theta).normalize();
    this.scene.userData.farmAtmosphere = { sunDirection: this.sunDirection, isNight: m.isNight, mood };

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
      // CSM selects a cascade per pixel; dividing by the cascade count dims every cascade.
      light.intensity = m.sunIntensity * .8;
      light.shadow.normalBias = 0.035;
    }

    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;

    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(m.fogColor);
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

  /** Update existing lights and sky uniforms without rebuilding the scene. */
  setCycleBlend(from:CinematicMood,to:CinematicMood,mix:number,rebakeEnvironment=false):void {
    const a=MOOD_PRESETS[from],b=MOOD_PRESETS[to],t=THREE.MathUtils.clamp(mix,0,1);
    const lerp=(x:number,y:number)=>THREE.MathUtils.lerp(x,y,t);
    const color=(target:THREE.Color,x:number,y:number)=>target.setHex(x).lerp(this.blendColor.setHex(y),t);
    this.currentMood=t<.5?from:to;
    this.nightLevel=lerp(a.isNight?1:0,b.isNight?1:0);
    const phi=THREE.MathUtils.degToRad(90-lerp(a.elevationDeg,b.elevationDeg));
    const theta=THREE.MathUtils.degToRad(lerp(a.azimuthDeg,b.azimuthDeg));
    this.sunDirection.setFromSphericalCoords(1,phi,theta).normalize();
    this.scene.userData.farmAtmosphere={sunDirection:this.sunDirection,isNight:this.nightLevel>=.5,nightLevel:this.nightLevel,mood:this.currentMood};
    for(const sky of [this.sky,this.skyClone]){const u=sky.material.uniforms;u.turbidity.value=lerp(a.turbidity,b.turbidity);u.rayleigh.value=lerp(a.rayleigh,b.rayleigh);u.mieCoefficient.value=lerp(a.mieCoefficient,b.mieCoefficient);u.mieDirectionalG.value=lerp(a.mieDirectionalG,b.mieDirectionalG);u.sunPosition.value.copy(this.sunDirection);}
    this.csm.lightDirection.copy(this.sunDirection).negate().normalize();
    for(const light of this.csm.lights){color(light.color,a.sunColor,b.sunColor);light.intensity=lerp(a.sunIntensity,b.sunIntensity)*.8;}
    color(this.hemiLight.color,a.hemiSky,b.hemiSky);color(this.hemiLight.groundColor,a.hemiGround,b.hemiGround);this.hemiLight.intensity=lerp(a.hemiIntensity,b.hemiIntensity);
    if(this.scene.fog instanceof THREE.Fog)color(this.scene.fog.color,a.fogColor,b.fogColor);
    this.renderer.toneMappingExposure=lerp(a.exposure,b.exposure);
    if('environmentIntensity' in this.scene)(this.scene as THREE.Scene & {environmentIntensity:number}).environmentIntensity=lerp(a.isNight ? .35 : .85,b.isNight ? .35 : .85);
    if(rebakeEnvironment){const previous=this.envRenderTarget;this.envRenderTarget=this.pmremGenerator.fromScene(this.skyScene,.04);this.scene.environment=this.envRenderTarget.texture;previous?.dispose();}
  }

  /** Chuẩn hóa vật liệu của mọi model .glb để xóa chất "nhựa/đồ chơi" và nhận CSM shadow */
  normalizeModelMaterials(root: THREE.Object3D): Set<THREE.Material> {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const current = new Set<THREE.Material>();

    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        current.add(mat);
        if (child.userData.noShadow) continue;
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
        if (!normalizedMaterials.has(mat)) {
          const hsl = { h: 0, s: 0, l: 0 };
          mat.color.getHSL(hsl);
          mat.color.setHSL(hsl.h, hsl.s * 0.88, hsl.l);
          normalizedMaterials.add(mat);
        }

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
    return current;
  }

  /** Bật ánh sáng vàng ấm cho cửa sổ công trình & đèn pha phương tiện vào ban đêm */
  applyNightLights(root: THREE.Object3D, isNight: boolean, amount=isNight?1:0): void {
    const windowKeywords = /window|glass|lamp|lantern|headlight/i;
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
        const nameMatch = windowKeywords.test(child.name) || windowKeywords.test(mat.name);
        if (!nameMatch) continue;

        if (!this.originalEmissive.has(mat)) this.originalEmissive.set(mat, { color: mat.emissive.clone(), intensity: mat.emissiveIntensity });

        const original = this.originalEmissive.get(mat)!;
        const strength=THREE.MathUtils.clamp(amount,0,1);
        mat.emissive.copy(original.color).lerp(this.warmEmissive,strength);
        mat.emissiveIntensity=THREE.MathUtils.lerp(original.intensity,2.2,strength);
      }
    });
  }

  update(): void {
    this.csm.update();
    if (this.scene.fog instanceof THREE.Fog) {
      const near = Math.max(180, this.csm.camera.position.distanceTo(this.valleyCenter) + 150);
      this.scene.fog.near = near;
      this.scene.fog.far = near + 200;
    }
  }

  setDistantFog(enabled: boolean): void {
    this.scene.fog = enabled ? new THREE.Fog(MOOD_PRESETS[this.currentMood].fogColor, 150, 350) : null;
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
