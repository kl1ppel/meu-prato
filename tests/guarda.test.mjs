import test from 'node:test';
import assert from 'node:assert/strict';
import { criarGuarda } from '../src/lib/guarda.js';
import { dadosVazios, mudarDia, registrarPeso } from '../src/lib/estado.js';

function memoria(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  const gravadas = [];
  return {
    m, gravadas,
    get: async ({ key }) => ({ value: m.get(key) ?? null }),
    set: async ({ key, value }) => { gravadas.push(key); m.set(key, value); },
    remove: async ({ key }) => { m.delete(key); },
    keys: async () => ({ keys: [...m.keys()] }),
  };
}

test('sem nada guardado começa vazio', async () => {
  assert.deepEqual(await criarGuarda(memoria()).carregar(), dadosVazios());
});

test('guarda e lê de volta, mês por mês', async () => {
  const prefs = memoria();
  const antes = dadosVazios();
  const d = registrarPeso(mudarDia(mudarDia(antes, '2026-11-30', { aguaMl: 250 }), '2026-12-01', { aguaMl: 500 }), '2026-12-01', 92);
  await criarGuarda(prefs).salvar(antes, d);
  assert.deepEqual(await criarGuarda(prefs).carregar(), d);
  assert.ok(prefs.m.has('mp.mes.2026-11') && prefs.m.has('mp.mes.2026-12'));
});

test('só grava o que mudou', async () => {
  const prefs = memoria();
  const guarda = criarGuarda(prefs);
  const a = mudarDia(dadosVazios(), '2026-11-30', { aguaMl: 250 });
  await guarda.salvar(dadosVazios(), a);
  prefs.gravadas.length = 0;
  await guarda.salvar(a, mudarDia(a, '2026-12-01', { aguaMl: 500 }));
  assert.deepEqual(prefs.gravadas, ['mp.mes.2026-12']);
});

test('desfazer apaga o mês que deixou de existir', async () => {
  const prefs = memoria();
  const guarda = criarGuarda(prefs);
  const a = dadosVazios();
  const b = mudarDia(a, '2026-12-01', { aguaMl: 500 });
  await guarda.salvar(a, b);
  await guarda.salvar(b, a);
  assert.deepEqual(await guarda.carregar(), a);
});

test('gravações seguidas terminam na ordem certa', async () => {
  const prefs = memoria();
  let espera = 20;
  const lento = { ...prefs, set: async (x) => { const e = espera; espera = 0; await new Promise((r) => setTimeout(r, e)); return prefs.set(x); } };
  const guarda = criarGuarda(lento);
  const a = dadosVazios();
  const b = mudarDia(a, '2026-12-01', { aguaMl: 100 });
  const c = mudarDia(b, '2026-12-01', { aguaMl: 200 });
  await Promise.all([guarda.salvar(a, b), guarda.salvar(b, c)]);
  assert.equal((await guarda.carregar()).meses['2026-12']['2026-12-01'].aguaMl, 200);
});

test('dado ilegível avisa em vez de começar do zero por cima', async () => {
  await assert.rejects(criarGuarda(memoria({ 'mp.perfil': '{quebrado' })).carregar(), /perfil/);
});

test('o que falhou ao gravar vai junto na próxima vez', async () => {
  const prefs = memoria();
  let cheio = false;
  const guarda = criarGuarda({ ...prefs, set: async (x) => { if (cheio) throw new Error('cheio'); return prefs.set(x); } });
  const a = dadosVazios();
  const b = { ...a, lembrete: { ligado: true, hora: '20:00' } };
  const c = mudarDia(b, '2026-12-01', { aguaMl: 500 });
  cheio = true;
  await assert.rejects(guarda.salvar(a, b));
  cheio = false;
  await guarda.salvar(b, c);
  assert.deepEqual(await guarda.carregar(), c);
});
