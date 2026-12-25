import { calm, onLanguage, text } from './text.js';
import { createGround, GRASS, PATH, WATER } from './try-ground.js';
import { COLUMNS, DECOR, ELDER, FIRST_ROAD, POND, ROWS, STARTING_DECOR } from './try-map.js';
import { loadGround, loadModels } from './try-models.js';
import { createWalk, isWalkKey } from './try-walk.js';
import { createStage } from './try-stage.js';
import { createWorld, MARGIN } from './try-world.js';

const stage = document.querySelector('.try-stage');
const find = selector => stage.querySelector(selector);
const canvas = find('canvas');
const status = find('.try-status');
const hour = find('#try-hour');
const talkButton = find('.try-talk');
const dialogue = find('.try-dialogue');
const testButton = find('[data-try="test"]');
const undoButton = find('[data-try="undo"]');
const TOOLS = { path: PATH, water: WATER };
const ONE = { wide: 1, deep: 1 };

const state = { hour: 16.5, goalHour: 16.5, weather: 'clear', calm: calm.matches };
calm.addEventListener('change', () => { state.calm = calm.matches; });

function say(key) {
  status.dataset.key = key;
  status.textContent = text(key);
}

function achieve(name) {
  document.querySelector(`[data-goal="${name}"]`)?.classList.add('done');
}

