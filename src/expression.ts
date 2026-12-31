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
  surface.roughness = 0.63;
  surface.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      'varying vec3 originalFace;uniform float eyeHeight;uniform vec3 pose;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
     #include <color_fragment>
     vec2 face=vec2(abs(originalFace.x),originalFace.y-eyeHeight);
     float frontMask=smoothstep(.005,.035,originalFace.z);
     float eyeLight=(1.-smoothstep(.001,.004,length(face-vec2(.035,.002))))*frontMask*(1.-pose.x);
     float cheek=(1.-smoothstep(.001,.021,length(face-vec2(.046,-.032))))*frontMask;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.12,.85,.82),cheek*.45);
     diffuseColor.rgb+=vec3(.54,.59,.63)*eyeLight;
    `,
      );
    shader.uniforms.hairEnabled = { value: name === 'firefighter' || name === 'partner' ? 0 : 1 };
    shader.fragmentShader =
      'uniform float hairEnabled;\n' +
      shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
       #include <roughnessmap_fragment>
       float sideHair=1.-smoothstep(-.02,.034,originalFace.z);
       float hair=hairEnabled*smoothstep(.032-.065*sideHair,.065-.065*sideHair,originalFace.y-eyeHeight);
       float strands=.5+.5*sin(574.*originalFace.x+120.*originalFace.z+sin(originalFace.y*48.)*1.4);
       diffuseColor.rgb*=1.+hair*(strands-.5)*.19;
       roughnessFactor=mix(roughnessFactor,.42+.13*strands,hair);
    `,
      );
    shader.uniforms.pose = pose;
    shader.uniforms.eyeHeight = height;
    shader.vertexShader =
      'varying vec3 originalFace;uniform vec3 pose;uniform float eyeHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   originalFace=position;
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

const shoulder = new Vector3(),
  elbow = new Vector3(),
  hand = new Vector3(),
  forward = new Vector3(),
  bend = new Vector3(),
  first = new Vector3(),
  last = new Vector3();
/** Law of cosines for the user's upper and lower arm. A target past the reach
 * of both bones straightens the elbow without stretching the hand. */
export function reach(upper: Object3D, lower: Object3D, palm: Object3D, target: Vector3, side: number) {
  if (upper === lower || lower === palm) return;
  upper.getWorldPosition(shoulder);
  lower.getWorldPosition(elbow);
  palm.getWorldPosition(hand);
  const u = shoulder.distanceTo(elbow),
    v = elbow.distanceTo(hand);
  forward.subVectors(target, shoulder);
  const d = Math.min(u + v - 0.0001, Math.max(Math.abs(u - v) + 0.0001, forward.length()));
  if (d < 0.001 || u < 0.01 || v < 0.01) return;
  forward.normalize();
  const along = (d * d + u * u - v * v) / (2 * d);
  bend.set(side * 0.18, -1, 0.16);
  bend.addScaledVector(forward, -bend.dot(forward)).normalize();
  first
    .copy(forward)
    .multiplyScalar(along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, u * u - along * along)));
  last.copy(forward).multiplyScalar(d).sub(first);
  direct(upper, lower, first);
  direct(lower, palm, last);
}
