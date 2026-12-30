import * as THREE from 'three';
import { TRAIN_PORTAL_X, TUNNEL_PORTAL_Z, TRAIN_TUNNEL, RIVER_TUNNEL } from './trainPath';
import { SOUTH_RAIL_Z } from '../mapBounds';

export interface ValleyDimensions {
  /** Tổng kích thước địa hình núi bao quanh (mặc định 420x420) */
  totalSize: number;
  /** Nửa chiều rộng & chiều sâu vùng phẳng bên trong đường ray (giữ nguyên tọa độ game cũ) */
  flatHalfWidth: number;
  flatHalfDepth: number;
  centerZ?: number;
  /** Tọa độ X trung tâm con sông và nửa bề rộng lòng sông */
  riverCenterX: number;
  riverHalfWidth: number;
  /** Độ phân giải lưới theo preset (128 / 200 / 280) */
  segments: number;
}

// Fast deterministic 2D value noise + Ridged Multifractal FBM
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return value;
}

function ridgedFbm(x: number, y: number, octaves = 5): number {
  let value = 0;
  let amp = 0.55;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    let n = 1.0 - Math.abs(noise2D(x * freq, y * freq) * 2.0 - 1.0);
    n = n * n * weight;
    weight = THREE.MathUtils.clamp(n * 1.8, 0.0, 1.0);
    value += n * amp;
    freq *= 2.12;
    amp *= 0.46;
  }
  return value;
}

function roundedBoxSDF(px: number, pz: number, bx: number, bz: number, r: number): number {
  const qx = Math.abs(px) - bx + r;
  const qz = Math.abs(pz) - bz + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}

export function sampleValleyHeight(x: number, z: number, dims: ValleyDimensions): number {
  z -= dims.centerZ ?? 0;
  // Khoảng cách SDF từ vùng phẳng bo góc (khớp đường ray bo 4 góc như ảnh chụp)
  const distOutsideFlat = roundedBoxSDF(x, z, dims.flatHalfWidth, dims.flatHalfDepth, 0);

  // Giữ phẳng hoàn toàn trong khu vực canh tác và đường ray
  if (distOutsideFlat <= 0 && -z <= dims.flatHalfDepth - 1) {
    return 0;
  }

  // Domain warping tạo khe núi & sườn đá uốn lượn tự nhiên
  const warpX = fbm(x * 0.012 + 3.1, z * 0.012 - 1.7, 3) * 18.0;
  const warpZ = fbm(x * 0.012 - 4.4, z * 0.012 + 2.6, 3) * 18.0;

  const ridge = ridgedFbm((x + warpX) * 0.014, (z + warpZ) * 0.014, 5);
  const macro = fbm((x - warpX * 0.5) * 0.008, (z + warpZ * 0.5) * 0.008, 4);

  // A broad talus shelf leads to the steep side walls; the southern edge
  // remains open. Only local rock masses cover the three northern tunnels.
  const side = Math.max(0, Math.abs(x) - dims.flatHalfWidth);
  const talus = THREE.MathUtils.smoothstep(side, 0, 6) * 4;
  // Broad broken shelves add strata without touching the flat construction area.
  const strata = Math.max(0, Math.sin(side * .68 + macro * 5)) * (1.5 + ridge * 2.5);
  const cliff = THREE.MathUtils.smoothstep(side, 5, 15) * (46 + ridge * 24 + macro * 10 + strata);
  const hill = (center:number,width:number) => Math.exp(-Math.pow((x-center)/width,2));
  const portalRock = Math.min(1.02, hill(-TRAIN_PORTAL_X,10.2)*.94 + hill(dims.riverCenterX,10.6)*.98 + hill(TRAIN_PORTAL_X,10.2)*.94 + .03*Math.max(0,Math.sin(x*.15+z*.07)));
  const northStart = THREE.MathUtils.smoothstep(-z, dims.flatHalfDepth - 1, dims.flatHalfDepth + 3.5);
  const northEnd = 1 - THREE.MathUtils.smoothstep(-z, dims.flatHalfDepth + 20, dims.flatHalfDepth + 30);
  // A low bank conceals the rear rail loop while leaving the distant skyline open.
  const railBank = THREE.MathUtils.smoothstep(-z, dims.flatHalfDepth + 19, dims.flatHalfDepth + 23)
    * (1 - THREE.MathUtils.smoothstep(-z, dims.flatHalfDepth + 32, dims.flatHalfDepth + 36))
    * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 29, 36)) * 5;
  return Math.max(talus + cliff, 11.4 * portalRock * northStart * northEnd, railBank);
}

