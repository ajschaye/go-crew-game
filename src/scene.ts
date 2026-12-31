import { SpotLight, Light, SkinnedMesh } from 'three';
import { bends, goods, signals } from './avenue.ts';
import { instruments, taxiPath, tug } from './vehicles.ts';
import { engineHouse, wetRoad } from './dispatch.ts';
import { runningGear } from './motion.ts';
import { bus, flurry, FLURRY_FALL, pickupRing } from './district.ts';
import { calm, prefs, type Trip } from './crew.ts';
import { callFor } from './missions.ts';
import {
  CanvasTexture,
  Points,
  Sprite,
  type Object3D,
  BufferGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Drive } from './drive.ts';
import type { Weather } from './levels.ts';
import { distant, TANKS, TRAFFIC, VEHICLES } from './models.ts';
import { star, festival } from './discovery.ts';
import { balloon, Confetti, rainbow } from './party.ts';
import { headlightBeam, HEIGHTS, type Place, PLACES, STOP_PLACES, SKY_DEPTH } from './places.ts';
import { type SkinId } from './skins.ts';
import { lightUp, useSky } from './sky.ts';
import { type Car, carAt, carX, pieceAt, random, SIGHT } from './traffic.ts';

/** How each game is drawn. The rules keep lanes three apart, and `spread` widens that on screen to make room for wings. */
const LOOKS: Record<SkinId, { spread: number; size: number; others: number; bank: number; headlights: boolean }> = {
  truck: { spread: 1, size: 0.9, others: 1, bank: 0.01, headlights: true },
  plane: { spread: 1.5, size: 0.43, others: 0.5, bank: 0.045, headlights: false },
};

/** Draws one level. The vehicle stays near z = 0 and the way ahead runs towards -z. */
export class DriveView {
  cockpit = false;
  private trip?: Trip;
  private move: ReturnType<typeof runningGear>;
  private snow?: ReturnType<typeof flurry>;
  private runway?: Group;
  private groundTraffic?: (t: number) => void;
  private bay?: ReturnType<typeof engineHouse>;
  private instruments: ReturnType<typeof instruments>;
  private rainTrail?: ReturnType<typeof wetRoad>;
  private scene = new Scene();
  private camera = new PerspectiveCamera(58, 1, 0.1, 300);
  private tractor?: ReturnType<typeof tug>;
  private bend?: ReturnType<typeof bends>;
  private indicators = new WeakMap<Group, ReturnType<typeof signals>>();
  private follow = 0;
  private vehicle: Group;
  private place: Place;
  private models = new WeakMap<Group, { detail: Group; proxy: Group; blink: Object3D[] }>();
  private cars = new Map<Car, Group>();
  private pool = new Map<string, Group[]>();
  private typeOf(car: Car) {
    const look = car.look;
    if (this.skin === 'plane') return (car.kind === 'stuck' ? 'balloon' : 'plane') + (look % 4);
    if (look % 11 === 0) return 'cargo' + (look % 3);
    if (look % 8 === 0) return look % 16 ? 'bus' : 'school';
    const body = look % 3 === 0 ? 'taxi' : look % 7 === 1 ? 'van' + (look % 2) : (look % 2 ? 'suv' : 'sedan') + (look % 7);
    return body + (car.kind === 'slow' ? 'steady' : 'blink');
  }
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
  private fair?: ReturnType<typeof festival>;
  private beepAt = -1;
  beep(t: number) {
    this.beepAt = t;
    this.fair?.horn(t);
  }
  private confetti: Confetti | null = null;
  private rainbow: Group | null = null;
  private rainbowAt = -Infinity;
  private crossed = false;
  private drawn = 0;
  private lastTime = -1;
  private bodyShown = true;
  /** Hides the body but not its lamps. Fewer lights would make every material compile again, in the middle of the drive. */
  private showBody(shown: boolean) {
    if (shown === this.bodyShown) return;
    this.bodyShown = shown;
    this.vehicle.traverse((o) => {
      if (!(o instanceof Light)) o.layers.set(shown ? 0 : 1);
    });
  }

