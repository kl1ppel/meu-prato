// A versão que mora no Claude: dados no banco da página e respostas pela assinatura da pessoa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarGuardaNuvem } from '../src/claude/guarda.js';
import { ligarClaude } from '../src/claude/ligacao.js';
import { perguntar } from '../src/lib/claude.js';
import { dadosVazios, diaDe, mudarDia, registrarPeso } from '../src/lib/estado.js';
import { paginaDoClaude, temas } from '../scripts/claude.mjs';

const espera = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });
const congelar = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(congelar); Object.freeze(x); } return x; };
const aoContrario = (x) => (Array.isArray(x) ? x.map(aoContrario) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, aoContrario(v)])) : x);

// Um banco de mentira com o jeito do de verdade: devolve tudo congelado, com os campos em outra ordem, e avisa quem escuta.
function bancoFalso(inicial = {}, { mudo = false } = {}) {
  const docs = new Map(Object.entries(inicial));
  const ouvintes = [];
  const gravados = [];
  const falhas = [];
  const foto = (id, v) => ({ id, exists: v !== undefined, data: () => congelar(aoContrario(structuredClone(v))), metadata: { fromCache: false, hasPendingWrites: false } });
  const tudo = (col) => [...docs].filter(([p]) => p.startsWith(`${col}/`)).map(([p, v]) => foto(p.slice(col.length + 1), v));
  const avisar = (caminho, type, v) => {
    const [col, id] = caminho.split('/');
    for (const o of ouvintes) if (o.col === col) o.fn({ docs: tudo(col), docChanges: () => [{ type, doc: foto(id, v) }], metadata: { fromCache: false } });
  };
  const banco = {
    docs, gravados, falhas,
    deFora(caminho, v) { docs.set(caminho, v); avisar(caminho, 'modified', v); },
    abrir() { mudo = false; for (const o of ouvintes) o.fn({ docs: tudo(o.col), docChanges: () => tudo(o.col).map((doc) => ({ type: 'added', doc })), metadata: { fromCache: false } }); },
    collection: (col) => ({
      onSnapshot(fn) {
        ouvintes.push({ col, fn });
        queueMicrotask(() => {
          if (mudo) fn({ docs: [], docChanges: () => [], metadata: { fromCache: true } });
          else fn({ docs: tudo(col), docChanges: () => tudo(col).map((doc) => ({ type: 'added', doc })), metadata: { fromCache: false } });
        });
        return () => {};
      },
    }),
    doc: (caminho) => ({
      async set(v) { await espera(); if (falhas.length) throw falhas.shift(); gravados.push(caminho); docs.set(caminho, structuredClone(v)); avisar(caminho, 'modified', v); },
      async delete() { await espera(); gravados.push(`-${caminho}`); const v = docs.get(caminho); docs.delete(caminho); avisar(caminho, 'removed', v); },
    }),
  };
  return banco;
}
const abrir = (banco, op) => criarGuardaNuvem(async () => banco, { limite: 30, pausa: 1, ...op });

test('banco vazio começa vazio e não grava nada sozinho', async () => {
  const banco = bancoFalso();
  assert.deepEqual(await abrir(banco).carregar(), dadosVazios());
  assert.deepEqual(banco.gravados, []);
});

test('guarda na conta e lê de volta, um documento por dia', async () => {
  const banco = bancoFalso();
  const d = registrarPeso(mudarDia(mudarDia(dadosVazios(), '2026-11-30', { aguaMl: 250 }), '2026-12-01', { aguaMl: 500 }), '2026-12-01', 92);
  const guarda = abrir(banco);
  await guarda.carregar();
  await guarda.salvar(dadosVazios(), d);
  assert.deepEqual(banco.gravados.sort(), ['dados/pesos', 'dias/2026-11-30', 'dias/2026-12-01']);
  const lido = await abrir(banco).carregar();
  assert.deepEqual(lido, d);
  assert.equal(diaDe(mudarDia(lido, '2026-12-01', { aguaMl: 750 }), '2026-12-01').aguaMl, 750, 'o que veio do banco pode ser mudado');
});

test('sem resposta do banco dá erro, nunca um app vazio', async () => {
  const banco = bancoFalso({ 'dias/2026-12-01': mudarDia(dadosVazios(), '2026-12-01', { aguaMl: 500 }).meses['2026-12']['2026-12-01'] }, { mudo: true });
  const guarda = abrir(banco);
  await assert.rejects(guarda.carregar(), /internet/);
  banco.abrir();
  assert.equal(diaDe(await guarda.carregar(), '2026-12-01').aguaMl, 500, 'tentar de novo aproveita o que chegou');
});

test('fora do Claude avisa onde abrir', async () => {
  await assert.rejects(criarGuardaNuvem(async () => null).carregar(), /Claude/);
});

test('o que mudou em outro aparelho entra, e não é apagado por quem estava aberto', async () => {
  const banco = bancoFalso();
  const guarda = abrir(banco);
  let atual = await guarda.carregar();
  let vezes = 0;
  guarda.aoChegar((aplicar) => { const novo = aplicar(atual); if (novo !== atual) vezes++; atual = novo; });
  banco.deFora('dias/2026-12-02', mudarDia(dadosVazios(), '2026-12-02', { aguaMl: 300 }).meses['2026-12']['2026-12-02']);
  assert.equal(diaDe(atual, '2026-12-02').aguaMl, 300);
  assert.equal(vezes, 1);
  const depois = mudarDia(atual, '2026-12-01', { aguaMl: 500 });
  const antes = atual;
  atual = depois;
  await guarda.salvar(antes, depois);
  assert.deepEqual(banco.gravados, ['dias/2026-12-01']);
  assert.equal(vezes, 1, 'o eco da própria gravação não conta como mudança');
  assert.ok(banco.docs.has('dias/2026-12-02'));
});

