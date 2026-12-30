import { type BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LIT = new MeshPhongMaterial({ vertexColors: true, shininess: 45 });
const GLOW = new MeshBasicMaterial({ vertexColors: true });

/** A colour that shines by itself, for lamps and flames. */
export const glow = (color: string): MeshBasicMaterial => new MeshBasicMaterial({ color });

/**
 * Joins the plain coloured parts of a model into at most two meshes. A model of eighty parts then costs the tablet as much
 * to draw as a model of two. Parts with a picture on them stay as they are.
 */
export function bake(model: Group): Group {
  model.updateMatrixWorld(true);
  const lit: BufferGeometry[] = [];
  const lamps: BufferGeometry[] = [];
  const done = new Group();
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const material = part.material as MeshPhongMaterial | MeshBasicMaterial;
    if (material.map) {
      const copy = new Mesh(part.geometry, material);
      copy.applyMatrix4(part.matrixWorld);
      done.add(copy);
      return;
    }
    const shape = (part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()) as BufferGeometry;
    shape.applyMatrix4(part.matrixWorld);
    shape.deleteAttribute('uv');
    const spots = shape.getAttribute('position');
    // A mirrored part would be inside out, so swap two corners of each triangle.
    if (part.matrixWorld.determinant() < 0) {
      for (const name of ['position', 'normal'] as const) {
        const a = shape.getAttribute(name);
        for (let i = 0; i < a.count; i += 3) {
          const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
          a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
          a.setXYZ(i + 1, x, y, z);
        }
      }
    }
    const { r, g, b } = material.color as Color;
    shape.setAttribute('color', new Float32BufferAttribute(Array.from({ length: spots.count }, () => [r, g, b]).flat(), 3));
    (material instanceof MeshBasicMaterial ? lamps : lit).push(shape);
  });
  if (lit.length) done.add(new Mesh(mergeGeometries(lit), LIT));
  if (lamps.length) done.add(new Mesh(mergeGeometries(lamps), GLOW));
  return done;
}