  constructor(skin: SkinId, levelNumber: number, weather: Weather, little = false, trip?: Trip) {
    this.trip = trip;
    this.instruments = instruments(this.camera, skin === 'truck');
    this.scene.add(this.camera);
    if (little) {
      this.confetti = new Confetti();
      this.fair = festival(this.scene);
      this.rainbow = rainbow();
      this.rainbow.visible = false;
      this.scene.add(this.confetti, this.rainbow);
    }
    this.skin = skin;
    this.levelNumber = levelNumber;
    this.weather = weather;
    this.vehicle = VEHICLES[skin]();
    this.vehicle.scale.setScalar(LOOKS[skin].size);
    this.move = runningGear(this.vehicle, skin, this.scene);
    const season = trip?.season ?? (levelNumber === 8 ? 'Winter' : levelNumber === 4 ? 'Fall' : 'Summer');
    this.place = PLACES[skin](weather, levelNumber, season, little);
    if (season !== 'Summer') this.scene.add((this.snow = flurry(season)));
    if (skin === 'truck' && !little && !trip) this.bay = engineHouse(this.scene);
    if (skin === 'truck' && weather === 'rain') this.rainTrail = wetRoad(this.scene);
    if (skin === 'plane' && !little) {
      this.tractor = tug(this.scene);
      const strip = STOP_PLACES.airport(weather, season === 'Winter' || season === 'Holiday');
      this.runway = strip.group;
      this.groundTraffic = strip.update;
      this.scene.add(this.runway);
    }
    this.far = skin === 'plane' ? SIGHT + 70 : SIGHT + 12;
    lightUp(this.scene, weather, { side: 20, ahead: 42, behind: 14 }, this.far);
    this.scene.add(this.vehicle, ...this.place.pieces);
    if (skin === 'truck' && levelNumber >= 3) {
      const bend = (this.bend = bends(levelNumber));
      this.place.pieces.forEach(bend.add);
    }
    if ((weather === 'night' || weather === 'dusk' || weather === 'rain') && LOOKS[skin].headlights) {
      if (prefs.quality !== 'Speed') {
        const beam = new SpotLight('#ffe9be', 104, 28, 0.6, 0.65, 1.5);
        beam.position.set(0, 1.36, -3.91);
        beam.target.position.set(0, 0.28, -15);
        this.vehicle.add(beam, beam.target);
      }
      this.vehicle.add(headlightBeam());
    }
    if (weather === 'rain') this.scene.add((this.rain = drops()));
  }

