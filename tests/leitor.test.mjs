import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { lerFrase } from '../src/lib/leitor.js';

const catalogo = criarCatalogo();
// {almoco: ['Arroz branco 180 g']}: só as refeições que receberam algo.
function ler(texto, { refeicao = 'almoco', cat = catalogo } = {}) {
  const r = lerFrase(texto, cat, { refeicao });
  const saida = {};
  for (const [id, itens] of Object.entries(r.refeicoes)) {
    if (itens.length) saida[id] = itens.map((i) => `${i.nome} ${Math.round(i.qtd * i.unidade.gramas)} g`);
  }
  return { ...r, saida };
}
const itens = (texto, op) => ler(texto, op).saida;

test('quantidade, medida e alimento', () => {
  assert.deepEqual(itens('2 escumadeiras de arroz, 1 concha de feijão e 1 filé de frango'),
    { almoco: ['Arroz branco 180 g', 'Feijão carioca 100 g', 'Peito de frango grelhado 100 g'] });
});

test('número por extenso, meio e fração', () => {
  assert.deepEqual(itens('dois ovos'), { almoco: ['Ovo cozido 100 g'] });
  assert.deepEqual(itens('meia maçã'), { almoco: ['Maçã 65 g'] });
  assert.deepEqual(itens('uma concha e meia de feijão'), { almoco: ['Feijão carioca 150 g'] });
  assert.deepEqual(itens('1/2 pão francês'), { almoco: ['Pão francês 25 g'] });
  assert.deepEqual(itens('1,5 conchas de feijão'), { almoco: ['Feijão carioca 150 g'] });
});

test('gramas e mililitros, antes ou depois do nome', () => {
  assert.deepEqual(itens('150g de arroz'), { almoco: ['Arroz branco 150 g'] });
  assert.deepEqual(itens('arroz 150 g, feijão 120g'), { almoco: ['Arroz branco 150 g', 'Feijão carioca 120 g'] });
  assert.deepEqual(itens('frango grelhado (140 g)'), { almoco: ['Peito de frango grelhado 140 g'] });
  assert.deepEqual(itens('300 ml de leite desnatado'), { almoco: ['Leite desnatado 300 g'] });
});

test('sem quantidade usa uma porção comum', () => {
  assert.deepEqual(itens('arroz e feijão'), { almoco: ['Arroz branco 90 g', 'Feijão carioca 100 g'] });
});

test('um dia inteiro numa frase, separado por refeição', () => {
  assert.deepEqual(itens('café da manhã foi 3 ovos mexidos e 2 fatias de pão integral, almoço arroz e feijão, à tarde um pastel e jantei 2 fatias de pizza'), {
    cafe: ['Ovo mexido 165 g', 'Pão de forma integral 50 g'],
    almoco: ['Arroz branco 90 g', 'Feijão carioca 100 g'],
    lanches: ['Pastel frito 80 g'],
    jantar: ['Pizza de mussarela 220 g'],
  });
});

test('café é refeição ou bebida, conforme a frase', () => {
  assert.deepEqual(itens('café: 2 ovos'), { cafe: ['Ovo cozido 100 g'] });
  assert.deepEqual(itens('café foi 2 ovos'), { cafe: ['Ovo cozido 100 g'] });
  assert.deepEqual(itens('no café comi 2 ovos'), { cafe: ['Ovo cozido 100 g'] });
  assert.deepEqual(itens('café, pão francês'), { almoco: ['Café 50 g', 'Pão francês 50 g'] });
  assert.deepEqual(itens('1 xícara de café'), { almoco: ['Café 50 g'] });
  assert.deepEqual(itens('pão francês com café'), { almoco: ['Pão francês 50 g', 'Café 50 g'] });
  assert.deepEqual(itens('café com leite'), { almoco: ['Café com leite 200 g'] });
  assert.deepEqual(itens('de manhã café com leite e 1 pão francês'), { cafe: ['Café com leite 200 g', 'Pão francês 50 g'] });
});

test('nome composto ganha do nome curto', () => {
  assert.deepEqual(itens('pão de queijo'), { almoco: ['Pão de queijo 25 g'] });
  assert.deepEqual(itens('barra de proteína'), { almoco: ['Barra de proteína 45 g'] });
  assert.deepEqual(itens('arroz integral'), { almoco: ['Arroz integral 90 g'] });
  assert.deepEqual(itens('batata doce'), { almoco: ['Batata-doce cozida 80 g'] });
  assert.deepEqual(itens('pão com manteiga'), { almoco: ['Pão francês 50 g', 'Manteiga 5 g'] });
});

test('plural irregular', () => {
  assert.deepEqual(itens('2 pães franceses'), { almoco: ['Pão francês 100 g'] });
  assert.deepEqual(itens('2 pastéis'), { almoco: ['Pastel frito 160 g'] });
  assert.deepEqual(itens('3 colheres de sopa de aveia'), { almoco: ['Aveia 45 g'] });
});

