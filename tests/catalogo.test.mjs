import test from 'node:test';
import assert from 'node:assert/strict';
import { COMUNS } from '../src/dados/comuns.js';
import { TACO } from '../src/dados/taco.js';
import { criarCatalogo } from '../src/lib/catalogo.js';

test('todo alimento comum aponta para a TACO ou traz os próprios valores', () => {
  const nomes = new Set(TACO.map((l) => l[1]));
  const erros = COMUNS.filter((c) => (c.t ? !nomes.has(c.t) : !(c.x && c.m?.length === 4))).map((c) => c.t ?? c.n);
  assert.deepEqual(erros, []);
});

test('nenhum apelido serve a dois alimentos', () => {
  assert.deepEqual(criarCatalogo().repetidos, []);
});

test('os valores aproximados fecham com as calorias dos macros', () => {
  // 4 kcal por g de proteína e carboidrato, 9 por g de gordura; álcool e fibra explicam a sobra.
  const ALCOOL = new Set(['vinho', 'destilado', 'caipirinha']);
  const erros = COMUNS.filter((c) => c.x && !ALCOOL.has(c.x)).filter(({ m: [kcal, p, c, g] }) => {
    const conta = 4 * p + 4 * c + 9 * g;
    return Math.abs(conta - kcal) > Math.max(12, kcal * 0.12);
  }).map((c) => `${c.n}: ${c.m[0]} x ${4 * c.m[1] + 4 * c.m[2] + 9 * c.m[3]}`);
  assert.deepEqual(erros, []);
});

test('o alimento tem nome curto, valores e medidas caseiras', () => {
  const arroz = criarCatalogo().porApelido('arroz');
  assert.equal(arroz.nome, 'Arroz branco');
  assert.equal(arroz.por100g.kcal, 128);
  assert.deepEqual(arroz.unidades.map((u) => u.nome), ['escumadeira', 'colher de sopa', 'colher de servir', 'g']);
});

test('a busca acha por apelido, sem acento e no meio do nome, com os comuns primeiro', () => {
  const nomes = (termo) => criarCatalogo().buscar(termo).map((a) => a.nome);
  assert.equal(nomes('feijao')[0], 'Feijão carioca');
  assert.equal(nomes('aipim')[0], 'Aipim cozido');
  assert.ok(nomes('tofu').some((n) => /tofu/i.test(n)));
  assert.deepEqual(nomes('zzz'), []);
});

test('alimento aprendido entra na busca e nos apelidos', () => {
  const c = criarCatalogo({ meus: [{ chave: 'm:1', nome: 'Pão da vó', por100g: { kcal: 300, prot: 8, carb: 50, gord: 7 }, unidades: [{ nome: 'unidade', gramas: 100 }] }] });
  assert.equal(c.porApelido('pão da vó').chave, 'm:1');
  assert.equal(c.buscar('vó')[0].chave, 'm:1');
});

test('o nome curto também é entendido na frase', () => {
  const c = criarCatalogo();
  const erros = COMUNS.filter((x) => c.porApelido(x.n)?.nome !== x.n).map((x) => `${x.n} → ${c.porApelido(x.n)?.nome}`);
  assert.deepEqual(erros, []);
});

test('erro de digitação sugere o alimento parecido', () => {
  const nomes = (t) => criarCatalogo().parecidos(t).map((a) => a.nome);
  assert.equal(nomes('arros')[0], 'Arroz branco');
  assert.equal(nomes('mussarella')[0], 'Queijo mussarela');
  assert.equal(nomes('brocoles')[0], 'Brócolis');
  assert.ok(nomes('torta de limão').includes('Torta salgada'));
  assert.deepEqual(nomes('xyzwk'), []);
  assert.ok(nomes('pao').length <= 3);
  assert.deepEqual(nomes('domingo'), []);
});
