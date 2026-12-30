import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type GraphicsPreset = 'cinematic' | 'ultra' | 'high' | 'medium' | 'performance';

export interface PresetConfig {
  maxPixelRatio: number;
  shadowMapSize: number;
  csmCascades: number;
  enableBloom: boolean;
  enableGrading: boolean;
  enableGrain: boolean;
  terrainSegments: number;
  foliageDensity: number;
  particleDensity: number;
  waterSegments: number;
  renderDistance: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsPreset, PresetConfig> = {
  cinematic: {
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    csmCascades: 3,
    enableBloom: true,
    enableGrading: true,
    enableGrain: true,
    terrainSegments: 280,
    foliageDensity: 1.0,
    particleDensity: 1, waterSegments: 140, renderDistance: 2500,
  },
  ultra: {
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    csmCascades: 3,
    enableBloom: true,
    enableGrading: true,
    enableGrain: true,
    terrainSegments: 280,
    foliageDensity: 1.0,
    particleDensity: 0.9, waterSegments: 112, renderDistance: 2200,
  },
  high: {
    maxPixelRatio: 1.5,
    shadowMapSize: 1536,
    csmCascades: 2,
    enableBloom: true,
    enableGrading: true,
    enableGrain: false,
    terrainSegments: 200,
    foliageDensity: 0.65,
    particleDensity: 0.7, waterSegments: 90, renderDistance: 2000,
  },
  medium: {
    maxPixelRatio: 1.25,
    shadowMapSize: 1024,
    csmCascades: 2,
    enableBloom: false,
    enableGrading: true,
    enableGrain: false,
    terrainSegments: 160,
    foliageDensity: 0.5,
    particleDensity: 0.45, waterSegments: 60, renderDistance: 1900,
  },
  performance: {
    maxPixelRatio: 1.0,
    shadowMapSize: 1024,
    csmCascades: 1,
    enableBloom: false,
    enableGrading: false,
    enableGrain: false,
    terrainSegments: 128,
    foliageDensity: 0.35,
    particleDensity: 0.2, waterSegments: 35, renderDistance: 1850,
  },
};

const FilmicGradingShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uContrast: { value: 1.12 },
    uSaturation: { value: 1.06 },
    uGreenDesat: { value: 0.05 },
    uShadowTint: { value: new THREE.Color(0x88a4c4) },
    uHighlightTint: { value: new THREE.Color(0xffe6c2) },
    uVignette: { value: 0.28 },
    uGrainIntensity: { value: 0.018 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uGreenDesat;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uVignette;
    uniform float uGrainIntensity;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // 1. Giảm độ chói xanh lá "nhựa" sang tông cỏ đồng nội Alps
      float greenDominance = max(0.0, col.g - max(col.r, col.b));
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, vec3(luma * 0.96, col.g * 0.92, col.b * 0.88), clamp(greenDominance * 2.2 * uGreenDesat, 0.0, 0.45));

      // 2. Split-toning điện ảnh (shadow xanh lạnh, highlight vàng nắng)
      float shadowMask = pow(1.0 - clamp(luma, 0.0, 1.0), 2.0);
      float highMask = pow(clamp(luma, 0.0, 1.0), 2.0);
      col = mix(col, col * uShadowTint * 1.15, shadowMask * 0.16);
      col = mix(col, col * uHighlightTint * 1.04, highMask * 0.18);

      // 3. Micro-Contrast S-curve & Saturation
      luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col = mix(col, smoothstep(0.0, 1.0, col), 0.12);

      // 4. Vignette nhẹ 4 góc
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * uVignette * 1.4;
      col *= clamp(vig, 0.65, 1.0);

      // 5. Film Grain tinh tế
      if (uGrainIntensity > 0.0001) {
        float grain = (hash12(vUv * 1000.0 + fract(uTime) * 100.0) - 0.5) * uGrainIntensity;
        col += grain;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

export function configureCinematicRenderer(
  renderer: THREE.WebGLRenderer,
  preset: GraphicsPreset = 'high'
): void {
  const cfg = GRAPHICS_PRESETS[preset];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const toneMapping = (THREE as unknown as { AgXToneMapping?: THREE.ToneMapping }).AgXToneMapping
    ?? THREE.ACESFilmicToneMapping;
  renderer.toneMapping = toneMapping;
  renderer.toneMappingExposure = 1.04;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

export class CinematicPostFX {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bokehPass: BokehPass;
  private bloomPass: UnrealBloomPass;
  private outputPass: OutputPass;
  private gradingPass: ShaderPass;
  private preset: GraphicsPreset;
  private photoMode = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    preset: GraphicsPreset = 'high'
  ) {
    this.renderer = renderer;
    this.preset = preset;
    this.composer = new EffectComposer(renderer);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.bokehPass = new BokehPass(scene, camera, {
      focus: 45.0,
      aperture: 0.00018,
      maxblur: 0.008,
    });
    // BokehShader defaults to perspective depth; the farm uses an orthographic camera.
    this.bokehPass.materialBokeh.defines.PERSPECTIVE_CAMERA =
      (camera as THREE.PerspectiveCamera).isPerspectiveCamera ? 1 : 0;
    this.bokehPass.enabled = false;
    this.composer.addPass(this.bokehPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.28, // strength: giữ tinh tế, không gây lóa nhựa
      0.55, // radius
      1.12  // high threshold: chỉ ăn ánh nắng mặt nước & đèn đêm
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.gradingPass = new ShaderPass(FilmicGradingShader);
    this.composer.addPass(this.gradingPass);

    this.applyPreset(preset);
    this.setSize(width, height);
  }

  applyPreset(preset: GraphicsPreset): void {
    this.preset = preset;
    const cfg = GRAPHICS_PRESETS[preset];
    configureCinematicRenderer(this.renderer, preset);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.renderPass.scene.traverse(object => {
      if (!(object instanceof THREE.DirectionalLight) || !object.castShadow) return;
      if (object.shadow.mapSize.x === cfg.shadowMapSize && object.shadow.mapSize.y === cfg.shadowMapSize) return;
      object.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      object.shadow.map?.dispose();
      object.shadow.map = null;
    });

    this.bloomPass.enabled = cfg.enableBloom;
    this.gradingPass.enabled = cfg.enableGrading;
    this.gradingPass.uniforms.uGrainIntensity.value = cfg.enableGrain ? 0.018 : 0.0;
    this.bokehPass.enabled = this.photoMode && preset !== 'performance';
  }

  setPhotoMode(enabled: boolean, focusDistance = 45): void {
    this.photoMode = enabled;
    this.bokehPass.enabled = enabled && this.preset !== 'performance';
    const uniforms = this.bokehPass.uniforms as Record<string, THREE.IUniform>;
    if (uniforms.focus) uniforms.focus.value = focusDistance;
  }

  setGrainEnabled(enabled: boolean): void {
    this.gradingPass.uniforms.uGrainIntensity.value = enabled ? 0.018 : 0.0;
  }

  setSize(width: number, height: number): void {
    this.composer.setSize(width, height);
  }

  render(deltaSeconds: number): void {
    this.gradingPass.uniforms.uTime.value += deltaSeconds;
    this.composer.render(deltaSeconds);
  }

  dispose(): void {
    this.bloomPass.dispose();
    this.bokehPass.dispose();
    this.gradingPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
  }
}
