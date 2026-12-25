import {
  AdditiveBlending, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PCFShadowMap,
  PerspectiveCamera, Plane, PlaneGeometry, PointLight, Raycaster, Scene, Sprite, SpriteMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer
} from './vendor/three-0.186.1.js';
import { createActor } from './try-models.js';
import { COLUMNS, DECOR, FOREST, ROWS } from './try-map.js';
import { darkness, paintSky } from './try-sky.js';
import { createWeather } from './try-weather.js';

export const MARGIN = 8;
const LAMPS = 6;

function layer(canvas, width, height, options) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: texture, ...options }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return { mesh, texture };
}

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pencil = canvas.getContext('2d');
  const glow = pencil.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#ffe2a0');
  glow.addColorStop(0.3, '#ffb04a66');
  glow.addColorStop(1, '#ff902000');
  pencil.fillStyle = glow;
  pencil.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export function createWorld(canvas, ground) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = new Color('#535f44');
  scene.fog = new Fog('#535f44', 30, 60);
  const camera = new PerspectiveCamera(28, 1, 1, 160);
  const hemisphere = new HemisphereLight();
  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 1, far: 90 });
  sun.target.position.set(COLUMNS / 2, 0, ROWS / 2);
  scene.add(hemisphere, sun, sun.target);

  const land = layer(ground.base, COLUMNS + MARGIN * 2, ROWS + MARGIN * 2);
  const pond = layer(ground.overlay, COLUMNS, ROWS, { transparent: true });
  land.mesh.position.set(COLUMNS / 2, 0, ROWS / 2);
  pond.mesh.position.set(COLUMNS / 2, 0.012, ROWS / 2);
  scene.add(land.mesh, pond.mesh);

  const weather = createWeather(scene);
  const halo = haloTexture();
  const lights = Array.from({ length: LAMPS }, () => {
    const light = new PointLight('#ffab52', 0, 8, 1.6);
    scene.add(light);
    return light;
  });
  const actors = new Set();
  const settling = new Set();

  function spawn(kind, x, z, { wild = false } = {}) {
    const decor = DECOR[kind] ?? { model: kind, wide: 1, deep: 1 };
    const actor = createActor(decor.model);
    Object.assign(actor, { decor, kind });
    actor.root.position.set(x + decor.wide / 2, 0, z + decor.deep / 2);
    if (wild) actor.root.scale.setScalar(0.92 + ((x * 7 + z * 3) & 3) * 0.06);
    if (actor.mixer) {
      actor.play(actor.clips.includes('repos') ? 'repos' : 'ambient');
      actor.mixer.update((Math.abs(x) * 0.7 + Math.abs(z)) % 3);
    }
    if (decor.glow) {
      actor.halo = new Sprite(new SpriteMaterial({ map: halo, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
      actor.halo.position.set(...decor.glow);
      actor.halo.scale.setScalar(decor.flicker ? 3 : 2);
      actor.root.add(actor.halo);
    }
    scene.add(actor.root);
    actors.add(actor);
    return actor;
  }

  function remove(actor) {
    scene.remove(actor.root);
    actors.delete(actor);
    settling.delete(actor);
  }

  function drop(actor) {
    actor.age = 0;
    settling.add(actor);
  }

  for (const [kind, x, z] of FOREST) spawn(kind, x, z, { wild: true });

  const cursor = new Group();
  const mark = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, fog: false }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.03;
  cursor.add(mark);
  cursor.visible = false;
  scene.add(cursor);
  let shown;

  function point(cell, decor, allowed, kind) {
    cursor.visible = Boolean(cell);
    if (!cell) return;
    cursor.position.set(cell.x + decor.wide / 2, 0, cell.z + decor.deep / 2);
    mark.scale.set(decor.wide, decor.deep, 1);
    mark.material.color.set(allowed ? '#ffd27a' : '#ff5d4d');
    if (shown?.kind !== kind) {
      if (shown) cursor.remove(shown.root);
      shown = kind ? Object.assign(createActor(DECOR[kind].model), { kind }) : null;
      if (shown) { shown.play('repos'); cursor.add(shown.root); }
    }
    if (shown) shown.root.visible = allowed;
  }

  const view = { x: COLUMNS / 2, y: 0, z: ROWS / 2 + 0.4, width: 23, pitch: 50, yaw: 0 };
  const eye = { ...view, width: 15, pitch: 20 };
  const aim = new Vector3();
  const stand = new Vector3();
  const effects = { shake: 0, clearing: false };

  function frameCamera(step) {
    const ease = step === Infinity ? 1 : 1 - Math.exp(-step * 3.4);
    for (const key of Object.keys(view)) eye[key] += (view[key] - eye[key]) * ease;
    const half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const distance = eye.width / 2 / half;
    const pitch = (eye.pitch * Math.PI) / 180;
    const reach = Math.cos(pitch) * distance;
    aim.set(eye.x, eye.y, eye.z);
    camera.position.set(eye.x + Math.sin(eye.yaw) * reach, eye.y + Math.sin(pitch) * distance, eye.z + Math.cos(eye.yaw) * reach);
    camera.lookAt(aim);
    return distance;
  }

  function clearSight() {
    const dx = aim.x - camera.position.x;
    const dz = aim.z - camera.position.z;
    const reach = Math.hypot(dx, dz);
    for (const actor of actors) {
      if (actor.lead) continue;
      const { decor } = actor;
      const x = actor.root.position.x - camera.position.x;
      const z = actor.root.position.z - camera.position.z;
      const ahead = (x * dx + z * dz) / reach;
      const aside = Math.abs(x * dz - z * dx) / reach;
      const size = Math.max(decor.wide, decor.deep) / 2;
      const height = camera.position.y + (aim.y - camera.position.y) * (ahead / reach);
      actor.root.visible = !actor.away && !(effects.clearing && ahead < reach - 0.8 - size * 0.6 && aside < size + 1.6 + (eye.width / 2) * Math.max(0, ahead / reach) && height < size + 4.2);
    }
  }

  const ray = new Raycaster();
  const flat = new Plane(new Vector3(0, 1, 0), 0);
  const spot = new Vector3();
  function pickGround(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), camera);
    return ray.ray.intersectPlane(flat, spot) ? { x: spot.x, z: spot.z } : null;
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas.parentElement;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
  }

  function shine(night, time) {
    const lit = [...actors].filter(actor => actor.halo);
    for (const actor of lit) {
      const wave = actor.decor.flicker ? 0.82 + Math.sin(time * 11) * 0.09 + Math.sin(time * 17.3) * 0.09 : 1;
      actor.power = (actor.decor.flicker ? 0.35 + night * 0.65 : night) * wave;
      actor.halo.material.opacity = actor.power * 0.85;
      actor.halo.visible = actor.power > 0.02;
    }
    lit.sort((a, b) => a.root.position.distanceToSquared(aim) - b.root.position.distanceToSquared(aim));
    lights.forEach((light, index) => {
      const actor = lit[index];
      light.intensity = actor ? actor.power * 20 : 0;
      if (actor) light.position.copy(actor.root.position).add(spot.set(...actor.decor.glow));
    });
  }

  function redraw() { renderer.render(scene, camera); }

  let frame = 0;
  let clock = 0;
  function render(step, time, state) {
    clock += step;
    if (clock > 0.12 && !state.calm) {
      clock = 0;
      frame += 1;
      ground.flow(frame);
      pond.texture.needsUpdate = true;
    }
    const distance = frameCamera(step);
    clearSight();
    if (effects.shake && !state.calm) {
      stand.set(Math.sin(time * 71), Math.sin(time * 89 + 1), Math.sin(time * 63 + 2)).multiplyScalar(effects.shake * eye.width * 0.007);
      camera.position.add(stand);
    }
    const direction = paintSky({ sun, hemisphere, scene }, state.hour, state.weather, distance);
    sun.position.set(...direction).multiplyScalar(38).add(sun.target.position);
    for (const actor of settling) {
      actor.age += step * 3.2;
      const t = Math.min(1, actor.age);
      actor.root.scale.setScalar(1 + Math.sin(t * Math.PI * 2.4) * 0.16 * (1 - t));
      if (t === 1) { actor.root.scale.setScalar(1); settling.delete(actor); }
    }
    for (const actor of actors) if (!actor.held) actor.mixer?.update(state.calm && !actor.moving ? 0 : step);
    shine(darkness(state.hour), state.calm ? 0 : time);
    weather.update(state.calm ? 'none' : state.weather, step, time, aim);
    redraw();
  }

  return {
    view, effects, redraw, spawn, remove, drop, point, pickGround, resize, render, camera,
    jump: () => frameCamera(Infinity),
    paint() { ground.draw(); land.texture.needsUpdate = pond.texture.needsUpdate = true; }
  };
}
