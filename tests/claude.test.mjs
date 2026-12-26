import test from 'node:test';
import assert from 'node:assert/strict';
import { conferirLigacao, lerItens, lerLigacao, perguntar } from '../src/lib/claude.js';
import * as E from '../src/lib/estado.js';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { exportar, importar } from '../src/lib/copia.js';
import { gramasDo, somar } from '../src/lib/itens.js';
import { lerFrase } from '../src/lib/leitor.js';

const HOJE = '2026-12-25';
const LIGACAO = { url: 'https://servidor.test', codigo: 'ABCD-EFGH-JKLM' };
const TORTA = { numero: 1, nome: 'Torta de limão', refeicao: 'lanches', medida: 'fatia', gramas: 120, quantidade: 2, kcal: 290, proteina: 4, carboidrato: 38, gordura: 14 };
const responde = (dados, status = 200) => async () => Response.json(dados, { status });

test('lê o endereço da ligação colado, com espaço ou quebra de linha em volta', () => {
  assert.deepEqual(lerLigacao(' https://servidor.test/#ABCD-EFGH-JKLM\n'), LIGACAO);
  assert.deepEqual(lerLigacao('http://localhost:8787/#ABCD-EFGH-JKLM'), { url: 'http://localhost:8787', codigo: 'ABCD-EFGH-JKLM' });
});

test('endereço sem código, sem https ou que não é endereço não serve', () => {
  for (const t of ['', 'oi', 'https://servidor.test/', 'https://servidor.test/#abc', 'http://servidor.test/#ABCD-EFGH-JKLM', 'javascript:alert(1)#ABCD-EFGH-JKLM']) assert.equal(lerLigacao(t), null, t);
});

test('item do Claude vira item do app com a medida e os valores dele', () => {
  const [r] = lerItens([TORTA]);
  assert.equal(r.numero, 1);
  assert.equal(r.refeicao, 'lanches');
  assert.equal(r.item.nome, 'Torta de limão');
  assert.equal(r.item.fonte, 'claude');
  assert.deepEqual(r.item.unidade, { nome: 'fatia', plural: 'fatias', gramas: 120 });
  assert.equal(r.item.qtd, 2);
  assert.equal(Math.round(somar([r.item]).kcal), 696);
});

test('medida em gramas ou ml fica em gramas', () => {
  for (const [medida, gramas, quantidade] of [['g', 1, 150], ['grama', 150, 1], ['gramas', 50, 3], ['ml', 1, 150]]) {
    const [{ item }] = lerItens([{ ...TORTA, medida, gramas, quantidade }]);
    assert.equal(item.unidade.nome, 'g');
    assert.equal(gramasDo(item), 150);
  }
});

test('valor impossível fica de fora, em vez de estragar o dia', () => {
  const ruins = [{ kcal: 5000 }, { kcal: -1 }, { kcal: '290' }, { gramas: 0 }, { quantidade: 0 }, { quantidade: 1000 }, { proteina: 130 }, { nome: '  ' }, { refeicao: 'ceia' }, { medida: '' }, { numero: 1.5 }];
  for (const r of ruins) assert.deepEqual(lerItens([{ ...TORTA, ...r }]), [], JSON.stringify(r));
  assert.equal(lerItens([null, TORTA, 'x']).length, 1);
  assert.deepEqual(lerItens(undefined), []);
});

test('perguntar manda o código no cabeçalho, nunca no endereço', async () => {
  let visto;
  await perguntar(LIGACAO, { texto: 'oi' }, { buscar: async (url, op) => { visto = { url, op }; return Response.json({ itens: [] }); } });
  assert.equal(visto.url, 'https://servidor.test/analisar');
  assert.equal(visto.op.headers.authorization, 'Bearer ABCD-EFGH-JKLM');
  assert.deepEqual(JSON.parse(visto.op.body), { texto: 'oi' });
});

test('falha vira um aviso para mostrar na tela', async () => {
  await assert.rejects(perguntar(LIGACAO, {}, { buscar: responde({ erro: 'Acabou o crédito.' }, 502) }), /^Error: Acabou o crédito\.$/);
  await assert.rejects(perguntar(LIGACAO, {}, { buscar: async () => new Response('<html>', { status: 500 }) }), /não conseguiu responder/);
  await assert.rejects(perguntar(LIGACAO, {}, { buscar: async () => { throw new TypeError('Load failed'); } }), /internet/);
  await assert.rejects(perguntar(LIGACAO, {}, { buscar: (_, { signal }) => new Promise((_, nao) => signal.addEventListener('abort', () => nao(signal.reason))), espera: 20 }), /demorou/);
});

test('conferir a ligação não faz pergunta nenhuma', async () => {
  let visto;
  await conferirLigacao(LIGACAO, { buscar: async (url, op) => { visto = [url, op.method ?? 'GET']; return Response.json({ ok: true }); } });
  assert.deepEqual(visto, ['https://servidor.test/ligacao', 'GET']);
  await assert.rejects(conferirLigacao(LIGACAO, { buscar: responde({ erro: 'Falta a chave.' }, 503) }), /Falta a chave/);
});

