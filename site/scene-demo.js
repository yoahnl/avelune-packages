import { onLanguage, text } from './text.js';
import { button, choice, createHistory, make, wordsOf, writing } from './demo-fields.js';
import { CHOICES } from './film-model.js';
import {
  addAfter, ADDABLE, BLANK, boundsOf, connect, createNode, disconnect, EXAMPLE, FACTS, FOES, HEAD, heightOf, inputOf, ITEMS, KINDS, linkFrom, outputOf, portsOf, problemsOf, refusal, removeAnswer, removeNode, setAnswers, WIDTH
} from './scene-model.js';

const root = document.querySelector('.scene-demo');
const find = selector => root.querySelector(selector);
const area = find('.graph');
const plane = find('.graph-plane');
const wires = find('.graph-plane svg');
const inspector = find('.demo-inspector');
const notice = find('.graph-notice');
const checks = find('.scene-checks');
const memory = find('.scene-facts');
const playButton = find('[data-scene="play"]');
const SVG = 'http://www.w3.org/2000/svg';
const FILMS = ['mine', 'arrival', 'news', 'quake'];

let graph = EXAMPLE();
let selected = null;
let cut = null;
let menu = null;
let runner = null;
let ids = 100;
const facts = new Set();
const cards = new Map();
const view = { x: 28, y: 40, zoom: 0.8 };

const nodeOf = id => graph.nodes.find(node => node.id === id);
const portName = (node, port) => (port.startsWith('answer') ? wordsOf(node.answers[Number(port.slice(6))]) || '…' : text(`port.${port}`));
const history = createHistory(() => graph, last => { graph = last; selected = null; cut = null; refresh(); }, find('[data-scene="undo"]'));

function detailOf(node) {
  if (node.kind === 'talk') return `${text(`who.${node.who}`)}${text('graph.colon')}${wordsOf(node.words) || '…'}`;
  if (node.kind === 'check' || node.kind === 'fact') return text(`fact.${node.fact}`);
  if (node.kind === 'give') return text(`item.${node.item}`);
  if (node.kind === 'walk') return `${text(`who.${node.who}`)} → ${text(`to.${node.to}`)}`;
  if (node.kind === 'fight') return text(`who.${node.foe}`);
  if (node.kind === 'film') return text(node.film === 'mine' ? 'filmName.mine' : `preset.${node.film}`);
  return text(`detail.${node.kind}`);
}

function draw(tag, attributes, parent) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}
function curve(a, b) {
  const bend = Math.max(36, Math.abs(b.x - a.x) / 2);
  return `M${a.x} ${a.y}C${a.x + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`;
}

function drawWires() {
  wires.replaceChildren();
  for (const { from, port, to } of graph.links) {
    const a = outputOf(nodeOf(from), port);
    const b = inputOf(nodeOf(to));
    const path = curve(a, b);
    const name = `${from} ${port}`;
    const group = draw('g', { class: `wire${cut === name ? ' chosen' : ''}${runner?.crossed(name) ? ' crossed' : ''}`, 'data-wire': name }, wires);
    draw('path', { d: path, class: 'reach' }, group);
    draw('path', { d: path, class: 'line' }, group);
    if (runner?.crossed(name)) draw('path', { d: path, class: 'flow', pathLength: 1 }, group);
    if (cut === name) {
      const cross = draw('g', { class: 'cutter', transform: `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`, 'data-cut': name }, group);
      draw('circle', { r: 14 }, cross);
      draw('path', { d: 'M-5 -5L5 5M5 -5L-5 5' }, cross);
    }
  }
}

