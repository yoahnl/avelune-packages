import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = fileURLToPath(new URL('../dist/', import.meta.url));
const origin = 'https://avelune-studio.app/';
const files = await readdir(output, { recursive: true });

for (const file of files.filter(name => name.endsWith('.html'))) {
  const path = file.split('/').map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1');
  const target = origin + path;
  await writeFile(join(output, file), `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Avelune Studio</title>
  <link rel="canonical" href="${target}">
  <script>location.replace("${target}" + location.search + location.hash)</script>
  <noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head>
<body><a href="${target}">Continuer vers Avelune Studio</a></body>
</html>
`);
}
