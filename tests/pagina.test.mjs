import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { cabecalho, manifesto, montarSW } from '../scripts/pagina.mjs';
import { precisaInstalar } from '../src/lib/instalar.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Safari/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';

test('numa aba do iPhone, pede para pôr na Tela de Início antes de começar', () => {
  assert.equal(precisaInstalar({ nativo: false, comoApp: false, navegador: IPHONE, toques: 5 }), true);
  assert.equal(precisaInstalar({ nativo: false, comoApp: false, navegador: IPAD, toques: 5 }), true);
});

test('aberto pelo ícone, no app da loja ou no computador, começa direto', () => {
  assert.equal(precisaInstalar({ nativo: false, comoApp: true, navegador: IPHONE, toques: 5 }), false);
  assert.equal(precisaInstalar({ nativo: true, comoApp: false, navegador: IPHONE, toques: 5 }), false);
  assert.equal(precisaInstalar({ nativo: false, comoApp: false, navegador: IPAD, toques: 0 }), false);
  assert.equal(precisaInstalar({ nativo: false, comoApp: false, navegador: WINDOWS, toques: 10 }), false);
});

test('o manifesto abre em tela cheia e funciona numa subpasta', () => {
  const m = manifesto();
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  assert.ok(m.icons.some((i) => i.sizes === '512x512'));
  assert.ok(m.icons.every((i) => !i.src.startsWith('/')));
});

test('o cabeçalho entra na página uma vez, com ícone do iPhone e caminhos relativos', () => {
  const html = cabecalho(readFileSync('src/index.html', 'utf8'));
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="icone-180\.png"/);
  assert.equal(html.match(/<\/head>/g).length, 1);
  assert.doesNotMatch(html, /(href|src)="\//);
});

// Um navegador de mentira, só com o que o service worker usa.
function ligarSW(texto, { guardados = new Map(), internet = true } = {}) {
  const base = 'https://fulano.github.io/meu-prato/';
  const abs = (x) => new URL(typeof x === 'string' ? x : x.url, base).href.split('?')[0];
  const ouvintes = {};
  const rede = [];
  const fetch = async (r) => { rede.push(abs(r)); if (!internet) throw new TypeError('sem internet'); return `rede:${abs(r)}`; };
  const caches = {
    open: async (nome) => {
      if (!guardados.has(nome)) guardados.set(nome, new Map());
      const c = guardados.get(nome);
      return { addAll: async (rs) => { for (const r of rs) c.set(abs(r), `guardado:${abs(r)}`); }, match: async (r) => c.get(abs(r)) };
    },
    keys: async () => [...guardados.keys()],
    delete: async (nome) => guardados.delete(nome),
  };
  const self = { addEventListener: (t, f) => { ouvintes[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, location: new URL('sw.js', base) };
  vm.runInNewContext(texto, { self, caches, fetch, URL, Request: class { constructor(url, o) { this.url = url; Object.assign(this, o); } } });
  const disparar = async (tipo, extra = {}) => { let p; ouvintes[tipo]({ ...extra, waitUntil: (x) => { p = x; }, respondWith: (x) => { p = x; } }); return p; };
  return { disparar, guardados, rede, base };
}
const ARQ = ['./', 'app.js', 'app.css'];

test('depois da primeira visita, abre sem internet', async () => {
  const guardados = new Map();
  await ligarSW(montarSW('a1', ARQ), { guardados }).disparar('install');
  const sw = ligarSW(montarSW('a1', ARQ), { guardados, internet: false });
  const abrir = (url, mode) => sw.disparar('fetch', { request: { url: sw.base + url, method: 'GET', mode } });
  assert.equal(await abrir('', 'navigate'), `guardado:${sw.base}`);
  assert.equal(await abrir('?origem=icone', 'navigate'), `guardado:${sw.base}`);
  assert.equal(await abrir('app.js', 'no-cors'), `guardado:${sw.base}app.js`);
  assert.deepEqual(sw.rede, []);
});

test('versão nova apaga só a própria versão velha', async () => {
  const guardados = new Map([['meu-prato-a1', new Map()], ['outro-site', new Map()]]);
  const sw = ligarSW(montarSW('b2', ARQ), { guardados });
  await sw.disparar('install');
  await sw.disparar('activate');
  assert.deepEqual([...guardados.keys()].sort(), ['meu-prato-b2', 'outro-site']);
});

test('não se mete com outros sites nem com envios', async () => {
  const sw = ligarSW(montarSW('a1', ARQ));
  assert.equal(await sw.disparar('fetch', { request: { url: 'https://exemplo.com/x', method: 'GET', mode: 'cors' } }), undefined);
  assert.equal(await sw.disparar('fetch', { request: { url: `${sw.base}app.js`, method: 'POST', mode: 'cors' } }), undefined);
});
