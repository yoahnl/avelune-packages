import assert from 'node:assert/strict';
import test from 'node:test';
import { versionPage, versionScript } from './version-site.mjs';

test('chaque import local reçoit la même version, le texte reste intact', () => {
  const code = `import a from './a.js';\nimport './b.js';\nimport {\n  C,\n} from './vendor/c.js';\nconst d = () => import('./d.js');\nconst words = ['from', './texte'];`;
  assert.equal(versionScript(code, 'x1'), `import a from './a.js?v=x1';\nimport './b.js?v=x1';\nimport {\n  C,\n} from './vendor/c.js?v=x1';\nconst d = () => import('./d.js?v=x1');\nconst words = ['from', './texte'];`);
});

test('la page versionne ses scripts et ses styles, pas ses images', () => {
  const page = '<link href="site/a.css"><script src="site/b.js"></script><img src="site/media/c.webp"><a href="ressources.html">';
  assert.equal(versionPage(page, 'x1'), '<link href="site/a.css?v=x1"><script src="site/b.js?v=x1"></script><img src="site/media/c.webp"><a href="ressources.html">');
});
