import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const html = await readFile(new URL('../frontend/index.html', import.meta.url), 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
const manifest = JSON.parse(await readFile(new URL('../frontend/manifest.webmanifest', import.meta.url), 'utf8'));

test('merchant code and styles are loaded only when the account area is opened', () => {
  for (const style of ['merchant.css', 'merchant-refinements.css', 'panel-sidebar.css', 'list-controls.css', 'seller-setup.css']) {
    assert.doesNotMatch(head, new RegExp('<link[^>]+href=["\\\'](?:\\./)?' + style + '["\\\']', 'i'), style);
    assert.match(html, new RegExp("\\['" + style + "'"), style);
  }
  assert.doesNotMatch(html, /import\s*\{\s*setupMerchant\s*\}\s*from\s*["']\.\/merchant\.js["']/);
  assert.match(html, /import\(['"]\.\/merchant\.js['"]\)/);
  assert.doesNotMatch(html, /import\s*\{\s*platform\s*,\s*catalogueConfig\s*,\s*trackStoreEvent\s*\}\s*from\s*["']\.\/platform\.js["']/);
  assert.match(html, /import\(['"]\.\/platform\.js['"]\)/);
});

test('standalone launch keeps the logo transition brief and enables app-window behavior', () => {
  assert.match(html, /display-mode:\s*standalone/);
  assert.match(html, /kambyFinishLaunch/);
  assert.match(html, /setTimeout\(\(\) => \{[\s\S]{0,180}1800\)/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.launch_handler.client_mode, 'navigate-existing');
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
});
