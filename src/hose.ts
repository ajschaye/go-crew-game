import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three';

/** Fixed topology. Transport a normal along the line rather than creating a new tube and GPU buffers every frame. */
export class HoseGeometry extends BufferGeometry {
  private curve = new CatmullRomCurve3();
  private midpoint = new Vector3();
  private tangent = new Vector3();
  private side = new Vector3();
  private up = new Vector3();
  private offset = new Vector3();
  constructor() {
    super();
    const triangles: number[] = [];
    for (let n = 0; n < 46; n++)
      for (let i = 0; i < 8; i++) {
        const a = n * 8 + i,
          b = n * 8 + ((i + 1) % 8);
        triangles.push(a, b, a + 8, b, b + 8, a + 8);
      }
    this.setIndex(triangles);
    for (const name of ['position', 'normal']) this.setAttribute(name, new Float32BufferAttribute(47 * 8 * 3, 3));
  }
  bend(points: Vector3[], pressure: number) {
    const { curve, midpoint, tangent, up, side, offset } = this;
    const pos = this.getAttribute('position'),
      normal = this.getAttribute('normal');
    curve.points = points;
    up.set(0, 1, 0);
    for (let i = 0; i <= 46; i++) {
      curve.getPoint(i / 46, midpoint);
      curve.getTangent(i / 46, tangent);
      if (Math.abs(tangent.dot(up)) > 0.995) up.set(1, 0, 0);
      side.crossVectors(tangent, up).normalize();
      up.crossVectors(side, tangent);
      for (let j = 0; j < 8; j++) {
        const a = (Math.PI * j) / 4;
        offset.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        normal.setXYZ(i * 8 + j, offset.x, offset.y, offset.z);
        offset.multiplyScalar(0.043 + pressure * 0.016).add(midpoint);
        pos.setXYZ(i * 8 + j, offset.x, offset.y, offset.z);
      }
    }
    pos.needsUpdate = normal.needsUpdate = true;
  }
}
