export const KINDS = {
  camera: { lane: 'camera', seconds: 1.5, least: 0.1, fields: ['shot'] },
  move: { lane: 'actor', seconds: 2, least: 0.4, fields: ['who', 'to'] },
  jump: { lane: 'actor', seconds: 0.6, least: 0.3, fields: ['who'] },
  face: { lane: 'actor', seconds: 0.4, fixed: true, fields: ['who', 'side'] },
  emote: { lane: 'actor', seconds: 1.2, least: 0.4, fields: ['who', 'mood'] },
  line: { lane: 'dialogue', seconds: 2.4, least: 0.6, fields: ['who', 'words'] },
  fade: { lane: 'effects', seconds: 1, least: 0.2, fields: ['fade'] },
  shake: { lane: 'effects', seconds: 1, least: 0.2, fields: [] },
  sky: { lane: 'effects', seconds: 2, least: 0.2, fields: ['sky'] },
  wait: { lane: 'effects', seconds: 1, least: 0.1, fields: [] }
};
export const LANES = ['camera', 'hero', 'elder', 'cat', 'dialogue', 'effects'];
export const CAST = ['hero', 'elder', 'cat'];
export const SKIES = { morning: [8.5, 'clear'], noon: [13, 'clear'], dusk: [18.8, 'clear'], night: [22, 'clear'], rain: [16, 'rain'], mist: [7.5, 'mist'] };
export const SIDES = { left: -Math.PI / 2, right: Math.PI / 2, up: Math.PI, down: 0 };
export const CHOICES = {
  shot: ['wide', 'duo', 'hero', 'elder', 'cat', 'low', 'mill', 'above'],
  who: CAST,
  to: ['edge', 'center', 'elder', 'well', 'house', 'mill', 'fire', 'pond', 'east', 'home'],
  side: Object.keys(SIDES),
  mood: ['surprise', 'question', 'love', 'music', 'silence', 'anger'],
  fade: ['in', 'out'],
  sky: Object.keys(SKIES)
};
const FIRST = { shot: 'hero', who: 'hero', to: 'well', side: 'right', mood: 'surprise', fade: 'out', sky: 'night', words: '' };
export const LONGEST = 12;

const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);
const round = value => Math.round(value * 10) / 10;

export function laneOf(step) {
  const { lane } = KINDS[step.kind];
  return lane === 'actor' ? step.who : lane;
}

export function createStep(kind, id, values = {}) {
  const step = { id, kind, seconds: KINDS[kind].seconds, together: false };
  for (const field of KINDS[kind].fields) step[field] = FIRST[field];
  return Object.assign(step, values);
}

export function layout(steps) {
  const blocks = [];
  let start = 0;
  let end = 0;
  let group = -1;
  for (const step of steps) {
    if (group < 0 || !step.together) { start = end; group += 1; }
    blocks.push({ step, start, end: start + step.seconds, group });
    end = Math.max(end, start + step.seconds);
  }
  return { blocks, total: end, groups: group + 1 };
}

export function rows(blocks) {
  const sizes = Object.fromEntries(LANES.map(lane => [lane, 1]));
  const busy = {};
  const slots = new Map();
  for (const { step, start, end } of blocks) {
    const ends = (busy[laneOf(step)] ??= []);
    let slot = ends.findIndex(value => value <= start + 0.01);
    if (slot < 0) slot = ends.length;
    ends[slot] = end;
    slots.set(step.id, slot);
    sizes[laneOf(step)] = Math.max(sizes[laneOf(step)], slot + 1);
  }
  return { sizes, slots };
}

function tidy(steps) {
  if (steps[0]) steps[0].together = false;
  return steps;
}

function without(steps, id) {
  const index = steps.findIndex(step => step.id === id);
  const rest = steps.map(step => ({ ...step }));
  const [taken] = rest.splice(index, 1);
  if (!taken.together && rest[index]?.together) rest[index].together = false;
  return { rest: tidy(rest), taken };
}

export const removeStep = (steps, id) => without(steps, id).rest;

