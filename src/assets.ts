/** Loads the models and surface pictures, and gives out copies that are cheap to draw. */
import {
  type BufferAttribute,
  type BufferGeometry,
  DataTexture,
  Float32BufferAttribute,
  Group,
  type InterleavedBufferAttribute,
  LinearSRGBColorSpace,
  type Material,
  Matrix3,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NearestFilter,
  type Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VEHICLES = ['truck', 'plane', 'sedan', 'taxi', 'suv', 'van'] as const;
export type VehicleName = (typeof VEHICLES)[number];
export const PEOPLE = [
  'firefighter',
  'partner',
  'crew',
  'loader',
  'pilot',
  'man',
  'woman',
  'grandpa',
  'grandma',
  'girl',
  'boy',
] as const;
export type PersonName = (typeof PEOPLE)[number];
export const WALLS = ['brick-red', 'brick-tan', 'brick-dark', 'office', 'stone'] as const;

/** Pictures that hold numbers, not colours. */
const DATA = [...WALLS.flatMap((w) => [`${w}-n`, `${w}-r`]), 'asphalt-n', 'paving-n'];
const COLOURS = [...WALLS.flatMap((w) => [w, `${w}-l`]), 'asphalt', 'paving', 'grass', 'leaves'];

const models = new Map<string, GLTF>();
const textures = new Map<string, Texture>();
const waiting = new Map<string, Promise<void>>();

/** Runs a download once. One that failed may be tried again. */
function once(key: string, get: () => Promise<void>): Promise<void> {
  let task = waiting.get(key);
  if (!task) {
    task = get().catch((error: unknown) => {
      waiting.delete(key);
      throw error;
    });
    waiting.set(key, task);
  }
  return task;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const getModel = (name: string) => once(name, async () => void models.set(name, await loader.loadAsync(`/models/${name}.glb`)));
const getTexture = (name: string) =>
  once(`t:${name}`, async () => {
    const map = await new TextureLoader().loadAsync(`/textures/${name}.webp`);
    map.colorSpace = DATA.includes(name) ? LinearSRGBColorSpace : SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = 8;
    textures.set(name, map);
  });

export const selected = (skin: 'truck' | 'plane') => getModel(skin);
const remembered = 'go-crew.last-ride';
export function prefer(skin: 'truck' | 'plane') {
  try {
    localStorage.setItem(remembered, skin);
  } catch {
    /* private browsing */
  }
  void getModel(skin).catch(() => {}); // fetched() handles retries and reports errors.
}
export async function loadHeroes() {
  let first: string | null = null;
  try {
    first = localStorage.getItem(remembered);
  } catch {
    /* use simultaneous downloads */
  }
  if (first === 'truck' || first === 'plane') await getModel(first);
  await Promise.all([getModel('truck'), getModel('plane')]);
}
/** Everything a drive needs. */
export const loadDrive = () =>
  Promise.all([getModel('woman'), ...VEHICLES.map(getModel), ...DATA.map(getTexture), ...COLOURS.map(getTexture)]);
/** The people for the stops. They are larger, so they come after. */
export const loadStaff = () => Promise.all(['partner', 'loader'].map(getModel));
export const loadPeople = () => Promise.all(PEOPLE.map(getModel));

function found<T>(from: Map<string, T>, name: string): T {
  const item = from.get(name);
  if (!item) throw new Error(`${name} is not loaded yet`);
  return item;
}
export const texture = (name: string): Texture => found(textures, name);
export const person = (name: PersonName): GLTF => found(models, name);

/** All plain materials share one small picture, a swatch for each, so a whole vehicle can be drawn at once. */
const SWATCHES = 64;
const GLOW = 3;
const strip = (colour: boolean) => {
  const map = new DataTexture(new Uint8Array(SWATCHES * 4), SWATCHES, 1);
  map.colorSpace = colour ? SRGBColorSpace : LinearSRGBColorSpace;
  map.magFilter = map.minFilter = NearestFilter;
  return map;
};
const [colours, shine, glows] = [strip(true), strip(false), strip(true)];
const shared = new MeshStandardMaterial({
  map: colours,
  roughnessMap: shine,
  metalnessMap: shine,
  roughness: 1,
  metalness: 1,
  emissiveMap: glows,
  emissive: '#ffffff',
  emissiveIntensity: GLOW,
});
const swatches: string[] = [];

function swatch(material: MeshStandardMaterial): number {
  const known = swatches.indexOf(material.name);
  if (known >= 0) return known;
  const n = swatches.push(material.name) - 1;
  if (n >= SWATCHES) throw new Error('Too many materials');
  const write = (map: DataTexture, values: number[]) => {
    (map.image.data as Uint8Array).set([...values.map((v) => Math.round(Math.min(1, v) * 255)), 255], n * 4);
    map.needsUpdate = true;
  };
  write(colours, material.color.clone().convertLinearToSRGB().toArray());
  write(shine, [0, material.roughness, material.metalness]);
  write(
    glows,
    material.emissive
      .clone()
      .multiplyScalar(material.emissiveIntensity / GLOW)
      .convertLinearToSRGB()
      .toArray(),
  );
  return n;
}

/** A plain copy of a shape in world units. The files hold compressed numbers that cannot be moved or joined as they are. */
function flatten(mesh: Mesh, u: number | null): BufferGeometry {
  const from = mesh.geometry as BufferGeometry;
  const shape = from.clone();
  const turn = new Matrix3().getNormalMatrix(mesh.matrixWorld);
  const v = new Vector3();
  const copy = (name: 'position' | 'normal', move: (v: Vector3) => Vector3) => {
    const a = from.getAttribute(name) as BufferAttribute | InterleavedBufferAttribute;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) move(v.fromBufferAttribute(a, i)).toArray(out, i * 3);
    return new Float32BufferAttribute(out, 3);
  };
  for (const name of Object.keys(shape.attributes)) shape.deleteAttribute(name);
  shape.setAttribute(
    'position',
    copy('position', (p) => p.applyMatrix4(mesh.matrixWorld)),
  );
  shape.setAttribute(
    'normal',
    copy('normal', (n) => n.applyMatrix3(turn).normalize()),
  );
  if (u !== null) {
    const count = shape.getAttribute('position').count;
    shape.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: count }, () => [(u + 0.5) / SWATCHES, 0.5]).flat(), 2));
  }
  return shape;
}

