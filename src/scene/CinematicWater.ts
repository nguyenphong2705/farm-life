import * as THREE from 'three';

export interface CinematicWaterConfig {
  width: number;
  length: number;
  centerX: number;
  centerZ: number;
  waterY: number;
  bridgeZ?: number;
  waterfallPos?: THREE.Vector3;
}

export class CinematicWater {
  public group = new THREE.Group();
  public mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private mistPoints: THREE.Points | null = null;
  private mistPositions: Float32Array | null = null;
  private waterfallOrigin: THREE.Vector3 | null = null;

  constructor(config: CinematicWaterConfig) {
    const geo = new THREE.PlaneGeometry(config.width, config.length, 24, 140);
    geo.rotateX(-Math.PI / 2);

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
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
          float edgeDist = clamp(1.0 - abs(vWorldPos.x - uCenterX) / max(uHalfWidth, 0.01), 0.0, 1.0);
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
          float foam = clamp(shoreFoam + bridgeFoam, 0.0, 1.0);
          waterCol = mix(waterCol, vec3(0.93, 0.96, 0.98), foam * 0.75);

          float alpha = mix(0.48, 0.70, smoothstep(0.0, 0.25, edgeDist));
          gl_FragColor = vec4(waterCol, clamp(alpha + foam * 0.15, 0.0, 0.85));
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

    if (config.waterfallPos) {
      this.waterfallOrigin = config.waterfallPos.clone();
      this.createWaterfallMist(config.waterfallPos);
    }
  }

  private createWaterfallMist(origin: THREE.Vector3): void {
    const count = 60;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x + (Math.random() - 0.5) * 2.0;
      positions[i * 3 + 1] = origin.y + Math.random() * 2.0;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 1.6;
    }
    this.mistPositions = positions;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xeaf4fa,
      size: 0.22,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    this.mistPoints = new THREE.Points(geo, mat);
    this.group.add(this.mistPoints);
  }

  update(deltaSeconds: number, sunDirection: THREE.Vector3, isNight: boolean): void {
    this.material.uniforms.uTime.value += deltaSeconds;
    this.material.uniforms.uSunDir.value.copy(sunDirection);
    this.material.uniforms.uSkyColor.value.setHex(isNight ? 0x1d2d45 : 0x9bc4e8);
    this.material.uniforms.uSunColor.value.setHex(isNight ? 0x8fb8ff : 0xffd9a0);

    if (this.mistPoints && this.mistPositions && this.waterfallOrigin) {
      for (let i = 0; i < this.mistPositions.length; i += 3) {
        this.mistPositions[i + 1] += deltaSeconds * 0.9;
        this.mistPositions[i] += Math.sin(this.material.uniforms.uTime.value + i) * deltaSeconds * 0.25;
        if (this.mistPositions[i + 1] > this.waterfallOrigin.y + 2.5) {
          this.mistPositions[i] = this.waterfallOrigin.x + (Math.random() - 0.5) * 2.0;
          this.mistPositions[i + 1] = this.waterfallOrigin.y + 0.2;
          this.mistPositions[i + 2] = this.waterfallOrigin.z + (Math.random() - 0.5) * 1.6;
        }
      }
      this.mistPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  setBridge(row: number | undefined): void {
    this.material.uniforms.uHasBridge.value = row === undefined ? 0 : 1;
    if (row !== undefined) this.material.uniforms.uBridgeZ.value = row;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    if (this.mistPoints) {
      this.mistPoints.geometry.dispose();
      (this.mistPoints.material as THREE.Material).dispose();
    }
  }
}