  draw(renderer: WebGLRenderer, d: Drive, seconds: number, aspect: number): void {
    const look = LOOKS[this.skin];
    const x = d.x * look.spread;
    this.bay?.(d);
    this.bend?.update(d.distance);

    this.vehicle.position.x = x;
    const dt = Math.min(0.15, Math.max(0, seconds - this.drawn));
    // Blinking says that nothing can hit the vehicle for a moment.
    // Nothing blinks or shakes while the drive stands still, as it does behind "Try again".
    const live = d.time !== this.lastTime;
    this.lastTime = d.time;
    this.showBody(!this.cockpit && (!live || prefs.steady || d.time >= d.safeUntil || Math.floor(seconds * 9) % 2 === 0));

    const { pieces, gap } = this.place;
    pieces.forEach((piece, n) => {
      piece.position.z = pieceAt(n, pieces.length, gap, d.distance);
      // Skip what the fog hides anyway, and what is all behind the camera.
      piece.visible = piece.position.z > -this.far && piece.position.z - gap < 16;
    });

    this.place.animate?.(seconds);
    if (!calm()) this.scene.backgroundRotation.y = 0.035 * Math.sin(seconds * 0.032);
    this.drawStop(d, seconds);
    const legDistance = d.distance - d.legStart;
    const height = HEIGHTS[this.skin](
      d.stopAt !== null ? d.stopAt - d.distance + 2 : this.runway ? Math.max(0, (legDistance - 14) * 1.73 + 12) : 1000,
    );
    if (this.runway) {
      this.runway.position.set(0, -height, legDistance);
      this.runway.visible = legDistance < 72 && !this.stop;
      if (this.runway.visible) this.groundTraffic?.(seconds);
    }
    const shadow = this.move(d, seconds, height, dt);
    if (this.bend) this.vehicle.rotation.y += this.bend.heading(0);
    if (this.runway) {
      taxiPath(this.vehicle, d);
      this.tractor?.(this.vehicle, d);
    } else if (this.skin === 'truck' && d.stopAt !== null) {
      // Choose a clear curb section after the last traffic row. Ease into the bay.
      const to = d.stopAt - d.distance;
      const u = Math.max(0, Math.min(1, 1 - to / 26));
      const parked = d.traffic.cars.some((c) => c.to > 5 && Math.abs(c.meet - d.stopAt!) < 9);
      const curb = parked ? -5.78 : 5.78;
      this.vehicle.position.x = x + (curb - x) * u * u * (3 - 2 * u);
      this.vehicle.rotation.y -= Math.atan(((curb - x) * 6 * u * (1 - u)) / 26);
    }
    shadow.position.x = this.vehicle.position.x;
    shadow.position.z = this.vehicle.position.z;
    shadow.rotation.y = this.vehicle.rotation.y;
    this.rainTrail?.(d, seconds, this.vehicle.position.x, this.vehicle.rotation.y);
    this.instruments(d, seconds, this.cockpit, height);
    if (this.snow) this.snow.position.set(Math.sin(seconds) * 2, (-seconds * 2.2) % FLURRY_FALL, 0);
    for (const piece of pieces) {
      const land = piece.getObjectByName('land');
      if (!land) continue;
      land.position.y = -height - 0.7;
      // The cloud layer stays well above the runway while the plane climbs and lands.
      for (const part of piece.children) {
        if (!(part instanceof Sprite)) continue;
        part.userData.altitude ??= part.position.y;
        part.position.y = part.userData.altitude + Math.max(0, 30 - height);
      }
      const convoy = land.getObjectByName('convoy');
      if (convoy) convoy.visible = height > SKY_DEPTH * 0.85;
      // Houses and trees where the airport is stay below the ground until the runway is well behind.
      const houses = land.getObjectByName('houses');
      if (houses) houses.position.y = Math.min(0, Math.max(-6, (height / SKY_DEPTH - 0.97) * 40));
    }

    if (this.stop) this.stop.group.position.y = -height;

    this.drawCars(d, seconds, look.spread, look.others);
    d.traffic.tanks.forEach((tank, i) => {
      const model = (this.tanks[i] ??= this.addTank());
      if (this.confetti) {
        model.children[0]!.visible = tank.id % 4 !== 2;
        model.children[1]!.visible = !model.children[0]!.visible;
        model.scale.setScalar(tank.id % 5 === 0 ? 1.65 : 1.2);
      }
      model.position.set(
        tank.x * look.spread + (this.bend?.offset(tank.at - d.distance) ?? 0),
        0.1 + Math.sin(seconds * 3 + tank.id) * 0.12,
        d.distance - tank.at,
      );
      model.rotation.y = Math.sin(seconds * 1.6 + tank.id) * 0.6;
    });
    this.tanks.forEach((model, i) => {
      const tank = d.traffic.tanks[i];
      model.visible = !!tank && !tank.got && tank.at < d.distance + SIGHT;
    });

    this.party(d, seconds);
    if (this.rain) this.rain.position.set(x, -((seconds * 34) % 12), 0);
    const shake = live && !calm() && d.time < d.safeUntil - 0.9 ? Math.sin(seconds * 70) * 0.15 : 0;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.follow += (this.vehicle.position.x - this.follow) * (1 - Math.exp(-dt * 6));
    this.camera.position.set((calm() ? this.vehicle.position.x : this.follow) * 0.6 + shake, 5.7, 11.2);
    this.camera.lookAt(this.vehicle.position.x * 0.72 + (this.bend?.offset(9) ?? 0), 1.6, -9);
    if (this.cockpit) {
      this.camera.position.set(this.vehicle.position.x, this.skin === 'truck' ? 2.24 : 1.2, -1.8);
      this.camera.lookAt(this.vehicle.position.x + (this.bend?.offset(27) ?? 0), 1, -27);
    }
    useSky(renderer, this.scene, this.weather);
    renderer.render(this.scene, this.camera);
  }

