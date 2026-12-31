import { Group, Vector3, type Scene } from 'three';
import { BUCKET, type Spot, type Step } from './job.ts';
import { cylinder, gold, silver, navy } from './depot.ts';
import { firstAidBag } from './gear.ts';
import type { Ladder } from './ladder.ts';
import type { Person } from './person.ts';
import { cones } from './places.ts';

/** Where the pump and the ladder controls are, on the near side of the truck. */
const PUMP = { x: -9.55, z: -0.35 };
const CONTROLS = { x: -5.3, z: -0.3 };
const CONES = [
  [-2.6, 0.6],
  [0.2, 0.9],
  [5.9, 0.7],
  [7.4, -1.2],
] as const;

export function partnerActions(
  scene: Scene,
  partner: Person,
  ladder: Ladder | null,
  updates: ((seconds: number, dt: number) => void)[],
) {
  /** What the partner does while the child has a step to do. They always do a part of the same work. */
  function help(step: Step): void {
    const to = (path: Spot[], move?: string, face?: number) => partner.go(path, move, face);
    const up = Math.PI;
    switch (step.id) {
      case 'open':
        to([{ x: -6.7, z: 0.6 }], 'idle', -2.1);
        break;
      case 'hose':
        to([{ x: -9.9, z: 0.9 }, PUMP], 'use', up);
        couple();

        break;
      case 'spray':
        to(
          [
            { x: -7, z: 1 },
            { x: 0.9, z: -0.7 },
          ],
          'hold',
          2.75,
        );
        break;
      case 'tool':
        bringCones();
        break;
      case 'door':
        to([{ x: 5.4, z: -0.5 }], 'idle', -2.6);
        break;
      case 'help':
        to([{ x: 4.3, z: -0.7 }], 'use', -2.7);
        break;
      case 'tank':
        to([{ x: -2, z: 0.6 }, CONTROLS], 'use', up);
        ladder?.moveTo(new Vector3(BUCKET.x, 0.1, BUCKET.z));
        break;
      case 'bucket':
        to([CONTROLS], 'use', up);
        break;
      case 'seat':
        bringFirstAid();
        ladder?.fold();
        break;
      case 'off':
        to([{ x: -3.9, z: 2.4 }], 'idle', 0);
        break;
      case 'ramp':
      case 'bags':
      case 'load':
        to([{ x: -3.9, z: 2 }], 'use', -Math.PI / 2);
        break;
      case 'on':
        to(
          [
            { x: -3.9, z: 5.6 },
            { x: -10.6, z: 5.9 },
          ],
          'idle',
          2.4,
        );
        break;
      case 'close':
        to([{ x: -9.4, z: 4.8 }], 'idle', 2.2);
        break;
    }
  }

  function couple() {
    const sleeve = new Group(),
      start = new Vector3(),
      socket = new Vector3(-9.2, 0.98, -0.92),
      support = new Vector3();
    sleeve.add(cylinder(gold, 0.093, 0.23, 0, 0, 0), cylinder(silver, 0.102, 0.068, 0, 0.085, 0));
    for (let k = 0; k < 4; k++) sleeve.add(cylinder(navy, 0.026, 0.1, 0.09 * Math.sin(k * 1.57), 0, 0.09 * Math.cos(k * 1.57)));
    sleeve.visible = false;
    scene.add(sleeve);
    let progress = 0;
    updates.push((_, dt) => {
      if (progress === 1) return;
      if (partner.path.length) {
        // Called away to the next step with it half on: leave it on the outlet, not in the air.
        if (progress) {
          progress = 1;
          sleeve.rotation.set(Math.PI / 2, Math.PI, 0);
          sleeve.position.copy(socket);
        }
        return;
      }
      if (!progress) {
        if (Math.hypot(partner.position.x - PUMP.x, partner.position.z - PUMP.z) > 0.67) return;
        partner.hand('L').getWorldPosition(start);
        sleeve.visible = true;
      }
      progress = Math.min(1, progress + dt * 1.3);
      sleeve.rotation.set(Math.PI / 2, progress * Math.PI, 0);
      sleeve.position.lerpVectors(start, socket, Math.min(1, progress * 1.6));
      partner.reachFor('L', sleeve.position);
      partner.reachFor('R', support.copy(sleeve.position).addScalar(-0.083));
    });
  }
  function bringCones(): void {
    partner.go([...CONES.map(([x, z]) => ({ x: x - 0.4, z: z + 0.6 })), { x: 5.4, z: -0.4 }], 'idle', -2.6);
    let earlier = 1;
    CONES.forEach(([x, z], n) => {
      let up = 0;
      const cone = cones([[0, 0]]);
      cone.position.set(x, 0, z);
      cone.visible = false;
      scene.add(cone);
      // If the child is quick the partner leaves early. Then the rest go up one after the other, not all at once.
      updates.push((_, dt) => {
        if (n === 0) earlier = 1;
        if (up < 1 && earlier === 1 && partner.path.length < CONES.length + 1 - n) {
          up = Math.min(1, up + dt * 5);
          cone.visible = true;
          cone.scale.setScalar(Math.max(0.01, up));
        }
        earlier = up;
      });
    });
  }

  function bringFirstAid(): void {
    const bag = firstAidBag();
    const hand = partner.hand('L');
    bag.position.set(0, 0.16, 0);
    bag.rotation.x = Math.PI;
    hand.add(bag);
    partner.go(
      [
        { x: -2.4, z: 0 },
        { x: -3.3, z: -3 },
      ],
      'kneel',
      -0.9,
    );
    updates.push(() => {
      if (partner.path.length || !bag.parent || bag.parent === scene) return;
      scene.add(bag);
      bag.position.set(-3.75, 0, -2.75);
      bag.rotation.set(0, 0.6, 0);
    });
  }

  return help;
}
