// Exercício dito na mesma frase da comida: o que foi feito, por quanto tempo e quanto gastou.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { lerFrase } from '../src/lib/leitor.js';
import { criarExercicio, mudarExercicio } from '../src/lib/exercicio.js';
import * as E from '../src/lib/estado.js';
import { exportar, importar } from '../src/lib/copia.js';
import { contasDoDia } from '../src/lib/progresso.js';

const HOJE = '2026-12-25';
const catalogo = criarCatalogo();
const KG = 90;
const congelar = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(congelar); } return x; };
const base = (perfil = {}) => congelar({ ...E.dadosVazios(), perfil: { sexo: 'm', idade: 40, alturaCm: 180, pesoMetaKg: 82, metaManual: 2000, ...perfil }, pesos: [{ data: '2026-11-03', kg: KG }] });
const anotar = (d, frase) => E.aplicarFrase(d, lerFrase(frase, catalogo, { refeicao: 'almoco' }), HOJE, frase);

// 'Caminhada 40 min 168 kcal', com a comida e o que não foi entendido ao lado.
function ler(frase) {
  const r = lerFrase(frase, catalogo, { refeicao: 'almoco' });
  return {
    fez: r.exercicios.map((x) => criarExercicio(x, KG)).map((x) => `${x.nome}${x.minutos ? ` ${x.minutos} min` : ''} ${x.kcal} kcal${x.fonte === 'dito' ? ' dito' : ''}`),
    comeu: Object.values(r.refeicoes).flat().map((i) => i.nome),
    duvidas: r.naoAchei.map((n) => n.texto),
  };
}
const so = (...fez) => ({ fez, comeu: [], duvidas: [] });

test('exercício com tempo: gasto acima do repouso, pelo peso', () => {
  // caminhada: 3,8 MET, menos 1 do repouso, × 90 kg × 40/60 h
  assert.deepEqual(ler('caminhei 40 min'), so('Caminhada 40 min 168 kcal'));
  assert.deepEqual(ler('musculação 1 hora'), so('Musculação 60 min 225 kcal'));
});

test('jeitos de dizer o tempo', () => {
  for (const frase of ['corri 90 min', 'corri 1h30', 'corri 1h30min', 'corri 1 h 30', 'corri 1 hora e meia', 'corri uma hora e meia', 'corri 1 hora e 30 minutos', 'corri 1,5 hora', 'corrida: 90 minutos', 'corrida (90 min)', 'corrida, 90 min', '1 hora e meia de corrida', '90 min correndo', '90min de corrida']) {
    assert.deepEqual(ler(frase), so('Corrida 90 min 1013 kcal'), frase);
  }
  assert.deepEqual(ler('meia hora de bike'), so('Bicicleta 30 min 270 kcal'));
});

test('distância e passos viram tempo e gasto', () => {
  assert.deepEqual(ler('corri 5 km'), so('Corrida 36 min 402 kcal'));
  assert.deepEqual(ler('caminhei 5 km'), so('Caminhada 60 min 252 kcal'));
  assert.deepEqual(ler('dei 10 mil passos'), ler('andei 10.000 passos'));
  assert.deepEqual(ler('dei 10 mil passos'), so('Caminhada 84 min 353 kcal'));
  // com os dois, a distância manda no gasto e o tempo é o dito
  assert.deepEqual(ler('corri 5 km em 30 min'), so('Corrida 30 min 402 kcal'));
});

test('as calorias ditas pelo relógio valem mais que a estimativa', () => {
  assert.deepEqual(ler('musculação 1 hora, 320 kcal'), so('Musculação 60 min 320 kcal dito'));
  assert.deepEqual(ler('musculação 1 hora (320 kcal)'), so('Musculação 60 min 320 kcal dito'));
  assert.deepEqual(ler('corri 30 min e gastei 310 calorias'), so('Corrida 30 min 310 kcal dito'));
  assert.deepEqual(ler('queimei 300 kcal na academia'), so('Academia 300 kcal dito'));
  assert.deepEqual(ler('exercício 250 kcal'), so('Exercício 250 kcal dito'));
});

test('sem tempo usa um treino comum, como a comida sem quantidade', () => {
  assert.deepEqual(ler('fui na academia'), so('Academia 60 min 225 kcal'));
  assert.deepEqual(ler('hoje corri no parque'), so('Corrida 30 min 338 kcal'));
  assert.deepEqual(ler('fui correr'), so('Corrida 30 min 338 kcal'));
  assert.deepEqual(ler('fiz treino de perna'), so('Musculação 60 min 225 kcal'));
});

test('mais de um exercício na frase', () => {
  const dois = so('Musculação 60 min 225 kcal', 'Bicicleta 20 min 180 kcal');
  assert.deepEqual(ler('musculação 1 hora e bike 20 min'), dois);
  assert.deepEqual(ler('1 hora de musculação e 20 minutos de bike'), dois);
  assert.deepEqual(ler('musculação 1 hora, 20 min de bike'), dois);
});

