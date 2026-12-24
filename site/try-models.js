import { AnimationMixer, Group, GLTFLoader, MeshLambertMaterial, NearestFilter, clone } from './vendor/three-0.186.1.js';

const folder = new URL('./try/', import.meta.url);
const library = new Map();

async function parse(buffer) {
  const native = window.createImageBitmap;
  window.createImageBitmap = undefined;
  const pending = new GLTFLoader().parseAsync(buffer, '');
  window.createImageBitmap = native;
  return pending;
}

async function load(name) {
  const response = await fetch(new URL(`${name}.bin`, folder));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const { scene, animations } = await parse(await response.arrayBuffer());
  scene.traverse(node => {
    if (!node.isMesh) return;
    const { map, side } = node.material;
    if (map) map.magFilter = NearestFilter;
    node.material = new MeshLambertMaterial({ map, side, alphaTest: 0.5 });
    node.castShadow = node.receiveShadow = true;
    node.frustumCulled = !node.isSkinnedMesh;
  });
  library.set(name, { scene, animations });
}

export async function loadModels(names, progress) {
  let done = 0;
  await Promise.all(names.map(async name => {
    await load(name);
    progress(++done, names.length);
  }));
}

export async function loadGround() {
  const picture = name => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = new URL(`${name}.png`, folder);
  });
  const [rules, grass, path, water] = await Promise.all([
    fetch(new URL('ground.json', folder)).then(response => response.json()), picture('grass'), picture('path'), picture('water')
  ]);
  return { rules, images: { grass, path, water } };
}

export function createActor(name) {
  const { scene, animations } = library.get(name);
  const body = clone(scene);
  const root = new Group();
  root.add(body);
  const actor = { root, mixer: null, play() {}, clips: animations.map(clip => clip.name) };
  if (!animations.length) return actor;
  const mixer = new AnimationMixer(body);
  const actions = new Map(animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  let current;
  actor.mixer = mixer;
  actor.play = wanted => {
    const next = actions.get(wanted);
    if (!next || next === current) return;
    next.reset().fadeIn(0.15).play();
    current?.fadeOut(0.15);
    current = next;
  };
  return actor;
}
