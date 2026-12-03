import { build } from 'esbuild';
import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {localBuildConfig} from './local-build-config.mjs';
import {hostedBuildConfig, fixtureBuildConfig} from './hosted-build-config.mjs';
const target = process.env.KAMBY_BUILD_TARGET || 'hosted';
if (!['local','hosted','fixture'].includes(target)) throw Error('Unknown build target');
const local = target === 'local';
const config = local ? localBuildConfig(process.env) : target === 'fixture' ? fixtureBuildConfig : hostedBuildConfig(process.env);
const configModule = 'export const catalogueConfig = Object.freeze(' + JSON.stringify(config) + ');';
const sourceDirectory = new URL('../frontend/', import.meta.url);
const outputDirectory = new URL(local ? '../dist-local/' : target === 'fixture' ? '../dist-fixture/' : '../dist/', import.meta.url);

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });

for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
  if (!entry.isFile() || !['.html', '.svg', '.js', '.css', '.jpg', '.webp', '.png', '.webmanifest'].some(extension => entry.name.endsWith(extension))) continue;
  await copyFile(
    new URL(entry.name, sourceDirectory),
    new URL(entry.name, outputDirectory),
  );
}

await writeFile(new URL('catalogue-config.js', outputDirectory), configModule);

await build({
  plugins: [{name:'explicit-catalogue-config',setup(api){api.onLoad({filter:/[\\/]frontend[\\/]catalogue-config\.js$/},()=>({contents:configModule,loader:'js'}));}}],
  entryPoints: [new URL('../frontend/analytics.js', import.meta.url).pathname, new URL('../frontend/admin.js', import.meta.url).pathname, new URL('../frontend/catalogue-contract.js', import.meta.url).pathname, new URL('../frontend/merchant.js', import.meta.url).pathname, new URL('../frontend/platform.js', import.meta.url).pathname, new URL('../frontend/theme.js', import.meta.url).pathname],
  bundle: true, splitting: true, format: 'esm', target: ['es2022'], platform: 'browser',
  outdir: outputDirectory.pathname, chunkNames: 'shared/[name]-[hash]', minify: true, legalComments: 'eof'
});
const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
const notices = await Promise.all(Object.entries(lock.packages)
  .filter(([path, info]) => path && !info.dev && !info.optional)
  .map(async ([path, info]) => {
    const directory = new URL('../' + path + '/', import.meta.url);
    const files = (await readdir(directory)).filter(name => /^(?:licen[cs]e|copying|notice|copyrightnotice)(?:\.[a-z]+)?$/i.test(name)).sort();
    if (files.length === 0) throw new Error('Falta o aviso de licença de ' + path);
    const texts = await Promise.all(files.map(file => readFile(new URL(file, directory), 'utf8')));
    return path.slice('node_modules/'.length) + ' ' + info.version + ' · ' + info.license + '\n\n' + texts.join('\n\n');
  }));
await writeFile(new URL('licencas.txt', outputDirectory), notices.join('\n\n' + '='.repeat(72) + '\n\n'));

const shellFiles = (await readdir(outputDirectory, {recursive: true})).filter(path =>
  path === 'index.html' || (
    !path.startsWith('admin') && path !== 'sw.js' &&
    /\.(?:js|css|png|jpg|svg|webmanifest)$/.test(path)
  )
).sort();
const publicAssetPaths = new Set(shellFiles);
const precacheFiles = new Set([
  'index.html', 'manifest.webmanifest', 'icone.svg',
  'pwa-180.png', 'pwa-192.png', 'pwa-512.png', 'pwa-maskable.png'
]);
function resolvePublicAsset(reference, importer = 'index.html') {
  try {
    const url = new URL(reference, 'https://kamby-build.invalid/' + importer);
    if (url.origin !== 'https://kamby-build.invalid' || url.search || url.hash) return null;
    const path = decodeURIComponent(url.pathname.slice(1));
    return publicAssetPaths.has(path) ? path : null;
  } catch {
    return null;
  }
}
const moduleImports = /(?:^|[;\n])\s*(?:import(?!\s*\()\s*(?:[^'";]*?\bfrom\s*)?|export\s*[^'";]*?\bfrom\s*)["']([^'"]+)["']/gm;
async function addModule(path) {
  if (!path || precacheFiles.has(path)) return;
  precacheFiles.add(path);
  if (!path.endsWith('.js')) return;
  const source = await readFile(new URL(path, outputDirectory), 'utf8');
  for (const match of source.matchAll(moduleImports)) {
    await addModule(resolvePublicAsset(match[1], path));
  }
}
async function addStylesheet(path) {
  if (!path || precacheFiles.has(path)) return;
  precacheFiles.add(path);
  const source = await readFile(new URL(path, outputDirectory), 'utf8');
  const urls = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
  for (const match of source.matchAll(urls)) {
    const asset = resolvePublicAsset(match[2], path);
    if (asset) precacheFiles.add(asset);
  }
}
const html = await readFile(new URL('index.html', outputDirectory), 'utf8');
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
  if (!/\btype\s*=\s*["']module["']/i.test(match[1])) continue;
  const source = match[1].match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
  if (source) await addModule(resolvePublicAsset(source));
  else {
    for (const imported of match[2].matchAll(moduleImports)) {
      await addModule(resolvePublicAsset(imported[1]));
    }
  }
}
for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
  const tag = match[0];
  if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) continue;
  const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
  const stylesheet = resolvePublicAsset(href);
  if (stylesheet) await addStylesheet(stylesheet);
}
const precacheAssets = [...precacheFiles].filter(path => publicAssetPaths.has(path)).sort();
const workerPath = new URL('sw.js', outputDirectory);
const worker = await readFile(workerPath, 'utf8');
const version = createHash('sha256').update(worker);
for (const file of shellFiles) {
  version.update(file).update(await readFile(new URL(file, outputDirectory)));
}
version.update(JSON.stringify(precacheAssets));
const buildVersion=version.digest('hex').slice(0,16);
await writeFile(workerPath,
  'const BUILD_VERSION = ' + JSON.stringify(buildVersion) + ';\n' +
  'const BUILD_ASSETS = ' + JSON.stringify(shellFiles) + ';\n' +
  'const BUILD_PRECACHE_ASSETS = ' + JSON.stringify(precacheAssets) + ';\n' + worker
);
const precacheBytes = (await Promise.all(precacheAssets.map(async path =>
  (await stat(new URL(path, outputDirectory))).size
))).reduce((total, size) => total + size, 0);
console.log(`Interfaces Kamby preparadas · ${precacheAssets.length} recursos essenciais, ${Math.ceil(precacheBytes / 1024)} KiB em pré-cache.`);

for (const path of await readdir(outputDirectory,{recursive:true})) {
  if (!/\.(?:js|html)$/.test(path)) continue;
  const contents=await readFile(new URL(path,outputDirectory),'utf8');
  if (contents.includes('wbjhhkjriqeloiinvbii')) throw Error('Retired project leaked into build: '+path);
  if (target === 'hosted' && /sb_publishable_(?:offline_)?fixture/.test(contents)) throw Error('Fixture leaked into hosted build');
}
await writeFile(new URL('BUILD-TARGET.json',outputDirectory), JSON.stringify({target,supabaseOrigin:config.supabaseUrl,buildVersion}));
if (local) await writeFile(new URL('LOCAL-ONLY.json',outputDirectory), JSON.stringify({supabaseOrigin:config.supabaseUrl}));
