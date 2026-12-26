import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { lerFrase } from '../src/lib/leitor.js';
import { somar } from '../src/lib/itens.js';
import * as E from '../src/lib/estado.js';
import { calcularMeta, metaDoDia, proteinaIdeal } from '../src/lib/meta.js';
import { somarDias, refeicaoDaHora, chaveDia } from '../src/lib/datas.js';
import { exportar, importar } from '../src/lib/copia.js';
import { planejarLembretes } from '../src/lib/lembretes.js';
import { dataCurta } from '../src/lib/datas.js';
import { resumoDoPeriodo, sugestao } from '../src/lib/progresso.js';
import { cardapioPadrao } from '../src/lib/cardapio-padrao.js';

const HOJE = '2026-12-25';
const congelar = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(congelar); } return x; };
const itensDe = (frase) => lerFrase(frase, criarCatalogo(), { refeicao: 'almoco' }).refeicoes.almoco;
const perfil = { sexo: 'm', idade: 40, alturaCm: 180, pesoMetaKg: 82, metaManual: null };
const base = (extra = {}) => congelar({ ...E.dadosVazios(), perfil, pesos: [{ data: '2026-11-03', kg: 96 }], ...extra });
const nomes = (itens) => itens.map((i) => i.nome);

test('datas', () => {
  assert.equal(somarDias('2026-12-31', 1), '2027-01-01');
  assert.equal(chaveDia(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.deepEqual([9, 12, 16, 20].map((h) => refeicaoDaHora(new Date(2026, 0, 5, h))), ['cafe', 'almoco', 'lanches', 'jantar']);
});

test('meta calculada, meta fixa e proteína', () => {
  // 10×96 + 6,25×180 − 5×40 + 5 = 1890; ×1,2 = 2268; −500 = 1768
  assert.equal(calcularMeta({ ...perfil, pesoKg: 96 }).meta, 1768);
  assert.equal(metaDoDia(perfil, 96, 300), 2068); // o exercício soma na meta calculada
  assert.equal(metaDoDia({ ...perfil, metaManual: 2000 }, 96, 300), 2000); // a meta fixa não muda
  assert.equal(calcularMeta({ sexo: 'f', idade: 60, alturaCm: 150, pesoKg: 45 }).meta, 1200);
  assert.equal(proteinaIdeal(96, 82), 130);
});

test('a frase grava comida, água, peso e o dia certo', () => {
  const leitura = lerFrase('ontem almocei arroz e tomei 2 copos de água, pesei 93', criarCatalogo(), { refeicao: 'jantar' });
  const d = E.aplicarFrase(base(), leitura, HOJE);
  assert.deepEqual(nomes(E.diaDe(d, '2026-12-24').almoco), ['Arroz branco']);
  assert.equal(E.diaDe(d, '2026-12-24').aguaMl, 500);
  assert.deepEqual(E.diaDe(d, HOJE).almoco, []);
  assert.deepEqual(d.pesos.at(-1), { data: '2026-12-24', kg: 93 });
});

test('igual a ontem copia a refeição do dia anterior', () => {
  let d = E.adicionar(base(), '2026-12-24', 'almoco', itensDe('arroz e feijão'));
  d = E.aplicarFrase(congelar(d), lerFrase('almoço igual ontem', criarCatalogo(), {}), HOJE);
  assert.deepEqual(nomes(E.diaDe(d, HOJE).almoco), ['Arroz branco', 'Feijão carioca']);
  assert.notEqual(E.diaDe(d, HOJE).almoco[0].id, E.diaDe(d, '2026-12-24').almoco[0].id);
});

test('comer uma opção copia os itens e conta o uso', () => {
  const comOpcao = congelar(E.salvarOpcao(base(), 'cafe', 'Shake', itensDe('whey e leite')));
  const opcao = comOpcao.cardapio.cafe[0];
  const d = E.comer(comOpcao, HOJE, 'cafe', opcao.id);
  assert.deepEqual(nomes(E.diaDe(d, HOJE).cafe), ['Whey', 'Leite integral']);
  assert.deepEqual(d.cardapio.cafe[0].usos, [HOJE]);
});

test('a opção mais comida no último mês vem primeiro', () => {
  const o = (id, usos) => ({ id, nome: id, itens: [], usos });
  const d = base({ cardapio: { ...E.dadosVazios().cardapio, cafe: [o('a', []), o('b', ['2026-12-20', '2026-12-21']), o('c', ['2026-12-24']), o('velha', ['2026-01-01', '2026-01-02', '2026-01-03'])] } });
  assert.deepEqual(E.opcoesDe(d, 'cafe', HOJE).map((x) => x.id), ['b', 'c', 'a', 'velha']);
});

test('corrigir um item ensina a porção', () => {
  let d = congelar(E.adicionar(base(), HOJE, 'almoco', itensDe('arroz')));
  const item = E.diaDe(d, HOJE).almoco[0];
  d = E.trocarItem(d, HOJE, 'almoco', { ...item, qtd: 2 });
  assert.equal(E.diaDe(d, HOJE).almoco[0].qtd, 2);
  const cat = criarCatalogo(d);
  assert.equal(lerFrase('arroz', cat, {}).refeicoes.almoco[0].qtd, 2);
});

test('apagar e mover um item', () => {
  const d = congelar(E.adicionar(base(), HOJE, 'almoco', itensDe('arroz e feijão')));
  const [arroz] = E.diaDe(d, HOJE).almoco;
  assert.deepEqual(nomes(E.apagarItem(d, HOJE, 'almoco', arroz.id).meses['2026-12'][HOJE].almoco), ['Feijão carioca']);
  const m = E.moverItem(d, HOJE, 'almoco', 'jantar', arroz.id);
  assert.deepEqual([nomes(E.diaDe(m, HOJE).almoco), nomes(E.diaDe(m, HOJE).jantar)], [['Feijão carioca'], ['Arroz branco']]);
});

test('alimento desconhecido é aprendido com as calorias ditas', () => {
  let d = congelar(E.aprender(base(), HOJE, { texto: 'torta de limão', qtd: 2, refeicao: 'lanches', kcal: 300, prot: 4 }));
  const [item] = E.diaDe(d, HOJE).lanches;
  assert.equal(item.nome, 'Torta de limão');
  assert.equal(Math.round(somar([item]).kcal), 600);
  const de_novo = lerFrase('uma torta de limão', criarCatalogo(d), {}).refeicoes.almoco[0];
  assert.equal(Math.round(somar([de_novo]).kcal), 300);
  d = E.aprender(d, HOJE, { texto: 'Torta de Limão', qtd: 1, refeicao: 'lanches', kcal: 350 });
  assert.equal(d.meus.length, 1); // ensinar de novo corrige, não duplica
  assert.equal(d.meus[0].por100g.kcal, 350);
});

test('comida desconhecida pesada em gramas conta pelo peso, não por unidade', () => {
  for (const [frase, gramas] of [['200 g de xurumela', 200], ['200 xurumela', 200], ['meio quilo de xurumela', 500]]) {
    const { naoAchei: [n] } = lerFrase(frase, criarCatalogo(), {});
    assert.deepEqual([n.qtd, n.emGramas], [gramas, true], frase);
    const d = E.aprender(base(), HOJE, { ...n, refeicao: 'lanches', kcal: 300 });
    assert.equal(somar(E.diaDe(d, HOJE).lanches).kcal, gramas * 3, frase);
  }
});

test('água e exercício ficam entre zero e o máximo', () => {
  assert.equal(E.diaDe(E.mudarDia(base(), HOJE, { aguaMl: -50 }), HOJE).aguaMl, 0);
  assert.equal(E.diaDe(E.mudarDia(base(), HOJE, { aguaMl: 99999 }), HOJE).aguaMl, 10000);
  assert.equal(E.diaDe(E.mudarDia(base(), HOJE, { exercicioKcal: 246.4 }), HOJE).exercicioKcal, 246);
});

test('peso do mesmo dia substitui e a lista fica em ordem', () => {
  let d = E.registrarPeso(base(), HOJE, 92.04);
  d = E.registrarPeso(d, HOJE, 91.5);
  d = E.registrarPeso(d, '2026-12-01', 93);
  assert.deepEqual(d.pesos.map((p) => p.kg), [96, 93, 91.5]);
});

test('a cópia volta igual e recusa arquivo errado', () => {
  const d = E.adicionar(base(), HOJE, 'almoco', itensDe('arroz'));
  assert.deepEqual(importar(exportar(d)), d);
  assert.throws(() => importar('oi'), /não é uma cópia/);
  assert.throws(() => importar('{"app":"outro"}'), /não é uma cópia/);
});

test('cópia com item estragado perde só o item', () => {
  const d = E.adicionar(base(), HOJE, 'almoco', itensDe('arroz e feijão'));
  const bruto = JSON.parse(exportar(d));
  bruto.dados.meses['2026-12'][HOJE].almoco[0].qtd = '<b>x</b>';
  bruto.dados.meses['2026-12'][HOJE].jantar = 'nada';
  const volta = importar(JSON.stringify(bruto));
  assert.deepEqual(nomes(E.diaDe(volta, HOJE).almoco), ['Feijão carioca']);
  assert.deepEqual(E.diaDe(volta, HOJE).jantar, []);
});

test('lembrete: um por dia na próxima semana, sem hoje se o dia já está registrado', () => {
  const agora = new Date(2026, 11, 25, 15, 0);
  const vazio = base({ lembrete: { ligado: true, hora: '21:00' } });
  const lista = planejarLembretes(vazio, agora);
  assert.equal(lista.length, 7);
  assert.equal(lista[0].quando.getTime(), new Date(2026, 11, 25, 21, 0).getTime());
  let cheio = vazio;
  for (const r of ['cafe', 'almoco', 'jantar']) cheio = E.adicionar(cheio, HOJE, r, itensDe('arroz'));
  assert.equal(planejarLembretes(cheio, agora)[0].quando.getDate(), 26);
  assert.equal(planejarLembretes(vazio, new Date(2026, 11, 25, 22, 0))[0].quando.getDate(), 26);
  assert.deepEqual(planejarLembretes(base(), agora), []);
});

test('resumo do período ignora dia sem registro e o dia de hoje na média', () => {
  let d = E.adicionar(base(), '2026-12-23', 'almoco', itensDe('1000 g de arroz')); // 1280 kcal
  d = E.adicionar(d, '2026-12-24', 'almoco', itensDe('500 g de arroz')); // 640
  d = E.adicionar(d, HOJE, 'almoco', itensDe('100 g de arroz'));
  const r = resumoDoPeriodo(d, HOJE, 14);
  assert.equal(r.dias.length, 14);
  assert.equal(r.dias.at(-1).data, HOJE);
  assert.equal(r.media, 960);
  assert.equal(r.registrados, 2);
  assert.equal(r.dentroDaMeta, 2);
});

test('sugestão: a opção que mais fecha a proteína sem passar das calorias', () => {
  let d = E.salvarOpcao(base(), 'lanches', 'Whey com leite', itensDe('1 scoop de whey e 200 ml de leite desnatado'));
  d = E.salvarOpcao(d, 'lanches', 'Xis', itensDe('1 xis'));
  d = E.salvarOpcao(d, 'lanches', 'Maçã', itensDe('1 maçã'));
  d = E.adicionar(d, HOJE, 'almoco', itensDe('900 g de arroz e 200 g de frango'));
  assert.equal(sugestao(d, HOJE).nome, 'Whey com leite');
  d = E.adicionar(d, HOJE, 'jantar', itensDe('1000 g de frango'));
  assert.equal(sugestao(d, HOJE), null);
});

test('o cardápio inicial é lido inteiro, sem nada desconhecido', () => {
  const { cardapio, duvidas } = cardapioPadrao(criarCatalogo());
  assert.deepEqual(duvidas, []);
  assert.ok(['cafe', 'almoco', 'lanches', 'jantar'].every((r) => cardapio[r].length >= 3));
  for (const o of Object.values(cardapio).flat()) {
    const { kcal } = somar(o.itens);
    assert.ok(kcal > 50 && kcal < 900, `${o.nome}: ${kcal}`);
  }
});

test('a sugestão só oferece refeição que ainda não passou nem foi registrada', () => {
  const opcao = (id, frase) => ({ id, nome: id, itens: itensDe(frase), vezes: 0 });
  const cardapio = { cafe: [opcao('omelete', '3 ovos')], almoco: [opcao('frango', '200 g de frango')], lanches: [], jantar: [opcao('atum', '1 lata de atum')], extras: [opcao('whey', '1 scoop de whey')] };
  const d = base({ cardapio });
  assert.equal(sugestao(d, HOJE, 'cafe').id, 'frango');
  assert.notEqual(sugestao(d, HOJE, 'jantar').refeicao, 'almoco');
  const almocou = E.adicionar(d, HOJE, 'almoco', itensDe('1 escumadeira de arroz'));
  assert.notEqual(sugestao(almocou, HOJE, 'cafe').id, 'frango');
  const jantou = E.adicionar(almocou, HOJE, 'jantar', itensDe('1 escumadeira de arroz'));
  assert.equal(sugestao(jantou, HOJE, 'jantar').id, 'whey');
});

test('data curta não termina em ponto, para caber no meio da frase', () => {
  assert.equal(dataCurta('2026-11-02'), '2 de nov');
});
