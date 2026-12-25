import { text } from './text.js';
import { button, make, wordsOf } from './demo-fields.js';
import { along } from './film-model.js';
import { currentFilm } from './film-demo.js';
import { PRESETS } from './film-presets.js';
import { createPlayer, createScreen } from './film-player.js';
import { linkFrom, portsOf } from './scene-model.js';
import { createCast, frameShot } from './try-cast.js';
import { clearing } from './try.js';

const STRENGTH = 30;

export async function createRunner({ host, graph, facts, portName, moved, remembered, toggled, ended }) {
  const set = await clearing;
  const { world, theatre } = set;
  set.cast ??= createCast(set);
  const { cast } = set;
  const player = createPlayer({ world, cast, screen: createScreen(host, { words: wordsOf, name: who => text(`who.${who}`) }) });
  const speaker = make('strong');
  const words = make('p');
  const actions = make('div', { className: 'scene-actions' });
  const box = make('div', { className: 'scene-box' }, speaker, words, actions);
  const bars = make('div', { className: 'scene-bars', hidden: true });
  const damage = make('span', { className: 'scene-damage', ariaHidden: 'true' });
  words.setAttribute('aria-live', 'polite');
  host.append(bars, damage, box);

  const poses = {};
  const crossed = new Set();
  const seen = new Set();
  let at = null;
  let turn = 0;
  let running = false;
  let tasks = [];
  let film = null;
  let shot = () => frameShot('wide', poses);
  let sky = { hour: 16.5, weather: 'clear' };
  let spoken = () => {};

  const spot = (mark, who, side = 0) => { const cell = cast.cell(mark, who); return { x: cell.x + 0.5, z: cell.z + 0.5, turn: side, clip: 'repos' }; };
  function reset() {
    Object.assign(poses, { hero: spot('center', 'hero', Math.PI / 2), elder: spot('home', 'elder'), cat: spot('house', 'cat', 0.6), hen: null });
    sky = { hour: 16.5, weather: 'clear' };
    shot = () => frameShot('wide', poses);
    bars.hidden = true;
    tasks = [];
    film = null;
  }

  const forever = new Promise(() => {});
  const guard = (mine, promise) => promise.then(value => (mine === turn ? value : forever));
  const act = (seconds, change = () => {}) => new Promise(done => { tasks.push({ age: 0, seconds, change, done }); });

  function say(who, content, choices) {
    return new Promise(done => {
      spoken = () => {
        speaker.textContent = who ? text(`who.${who}`) : '';
        speaker.hidden = !who;
        words.textContent = content();
        actions.replaceChildren(...choices().map((label, index) => button(label, () => { actions.replaceChildren(); done(index); })));
      };
      spoken();
      box.hidden = false;
      const { activeElement } = document;
      if (running && (host.contains(activeElement) || activeElement === document.body || activeElement.matches('[data-scene="play"]'))) actions.querySelector('button')?.focus({ preventScroll: true });
    });
  }
  const next = () => [text('scene.next')];

  async function walk(who, mark) {
    const pose = poses[who];
    const from = { x: Math.floor(pose.x), z: Math.floor(pose.z) };
    const points = [from, ...cast.route(from, cast.cell(mark, who), who)];
    if (points.length < 2) return;
    await act((points.length - 1) / 3.6, share => {
      const place = along(points, share);
      Object.assign(pose, { x: place.x + 0.5, z: place.z + 0.5, turn: Math.atan2(place.dx, place.dz), clip: share < 1 ? 'marche' : 'repos' });
    });
  }
  function face(a, b) { a.turn = Math.atan2(b.x - a.x, b.z - a.z); }

  const strike = (from, to) => act(0.42, share => { from.reachX = (to.x - from.x) * 0.6 * Math.sin(share * Math.PI); from.y = Math.sin(share * Math.PI) * 0.5; });
  function hurt(value, side) {
    damage.textContent = `-${value}`;
    damage.className = `scene-damage ${side}`;
    damage.getAnimations().forEach(item => item.cancel());
    damage.animate([{ opacity: 0, transform: 'translateY(10px) scale(.7)' }, { opacity: 1, transform: 'translateY(-14px) scale(1.15)', offset: 0.3 }, { opacity: 0, transform: 'translateY(-56px) scale(1)' }], { duration: 900, easing: 'ease-out' });
  }

  const visit = {
    async start() { shot = () => frameShot('duo', poses); await walk('hero', 'elder'); face(poses.elder, poses.hero); face(poses.hero, poses.elder); return 'next'; },
    async talk(node) {
      const who = poses[node.who];
      const other = node.who === 'elder' ? poses.hero : poses.elder;
      const close = Math.hypot(poses.hero.x - poses.elder.x, poses.hero.z - poses.elder.z) < 7;
      shot = () => frameShot(node.who !== 'cat' && close ? 'duo' : node.who, poses);
      if (close || node.who === 'cat') face(who, other);
      const answer = await say(node.who, () => wordsOf(node.words) || '…', () => (node.answers.length ? node.answers.map(item => wordsOf(item) || '…') : next()));
      return node.answers.length ? `answer${answer}` : 'next';
    },
    async check(node) {
      const known = facts.has(node.fact);
      box.hidden = false;
      spoken = () => { speaker.hidden = true; words.textContent = `${text(`fact.${node.fact}`)} ${text(known ? 'scene.known' : 'scene.unknown')}`; actions.replaceChildren(); };
      spoken();
      await act(1.5);
      return known ? 'yes' : 'no';
    },
    async fact(node) {
      facts.add(node.fact);
      remembered();
      await say(null, () => `${text('scene.remembers')} ${text(`fact.${node.fact}`)}`, next);
      return 'next';
    },
    async give(node) {
      poses.hero.mood = 'love';
      shot = () => frameShot('hero', poses);
      await say(null, () => `${text('scene.receives')} ${text(`item.${node.item}`)}.`, next);
      poses.hero.mood = null;
      return 'next';
    },
    async walk(node) {
      box.hidden = true;
      shot = () => frameShot(node.who, poses);
      await walk(node.who, node.to);
      return 'next';
    },
    async fight(node) {
      const { hero } = poses;
      const back = { ...hero };
      const catBack = { ...poses.cat };
      const left = cast.cell({ x: 7, z: 9 }, 'hero');
      const right = cast.cell({ x: 10, z: 9 }, 'hero');
      Object.assign(hero, { x: left.x + 0.5, z: left.z + 0.5, clip: 'repos', mood: null });
      const foe = node.foe === 'hen' ? (poses.hen = {}) : poses.cat;
      Object.assign(foe, { x: right.x + 0.5, z: right.z + 0.5, y: 0, clip: 'repos', mood: null });
      face(hero, foe);
      face(foe, hero);
      shot = () => ({ x: (left.x + right.x) / 2 + 0.5, y: -0.5, z: (left.z + right.z) / 2 + 0.5, width: 8, pitch: 14, yaw: 0, steady: true });
      const life = { hero: STRENGTH, foe: STRENGTH };
      const meters = ['hero', 'foe'].map(side => { const meter = make('meter', { min: 0, max: STRENGTH, low: 11, optimum: STRENGTH, value: STRENGTH }); bars.append(make('label', {}, make('span', { textContent: text(`who.${side === 'hero' ? 'hero' : node.foe}`) }), meter)); return meter; });
      bars.replaceChildren(...meters.map(meter => meter.parentElement));
      bars.hidden = false;
      let line = 'scene.fight';
      let outcome = null;
      while (!outcome) {
        const answer = await say(null, () => `${text(`who.${node.foe}`)} ${text(line)}`, () => [text('scene.strike'), text('scene.giveUp')]);
        if (answer === 1) { outcome = 'lost'; break; }
        box.hidden = true;
        const blow = 10 + Math.floor(Math.random() * 3);
        const landing = act(0.2);
        const attack = strike(hero, foe);
        await landing;
        life.foe = Math.max(0, life.foe - blow);
        meters[1].value = life.foe;
        hurt(blow, 'right');
        await attack;
        if (!life.foe) { outcome = 'won'; break; }
        const reply = 4 + Math.floor(Math.random() * 4);
        const second = act(0.35);
        await act(0.15);
        const answerBlow = strike(foe, hero);
        await second;
        life.hero = Math.max(1, life.hero - reply);
        meters[0].value = life.hero;
        hurt(reply, 'left');
        await answerBlow;
        line = 'scene.pecks';
      }
      hero.reachX = foe.reachX = 0;
      await act(0.7);
      bars.hidden = true;
      if (node.foe === 'hen') poses.hen = null; else Object.assign(poses.cat, catBack, { mood: null });
      Object.assign(hero, back);
      shot = () => frameShot('duo', poses);
      return outcome;
    },
    async film(node) {
      box.hidden = true;
      player.load(node.film === 'mine' ? currentFilm() : PRESETS[node.film]());
      if (player.total) await new Promise(done => { film = { time: 0, done }; });
      return 'next';
    }
  };

  function finish(content) {
    running = false;
    toggled(false);
    say(null, content, () => [text('scene.again')]).then(play);
  }
  async function play() {
    const mine = ++turn;
    if (theatre.driver !== own) theatre.show(place);
    reset();
    player.clear();
    crossed.clear();
    seen.clear();
    running = true;
    box.hidden = true;
    toggled(true);
    at = 'n1';
    while (true) {
      const node = graph().nodes.find(item => item.id === at);
      moved();
      if (node.kind === 'end') { await guard(mine, act(0.4)); finish(() => text(facts.size ? 'scene.overAgain' : 'scene.over')); ended(); return; }
      const port = await guard(mine, visit[node.kind](node));
      seen.add(at);
      const link = linkFrom(graph(), at, port);
      if (!link || !portsOf(node).includes(port)) { const name = portName(node, port); finish(() => text('scene.loose').replace('%', name)); return; }
      crossed.add(`${at} ${port}`);
      at = link.to;
    }
  }
  function stop() {
    if (!running && !at) return;
    turn += 1;
    running = false;
    at = null;
    crossed.clear();
    seen.clear();
    reset();
    player.clear();
    toggled(false);
    invite();
    moved();
  }
  function invite() { say(null, () => text(graph().nodes.some(node => node.kind === 'fight') ? 'scene.idle' : 'scene.idleBlank'), () => [text('scene.play')]).then(play); }

  const own = {
    enter() { cast.enter(); if (!running) reset(); },
    leave() { cast.leave(); },
    update(step) {
      if (film) {
        film.time += step;
        const frame = player.show(Math.min(film.time, player.total), step, false);
        sky = { hour: frame.hour, weather: frame.weather };
        if (film.time >= player.total) {
          for (const name of ['hero', 'elder', 'cat']) Object.assign(poses[name], frame.actors[name], { clip: 'repos', mood: null, y: 0 });
          shot = () => frame.view;
          const { done } = film;
          film = null;
          player.clear();
          done();
        }
        return { ...sky, calm: set.calm() };
      }
      for (const task of [...tasks]) {
        task.age += step;
        const share = Math.min(1, task.age / task.seconds);
        task.change(share);
        if (share === 1) { tasks.splice(tasks.indexOf(task), 1); task.done(); }
      }
      cast.people.hen.root.visible = Boolean(poses.hen);
      for (const [name, pose] of Object.entries(poses)) if (pose) cast.pose(name, { ...pose, x: pose.x + (pose.reachX ?? 0) }, step, false);
      const target = shot();
      Object.assign(world.view, target);
      delete world.view.steady;
      if (!box.hidden && !target.steady) world.view.y -= target.width * (target.pitch > 30 ? 0 : 0.13);
      Object.assign(world.effects, { shake: 0, clearing: target.pitch < 38 });
      if (set.calm()) world.jump();
      return { ...sky, calm: set.calm() };
    }
  };
  reset();
  const place = theatre.add(host, own);
  invite();
  host.classList.add('filled');
  return {
    play, stop,
    translate: () => spoken(),
    crossed: name => crossed.has(name),
    seen: id => seen.has(id),
    get at() { return at; },
    get running() { return running; }
  };
}