  /** Let little fingers pop a visible balloon even when it is outside their lane. */
  tapBalloon(d: Drive, x: number, y: number) {
    if (!this.confetti) return false;
    const spot = new Vector3();
    let best = Infinity;
    let index = -1;
    this.tanks.forEach((model, i) => {
      if (!model.visible || !d.traffic.tanks[i] || d.traffic.tanks[i]!.got) return;
      spot.copy(model.position);
      spot.y += 2 * model.scale.y;
      spot.project(this.camera);
      if (Math.abs(spot.z) > 1) return;
      const dx = ((1 + spot.x) * innerWidth) / 2 - x;
      const dy = ((1 - spot.y) * innerHeight) / 2 - y;
      const distance = Math.hypot(dx, dy);
      const radius = (innerHeight * model.scale.y) / (this.camera.position.distanceTo(model.position) * 1.1);
      if (distance < Math.max(36, radius) && distance < best) {
        best = distance;
        index = i;
      }
    });
    if (index < 0) return false;
    d.traffic.tanks[index]!.got = true;
    d.tanks++;
    return true;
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
    this.fair?.tick(d.distance, seconds);
    if (!this.rainbow) return;
    if (this.rainbowAt === -2) {
      this.rainbowAt = d.distance + 75;
      this.crossed = false;
    }
    if (!this.crossed && this.rainbowAt > 0 && d.distance >= this.rainbowAt - 4) {
      this.crossed = true;
      if (!calm()) {
        for (const side of [-1, 1]) this.confetti?.burst(new Vector3(6 * side, 2.2, -3.5), 85, 11);
      }
    }
    this.rainbow.visible = this.rainbowAt > d.distance - 12;
    this.rainbow.position.z = d.distance - this.rainbowAt;
  }

  dropShadows = (): void => withoutShadows(this.scene);
  restoreShadows = (): void => withShadows(this.scene);

  /** Gives the graphics memory back. Every try builds a new view, so without this a long session would run out. */
  dispose(): void {
    disposeScene(this.scene);
  }

  private drawCars(d: Drive, seconds: number, spread: number, size: number): void {
    const now = d.traffic.cars;
    for (const [car, model] of this.cars)
      if (!now.includes(car)) {
        const type = this.typeOf(car);
        const spare = this.pool.get(type) ?? [];
        this.pool.set(type, spare);
        model.visible = false;
        spare.push(model);
        this.cars.delete(car);
      }
    for (const car of now) {
      const ahead = carAt(car, d.distance) - d.distance;
      let model = this.cars.get(car);
      if (!model) {
        if (ahead > SIGHT + 10) continue;
        model =
          this.pool.get(this.typeOf(car))?.pop() ??
          (this.skin === 'truck' && car.look % 11 === 0
            ? goods(car.look % 3)
            : this.skin === 'truck' && car.look % 8 === 0
              ? bus(car.look % 16 === 0)
              : TRAFFIC[this.skin](car.kind, car.look));
        if (!this.models.has(model)) {
          const detail = model,
            proxy = distant(this.skin, car.kind, car.look),
            blink: Object3D[] = [];
          detail.traverse((o) => {
            if (o.name === 'blink') blink.push(o);
          });
          model = new Group().add(detail, proxy);
          this.models.set(model, { proxy, detail, blink });
        }
        model.visible = true;
        model.scale.setScalar(size);
        if (this.skin === 'truck' && !this.indicators.has(model)) {
          this.indicators.set(model, signals(model));
        }
        this.cars.set(car, model);
        this.scene.add(model);
      }
      this.indicators.get(model)?.(car, d.distance, seconds);
      const x = carX(car, d.distance);
      const turning = carX(car, d.distance + 1) - x;
      model.position.set(x * spread + (this.bend?.offset(ahead) ?? 0), 0, -ahead);
      if (this.fair && !calm())
        model.rotation.z = 0.13 * Math.sin((seconds - this.beepAt) * 10) * Math.max(0, 1 - (seconds - this.beepAt));
      model.rotation.y = car.hit ? 0.5 : -turning * 1.2 + (this.bend?.heading(ahead) ?? 0);
      const rig = this.models.get(model)!;
      rig.proxy.visible = ahead > (prefs.quality === 'Speed' ? 53 : 76);
      rig.detail.visible = !rig.proxy.visible;
      if (rig.detail.visible) for (const l of rig.blink) l.visible = prefs.steady || Math.floor(seconds * 3) % 2 === 0;
    }
  }