function drawCards() {
  const problems = problemsOf(graph);
  const alive = new Set();
  for (const node of graph.nodes) {
    alive.add(node.id);
    let card = cards.get(node.id);
    if (!card) {
      card = make('div', { tabIndex: 0 });
      card.dataset.node = node.id;
      card.setAttribute('role', 'group');
      cards.set(node.id, card);
      plane.append(card);
    }
    const issue = problems.find(problem => problem.id === node.id && problem.code !== 'endless');
    card.className = `card ${KINDS[node.kind].tone}${node.id === selected ? ' chosen' : ''}${issue ? ' issue' : ''}${runner?.at === node.id ? ' now' : runner?.seen(node.id) ? ' seen' : ''}`;
    card.style.transform = `translate(${node.x}px, ${node.y}px)`;
    card.setAttribute('aria-label', `${text(`node.${node.kind}`)}, ${detailOf(node)}`);
    const held = document.activeElement?.closest?.('.port')?.dataset.port;
    const focused = card.contains(document.activeElement) && document.activeElement !== card;
    card.replaceChildren(
      make('strong', {}, make('i'), text(`node.${node.kind}`)),
      ...portsOf(node).map(port => {
        const linked = Boolean(linkFrom(graph, node.id, port));
        const item = make('button', { type: 'button', className: `port${linked ? ' linked' : ''}` }, make('span', { textContent: portName(node, port) }), make('i'));
        item.dataset.port = port;
        item.setAttribute('aria-label', `${portName(node, port)}. ${text('graph.addHere')}`);
        return item;
      }),
      make('p', { textContent: detailOf(node) })
    );
    if (node.kind !== 'start') card.append(make('i', { className: 'inlet' }));
    if (focused) card.querySelector(`[data-port="${held}"]`)?.focus({ preventScroll: true });
  }
  for (const [id, card] of cards) if (!alive.has(id)) { card.remove(); cards.delete(id); }
}

function place() {
  plane.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
  area.style.setProperty('--grid', `${32 * view.zoom}px`);
  area.style.setProperty('--left', `${view.x}px`);
  area.style.setProperty('--top', `${view.y}px`);
}

function zoomTo(value, x = area.clientWidth / 2, y = area.clientHeight / 2) {
  const next = Math.min(1.3, Math.max(0.3, value));
  view.x = x - ((x - view.x) * next) / view.zoom;
  view.y = y - ((y - view.y) * next) / view.zoom;
  view.zoom = next;
  place();
}
function glide() {
  plane.classList.add('gliding');
  setTimeout(() => plane.classList.remove('gliding'), 450);
}
function fit() {
  const box = boundsOf(graph);
  view.zoom = Math.min(1, Math.max(0.3, Math.min((area.clientWidth - 48) / box.width, (area.clientHeight - 90) / box.height)));
  view.x = (area.clientWidth - box.width * view.zoom) / 2 - box.left * view.zoom;
  view.y = (area.clientHeight - 30 - box.height * view.zoom) / 2 - box.top * view.zoom;
  glide();
  place();
}
function reveal(node) {
  const left = view.x + node.x * view.zoom;
  const top = view.y + node.y * view.zoom;
  const wide = WIDTH * view.zoom;
  const high = heightOf(node) * view.zoom;
  if (left > 24 && left + wide < area.clientWidth - 60 && top > 10 && top + high < area.clientHeight - 46) return;
  view.x = area.clientWidth * 0.42 - (node.x + WIDTH / 2) * view.zoom;
  view.y = area.clientHeight * 0.45 - (node.y + heightOf(node) / 2) * view.zoom;
  glide();
  place();
}

function warn(key) {
  notice.textContent = text(key);
  notice.hidden = false;
  clearTimeout(warn.timer);
  warn.timer = setTimeout(() => { notice.hidden = true; }, 4200);
}

function drawChecks() {
  const problems = problemsOf(graph);
  checks.replaceChildren(...(problems.length ? problems.slice(0, 3).map(({ code, id, port }) => button(
    `${text(`node.${nodeOf(id).kind}`)}${port && port !== 'next' ? ` (${portName(nodeOf(id), port)})` : ''}${text('graph.colon')}${text(`problem.${code}`)}`,
    () => { choose(id); reveal(nodeOf(id)); }, { className: 'problem' }
  )) : [make('span', { className: 'fine', textContent: text('problem.none') })]));
}
function drawFacts() {
  const kept = [...facts];
  memory.replaceChildren(...(kept.length ? kept.map(fact => make('b', { textContent: text(`fact.${fact}`) })) : [make('span', { textContent: text('facts.none') })]));
  if (kept.length) memory.append(button(text('facts.forget'), () => { facts.clear(); drawFacts(); }));
}

function refresh() {
  drawCards();
  drawWires();
  drawChecks();
  inspect();
  if (runner && !runner.running) runner.translate();
}
function change(action) {
  runner?.stop();
  history.keep();
  const result = action();
  history.settle();
  refresh();
  return result;
}
function edit(node, action, tag) {
  history.keep(tag);
  action(node);
  drawCards();
  drawWires();
  drawChecks();
}

