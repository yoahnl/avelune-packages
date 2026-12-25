import { COLUMNS, ELDER, ROWS, START } from './try-map.js';

const BODY = 0.26;
const SPEED = 3.6;
const KEYS = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const isWalkKey = code => code in KEYS;

export function findRoute(from, to, blocked) {
  const key = (x, z) => z * COLUMNS + x;
  const previous = new Map([[key(from.x, from.z), null]]);
  const queue = [from];
  let best = from;
  const gap = cell => Math.abs(cell.x - to.x) + Math.abs(cell.z - to.z);
  while (queue.length) {
    const cell = queue.shift();
    if (gap(cell) < gap(best)) best = cell;
    if (gap(cell) === 0) break;
    for (const [dx, dz] of AROUND) {
      const next = { x: cell.x + dx, z: cell.z + dz };
      if (blocked(next.x, next.z) || previous.has(key(next.x, next.z))) continue;
      previous.set(key(next.x, next.z), cell);
      queue.push(next);
    }
  }
  const route = [];
  for (let cell = best; cell; cell = previous.get(key(cell.x, cell.z))) route.unshift(cell);
  return route.slice(1);
}

export function nearestFree(cell, blocked) {
  const cells = [];
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLUMNS; x++) if (!blocked(x, z)) cells.push({ x, z });
  return cells.sort((a, b) => Math.hypot(a.x - cell.x, a.z - cell.z) - Math.hypot(b.x - cell.x, b.z - cell.z))[0] ?? cell;
}

function turn(actor, dx, dz, step) {
  const wanted = Math.atan2(dx, dz);
  const delta = Math.atan2(Math.sin(wanted - actor.root.rotation.y), Math.cos(wanted - actor.root.rotation.y));
  actor.root.rotation.y += delta * Math.min(1, step * 14);
}

export function createWalk({ world, blocked, animals }) {
  const held = new Set();
  let hero;
  let elder;
  let route = [];
  let talking = false;
  let near = false;

  const cellOf = position => ({ x: Math.floor(position.x), z: Math.floor(position.z) });
  const free = (x, z) => [[-BODY, -BODY], [BODY, -BODY], [-BODY, BODY], [BODY, BODY]].every(([dx, dz]) => !blocked(Math.floor(x + dx), Math.floor(z + dz)));

  function direction() {
    let x = 0;
    let z = 0;
    for (const code of held) { x += KEYS[code][0]; z += KEYS[code][1]; }
    if (x || z) route = [];
    const target = route[0];
    if (target) {
      x = target.x + 0.5 - hero.root.position.x;
      z = target.z + 0.5 - hero.root.position.z;
      if (Math.hypot(x, z) < 0.09) { route.shift(); return direction(); }
    }
    const length = Math.hypot(x, z);
    return length ? [x / length, z / length] : [0, 0];
  }

  function wander(animal, step, time) {
    const { position } = animal.root;
    if (!animal.goal && time > (animal.wait ?? 0)) {
      const cell = cellOf(position);
      const [dx, dz] = AROUND[Math.floor(Math.random() * 4)];
      const next = { x: cell.x + dx, z: cell.z + dz };
      animal.wait = time + 1 + Math.random() * 3;
      if (!blocked(next.x, next.z)) animal.goal = next;
    }
    if (!animal.goal) return;
    const dx = animal.goal.x + 0.5 - position.x;
    const dz = animal.goal.z + 0.5 - position.z;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.05) { animal.goal = null; animal.play('repos'); return; }
    animal.play('marche');
    turn(animal, dx, dz, step);
    position.x += (dx / gap) * Math.min(gap, animal.decor.walks * step);
    position.z += (dz / gap) * Math.min(gap, animal.decor.walks * step);
  }

  return {
    placeElder() { elder = world.spawn('habitant_ancien', ELDER.x, ELDER.z); },
    start() {
      const cell = nearestFree(START, blocked);
      hero = world.spawn('habitant_garde', cell.x, cell.z);
      hero.moving = true;
      world.drop(hero);
      route = [];
      talking = false;
    },
    stop() {
      if (hero) world.remove(hero);
      hero = null;
      held.clear();
      elder.root.rotation.y = 0;
      for (const animal of animals()) {
        animal.goal = null;
        animal.moving = false;
        animal.play('repos');
        animal.root.position.set(animal.home.x + 0.5, 0, animal.home.z + 0.5);
      }
    },
    press(code) { if (!talking) held.add(code); },
    release(code) { held.delete(code); },
    releaseAll() { held.clear(); },
    goTo(point) { if (hero && !talking) route = findRoute(cellOf(hero.root.position), cellOf(point), blocked); },
    isElder: point => Math.hypot(point.x - ELDER.x - 0.5, point.z - ELDER.z - 0.5) < 1,
    talk(value) {
      talking = value;
      held.clear();
      route = [];
    },
    get elder() { return elder; },
    get near() { return near; },
    get walking() { return Boolean(hero); },
    update(step, time) {
      if (!hero) { near = false; return; }
      const { position } = hero.root;
      const [dx, dz] = talking ? [0, 0] : direction();
      if (dx || dz) {
        const pace = SPEED * step;
        if (free(position.x + dx * pace, position.z)) position.x += dx * pace;
        if (free(position.x, position.z + dz * pace)) position.z += dz * pace;
        turn(hero, dx, dz, step);
      }
      hero.play(dx || dz ? 'marche' : 'repos');
      const ex = position.x - elder.root.position.x;
      const ez = position.z - elder.root.position.z;
      near = Math.hypot(ex, ez) < 1.9;
      if (near) turn(elder, ex, ez, step);
      if (talking) turn(hero, -ex, -ez, step);
      for (const animal of animals()) { animal.moving = true; wander(animal, step, time); }
      Object.assign(world.view, { x: position.x, y: 0.7, z: position.z });
    }
  };
}