test('medida abreviada ou incompleta', () => {
  assert.deepEqual(itens('3 c. sopa de aveia'), { almoco: ['Aveia 45 g'] });
  assert.deepEqual(itens('2 colheres de arroz'), { almoco: ['Arroz branco 50 g'] });
});

test('medida que o alimento não tem usa o peso comum dela', () => {
  assert.deepEqual(itens('1 xícara de arroz'), { almoco: ['Arroz branco 160 g'] });
});

test('tamanho muda a porção', () => {
  assert.deepEqual(itens('1 banana pequena'), { almoco: ['Banana 45 g'] });
  assert.deepEqual(itens('um filé grande de frango'), { almoco: ['Peito de frango grelhado 130 g'] });
  assert.deepEqual(itens('um pouco de arroz'), { almoco: ['Arroz branco 45 g'] });
  assert.deepEqual(itens('bastante arroz'), { almoco: ['Arroz branco 135 g'] });
});

test('água vai para a água, não para a comida', () => {
  const r = ler('almoço arroz e 2 copos de água');
  assert.deepEqual(r.saida, { almoco: ['Arroz branco 90 g'] });
  assert.equal(r.aguaMl, 500);
  assert.equal(ler('500 ml de água').aguaMl, 500);
  assert.equal(ler('1,5 litro de água').aguaMl, 1500);
  assert.equal(ler('arroz').aguaMl, 0);
});

test('peso do corpo', () => {
  assert.equal(ler('pesei 93,4').pesoKg, 93.4);
  assert.equal(ler('meu peso hoje 93.4 kg').pesoKg, 93.4);
  assert.deepEqual(ler('pesei 93,4 kg').saida, {});
  assert.equal(ler('pesei 5').pesoKg, null);
  assert.equal(ler('arroz').pesoKg, null);
});

test('ontem', () => {
  assert.equal(ler('ontem jantei pizza').dia, -1);
  assert.deepEqual(ler('ontem jantei pizza').saida, { jantar: ['Pizza de mussarela 110 g'] });
  assert.equal(ler('pizza').dia, 0);
});

test('o que não conhece volta para a pessoa, nunca some', () => {
  const r = ler('arroz, 2 xurumelas e feijão');
  assert.deepEqual(r.saida, { almoco: ['Arroz branco 90 g', 'Feijão carioca 100 g'] });
  assert.deepEqual(r.naoAchei, [{ texto: 'xurumelas', qtd: 2, refeicao: 'almoco' }]);
});

test('palavra solta em volta não atrapalha', () => {
  const r = ler('Hoje eu comi só 2 bananas, tava bem gostoso');
  assert.deepEqual(r.saida, { almoco: ['Banana 120 g'] });
  assert.deepEqual(r.naoAchei, []);
});

test('alimento raro cai na tabela completa', () => {
  assert.deepEqual(itens('100 g de vatapá'), { almoco: ['Vatapá 100 g'] });
  assert.deepEqual(itens('jaca'), { almoco: ['Jaca, crua 100 g'] });
});

test('jeito de preparo que não muda o alimento é ignorado', () => {
  const r = ler('feijão preto cozido e brócolis no vapor');
  assert.deepEqual(r.saida, { almoco: ['Feijão preto 100 g', 'Brócolis 60 g'] });
  assert.deepEqual(r.naoAchei, []);
});

const item = (chave, qtd, unidade = 'g') => {
  const a = catalogo.porChave(chave);
  return { ...a, id: 'i', fonte: a.fonte, unidade: a.unidades.find((u) => u.nome === unidade), qtd };
};
const arroz = catalogo.porApelido('arroz').chave;
const frango = catalogo.porApelido('frango').chave;
const whey = catalogo.porApelido('whey').chave;
const ovo = catalogo.porApelido('ovo').chave;
const comCardapio = criarCatalogo({
  cardapio: {
    cafe: [{ id: 'o1', nome: 'Shake', itens: [item(whey, 1, 'scoop')] }, { id: 'o2', nome: 'Ovos com pão', itens: [item(ovo, 3, 'unidade')] }],
    almoco: [{ id: 'o3', nome: 'Marmita arroz e frango', itens: [item(arroz, 150), item(frango, 140)] }],
  },
});

test('opção do cardápio pelo nome, inteiro ou em parte', () => {
  const marmita = ['Arroz branco 150 g', 'Peito de frango grelhado 140 g'];
  assert.deepEqual(itens('marmita arroz e frango', { cat: comCardapio }), { almoco: marmita });
  assert.deepEqual(itens('almoço marmita de frango', { cat: comCardapio }), { almoco: marmita });
  assert.deepEqual(itens('café foi o shake, almoço marmita', { cat: comCardapio }), { cafe: ['Whey 30 g'], almoco: marmita });
  assert.deepEqual(itens('2 shakes', { cat: comCardapio }), { almoco: ['Whey 60 g'] });
});