test('o exercício mais específico dá o nome, e uma sessão não conta duas vezes', () => {
  assert.deepEqual(ler('treino de natação 1 hora').fez, ['Natação 60 min 432 kcal']);
  assert.deepEqual(ler('corri na esteira 30 min').fez, ['Corrida 30 min 338 kcal']);
  assert.deepEqual(ler('corri 30 min na esteira').fez, ['Corrida 30 min 338 kcal']);
  assert.deepEqual(ler('joguei futebol por 1 hora').fez, ['Futebol 60 min 540 kcal']);
  assert.deepEqual(ler('joguei beach tennis 1 hora').fez, ['Beach tennis 60 min 450 kcal']);
  assert.deepEqual(ler('joguei peteca 40 min'), so('Peteca 40 min 240 kcal'));
});

test('comida e exercício na mesma frase, cada um no seu lugar', () => {
  assert.deepEqual(ler('café foi 2 ovos e 1 pão, caminhei 40 min e almocei arroz e feijão'),
    { fez: ['Caminhada 40 min 168 kcal'], comeu: ['Ovo cozido', 'Pão francês', 'Arroz branco', 'Feijão carioca'], duvidas: [] });
  assert.deepEqual(ler('corri 30 min tomei 1 whey'), { fez: ['Corrida 30 min 338 kcal'], comeu: ['Whey'], duvidas: [] });
  assert.deepEqual(ler('musculação 1 hora e 2 ovos'), { fez: ['Musculação 60 min 225 kcal'], comeu: ['Ovo cozido'], duvidas: [] });
  assert.deepEqual(ler('treinei whey e banana').comeu, ['Whey', 'Banana']);
  assert.deepEqual(ler('caminhei depois do almoço 30 min'), so('Caminhada 30 min 126 kcal'));
  assert.deepEqual(ler('corri de manhã 30 min'), so('Corrida 30 min 338 kcal'));
  assert.deepEqual(ler('caminhei com o cachorro 30 min'), so('Caminhada 30 min 126 kcal'));
  assert.deepEqual(ler('caminhei 40 min, 300 g de arroz'), { fez: ['Caminhada 40 min 168 kcal'], comeu: ['Arroz branco'], duvidas: [] });
});

test('músculo treinado não vira comida', () => {
  assert.deepEqual(ler('treino de peito e tríceps 1 hora'), so('Musculação 60 min 225 kcal'));
  assert.deepEqual(ler('peito de frango').fez, []);
  assert.deepEqual(ler('depois do treino de peito comi 2 ovos'), { fez: [], comeu: ['Ovo cozido'], duvidas: [] });
});

test('frases do dia a dia', () => {
  assert.deepEqual(ler('fiz 45 min de esteira e 20 de bike'), so('Esteira 45 min 257 kcal', 'Bicicleta 20 min 180 kcal'));
  assert.deepEqual(ler('esteira 30'), so('Esteira 30 min 171 kcal'));
  assert.deepEqual(ler('corri 5k em 28 minutos'), so('Corrida 28 min 402 kcal'));
  assert.deepEqual(ler('corrida 5,2km 31min 410kcal'), so('Corrida 31 min 410 kcal dito'));
  assert.deepEqual(ler('treino de pernas 1h 400kcal'), so('Musculação 60 min 400 kcal dito'));
  assert.deepEqual(ler('peito e tríceps 1 hora'), so('Musculação 60 min 225 kcal'));
  assert.deepEqual(ler('1 hora de costas e bíceps'), so('Musculação 60 min 225 kcal'));
  assert.deepEqual(ler('caminhei 30 min de manhã e 30 min à noite'), so('Caminhada 60 min 252 kcal'));
  assert.deepEqual(ler('musculação 1 hora\n320 kcal'), so('Musculação 60 min 320 kcal dito'));
  assert.deepEqual(ler('fiz 2 horas de faxina'), so('Faxina 120 min 414 kcal'));
  assert.deepEqual(ler('joguei 2 horas de futebol'), so('Futebol 120 min 1080 kcal'));
  assert.deepEqual(ler('peito de frango e arroz').comeu, ['Peito de frango grelhado', 'Arroz branco']);
});

test('comida nenhuma vira exercício', () => {
  for (const frase of ['100 de peito de frango', '20 de peito de frango', 'peito de frango 100', '2 peitos de frango', 'peito de frango 40 min no forno']) assert.deepEqual([ler(frase).fez, ler(frase).comeu], [[], ['Peito de frango grelhado']], frase);
  for (const nome of catalogo.lista.flatMap((a) => [a.nome, ...a.apelidos])) for (const frase of [nome, `1 ${nome}`, `100 g de ${nome}`, `100 de ${nome}`, `${nome} 100 g`]) assert.deepEqual(ler(frase).fez, [], frase);
});

test('citar o treino para falar da comida não conta exercício', () => {
  for (const frase of ['2 ovos pós treino', 'comi 2 ovos depois da academia', '2 ovos antes de correr', 'depois da corrida comi 2 ovos', 'comi 2 ovos na academia', '2 ovos pré-treino', 'pré treino: 2 ovos']) {
    assert.deepEqual(ler(frase), { fez: [], comeu: ['Ovo cozido'], duvidas: [] }, frase);
  }
  assert.deepEqual(ler('depois de 1 hora de academia comi 2 ovos').fez, ['Academia 60 min 225 kcal']);
});

