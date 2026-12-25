import { createStep } from './film-model.js';

let count = 0;
const step = (kind, values) => createStep(kind, `f${++count}`, values);
const together = (kind, values) => step(kind, { ...values, together: true });

export const freshId = () => `f${++count}`;

export const PRESETS = {
  arrival: () => ({
    start: { hero: 'edge', elder: 'home', cat: 'fire', shot: 'wide', sky: 'dusk', dark: true },
    steps: [
      step('fade', { fade: 'in', seconds: 1.2 }), together('camera', { shot: 'hero', seconds: 2.6 }), together('move', { who: 'hero', to: 'elder', seconds: 4.2 }),
      step('face', { who: 'elder', side: 'left' }), together('face', { who: 'hero', side: 'right' }), together('emote', { who: 'elder', mood: 'surprise', seconds: 1 }), together('camera', { shot: 'duo', seconds: 1 }),
      step('line', { who: 'elder', words: { key: 'film.arrival1' }, seconds: 2.6 }),
      step('move', { who: 'cat', to: 'center', seconds: 0.9 }), together('camera', { shot: 'cat', seconds: 0.8 }),
      step('jump', { who: 'cat', seconds: 0.6 }),
      step('emote', { who: 'cat', mood: 'love', seconds: 1.4 }),
      step('line', { who: 'hero', words: { key: 'film.arrival2' }, seconds: 2.4 }), together('camera', { shot: 'duo', seconds: 0.8 }),
      step('sky', { sky: 'night', seconds: 2.6 }), together('camera', { shot: 'wide', seconds: 2.6 })
    ]
  }),
  news: () => ({
    start: { hero: 'mill', elder: 'home', cat: 'house', shot: 'mill', sky: 'mist', dark: false },
    steps: [
      step('wait', { seconds: 0.6 }), together('emote', { who: 'hero', mood: 'silence', seconds: 1.2 }),
      step('move', { who: 'hero', to: 'elder', seconds: 2.4 }), together('camera', { shot: 'low', seconds: 1.4 }), together('sky', { sky: 'rain', seconds: 1.8 }),
      step('face', { who: 'elder', side: 'left' }), together('face', { who: 'hero', side: 'right' }), together('camera', { shot: 'duo', seconds: 0.8 }),
      step('line', { who: 'hero', words: { key: 'film.news1' }, seconds: 2.4 }),
      step('emote', { who: 'elder', mood: 'silence', seconds: 1.4 }), together('camera', { shot: 'elder', seconds: 1.4 }),
      step('line', { who: 'elder', words: { key: 'film.news2' }, seconds: 2.6 }),
      step('camera', { shot: 'above', seconds: 2.6 }), together('sky', { sky: 'night', seconds: 2.6 }),
      step('fade', { fade: 'out', seconds: 1.2 })
    ]
  }),
  quake: () => ({
    start: { hero: 'fire', elder: 'home', cat: 'center', shot: 'cat', sky: 'noon', dark: false },
    steps: [
      step('emote', { who: 'cat', mood: 'music', seconds: 1.6 }),
      step('shake', { seconds: 1.8 }), together('camera', { shot: 'wide', seconds: 0.4 }), together('emote', { who: 'elder', mood: 'surprise', seconds: 1.6 }), together('jump', { who: 'hero', seconds: 0.6 }),
      step('move', { who: 'cat', to: 'house', seconds: 0.8 }), together('camera', { shot: 'cat', seconds: 0.4 }),
      step('move', { who: 'hero', to: 'elder', seconds: 1.5 }), together('camera', { shot: 'duo', seconds: 1 }),
      step('face', { who: 'hero', side: 'right' }), together('face', { who: 'elder', side: 'left' }),
      step('line', { who: 'hero', words: { key: 'film.quake1' }, seconds: 2 }),
      step('line', { who: 'elder', words: { key: 'film.quake2' }, seconds: 2.4 }),
      step('shake', { seconds: 1 }), together('emote', { who: 'hero', mood: 'anger', seconds: 1.4 })
    ]
  })
};