test('comida solta não puxa a opção do cardápio que começa igual', () => {
  assert.deepEqual(itens('2 ovos', { cat: comCardapio }), { almoco: ['Ovo cozido 100 g'] });
  assert.deepEqual(itens('ovos com pão', { cat: comCardapio }), { almoco: ['Ovo cozido 150 g'] });
});

test('porção aprendida vale quando a quantidade não é dita', () => {
  const cat = criarCatalogo({ porcoes: { [arroz]: { unidade: { nome: 'escumadeira', plural: 'escumadeiras', gramas: 90 }, qtd: 2 } } });
  assert.deepEqual(itens('arroz', { cat }), { almoco: ['Arroz branco 180 g'] });
  assert.deepEqual(itens('1 escumadeira de arroz', { cat }), { almoco: ['Arroz branco 90 g'] });
});

test('frase vazia não registra nada', () => {
  const r = ler('   ');
  assert.deepEqual(r.saida, {});
  assert.deepEqual(r.naoAchei, []);
});

test('refeição dita depois da comida', () => {
  assert.deepEqual(itens('comi pizza no jantar'), { jantar: ['Pizza de mussarela 110 g'] });
  assert.deepEqual(itens('arroz e feijão no almoço e pizza na janta', { refeicao: 'cafe' }),
    { almoco: ['Arroz branco 90 g', 'Feijão carioca 100 g'], jantar: ['Pizza de mussarela 110 g'] });
  assert.deepEqual(itens('pão com café de manhã, almoço arroz'),
    { cafe: ['Pão francês 50 g', 'Café 50 g'], almoco: ['Arroz branco 90 g'] });
});

test('comida antes da primeira refeição citada fica na refeição escolhida', () => {
  assert.deepEqual(itens('2 ovos, à tarde um pastel', { refeicao: 'cafe' }), { cafe: ['Ovo cozido 100 g'], lanches: ['Pastel frito 80 g'] });
});

test('prato desconhecido não vira só o ingrediente', () => {
  const r = ler('xurumela de frango');
  assert.deepEqual(r.saida, {});
  assert.deepEqual(r.naoAchei, [{ texto: 'xurumela de frango', qtd: 1, refeicao: 'almoco' }]);
});

test('"sem" tira o ingrediente', () => {
  const r = ler('1 xis sem maionese');
  assert.deepEqual(r.saida, { almoco: ['Xis 450 g'] });
  assert.deepEqual(r.naoAchei, []);
});

test('frases reais do app antigo', () => {
  assert.deepEqual(itens('1 fatia de bolo de chocolate, 1 fatia de pão de forma, 2 bananas nanicas e 2 fatias de queijo prato', { refeicao: 'cafe' }),
    { cafe: ['Bolo de chocolate 60 g', 'Pão de forma integral 25 g', 'Banana nanica 180 g', 'Queijo prato 30 g'] });
  assert.deepEqual(itens('2 pedaços de vazio, 4 polentas fritas e 4 colheres de arroz'),
    { almoco: ['Vazio 200 g', 'Polenta frita 100 g', 'Arroz branco 100 g'] });
  assert.deepEqual(itens('um pastel assado de frango e meio, 4 bis e 7 bolinhos de arroz', { refeicao: 'lanches' }),
    { lanches: ['Pastel assado 150 g', 'Wafer de chocolate 48 g', 'Bolinho de arroz 175 g'] });
});

test('opções do cardápio da vida real', () => {
  assert.deepEqual(itens('1 iogurte natural + 1 scoop de whey + 3 c. sopa de aveia + 1 fruta', { refeicao: 'cafe' }),
    { cafe: ['Iogurte natural 170 g', 'Whey 30 g', 'Aveia 45 g', 'Fruta 120 g'] });
  assert.deepEqual(itens('2 fatias de pão integral + 4 c. sopa de frango desfiado + 1 c. sopa de requeijão light + 1 fruta', { refeicao: 'cafe' }),
    { cafe: ['Pão de forma integral 50 g', 'Frango desfiado 100 g', 'Requeijão light 30 g', 'Fruta 120 g'] });
  assert.deepEqual(itens('1 scoop de whey + 300 ml de leite desnatado + 1 banana + 2 c. sopa de aveia', { refeicao: 'cafe' }),
    { cafe: ['Whey 30 g', 'Leite desnatado 300 g', 'Banana 60 g', 'Aveia 30 g'] });
});

test('meia dúzia e quantidade sozinha depois do nome', () => {
  assert.deepEqual(itens('meia dúzia de ovos'), { almoco: ['Ovo cozido 300 g'] });
  assert.deepEqual(itens('banana 2, maçã 1'), { almoco: ['Banana 120 g', 'Maçã 130 g'] });
});

