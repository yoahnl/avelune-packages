import english from './landing-en.js';
import './motion.js';
import './explore.js';
import { openFilm } from './film-demo.js';
import { openScene } from './scene-demo.js';

const all = selector => [...document.querySelectorAll(selector)];
const texts = all('[data-i18n]').map(element => [element, element.dataset.i18n, element.textContent]);
const alts = all('[data-alt]').map(element => [element, element.dataset.alt, element.alt]);
const labels = all('[data-label]').map(element => [element, element.dataset.label, element.getAttribute('aria-label')]);
const languages = all('[data-language]');
const french = { title: document.title, description: document.querySelector('meta[name="description"]').content };

function showSizes() {
  const unit = document.documentElement.lang === 'en' ? 'MB' : 'Mo';
  for (const element of all('[data-size]')) if (element.dataset.size) element.textContent = `${element.dataset.size} ${unit}`;
}

function setLanguage(language) {
  const dictionary = language === 'en' ? english : {};
  document.documentElement.lang = language;
  for (const [element, key, original] of texts) element.textContent = dictionary[key] ?? original;
  for (const [element, key, original] of alts) element.alt = dictionary[key] ?? original;
  for (const [element, key, original] of labels) element.setAttribute('aria-label', dictionary[key] ?? original);
  for (const button of languages) button.setAttribute('aria-pressed', String(button.dataset.language === language));
  document.title = language === 'en' ? 'Avelune Studio — Create your own 2D or 3D RPG' : french.title;
  document.querySelector('meta[name="description"]').content = language === 'en'
    ? 'Avelune Studio is a visual editor for creating 2D and 3D RPGs: maps, mood, story, battles, testing and export. For macOS, Windows and Linux.'
    : french.description;
  showSizes();
  document.dispatchEvent(new Event('avelune:language'));
  const url = new URL(window.location.href);
  if (language === 'en') url.searchParams.set('lang', 'en');
  else url.searchParams.delete('lang');
  window.history.replaceState({}, '', url);
}
for (const button of languages) button.addEventListener('click', () => setLanguage(button.dataset.language));
if (new URLSearchParams(window.location.search).get('lang') === 'en') setLanguage('en');

const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
for (const link of navigation.querySelectorAll('a')) link.addEventListener('click', () => toggleMenu(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape') toggleMenu(false); });

const viewer = document.querySelector('.viewer');
for (const button of all('[data-zoom]')) {
  button.addEventListener('click', () => {
    const image = button.querySelector('img');
    const enlarged = viewer.querySelector('img');
    enlarged.src = image.currentSrc || image.src;
    enlarged.alt = image.alt;
    viewer.querySelector('p').textContent = button.closest('figure').querySelector('figcaption')?.textContent || image.alt;
    viewer.showModal();
  });
}
viewer.querySelector('button').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });

const openers = { 'try-stage': () => import('./try.js'), 'scene-demo': openScene, 'film-demo': openFilm };
for (const [name, open] of Object.entries(openers)) {
  const element = document.querySelector(`.${name}`);
  const approach = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    approach.disconnect();
    open().catch(() => element.classList.add('failed'));
  }, { rootMargin: '700px' });
  approach.observe(element);
}

const platform = navigator.userAgent;
const system = /iPhone|iPad|Android/.test(platform) ? null : /Mac/.test(platform) ? 'mac' : /Windows/.test(platform) ? 'windows' : /Linux/.test(platform) ? 'linux' : null;
if (system) document.querySelector(`.systems [data-download="${system}"]`).classList.add('mine');

const suffixes = { mac: '.dmg', windows: '.exe', linux: '.tar.gz' };
try {
  const response = await fetch('https://api.github.com/repos/yoahnl/avelune/releases?per_page=20');
  const releases = response.ok ? await response.json() : [];
  const release = releases.find(item => item.tag_name.startsWith('avelune-studio-v') && !item.draft && !item.prerelease);
  if (release) {
    for (const element of all('[data-version]')) {
      element.textContent = `version ${release.tag_name.slice('avelune-studio-v'.length)}`;
      element.hidden = false;
    }
    for (const link of all('[data-download]')) {
      const asset = release.assets.find(item => item.name.endsWith(suffixes[link.dataset.download === 'auto' ? system : link.dataset.download]));
      if (link.dataset.download === 'auto' && !asset) link.href = '#telecharger';
      if (!asset) continue;
      link.href = asset.browser_download_url;
      const size = link.querySelector('[data-size]');
      if (size) size.dataset.size = Math.round(asset.size / 1e6);
    }
    showSizes();
  }
} catch {
  document.documentElement.dataset.releases = 'unavailable';
}
