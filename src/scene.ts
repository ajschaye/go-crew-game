import {
  BufferGeometry, DirectionalLight, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, PerspectiveCamera, Scene, Vector3, type WebGLRenderer,
} from 'three';
import type { Drive } from './drive.ts';
import type { Weather } from './levels.ts';
import { hideGear, TANKS, TRAFFIC, VEHICLES } from './models.ts';
import { balloon, Confetti, rainbow } from './party.ts';
import { headlightBeam, HEIGHTS, type Place, PLACES, STOP_PLACES } from './places.ts';
import { type SkinId, stopKind } from './skins.ts';
import { lightUp, useSky } from './sky.ts';
import { type Car, carAt, carX, pieceAt, random, SIGHT } from './traffic.ts';

/** How each game is drawn. The rules keep lanes three apart, and `spread` widens that on screen to make room for wings. */
const LOOKS: Record<SkinId, { spread: number; size: number; others: number; bank: number; headlights: boolean }> = {
  truck: { spread: 1, size: 0.9, others: 1, bank: 0.01, headlights: true },
  plane: { spread: 1.5, size: 0.43, others: 0.5, bank: 0.045, headlights: false },
};

/** Draws one level. The vehicle stays near z = 0 and the way ahead runs towards -z. */
export class DriveView {
  private scene = new Scene();
  private camera = new PerspectiveCamera(58, 1, 0.1, 300);
  private vehicle: Group;
  private place: Place;
  private cars = new Map<Car, Group>();
  private tanks: Group[] = [];
  private stop: { group: Group; update: (seconds: number) => void } | null = null;
  /** The leg whose stop is on show, and where that stop is. */
  private stopLeg = 0;
  private stopSpot = 0;
  /** Where the fog hides everything. */
  private far: number;
  private rain: LineSegments | null = null;
  private skin: SkinId;
  private levelNumber: number;
  private weather: Weather;

  /** Balloons in place of tanks, and a party for each. */
  private confetti: Confetti | null = null;
  private rainbow: Group | null = null;
  private rainbowAt = -1;
  private drawn = 0;

  constructor(skin: SkinId, levelNumber: number, weather: Weather, little = false) {
    if (little) {
      this.confetti = new Confetti();
      this.rainbow = rainbow();
      this.rainbow.visible = false;
      this.scene.add(this.confetti, this.rainbow);
    }
    this.skin = skin;
    this.levelNumber = levelNumber;
    this.weather = weather;
    this.vehicle = VEHICLES[skin]();
    this.vehicle.scale.setScalar(LOOKS[skin].size);
    this.place = PLACES[skin](weather);
    this.far = skin === 'plane' ? SIGHT + 70 : SIGHT + 12;
    lightUp(this.scene, weather, { side: 20, ahead: 42, behind: 14 }, this.far);
    this.scene.add(this.vehicle, ...this.place.pieces);
    if (weather === 'night' && LOOKS[skin].headlights) {
      this.vehicle.add(headlightBeam());
    }
    if (weather === 'rain') this.scene.add((this.rain = drops()));
  }

  draw(renderer: WebGLRenderer, d: Drive, seconds: number, aspect: number): void {
    const look = LOOKS[this.skin];
    const x = d.x * look.spread;
    this.vehicle.position.x = x;
    this.vehicle.rotation.set(0, -d.sideSpeed * 0.022, -d.sideSpeed * look.bank);
    // Blinking says that nothing can hit the vehicle for a moment.
    this.vehicle.visible = d.time >= d.safeUntil || Math.floor(seconds * 9) % 2 === 0;

    const { pieces, gap } = this.place;
    pieces.forEach((piece, n) => {
      piece.position.z = pieceAt(n, pieces.length, gap, d.distance);
      // Skip what the fog hides anyway.
      piece.visible = piece.position.z > -this.far;
    });

    this.drawStop(d, seconds);
    const height = HEIGHTS[this.skin](this.stop ? this.stopSpot - d.distance : 1000);
    for (const piece of pieces) {
      const land = piece.getObjectByName('land');
      if (!land) continue;
      land.position.y = -height - 0.7;
      // Houses where the airport will be sink away before landing.
      const houses = land.getObjectByName('houses');
      if (houses) houses.position.y = Math.min(0, (height - 16) * 0.35);
    }
    if (this.skin === 'plane') hideGear(this.vehicle, height > 14);
    if (this.stop) this.stop.group.position.y = -height;

    this.drawCars(d, seconds, look.spread, look.others);
    d.traffic.tanks.forEach((tank, i) => {
      const model = (this.tanks[i] ??= this.addTank());
      model.position.set(tank.x * look.spread, 0.1 + Math.sin(seconds * 3 + tank.id) * 0.12, d.distance - tank.at);
      model.rotation.y = Math.sin(seconds * 1.6 + tank.id) * 0.6;
    });
    this.tanks.forEach((model, i) => {
      const tank = d.traffic.tanks[i];
      model.visible = !!tank && !tank.got && tank.at < d.distance + SIGHT;
    });

    this.party(d, seconds);
    if (this.rain) this.rain.position.set(x, -((seconds * 34) % 12), 0);
    const shake = d.time < d.safeUntil - 0.9 ? Math.sin(seconds * 70) * 0.15 : 0;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(x * 0.6 + shake, 5.7, 11.2);
    this.camera.lookAt(x * 0.72, 1.6, -9);
    useSky(renderer, this.scene, this.weather);
    renderer.render(this.scene, this.camera);
  }