function choose(id) {
  selected = id;
  cut = null;
  for (const [key, card] of cards) card.classList.toggle('chosen', key === id);
  drawWires();
  inspect();
}

function inspect() {
  const node = nodeOf(selected);
  if (!node) {
    inspector.replaceChildren(make('h4', { textContent: text('graph.nothing') }), make('p', { textContent: text(matchMedia('(pointer: coarse)').matches ? 'graph.howTouch' : 'graph.how') }));
    return;
  }
  const pickField = (label, group, names, key) => choice(label, group, names, node[key], value => { edit(node, item => { item[key] = value; }); });
  const parts = [make('h4', { textContent: text(`node.${node.kind}`) })];
  if (node.kind === 'talk') {
    parts.push(pickField('field.speaker', 'who', ['elder', 'hero', 'cat'], 'who'));
    parts.push(writing('field.words', node.words, value => edit(node, item => { item.words = value; }, `${node.id} words`)));
    const list = make('div', { className: 'answers' }, make('span', { textContent: text('field.answers') }));
    node.answers.forEach((answer, index) => {
      const row = writing('field.answer', answer, value => edit(node, item => { item.answers[index] = value; }, `${node.id} ${index}`), { rows: 1, most: 40 });
      row.append(button('×', () => change(() => removeAnswer(graph, node, index)), { ariaLabel: text('graph.removeAnswer') }));
      list.append(row);
    });
    if (node.answers.length < 3) list.append(button(text('graph.addAnswer'), () => change(() => setAnswers(graph, node, [...node.answers, { key: `scene.newAnswer${node.answers.length + 1}` }]))));
    parts.push(list);
  }
  if (node.kind === 'check') parts.push(pickField('field.known', 'fact', FACTS, 'fact'), make('p', { textContent: text('graph.checkHelp') }));
  if (node.kind === 'fact') parts.push(pickField('field.fact', 'fact', FACTS, 'fact'), make('p', { textContent: text('graph.factHelp') }));
  if (node.kind === 'give') parts.push(pickField('field.item', 'item', ITEMS, 'item'));
  if (node.kind === 'walk') parts.push(pickField('field.who', 'who', ['hero', 'elder', 'cat'], 'who'), pickField('field.to', 'to', CHOICES.to, 'to'));
  if (node.kind === 'fight') parts.push(pickField('field.foe', 'who', FOES, 'foe'));
  if (node.kind === 'film') {
    const select = make('select', {}, ...FILMS.map(name => make('option', { value: name, textContent: text(name === 'mine' ? 'filmName.mine' : `preset.${name}`), selected: name === node.film })));
    select.addEventListener('change', () => edit(node, item => { item.film = select.value; }));
    parts.push(make('label', { className: 'field' }, make('span', { textContent: text('field.film') }), select), make('p', {}, make('a', { href: '#cinematique', textContent: text('graph.toFilm') })));
  }
  if (node.kind === 'start' || node.kind === 'end') parts.push(make('p', { textContent: text(`help.${node.kind}`) }));
  if (node.kind !== 'start') parts.push(button(text('graph.remove'), () => erase(node.id), { className: 'remove' }));
  inspector.replaceChildren(...parts);
}

function erase(id) {
  if (nodeOf(id).kind === 'start') { warn('refusal.start'); return; }
  change(() => { removeNode(graph, id); selected = null; });
  area.focus({ preventScroll: true });
}

function closeMenu() { menu?.remove(); menu = null; }
function openMenu(from, port, spot, x, y) {
  closeMenu();
  const add = kind => {
    closeMenu();
    const values = kind === 'talk' ? { words: { key: 'scene.newLine' } } : {};
    const node = createNode(kind, `n${++ids}`, 0, 0, values);
    change(() => { addAfter(graph, node, from, port, spot); selected = node.id; });
    reveal(node);
    cards.get(node.id).classList.add('fresh');
    cards.get(node.id).focus({ preventScroll: true });
  };
  menu = make('div', { className: 'graph-menu' }, make('strong', { textContent: text('graph.add') }), ...ADDABLE.map(kind => {
    const item = button('', () => add(kind), { className: KINDS[kind].tone });
    item.append(make('i'), make('span', { textContent: text(`node.${kind}`) }));
    return item;
  }));
  area.append(menu);
  menu.style.left = `${Math.max(8, Math.min(x, area.clientWidth - menu.offsetWidth - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, area.clientHeight - menu.offsetHeight - 8))}px`;
  menu.querySelector('button').focus({ preventScroll: true });
}

