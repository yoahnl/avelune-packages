import { calm, onLanguage, text } from './text.js';
import { button, choice, createHistory, make, wordsOf, writing } from './demo-fields.js';
import { CAST, CHOICES, createStep, insertAfter, KINDS, LANES, laneOf, layout, LONGEST, moments, moveStep, removeStep, resizeStep, rows } from './film-model.js';
import { freshId, PRESETS } from './film-presets.js';

const root = document.querySelector('.film-demo');
const find = selector => root.querySelector(selector);
const host = find('.demo-view');
const track = find('.film-track');
const names = find('.film-lanes');
const inspector = find('.demo-inspector');
const playButton = find('[data-film="play"]');
const clock = find('.film-clock');
const head = make('div', { className: 'film-head' });
const ruler = make('div', { className: 'film-ruler' });
const LANE = 40;
const RULER = 28;

let film = PRESETS.arrival();
let preset = 'arrival';
let selected = null;
let time = 0;
let playing = false;
let scale = 60;
let player = null;
let theatre = null;
let place = null;
let active = false;
let greeted = false;
let drawn = '';
const chips = new Map();

export const currentFilm = () => film;

const history = createHistory(() => ({ film, preset }), last => { ({ film, preset } = last); select(null); refresh(); }, find('[data-film="undo"]'));
const seconds = value => `${value.toLocaleString(document.documentElement.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
const laneName = lane => text(CAST.includes(lane) ? `who.${lane}` : `lane.${lane}`);

function caption(step) {
  if (step.kind === 'line') return wordsOf(step.words) || '…';
  if (step.kind === 'camera') return text(`shot.${step.shot}`);
  if (step.kind === 'move') return `→ ${text(`to.${step.to}`)}`;
  if (step.kind === 'emote') return text(`mood.${step.mood}`);
  if (step.kind === 'fade') return text(`fade.${step.fade}`);
  if (step.kind === 'sky') return text(`sky.${step.sky}`);
  if (step.kind === 'face') return text(`side.${step.side}`);
  return text(`film.${step.kind}`);
}

function measure() {
  const { total } = layout(film.steps);
  scale = Math.max(44, (track.parentElement.clientWidth - 30) / Math.max(6, total + 0.8));
}

function draw(grabbed) {
  const { blocks, total } = layout(film.steps);
  track.style.width = `${Math.max(track.parentElement.clientWidth - 2, (total + 0.8) * scale)}px`;
  const { sizes, slots } = rows(blocks);
  const tops = {};
  let height = RULER;
  LANES.forEach((lane, index) => {
    tops[lane] = height;
    height += sizes[lane] * LANE;
    names.children[index].style.height = `${sizes[lane] * LANE}px`;
  });
  track.style.height = `${height}px`;
  track.style.setProperty('--second', `${scale}px`);
  ruler.replaceChildren(...Array.from({ length: Math.floor(total + 0.4) + 1 }, (_, index) => make('i', { textContent: `${index} s`, style: `left:${index * scale}px` })));
  const alive = new Set();
  for (const { step, start } of blocks) {
    alive.add(step.id);
    let chip = chips.get(step.id);
    if (!chip) {
      chip = make('button', { type: 'button' }, make('span'));
      chip.dataset.id = step.id;
      if (!KINDS[step.kind].fixed) chip.append(make('i', { className: 'grip' }));
      chips.set(step.id, chip);
      track.append(chip);
    }
    chip.className = `chip ${step.kind}${step.id === selected ? ' chosen' : ''}${step.together ? ' joined' : ''}${step.id === grabbed ? ' grabbed' : ''}`;
    chip.firstChild.textContent = caption(step);
    chip.title = `${text(`film.${step.kind}`)} · ${caption(step)} · ${seconds(step.seconds)}`;
    chip.setAttribute('aria-label', chip.title);
    chip.setAttribute('aria-pressed', String(step.id === selected));
    if (step.id !== grabbed) chip.style.left = `${start * scale}px`;
    chip.style.width = `${Math.max(12, step.seconds * scale - 2)}px`;
    chip.style.top = `${tops[laneOf(step)] + slots.get(step.id) * LANE + 4}px`;
  }
  for (const [id, chip] of chips) if (!alive.has(id)) { chip.remove(); chips.delete(id); }
  const order = blocks.map(block => block.step.id).join();
  if (!grabbed && order !== drawn) { drawn = order; track.append(...blocks.map(block => chips.get(block.step.id)), head); }
  showTime();
}

function showTime() {
  const { total } = layout(film.steps);
  head.style.transform = `translateX(${time * scale}px)`;
  clock.textContent = `${seconds(time)} / ${seconds(total)}`;
  head.setAttribute('aria-valuemax', total.toFixed(1));
  head.setAttribute('aria-valuenow', time.toFixed(1));
  head.setAttribute('aria-valuetext', seconds(time));
  for (const { step, start, end } of layout(film.steps).blocks) chips.get(step.id)?.classList.toggle('live', time >= start && time < end);
}

function follow() {
  const box = track.parentElement;
  const x = time * scale;
  if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - 60) box.scrollLeft = Math.max(0, x - 60);
}

function setPlaying(value) {
  playing = value;
  playButton.textContent = text(value ? 'film.pause' : 'film.play');
  host.classList.toggle('rolling', value);
}

function refresh() {
  player?.load(film);
  time = Math.min(time, layout(film.steps).total);
  measure();
  draw();
  inspect();
  for (const item of root.querySelectorAll('[data-preset]')) item.setAttribute('aria-pressed', String(item.dataset.preset === preset));
}

function change(action) {
  history.keep();
  action();
  preset = null;
  history.settle();
  refresh();
}

function edit(id, values, { quiet = false } = {}) {
  history.keep(quiet && `${id} ${Object.keys(values)}`);
  film.steps = film.steps.map(step => (step.id === id ? { ...step, ...values } : step));
  preset = null;
  time = Math.min(time, layout(film.steps).total);
  player?.load(film);
  measure();
  draw();
  if (!quiet) inspect();
}

function select(id) {
  selected = id;
  for (const [key, chip] of chips) { chip.classList.toggle('chosen', key === id); chip.setAttribute('aria-pressed', String(key === id)); }
}

function pick(id) {
  select(id);
  const block = layout(film.steps).blocks.find(item => item.step.id === id);
  if (!playing && block && (time < block.start || time > block.end)) seek(block.start + Math.min(0.5, block.step.seconds / 2));
  inspect();
}

function seek(value) {
  setPlaying(false);
  time = Math.min(layout(film.steps).total, Math.max(0, value));
  if (theatre && !active) theatre.show(place);
  showTime();
}

function inspect() {
  const step = film.steps.find(item => item.id === selected);
  if (!step) {
    const start = (key, value) => { history.keep(); film.start = { ...film.start, [key]: value }; preset = null; seek(0); refresh(); };
    inspector.replaceChildren(
      make('h4', { textContent: text('film.opening') }),
      make('p', { textContent: text('film.pickOne') }),
      ...CAST.map(name => choice(`who.${name}`, 'to', CHOICES.to, film.start[name], value => start(name, value))),
      choice('field.shot', 'shot', CHOICES.shot, film.start.shot, value => start('shot', value)),
      choice('field.sky', 'sky', CHOICES.sky, film.start.sky, value => start('sky', value))
    );
    return;
  }
  const rule = KINDS[step.kind];
  const parts = [make('h4', { textContent: text(`film.${step.kind}`) })];
  for (const field of rule.fields) {
    if (field === 'words') parts.push(writing('field.words', step.words, value => edit(step.id, { words: value }, { quiet: true })));
    else parts.push(choice(field === 'who' && step.kind === 'line' ? 'field.speaker' : `field.${field}`, field, CHOICES[field], step[field], value => edit(step.id, { [field]: value })));
  }
  if (!rule.fixed) {
    const output = make('output', { textContent: seconds(step.seconds) });
    const slider = make('input', { type: 'range', min: rule.least, max: Math.max(6, step.seconds), step: 0.1, value: step.seconds });
    slider.addEventListener('input', () => { output.textContent = seconds(Number(slider.value)); edit(step.id, { seconds: Number(slider.value) }, { quiet: true }); });
    parts.push(make('label', { className: 'field' }, make('span', { textContent: text('field.seconds') }), slider, output));
  }
  if (film.steps[0] !== step) {
    const box = make('input', { type: 'checkbox', checked: step.together });
    box.addEventListener('change', () => edit(step.id, { together: box.checked }));
    parts.push(make('label', { className: 'tick' }, box, make('span', { textContent: text('film.together') })));
  }
  parts.push(button(text('film.remove'), () => erase(step.id), { className: 'remove' }));
  inspector.replaceChildren(...parts);
}

function erase(id) {
  change(() => { film.steps = removeStep(film.steps, id); select(null); });
}

function add(kind) {
  const step = createStep(kind, freshId(), kind === 'line' ? { who: 'elder', words: { key: 'film.newLine' } } : {});
  change(() => { film.steps = insertAfter(film.steps, step, selected); select(step.id); });
  pick(step.id);
  const chip = chips.get(step.id);
  track.parentElement.scrollLeft = Math.max(0, chip.offsetLeft - 120);
}

const timeAt = event => (event.clientX - track.getBoundingClientRect().left) / scale;

function drag(event, moved, done) {
  const target = event.currentTarget;
  target.setPointerCapture(event.pointerId);
  const stop = () => {
    target.removeEventListener('pointermove', moved);
    target.removeEventListener('pointerup', stop);
    target.removeEventListener('pointercancel', stop);
    done?.();
  };
  target.addEventListener('pointermove', moved);
  target.addEventListener('pointerup', stop);
  target.addEventListener('pointercancel', stop);
}

track.addEventListener('pointerdown', event => {
  if (event.button) return;
  const chip = event.target.closest('.chip');
  if (!chip) {
    if (event.target.closest('.film-ruler, .film-head') || event.pointerType === 'mouse') {
      seek(timeAt(event));
      drag(event, move => seek(timeAt(move)));
    }
    return;
  }
  const { id } = chip.dataset;
  const steps = film.steps;
  const block = layout(steps).blocks.find(item => item.step.id === id);
  const origin = timeAt(event);
  const gripped = event.target.closest('.grip');
  const stops = moments(steps, id);
  const before = preset;
  let shifted = false;
  if (event.pointerType !== 'mouse' && !gripped && id !== selected) return;
  setPlaying(false);
  drag(event, moveEvent => {
    const delta = timeAt(moveEvent) - origin;
    if (!shifted && Math.abs(delta * scale) < 4) return;
    if (!shifted) { shifted = true; history.keep(); select(id); }
    if (gripped) {
      film.steps = resizeStep(steps, id, block.step.seconds + delta);
      draw();
      time = Math.min(layout(film.steps).total, block.start + film.steps.find(step => step.id === id).seconds);
      showTime();
    } else {
      const left = Math.max(0, block.start + delta);
      const nearest = stops.reduce((best, stop, index) => (Math.abs(stop - left) < Math.abs(stops[best] - left) ? index : best), 0);
      const home = stops.findIndex(stop => Math.abs(stop - block.start) < 0.01);
      film.steps = nearest === home && (block.step.together || steps.some((step, index) => step.together && steps[index - 1]?.id === id)) ? steps : moveStep(steps, id, nearest);
      draw(id);
      chip.style.left = `${left * scale}px`;
    }
    player?.load(film);
  }, () => {
    if (!shifted) { pick(id); return; }
    preset = null;
    history.settle();
    if (JSON.stringify(steps) === JSON.stringify(film.steps)) preset = before;
    refresh();
    pick(id);
  });
});
track.addEventListener('click', event => {
  const chip = event.target.closest('.chip');
  if (chip) pick(chip.dataset.id);
});
track.addEventListener('keydown', event => {
  const { id } = event.target.dataset;
  if (event.target === head) {
    const by = { ArrowLeft: -0.2, ArrowRight: 0.2, PageDown: -1, PageUp: 1 }[event.key];
    if (by) { event.preventDefault(); seek(time + by); }
    return;
  }
  if (!id) return;
  const step = film.steps.find(item => item.id === id);
  if (['Delete', 'Backspace'].includes(event.key)) { event.preventDefault(); erase(id); head.focus(); return; }
  const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!way) return;
  event.preventDefault();
  change(() => {
    if (event.shiftKey) { film.steps = resizeStep(film.steps, id, step.seconds + way * 0.1); return; }
    const group = layout(film.steps).blocks.find(block => block.step.id === id).group;
    film.steps = moveStep(film.steps, id, Math.max(0, group + way));
  });
  select(id);
  chips.get(id).focus();
});

function toggle() {
  if (!player) return;
  if (!playing && time >= layout(film.steps).total - 0.05) time = 0;
  if (!active) theatre.show(place);
  setPlaying(!playing);
}
playButton.addEventListener('click', toggle);
find('[data-film="rewind"]').addEventListener('click', () => { seek(0); follow(); });
find('[data-film="clear"]').addEventListener('click', () => { change(() => { film.steps = []; film.start = { ...film.start, dark: false }; select(null); }); seek(0); });
for (const item of root.querySelectorAll('[data-preset]')) item.addEventListener('click', () => {
  history.keep();
  film = PRESETS[item.dataset.preset]();
  preset = item.dataset.preset;
  select(null);
  time = 0;
  refresh();
  track.parentElement.scrollLeft = 0;
  if (player) { if (!active) theatre.show(place); setPlaying(true); }
});
host.addEventListener('click', toggle);

const palette = find('.film-palette');
function translate() {
  names.replaceChildren(...LANES.map(lane => make('li', { textContent: laneName(lane) })));
  palette.replaceChildren(...Object.keys(KINDS).map(kind => {
    const item = button(text(`film.${kind}`), () => add(kind), { className: `add ${kind}` });
    item.prepend(make('i'));
    return item;
  }));
  head.setAttribute('aria-label', text('film.head'));
  setPlaying(playing);
  refresh();
}

head.tabIndex = 0;
head.setAttribute('role', 'slider');
head.setAttribute('aria-valuemin', '0');
track.append(ruler, head);
translate();
onLanguage(translate);
new ResizeObserver(() => { measure(); draw(); }).observe(track.parentElement);

export async function openFilm() {
  const [{ clearing }, { createCast }, { createPlayer, createScreen }] = await Promise.all([import('./try.js'), import('./try-cast.js'), import('./film-player.js')]);
  const set = await clearing;
  theatre = set.theatre;
  set.cast ??= createCast(set);
  const screen = createScreen(host, { words: wordsOf, name: who => text(`who.${who}`) });
  player = createPlayer({ world: set.world, cast: set.cast, screen });
  place = theatre.add(host, {
    enter() {
      active = true;
      set.cast.enter();
      player.load(film);
      if (greeted) return;
      greeted = true;
      if (calm.matches) time = layout(film.steps).total * 0.45;
      else setPlaying(true);
    },
    leave() {
      active = false;
      setPlaying(false);
      set.cast.leave();
    },
    update(step) {
      if (playing) {
        time += step;
        if (time >= player.total) { time = player.total; setPlaying(false); }
        follow();
      }
      const frame = player.show(time, step, !playing);
      showTime();
      return { hour: frame.hour, weather: frame.weather, calm: set.calm() };
    }
  });
  playButton.disabled = false;
  host.classList.add('filled');
}
