// Item = {id, nome, chave, fonte: 'taco'|'aproximado'|'meu'|'claude', por100g, unidade: {nome, plural, gramas}, qtd}
// Os valores por 100 g ficam no próprio item: o histórico não muda se a tabela mudar.
import { fmt } from './numeros.js';

export const MAX_GRAMAS = 3000;
const duasCasas = (n) => Math.round(n * 100) / 100;

export function criarItem(alimento, unidade, qtd) {
  const { nome, chave, fonte, por100g } = alimento;
  return { id: crypto.randomUUID(), nome, chave, fonte, por100g: { ...por100g }, unidade: { ...unidade }, qtd: duasCasas(Math.min(qtd, MAX_GRAMAS / unidade.gramas)) };
}

export const copiarItens = (itens, vezes = 1) => itens.map((i) => ({ ...i, id: crypto.randomUUID(), qtd: duasCasas(i.qtd * vezes) }));

export const gramasDo = (item) => item.qtd * item.unidade.gramas;

export function nutrientesDo(item) {
  const f = gramasDo(item) / 100;
  const { kcal, prot, carb, gord } = item.por100g;
  return { kcal: kcal * f, prot: prot * f, carb: carb * f, gord: gord * f };
}

export function somar(itens) {
  const total = { kcal: 0, prot: 0, carb: 0, gord: 0 };
  for (const item of itens) {
    const n = nutrientesDo(item);
    for (const k in total) total[k] += n[k];
  }
  return total;
}

// Passo de 10 g em gramas e de meia unidade nas medidas caseiras; nunca desce abaixo de um passo.
export function ajustar(item, dir) {
  const passo = item.unidade.nome === 'g' ? 10 : 0.5;
  const novo = item.qtd + dir * passo;
  const qtd = dir < 0 ? Math.max(Math.min(item.qtd, passo), novo) : Math.min(novo, MAX_GRAMAS / item.unidade.gramas);
  return { ...item, qtd: duasCasas(qtd) };
}

// Troca de medida mantendo mais ou menos os mesmos gramas.
export function trocarUnidade(item, unidade) {
  const gramas = gramasDo(item);
  const qtd = unidade.nome === 'g' ? Math.max(1, Math.round(gramas)) : Math.max(0.5, Math.round((gramas / unidade.gramas) * 2) / 2);
  return { ...item, unidade: { ...unidade }, qtd };
}

export function descreverQtd(item) {
  const gramas = `${fmt(gramasDo(item))} g`;
  if (item.unidade.nome === 'g') return gramas;
  return `${fmt(item.qtd, 2)} ${item.qtd < 2 ? item.unidade.nome : item.unidade.plural} (${gramas})`;
}