const portalCutout = /* glsl */ `
  for (int i = 0; i < 3; i++) {
    vec4 portal = uPortals[i];
    float dx = abs(vPortalWorld.x - portal.x);
    if (dx < portal.z && vPortalWorld.z < portal.y + 0.8 && vPortalWorld.z > portal.y - 14.0) {
      float arch = portal.w + sqrt(max(0.0, portal.z * portal.z - dx * dx));
      if (vPortalWorld.y > 0.04 && vPortalWorld.y < arch) discard;
    }
  }
`;

export function createCinematicValleyMesh(
  dims: ValleyDimensions,
  setupCsmMaterial?: (mat: THREE.Material) => void
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(dims.totalSize, dims.totalSize, dims.segments, dims.segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + (dims.centerZ ?? 0);
    pos.setZ(i, z);
    pos.setY(i, sampleValleyHeight(x, z, dims));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
    flatShading: false,
  });

  const portals = [
    new THREE.Vector4(-TRAIN_PORTAL_X, TUNNEL_PORTAL_Z, TRAIN_TUNNEL.halfWidth, TRAIN_TUNNEL.spring),
    new THREE.Vector4(dims.riverCenterX, TUNNEL_PORTAL_Z, RIVER_TUNNEL.halfWidth, RIVER_TUNNEL.spring),
    new THREE.Vector4(TRAIN_PORTAL_X, TUNNEL_PORTAL_Z, TRAIN_TUNNEL.halfWidth, TRAIN_TUNNEL.spring),
  ];

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRiverX = { value: dims.riverCenterX };
    shader.uniforms.uRiverHalfW = { value: dims.riverHalfWidth };
    shader.uniforms.uFlatHalfW = { value: dims.flatHalfWidth };
    shader.uniforms.uFlatHalfD = { value: dims.flatHalfDepth };
    shader.uniforms.uSouthRailZ = { value: SOUTH_RAIL_Z };
    shader.uniforms.uPortals = { value: portals };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vPortalWorld;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPortalWorld = vWorldPos;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uRiverX;
        uniform float uRiverHalfW;
        uniform float uFlatHalfW;
        uniform float uFlatHalfD;
        uniform float uSouthRailZ;
        uniform vec4 uPortals[3];
        varying vec3 vPortalWorld;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        float vHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(vHash(i), vHash(i + vec2(1.0, 0.0)), u.x),
            mix(vHash(i + vec2(0.0, 1.0)), vHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float vFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * vNoise(p);
            p = rot * p * 2.05;
            a *= 0.5;
          }
          return v;
        }
        // Triplanar rock texture giúp vách đá dựng đứng cực kỳ sắc nét, không bị giãn UV
        float triplanarRock(vec3 p, vec3 n) {
          vec3 blend = pow(abs(n), vec3(4.0));
          blend /= max(dot(blend, vec3(1.0)), 0.0001);
          float strataY = vFbm(vec2(p.x * 0.25 + p.z * 0.25, p.y * 0.85));
          float xProj = vFbm(vec2(p.z * 0.35, p.y * 0.95));
          float zProj = vFbm(vec2(p.x * 0.35, p.y * 0.95));
          float detail = vFbm(p.xz * 1.4) * 0.35;
          return (xProj * blend.x + strataY * blend.y + zProj * blend.z) * 0.78 + detail * 0.22;
        }
        `
      )
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${portalCutout}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        #include <color_fragment>
        vec3 wn = normalize(vWorldNormal);
        float h = vWorldPos.y;
        float slope = 1.0 - clamp(wn.y, 0.0, 1.0); // 0 = phẳng, 1 = thẳng đứng

        // 1. Sàn thung lũng cỏ đa tầng (xóa hoàn toàn màu xanh bệt)
        float macroPatch = vFbm(vWorldPos.xz * 0.032);
        float midGrass = vFbm(vWorldPos.xz * 0.19);
        float microBlade = vNoise(vWorldPos.xz * 2.6);

        vec3 lushGrass = vec3(0.22, 0.45, 0.055);
        vec3 dryMeadow = vec3(0.35, 0.56, 0.08);
        vec3 deepMoss  = vec3(0.11, 0.30, 0.035);
        vec3 valleyCol = mix(deepMoss, lushGrass, smoothstep(0.22, 0.72, macroPatch));
        valleyCol = mix(valleyCol, dryMeadow, smoothstep(0.50, 0.86, midGrass) * 0.48);
        valleyCol *= (0.91 + 0.19 * microBlade);

        // Đất ẩm & sỏi cát dọc hai bên bờ sông
        float riverEdge = abs(vWorldPos.x - uRiverX) - uRiverHalfW;
        float bankMask = 1.0 - smoothstep(-0.5, 3.2, riverEdge);
        vec3 wetSoil = vec3(0.22, 0.18, 0.13) * (0.85 + 0.3 * microBlade);
        valleyCol = mix(valleyCol, wetSoil, bankMask * (1.0 - smoothstep(0.2, 1.8, h)));

        // Dải sỏi mỏng bám quanh hành lang đường ray
        float sideBand = abs(abs(vWorldPos.x) - 27.72);
        float southBand = abs(vWorldPos.z - uSouthRailZ);
        float sideMask = (1.0 - smoothstep(0.9, 2.3, sideBand)) * smoothstep(-33.0, -26.0, vWorldPos.z);
        float southMask = (1.0 - smoothstep(0.9, 2.3, southBand)) * (1.0 - smoothstep(24.0, 29.0, abs(vWorldPos.x)));
        float gravelMask = max(sideMask, southMask) * (1.0 - smoothstep(0.3, 1.5, h));
        vec3 gravelCol = vec3(0.36, 0.34, 0.31) * (0.8 + 0.4 * vNoise(vWorldPos.xz * 4.5));
        valleyCol = mix(valleyCol, gravelCol, gravelMask * 0.55);

        // 2. Vách đá granite/đá vôi sắc nét (Triplanar + tầng địa chất + khe tối cavity)
        float rockTex = triplanarRock(vWorldPos, wn);
        float strata = sin(vWorldPos.y * 1.45 + vFbm(vWorldPos.xz * 0.12) * 5.0) * 0.5 + 0.5;
        vec3 rockDark = vec3(0.12, 0.14, 0.16);
        vec3 rockLight = vec3(0.41, 0.42, 0.44);
        vec3 cliffCol = mix(rockDark, rockLight, clamp(rockTex * 0.75 + strata * 0.25, 0.0, 1.0));
        float verticalVeins = vFbm(vec2(vWorldPos.x * 1.1 + vWorldPos.z * .85, vWorldPos.y * .045));
        cliffCol *= mix(.65, 1.12, verticalVeins);
        // Khe nứt tối tạo độ sắc nét
        float crevice = smoothstep(0.22, 0.55, rockTex);
        cliffCol *= (0.68 + 0.36 * crevice);

        float rockBlend = smoothstep(0.16, 0.36, slope + (rockTex - 0.5) * 0.14);
        float tunnelHillsMask = (1.0 - smoothstep(-31.0, -28.0, vWorldPos.z))
                              * (1.0 - smoothstep(32.5, 36.5, abs(vWorldPos.x)))
                              * (1.0 - smoothstep(11.5, 16.0, h));
        rockBlend *= (1.0 - tunnelHillsMask * 0.88);
        vec3 surfaceCol = mix(valleyCol, cliffCol, rockBlend);

        // 3. Tuyết mịn trên đỉnh cao & sườn hứng tuyết
        float snowLine = 32.0 + (macroPatch - 0.5) * 14.0;
        float snowHeightMask = smoothstep(snowLine, snowLine + 14.0, h);
        float snowSlopeMask = 1.0 - smoothstep(0.34, 0.58, slope);
        float snowMask = snowHeightMask * snowSlopeMask;
        vec3 snowCol = vec3(0.89, 0.92, 0.96) * (0.94 + 0.08 * microBlade);
        surfaceCol = mix(surfaceCol, snowCol, snowMask);

        // Hốc tối nhẹ ở chân núi (ambient occlusion địa hình)
        float baseAO = mix(0.84, 1.0, smoothstep(0.0, 6.0, h) * 0.5 + 0.5);
        diffuseColor.rgb *= surfaceCol * baseAO;
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        float rRiverEdge = abs(vWorldPos.x - uRiverX) - uRiverHalfW;
        float rWet = 1.0 - smoothstep(-0.3, 1.6, rRiverEdge);
        float rSnow = smoothstep(34.0, 48.0, vWorldPos.y) * (1.0 - smoothstep(0.34, 0.58, 1.0 - clamp(normalize(vWorldNormal).y, 0.0, 1.0)));
        roughnessFactor = mix(roughnessFactor, 0.38, rWet * 0.7);
        roughnessFactor = mix(roughnessFactor, 0.52, rSnow * 0.6);
        `
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
        #include <normal_fragment_maps>
        // Micro-bump màn hình giúp vách đá & nền cỏ có chiều sâu khi đón nắng xiên
        float bumpDetail = vNoise(vWorldPos.xz * 1.8 + vWorldPos.y * .35);
        vec3 dPx = dFdx(vWorldPos);
        vec3 dPy = dFdy(vWorldPos);
        float dHx = dFdx(bumpDetail);
        float dHy = dFdy(bumpDetail);
        vec3 surfGrad = normalize(cross(dPx, dPy) + vec3(0.0, 0.0001, 0.0));
        vec3 bumpWorld = normalize(normalize(vWorldNormal) - (dPx * dHx + dPy * dHy) * 1.4 + surfGrad * 0.0);
        normal = normalize(mix(normal, normalize((viewMatrix * vec4(bumpWorld, 0.0)).xyz), 0.32));
        `
      );
  };

  if (setupCsmMaterial) setupCsmMaterial(mat);

  const mesh = new THREE.Mesh(geo, mat);
  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depthMaterial.onBeforeCompile = shader => {
    shader.uniforms.uPortals = { value: portals };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPortalWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPortalWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uPortals[3];\nvarying vec3 vPortalWorld;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${portalCutout}`);
  };
  mesh.customDepthMaterial = depthMaterial;
  mesh.name = 'CinematicValleyTerrain';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/** Gắn hiệu ứng gió lướt qua rừng thông & bụi cỏ cho InstancedMesh */
