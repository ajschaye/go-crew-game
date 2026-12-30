import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Object3D } from 'three';
import { bake, glow } from './bake.ts';
import { box, paint } from './models.ts';
import { gold, red, rubber, silver } from './depot.ts';

/** A small tile gives the two decks a raised tread without a mesh for every ridge. */
export function finishDeck(ride: Object3D) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d')!;
  ctx.fillStyle = '#8c9eab';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      ctx.save();
      ctx.translate(16 + 32 * x, 16 + 32 * y);
      ctx.rotate((x + y) % 2 ? 0.76 : -0.76);
      const shine = ctx.createLinearGradient(-5, 0, 5, 0);
      shine.addColorStop(0, '#324455');
      shine.addColorStop(0.37, '#eef5ff');
      shine.addColorStop(1, '#67717b');
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(5, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  const map = new CanvasTexture(tile);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(7, 1);
  const alloy = new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.006, roughness: 0.33, metalness: 0.6 });
  for (const [w, h, z, y] of [
    [2.08, 0.32, 3.59, 0.646],
    [1.51, 0.33, -3.84, 0.852],
  ] as const) {
    const plate = new Mesh(new PlaneGeometry(w, h), alloy);
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, y, z);
    plate.receiveShadow = true;
    ride.add(plate);
  }
  const tape = new Group();
  for (let i = -8; i <= 8; i++) {
    const piece = box(0.121, 0.062, 0.016, glow(i % 2 ? '#ffec43' : '#ff4334'), i * 0.119, 0.573, 3.814);
    tape.add(piece);
  }
  ride.add(bake(tape));
}

/** Dashboard, switches and windscreen posts surround the live steering controls. */
export function instrumentFrame(truck: boolean) {
  const shell = new Group();
  const trim = truck ? red : silver;
  const dash = paint('#2c3c4a');
  shell.add(box(2.46, 0.32, 0.28, dash, 0, -0.495, -1.245), box(2.46, 0.025, 0.31, rubber, 0, -0.327, -1.23));
  for (const s of [-1, 1]) {
    const post = box(0.064, 1.3, 0.14, rubber, 1.03 * s, 0.09, -1.23);
    post.rotation.z = s * (truck ? 0.08 : 0.33);
    shell.add(post);
    shell.add(box(0.37, 0.172, 0.052, rubber, s * 0.66, -0.438, -1.09), box(0.42, 0.012, 0.05, trim, s * 0.66, -0.343, -1.09));
    for (let i = 0; i < 5; i++) {
      const x = s * (0.525 + i * 0.068);
      shell.add(
        box(0.041, 0.055, 0.027, i === 1 ? gold : silver, x, -0.433, -1.056),
        box(0.031, 0.018, 0.018, glow(i === 1 ? '#ffae43' : '#91ffe8'), x, -0.381, -1.056),
      );
    }
    if (!truck) {
      const brace = box(0.046, 0.96, 0.076, dash, 0.58 * s, 0.106, -1.23);
      brace.rotation.z = s * 0.21;
      shell.add(brace);
    }
  }
  return bake(shell);
}

export function companionSeat(truck: boolean) {
  const seat = new Group();
  const fabric = paint(truck ? '#444c53' : '#24416a');
  seat.add(
    box(0.59, 0.17, 0.59, fabric, 0, -0.68, -0.05),
    box(0.57, 0.86, 0.16, fabric, 0, -0.21, 0.21),
    box(0.43, 0.24, 0.19, rubber, 0, 0.28, 0.21),
    box(0.56, 0.07, 0.2, silver, 0, 0.07, 0.21),
  );
  for (const s of [-1, 1]) seat.add(box(0.067, 0.084, 0.43, rubber, s * 0.32, -0.4, -0.046));
  return bake(seat);
}
