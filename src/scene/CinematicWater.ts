import * as THREE from 'three';

export interface CinematicWaterConfig {
  width: number;
  length: number;
  centerX: number;
  centerZ: number;
  waterY: number;
  bridgeZ?: number;
  portalZ?: number;
  segments?: number;
  stream?: boolean;
  confluenceX?:number;
}

export class CinematicWater {
  public group = new THREE.Group();
  public mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;

  constructor(config: CinematicWaterConfig) {
    const geo = new THREE.PlaneGeometry(config.width, config.length, Math.max(4, Math.round((config.segments ?? 140) / 6)), config.segments ?? 140);
    geo.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: config.stream ? THREE.DoubleSide : THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-0.6, 0.4, -0.6).normalize() },
        uSunColor: { value: new THREE.Color(0xffd9a0) },
        uSkyColor: { value: new THREE.Color(0x9bc4e8) },
        uShallowColor: { value: new THREE.Color(0x3f8f8b) },
        uDeepColor: { value: new THREE.Color(0x0f3b4a) },
        uBridgeZ: { value: config.bridgeZ ?? 0 },
        uHasBridge: { value: config.bridgeZ === undefined ? 0 : 1 },
        uHalfWidth: { value: config.width * 0.5 },
        uCenterX: { value: config.centerX },
        uPortalZ: { value: config.portalZ ?? -1000 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float wave = sin(pos.z * 0.9 - uTime * 2.4 + pos.x * 0.6) * 0.035
                     + cos(pos.z * 1.7 - uTime * 3.1 - pos.x * 1.1) * 0.02;
          pos.y += wave;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform float uBridgeZ;
        uniform float uHasBridge;
        uniform float uHalfWidth;
        uniform float uCenterX;
        uniform float uPortalZ;

        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          // 2 lớp sóng chảy xuôi dòng theo trục Z
          vec2 uv1 = vWorldPos.xz * vec2(0.55, 0.32) + vec2(0.0, -uTime * 0.65);
          vec2 uv2 = vWorldPos.xz * vec2(1.15, 0.72) + vec2(uTime * 0.08, -uTime * 1.12);
          float n1 = noise(uv1);
          float n2 = noise(uv2);
          float ripple = n1 * 0.6 + n2 * 0.4;

          // Pháp tuyến gợn sóng
          vec3 N = normalize(vec3((n1 - 0.5) * 0.28 + (n2 - 0.5) * 0.18, 1.0, (n2 - 0.5) * 0.26));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Độ sâu tăng dần từ bờ vào giữa dòng
          float edgeDist = ${config.stream ? 'clamp(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0, 1.0)' : 'clamp(1.0 - abs(vWorldPos.x - uCenterX) / max(uHalfWidth, 0.01), 0.0, 1.0)'};
          float depthFactor = smoothstep(0.0, 0.65, edgeDist);
          vec3 waterCol = mix(uShallowColor, uDeepColor, depthFactor);

          // Phản chiếu Fresnel & tia nắng lấp lánh trên mặt nước
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
          waterCol = mix(waterCol, uSkyColor * 1.05, clamp(fresnel * 0.85, 0.06, 0.82));

          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 180.0) * 1.85;
          waterCol += uSunColor * spec;

          // Bọt trắng dọc mép bờ & dưới gầm cầu
          float shoreFoam = (1.0 - smoothstep(0.03, 0.24, edgeDist)) * smoothstep(0.45, 0.75, ripple);
          float bridgeDist = abs(vWorldPos.z - uBridgeZ);
          float bridgeFoam = uHasBridge * (1.0 - smoothstep(0.3, 1.4, bridgeDist)) * smoothstep(0.52, 0.8, ripple) * 0.65;
          float portalFoam = (1.0 - smoothstep(0.2, 2.2, abs(vWorldPos.z - uPortalZ))) * smoothstep(0.5, 0.8, ripple) * 0.4;
          float foam = clamp(shoreFoam + bridgeFoam + portalFoam, 0.0, 1.0);
          waterCol = mix(waterCol, vec3(0.93, 0.96, 0.98), foam * 0.75);
          float tunnelShade = smoothstep(0.0, 12.0, uPortalZ - vWorldPos.z);
          waterCol = mix(waterCol, vec3(0.015, 0.028, 0.035), tunnelShade * .88);

          float alpha = mix(0.48, 0.70, smoothstep(0.0, 0.25, edgeDist));
          float confluenceFade = ${config.confluenceX === undefined ? '1.0' : `smoothstep(${(config.confluenceX-.05).toFixed(3)}, ${(config.confluenceX+.8).toFixed(3)}, vWorldPos.x)`};
          gl_FragColor = vec4(waterCol, clamp(alpha + foam * 0.15 + tunnelShade * .2, 0.0, 0.9) * confluenceFade);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.raycast = () => null;
    this.mesh.userData.noShadow = true;
    this.mesh.renderOrder = 2;
    this.mesh.position.set(config.centerX, config.waterY, config.centerZ);
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);

  }

  update(deltaSeconds: number, sunDirection: THREE.Vector3, isNight: boolean, elapsed?:number): void {
    this.material.uniforms.uTime.value = elapsed ?? this.material.uniforms.uTime.value + deltaSeconds;
    this.material.uniforms.uSunDir.value.copy(sunDirection);
    this.material.uniforms.uSkyColor.value.setHex(isNight ? 0x1d2d45 : 0x9bc4e8);
    this.material.uniforms.uSunColor.value.setHex(isNight ? 0x8fb8ff : 0xffd9a0);

  }

  setBridge(row: number | undefined): void {
    this.material.uniforms.uHasBridge.value = row === undefined ? 0 : 1;
    if (row !== undefined) this.material.uniforms.uBridgeZ.value = row;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
