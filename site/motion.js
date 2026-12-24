import { calm } from './text.js';

const header = document.querySelector('.top');
const hero = document.querySelector('.hero');
new IntersectionObserver(([entry]) => header.classList.toggle('afloat', !entry.isIntersecting), { rootMargin: '-90px 0px 0px' }).observe(hero);

const revealed = document.querySelectorAll('.try-head, .intro, .game-text, .mosaic figure, .screens figure, .pair > div, .features article > div, .lens, .story-demo, .more dl > div, .library > div:first-child, .pieces img, .systems a');
if (!calm.matches && 'IntersectionObserver' in window) {
  const watcher = new IntersectionObserver(entries => {
    const arriving = entries.filter(entry => entry.isIntersecting);
    arriving.forEach((entry, index) => {
      entry.target.style.transitionDelay = `${Math.min(index, 6) * 70}ms`;
      entry.target.classList.remove('waiting');
      watcher.unobserve(entry.target);
      entry.target.addEventListener('transitionend', () => { entry.target.style.transitionDelay = ''; entry.target.classList.remove('arrives'); }, { once: true });
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const element of revealed) {
    if (element.getBoundingClientRect().top < innerHeight) continue;
    element.classList.add('arrives', 'waiting');
    watcher.observe(element);
  }
  addEventListener('beforeprint', () => { for (const element of revealed) element.classList.remove('waiting'); });
}

const canvas = document.querySelector('.hero canvas');
const pencil = canvas.getContext('2d');
const tints = ['#e2643a', '#f0a13e', '#c9473a', '#ffcf6b'];
let leaves = [];
let active = false;
let last = 0;

function measure() {
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  pencil.setTransform(ratio, 0, 0, ratio, 0, 0);
  const count = Math.round(Math.min(34, canvas.clientWidth / 38));
  leaves = Array.from({ length: count }, (_, index) => ({
    x: Math.random() * canvas.clientWidth, y: Math.random() * canvas.clientHeight, size: 5 + Math.random() * 9,
    fall: 18 + Math.random() * 26, spin: Math.random() * 6, phase: Math.random() * 6, tint: tints[index % tints.length]
  }));
}
function fall(now) {
  if (!active) return;
  const step = Math.min(0.05, (now - last) / 1000);
  last = now;
  const { clientWidth: width, clientHeight: height } = canvas;
  pencil.clearRect(0, 0, width, height);
  for (const leaf of leaves) {
    leaf.phase += step;
    leaf.y += leaf.fall * step;
    leaf.x -= (16 + Math.sin(leaf.phase * 1.3) * 26) * step;
    if (leaf.y > height + 20) { leaf.y = -20; leaf.x = Math.random() * width * 1.2; }
    if (leaf.x < -20) leaf.x = width + 20;
    pencil.save();
    pencil.translate(leaf.x, leaf.y);
    pencil.rotate(leaf.spin + leaf.phase * 0.9);
    pencil.scale(1, Math.cos(leaf.phase * 2) * 0.8);
    pencil.fillStyle = leaf.tint;
    pencil.beginPath();
    pencil.moveTo(0, -leaf.size);
    pencil.quadraticCurveTo(leaf.size * 0.9, -leaf.size * 0.2, 0, leaf.size);
    pencil.quadraticCurveTo(-leaf.size * 0.9, -leaf.size * 0.2, 0, -leaf.size);
    pencil.fill();
    pencil.restore();
  }
  requestAnimationFrame(fall);
}
if (!calm.matches) {
  measure();
  new ResizeObserver(measure).observe(canvas);
  new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting;
    if (visible && !active) { active = true; last = performance.now(); requestAnimationFrame(fall); }
    active = visible;
  }).observe(canvas);
}
