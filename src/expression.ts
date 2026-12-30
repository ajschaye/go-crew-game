import { Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import type { PersonName } from './assets.ts';
// Eye heights in the compressed MakeHuman rest meshes, before skinning.
const eyes: Record<PersonName, number> = {
  firefighter: 0.845,
  woman: 0.863,
  man: 0.873,
  boy: 0.84,
  girl: 0.833,
  grandpa: 0.858,
  grandma: 0.86,
  pilot: 0.856,
  crew: 0.86,
  loader: 0.856,
  partner: 0.839,
};
export function expression(mesh: Mesh, name: PersonName) {
  if (!(mesh.material instanceof MeshStandardMaterial)) return;
  const surface = (mesh.material = mesh.material.clone());
  const pose = { value: new Vector3() },
    height = { value: eyes[name] };
  surface.roughness = 0.69;
  surface.onBeforeCompile = (shader) => {
    shader.uniforms.pose = pose;
    shader.uniforms.eyeHeight = height;
    shader.vertexShader =
      'uniform vec3 pose;uniform float eyeHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   float dx=abs(position.x);
   float dy=position.y-eyeHeight;
   float front=smoothstep(-.018,.006,position.z);
   float eye=(1.-smoothstep(.013,.028,abs(dx-.037)))*(1.-smoothstep(.01,.023,abs(dy)))*front;
   transformed.y-=dy*eye*pose.x;
   float lip=dy+.053;
   float mouth=(1.-smoothstep(.022,.043,dx))*(1.-smoothstep(.005,.03,abs(lip)))*front;
   transformed.y+=mouth*(pose.y*(dx-.01)*.44-pose.z*(1.-smoothstep(-.009,.007,lip))*.014);
  `,
      );
  };
  return pose.value;
}
export type Gesture = 'wave' | 'point' | 'hold' | 'idle';
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3(),
  q = new Quaternion(),
  rot = new Quaternion();
/** Aim the existing upper arm and forearm after the animation mixer, in parent coordinates. */
export function direct(bone: Object3D, end: Object3D, dir: Vector3) {
  if (!bone.parent || bone === end) return;
  bone.getWorldPosition(a);
  end.getWorldPosition(b);
  bone.parent.getWorldQuaternion(q).invert();
  b.sub(a).normalize().applyQuaternion(q);
  c.copy(dir).normalize().applyQuaternion(q);
  bone.quaternion.premultiply(rot.setFromUnitVectors(b, c));
}
