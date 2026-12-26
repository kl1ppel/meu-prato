import { REFEICOES, somarDias } from './datas.js';
import { diaDe, itensDoDia, pesoEm } from './estado.js';
import { somar } from './itens.js';
import { metaDoDia, proteinaIdeal } from './meta.js';

export function contasDoDia(dados, chave) {
  const dia = diaDe(dados, chave);
  const itens = itensDoDia(dia);
  const total = somar(itens);
  const peso = pesoEm(dados, chave);
  const meta = metaDoDia(dados.perfil, peso, dia.exercicioKcal);
  return { data: chave, total, meta, resta: Math.round(meta - total.kcal), proteina: proteinaIdeal(peso, dados.perfil.pesoMetaKg), registrado: itens.length > 0 };
}

// Hoje ainda não acabou e dia sem registro não é dia sem comer: os dois ficam fora da média.
export function resumoDoPeriodo(dados, hoje, quantos) {
  const dias = Array.from({ length: quantos }, (_, i) => contasDoDia(dados, somarDias(hoje, i + 1 - quantos)));
  const fechados = dias.filter((d) => d.registrado && d.data !== hoje);
  return {
    dias,
    registrados: fechados.length,
    dentroDaMeta: fechados.filter((d) => d.resta >= 0).length,
    media: fechados.length ? Math.round(fechados.reduce((s, d) => s + d.total.kcal, 0) / fechados.length) : null,
  };
}

// Do cardápio, o que mais aproxima da proteína do dia sem passar das calorias que restam.
// Só olha as refeições ainda vazias, de `aPartirDe` em diante; os extras valem sempre.
export function sugestao(dados, chave, aPartirDe = 'cafe') {
  const { total, resta, proteina } = contasDoDia(dados, chave);
  const falta = proteina - total.prot;
  if (falta < 10 || resta < 80) return null;
  const dia = diaDe(dados, chave);
  const inicio = REFEICOES.findIndex((r) => r.id === aPartirDe);
  let melhor = null;
  for (const [i, { id }] of REFEICOES.entries()) {
    if (id !== 'extras' && (i < inicio || dia[id].length)) continue;
    for (const o of dados.cardapio[id]) {
      const { kcal, prot } = somar(o.itens);
      if (kcal > resta || prot < 10) continue;
      const pontos = Math.min(prot, falta) - kcal / 100; // empate de proteína: a mais leve
      if (!melhor || pontos > melhor.pontos) melhor = { pontos, refeicao: id, id: o.id, nome: o.nome, kcal: Math.round(kcal), prot: Math.round(prot) };
    }
  }
  return melhor;
}
