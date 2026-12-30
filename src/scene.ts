import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh,
  MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three';
import { type Drive, ROAD_HALF } from './drive.ts';

const VIEW = 170;
const DASH_GAP = 8;
const BLOCK_GAP = 17;
const SKY = '#9fd3f5';

/** Draws a drive with plain shapes. The truck stays at z = 0 and the road ahead runs towards -z. */
export class View {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(60, 1, 0.1, 400);
  private truck = new Group();
  private cones: Mesh[] = [];
  private dashes = new Group();
  private blocks = new Group();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.background = new Color(SKY);
    this.scene.fog = new Fog(SKY, 70, VIEW);
    const sun = new DirectionalLight('#fff3d6', 2.4);
    sun.position.set(-8, 14, 6);
    this.scene.add(new HemisphereLight('#ffffff', '#6b7a66', 1.8), sun);

    this.ground(120, '#b9bcc0', -0.05);
    this.ground(ROAD_HALF * 2, '#44484f', 0);
    for (let n = 0; n < VIEW / DASH_GAP; n++) this.dashes.add(box(0.25, 0.02, 3.5, '#f6d743', 0, 0.02, -n * DASH_GAP));
    const paint = ['#9c4a35', '#b98f6a', '#7b8794', '#a65d42', '#cbb794'];
    for (let n = 0; n < VIEW / BLOCK_GAP; n++) {
      for (const side of [-1, 1]) {
        const height = 12 + ((n * 7 + (side > 0 ? 5 : 0)) % 17);
        const colour = paint[(n * 2 + (side > 0 ? 1 : 0)) % paint.length]!;
        this.blocks.add(box(12, height, 14, colour, side * (ROAD_HALF + 9), height / 2, -n * BLOCK_GAP));
      }
    }
    this.scene.add(this.dashes, this.blocks);

    this.truck.add(
      box(2, 1.5, 4.4, '#c8201e', 0, 1.25, 0.3), box(2, 1.7, 1.4, '#d92a27', 0, 1.35, -2.5),
      box(2.04, 0.25, 5.9, '#ffffff', 0, 1.05, -0.2), box(0.6, 0.25, 5, '#c9ced6', 0, 2.2, 0),
      box(1.5, 0.2, 0.35, '#2f6fed', 0, 2.3, -2.6),
    );
    const wheel = new CylinderGeometry(0.5, 0.5, 0.4, 16).rotateZ(Math.PI / 2);
    const rubber = new MeshLambertMaterial({ color: '#1d1f23' });
    for (const x of [-0.95, 0.95]) for (const z of [-2.3, 1.6]) {
      const tyre = new Mesh(wheel, rubber);
      tyre.position.set(x, 0.5, z);
      this.truck.add(tyre);
    }
    this.scene.add(this.truck);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  draw(d: Drive): void {
    this.truck.position.x = d.x;
    this.truck.rotation.set(0, -d.sideSpeed * 0.022, -d.sideSpeed * 0.008);
    this.dashes.position.z = d.distance % DASH_GAP;
    const loop = this.blocks.children.length / 2 * BLOCK_GAP;
    this.blocks.children.forEach((block, i) => {
      const start = Math.floor(i / 2) * BLOCK_GAP;
      block.position.z = 20 - ((((start - d.distance) % loop) + loop) % loop);
    });
    d.cones.forEach((cone, i) => {
      const mesh = (this.cones[i] ??= this.addCone());
      mesh.position.set(cone.x, cone.hit ? 0.3 : 0.7, d.distance - cone.z);
      mesh.rotation.z = cone.hit ? 1.4 : 0;
    });
    this.camera.position.set(d.x * 0.55, 6, 11);
    this.camera.lookAt(d.x * 0.7, 1, -9);
    this.renderer.render(this.scene, this.camera);
  }

  private ground(width: number, colour: string, y: number): void {
    const plane = new Mesh(new PlaneGeometry(width, 400).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: colour }));
    plane.position.set(0, y, -150);
    this.scene.add(plane);
  }

  private addCone(): Mesh {
    const mesh = new Mesh(new ConeGeometry(0.55, 1.4, 16), new MeshLambertMaterial({ color: '#ff7a1a' }));
    this.scene.add(mesh);
    return mesh;
  }
}

function box(w: number, h: number, l: number, colour: string, x: number, y: number, z: number): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, l), new MeshLambertMaterial({ color: colour }));
  mesh.position.set(x, y, z);
  return mesh;
}
