// Ponto de partida para quem instala: comida comum, escrita como frase e lida pelo próprio leitor.
import { lerFrase } from './leitor.js';

const PADRAO = {
  cafe: [
    ['Pão com ovo', '1 pão francês, 2 ovos mexidos e 1 xícara de café com leite'],
    ['Pão com queijo', '1 pão francês, 2 fatias de queijo e 1 xícara de café com leite'],
    ['Iogurte com aveia', '1 pote de iogurte natural, 2 colheres de sopa de aveia e 1 banana'],
  ],
  almoco: [
    ['Arroz, feijão e frango', '1 escumadeira de arroz, 1 concha de feijão, 1 filé de frango e salada'],
    ['Arroz, feijão e bife', '1 escumadeira de arroz, 1 concha de feijão, 1 bife e salada'],
    ['Massa com carne moída', '2 pegadores de macarrão, 4 colheres de sopa de carne moída e salada'],
  ],
  lanches: [
    ['Fruta', '1 fruta'],
    ['Iogurte com fruta', '1 pote de iogurte natural e 1 fruta'],
    ['Sanduíche natural', '1 sanduíche natural'],
  ],
  jantar: [
    ['Omelete com salada', '1 omelete e salada'],
    ['Arroz, feijão e ovo', '1 escumadeira de arroz, 1 concha de feijão, 2 ovos e salada'],
    ['Sopa', '1 prato de sopa e 1 pão francês'],
  ],
  extras: [
    ['Pedaço de chocolate', '4 quadrados de chocolate'],
  ],
};

export function lerCardapio(texto, catalogo) {
  const duvidas = [];
  const cardapio = {};
  for (const [refeicao, opcoes] of Object.entries(texto)) {
    cardapio[refeicao] = opcoes.map(([nome, frase]) => {
      const r = lerFrase(frase, catalogo, { refeicao });
      duvidas.push(...r.naoAchei.map((n) => `${nome}: ${n.texto}`));
      return { id: crypto.randomUUID(), nome, itens: Object.values(r.refeicoes).flat(), usos: [] };
    });
  }
  return { cardapio, duvidas };
}
export const cardapioPadrao = (catalogo) => lerCardapio(PADRAO, catalogo);
