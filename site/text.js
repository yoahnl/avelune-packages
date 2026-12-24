import english from './landing-en.js';
import french from './landing-fr.js';

export const text = key => (document.documentElement.lang === 'en' ? english : french)[key] ?? french[key] ?? key;
export const onLanguage = listener => document.addEventListener('avelune:language', listener);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
