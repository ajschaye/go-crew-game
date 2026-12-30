import { type BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LIT = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
const GLOW = new MeshBasicMaterial({ vertexColors: true });

/** A colour that shines by itself, for lamps. */
export const glow = (color: string): MeshBasicMaterial => new MeshBasicMaterial({ color });

/**
 * Joins the plain coloured parts of a model into at most two meshes. A model of eighty parts then costs the tablet as much
 * to draw as a model of two. Parts with a picture on them, or that are very shiny, stay as they are.
 */
export function bake(model: Group): Group {
  model.updateMatrixWorld(true);
  const lit: BufferGeometry[] = [];
  const lamps: BufferGeometry[] = [];
  const done = new Group();
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const material = part.material as MeshStandardMaterial | MeshBasicMaterial;
    if (material.map || (material instanceof MeshStandardMaterial && material.roughness < 0.2)) {
      const copy = new Mesh(part.geometry, material);
      copy.applyMatrix4(part.matrixWorld);
      copy.receiveShadow = true;
      done.add(copy);
      return;
    }
    const shape = (part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()) as BufferGeometry;
    shape.applyMatrix4(part.matrixWorld);
    shape.deleteAttribute('uv');
    const { r, g, b } = material.color as Color;
    const { count } = shape.getAttribute('position');
    const colours = new Float32BufferAttribute(count * 3, 3);
    for (let i = 0; i < count; i++) colours.setXYZ(i, r, g, b);
    shape.setAttribute('color', colours);
    (material instanceof MeshBasicMaterial ? lamps : lit).push(shape);
  });
  if (lit.length) {
    const mesh = new Mesh(mergeGeometries(lit), LIT);
    mesh.castShadow = mesh.receiveShadow = true;
    done.add(mesh);
  }
  if (lamps.length) done.add(new Mesh(mergeGeometries(lamps), GLOW));
  return done;
}
