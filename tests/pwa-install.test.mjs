import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../frontend/pwa.js', import.meta.url), 'utf8')
  .replace("import { trackAnalytics } from './analytics.js';", '');
const dismissedKey = 'kamby:install-invite-dismissed';

function loadInvite({storage = new Map(), installed = false} = {}) {
  const listeners = new Map();
  const buttons = new Map();
  const invite = {hidden: true};
  const nodes = new Map([['#kambyInstallInvite', invite]]);
  for (const id of ['#kambyInstallAccept', '#kambyInstallDismiss']) {
    nodes.set(id, {addEventListener: (_, handler) => buttons.set(id, handler)});
  }
  const analytics = [];
  const registrations = [];
  runInNewContext(source, {
    document: {querySelector: selector => nodes.get(selector)},
    navigator: {serviceWorker: {register: (...args) => {
      registrations.push(args);
      return Promise.resolve();
    }}},
    localStorage: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
    matchMedia: () => ({matches: installed, addEventListener() {}}),
    window: {addEventListener: (event, handler) => listeners.set(event, handler)},
    trackAnalytics: event => analytics.push(event),
  });
  let promptCalls = 0;
  return {
    invite, analytics, registrations, storage,
    browserReady(outcome = 'accepted') {
      listeners.get('beforeinstallprompt')({
        preventDefault() {},
        async prompt() { promptCalls++; },
        userChoice: Promise.resolve({outcome}),
      });
    },
    dismiss: () => buttons.get('#kambyInstallDismiss')(),
    accept: () => buttons.get('#kambyInstallAccept')(),
    installed: () => listeners.get('appinstalled')(),
    get promptCalls() { return promptCalls; },
  };
}

test('PWA shows the invite on the first visit when the browser is ready', async () => {
  const page = loadInvite();
  assert.equal(page.invite.hidden, true);
  page.browserReady();
  assert.equal(page.invite.hidden, false);
  await page.accept();
  assert.equal(page.promptCalls, 1);
  assert.equal(page.invite.hidden, true);
  page.installed();
  assert.deepEqual(page.analytics, ['pwa_install']);
});

test('PWA keeps a dismissal across visits, including cancellation of the browser prompt', async () => {
  const page = loadInvite();
  page.browserReady('dismissed');
  await page.accept();
  assert.equal(page.storage.get(dismissedKey), '1');
  const next = loadInvite({storage: page.storage});
  next.browserReady();
  assert.equal(next.invite.hidden, true);
  const closed = loadInvite();
  closed.browserReady();
  closed.dismiss();
  assert.equal(closed.invite.hidden, true);
  assert.equal(closed.storage.get(dismissedKey), '1');
});

test('PWA never offers installation to the already installed app', () => {
  const page = loadInvite({installed: true});
  page.browserReady();
  assert.equal(page.invite.hidden, true);
});

test('PWA registers its worker without using a cached worker script', () => {
  const page = loadInvite();
  assert.equal(page.registrations.length, 1);
  assert.equal(page.registrations[0][0], './sw.js');
  assert.equal(page.registrations[0][1].scope, './');
  assert.equal(page.registrations[0][1].updateViaCache, 'none');
});