test('gravação que falhou fica na fila e vai na próxima vez', async () => {
  const banco = bancoFalso();
  const guarda = abrir(banco);
  const vazio = await guarda.carregar();
  const d = mudarDia(vazio, '2026-12-01', { aguaMl: 500 });
  banco.falhas.push({ code: 'unavailable' });
  await guarda.salvar(vazio, d);
  assert.equal(banco.docs.get('dias/2026-12-01').aguaMl, 500, 'falha passageira tenta mais uma vez sozinha');
  const e = mudarDia(d, '2026-12-01', { aguaMl: 750 });
  banco.falhas.push({ code: 'revoked' });
  await assert.rejects(guarda.salvar(d, e));
  await guarda.salvar(e, e);
  assert.equal(banco.docs.get('dias/2026-12-01').aguaMl, 750);
});

test('trocar tudo por uma cópia apaga os dias que não estão nela', async () => {
  const banco = bancoFalso();
  const guarda = abrir(banco);
  const vazio = await guarda.carregar();
  const d = mudarDia(vazio, '2026-12-01', { aguaMl: 500 });
  await guarda.salvar(vazio, d);
  await guarda.salvar(d, vazio);
  assert.equal(banco.docs.has('dias/2026-12-01'), false);
});

const TORTA = { numero: 1, nome: 'Torta de limão', refeicao: 'lanches', medida: 'fatia', gramas: 120, quantidade: 1, kcal: 290, proteina: 4, carboidrato: 38, gordura: 14 };
function sampleFalso(resposta, { fotos = true } = {}) {
  const pedidos = [];
  const json = async (texto, op) => { pedidos.push({ texto, op }); if (resposta?.code) throw resposta; return resposta; };
  return Object.assign(async () => {}, { pedidos, json, limits: async () => (fotos ? { images: { maxCount: 5 } } : {}) });
}

test('pergunta pela assinatura e confere a resposta', async () => {
  const sample = sampleFalso({ itens: [TORTA, { ...TORTA, kcal: 'muito' }] });
  const ligacao = await ligarClaude(sample);
  const r = await perguntar(ligacao, { texto: 'torta de limão', refeicao: 'lanches', desconhecidos: [{ texto: 'torta de limão', qtd: 1 }] });
  assert.deepEqual(r.map((x) => [x.numero, x.item.nome, x.item.fonte]), [[1, 'Torta de limão', 'claude']]);
  const { texto, op } = sample.pedidos[0];
  for (const parte of ['1. torta de limão', 'Frase: torta de limão', 'Refeição informada: lanches', '"itens"', 'proteina']) assert.ok(texto.includes(parte), parte);
  assert.equal(op.images, undefined);
});

test('a foto vai como imagem, não como texto', async () => {
  const sample = sampleFalso({ itens: [{ ...TORTA, numero: 0 }] });
  const ligacao = await ligarClaude(sample);
  const foto = Buffer.from('foto de mentira').toString('base64');
  await perguntar(ligacao, { foto, texto: 'metade', refeicao: 'almoco' });
  const { texto, op } = sample.pedidos[0];
  assert.equal(op.images[0].type, 'image/jpeg');
  assert.equal(await op.images[0].text(), 'foto de mentira');
  assert.ok(texto.includes('Observação da pessoa: metade') && !texto.includes(foto));
});

test('sem o Claude o app segue, e sem fotos ele diz', async () => {
  assert.equal(await ligarClaude(null), null);
  assert.equal((await ligarClaude(sampleFalso({}, { fotos: false }))).fotos, false);
  assert.equal((await ligarClaude(sampleFalso({}))).fotos, true);
});

test('cada falha do Claude vira um aviso que a pessoa entende', async () => {
  for (const [erro, aviso] of [
    [{ code: 'rate_limited', reason: 'usage_limit' }, /limite/], [{ code: 'rate_limited' }, /ocupado/],
    [{ code: 'not_granted' }, /Permita/], [{ code: 'refused' }, /não aceitou/], [{ code: 'qualquer' }, /não conseguiu/],
  ]) {
    await assert.rejects(perguntar(await ligarClaude(sampleFalso(erro)), { texto: 'x', refeicao: 'almoco', desconhecidos: [{ texto: 'x', qtd: 1 }] }), aviso);
  }
});

test('a página do Claude segue o tema de lá e não fica embaixo da barra do iPhone', () => {
  const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
  const t = temas(css);
  assert.match(t, /:root\[data-theme=dark\]\s*{[^}]*color-scheme: dark;[^}]*--papel: #14130f/);
  assert.match(t, /:root\[data-theme=light\]\s*{[^}]*color-scheme: light;[^}]*--papel: #ffffff/);
  const html = paginaDoClaude(readFileSync(new URL('../src/index.html', import.meta.url), 'utf8'));
  assert.ok(!html.includes('viewport-fit'));
  assert.match(html, /<\/title>\s*<meta name="claude:search" content="[^"]{80,600}">/);
});
