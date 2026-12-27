// Cópia dos dados num texto só. Ao restaurar, tudo que não tem o formato certo fica de fora.
import { REFEICOES } from './datas.js';
import { dadosVazios, diaVazio } from './estado.js';
import { MAX_KCAL, somarExercicios } from './exercicio.js';
import { criarUnidade } from './medidas.js';

const APP = 'meu-prato';
export const exportar = (dados) => JSON.stringify({ app: APP, versao: 1, exportadoEm: new Date().toISOString(), dados });

const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const lista = (x) => (Array.isArray(x) ? x : []);
const numero = (x, min, max) => (typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : null);
const texto = (x, max = 80) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : null);
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function valores(x) {
  const v = Object.fromEntries(['kcal', 'prot', 'carb', 'gord'].map((k) => [k, numero(objeto(x)[k], 0, 1000)]));
  return Object.values(v).includes(null) ? null : v;
}
function unidade(x) {
  const nome = texto(objeto(x).nome, 40);
  const gramas = numero(objeto(x).gramas, 0.1, 3000);
  return nome && gramas ? criarUnidade(nome, gramas) : null;
}
function item(x) {
  const o = objeto(x);
  const nome = texto(o.nome);
  const u = unidade(o.unidade);
  const por100g = valores(o.por100g);
  const qtd = numero(o.qtd, 0.01, 5000);
  if (!nome || !u || !por100g || !qtd) return null;
  return { id: texto(o.id) ?? crypto.randomUUID(), nome, chave: texto(o.chave), fonte: ['taco', 'meu', 'claude'].includes(o.fonte) ? o.fonte : 'aproximado', por100g, unidade: u, qtd };
}
const itens = (x) => lista(x).map(item).filter(Boolean);

function exercicio(x) {
  const o = objeto(x);
  const nome = texto(o.nome);
  const kcal = numero(o.kcal, 1, MAX_KCAL);
  const porMinuto = numero(o.porMinuto, 0.01, 200);
  if (!nome || !kcal) return null;
  const e = { id: texto(o.id) ?? crypto.randomUUID(), nome, minutos: numero(o.minutos, 1, 600), kcal };
  return o.fonte === 'estimado' && porMinuto && e.minutos ? { ...e, fonte: 'estimado', porMinuto } : { ...e, fonte: 'dito' };
}

function perfil(x) {
  const o = objeto(x);
  const p = {
    sexo: o.sexo === 'f' ? 'f' : 'm', idade: numero(o.idade, 10, 110), alturaCm: numero(o.alturaCm, 100, 230),
    pesoMetaKg: numero(o.pesoMetaKg, 30, 300), metaManual: numero(o.metaManual, 800, 6000),
  };
  return p.idade && p.alturaCm && p.pesoMetaKg ? p : null;
}

export function importar(entrada) {
  let bruto;
  try {
    bruto = JSON.parse(entrada);
  } catch {
    bruto = null;
  }
  if (bruto?.app !== APP || !bruto.dados) throw new Error('Esse arquivo não é uma cópia do Meu Prato.');
  const o = objeto(bruto.dados);
  const d = dadosVazios();
  d.perfil = perfil(o.perfil);
  d.pesos = lista(o.pesos).filter((p) => DATA.test(p?.data) && numero(p.kg, 30, 300)).map(({ data, kg }) => ({ data, kg }))
    .sort((a, b) => a.data.localeCompare(b.data));
  for (const { id } of REFEICOES) {
    d.cardapio[id] = lista(objeto(o.cardapio)[id])
      .map((op) => ({ id: texto(op?.id) ?? crypto.randomUUID(), nome: texto(op?.nome), itens: itens(op?.itens), usos: lista(op?.usos).filter((u) => DATA.test(u)) }))
      .filter((op) => op.nome && op.itens.length);
  }
  d.meus = lista(o.meus)
    .map((m) => ({ chave: texto(m?.chave), nome: texto(m?.nome), por100g: valores(m?.por100g), unidades: lista(m?.unidades).map(unidade).filter(Boolean).map(({ nome, gramas }) => ({ nome, gramas })), ...(m?.fonte === 'claude' && { fonte: 'claude' }) }))
    .filter((m) => /^m:/.test(m.chave ?? '') && m.nome && m.por100g && m.unidades.length);
  for (const [chave, p] of Object.entries(objeto(o.porcoes))) {
    const u = unidade(p?.unidade);
    const qtd = numero(p?.qtd, 0.01, 5000);
    if (/^[txm]:?[\w-]+$/.test(chave) && u && qtd) d.porcoes[chave] = { unidade: u, qtd };
  }
  const l = objeto(o.lembrete);
  if (/^\d{2}:\d{2}$/.test(l.hora)) d.lembrete = { ligado: l.ligado === true, hora: l.hora };
  for (const dias of Object.values(objeto(o.meses))) {
    for (const [data, bd] of Object.entries(objeto(dias))) {
      if (!DATA.test(data)) continue;
      const dia = diaVazio();
      for (const { id } of REFEICOES) dia[id] = itens(objeto(bd)[id]);
      dia.aguaMl = numero(bd?.aguaMl, 0, 10000) ?? 0;
      dia.exercicioKcal = numero(bd?.exercicioKcal, 0, 5000) ?? 0;
      if (Array.isArray(bd?.exercicios)) {
        dia.exercicios = bd.exercicios.map(exercicio).filter(Boolean);
        dia.exercicioKcal = somarExercicios(dia.exercicios);
      }
      (d.meses[data.slice(0, 7)] ??= {})[data] = dia;
    }
  }
  return d;
}