export function attachWindSwayShader(
  material: THREE.MeshStandardMaterial,
  windStrength = 0.14
): { uTime: THREE.IUniform<number> } {
  const uTime: THREE.IUniform<number> = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uTime;
    shader.uniforms.uWindStrength = { value: windStrength };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindStrength;`
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vec4 instWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          instWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float heightWeight = clamp(position.y * 0.25, 0.0, 1.5);
        float gust = sin(uWindTime * 1.6 + instWorld.x * 0.14 + instWorld.z * 0.11)
                   + 0.4 * sin(uWindTime * 3.1 + instWorld.x * 0.31);
        transformed.x += gust * uWindStrength * heightWeight * heightWeight;
        transformed.z += gust * uWindStrength * 0.55 * heightWeight * heightWeight;
        `
      );
  };
  return { uTime };
}

/** Rải rừng thông / tảng đá bằng InstancedMesh dọc chân núi (không đè lên ruộng & đường ray) */
export function scatterAlpineInstances(
  sourceMesh: THREE.Mesh,
  count: number,
  dims: ValleyDimensions,
  options: {
    minScale: number;
    maxScale: number;
    maxSlope: number;
    minHeight: number;
    maxHeight: number;
    seed?: number;
    colorPalette?: number[];
    clusteredForest?: boolean;
  }
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(sourceMesh.geometry, sourceMesh.material, count);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const halfExtent = dims.totalSize * 0.44;

  let placed = 0;
  let attempts = 0;
  const maxAttempts = count * (options.clusteredForest ? 40 : 12);

  while (placed < count && attempts < maxAttempts) {
    attempts++;
    const seed = options.seed ?? 0;
    const x = (hash2(attempts * 1.13, 7.3 + seed) * 2 - 1) * halfExtent;
    const z = (hash2(19.7 + seed, attempts * 1.71) * 2 - 1) * halfExtent + (dims.centerZ ?? 0);

    if (options.clusteredForest && (Math.abs(x) < dims.flatHalfWidth + 4 || noise2D(x * .13 + seed, z * .13) < .38)) continue;
    // Keep the decorative hillside railway clear of scattered rocks and trees.
    if (x > -44.5 && x < -39.5 && z > -25 && z < 35) continue;

    // Tránh hoàn toàn lõi canh tác & hành lang đường ray (+4m đệm an toàn)
    const sdf = roundedBoxSDF(x, z - (dims.centerZ ?? 0), dims.flatHalfWidth + 4.0, dims.flatHalfDepth + 4.0, 0);
    if (sdf < 0) continue;

    // Tránh đè trực tiếp lên lòng sông
    if (Math.abs(x - dims.riverCenterX) < dims.riverHalfWidth + 3.0) continue;
    if (z < (dims.centerZ ?? 0) - dims.flatHalfDepth + 5 && (Math.abs(x - TRAIN_PORTAL_X) < 5 || Math.abs(x + TRAIN_PORTAL_X) < 5)) continue;

    const y = sampleValleyHeight(x, z, dims);
    if (y < options.minHeight || y > options.maxHeight) continue;

    // Ước lượng độ dốc tại điểm đặt
    const hx = sampleValleyHeight(x + 1.0, z, dims) - y;
    const hz = sampleValleyHeight(x, z + 1.0, dims) - y;
    const slope = Math.hypot(hx, hz);
    if (slope > options.maxSlope) continue;

    const scale = THREE.MathUtils.lerp(
      options.minScale,
      options.maxScale,
      hash2(attempts * 3.7, placed * 2.1)
    );

    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set(
      (hash2(placed, 1.1) - 0.5) * 0.08,
      hash2(placed, 2.3) * Math.PI * 2,
      (hash2(placed, 3.7) - 0.5) * 0.08
    );
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);

    if (options.colorPalette && options.colorPalette.length > 0) {
      const hex = options.colorPalette[placed % options.colorPalette.length];
      color.setHex(hex).offsetHSL(0, (hash2(placed, 9.1) - 0.5) * 0.08, (hash2(placed, 5.4) - 0.5) * 0.08);
      inst.setColorAt(placed, color);
    }

    placed++;
  }

  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}