async function begin() {
  const { rules, images } = await loadGround();
  const ground = createGround({ columns: COLUMNS, rows: ROWS, margin: MARGIN, rules, images });
  const names = [...new Set([...Object.values(DECOR).map(decor => decor.model), 'habitant_garde', 'habitant_ancien'])];
  await loadModels(names, (done, total) => { find('progress').value = done / total; });

  const world = createWorld(canvas, ground);
  const placed = [];
  const past = [];
  let tool = 'path';
  let painting = null;
  let cell = null;
  let automatic = true;

  const covers = (item, x, z) => x >= item.x && z >= item.z && x < item.x + item.actor.decor.wide && z < item.z + item.actor.decor.deep;
  const itemAt = (x, z) => placed.find(item => covers(item, x, z));
  const isElder = (x, z) => x === ELDER.x && z === ELDER.z;
  const blocked = (x, z) => !ground.inside(x, z) || ground.get(x, z) === WATER || isElder(x, z) || Boolean(itemAt(x, z)?.actor.decor.solid);
  const walk = createWalk({ world, blocked, animals: () => placed.filter(item => item.actor.decor.walks).map(item => item.actor) });

  function cellsOf(x, z, { wide, deep }) {
    return Array.from({ length: wide * deep }, (_, index) => [x + (index % wide), z + Math.floor(index / wide)]);
  }
  const fits = (kind, x, z) => cellsOf(x, z, DECOR[kind]).every(([cx, cz]) => ground.inside(cx, cz) && ground.get(cx, cz) !== WATER && !itemAt(cx, cz) && !isElder(cx, cz));

  function place(kind, x, z) {
    const actor = world.spawn(kind, x, z);
    actor.home = { x, z };
    placed.push({ kind, x, z, actor });
    return actor;
  }
  function take(item) {
    world.remove(item.actor);
    placed.splice(placed.indexOf(item), 1);
  }

  const snapshot = () => ({ cells: ground.cells.slice(), decor: placed.map(({ kind, x, z }) => [kind, x, z]) });
  function restore({ cells, decor }) {
    ground.cells.set(cells);
    for (const item of [...placed]) take(item);
    for (const [kind, x, z] of decor) place(kind, x, z);
    world.paint();
  }
  function remember() {
    past.push(snapshot());
    if (past.length > 60) past.shift();
    undoButton.disabled = false;
  }
  function settle() {
    if (JSON.stringify(past.at(-1)) === JSON.stringify(snapshot())) past.pop();
    undoButton.disabled = !past.length;
  }

  for (const [x, z] of POND) ground.set(x, z, WATER);
  for (const [kind, x, z] of STARTING_DECOR) place(kind, x, z);
  const opening = snapshot();
  for (const [x, z] of FIRST_ROAD) opening.cells[z * COLUMNS + x] = PATH;
  walk.placeElder();

  function apply(x, z) {
    if (!ground.inside(x, z)) return;
    if (tool in TOOLS) {
      const item = itemAt(x, z);
      if (isElder(x, z) || (tool === 'water' && item)) return;
      if (ground.set(x, z, TOOLS[tool])) { world.paint(); achieve('path'); say('try.painted'); }
      return;
    }
    if (tool === 'erase') {
      const item = itemAt(x, z);
      if (item) take(item);
      else if (ground.set(x, z, GRASS)) world.paint();
      return;
    }
    const spot = anchor(x, z);
    if (!fits(tool, spot.x, spot.z)) { say('try.noRoom'); return; }
    world.drop(place(tool, spot.x, spot.z));
    achieve('decor');
    say('try.placed');
  }

  function anchor(x, z) {
    const { wide, deep } = DECOR[tool] ?? ONE;
    return { x: x - Math.floor((wide - 1) / 2), z: z - Math.floor((deep - 1) / 2) };
  }
  function showCursor() {
    if (!cell || walk.walking || !ground.inside(cell.x, cell.z)) { world.point(null); return; }
    const decor = DECOR[tool];
    if (decor) {
      const spot = anchor(cell.x, cell.z);
      world.point(spot, decor, fits(tool, spot.x, spot.z), tool);
    } else world.point(cell, ONE, tool !== 'erase', null);
  }

  function line(from, to) {
    const count = Math.max(Math.abs(to.x - from.x), Math.abs(to.z - from.z), 1);
    for (let index = 1; index <= count; index++) apply(Math.round(from.x + ((to.x - from.x) * index) / count), Math.round(from.z + ((to.z - from.z) * index) / count));
  }

  function finishRoad() {
    if (!automatic) return;
    automatic = false;
    for (const [x, z] of FIRST_ROAD) ground.set(x, z, PATH);
    world.paint();
  }

  const cellFrom = event => {
    const point = world.pickGround(event.clientX, event.clientY);
    return point && { x: Math.floor(point.x), z: Math.floor(point.z) };
  };

  canvas.addEventListener('pointerdown', event => {
    if (event.button || lent()) return;
    canvas.focus({ preventScroll: true, focusVisible: false });
    finishRoad();
    if (walk.walking) {
      const point = world.pickGround(event.clientX, event.clientY);
      if (!point) return;
      if (walk.near && walk.isElder(point)) openDialogue();
      else walk.goTo(point);
      return;
    }
    if (event.pointerType === 'touch') { painting = { touch: true, from: cellFrom(event), x: event.clientX, y: event.clientY }; return; }
    canvas.setPointerCapture(event.pointerId);
    cell = cellFrom(event);
    if (!cell) return;
    remember();
    painting = { from: cell };
    apply(cell.x, cell.z);
    showCursor();
  });
  canvas.addEventListener('pointermove', event => {
    if (lent() || walk.walking || (event.pointerType === 'touch' && !painting)) return;
    const next = cellFrom(event);
    if (!next) return;
    cell = next;
    if (painting && !(tool in DECOR)) {
      if (painting.touch && !painting.started) {
        if (Math.abs(event.clientX - painting.x) < 8) return;
        painting.started = true;
        remember();
        apply(painting.from.x, painting.from.z);
      }
      if (next.x !== painting.from.x || next.z !== painting.from.z) { line(painting.from, next); painting.from = next; }
    }
    if (event.pointerType !== 'touch') showCursor();
  });
  canvas.addEventListener('pointerup', event => {
    if (painting?.touch && !painting.started) {
      const target = cellFrom(event);
      if (target) { remember(); apply(target.x, target.z); }
    }
    if (painting) settle();
    painting = null;
  });
  canvas.addEventListener('pointercancel', () => { painting = null; });
  canvas.addEventListener('pointerleave', () => { if (!painting) world.point(null); });

  canvas.addEventListener('keydown', event => {
    if (lent()) return;
    if (walk.walking) {
      if (isWalkKey(event.code)) { walk.press(event.code); event.preventDefault(); }
      if (['Space', 'Enter', 'KeyE'].includes(event.code) && walk.near && dialogue.hidden) { openDialogue(); event.preventDefault(); }
      if (event.code === 'Escape') toggleTest();
      return;
    }
    const move = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.code];
    if (move) {
      cell = cell ? { x: Math.min(COLUMNS - 1, Math.max(0, cell.x + move[0])), z: Math.min(ROWS - 1, Math.max(0, cell.z + move[1])) } : { x: 12, z: 9 };
      event.preventDefault();
      showCursor();
    }
    if (['Space', 'Enter'].includes(event.code) && cell) { finishRoad(); remember(); apply(cell.x, cell.z); settle(); showCursor(); event.preventDefault(); }
  });
  canvas.addEventListener('keyup', event => walk.release(event.code));
  canvas.addEventListener('blur', () => { walk.releaseAll(); });

  for (const button of stage.querySelectorAll('[data-tool]')) {
    button.addEventListener('click', () => {
      tool = button.dataset.tool;
      for (const other of stage.querySelectorAll('[data-tool]')) other.setAttribute('aria-pressed', String(other === button));
      say(tool in TOOLS ? 'try.hintPaint' : tool === 'erase' ? 'try.hintErase' : 'try.hintPlace');
    });
  }

  undoButton.addEventListener('click', () => {
    const last = past.pop();
    if (last) restore(last);
    undoButton.disabled = !past.length;
  });
  find('[data-try="reset"]').addEventListener('click', () => { finishRoad(); remember(); restore(opening); say('try.reset'); });

  function setWeather(value) {
    state.weather = value;
    for (const button of stage.querySelectorAll('[data-weather]')) button.setAttribute('aria-pressed', String(button.dataset.weather === value));
  }
  for (const button of stage.querySelectorAll('[data-weather]')) button.addEventListener('click', () => setWeather(button.dataset.weather));
  function showHour(value) {
    const clock = `${String(Math.floor(value) % 24).padStart(2, '0')}:${value % 1 ? '30' : '00'}`;
    find('output').textContent = clock;
    hour.setAttribute('aria-valuetext', clock);
    hour.style.setProperty('--at', `${(value / 24) * 100}%`);
    if (value >= 20 || value <= 5) achieve('night');
  }
  hour.addEventListener('input', () => { state.goalHour = Number(hour.value); showHour(state.goalHour); });
  showHour(state.goalHour);

  function frameView() {
    const narrow = canvas.clientWidth < 640;
    if (walk.walking) Object.assign(world.view, { width: narrow ? 8.5 : 14, pitch: 42 });
    else Object.assign(world.view, { yaw: 0, x: narrow ? 11 : COLUMNS / 2, y: 0, z: ROWS / 2 + (narrow ? 0.2 : 0.4), width: narrow ? 12.5 : 22.5, pitch: 50 });
  }

  function toggleTest() {
    finishRoad();
    const testing = !walk.walking;
    stage.classList.toggle('testing', testing);
    testButton.setAttribute('aria-pressed', String(testing));
    find('.try-tools').inert = testing;
    testButton.querySelector('span').textContent = text(testing ? 'try.back' : 'try.test');
    closeDialogue();
    if (testing) { walk.start(); achieve('test'); canvas.focus({ preventScroll: true, focusVisible: false }); } else walk.stop();
    say(testing ? 'try.hintWalk' : 'try.hintPaint');
    world.point(null);
    frameView();
  }
  testButton.addEventListener('click', toggleTest);

  let spoken = null;
  function showLine(key, choices = []) {
    spoken = { key, choices };
    dialogue.querySelector('p').textContent = text(key);
    const box = dialogue.querySelector('.try-choices');
    box.replaceChildren(...choices.map(([label, action]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text(label);
      button.addEventListener('click', action);
      return button;
    }));
    dialogue.hidden = false;
    box.querySelector('button')?.focus({ preventScroll: true });
  }
  function closeDialogue() {
    if (dialogue.hidden) return;
    dialogue.hidden = true;
    walk.talk(false);
    if (walk.walking) canvas.focus({ preventScroll: true, focusVisible: false });
  }
  function travel(target) {
    state.goalHour = target;
    hour.value = target;
    showHour(target);
  }
  function openDialogue() {
    walk.talk(true);
    const dark = state.goalHour >= 19.5 || state.goalHour < 6;
    showLine(dark ? 'try.elderNight' : 'try.elderDay', [
      [dark ? 'try.answerDawn' : 'try.answerNight', () => { travel(dark ? 9 : 21); showLine(dark ? 'try.elderDawn' : 'try.elderLamps', [['try.answerThanks', closeDialogue]]); }],
      ['try.answerLater', closeDialogue]
    ]);
  }
  talkButton.addEventListener('click', openDialogue);
  onLanguage(() => {
    status.textContent = text(status.dataset.key);
    testButton.querySelector('span').textContent = text(walk.walking ? 'try.back' : 'try.test');
    if (!dialogue.hidden) showLine(spoken.key, spoken.choices);
  });

  let settled = false;
  const own = {
    resize: frameView,
    enter() {
      canvas.tabIndex = 0;
      canvas.setAttribute('role', 'application');
      frameView();
      if (settled || state.calm) world.jump();
      settled = true;
    },
    leave() {
      if (walk.walking) toggleTest();
      finishRoad();
      painting = null;
      world.point(null);
      canvas.tabIndex = -1;
      canvas.setAttribute('role', 'presentation');
    },
    update(step, time) {
      arrival += step;
      if (automatic && arrival > 1.1) {
        const count = Math.min(FIRST_ROAD.length, Math.floor((arrival - 1.1) * 17));
        let changed = false;
        for (const [x, z] of FIRST_ROAD.slice(0, count)) changed = ground.set(x, z, PATH) || changed;
        if (changed) world.paint();
        if (count === FIRST_ROAD.length) automatic = false;
      }
      state.hour += (state.goalHour - state.hour) * (state.calm ? 1 : 1 - Math.exp(-step * 5));
      walk.update(step, time);
      talkButton.hidden = !walk.near || !dialogue.hidden;
      return state;
    }
  };

  let last = 0;
  let running = false;
  let arrival = 0;
  function loop(now) {
    if (!running) return;
    const time = now / 1000;
    const step = Math.min(0.05, last ? time - last : 0.016);
    last = time;
    world.render(step, time, theatre.driver.update(step, time));
    requestAnimationFrame(loop);
  }
  function run(visible) {
    if (visible === running) return;
    running = visible;
    last = 0;
    if (visible) requestAnimationFrame(loop);
  }
  const theatre = createStage({ canvas, world, start: () => run(true), stop: () => run(false) });
  const lent = () => theatre.driver !== own;
  const home = theatre.add(canvas.parentElement, own);
  if (state.calm) finishRoad();
  world.paint();
  theatre.show(home);
  world.render(0.016, 0, state);
  stage.classList.add('ready');
  say('try.hintPaint');
  const solid = (x, z) => !ground.inside(x, z) || ground.get(x, z) === WATER || Boolean(itemAt(x, z)?.actor.decor.solid);
  return { world, theatre, walk, placed, solid, blocked, calm: () => state.calm };
}

export const clearing = begin();
clearing.catch(error => {
  console.error(error);
  stage.classList.add('failed');
  say('try.failed');
});
