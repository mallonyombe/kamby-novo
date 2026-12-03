import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {listenForNavigation, mainRouteDestination} from '../frontend/navigation.js';

test('Voltar por histórico e alteração manual de fragmento tratam cada destino uma vez', () => {
  const browser = new EventTarget();
  browser.location = new URL('https://kamby.test/#carrinho/loja/1');
  const destinations = [];
  listenForNavigation(browser, () => destinations.push(browser.location.hash));
  function emit(type, url) {
    browser.location = new URL(url);
    const event = new Event(type);
    if (type === 'hashchange') event.newURL = browser.location.href;
    browser.dispatchEvent(event);
  }
  emit('popstate','https://kamby.test/app.html?partilha=1#produto/1');
  assert.deepEqual(destinations,['#produto/1']);
  emit('popstate','https://kamby.test/#lojas');
  emit('hashchange','https://kamby.test/#lojas');
  emit('hashchange','https://kamby.test/#perfil');
  assert.deepEqual(destinations,['#produto/1','#lojas','#perfil']);
});

test('destinos principais são reconhecidos sem converter fragmentos desconhecidos em início', () => {
  assert.equal(mainRouteDestination('#inicio'), 'inicio');
  assert.equal(mainRouteDestination('#lojas'), 'lojas');
  assert.equal(mainRouteDestination('#carrinho'), 'carrinho');
  assert.equal(mainRouteDestination('#perfil'), 'perfil');
  assert.equal(mainRouteDestination('#definicoes'), 'perfil');
  assert.equal(mainRouteDestination('#pagina-inexistente'), null);
  assert.equal(mainRouteDestination('#produto/ausente'), null);

  const app = readFileSync(new URL('../frontend/index.html', import.meta.url), 'utf8');
  assert.match(app, /if \(!mainDestination\) \{\s*switchView\('not-found', false\)/);
  assert.match(app, /viewHome, viewStores, viewCart, viewProfile, viewSearchResults, viewNotFound/);
});

test('O link legado abre a ficha atual e conserva a pasta de instalação', () => {
  const page = readFileSync(new URL('../frontend/product.html', import.meta.url), 'utf8');
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [search, hash] of [['?id=abc%2Fdef','#produto/abc%2Fdef'],['','#inicio']]) {
    let target;
    const location = {href:'https://kamby.test/piloto/product.html'+search,search,replace:url=>{target=url;}};
    runInNewContext(script, {URL,URLSearchParams,location});
    assert.equal(target,'https://kamby.test/piloto/'+hash);
  }
});

test('restored account entry uses the original login and preserves legacy links', async () => {
  const {canonicalAccountHash} = await import('../frontend/navigation.js');
  for (const hash of ['#entrar', '#login-email', '#definicoes/entrar']) {
    assert.equal(canonicalAccountHash(hash), '#definicoes/entrar');
    assert.equal(mainRouteDestination(hash), null);
  }
  for (const hash of ['#inicio','#definicoes/registo','#definicoes/recuperacao','#produto/123']) assert.equal(canonicalAccountHash(hash),hash);
  const app=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
  const settings=readFileSync(new URL('../frontend/settings.js',import.meta.url),'utf8');
  assert.doesNotMatch(app,/viewLogin|btnGoogleLogin|btnLoginEmail|login\.css|kamby:last-auth/);
  assert.match(app,/id="profileLoginForm"/);
  assert.match(app,/id="btnGoogleSignIn"/);
  assert.match(app,/const hash = canonicalAccountHash\(requestedHash\)/);
  assert.match(settings,/btnOpenAccountSignIn'\)\.addEventListener\('click',\(\)=>\{returnFocus='entrar';open\('entrar'\)/);
  assert.match(settings,/\['registo','recuperacao'\]\.includes\(screen\) \? 'entrar'/);
});
