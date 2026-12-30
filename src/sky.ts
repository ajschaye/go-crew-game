/** Draws a sky once, and lights the scene with it, so that paint and glass reflect the same sky that is on show. */
import {
  DirectionalLight,
  EquirectangularReflectionMapping,
  Fog,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
  Color,
  Group,
} from 'three';
import type { Weather } from './levels.ts';

type Mood = {
  top: string;
  low: string;
  ground: string;
  sun: string;
  sunPower: number;
  fog: string;
  near: number;
  clouds: number;
  stars: number;
  ambient: number;
  exposure: number;
};
export const MOODS: Record<Weather, Mood> = {
  dusk: {
    top: '#172253',
    low: '#9998da',
    ground: '#54516f',
    sun: '#f9ae91',
    sunPower: 1.25,
    fog: '#8f99d4',
    near: 31,
    clouds: 0.44,
    stars: 0.48,
    ambient: 2.65,
    exposure: 1.1,
  },
  sunset: {
    top: '#4b5393',
    low: '#ffab73',
    ground: '#ac6a49',
    sun: '#ffb067',
    sunPower: 3.6,
    fog: '#ffbc89',
    near: 44,
    clouds: 0.52,
    stars: 0,
    ambient: 1.48,
    exposure: 1.02,
  },
  dawn: {
    top: '#387cb7',
    low: '#ffdfc2',
    ground: '#887970',
    sun: '#ffcf90',
    sunPower: 3.1,
    fog: '#f5dec2',
    near: 33,
    clouds: 0.4,
    stars: 0,
    ambient: 1.22,
    exposure: 1,
  },
  day: {
    top: '#1c62c4',
    low: '#a9d2f2',
    ground: '#6d6f70',
    sun: '#ffedd0',
    sunPower: 3.4,
    fog: '#c2dcee',
    near: 50,
    clouds: 0.5,
    stars: 0,
    ambient: 0.95,
    exposure: 1.0,
  },
  night: {
    top: '#050a1c',
    low: '#26345c',
    ground: '#1a1d26',
    sun: '#a9bfff',
    sunPower: 1.5,
    fog: '#1b2546',
    near: 35,
    clouds: 0.25,
    stars: 1,
    ambient: 4.5,
    exposure: 1.3,
  },
  rain: {
    top: '#5d6b79',
    low: '#a8b4bd',
    ground: '#4c5054',
    sun: '#dfe8f2',
    sunPower: 0.8,
    fog: '#98a5af',
    near: 25,
    clouds: 1,
    stars: 0,
    ambient: 1.1,
    exposure: 0.95,
  },
};
const SUN = new Vector3(-0.27, 0.8, 0.5).normalize();
/** Where the bright spot is in the picture: ahead of the player, unlike the light, which has to show the back of the vehicle. */
const SUN_SEEN = new Vector3(-0.62, 0.42, -0.66).normalize();

const SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 top, low, ground, haze, sun, dir;
  uniform float clouds, stars, power, lamp;
  float hash(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float t = 0.0, a = 0.5; for (int i = 0; i < 7; i++) { t += a * soft(p); p = p * 2.03 + 17.1; a *= 0.5; } return t; }
  void main() {
    float yaw = (vUv.x - 0.5) * 6.2831853, up = (vUv.y - 0.5) * 3.1415927;
    vec3 d = vec3(cos(up) * cos(yaw), sin(up), cos(up) * sin(yaw));
    vec3 c = mix(low, top, pow(max(d.y, 0.0), 0.55));
    float near = max(dot(d, dir), 0.0);
    c += sun * (pow(near, 6.0) * 0.16 + pow(near, 60.0) * 0.35 + pow(near, 2500.0) * 14.0) * power;
    if (d.y > 0.0) {
      vec2 p = d.xz / (d.y + 0.16) * 1.15;
      float n = fbm(p + fbm(p * 0.7) * 0.8), thick = fbm(p + dir.xz * 0.16 + 3.0);
      float cover = smoothstep(0.72 - clouds * 0.4, 1.02 - clouds * 0.4, n) * smoothstep(0.0, 0.14, d.y);
      vec3 lit = mix(low * 0.72, mix(low, vec3(1.0), 0.7) * 1.25, clamp(1.35 - thick * 1.3 + (1.0 - cover) * 0.4, 0.0, 1.0));
      if (stars > 0.5) {
        vec2 g = vec2(yaw * 90.0, up * 90.0), id = floor(g);
        float s = step(0.988, hash(id)) * smoothstep(0.35, 0.0, length(fract(g) - 0.5));
        c += s * (0.5 + hash(id + 4.0)) * (1.0 - cover);
        lit = low * 0.6;
      }
      c = mix(c, lit, cover * 0.92);
    }
    // The far distance has the colour of the fog, so that the land melts into it.
    if (lamp < 0.5) {
      c = mix(c, haze, smoothstep(0.16, 0.0, d.y));
      c = mix(c, ground, smoothstep(-0.3, -0.6, d.y));
    } else {
      // Light in a real street has bounced off walls and ground, so it is less blue than the sky.
      c = mix(c, vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(1.04, 1.0, 0.95), 0.62);
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

export type Sky = { picture: Texture; light: Texture };
const skies = new Map<string, Sky & { release: () => void }>();

export function clearSkies() {
  for (const sky of skies.values()) sky.release();
  skies.clear();
}
export function skyFor(renderer: WebGLRenderer, weather: Weather): Sky {
  const size = renderer.getPixelRatio() < 1 ? 1024 : 2048;
  const key = weather + size;
  let sky = skies.get(key);
  if (sky) return sky;
  // A half-float panorama and its lighting map occupy several megabytes each.
  // The current weather and the showroom fit in a two-entry cache.
  if (skies.size >= 2) {
    const oldest = skies.keys().next().value!;
    skies.get(oldest)!.release();
    skies.delete(oldest);
  }
  const mood = MOODS[weather];
  const target = new WebGLRenderTarget(size, size / 2, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const uniforms = Object.fromEntries(
    Object.entries({
      top: new Color(mood.top),
      low: new Color(mood.low),
      ground: new Color(mood.ground),
      haze: new Color(mood.fog),
      sun: new Color(mood.sun),
      dir: weather === 'dusk' || weather === 'sunset' || weather === 'dawn' ? new Vector3(-0.38, 0.125, -0.92).normalize() : SUN_SEEN,
      clouds: mood.clouds,
      stars: mood.stars,
      lamp: 0,
      power: weather === 'rain' ? 0.05 : weather === 'night' ? 0.12 : 1,
    }).map(([name, value]) => [name, { value }]),
  );
  const material = new ShaderMaterial({
    uniforms,
    fragmentShader: SHADER,
    depthTest: false,
    toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  });
  const sheet = new Mesh(new PlaneGeometry(2, 2), material);
  sheet.frustumCulled = false;
  const lamp = target.clone();
  const before = renderer.getRenderTarget();
  const scene = new Scene().add(sheet);
  for (const [n, to] of [target, lamp].entries()) {
    uniforms.lamp!.value = n;
    renderer.setRenderTarget(to);
    renderer.render(scene, new OrthographicCamera());
    to.texture.mapping = EquirectangularReflectionMapping;
    to.texture.wrapS = RepeatWrapping;
  }
  renderer.setRenderTarget(before);
  const maker = new PMREMGenerator(renderer);
  const reflection = maker.fromEquirectangular(lamp.texture);
  sky = {
    picture: target.texture,
    light: reflection.texture,
    release() {
      reflection.dispose();
      target.dispose();
    },
  };
  maker.dispose();
  lamp.dispose();
  sheet.geometry.dispose();
  material.dispose();
  skies.set(key, sky);
  return sky;
}

/** Puts the sky, its light, the fog and the sun into a scene. The sun's shadows cover `reach` around its group. */
export function lightUp(scene: Scene, weather: Weather, reach: { side: number; ahead: number; behind: number }, far: number): Group {
  const mood = MOODS[weather];
  scene.fog = new Fog(mood.fog, mood.near, far);
  scene.environmentIntensity = mood.ambient;
  const sun = new DirectionalLight(mood.sun, mood.sunPower);
  sun.position.copy(SUN).multiplyScalar(60);
  if (weather === 'dusk' || weather === 'sunset' || weather === 'dawn') sun.position.set(-48, 24, -25);
  sun.castShadow = weather !== 'rain';
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, {
    left: -reach.side,
    right: reach.side,
    top: reach.ahead,
    bottom: -reach.behind,
    near: 5,
    far: 130,
  });
  const group = new Group().add(sun, sun.target);
  scene.add(group);
  return group;
}

/** Call before drawing a scene. The first call for each kind of weather paints its sky. */
export function useSky(renderer: WebGLRenderer, scene: Scene, weather: Weather): void {
  const sky = skyFor(renderer, weather);
  scene.background = sky.picture;
  scene.environment = sky.light;
  renderer.toneMappingExposure = MOODS[weather].exposure;
}