const made = new Map<string, Group>();
const coats = new Map<string, Material>();
const coat = (material: MeshStandardMaterial, colour?: string): Material => {
  const key = `${material.name} ${colour ?? ''}`;
  let coated = coats.get(key);
  if (!coated) {
    coated = new MeshPhysicalMaterial({ color: colour ?? material.color, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.05 });
    // The tape returns more light when seen along the incident beam.
    if (material.name === 'yellow' || material.name === 'red') {
      coated.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 panel;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npanel=position;');
        shader.fragmentShader =
          'varying vec3 panel;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
          #include <emissivemap_fragment>
          float tape=${material.name === 'yellow' ? '1.' : 'step(3.34,panel.z)*step(panel.y,1.82)'};
          float retro=pow(max(0.,dot(normal,normalize(vViewPosition))),6.);
          totalEmissiveRadiance+=diffuseColor.rgb*tape*(.17+.56*retro);
        `,
          );
      };
      coated.customProgramCacheKey = () => 'reflect-' + material.name;
    }
    coats.set(key, coated);
  }
  return coated;
};

/**
 * A copy of a vehicle. The materials in `glossy` get real car paint, and the first of them may be given another colour.
 * Parts that the game moves or hides keep their names.
 */
export function vehicle(name: VehicleName, glossy: string[], colour?: string): Group {
  let master = made.get(name);
  if (!master) {
    master = new Group();
    const { scene } = found(models, name);
    // The files face the viewer. In the game, ahead is -z.
    scene.rotation.y = Math.PI;
    scene.updateMatrixWorld(true);
    const groups = new Map<string, { mesh: Mesh; part: string }[]>();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      let top: Object3D = o;
      while (top.parent && top.parent !== scene) top = top.parent;
      const { name: material } = o.material as Material;
      const key = `${top.name}|${glossy.includes(material) ? material : ''}`;
      groups.set(key, [...(groups.get(key) ?? []), { mesh: o, part: top.name }]);
    });
    for (const [key, items] of groups) {
      const [part, own] = key.split('|') as [string, string];
      const shape = mergeGeometries(
        items.map(({ mesh }) => flatten(mesh, own ? null : swatch(mesh.material as MeshStandardMaterial))),
      );
      const mesh = new Mesh(shape, own ? (items[0]!.mesh.material as Material) : shared);
      mesh.name = part;
      mesh.userData.own = own;
      mesh.castShadow = part === 'body' || part.startsWith('ladder') || part === 'bucket';
      mesh.receiveShadow = true;
      master.add(mesh);
    }
    made.set(name, master);
  }
  const copy = master.clone();
  copy.traverse((o) => {
    if (o instanceof Mesh && o.userData.own)
      o.material = coat(o.material as MeshStandardMaterial, o.userData.own === glossy[0] ? colour : undefined);
  });
  return copy;
}
