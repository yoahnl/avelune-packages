import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace } from './vendor/three-0.186.1.js';
import { ELDER } from './try-map.js';
import { findRoute, nearestFree } from './try-walk.js';

export const MARKS = {
  edge: { x: 0, z: 8 }, center: { x: 9, z: 8 }, elder: { x: 12, z: 7 }, well: { x: 11, z: 6 }, house: { x: 7, z: 6 },
  mill: { x: 19, z: 6 }, fire: { x: 10, z: 11 }, pond: { x: 14, z: 10 }, east: { x: 22, z: 8 }, home: ELDER
};
const EMOTES = { surprise: ['!', '#c2371f'], question: ['?', '#24569f'], love: ['♥', '#cf3a5a'], music: ['♪', '#7a4bb0'], silence: ['…', '#3b4a58'], anger: ['✹', '#c2371f'] };
const HEIGHTS = { hero: 1.55, elder: 1.55, cat: 0.85, hen: 0.95 };

function drawBubble([sign, tint]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pencil = canvas.getContext('2d');
  pencil.fillStyle = '#fffaf0';
  pencil.strokeStyle = '#2a2018';
  pencil.lineWidth = 7;
  pencil.lineJoin = 'round';
  pencil.beginPath();
  pencil.roundRect(14, 10, 100, 84, 26);
  pencil.stroke();
  pencil.fill();
  pencil.beginPath();
  pencil.moveTo(50, 92);
  pencil.lineTo(64, 116);
  pencil.lineTo(78, 92);
  pencil.stroke();
  pencil.fill();
  pencil.fillStyle = tint;
  pencil.font = '800 70px system-ui, sans-serif';
  pencil.textAlign = 'center';
  pencil.textBaseline = 'middle';
  pencil.fillText(sign, 64, sign === '…' ? 40 : 55);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createCast({ world, walk, placed, solid }) {
  const bubbles = new Map();
  let people = null;
  let doubles = [];

  const cell = (mark, who) => nearestFree(MARKS[mark] ?? mark, (x, z) => solid(x, z) || (who !== 'elder' && x === ELDER.x && z === ELDER.z));
  const route = (from, to, who) => findRoute(from, to, (x, z) => solid(x, z) || (who !== 'elder' && x === ELDER.x && z === ELDER.z));

  function join(name, kind) {
    const actor = kind ? world.spawn(kind, 0, 0) : walk.elder;
    actor.lead = true;
    actor.moving = true;
    actor.bubble = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
    actor.bubble.position.y = HEIGHTS[name] + 0.35;
    actor.bubble.visible = false;
    actor.bubble.renderOrder = 5;
    actor.root.add(actor.bubble);
    return actor;
  }

  return {
    cell, route,
    get people() { return people; },
    enter() {
      if (people) return;
      people = { hero: join('hero', 'habitant_garde'), elder: join('elder'), cat: join('cat', 'cat'), hen: join('hen', 'hen') };
      people.hen.root.scale.setScalar(1.9);
      people.hen.root.visible = false;
      doubles = ['cat', 'hen'].map(kind => placed.find(item => item.kind === kind)?.actor).filter(Boolean);
      for (const actor of doubles) actor.away = true;
    },
    leave() {
      if (!people) return;
      for (const [name, actor] of Object.entries(people)) {
        actor.root.remove(actor.bubble);
        if (name !== 'elder') world.remove(actor);
      }
      const { elder } = people;
      elder.lead = elder.held = elder.moving = false;
      elder.root.position.set(ELDER.x + 0.5, 0, ELDER.z + 0.5);
      elder.root.rotation.y = 0;
      elder.root.visible = true;
      elder.play('repos');
      for (const actor of doubles) actor.away = false;
      doubles = [];
      people = null;
      Object.assign(world.effects, { shake: 0, clearing: false });
    },
    pose(name, { x, z, y = 0, turn, clip = 'repos', mood = null }, step, held) {
      const actor = people[name];
      const { root, bubble } = actor;
      root.position.set(x, y, z);
      const gap = Math.atan2(Math.sin(turn - root.rotation.y), Math.cos(turn - root.rotation.y));
      root.rotation.y += held ? gap : gap * Math.min(1, step * 12);
      actor.play(clip);
      actor.held = held;
      if (held && step) actor.mixer.update(step);
      if (mood !== actor.mood) {
        actor.mood = mood;
        actor.since = 0;
        if (mood) {
          if (!bubbles.has(mood)) bubbles.set(mood, drawBubble(EMOTES[mood]));
          bubble.material.map = bubbles.get(mood);
          bubble.material.needsUpdate = true;
        }
      }
      actor.since = Math.min(1, (actor.since ?? 1) + (held ? 1 : step * 5));
      bubble.visible = Boolean(mood);
      const swell = actor.since < 1 ? 0.4 + actor.since * 0.75 : 1;
      bubble.scale.setScalar((0.85 * swell) / root.scale.x);
    }
  };
}

const LONE = { hero: [6.4, 0.85, 17, 0.25], elder: [5.4, 0.9, 15, -0.25], cat: [4.6, 0.45, 20, 0.2] };

export function frameShot(name, { hero, elder, cat }) {
  if (name === 'wide') return { x: 12, y: 0, z: 8.2, width: 21, pitch: 44, yaw: 0 };
  if (name === 'above') return { x: 12, y: 0, z: 7.6, width: 25, pitch: 78, yaw: 0 };
  if (name === 'mill') return { x: 19, y: 1.5, z: 5, width: 10, pitch: 12, yaw: 0.15 };
  if (name === 'low') return { x: hero.x, y: 1.05, z: hero.z, width: 4.6, pitch: 3, yaw: 0.45 };
  if (name === 'duo') {
    const gap = Math.hypot(hero.x - elder.x, hero.z - elder.z);
    return { x: (hero.x + elder.x) / 2, y: 0.8, z: (hero.z + elder.z) / 2, width: Math.min(20, 5 + gap * 1.35), pitch: 15 + Math.min(20, gap * 1.5), yaw: 0 };
  }
  const { x, z } = { hero, elder, cat }[name];
  const [width, y, pitch, yaw] = LONE[name];
  return { x, y, z, width, pitch, yaw };
}
