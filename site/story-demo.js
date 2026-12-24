import { calm, onLanguage, text } from './text.js';

const NODES = {
  start: { x: 10, y: 150, title: 'node.start', tone: 'start' },
  meet: { x: 215, y: 150, title: 'node.talk', detail: 'node.meet', tone: 'talk' },
  fight: { x: 420, y: 150, title: 'node.fight', detail: 'node.river', tone: 'fight' },
  fact: { x: 640, y: 40, title: 'node.fact', detail: 'node.bridge', tone: 'fact' },
  win: { x: 845, y: 40, title: 'node.talk', detail: 'node.victory', tone: 'talk' },
  endWin: { x: 1050, y: 40, title: 'node.end', tone: 'end' },
  lose: { x: 640, y: 260, title: 'node.talk', detail: 'node.withdraw', tone: 'talk' },
  endLose: { x: 845, y: 260, title: 'node.end', tone: 'end' }
};
const LINKS = [['start', 'meet'], ['meet', 'fight'], ['fight', 'fact', 'node.won'], ['fact', 'win'], ['win', 'endWin'], ['fight', 'lose', 'node.lost'], ['lose', 'endLose']];
const WIDTH = 160;
const FOES = 34;
const PARTY = 52;

const root = document.querySelector('.story-demo');
const graph = root.querySelector('svg');
const scroller = root.querySelector('.story-graph');
const screen = root.querySelector('.story-screen');
const speaker = screen.querySelector('.story-speaker');
const words = screen.querySelector('.story-words');
const actions = screen.querySelector('.story-actions');
const bars = screen.querySelector('.story-bars');
const damage = screen.querySelector('.story-damage');
const SVG = 'http://www.w3.org/2000/svg';

function draw(tag, attributes, parent = graph) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

const labels = [];
function label(key, attributes, parent) {
  const element = draw('text', attributes, parent);
  labels.push([element, key]);
  element.textContent = text(key);
}

const links = LINKS.map(([from, to, key]) => {
  const a = NODES[from];
  const b = NODES[to];
  const drop = to === 'lose' ? 62 : 46;
  const [x1, y1, x2, y2] = [a.x + WIDTH, a.y + drop, b.x, b.y + 46];
  const bend = Math.max(22, (x2 - x1) / 2);
  const path = draw('path', { d: `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`, class: 'link', pathLength: 1 });
  const glow = draw('path', { d: path.getAttribute('d'), class: 'link lit', pathLength: 1 });
  if (key) label(key, { x: x1 - 10, y: y1 + 4, class: 'port', 'text-anchor': 'end' });
  return { from, to, glow };
});
for (const [name, node] of Object.entries(NODES)) {
  const group = draw('g', { class: `node ${node.tone}`, transform: `translate(${node.x} ${node.y})` });
  node.group = group;
  node.name = name;
  draw('rect', { width: WIDTH, height: name === 'fight' ? 100 : 78, rx: 6, class: 'body' }, group);
  draw('path', { d: `M0 26V6a6 6 0 0 1 6-6h${WIDTH - 12}a6 6 0 0 1 6 6v20z`, class: 'cap' }, group);
  label(node.title, { x: 12, y: 18, class: 'title' }, group);
  if (node.detail) label(node.detail, { x: 12, y: name === 'fight' ? 90 : 62, class: 'detail' }, group);
}
for (const [element] of labels) if (element.classList.contains('port')) graph.append(element);

let here = null;
let line = { key: 'story.idle', who: '', choices: [['story.start', play]] };
let foes = FOES;
let party = PARTY;

function visit(name) {
  const link = links.find(item => item.from === here && item.to === name);
  link?.glow.classList.add('on');
  if (here) NODES[here].group.classList.replace('now', 'seen');
  here = name;
  NODES[name].group.classList.add('now');
  const scale = graph.clientWidth / graph.viewBox.baseVal.width;
  const centre = (NODES[name].x + WIDTH / 2) * scale - scroller.clientWidth / 2;
  scroller.scrollTo({ left: centre, behavior: calm.matches ? 'auto' : 'smooth' });
}

function show(focus) {
  speaker.textContent = line.who;
  speaker.hidden = !line.who;
  words.textContent = text(line.key);
  actions.replaceChildren(...line.choices.map(([key, action]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text(key);
    button.addEventListener('click', action);
    return button;
  }));
  if (focus) actions.querySelector('button')?.focus({ preventScroll: true });
}
function speak(key, who, ...choices) {
  line = { key, who, choices };
  show(true);
  if (!calm.matches) words.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
}

function measure() {
  bars.querySelector('[data-bar="foes"]').value = foes / FOES;
  bars.querySelector('[data-bar="party"]').value = party / PARTY;
}

function play() {
  foes = FOES;
  party = PARTY;
  here = null;
  for (const node of Object.values(NODES)) node.group.classList.remove('now', 'seen');
  for (const link of links) link.glow.classList.remove('on');
  bars.hidden = true;
  visit('start');
  visit('meet');
  speak('story.meet1', 'Soline', ['story.next', () => speak('story.meet2', 'Nils', ['story.next', fight])]);
}

function fight() {
  visit('fight');
  bars.hidden = false;
  measure();
  speak('story.fight', '', ['story.strike', strike], ['story.retreat', retreat]);
}

function strike() {
  const blow = 11 + Math.floor(Math.random() * 4);
  foes = Math.max(0, foes - blow);
  party = Math.max(1, party - 5 - Math.floor(Math.random() * 4));
  measure();
  damage.textContent = `−${blow}`;
  if (!calm.matches) {
    damage.animate([{ opacity: 0, transform: 'translateY(12px) scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.25 }, { opacity: 0, transform: 'translateY(-34px)' }], { duration: 900, easing: 'ease-out' });
    screen.querySelector('img').animate([{ transform: 'none' }, { transform: 'translateX(-9px) scale(1.02)' }, { transform: 'translateX(7px) scale(1.02)' }, { transform: 'none' }], { duration: 280 });
  }
  if (foes) speak('story.hit', '', ['story.strike', strike], ['story.retreat', retreat]);
  else win();
}

function win() {
  bars.hidden = true;
  visit('fact');
  speak('story.fact', '', ['story.next', () => {
    visit('win');
    speak('story.win', 'Nils', ['story.next', () => { visit('endWin'); speak('story.endWin', '', ['story.again', play]); }]);
  }]);
}

function retreat() {
  bars.hidden = true;
  visit('lose');
  speak('story.lose', 'Soline', ['story.next', () => { visit('endLose'); speak('story.endLose', '', ['story.again', play]); }]);
}

for (const button of root.querySelectorAll('[data-style]')) {
  button.addEventListener('click', () => {
    screen.dataset.look = button.dataset.style;
    for (const other of root.querySelectorAll('[data-style]')) other.setAttribute('aria-pressed', String(other === button));
  });
}

show(false);
onLanguage(() => {
  for (const [element, key] of labels) element.textContent = text(key);
  show(false);
});
