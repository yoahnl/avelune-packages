import { text } from './text.js';

export const wordsOf = value => (value && typeof value === 'object' ? text(value.key) : value);

export function make(tag, options = {}, ...children) {
  const element = Object.assign(document.createElement(tag), options);
  element.append(...children.filter(child => child !== null));
  return element;
}

export const button = (label, action, options = {}) => {
  const element = make('button', { type: 'button', textContent: label, ...options });
  element.addEventListener('click', action);
  return element;
};

export function choice(label, group, names, value, change) {
  const select = make('select', {}, ...names.map(name => make('option', { value: name, textContent: text(`${group}.${name}`), selected: name === value })));
  select.addEventListener('change', () => change(select.value));
  return make('label', { className: 'field' }, make('span', { textContent: text(label) }), select);
}

export function writing(label, value, change, { rows = 3, most = 140 } = {}) {
  const area = rows > 1 ? make('textarea', { rows, maxLength: most }) : make('input', { type: 'text', maxLength: most });
  area.value = wordsOf(value);
  area.addEventListener('input', () => change(area.value));
  return make('label', { className: 'field' }, make('span', { textContent: text(label) }), area);
}

export function createHistory(read, write, control) {
  const past = [];
  let typed = null;
  let since = 0;
  const refresh = () => { control.disabled = !past.length; };
  control.addEventListener('click', () => { const last = past.pop(); refresh(); if (last) write(JSON.parse(last)); });
  refresh();
  return {
    keep(tag = null) {
      const again = tag && tag === typed && performance.now() - since < 1500;
      typed = tag;
      since = performance.now();
      if (again) return;
      const now = JSON.stringify(read());
      if (past.at(-1) === now) return;
      past.push(now);
      if (past.length > 80) past.shift();
      refresh();
    },
    settle() { if (past.at(-1) === JSON.stringify(read())) { past.pop(); refresh(); } },
    clear() { past.length = 0; refresh(); }
  };
}
