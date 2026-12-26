import test from 'node:test';
import assert from 'node:assert/strict';
import servidor from '../servidor/worker.js';
import { claudeFalso, erro, mensagem } from './claude-falso.mjs';

const CODIGO = 'CODIGO-DE-TESTE';
const FOTO = Buffer.from('foto de mentira').toString('base64');
const TORTA = { numero: 1, nome: 'Torta de limão', refeicao: 'lanches', medida: 'fatia', gramas: 120, quantidade: 1, kcal: 290, proteina: 4, carboidrato: 38, gordura: 14 };

const pedir = (env, corpo, { codigo = CODIGO, caminho = '/analisar', method = 'POST' } = {}) => servidor.fetch(
  new Request(`https://servidor.test${caminho}`, { method, headers: codigo ? { authorization: `Bearer ${codigo}` } : {}, body: corpo && JSON.stringify(corpo) }),
  { CODIGO, ANTHROPIC_API_KEY: 'chave-de-mentira', ...env },
);

async function comClaude(t, responder) {
  const claude = await claudeFalso(responder);
  t.after(claude.fechar);
  return { claude, env: { CLAUDE_URL: claude.url } };
}

test('sem o código, ou com o código errado, nem chega no Claude', async (t) => {
  const { claude, env } = await comClaude(t, () => mensagem([]));
  for (const codigo of [null, 'errado', CODIGO.toLowerCase()]) {
    const r = await pedir(env, { texto: 'x', refeicao: 'almoco', desconhecidos: [{ texto: 'x', qtd: 1 }] }, { codigo });
    assert.equal(r.status, 401);
    assert.ok((await r.json()).erro);
  }
  assert.equal(claude.pedidos.length, 0);
});

test('servidor sem código guardado não deixa ninguém entrar', async () => {
  assert.equal((await pedir({ CODIGO: undefined }, null, { caminho: '/ligacao', method: 'GET', codigo: 'undefined' })).status, 401);
  assert.equal((await pedir({ CODIGO: '' }, null, { caminho: '/ligacao', method: 'GET', codigo: null })).status, 401);
});

test('a página do app, em outro endereço, pode chamar o servidor', async () => {
  const r = await servidor.fetch(new Request('https://servidor.test/analisar', { method: 'OPTIONS' }), {});
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.match(r.headers.get('access-control-allow-headers'), /authorization/i);
  assert.equal((await pedir({}, {}, { codigo: 'errado' })).headers.get('access-control-allow-origin'), '*');
});

test('testar a ligação não gasta nada e avisa quando falta a chave', async (t) => {
  const { claude, env } = await comClaude(t, () => mensagem([]));
  assert.equal((await pedir(env, null, { caminho: '/ligacao', method: 'GET' })).status, 200);
  const sem = await pedir({ ...env, ANTHROPIC_API_KEY: undefined }, null, { caminho: '/ligacao', method: 'GET' });
  assert.equal(sem.status, 503);
  assert.match((await sem.json()).erro, /chave/i);
  assert.equal(claude.pedidos.length, 0);
});

test('abrir o endereço no navegador explica onde colar', async () => {
  const r = await pedir({}, null, { caminho: '/', method: 'GET', codigo: null });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /Ajustes/);
});

test('foto: manda a imagem, a refeição e a observação, e devolve os itens', async (t) => {
  const { claude, env } = await comClaude(t, () => mensagem([TORTA]));
  const r = await pedir(env, { foto: FOTO, texto: 'o suco era sem açúcar', refeicao: 'jantar' });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { itens: [TORTA] });
  const { corpo, cabecalhos } = claude.pedidos[0];
  assert.equal(cabecalhos.authorization, 'Bearer chave-de-mentira');
  assert.equal(corpo.model, 'claude-opus-5-6');
  assert.equal(corpo.output_config.format.type, 'json_schema');
  const [imagem, texto] = corpo.messages[0].content;
  assert.deepEqual(imagem, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: FOTO } });
  assert.match(texto.text, /jantar/);
  assert.match(texto.text, /o suco era sem açúcar/);
});

test('frase: manda a frase inteira e numera só o que o app não conhece', async (t) => {
  const { claude, env } = await comClaude(t, () => mensagem([TORTA]));
  await pedir(env, { texto: 'almoço arroz, à tarde 1 fatia de torta de limão', refeicao: 'lanches', desconhecidos: [{ texto: 'torta de limão', qtd: 1 }, { texto: 'xis', qtd: 2 }] });
  const { content } = claude.pedidos[0].corpo.messages[0];
  assert.equal(content.length, 1);
  assert.match(content[0].text, /almoço arroz, à tarde 1 fatia/);
  assert.match(content[0].text, /1\. torta de limão/);
  assert.match(content[0].text, /2\. xis/);
});

test('pedido torto não vai ao Claude', async (t) => {
  const { claude, env } = await comClaude(t, () => mensagem([]));
  for (const corpo of [{}, { refeicao: 'almoco' }, { foto: 'não é foto!', refeicao: 'almoco' }, { foto: FOTO, refeicao: 'ceia de natal' }, { texto: 'x', refeicao: 'almoco', desconhecidos: [] },
    { texto: 'x', refeicao: 'almoco', desconhecidos: 'x' }, { foto: 'A'.repeat(5_000_004), refeicao: 'almoco' }]) assert.equal((await pedir(env, corpo)).status, 400);
  const solto = await servidor.fetch(new Request('https://servidor.test/analisar', { method: 'POST', headers: { authorization: `Bearer ${CODIGO}` }, body: '{' }), { CODIGO, ANTHROPIC_API_KEY: 'x' });
  assert.equal(solto.status, 400);
  assert.equal(claude.pedidos.length, 0);
});

test('resposta fora do formato: tenta mais uma vez e depois desiste', async (t) => {
  const torta = mensagem([], { stop_reason: 'schema_enforcement_failed', content: [] });
  const um = await comClaude(t, (_, n) => (n === 1 ? torta : mensagem([TORTA])));
  assert.deepEqual(await (await pedir(um.env, { foto: FOTO, refeicao: 'almoco' })).json(), { itens: [TORTA] });
  const dois = await comClaude(t, () => torta);
  assert.equal((await pedir(dois.env, { foto: FOTO, refeicao: 'almoco' })).status, 502);
  assert.equal(dois.claude.pedidos.length, 2);
});

test('recusa e resposta cortada viram erro, não refeição', async (t) => {
  for (const stop_reason of ['refusal', 'max_tokens']) {
    const { env } = await comClaude(t, () => mensagem([TORTA], { stop_reason }));
    const r = await pedir(env, { foto: FOTO, refeicao: 'almoco' });
    assert.equal(r.status, 502);
    assert.ok((await r.json()).erro);
  }
});

test('cada problema da conta tem um aviso que a pessoa entende, sem detalhe interno', async (t) => {
  for (const [status, tipo, aviso] of [[401, 'authentication_error', /chave/i], [402, 'billing_error', /crédito/i], [400, 'invalid_request_error', /não aceitou/i]]) {
    const { env } = await comClaude(t, () => erro(status, tipo));
    const r = await pedir(env, { foto: FOTO, refeicao: 'almoco' });
    assert.equal(r.status, 502);
    const { erro: texto } = await r.json();
    assert.match(texto, aviso);
    assert.doesNotMatch(texto, /detalhe interno|chave-de-mentira/);
  }
});
