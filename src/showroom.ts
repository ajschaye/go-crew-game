import { hoseRoll, suitcase } from './gear.ts';
import { disposeScene } from './scene.ts';
import { truckCab } from './vehicles.ts';
import { Person } from './person.ts';
import { kit } from './crew.ts';
import { depot } from './depot.ts';
import { type Group, PerspectiveCamera, Scene, MeshStandardMaterial, Mesh, PlaneGeometry, type WebGLRenderer } from 'three';
import { VEHICLES } from './models.ts';
import { lightUp, useSky } from './sky.ts';
import { SKIN_IDS, type SkinId } from './skins.ts';

const FAR = 16;
const FOV = 34;
/** Room each vehicle needs, tip to tip, while it sways. */
const WIDTHS: Record<SkinId, number> = { truck: 8.6, plane: 12.2 };

/** Shows both vehicles side by side behind the menus, or one of them above the levels. */
export class Showroom {
  /** The vehicle on show, or null for both. */
  only: SkinId | null = null;
  private team: Person[] = [];
  private clock = 0;
  staff() {
    this.team = [new Person('partner'), new Person('loader')];
    this.team.forEach((p, i) => {
      p.own = false;
      const tool = i ? suitcase('#e34123') : hoseRoll();
      tool.scale.setScalar(i ? 0.82 : 0.66);
      tool.position.set(-0.34, 0.51, 0.19);
      tool.name = 'carry';
      p.add(tool);
    });
    this.scene.add(...this.team);
  }
  private color = -1;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 400);
  private vehicles: { id: SkinId; model: Group }[] = [];

  constructor() {
    for (const x of [-8, 8]) {
      const hall = depot(x > 0);
      hall.position.set(x, 0, -5.9);
      this.scene.add(hall);
    }
    this.camera.position.set(0, 3.4, FAR);
    this.camera.lookAt(0, 1.2, 0);
    lightUp(this.scene, 'day', { side: 14, ahead: 12, behind: 12 }, 170);
    const shade = new Mesh(
      new PlaneGeometry(600, 400).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ color: '#566575', roughness: 0.45 }),
    );
    shade.receiveShadow = true;
    this.scene.add(shade);
  }

  /** Call once the two vehicles are loaded. Until then only the sky is on show. */
  fill(): void {
    this.color = kit.wear.color;
    for (const old of this.vehicles) {
      this.scene.remove(old.model);
      disposeScene(old.model);
    }
    this.vehicles = SKIN_IDS.map((id) => ({ id, model: VEHICLES[id]() }));
    const truck = this.vehicles.find((v) => v.id === 'truck');
    if (truck) truckCab(truck.model);
    this.scene.add(...this.vehicles.map((v) => v.model));
  }

  get ready() {
    return this.vehicles.length === 2;
  }
  draw(renderer: WebGLRenderer, seconds: number, aspect: number, lobby = false): void {
    this.camera.lookAt(0, lobby ? 0.1 : 1.2, 0);
    if (this.vehicles.length && this.color !== kit.wear.color) this.fill();
    const halfHeight = Math.tan((FOV * Math.PI) / 360) * FAR;
    const halfWidth = halfHeight * aspect;
    this.vehicles.forEach(({ id, model }, n) => {
      model.visible = !this.only || this.only === id;
      const room = this.only ? Math.min(halfWidth * 1.6, halfHeight * 1.35) : Math.min(halfWidth * 0.95, halfHeight * 2);
      model.scale.setScalar(room / WIDTHS[id]);
      model.position.set(this.only ? 0 : (n ? 0.5 : -0.5) * halfWidth, this.only ? halfHeight * 0.31 : 0, 0);
      model.rotation.y = Math.PI + (n ? 1 : -1) * 0.8 + Math.sin(seconds * 0.52 + n) * 0.26;
    });
    const dt = Math.max(0, Math.min(0.1, seconds - this.clock));
    this.clock = seconds;
    this.team.forEach((p, i) => {
      p.visible = !this.only;
      if (!p.visible) return;
      const side = i ? 1 : -1;
      const size = Math.min(1, halfWidth / 8);
      p.scale.setScalar(size);
      const shift = seconds * 0.96 + i;
      const x = side * halfWidth * (0.16 + 0.1 * Math.sin(shift));
      p.position.z = 2.95 * size;
      p.position.x = x;
      p.play(Math.abs(Math.cos(shift)) > 0.36 ? 'walk' : 'idle', 0.75);
      p.gesture = Math.cos(shift) > 0 ? 'hold' : 'wave';
      p.rest.face = side * 0.74;
      p.update(dt);
      const tool = p.getObjectByName('carry')!;
      p.hand('L').getWorldPosition(tool.position);
      p.worldToLocal(tool.position);
      tool.position.y -= i ? 0.24 : 0.15;
    });
    this.scene.children.forEach((o) => o instanceof Mesh && (o.position.y = this.only ? halfHeight * 0.31 : 0));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    useSky(renderer, this.scene, 'day');
    renderer.render(this.scene, this.camera);
  }
}