const local = event => { const box = area.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
const onPlane = ({ x, y }) => ({ x: (x - view.x) / view.zoom, y: (y - view.y) / view.zoom });

function track(event, moved, done) {
  area.setPointerCapture(event.pointerId);
  const stop = last => {
    area.removeEventListener('pointermove', moved);
    area.removeEventListener('pointerup', stop);
    area.removeEventListener('pointercancel', stop);
    done?.(last);
  };
  area.addEventListener('pointermove', moved);
  area.addEventListener('pointerup', stop);
  area.addEventListener('pointercancel', stop);
}

function pullWire(event, node, port) {
  const from = outputOf(node, port);
  const ghost = draw('path', { class: 'ghost' }, wires);
  const start = local(event);
  let far = false;
  let target = null;
  track(event, move => {
    const here = local(move);
    far ||= Math.hypot(here.x - start.x, here.y - start.y) > 7;
    const end = onPlane(here);
    target?.classList.remove('target', 'refused');
    const under = graph.nodes.find(item => end.x > item.x - 14 && end.x < item.x + WIDTH && end.y > item.y - 8 && end.y < item.y + heightOf(item) + 8);
    target = under && under !== node ? cards.get(under.id) : null;
    target?.classList.add(refusal(graph, node.id, under.id) ? 'refused' : 'target');
    ghost.setAttribute('d', curve(from, target && !target.classList.contains('refused') ? inputOf(under) : end));
  }, end => {
    ghost.remove();
    target?.classList.remove('target', 'refused');
    if (end.type === 'pointercancel') return;
    const here = local(end);
    if (target) {
      const reason = change(() => connect(graph, node.id, port, target.dataset.node));
      if (reason) warn(`refusal.${reason}`);
      return;
    }
    const spot = onPlane(here);
    openMenu(node.id, port, far ? { x: Math.round(spot.x), y: Math.round(spot.y - HEAD / 2) } : null, here.x + 10, here.y - 20);
  });
}

function moveCard(event, node) {
  const start = local(event);
  const origin = { x: node.x, y: node.y };
  let shifted = false;
  track(event, move => {
    const here = local(move);
    if (!shifted && Math.hypot(here.x - start.x, here.y - start.y) < 4) return;
    if (!shifted) { shifted = true; history.keep(); }
    node.x = Math.round((origin.x + (here.x - start.x) / view.zoom) / 8) * 8;
    node.y = Math.round((origin.y + (here.y - start.y) / view.zoom) / 8) * 8;
    cards.get(node.id).style.transform = `translate(${node.x}px, ${node.y}px)`;
    drawWires();
  }, () => { if (shifted) history.settle(); });
}

function pan(event) {
  const start = local(event);
  const origin = { ...view };
  track(event, move => {
    const here = local(move);
    view.x = origin.x + here.x - start.x;
    if (event.pointerType === 'mouse') view.y = origin.y + here.y - start.y;
    place();
  });
}

area.addEventListener('pointerdown', event => {
  if (event.target.closest('.graph-menu, .graph-zoom')) return;
  closeMenu();
  notice.hidden = true;
  const card = event.target.closest('.card');
  const port = event.target.closest('.port');
  const wire = event.target.closest('[data-wire]');
  if (event.button === 2 || event.button === 1) { event.preventDefault(); pan(event); return; }
  if (event.button) return;
  if (event.target.closest('[data-cut]')) return;
  if (port) { event.preventDefault(); pullWire(event, nodeOf(card.dataset.node), port.dataset.port); return; }
  if (card) {
    if (selected !== card.dataset.node) choose(card.dataset.node);
    if (event.pointerType === 'mouse') moveCard(event, nodeOf(card.dataset.node));
    return;
  }
  if (wire) {
    const [from, name] = wire.dataset.wire.split(' ');
    if (event.altKey) { change(() => disconnect(graph, from, name)); return; }
    choose(null);
    cut = wire.dataset.wire;
    drawWires();
    return;
  }
  choose(null);
  pan(event);
});
area.addEventListener('contextmenu', event => event.preventDefault());
area.addEventListener('click', event => {
  const cross = event.target.closest('[data-cut]');
  if (cross) { const [from, port] = cross.dataset.cut.split(' '); cut = null; change(() => disconnect(graph, from, port)); return; }
  const port = event.target.closest('.port');
  if (port && event.detail === 0) {
    const card = port.closest('.card');
    const box = port.getBoundingClientRect();
    const here = local({ clientX: box.right, clientY: box.top });
    openMenu(card.dataset.node, port.dataset.port, null, here.x + 10, here.y);
  }
});
area.addEventListener('wheel', event => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const here = local(event);
  zoomTo(view.zoom * Math.exp(-event.deltaY * 0.01), here.x, here.y);
}, { passive: false });
area.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeMenu(); choose(null); area.focus({ preventScroll: true }); return; }
  if (menu?.contains(event.target)) {
    const items = [...menu.querySelectorAll('button')];
    const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (way) { event.preventDefault(); items[(items.indexOf(event.target) + way + items.length) % items.length].focus(); }
    return;
  }
  const removal = ['Delete', 'Backspace'].includes(event.key);
  if (removal && cut) { event.preventDefault(); const [from, port] = cut.split(' '); cut = null; change(() => disconnect(graph, from, port)); return; }
  const id = event.target.closest('.card')?.dataset.node;
  if (!id) return;
  if (removal) { event.preventDefault(); erase(id); return; }
  if (event.key === 'Enter' && event.target.matches('.card')) { choose(id); return; }
  const by = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
  if (!by || !event.target.matches('.card')) return;
  event.preventDefault();
  edit(nodeOf(id), node => { node.x += by[0]; node.y += by[1]; }, `${id} place`);
});
area.addEventListener('focusin', event => { const card = event.target.closest('.card'); if (card && event.target.matches(':focus-visible')) reveal(nodeOf(card.dataset.node)); });

