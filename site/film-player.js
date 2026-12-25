import { compile, evaluate } from './film-model.js';
import { frameShot } from './try-cast.js';

export function createPlayer({ world, cast, screen }) {
  let film;
  let shown = 0;
  return {
    get total() { return film?.total ?? 0; },
    get blocks() { return film?.blocks ?? []; },
    clear() { screen.clear(); },
    load(source) { film = compile(source, cast); },
    show(time, step, held) {
      const frame = evaluate(film, time, frameShot);
      for (const [name, pose] of Object.entries(frame.actors)) cast.pose(name, pose, held ? Math.min(0.2, Math.abs(time - shown)) : step, held);
      shown = time;
      cast.people.hen.root.visible = false;
      Object.assign(world.view, frame.view);
      world.jump();
      Object.assign(world.effects, { shake: held ? 0 : frame.shake, clearing: frame.view.pitch < 38 });
      screen.show(frame);
      return frame;
    }
  };
}

export function createScreen(host, { words, name }) {
  const shade = Object.assign(document.createElement('div'), { className: 'screen-shade' });
  const caption = Object.assign(document.createElement('p'), { className: 'screen-line', hidden: true });
  const who = document.createElement('strong');
  const said = document.createElement('span');
  caption.append(who, said);
  host.append(shade, caption);
  let current;
  return {
    show({ line, dark }) {
      shade.style.opacity = dark;
      const written = line && `${line.who} ${words(line.words)}`;
      if (written === current) return;
      current = written;
      caption.hidden = !line;
      if (!line) return;
      who.textContent = name(line.who);
      said.textContent = words(line.words);
    },
    clear() { shade.style.opacity = 0; caption.hidden = true; current = null; }
  };
}
