import { Group, Vector3, type Scene, SpotLight, PointLight } from 'three';
import { Flame, Water, Smoke } from './effects.ts';
import { bake, glow } from './bake.ts';
import { cat, navy, white, gold, red, cylinder } from './depot.ts';
import { box, paint, lettering } from './models.ts';
import type { Call } from './patrol.ts';
import { sounds } from './audio.ts';

export class MarineEquipment {
  private platform = new Group();
  private cat = cat();
  private parcels = new Group();
  private labels = ['★', '♥', '▲'].map((mark) => lettering(mark, '#fff', 0.46, 0.46));
  private fire = new Flame(1.6, 2);
  private stream = new Water();
  private steam = new Smoke(5, 0.65, '#d6ebf0');
  private lamp = new PointLight('#ff9130', 0, 8);
  private start = new Vector3();
  private end = new Vector3();
  private tip = new Vector3();
  private search?: SpotLight;
  private call: Call = 'raft';
  private last = -1;
  constructor(scene: Scene, goal: Group, night: boolean) {
    const timber = paint('#995931');
    for (let i = 0; i < 13; i++) this.platform.add(box(3.7, 0.28, 0.24, timber, 0, 0.04, -1.5 + i * 0.25));
    for (const s of [-1, 1]) {
      for (const z of [-1.3, 1.3]) {
        this.platform.add(cylinder(navy, 0.13, 1.23, s * 1.64, 0.26, z), cylinder(white, 0.141, 0.08, s * 1.64, 0.89, z));
      }
    }
    const flag = lettering('GO CREW', '#fff', 1.16, 0.29);
    flag.position.set(-1, 1.82, -1.17);
    this.platform.add(box(0.055, 1.87, 0.055, white, -1.58, 0.96, -1.27), box(1.35, 0.44, 0.08, red, -1, 1.82, -1.23), flag);
    this.platform = bake(this.platform);
    this.fire.position.y = 0.24;
    this.steam.position.y = 0.3;
    this.lamp.position.set(0, 1.23, 0.6);
    this.parcels.add(box(1, 0.71, 0.84, gold, 0, 0, 0), box(0.11, 0.736, 0.872, navy, 0, 0, 0), box(1.02, 0.1, 0.86, navy, 0, 0, 0));
    for (const logo of this.labels) {
      logo.position.set(0, 0, 0.45);
      this.parcels.add(logo);
    }
    goal.add(this.platform, this.fire, this.steam, this.cat, this.lamp);
    scene.add(this.parcels, this.stream);
    if (night) {
      this.search = new SpotLight('#ffeabd', 230, 48, 0.4, 0.6, 1.4);
      scene.add(this.search, this.search.target);
      for (const x of [-1.6, 1.6]) this.platform.add(box(0.12, 0.12, 0.12, glow('#ffffae'), x, 0.89, 1.3));
    }
  }
  setCall(call: Call, label: number) {
    this.labels.forEach((logo, i) => (logo.visible = i === label));
    this.call = call;
    this.platform.visible = call === 'supply' || call === 'fire';
    this.cat.visible = call === 'pet';
    this.cat.position.set(0, 0.12, 0);
    this.parcels.visible = this.stream.visible = this.steam.visible = false;
    this.fire.visible = call === 'fire';
    this.fire.life = 1;
    this.lamp.intensity = 0;
    this.last = -1;
  }
  update(target: Vector3, craft: Vector3, heli: boolean, t: number, u: number, passenger: Vector3) {
    if (this.search) {
      this.search.position.copy(craft).add(this.tip.set(0, heli ? -0.5 : 2, -1.2));
      this.search.target.position.set(craft.x, 0.12, Math.max(-21, target.z));
    }
    this.start.copy(craft).add(this.tip.set(0, heli ? -0.72 : 1.34, heli ? -0.4 : -2.17));
    if (this.call === 'pet') {
      this.cat.position.copy(passenger);
      this.cat.position.y += 0.12;
      this.cat.rotation.y = Math.sin(t * 2) * 0.42;
    }
    if (this.call === 'supply') {
      this.parcels.visible = true;
      this.end.copy(target);
      this.end.y += 0.56;
      this.parcels.position.lerpVectors(this.start, this.end, u * u * (3 - 2 * u));
      this.parcels.position.y += Math.sin(u * Math.PI) * (heli ? 0.15 : 0.95);
    }
    if (this.call === 'fire') {
      this.fire.life = 1 - u;
      this.fire.update(t);
      this.lamp.intensity = 6 * (1 - u);
      this.stream.visible = u > 0 && u < 0.96;
      this.steam.visible = u > 0.14;
      this.steam.update(t * 2, u * 0.78);
      if (this.stream.visible) {
        this.end.copy(target);
        this.end.y += 0.45;
        this.stream.update(t, this.start, this.end);
        if (t - this.last > 0.36) {
          sounds.water();
          this.last = t;
        }
      }
    }
  }
}