  private drawStop(d: Drive, seconds: number): void {
    if (d.stopAt !== null && this.stopLeg !== d.leg) {
      if (this.stop) {
        this.scene.remove(this.stop.group);
        disposeScene(this.stop.group);
      }
      this.stop = STOP_PLACES[callFor(this.skin, this.levelNumber, d.leg, this.trip)](this.weather);
      this.stopLeg = d.leg;
      this.stopSpot = d.stopAt;
      this.scene.add(this.stop.group);
    }
    if (!this.stop) return;
    this.stop.group.position.z = d.distance - this.stopSpot;
    this.stop.group.position.x = this.bend?.offset(this.stopSpot - d.distance) ?? 0;
    // The job is done once the vehicle drives on, so only an airport stays in view.
    const done = d.leg > this.stopLeg && this.skin === 'truck';
    this.stop.group.visible = !done && this.stopSpot > d.distance - 110 && this.stopSpot < d.distance + SIGHT + 110;
    if (this.stop.group.visible) this.stop.update(seconds);
  }

  private addTank(): Group {
    const model = this.confetti ? new Group().add(balloon(this.tanks.length), star()) : TANKS[this.skin]();
    if (!this.confetti) model.add(pickupRing(this.skin === 'plane'));

    this.scene.add(model);

    return model;
  }
}

/** Lights stop casting shadows, which also makes the materials cheaper to draw. */
export function withoutShadows(scene: Scene): void {
  scene.traverse((o) => {
    if (o instanceof DirectionalLight && o.castShadow) {
      o.castShadow = false;
      o.userData.shadows = true;
    }
  });
}
export function withShadows(scene: Scene): void {
  scene.traverse((o) => {
    if (o instanceof DirectionalLight && o.userData.shadows) o.castShadow = true;
  });
}

/** Shared models and pictures are sent to the graphics chip again when they are next used, so this is safe for them too. */
export function disposeScene(scene: Object3D): void {
  const freed = new Set<number>();
  scene.traverse((o) => {
    if (o instanceof Mesh || o instanceof LineSegments || o instanceof Points || o instanceof Sprite) {
      if (!(o instanceof Sprite)) o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (freed.has(m.id)) continue;
        freed.add(m.id);
        if (m.map instanceof CanvasTexture) m.map.dispose();
        m.dispose();
      }
    }
    if ('isInstancedMesh' in o && 'dispose' in o) (o as { dispose: () => void }).dispose();
    if (o instanceof SkinnedMesh) o.skeleton.dispose();
    if ('shadow' in o) (o.shadow as { dispose(): void }).dispose();
  });
}

export function drops(): LineSegments {
  const rand = random(9);
  const lines: number[] = [];
  for (let n = 0; n < 700; n++) {
    const [x, y, z] = [(rand() - 0.5) * 40, rand() * 30, 8 - rand() * 45];
    lines.push(x, y, z, x + 0.05, y - 0.7, z);
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(lines, 3));
  return new LineSegments(shape, new LineBasicMaterial({ color: '#dbe6f2', transparent: true, opacity: 0.3 }));
}
