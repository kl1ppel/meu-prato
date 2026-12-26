// O que se pede ao Claude, palavra por palavra. Serve ao servidor próprio e à página dentro do Claude.
export const IDS_REFEICOES = ['cafe', 'almoco', 'lanches', 'jantar', 'extras'];

export const INSTRUCOES = `Você preenche o diário de calorias de uma pessoa no Brasil. O que você responder é gravado direto, sem ninguém conferir. Por isso, estime sempre: na dúvida, escolha a porção e o preparo mais comuns.

Cada item é uma comida ou bebida:
- nome: como a pessoa chamaria, em português, sem quantidade. Exemplos: "Arroz branco", "Bife acebolado".
- refeicao: cafe (café da manhã), almoco, lanches, jantar ou extras (ceia, doce, besteira). Use a refeição informada, a não ser que a pessoa diga outra.
- medida: medida caseira no singular, como colher de servir, concha, fatia, filé, copo ou unidade.
- gramas: peso de uma medida, pronta para comer.
- quantidade: quantas medidas a pessoa comeu.
- kcal, proteina, carboidrato, gordura: em 100 g do alimento pronto, com o óleo do preparo. Siga a tabela TACO quando ela tiver o alimento, e o rótulo quando for produto de marca.`;

const PARA_FOTO = `Anote o que aparece na foto para ser comido ou bebido, com numero 0 em todos os itens. Separe o que está separado no prato (arroz, feijão, carne) e mantenha inteiro o que é um prato só (lasanha, pizza, sanduíche). Use o prato, os talheres e as mãos para calcular o tamanho. Se houver rótulo legível, use os valores dele. Se a observação citar comida que não aparece, anote também. Se não houver comida na foto nem na observação, devolva a lista vazia.`;

const PARA_FRASE = `O app leu a frase e já anotou o que conhece. Anote só os alimentos numerados abaixo, usando a frase para saber o tamanho e a quantidade. Em numero, repita o número da lista. Se um deles for um combo, use um item para cada parte, com o mesmo número. Se um deles não for comida nem bebida, deixe de fora.`;

const informada = (refeicao) => `Refeição informada: ${refeicao}.`;
export const textoDaFoto = ({ texto, refeicao }) => [PARA_FOTO, informada(refeicao), texto && `Observação da pessoa: ${texto}`].filter(Boolean).join('\n\n');
export const textoDaFrase = ({ texto, refeicao, desconhecidos }) =>
  [PARA_FRASE, informada(refeicao), `Frase: ${texto}`, desconhecidos.map((d, i) => `${i + 1}. ${d.texto.trim().slice(0, 120)}`).join('\n')].join('\n\n');
