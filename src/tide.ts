import { DataTexture, LinearFilter, LinearMipMapLinearFilter, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping } from 'three';
import { random } from './traffic.ts';

// A periodic height field keeps the seam out of the moving normal map.
// Generate it once and reuse it between patrols.
let ripple: DataTexture | undefined;
function ripples() {
  if (ripple) return ripple;
  const n = 256;
  const pixels = new Uint8Array(n * n * 4);
  const rng = random(724);
  const waves = Array.from({ length: 12 }, (_, i) => {
    const k = 2 + Math.floor(i * 1.57);
    const x = 1 + Math.floor(rng() * k * 0.74);
    return { x: rng() < 0.5 ? -x : x, z: k, phase: rng() * 6.283, weight: 1 / k };
  });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let a = 0,
        b = 0;
      for (const { x, z, phase, weight } of waves) {
        const slope = Math.cos(((x * i + z * j) * 2 * Math.PI) / n + phase) * weight;
        a += slope * x;
        b += slope * z;
      }
      const inv = 127 / Math.hypot(a, b, 6);
      const index = 4 * (i + n * j);
      pixels[index] = 128 - inv * a;
      pixels[index + 1] = 128 - inv * b;
      pixels[index + 2] = 128 + inv * 6;
      pixels[index + 3] = 255;
    }
  ripple = new DataTexture(pixels, n, n);
  ripple.wrapS = ripple.wrapT = RepeatWrapping;
  ripple.repeat.set(14, 20);
  ripple.generateMipmaps = true;
  ripple.minFilter = LinearMipMapLinearFilter;
  ripple.magFilter = LinearFilter;
  ripple.needsUpdate = true;
  return ripple;
}
export function seaSurface(storm: boolean) {
  const material = new MeshStandardMaterial({
    color: storm ? '#1a616c' : '#126e83',
    roughness: storm ? 0.33 : 0.24,
    metalness: 0.22,
    normalMap: ripples(),
  });
  material.normalScale.setScalar(storm ? 0.81 : 0.48);
  const clock = { value: 0 };
  // Moving the swells in the vertex shader avoids recomputing a whole mesh on the CPU.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crewTime = clock;
    shader.vertexShader =
      'uniform float crewTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.y += 0.082*sin(position.z*1.37+crewTime*2.0+position.x*.33)+.062*cos(position.x*1.4+crewTime*.9);
  `,
      );
  };
  const surface = new Mesh(new PlaneGeometry(190, 260, 96, 128).rotateX(-Math.PI / 2), material);
  surface.position.z = -114;
  surface.receiveShadow = true;
  return {
    surface,
    update(t: number) {
      clock.value = t;
      material.normalMap!.offset.set(0.033 * t + 0.01 * Math.sin(t), 0.064 * t);
    },
  };
}
