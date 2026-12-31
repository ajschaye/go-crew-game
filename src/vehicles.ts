import { finishDeck, instrumentFrame } from './cab.ts';
import { Group, Mesh, TorusGeometry, type Scene, type PerspectiveCamera } from 'three';
import { bake, glow } from './bake.ts';
import { box, paint, lettering } from './models.ts';
import { gold, navy, rubber, silver, white, oval, cylinder } from './depot.ts';
import { prefs, calm } from './crew.ts';
import type { Drive } from './drive.ts';
import { Smoke } from './effects.ts';
import { sounds } from './audio.ts';

export function tread(wheel: Group) {
  const group = new Group();
  for (let i = 0; i < 26; i++) {
    const a = (2 * Math.PI * i) / 26;
    const strip = box(0.276, 0.025, 0.059, rubber, 0, 0.517 * Math.cos(a), 0.517 * Math.sin(a));
    strip.rotation.x = a;
    strip.rotateY(i % 2 ? 0.13 : -0.13);
    group.add(strip);
  }
  wheel.add(bake(group));
}
export function truckCab(ride: Group) {
  finishDeck(ride);
  const g = new Group();
  for (const s of [-1, 1]) {
    const x = 0.48 * s;
    for (let i = 0; i < 2; i++) {
      const z = -2.78 + 0.92 * i;
      g.add(
        oval(gold, 1.1 * s, 2.24, z, 0.036, 0.071, 0.142),
        oval(paint(i ? '#ce8654' : '#724c33'), 1.101 * s, 2.104, z, 0.025, 0.135, 0.109),
        box(0.045, 0.15, 0.34, navy, s * 1.1, 1.888, z),
        box(0.046, 0.039, 0.35, gold, s * 1.1, 1.902, z),
      );
    }
    for (let i = 0; i < 17; i++) {
      const tab = box(0.056, 0.016, 0.064, silver, s * (i * 0.056 + 0.042), 0.67, -3.761);
      tab.rotation.y = i % 2 ? 0.69 : -0.69;
      g.add(tab);
    }
    g.add(
      box(0.58, 0.6, 0.05, navy, x, 1.92, -3.61),
      box(0.48, 0.29, 0.06, rubber, x, 1.72, -3.665),
      oval(paint(s > 0 ? '#ba7047' : '#e9ab7c'), x, 1.984, -3.68, 0.119, 0.138, 0.043),
      oval(gold, x, 2.097, -3.674, 0.163, 0.078, 0.073),
      box(0.34, 0.023, 0.14, gold, x, 2.075, -3.716),
    );
    for (let i = 0; i < 2; i++) g.add(box(0.022, 0.016, 0.012, rubber, x + 0.097 * (i - 0.5), 2, -3.725));
    for (let i = 0; i < 5; i++)
      g.add(box(0.063, 0.053, 0.054, glow(s === -1 ? '#ff4526' : '#a3ceff'), s * (0.29 + i * 0.094), 2.88, -3.114));
  }
  const wheel = new Mesh(new TorusGeometry(0.18, 0.025, 6, 24), rubber);
  wheel.position.set(0.48, 1.75, -3.735);
  g.add(wheel);
  ride.add(bake(g));
}
export function instruments(camera: PerspectiveCamera, truck: boolean) {
  const dash = new Group(),
    wheel = new Group();
  if (truck) wheel.add(new Mesh(new TorusGeometry(0.214, 0.022, 8, 40), rubber));
  for (const s of [-1, 1]) {
    wheel.add(box(0.183, 0.044, 0.05, silver, 0.108 * s, 0, 0));
    if (!truck) wheel.add(box(0.05, 0.17, 0.05, rubber, s * 0.19, 0.077, 0));
  }
  wheel.add(box(0.114, 0.116, 0.064, navy, 0, 0, 0), box(0.046, 0.057, 0.073, gold, 0, 0, 0));
  const dial = cylinder(navy, 0.13, 0.026, 0, 0, 0);
  dial.rotation.x = Math.PI / 2;
  const needle = box(0.01, 0.09, 0.012, glow('#ff7f25'), 0, 0.045, 0.021);
  const dialGroup = new Group(),
    shaft = new Group();
  shaft.add(needle);
  for (let i = -5; i <= 5; i++) {
    const marker = box(0.009, 0.022, 0.008, white, 0.107 * Math.sin(i * 0.38), 0.107 * Math.cos(i * 0.38), 0.017);
    marker.rotation.z = -i * 0.38;
    dialGroup.add(marker);
  }
  dialGroup.add(dial, shaft);
  const strip = lettering(truck ? 'ENGINE' : 'ALT', '#c7fffa', 0.11, 0.029);
  strip.position.set(0, -0.047, 0.019);
  dialGroup.add(strip);
  wheel.position.set(-0.29, -0.42, -1.02);
  dialGroup.position.set(0.31, -0.379, -1.05);
  dash.add(instrumentFrame(truck), wheel, dialGroup);
  const wiper = new Group();
  wiper.add(box(0.011, 0.63, 0.01, rubber, 0, 0.31, 0));
  wiper.position.set(-0.19, -0.46, -1.14);
  dash.add(wiper);
  camera.add(dash);
  return (
    d: Pick<Drive, 'sideSpeed' | 'speed'> & { level: Pick<Drive['level'], 'speed' | 'weather'> },
    t: number,
    visible: boolean,
    h: number,
    glance = 0,
  ) => {
    dash.visible = visible;
    if (!visible) return;
    dash.rotation.y = glance;
    dash.scale.x = Math.min(1, camera.aspect * 1.05);
    wheel.rotation.z = -d.sideSpeed * 0.077;
    shaft.rotation.z = 1.85 - (truck ? d.speed / d.level.speed : h / 34) * 3.7;
    wiper.visible = truck && d.level.weather === 'rain' && !calm();
    wiper.rotation.z = Math.sin(t * 5) * 1.16;
  };
}