// ---- o que o app não conhece fica guardado até alguém responder
const frase = (texto, d = E.dadosVazios()) => E.aplicarFrase(d, lerFrase(texto, criarCatalogo({ meus: d.meus }), { refeicao: 'almoco' }), HOJE, texto);

test('o que não conhece fica nos dados, com a frase inteira, e não some ao fechar o app', () => {
  const d = frase('2 ovos e 1 xurumela');
  assert.equal(E.diaDe(d, HOJE).almoco.length, 1);
  const [duvida] = d.duvidas;
  assert.equal(duvida.texto, 'xurumela');
  assert.equal(duvida.dia, HOJE);
  assert.equal(duvida.refeicao, 'almoco');
  assert.equal(duvida.frase, '2 ovos e 1 xurumela');
  assert.ok(duvida.id);
  assert.equal(E.dispensar(d, duvida.id).duvidas.length, 0);
});

test('resposta do Claude entra na refeição, tira a dúvida e o app aprende', () => {
  let d = frase('1 fatia de xurumela');
  d = E.responderDuvidas(d, d.duvidas, lerItens([{ ...TORTA, nome: 'Bolo xurumela', refeicao: 'almoco', quantidade: 1 }]));
  assert.equal(d.duvidas.length, 0);
  assert.equal(Math.round(somar(E.diaDe(d, HOJE).almoco).kcal), 348);
  const catalogo = criarCatalogo({ meus: d.meus });
  const r = lerFrase('2 fatias de xurumela', catalogo, { refeicao: 'jantar' });
  assert.deepEqual(r.naoAchei, []);
  assert.equal(Math.round(somar(r.refeicoes.jantar).kcal), 696);
  assert.equal(r.refeicoes.jantar[0].fonte, 'claude');
});

test('aprende com o nome bem escrito quando é a mesma comida', () => {
  let d = frase('xurumelas doce');
  d = E.responderDuvidas(d, d.duvidas, lerItens([{ ...TORTA, nome: 'Xurumela de Doce' }]));
  assert.equal(d.meus[0].nome, 'Xurumela de Doce');
});

test('combo entra em partes e não é aprendido como uma comida só', () => {
  let d = frase('xurumela');
  d = E.responderDuvidas(d, d.duvidas, lerItens([TORTA, { ...TORTA, nome: 'Refrigerante', kcal: 42 }]));
  assert.equal(E.itensDoDia(E.diaDe(d, HOJE)).length, 2);
  assert.equal(d.meus.length, 0);
  assert.equal(d.duvidas.length, 0);
});

test('palavra vaga é anotada, mas não vira sempre a mesma comida', () => {
  let d = frase('tomei um shake');
  d = E.responderDuvidas(d, d.duvidas, lerItens([{ ...TORTA, nome: 'Shake de morango' }]));
  assert.equal(E.itensDoDia(E.diaDe(d, HOJE))[0].nome, 'Shake de morango');
  assert.equal(d.meus.length, 0);
});

test('resposta em gramas ensina a porção, não um grama', () => {
  let d = frase('xurumela');
  d = E.responderDuvidas(d, d.duvidas, lerItens([{ ...TORTA, medida: 'g', gramas: 1, quantidade: 150 }]));
  const r = lerFrase('xurumela', criarCatalogo({ meus: d.meus }), { refeicao: 'jantar' });
  assert.equal(gramasDo(r.refeicoes.jantar[0]), 150);
});

test('o que o Claude disse que não é comida volta a ser pergunta, uma vez só', () => {
  let d = frase('xurumela, zibeline');
  assert.equal(d.duvidas.length, 2);
  d = E.responderDuvidas(d, d.duvidas, lerItens([TORTA]));
  assert.deepEqual(d.duvidas.map((x) => [x.texto, x.semResposta]), [['zibeline', true]]);
});

test('resposta que chega depois de desfazer a frase não entra', () => {
  const antes = E.dadosVazios();
  const { duvidas } = frase('xurumela', antes);
  assert.equal(E.responderDuvidas(antes, duvidas, lerItens([TORTA])), antes);
});

test('a cópia guarda a origem do Claude, mas não leva a ligação', () => {
  let d = frase('xurumela');
  d = E.responderDuvidas(d, d.duvidas, lerItens([TORTA]));
  const volta = importar(exportar({ ...d, perfil: { sexo: 'm', idade: 30, alturaCm: 170, pesoMetaKg: 70, metaManual: null } }));
  assert.equal(E.itensDoDia(E.diaDe(volta, HOJE))[0].fonte, 'claude');
  assert.equal(volta.meus[0].fonte, 'claude');
  assert.doesNotMatch(exportar(d), /ABCD-EFGH|servidor\.test/);
});
