import { surfaceHeight } from './road.ts';
import { tread, airframe, truckCab } from './vehicles.ts';
import { Group, Mesh, PointLight, Vector3, type Scene } from 'three';
import { box, paint, lettering } from './models.ts';
import { glow } from './bake.ts';
import { kit, prefs, calm } from './crew.ts';
import type { Drive } from './drive.ts';
import type { SkinId } from './skins.ts';

function pivot(part: Mesh) {
  const center = new Vector3();
  part.geometry.computeBoundingBox();
  part.geometry.boundingBox!.getCenter(center);
  const joint = new Group();
  joint.position.copy(center);
  part.position.sub(center);
  part.parent!.add(joint);
  joint.add(part);
  return joint;
}

export function runningGear(ride: Group, skin: SkinId, scene: Scene) {
  const wheels: Group[] = [],
    fans: Group[] = [],
    controls: Mesh[] = [],
    lights: Mesh[] = [],
    wipers: Group[] = [];
  const truck = skin === 'truck';
  const reduced = calm();
  const aircraft = truck ? undefined : airframe(ride, scene);
  const turnLamps: Mesh[] = [];
  if (truck) truckCab(ride);
  for (const child of [...ride.children]) {
    if (!(child instanceof Mesh)) continue;
    if (child.name.startsWith('tire_')) wheels.push(pivot(child));
    if (child.name.startsWith('fan_')) fans.push(pivot(child));
  }
  if (truck && prefs.quality !== 'Speed') wheels.forEach(tread);
  const flash = new PointLight('#ff3e33', 12, 23, 1.36);
  if (truck) {
    flash.position.set(0, 3.1, 2.9);
    if (prefs.quality !== 'Speed') ride.add(flash);
    const sign = lettering('CREW  ' + kit.wear.number, '#fff4be', 1.19, 0.23);
    sign.position.set(0, 1.92, 3.46);
    ride.add(box(1.33, 0.26, 0.06, paint('#a01616'), 0, 1.92, 3.42), sign);
  }
  for (const s of [-1, 1]) {
    if (truck) {
      const led = box(0.29, 0.146, 0.065, glow(s < 0 ? '#ff3427' : '#7dbeff'), s * 0.86, 2.02, 3.48);
      const brake = box(0.21, 0.14, 0.05, glow('#ff2d1a'), s * 0.86, 0.94, 3.49);
      const bar = box(0.58, 0.12, 0.12, glow(s < 0 ? '#ff3325' : '#739bff'), s * 0.47, 2.9, -2.8);
      const wiper = new Group();
      wiper.position.set(0.44 * s, 1.61, -3.7);
      wiper.add(box(0.025, 0.65, 0.02, paint('#151617'), 0, 0.3, 0));
      wiper.rotation.x = 0.224;
      const amber = box(0.146, 0.088, 0.08, glow('#ffaf13'), s * 0.86, 1.12, 3.49);
      turnLamps.push(amber);
      ride.add(led, bar, brake, wiper, amber);
      wipers.push(wiper);
      lights.push(led, bar);
      controls.push(brake);
    } else {
      const flap = box(1.6, 0.052, 0.36, paint('#c6ccd0', 0.32, 0.4), s * 1.55, 1.39, 0.67);
      const aileron = box(1.75, 0.042, 0.235, paint('#b6c9db', 0.4, 0.36), s * 3.54, 1.59, 1.04);
      aileron.rotation.y = -s * 0.23;
      const tip = box(0.11, 0.105, 0.17, glow(s < 0 ? '#ff1f1e' : '#20ff89'), s * 5.15, 1.86, 0.93);
      ride.add(flap, aileron, tip);
      controls.push(flap, aileron);
      lights.push(tip);
    }
  }
  const gear = ride.getObjectByName('gear');
  const shadow = box(truck ? 2 : 2.5, 0.004, truck ? 6 : 4, glow('#112134'), 0, 0.026, 0);
  Object.assign(shadow.material, { transparent: true, opacity: 0.29 });
  scene.add(shadow);
  const resting = wheels.map((w) => w.position.y);
  let bounce = 0,
    pitch = 0,
    roll = 0;
  let lean = 0,
    yaw = 0,
    nose = 0;
  return (drive: Drive, seconds: number, height: number, dt: number) => {
    const { sideSpeed, speed, distance, stopAt } = drive;
    const braking = stopAt !== null && speed < drive.level.speed;
    const cruise = speed / drive.level.speed;
    const turn = Math.max(-1, Math.min(1, sideSpeed / 11));
    const eased = 1 - Math.exp(-dt * 5.2);
    lean += (turn - lean) * eased;
    yaw += (sideSpeed - yaw) * eased;
    const lift = height > 1 && height < 32;
    // The nose dips under the brakes and lifts for takeoff. On landing it comes down gently and flares near the ground.
    const wantNose = truck
      ? braking
        ? -0.045
        : 0.026 * (1 - cruise)
      : lift
        ? stopAt === null
          ? 0.12
          : height < 7
            ? 0.055
            : -0.06
        : 0;
    nose += (wantNose - nose) * (1 - Math.exp(-dt * (truck ? 5 : 2.4)));
    if (truck && !reduced && wheels.length) {
      let liftSum = 0,
        fore = 0,
        side = 0;
      for (let i = 0; i < wheels.length; i++) {
        const w = wheels[i]!.position;
        const y = surfaceHeight(ride.position.x + w.x * ride.scale.x, distance - w.z * ride.scale.z);
        liftSum += y;
        fore -= w.z * y;
        side += w.x * y;
        // Tire contact follows the surface while the heavier cab settles more slowly.
        w.y = resting[i]! + (y - bounce) / ride.scale.y + pitch * w.z - roll * w.x;
      }
      const response = 1 - Math.exp(-dt * 12);
      bounce += (liftSum / wheels.length - bounce) * response;
      pitch += (fore / (wheels.length * 4) - pitch) * response;
      roll += (side / wheels.length - roll) * response;
    }
    ride.position.y = truck ? bounce : reduced ? 0 : 0.105 * Math.sin(seconds * 2.1) * cruise;
    ride.rotation.set(
      reduced
        ? 0
        : truck
          ? pitch + nose
          : nose + (height > 1 ? Math.sin(seconds * 1.8) * 0.009 : 0),
      -yaw * (truck ? 0.014 : 0.016),
      roll - lean * (reduced ? 0.03 : truck ? 0.054 : 0.44),
    );
    shadow.position.y = 0.026 - height;
    shadow.visible = height < 2;
    for (const w of wheels) {
      w.rotation.order = 'YXZ';
      w.rotation.y = w.position.z < 0 ? -turn * 0.28 : 0;
      w.rotation.x = -distance / (0.52 * ride.scale.x);
    }
    for (const f of fans) f.rotation.z = seconds * 33 + distance * 2;
    for (const w of wipers) w.rotation.z = drive.level.weather === 'rain' && !reduced ? Math.sin(seconds * 5) * 0.9 : 1.28;
    turnLamps.forEach((lamp, i) => (lamp.visible = (prefs.steady || Math.sin(seconds * 8) > 0) && turn * (i ? 1 : -1) > 0.18));
    aircraft?.(drive, height, seconds, dt);
    const blink = prefs.steady || Math.sin(seconds * 12) > 0;
    lights.forEach((l, i) => (l.visible = prefs.steady || (truck ? i < 2 === blink : true)));
    flash.color.set(blink ? '#ff2813' : '#406bff');
    flash.intensity = drive.level.weather === 'night' ? 55 : 19;
    if (truck) controls.forEach((c) => (c.visible = braking || drive.time < drive.safeUntil));
    else {
      controls.forEach((c, i) => (c.rotation.x = i % 2 ? (i === 1 ? lean : -lean) * 0.42 : height < 19 ? 0.47 : 0));
      if (gear) {
        gear.visible = height < 22;
        gear.scale.y = Math.max(0.01, Math.min(1, (22 - height) / 12));
        gear.position.y = 1.17 * (1 - gear.scale.y);
      }
    }
    return shadow;
  };
}