export function insertAfter(steps, step, id) {
  const next = steps.map(item => ({ ...item }));
  let index = id ? next.findIndex(item => item.id === id) + 1 : next.length;
  while (next[index]?.together) index += 1;
  next.splice(index, 0, step);
  return tidy(next);
}

export function moments(steps, id) {
  const { blocks, total, groups } = layout(without(steps, id).rest);
  const starts = Array.from({ length: groups }, (_, group) => blocks.find(block => block.group === group).start);
  return [...starts, total];
}

export function moveStep(steps, id, moment) {
  const { rest, taken } = without(steps, id);
  const { blocks } = layout(rest);
  const index = blocks.findIndex(block => block.group === moment);
  rest.splice(index < 0 ? rest.length : index, 0, { ...taken, together: false });
  return tidy(rest);
}

export function resizeStep(steps, id, seconds) {
  return steps.map(step => (step.id === id && !KINDS[step.kind].fixed ? { ...step, seconds: round(Math.min(LONGEST, Math.max(KINDS[step.kind].least, seconds))) } : step));
}

export function compile(film, { cell, route }) {
  const { blocks, total } = layout(film.steps);
  const at = Object.fromEntries(CAST.map(name => [name, cell(film.start[name], name)]));
  const from = structuredClone(at);
  const played = blocks.map(block => {
    if (block.step.kind !== 'move') return block;
    const { who, to } = block.step;
    const goal = cell(to, who);
    const points = [at[who], ...route(at[who], goal, who)];
    at[who] = points.at(-1);
    return { ...block, points, length: points.length - 1 };
  });
  return { film, from, total, blocks: played };
}

export function along(points, share) {
  const place = share * (points.length - 1);
  const index = Math.min(points.length - 2, Math.floor(place));
  if (index < 0) return { ...points[0], dx: 0, dz: 0 };
  const a = points[index];
  const b = points[index + 1];
  const t = place - index;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
}

const blend = (a, b, t) => Object.fromEntries(Object.keys(b).map(key => [key, a[key] + (b[key] - a[key]) * t]));

export function evaluate({ film, from, blocks }, time, frameShot) {
  const actors = Object.fromEntries(CAST.map(name => [name, { x: from[name].x + 0.5, z: from[name].z + 0.5, y: 0, turn: SIDES[film.start.sides?.[name] ?? 'down'], clip: 'repos', mood: null }]));
  const frame = { actors, line: null, dark: film.start.dark ? 1 : 0, shake: 0, hour: SKIES[film.start.sky][0], weather: SKIES[film.start.sky][1] };
  const shots = [[film.start.shot, 1]];
  for (const block of blocks) {
    if (time < block.start) break;
    const { step } = block;
    const share = clamp((time - block.start) / (block.end - block.start));
    const active = time < block.end;
    const actor = actors[step.who];
    if (step.kind === 'camera') shots.push([step.shot, smooth(share)]);
    if (step.kind === 'move' && block.length) {
      const place = along(block.points, share);
      Object.assign(actor, { x: place.x + 0.5, z: place.z + 0.5, turn: Math.atan2(place.dx, place.dz) });
      if (active) actor.clip = block.length / step.seconds > 4.2 ? 'course' : 'marche';
    }
    if (step.kind === 'jump' && active) actor.y = Math.sin(share * Math.PI) * 0.7;
    if (step.kind === 'face') actor.turn = SIDES[step.side];
    if (step.kind === 'emote' && active) actor.mood = step.mood;
    if (step.kind === 'line' && active) frame.line = step;
    if (step.kind === 'fade') frame.dark = step.fade === 'out' ? share : 1 - share;
    if (step.kind === 'shake' && active) frame.shake = 1 - share * 0.6;
    if (step.kind === 'sky') {
      const [hour, weather] = SKIES[step.sky];
      frame.hour += (hour - frame.hour) * smooth(share);
      if (share > 0.35) frame.weather = weather;
    }
  }
  frame.view = shots.reduce((view, [name, share]) => {
    const target = frameShot(name, actors);
    return view ? blend(view, target, share) : target;
  }, null);
  return frame;
}
