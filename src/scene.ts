import {
  BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Fog, Group, HemisphereLight, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, type WebGLRenderer, PlaneGeometry,
} from 'three';
import type { Drive } from './drive.ts';
import type { Weather } from './levels.ts';
import { TANKS, TRAFFIC, VEHICLES } from './models.ts';
import { HEIGHTS, type Place, PLACES, STOP_PLACES } from './places.ts';
import { type SkinId, stopKind } from './skins.ts';
import { type Car, carAt, carX, random, SIGHT } from './traffic.ts';

export const SKY = '#9fd3f5';

/** How each game is drawn. The rules keep lanes three apart, and `spread` widens that on screen to make room for wings. */
const LOOKS: Record<SkinId, { spread: number; size: number; others: number; bank: number; headlights: boolean }> = {
  truck: { spread: 1, size: 0.92, others: 1, bank: 0.01, headlights: true },
  plane: { spread: 1.5, size: 0.56, others: 0.5, bank: 0.045, headlights: false },
};

const MOODS: Record<Weather, { sky: string; ground: string; above: string; ambient: number; sun: number; near: number }> = {
  day: { sky: SKY, ground: '#7d8794', above: '#ffffff', ambient: 2.1, sun: 2.6, near: 55 },
  night: { sky: '#101a35', ground: '#2a3040', above: '#8ea4d8', ambient: 2.1, sun: 0.6, near: 40 },
  rain: { sky: '#8d9aa8', ground: '#6b747e', above: '#dfe6ee', ambient: 2, sun: 0.7, near: 30 },
};

export function lights(weather: Weather = 'day'): Group {
  const mood = MOODS[weather];
  const sun = new DirectionalLight(weather === 'night' ? '#a9bcff' : '#fff3d6', mood.sun);
  sun.position.set(-8, 14, 9);
  return new Group().add(new HemisphereLight(mood.above, mood.ground, mood.ambient), sun);
}

/** Draws one level. The vehicle stays near z = 0 and the way ahead runs towards -z. */
export class DriveView {
  private scene = new Scene();
  private camera = new PerspectiveCamera(60, 1, 0.1, 260);
  private vehicle: Group;
  private place: Place;
  private cars = new Map<Car, Group>();
  private tanks: Group[] = [];
  private stop: Group | null = null;
  /** The leg whose stop is on show, and where that stop is. */
  private stopLeg = 0;
  private stopSpot = 0;
  private jobDone = 0;
  private rain: LineSegments | null = null;
  private skin: SkinId;
  private levelNumber: number;

  constructor(skin: SkinId, levelNumber: number, weather: Weather) {
    this.skin = skin;
    this.levelNumber = levelNumber;
    const mood = MOODS[weather];
    this.scene.background = new Color(mood.sky);
    this.scene.fog = new Fog(mood.sky, mood.near, SIGHT + 12);
    this.vehicle = VEHICLES[skin]();
    this.vehicle.scale.setScalar(LOOKS[skin].size);
    this.place = PLACES[skin](weather);
    this.scene.add(lights(weather), this.vehicle, this.place.fixed, ...this.place.pieces);
    if (weather === 'night') {
      if (LOOKS[skin].headlights) this.vehicle.add(beams());
      this.scene.add(stars());
    }
    if (weather === 'rain') this.scene.add((this.rain = drops()));
  }

  /** Shows the job at this stop as done: the fire goes out. */
  finishJob(): void {
    this.jobDone = 0.001;
  }

  draw(renderer: WebGLRenderer, d: Drive, seconds: number, elapsed: number, aspect: number): void {
    const look = LOOKS[this.skin];
    const x = d.x * look.spread;
    this.vehicle.position.x = x;
    this.vehicle.rotation.set(0, -d.sideSpeed * 0.022, -d.sideSpeed * look.bank);
    // Blinking says that nothing can hit the vehicle for a moment.
    this.vehicle.visible = d.time >= d.safeUntil || Math.floor(seconds * 9) % 2 === 0;

    const { pieces, gap } = this.place;
    const loop = pieces.length * gap;
    pieces.forEach((piece, n) => {
      const start = n * gap;
      piece.position.z = gap * 0.75 - ((((start - d.distance) % loop) + loop) % loop);
    });

    this.drawStop(d, seconds, elapsed);
    const height = HEIGHTS[this.skin](this.stop ? this.stopSpot - d.distance : 1000);
    for (const piece of pieces) {
      const land = piece.getObjectByName('land');
      if (!land) continue;
      land.position.y = -height - 0.7;
      const houses = land.getObjectByName('houses');
      if (houses) houses.position.y = Math.min(0, (height - 14) * 0.25);
    }
    if (this.stop) this.stop.position.y = -height;

    this.drawCars(d, seconds, look.spread, look.others);
    d.traffic.tanks.forEach((tank, i) => {
      const model = (this.tanks[i] ??= this.addTank());
      model.position.set(tank.x * look.spread, 0.15 + Math.sin(seconds * 3 + tank.id) * 0.15, d.distance - tank.at);
      model.scale.setScalar(1.2);
      model.rotation.y = Math.sin(seconds * 1.6 + tank.id) * 0.6;
    });
    this.tanks.forEach((model, i) => {
      const tank = d.traffic.tanks[i];
      model.visible = !!tank && !tank.got && tank.at < d.distance + SIGHT;
    });

    if (this.rain) this.rain.position.set(x, -((seconds * 34) % 12), 0);
    const shake = d.time < d.safeUntil - 0.9 ? Math.sin(seconds * 70) * 0.15 : 0;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(x * 0.6 + shake, 6.3, 11);
    this.camera.lookAt(x * 0.72, 1.2, -9);
    renderer.render(this.scene, this.camera);
  }