export function airframe(ride: Group, scene: Scene) {
  const sleeves: Mesh[] = [];
  let reverse = 0;
  const spoiler: Mesh[] = [],
    doors: Mesh[] = [],
    lamps: Mesh[] = [];
  const beacon = box(0.12, 0.084, 0.12, glow('#ff4431'), 0, 2.58, -0.6);
  ride.add(beacon);
  const flex = { value: 0 };
  // Bend the actual outboard vertices, leaving the engines and fuselage rigid.
  for (const o of ride.children)
    if (o instanceof Mesh && o.name === 'body') {
      const m = (o.material = o.material.clone());
      m.onBeforeCompile = (shader: { uniforms: Record<string, unknown>; vertexShader: string }) => {
        shader.uniforms.liftFlex = flex;
        shader.vertexShader =
          'uniform float liftFlex;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
       #include <begin_vertex>
       transformed.y+=liftFlex*pow(max(0.0,abs(position.x)-2.3),2.);
     `,
          );
      };
    }
  for (const s of [-1, 1]) {
    // Sliding nacelle sleeves expose the dark cascade grilles during the landing roll.
    const grille = cylinder(rubber, 0.412, 0.26, s * 1.85, 0.97, -0.91);
    const sleeve = cylinder(silver, 0.423, 0.31, s * 1.85, 0.97, -0.91, 0.41);
    grille.rotation.x = sleeve.rotation.x = Math.PI / 2;
    ride.add(grille, sleeve);
    sleeves.push(sleeve);
    const panel = box(1.55, 0.052, 0.36, silver, s * 2.48, 1.59, 0.37);
    const door = box(0.49, 0.061, 1.03, white, s * 0.79, 1.15, 0.21);
    const light = box(0.19, 0.13, 0.17, glow('#fffcee'), s * 1.06, 1.44, -0.67);
    ride.add(panel, door, light);
    spoiler.push(panel);
    doors.push(door);
    lamps.push(light);
  }
  const smoke = new Smoke(9, 0.57, '#e2e5ee');
  scene.add(smoke);
  let lastHeight = 0,
    puff = 0;
  return (d: Drive, h: number, t: number, dt: number) => {
    const landing = d.stopAt !== null,
      rolling = landing && h < 0.2;
    reverse += ((rolling && d.speed > 5 ? 1 : 0) - reverse) * (1 - Math.exp(-dt * 7));
    for (const sleeve of sleeves) sleeve.position.z = -0.91 + 0.265 * reverse;
    beacon.visible = prefs.steady || t % 1.2 < 0.19;
    flex.value = calm() ? 0 : Math.min(0.021, h * 0.0011) + 0.004 * Math.sin(t * 3) + 0.005 * Math.abs(d.sideSpeed / 11);
    for (const [i, door] of doors.entries()) door.rotation.z = (i ? -1 : 1) * 1.39 * Math.min(1, Math.max(0, (24 - h) / 7));
    spoiler.forEach((panel) => {
      panel.rotation.x += ((rolling ? -0.96 : 0) - panel.rotation.x) * Math.min(1, dt * 6);
      panel.position.y = 1.56 - 0.15 * panel.rotation.x;
    });
    lamps.forEach((l) => (l.visible = h < 25));
    if (rolling && lastHeight >= 0.2) {
      puff = 1;
      smoke.position.set(ride.position.x, 0.17, 0.53);
      sounds.landing();
      sounds.rush(0.21);
    }
    if (lastHeight < 17 !== h < 17) sounds.gear();
    if (lastHeight < 25 !== h < 25) sounds.flaps();
    lastHeight = h;
    smoke.visible = puff > 0;
    if (puff) {
      puff = Math.max(0, puff - dt * 0.89);
      smoke.position.z += dt * d.speed * 0.47;
      smoke.update(t * 2, puff);
    }
  };
}
const smooth = (v: number) => {
  const n = Math.max(0, Math.min(v, 1));
  return n * n * (3 - 2 * n);
};
export function taxiPath(ride: Group, d: Drive) {
  const dist = d.distance - d.legStart;
  if (d.stopAt === null && dist < 14) {
    const back = smooth(dist / 3),
      taxi = smooth((dist - 3) / 11);
    ride.position.z = (2.45 * back - 2.3 + Math.min(dist, 3)) * (1 - taxi);
    ride.position.x = ride.position.x * taxi + 4.6 * (1 - taxi);
    ride.rotation.y += Math.sin(taxi * Math.PI) * 0.48;
  } else {
    ride.position.z = 0;
    if (d.stopAt !== null) {
      const to = d.stopAt - d.distance;
      const gate = 1 - smooth(to / 9);
      ride.position.x = ride.position.x * smooth(to / 34) + gate * 7.26;
      ride.rotation.y -= gate * 0.98;
    }
  }
}

/** The towbar stays on the nose gear through pushback, then the tractor
 * clears the taxiway before the child starts steering down the runway. */
export function tug(scene: Scene) {
  const rig = new Group(),
    amber = glow('#ffaf26');
  rig.add(
    box(1.47, 0.51, 1.86, gold, 0, 0.38, 0),
    box(1.32, 0.54, 0.94, navy, 0, 0.85, -0.31),
    box(1.45, 0.12, 1.1, white, 0, 1.19, -0.31),
    cylinder(amber, 0.088, 0.18, 0.45, 1.34, -0.37),
    box(0.11, 0.09, 1.2, silver, 0, 0.21, 1.32),
  );
  for (const s of [-1, 1]) {
    rig.add(box(0.29, 0.12, 0.04, amber, s * 0.42, 0.48, 0.94));
    for (const z of [-0.61, 0.61]) {
      const wheel = cylinder(rubber, 0.24, 0.14, s * 0.73, 0.25, z);
      wheel.rotation.z = 1.57;
      rig.add(wheel);
    }
  }
  const truck = bake(rig);
  scene.add(truck);
  return (plane: Group, d: Drive) => {
    const m = d.distance - d.legStart;
    truck.visible = d.stopAt === null && m < 20;
    if (!truck.visible) return;
    const away = smooth((m - 3) / 7);
    truck.position.set(4.6 + away * 9, 0.012, plane.position.z - 3.74 - 2.4 * away + Math.max(0, m - 9));
    truck.rotation.y = -1.47 * away;
  };
}