test('números absurdos não quebram o dia', () => {
  assert.deepEqual(itens('9999999 g de arroz'), { almoco: ['Arroz branco 3000 g'] });
  assert.deepEqual(itens('0 ovos'), {});
});

test('número grande sem medida é em gramas', () => {
  assert.deepEqual(itens('200 gramas de frango desfiado e 100 de arroz'), { almoco: ['Frango desfiado 200 g', 'Arroz branco 100 g'] });
  assert.deepEqual(itens('12 morangos'), { almoco: ['Morango 144 g'] });
});

test('tamanho no plural e depois da medida', () => {
  assert.deepEqual(itens('3 coxinhas pequenas'), { almoco: ['Coxinha 60 g'] });
  assert.deepEqual(itens('frango 1 bife grande'), { almoco: ['Peito de frango grelhado 130 g'] });
});

test('pedaço e fatia são a mesma coisa quando o alimento só tem uma', () => {
  assert.deepEqual(itens('3 pedaços de pizza'), { almoco: ['Pizza de mussarela 330 g'] });
});

test('churrasco é a ocasião quando a carne é dita', () => {
  assert.deepEqual(itens('churrasco 300g de picanha e farofa'), { almoco: ['Picanha 300 g', 'Farofa 30 g'] });
  assert.deepEqual(itens('churrasco'), { almoco: ['Churrasco 250 g'] });
});

test('shake e marmita só viram dúvida quando nada mais foi dito', () => {
  assert.deepEqual(ler('bati um shake com whey, leite e banana').naoAchei, []);
  assert.deepEqual(ler('tomei um shake').naoAchei, [{ texto: 'shake', qtd: 1, refeicao: 'almoco' }]);
});

test('o que vem depois da refeição citada continua nela', () => {
  assert.deepEqual(itens('comi 3 fatias de pizza na janta e tomei 2 cervejas'), { jantar: ['Pizza de mussarela 330 g', 'Cerveja 700 g'] });
});

test('igual a ontem', () => {
  assert.deepEqual(ler('almoço igual ontem').repetirOntem, ['almoco']);
  assert.deepEqual(ler('café da manhã igual a ontem, almoço arroz').repetirOntem, ['cafe']);
  assert.deepEqual(ler('mesma coisa de ontem', { refeicao: 'jantar' }).repetirOntem, ['jantar']);
  assert.deepEqual(ler('almoço igual ontem').naoAchei, []);
  assert.equal(ler('almoço igual ontem').dia, 0);
  assert.deepEqual(ler('arroz').repetirOntem, []);
});

test('o que não comeu não entra', () => {
  assert.deepEqual(itens('não comi arroz, só feijão'), { almoco: ['Feijão carioca 100 g'] });
  assert.deepEqual(itens('não resisti e comi 3 brigadeiros'), { almoco: ['Brigadeiro 54 g'] });
});

test('peso depois do modo de preparo', () => {
  assert.deepEqual(itens('cenoura cozida 140 g'), { almoco: ['Cenoura 140 g'] });
  assert.equal(ler('água com gás 500ml').aguaMl, 500);
  assert.deepEqual(ler('água com gás 500ml').naoAchei, []);
});

test('a medida vale para o próximo alimento quando não é repetida', () => {
  assert.deepEqual(itens('1 colher de arroz e 2 de feijão'), { almoco: ['Arroz branco 25 g', 'Feijão carioca 50 g'] });
});

test('hambúrguer é o sanduíche', () => {
  assert.deepEqual(itens('um hambúrguer com batata palha'), { almoco: ['X-burger 200 g', 'Batata palha 30 g'] });
});

test('nome do cardápio que começa com palavra de medida', () => {
  const doDia = (frase) => criarCatalogo().porApelido(frase);
  const item = (a) => ({ id: a.chave, chave: a.chave, nome: a.nome, fonte: a.fonte, por100g: a.por100g, unidade: { nome: 'g', plural: 'g', gramas: 1 }, qtd: 100 });
  const cat = criarCatalogo({ cardapio: {
    almoco: [{ id: 'p', nome: 'Prato de domingo', itens: [item(doDia('arroz'))] }],
    jantar: [{ id: 't', nome: 'Tigela da noite', itens: [item(doDia('feijão'))] }],
  } });
  assert.deepEqual(itens('prato de domingo na janta', { cat }), { jantar: ['Arroz branco 100 g'] });
  assert.deepEqual(itens('1 prato de domingo', { cat }), { almoco: ['Arroz branco 100 g'] });
  assert.deepEqual(itens('1 prato de arroz', { cat }), { almoco: ['Arroz branco 300 g'] });
  assert.deepEqual(itens('uma tigela da noite', { cat }), { almoco: ['Feijão carioca 100 g'] });
});