test('o que não fez não conta', () => {
  assert.deepEqual(ler('não corri hoje'), so());
  assert.deepEqual(ler('não fui na academia, comi 2 ovos'), { fez: [], comeu: ['Ovo cozido'], duvidas: [] });
  assert.deepEqual(ler('vou caminhar 40 min'), so());
});

test('número absurdo não quebra o dia', () => {
  const [x] = lerFrase('corri 9999 min', catalogo, {}).exercicios.map((e) => criarExercicio(e, KG));
  assert.equal(x.minutos, 600);
  assert.ok(x.kcal <= 5000);
});

test('a frase grava o exercício no dia certo e soma o total', () => {
  let d = congelar(anotar(base(), 'caminhei 40 min'));
  d = congelar(anotar(d, 'musculação 1 hora, 320 kcal'));
  assert.deepEqual(E.exerciciosDo(E.diaDe(d, HOJE)).map((x) => x.nome), ['Caminhada', 'Musculação']);
  assert.equal(E.diaDe(d, HOJE).exercicioKcal, 488);
  const ontem = anotar(base(), 'ontem corri 30 min');
  assert.equal(E.diaDe(ontem, '2026-12-24').exercicioKcal, 338);
  assert.equal(E.diaDe(ontem, HOJE).exercicioKcal, 0);
});

test('meta fixa não muda com o exercício; a calculada soma, como antes', () => {
  assert.equal(contasDoDia(anotar(base(), 'caminhei 40 min'), HOJE).meta, 2000);
  const semMeta = base({ metaManual: null });
  assert.equal(contasDoDia(anotar(semMeta, 'caminhei 40 min'), HOJE).meta - contasDoDia(semMeta, HOJE).meta, 168);
});

test('dia antigo, só com o número, aparece como um exercício e não se perde', () => {
  const antigo = congelar(E.mudarDia(base(), HOJE, { exercicioKcal: 250 }));
  assert.deepEqual(E.exerciciosDo(E.diaDe(antigo, HOJE)).map((x) => [x.nome, x.minutos, x.kcal]), [['Exercício', null, 250]]);
  const d = anotar(antigo, 'caminhei 40 min');
  assert.equal(E.diaDe(d, HOJE).exercicioKcal, 250 + 168);
  assert.deepEqual(E.exerciciosDo(E.diaDe(base(), HOJE)), []);
});

test('corrigir e apagar', () => {
  const d = congelar(anotar(base(), 'caminhei 40 min e musculação 1 hora, 320 kcal'));
  const [caminhada, musculacao] = E.exerciciosDo(E.diaDe(d, HOJE));
  // mudar o tempo refaz a estimativa, mas não o número que veio do relógio
  assert.equal(mudarExercicio(caminhada, { minutos: 80 }).kcal, 336);
  assert.equal(mudarExercicio(musculacao, { minutos: 30 }).kcal, 320);
  const corrigido = mudarExercicio(caminhada, { kcal: 200 });
  assert.deepEqual([corrigido.kcal, corrigido.fonte, mudarExercicio(corrigido, { minutos: 80 }).kcal], [200, 'dito', 200]);
  assert.equal(E.diaDe(E.trocarExercicio(d, HOJE, corrigido), HOJE).exercicioKcal, 520);
  const sem = E.apagarExercicio(d, HOJE, caminhada.id);
  assert.deepEqual([E.exerciciosDo(E.diaDe(sem, HOJE)).length, E.diaDe(sem, HOJE).exercicioKcal], [1, 320]);
});

test('apagar o exercício de um dia antigo zera o dia', () => {
  const d = congelar(E.mudarDia(base(), HOJE, { exercicioKcal: 250 }));
  const [x] = E.exerciciosDo(E.diaDe(d, HOJE));
  const sem = E.apagarExercicio(d, HOJE, x.id);
  assert.deepEqual([E.exerciciosDo(E.diaDe(sem, HOJE)), E.diaDe(sem, HOJE).exercicioKcal], [[], 0]);
});

test('a cópia leva os exercícios e tira só o estragado', () => {
  const d = anotar(base(), 'caminhei 40 min e musculação 1 hora, 320 kcal');
  assert.deepEqual(importar(exportar(d)), d);
  const bruto = JSON.parse(exportar(d));
  bruto.dados.meses['2026-12'][HOJE].exercicios[0].kcal = '<b>x</b>';
  const dia = E.diaDe(importar(JSON.stringify(bruto)), HOJE);
  assert.deepEqual([dia.exercicios.map((x) => x.nome), dia.exercicioKcal], [['Musculação'], 320]);
  const antiga = E.mudarDia(base(), HOJE, { exercicioKcal: 250 });
  assert.deepEqual(importar(exportar(antiga)), antiga);
});
