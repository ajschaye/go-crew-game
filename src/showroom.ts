import { Color, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { VEHICLES } from './models.ts';
import { lights, SKY } from './scene.ts';
import { SKIN_IDS, type SkinId } from './skins.ts';

const FAR = 16;
const FOV = 34;
/** Room each vehicle needs, tip to tip, while it sways. */
const VEHICLE_WIDTH = 8.4;

/** Shows both vehicles side by side behind the menus, or one of them above the levels. */
export class Showroom {
  /** The vehicle on show, or null for both. */
  only: SkinId | null = null;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  private vehicles = SKIN_IDS.map((id) => ({ id, model: VEHICLES[id]() }));

  constructor() {
    this.scene.background = new Color(SKY);
    this.camera.position.set(0, 3.4, FAR);
    this.camera.lookAt(0, 1.2, 0);
    this.scene.add(lights(), ...this.vehicles.map((v) => v.model));
  }

  draw(renderer: WebGLRenderer, seconds: number, aspect: number): void {
    const halfHeight = Math.tan((FOV * Math.PI) / 360) * FAR;
    const halfWidth = halfHeight * aspect;
    this.vehicles.forEach(({ id, model }, n) => {
      model.visible = !this.only || this.only === id;
      const room = this.only ? Math.min(halfWidth * 1.6, halfHeight * 1.35) : Math.min(halfWidth * 0.95, halfHeight * 2);
      model.scale.setScalar(room / VEHICLE_WIDTH);
      model.position.set(this.only ? 0 : (n ? 0.5 : -0.5) * halfWidth, this.only ? halfHeight * 0.42 : 0, 0);
      model.rotation.y = Math.PI - 0.75 + Math.sin(seconds * 0.6 + n) * 0.35;
    });
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    renderer.render(this.scene, this.camera);
  }
}