  /** Paper flies from the vehicle. Now and then a rainbow comes too. */
  pop(big: boolean): void {
    this.confetti?.burst(this.vehicle.position.clone().add(new Vector3(0, 2, -2.6)), big ? 130 : 34, big ? 9 : 5);
    if (big) this.rainbowAt = -2;
  }

  private party(d: Drive, seconds: number): void {
    const dt = Math.min(0.05, Math.max(0, seconds - this.drawn));
    this.drawn = seconds;
    this.confetti?.update(dt);
    if (!this.rainbow) return;
    if (this.rainbowAt === -2) this.rainbowAt = d.distance + 75;
    this.rainbow.visible = this.rainbowAt > d.distance - 12;
    this.rainbow.position.z = d.distance - this.rainbowAt;
  }

  dropShadows = (): void => withoutShadows(this.scene);

  /** Gives the graphics memory back. Every try builds a new view, so without this a long session would run out. */
  dispose(): void {
    disposeScene(this.scene);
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
      model.traverse((o) => {
        if (o.name === 'blink') o.visible = Math.floor(seconds * 3) % 2 === 0;
      });
    }
  }

  private drawStop(d: Drive, seconds: number): void {
    if (d.stopAt !== null && this.stopLeg !== d.leg) {
      if (this.stop) this.scene.remove(this.stop.group);
      this.stop = STOP_PLACES[stopKind(this.skin, this.levelNumber, d.leg)](this.weather);
      this.stopLeg = d.leg;
      this.stopSpot = d.stopAt;
      this.scene.add(this.stop.group);
    }
    if (!this.stop) return;
    this.stop.group.position.z = d.distance - this.stopSpot;
    // The job is done once the vehicle drives on, so only an airport stays in view.
    const done = d.leg > this.stopLeg && this.skin === 'truck';
    this.stop.group.visible = !done && this.stopSpot > d.distance - 110 && this.stopSpot < d.distance + SIGHT + 110;
    if (this.stop.group.visible) this.stop.update(seconds);
  }

  private addTank(): Group {
    const model = this.confetti ? balloon(this.tanks.length) : TANKS[this.skin]();
    this.scene.add(model);
    return model;
  }
}

/** Lights stop casting shadows, which also makes the materials cheaper to draw. */
export function withoutShadows(scene: Scene): void {
  scene.traverse((o) => o instanceof DirectionalLight && (o.castShadow = false));
}

/** Shared models and pictures are sent to the graphics chip again when they are next used, so this is safe for them too. */
export function disposeScene(scene: Scene): void {
  scene.traverse((o) => {
    if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose();
    if ('shadow' in o) (o.shadow as { dispose(): void }).dispose();
  });
}

function drops(): LineSegments {
  const rand = random(9);
  const lines: number[] = [];
  for (let n = 0; n < 700; n++) {
    const [x, y, z] = [(rand() - 0.5) * 40, rand() * 30, 8 - rand() * 45];
    lines.push(x, y, z, x + 0.05, y - 0.7, z);
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lines, 3));
  return new LineSegments(shape, new LineBasicMaterial({ color: '#dbe6f2', transparent: true, opacity: 0.3 }));
}