  /** Gives the graphics memory back. Every try builds a new view, so without this a long session would run out. */
  dispose(): void {
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh || o instanceof LineSegments || o instanceof Points)) return;
      o.geometry.dispose();
      const { map, emissiveMap } = o.material as { map?: { dispose(): void }; emissiveMap?: { dispose(): void } };
      map?.dispose();
      emissiveMap?.dispose();
    });
  }

  private drawCars(d: Drive, seconds: number, spread: number, size: number): void {
    const now = new Set(d.traffic.cars);
    for (const [car, model] of this.cars) if (!now.has(car)) {
      this.scene.remove(model);
      this.cars.delete(car);
    }
    for (const car of now) {
      const ahead = carAt(car, d.distance) - d.distance;
      let model = this.cars.get(car);
      if (!model) {
        if (ahead > SIGHT + 10) continue;
        model = TRAFFIC[this.skin](car.kind, car.look);
        model.scale.setScalar(size);
        this.cars.set(car, model);
        this.scene.add(model);
      }
      const x = carX(car, d.distance);
      const turning = carX(car, d.distance + 1) - x;
      model.position.set(x * spread, 0, -ahead);
      model.rotation.y = car.hit ? 0.5 : -turning * 1.2;
      const blink = model.getObjectByName('blink');
      if (blink) blink.visible = Math.floor(seconds * 3) % 2 === 0;
    }
  }

  private drawStop(d: Drive, seconds: number, elapsed: number): void {
    if (d.stopAt !== null && this.stopLeg !== d.leg) {
      if (this.stop) this.scene.remove(this.stop);
      this.stop = STOP_PLACES[stopKind(this.skin, this.levelNumber, d.leg)]();
      this.stopLeg = d.leg;
      this.stopSpot = d.stopAt;
      this.jobDone = 0;
      this.scene.add(this.stop);
    }
    if (!this.stop) return;
    this.stop.position.z = d.distance - this.stopSpot;
    this.stop.visible = this.stopSpot > d.distance - 110 && this.stopSpot < d.distance + SIGHT + 110;
    if (this.jobDone) this.jobDone = Math.min(1, this.jobDone + elapsed / 1.4);
    this.stop.children.forEach((part, n) => {
      if (part.name !== 'flame') return;
      const flicker = 1 + Math.sin(seconds * 11 + n * 2.1) * 0.16;
      part.scale.set(1 - this.jobDone, Math.max(0.001, flicker * (1 - this.jobDone)), 1 - this.jobDone);
      part.visible = this.jobDone < 1;
    });
  }

  private addTank(): Group {
    const model = TANKS[this.skin]();
    this.scene.add(model);
    return model;
  }
}

function beams(): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(6.5, 16).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: '#ffedb0', transparent: true, opacity: 0.16, depthWrite: false }),
  );
  mesh.position.set(0, 0.06, -12);
  return mesh;
}

function stars(): Points {
  const rand = random(5);
  const spots = Array.from({ length: 260 }, () => [(rand() - 0.5) * 300, 25 + rand() * 90, -150 - rand() * 60]).flat();
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(spots, 3));
  return new Points(shape, new PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, fog: false }));
}

function drops(): LineSegments {
  const rand = random(9);
  const lines: number[] = [];
  for (let n = 0; n < 420; n++) {
    const [x, y, z] = [(rand() - 0.5) * 40, rand() * 30, 8 - rand() * 45];
    lines.push(x, y, z, x + 0.05, y - 0.8, z);
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lines, 3));
  return new LineSegments(shape, new LineBasicMaterial({ color: '#dbe6f2', transparent: true, opacity: 0.45 }));
}
