const figures = [...document.querySelectorAll('[data-explore]')];

for (const article of figures) {
  const picture = article.querySelector('.lens img');
  const whole = article.querySelector('[data-whole]');
  const buttons = [...article.querySelectorAll('[data-zone]')];
  const lens = article.querySelector('.lens');

  function focus(button) {
    const active = button && button.getAttribute('aria-pressed') !== 'true' ? button : null;
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === active));
    lens.classList.toggle('close', Boolean(active));
    whole.hidden = !active;
    if (!active) { picture.style.transform = ''; return; }
    const [x, y, scale] = active.dataset.zone.split(' ').map(Number);
    const limit = value => Math.min(0, Math.max(100 - scale * 100, 50 - value * scale));
    picture.style.transform = `translate(${limit(x)}%, ${limit(y)}%) scale(${scale})`;
  }

  for (const button of buttons) {
    button.addEventListener('click', () => focus(button));
    const [x, y] = button.dataset.zone.split(' ').map(Number);
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.left = `${x}%`;
    dot.style.top = `${y}%`;
    dot.addEventListener('click', event => { event.stopPropagation(); focus(button); });
    lens.append(dot);
  }
  whole.addEventListener('click', () => { focus(null); buttons[0].focus({ preventScroll: true }); });
}
