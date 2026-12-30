import {
  Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshLambertMaterial, MeshPhongMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, SphereGeometry, type WebGLRenderer,
} from 'three';
import { type Drive, ROAD_HALF } from './drive.ts';
import { box, OBSTACLES, VEHICLES } from './models.ts';
import type { SkinId } from './skins.ts';

export const SKY = '#9fd3f5';
const VIEW = 170;

export function lights(): Group {
  const sun = new DirectionalLight('#fff3d6', 2.6);
  sun.position.set(-8, 14, 9);
  return new Group().add(new HemisphereLight('#ffffff', '#7d8794', 2.1), sun);
}

/** Things beside the way that come round again and again. `gap` is the distance between rows. */
type Scenery = { fixed: Group; rows: Group[]; gap: number };

function street(): Scenery {
  const fixed = new Group();
  const ground = (width: number, colour: string, y: number) => {
    const plane = new Mesh(new PlaneGeometry(width, 400).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: colour }));
    plane.position.set(0, y, -150);
    fixed.add(plane);
  };
  ground(120, '#b9bcc0', -0.05);
  ground(ROAD_HALF * 2, '#44484f', 0);
  const flat = (color: string) => new MeshPhongMaterial({ color, shininess: 0 });
  const walls = ['#9c4a35', '#b98f6a', '#7b8794', '#a65d42', '#cbb794'].map(flat);
  const yellow = flat('#f6d743');
  const gap = 17;
  const rows = Array.from({ length: VIEW / gap }, (_, n) => {
    const row = new Group();
    for (const side of [0, 1]) {
      const height = 12 + ((n * 7 + side * 5) % 17);
      row.add(box(12, height, 14, walls[(n * 2 + side) % walls.length]!, (side ? 1 : -1) * (ROAD_HALF + 9), height / 2, 0));
    }
    row.add(box(0.25, 0.02, 3.5, yellow, 0, 0.02, 0), box(0.25, 0.02, 3.5, yellow, 0, 0.02, gap / 2));
    return row;
  });
  return { fixed, rows, gap };
}

function clouds(): Scenery {
  const puff = new SphereGeometry(1, 14, 10);
  const white = new MeshLambertMaterial({ color: '#ffffff', emissive: '#8fa6b8', emissiveIntensity: 0.35 });
  const gap = 14;
  const rows = Array.from({ length: Math.floor(VIEW / gap) }, (_, n) => {
    const row = new Group();
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const ball = new Mesh(puff, white);
        const size = 2 + ((n * 3 + k * 5) % 4) * 0.7;
        ball.scale.set(size * 1.5, size * 0.8, size);
        ball.position.set(side * (15 + ((n * 5) % 9) + k * 2.6), ((n * 7 + side * 3) % 11) - 6 + (k % 2), k);
        row.add(ball);
      }
    }
    return row;
  });
  return { fixed: new Group(), rows, gap };
}

const SCENERY: Record<SkinId, () => Scenery> = { truck: street, plane: clouds };

/** Draws one drive. The vehicle stays at z = 0 and the way ahead runs towards -z. */
export class DriveView {
  private scene = new Scene();
  private camera = new PerspectiveCamera(60, 1, 0.1, 400);
  private vehicle: Group;
  private scenery: Scenery;
  private obstacles: Group[];
  private finish = new Group();

  constructor(skin: SkinId, drive: Drive) {
    this.scene.background = new Color(SKY);
    this.scene.fog = new Fog(SKY, 70, VIEW);
    this.vehicle = VEHICLES[skin]();
    this.vehicle.scale.setScalar(skinScale[skin]);
    this.scenery = SCENERY[skin]();
    this.obstacles = drive.cones.map(OBSTACLES[skin]);
    const checks = [new MeshPhongMaterial({ color: '#ffffff' }), new MeshPhongMaterial({ color: '#17181b' })];
    for (let n = 0; n < 12; n++) for (const row of [0, 1]) {
      this.finish.add(box(1, 0.8, 0.2, checks[(n + row) % 2]!, n - 5.5, 6 + row * 0.8, 0));
    }
    this.finish.add(box(0.3, 7.6, 0.3, checks[0]!, -6.1, 3.8, 0), box(0.3, 7.6, 0.3, checks[0]!, 6.1, 3.8, 0));
    this.scene.add(lights(), this.vehicle, this.scenery.fixed, ...this.scenery.rows, ...this.obstacles, this.finish);
  }

  draw(renderer: WebGLRenderer, d: Drive, aspect: number): void {
    this.vehicle.position.x = d.x;
    this.vehicle.rotation.set(0, -d.sideSpeed * 0.022, -d.sideSpeed * 0.01);
    const { rows, gap } = this.scenery;
    const loop = rows.length * gap;
    rows.forEach((row, n) => {
      row.position.z = 20 - ((((n * gap - d.distance) % loop) + loop) % loop);
    });
    d.cones.forEach((cone, i) => {
      const thing = this.obstacles[i]!;
      thing.position.set(cone.x, 0, d.distance - cone.z);
      thing.rotation.z = cone.hit ? 1.4 : 0;
      thing.visible = cone.z > d.distance - 12 && cone.z < d.distance + VIEW;
    });
    this.finish.position.z = d.distance - d.length;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(d.x * 0.55, 6.4, 11);
    this.camera.lookAt(d.x * 0.7, 1, -9);
    renderer.render(this.scene, this.camera);
  }

  /** Gives the graphics memory back. Every try builds a new view, so without this a long session would run out. */
  dispose(): void {
    this.scene.traverse((o) => o instanceof Mesh && o.geometry.dispose());
  }
}

/** The jet is wider than the road rules allow for, so it is drawn smaller. */
const skinScale: Record<SkinId, number> = { truck: 0.95, plane: 0.62 };
