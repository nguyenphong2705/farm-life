import * as THREE from 'three';

function hash(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), u),
    THREE.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v,
  );
}

function ridges(x: number, z: number): number {
  let sum = 0, amplitude = .5, weight = 0;
  for (let octave = 0; octave < 5; octave++) {
    const ridge = 1 - Math.abs(noise(x, z) * 2 - 1);
    sum += ridge * ridge * amplitude;
    weight += amplitude;
    x = x * 2.03 + 13.1; z = z * 2.03 - 7.7; amplitude *= .5;
  }
  return sum / weight;
}

/** The railway and farm lie inside this flat rectangular core. */
export function valleyHeight(x: number, z: number): number {
  const distance = Math.max(Math.abs(x), Math.abs(z - 4));
  const mask = THREE.MathUtils.smoothstep(distance, 34, 51);
  const wx = x * .055 + (noise(x * .032, z * .032) - .5) * 2;
  const wz = z * .055 + (noise(x * .032 + 23, z * .032 - 17) - .5) * 2;
  return mask * (3 + 29 * ridges(wx, wz));
}

/** One indexed mesh, smooth normals and altitude/slope colours. */
export function createValleyGeometry(): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(150, 150, 280, 280);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i) + 4;
    positions.setY(i, valleyHeight(x, z) - .08);
    positions.setZ(i, z);
  }
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal');
  const values = new Float32Array(positions.count * 3);
  const grass = new THREE.Color('#6c9556'), rock = new THREE.Color('#777b73'), snow = new THREE.Color('#e6ece7');
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i), h = positions.getY(i);
    const slope = 1 - Math.max(0, normals.getY(i));
    const stone = THREE.MathUtils.smoothstep(slope, .12, .5);
    const white = THREE.MathUtils.smoothstep(h, 14, 22) * (1 - THREE.MathUtils.smoothstep(slope, .3, .8));
    color.copy(grass).multiplyScalar(.8 + noise(x * .13, z * .13) * .35).lerp(rock, stone).lerp(snow, white);
    values[i * 3] = color.r; values[i * 3 + 1] = color.g; values[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
