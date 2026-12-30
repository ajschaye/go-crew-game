/** Fire, smoke and water. */
import { HoseGeometry } from './hose.ts';
import {
  MeshBasicMaterial,
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

const FIRE = /* glsl */ `
  varying vec2 vUv;
  uniform float time, seed, life;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return soft(p) * 0.5 + soft(p * 2.1 + 3.0) * 0.27 + soft(p * 4.3 + 7.0) * 0.15 + soft(p * 8.7) * 0.08; }
  void main() {
    vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
    float t = time * 1.5 + seed * 17.0;
    // The flame bends more the higher it gets.
    p.x += (fbm(vec2(p.x * 1.6 + seed, p.y * 1.7 - t)) - 0.5) * 1.15 * p.y;
    float n = fbm(vec2(p.x * 2.6 + seed * 5.0, p.y * 2.1 - t * 1.25));
    float body = 1.0 - pow(abs(p.x) / (0.74 * (1.0 - p.y * 0.62)), 2.0);
    float heat = body * 1.15 + n * 1.25 - p.y * 1.75 - 0.42;
    heat *= smoothstep(0.0, 0.09, p.y) * life;
    float a = smoothstep(0.02, 0.42, heat);
    vec3 c = mix(vec3(0.75, 0.07, 0.01), vec3(1.0, 0.36, 0.03), smoothstep(0.08, 0.42, heat));
    c = mix(c, vec3(1.0, 0.76, 0.22), smoothstep(0.4, 0.8, heat));
    c = mix(c, vec3(1.0, 0.95, 0.72), smoothstep(0.8, 1.25, heat));
    gl_FragColor = vec4(c * (1.0 + heat), a * 0.95);
  }`;
const sheet = new PlaneGeometry(1, 1).translate(0, 0.5, 0);

let puff: CanvasTexture | undefined;
/** A soft round cloud with lumpy edges. */
function puffPicture(): CanvasTexture {
  if (puff) return puff;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  for (let n = 0; n < 26; n++) {
    const [r, turn] = [Math.sqrt((n * 0.618) % 1) * 30, n * 2.4];
    const [x, y, size] = [64 + r * Math.cos(turn), 64 + r * Math.sin(turn), 20 + (n % 5) * 4];
    const blob = pen.createRadialGradient(x, y, 0, x, y, size);
    blob.addColorStop(0, 'rgba(255,255,255,.16)');
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = blob;
    pen.fillRect(0, 0, 128, 128);
  }
  puff = new CanvasTexture(canvas);
  puff.colorSpace = SRGBColorSpace;
  return puff;
}

/** A flame that faces the camera. `life` runs from 1 to 0 as it goes out. */
export class Flame extends Group {
  life = 1;
  private material: ShaderMaterial;
  private smoke: Smoke;

  constructor(size: number, seed: number, smoky = 5) {
    super();
    this.material = new ShaderMaterial({
      uniforms: { time: { value: 0 }, seed: { value: seed }, life: { value: 1 } },
      fragmentShader: FIRE,
      vertexShader:
        'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      transparent: true,
      depthWrite: false,
    });
    const fire = new Mesh(sheet, this.material);
    fire.scale.set(size * 1.15, size * 1.7, 1);
    fire.renderOrder = 2;
    this.smoke = new Smoke(smoky, size * 0.9, smoky > 4 ? '#1c1b1a' : '#524d46', seed);
    this.smoke.position.y = size * 0.9;
    this.add(this.smoke, fire);
  }

  update(seconds: number): void {
    this.material.uniforms.time!.value = seconds;
    this.material.uniforms.life!.value = this.life;
    // Water on a fire makes white steam.
    this.smoke.update(seconds, this.life * 0.61);
  }
}

/** Puffs that rise, grow and fade, again and again. */
export class Smoke extends Group {
  private puffs: Sprite[];
  private size: number;
  private seed: number;

  constructor(count: number, size: number, colour: string, seed = 0) {
    super();
    this.size = size;
    this.seed = seed;
    this.puffs = Array.from(
      { length: count },
      () => new Sprite(new SpriteMaterial({ map: puffPicture(), color: colour, transparent: true, depthWrite: false })),
    );
    if (count) this.add(...this.puffs);
  }

  update(seconds: number, strength: number): void {
    this.puffs.forEach((p, n) => {
      const t = (seconds * 0.22 + n / this.puffs.length + this.seed * 0.37) % 1;
      p.position.set(Math.sin(n * 2.3 + t * 2) * this.size * 0.4 * t + t * this.size * 0.8, t * this.size * 5, 0.1);
      p.scale.setScalar(this.size * (0.9 + t * 2.6));
      p.material.rotation = n + t * 1.4;
      p.material.opacity = Math.min(1, t * 6) * (1 - t) * strength;
      p.visible = strength > 0.01;
    });
  }
}

const DROPS = 260;
/** A stream of water from a hose, with spray where it lands. */
export class Water extends Group {
  private drops: Points;
  private stream = new Mesh(
    new HoseGeometry(),
    new MeshBasicMaterial({ color: '#bde9ff', opacity: 0.76, transparent: true, depthWrite: false }),
  );
  private path = Array.from({ length: 7 }, () => new Vector3());
  private spray = new Smoke(7, 0.55, '#eaf4fb');

  constructor() {
    super();
    const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.drops = new Points(
      shape,
      new PointsMaterial({
        map: puffPicture(),
        color: '#d8eefb',
        size: 0.42,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.drops.frustumCulled = false;
    this.stream.frustumCulled = false;
    this.add(this.drops, this.spray, this.stream);
    this.visible = false;
  }

  update(seconds: number, from: Vector3, to: Vector3, pressure = 1): void {
    const spots = this.drops.geometry.getAttribute('position');
    const length = from.distanceTo(to);
    const arc = (u: number) => 4.905 * (length / (11 + pressure * 9)) ** 2 * u * (1 - u);
    for (const [i, v] of this.path.entries()) {
      v.lerpVectors(from, to, i / 6);
      v.y += arc(i / 6);
    }
    this.stream.geometry.bend(this.path, pressure);
    const side = new Vector3()
      .subVectors(to, from)
      .cross(new Vector3(0, 1, 0))
      .normalize();
    for (let n = 0; n < DROPS; n++) {
      const t = (n / DROPS + seconds * 1.9) % 1;
      const wide = 0.03 + t * 0.32;
      const [a, b] = [Math.sin(n * 12.9898) * wide, Math.sin(n * 78.233) * wide];
      spots.setXYZ(
        n,
        from.x + (to.x - from.x) * t + side.x * a,
        from.y + (to.y - from.y) * t + arc(t) + b,
        from.z + (to.z - from.z) * t + side.z * a,
      );
    }
    spots.needsUpdate = true;
    this.spray.position.copy(to);
    this.spray.update(seconds * 3, 0.5);
  }
}
