import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFile, mkdir, copyFile, writeFile, readdir, unlink } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { cards } from '../site/.vuepress/components/nightpost/catalog.mjs';

const source = resolve('site/.vuepress/components/nightpost');
const output = resolve('build/site/games/nightpost');
const assetNames = new Set(['cover', 'cover-mobile', 'nightpost-back', 'nightpost-back-compact', ...cards.map(card => card.art)]);
const assets = {};
await mkdir(resolve(output, 'art'), { recursive: true });
await copyFile(resolve(source, 'XIAODAO-LICENSE.txt'), resolve(output, 'XIAODAO-LICENSE.txt'));
await copyFile(resolve(source, 'island.webmanifest'), resolve(output, 'island.webmanifest'));
for (const key of assetNames) {
  const file = resolve(source, 'art', key + '.webp');
  assets[key] = createHash('sha256').update(await readFile(file)).digest('hex').slice(0, 12);
  await copyFile(file, resolve(output, 'art', key + '.webp'));
}
const result = await build({
  entryPoints: [resolve(source, 'app.mjs')], bundle: true, minify: true, format: 'esm',
  target: ['safari16', 'chrome105'], outdir: output, entryNames: 'app-[hash]', chunkNames: 'harbor-[hash]',
  splitting: true, metafile: true,
  define: { __NIGHTPOST_ART__: JSON.stringify(assets) },
});
const scripts = Object.keys(result.metafile.outputs).map(file => basename(file));
const script = basename(Object.keys(result.metafile.outputs).find(file => result.metafile.outputs[file].entryPoint === 'site/.vuepress/components/nightpost/app.mjs'));
const eager = new Set();
function markEager(file) {
  if (eager.has(file)) return;
  eager.add(file);
  for (const link of Object.entries(result.metafile.outputs).find(([path]) => basename(path) === file)[1].imports) {
    if (!link.external && link.kind !== 'dynamic-import') markEager(basename(link.path));
  }
}
markEager(script);
const scriptBytes = (await Promise.all([...eager].map(async file => gzipSync(await readFile(resolve(output, file))).length)))
  .reduce((sum, size) => sum + size, 0);
if (scriptBytes > 48 * 1024) throw new Error(`Night Post entry scripts exceed 48 KiB gzipped (${scriptBytes} bytes)`);
const style = (await readFile(resolve(source, 'style.css'), 'utf8'))
  .replace(/(cover(?:-mobile)?|nightpost-back(?:-compact)?)\.webp/g, (_, name) => name + '.webp?v=' + assets[name]);
const styleName = 'style-' + createHash('sha256').update(style).digest('hex').slice(0, 12) + '.css';
await writeFile(resolve(output, styleName), style);
const html = (await readFile(resolve(source, 'index.html'), 'utf8'))
  .replace('./style.css', './' + styleName).replace('./app.mjs', './' + script);
await writeFile(resolve(output, 'index.html'), html);
for (const file of await readdir(output)) {
  if (!scripts.includes(file) && file !== styleName && /^((app|harbor)-[A-Z0-9]{8}\.js|style-[a-f0-9]{12}\.css)$/.test(file))
    await unlink(resolve(output, file));
}
console.log(`Night Post built: ${output}; entry scripts ${scriptBytes} bytes gzip`);
