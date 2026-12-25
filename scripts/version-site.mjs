import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const imports = /(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.\.?\/[^'"?]+\.js)\2/g;
const links = /((?:href|src)=")(site\/[^"?]+\.(?:js|css))"/g;

export const versionScript = (code, version) => code.replace(imports, `$1$2$3?v=${version}$2`);
export const versionPage = (html, version) => html.replace(links, `$1$2?v=${version}"`);

export async function versionSite(output, pages) {
  const folder = join(output, 'site');
  const names = (await readdir(folder, { recursive: true })).filter(name => /\.(js|css)$/.test(name)).sort();
  const sources = await Promise.all(names.map(name => readFile(join(folder, name), 'utf8')));
  const hash = createHash('sha256');
  names.forEach((name, index) => hash.update(name).update('\0').update(sources[index]).update('\0'));
  const version = hash.digest('hex').slice(0, 10);
  await Promise.all(names.map((name, index) => name.endsWith('.js') && !name.startsWith('vendor')
    ? writeFile(join(folder, name), versionScript(sources[index], version))
    : null));
  await Promise.all(pages.map(async page => {
    const path = join(output, page);
    await writeFile(path, versionPage(await readFile(path, 'utf8'), version));
  }));
  return version;
}