find('[data-zoom-by="in"]').addEventListener('click', () => { glide(); zoomTo(view.zoom * 1.25); });
find('[data-zoom-by="out"]').addEventListener('click', () => { glide(); zoomTo(view.zoom / 1.25); });
find('[data-zoom-by="fit"]').addEventListener('click', fit);

function start(source) {
  change(() => { graph = source; selected = null; cut = null; });
  view.zoom = Math.min(0.85, Math.max(0.6, area.clientWidth / 900));
  view.x = 28;
  view.y = Math.max(20, (area.clientHeight - boundsOf(graph).height * view.zoom) / 2 - boundsOf(graph).top * view.zoom);
  glide();
  place();
}
find('[data-scene="example"]').addEventListener('click', () => start(EXAMPLE()));
find('[data-scene="blank"]').addEventListener('click', () => { start(BLANK()); warn('graph.blankHint'); });
playButton.addEventListener('click', () => { if (runner?.running) runner.stop(); else runner?.play(); });
for (const item of root.querySelectorAll('[data-look-name]')) item.addEventListener('click', () => {
  find('.demo-view').dataset.look = item.dataset.lookName;
  for (const other of root.querySelectorAll('[data-look-name]')) other.setAttribute('aria-pressed', String(other === item));
});

function translate() {
  playButton.textContent = text(runner?.running ? 'scene.stop' : 'scene.play');
  refresh();
  drawFacts();
}
translate();
start(EXAMPLE());
history.clear();
onLanguage(() => { translate(); runner?.translate(); });
new ResizeObserver(() => { closeMenu(); place(); }).observe(area);

export async function openScene() {
  const { createRunner } = await import('./scene-runner.js');
  runner = await createRunner({
    host: find('.demo-view'),
    graph: () => graph,
    facts,
    portName,
    moved() { drawCards(); drawWires(); if (runner.at) reveal(nodeOf(runner.at)); },
    remembered: drawFacts,
    ended: fit,
    toggled(running) { playButton.textContent = text(running ? 'scene.stop' : 'scene.play'); }
  });
  playButton.disabled = false;
}
