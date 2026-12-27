// Mudanças nos dados, sem efeitos: cada função recebe os dados e devolve dados novos.
// dados = {perfil, pesos: [{data, kg}], cardapio: {refeicao: [{id, nome, itens, usos: [data]}]}, meus, porcoes,
//          lembrete: {ligado, hora}, meses: {'AAAA-MM': {'AAAA-MM-DD': Dia}},
//          duvidas: [{id, dia, refeicao, texto, qtd, emGramas?, frase, semResposta?}]} (o que o leitor não conheceu, até alguém responder)
import { REFEICOES, mesDe, somarDias } from './datas.js';
import { criarExercicio, somarExercicios } from './exercicio.js';
import { copiarItens, criarItem } from './itens.js';
import { ehVaga } from './leitor.js';
import { GRAMA, criarUnidade } from './medidas.js';
import { chaveDe } from './texto.js';

const porRefeicao = () => Object.fromEntries(REFEICOES.map((r) => [r.id, []]));
export const diaVazio = () => ({ ...porRefeicao(), aguaMl: 0, exercicioKcal: 0 });
const VAZIO = Object.freeze(diaVazio());

export const dadosVazios = () => ({
  perfil: null, pesos: [], cardapio: porRefeicao(), meus: [], porcoes: {}, lembrete: { ligado: false, hora: '21:00' }, meses: {}, duvidas: [],
});

export const diaDe = (dados, chave) => dados.meses[mesDe(chave)]?.[chave] ?? VAZIO;
export const itensDoDia = (dia) => REFEICOES.flatMap((r) => dia[r.id]);
export const refeicoesFeitas = (dia) => REFEICOES.filter((r) => dia[r.id].length).length;

export function pesoEm(dados, chave) {
  let kg = dados.pesos[0]?.kg ?? dados.perfil?.pesoMetaKg ?? 70;
  for (const p of dados.pesos) if (p.data <= chave) kg = p.kg;
  return kg;
}

function comDia(dados, chave, mudar) {
  const mes = mesDe(chave);
  return { ...dados, meses: { ...dados.meses, [mes]: { ...dados.meses[mes], [chave]: mudar(diaDe(dados, chave)) } } };
}

export const adicionar = (dados, chave, refeicao, itens) =>
  itens.length ? comDia(dados, chave, (d) => ({ ...d, [refeicao]: [...d[refeicao], ...itens] })) : dados;

const limitar = (n, max) => Math.min(max, Math.max(0, Math.round(Number(n) || 0)));
export const mudarDia = (dados, chave, { aguaMl, exercicioKcal }) => comDia(dados, chave, (d) => ({
  ...d,
  aguaMl: aguaMl === undefined ? d.aguaMl : limitar(aguaMl, 10000),
  exercicioKcal: exercicioKcal === undefined ? d.exercicioKcal : limitar(exercicioKcal, 5000),
}));

// ---- exercício: `exercicioKcal` é sempre a soma da lista. Dia de antes da lista só tem o número, e ele vira um item.
export const exerciciosDo = (dia) => dia.exercicios
  ?? (dia.exercicioKcal ? [{ id: 'anterior', nome: 'Exercício', minutos: null, kcal: dia.exercicioKcal, fonte: 'dito' }] : []);
const comExercicios = (dados, chave, mudar) => comDia(dados, chave, (d) => {
  const exercicios = mudar(exerciciosDo(d));
  return { ...d, exercicios, exercicioKcal: somarExercicios(exercicios) };
});
export const adicionarExercicios = (dados, chave, novos) => (novos.length ? comExercicios(dados, chave, (l) => [...l, ...novos]) : dados);
export const trocarExercicio = (dados, chave, ex) => comExercicios(dados, chave, (l) => l.map((x) => (x.id === ex.id ? ex : x)));
export const apagarExercicio = (dados, chave, id) => comExercicios(dados, chave, (l) => l.filter((x) => x.id !== id));

export function registrarPeso(dados, data, kg) {
  const outros = dados.pesos.filter((p) => p.data !== data);
  return { ...dados, pesos: [...outros, { data, kg: Math.round(kg * 10) / 10 }].sort((a, b) => a.data.localeCompare(b.data)) };
}
export const apagarPeso = (dados, data) => ({ ...dados, pesos: dados.pesos.filter((p) => p.data !== data) });

export const repetirDiaAnterior = (dados, chave, refeicao) =>
  adicionar(dados, chave, refeicao, copiarItens(diaDe(dados, somarDias(chave, -1))[refeicao]));

// O que o leitor entendeu, gravado de uma vez. `chave` é o dia aberto na tela.
export function aplicarFrase(dados, leitura, chave, frase = '') {
  const dia = somarDias(chave, leitura.dia);
  let d = dados;
  for (const [refeicao, itens] of Object.entries(leitura.refeicoes)) d = adicionar(d, dia, refeicao, itens);
  for (const refeicao of leitura.repetirOntem) d = repetirDiaAnterior(d, dia, refeicao);
  if (leitura.aguaMl) d = mudarDia(d, dia, { aguaMl: diaDe(d, dia).aguaMl + leitura.aguaMl });
  if (leitura.pesoKg) d = registrarPeso(d, dia, leitura.pesoKg);
  d = adicionarExercicios(d, dia, leitura.exercicios.map((x) => criarExercicio(x, pesoEm(d, dia))));
  if (leitura.naoAchei.length) d = { ...d, duvidas: [...d.duvidas, ...leitura.naoAchei.map((n) => ({ ...n, id: crypto.randomUUID(), dia, frase }))] };
  return d;
}

// Corrigir um item ensina a porção: da próxima vez, "arroz" sozinho já vem com ela.
export function trocarItem(dados, chave, refeicao, item) {
  const d = comDia(dados, chave, (x) => ({ ...x, [refeicao]: x[refeicao].map((i) => (i.id === item.id ? item : i)) }));
  return item.chave ? { ...d, porcoes: { ...d.porcoes, [item.chave]: { unidade: item.unidade, qtd: item.qtd } } } : d;
}
export const apagarItem = (dados, chave, refeicao, id) =>
  comDia(dados, chave, (d) => ({ ...d, [refeicao]: d[refeicao].filter((i) => i.id !== id) }));
export const moverItem = (dados, chave, de, para, id) => {
  const item = diaDe(dados, chave)[de].find((i) => i.id === id);
  return item && de !== para ? adicionar(apagarItem(dados, chave, de, id), chave, para, [item]) : dados;
};

const primeiraMaiuscula = (t) => t[0].toUpperCase() + t.slice(1);

const mesmoNome = (a, b) => chaveDe(a).join(' ') === chaveDe(b).join(' ');

// Põe um alimento em `meus`; com o mesmo nome, corrige o que já havia. Devolve [dados, alimento].
function guardarMeu(dados, nome, valores) {
  const antigo = dados.meus.find((m) => mesmoNome(m.nome, nome));
  const alimento = { chave: antigo?.chave ?? `m:${crypto.randomUUID()}`, nome: antigo?.nome ?? primeiraMaiuscula(nome.trim()), ...valores };
  return [{ ...dados, meus: antigo ? dados.meus.map((m) => (m === antigo ? alimento : m)) : [...dados.meus, alimento] }, alimento];
}

// "torta de limão" que o leitor não conhecia: vira alimento seu, por unidade, e entra na refeição.
// Pesada em gramas, `kcal` vale para 100 g; senão, para uma unidade.
export function aprender(dados, chave, { texto, qtd, refeicao, kcal, prot = 0, emGramas = false }) {
  const [d, alimento] = guardarMeu(dados, texto, { por100g: { kcal, prot, carb: 0, gord: 0 }, unidades: [{ nome: emGramas ? 'porção' : 'unidade', gramas: 100 }] });
  return adicionar(d, chave, refeicao, [criarItem({ ...alimento, fonte: 'meu' }, emGramas ? GRAMA : criarUnidade('unidade', 100), qtd)]);
}

export const dispensar = (dados, id) => ({ ...dados, duvidas: dados.duvidas.filter((x) => x.id !== id) });

// Respostas do Claude: [{numero, item}], com o número da dúvida na lista perguntada, a partir de 1.
// O que ficou sem resposta volta a ser pergunta para a pessoa.
export function responderDuvidas(dados, perguntadas, respostas) {
  let d = dados;
  perguntadas.forEach(({ id }, i) => {
    const duvida = d.duvidas.find((x) => x.id === id);
    if (!duvida) return; // resolvida à mão, ou a frase foi desfeita, enquanto o Claude pensava
    const itens = respostas.filter((r) => r.numero === i + 1).map((r) => r.item);
    if (!itens.length) {
      d = { ...d, duvidas: d.duvidas.map((x) => (x === duvida ? { ...x, semResposta: true } : x)) };
      return;
    }
    d = dispensar(d, id);
    // Combo ou palavra vaga ("shake", "marmita") muda a cada vez: anota sem aprender.
    if (itens.length === 1 && !ehVaga(duvida.texto)) {
      const [{ nome, por100g, unidade, fonte, qtd }] = itens;
      const porcao = unidade.nome === 'g' ? { nome: 'porção', gramas: qtd } : { nome: unidade.nome, gramas: unidade.gramas };
      let alimento;
      [d, alimento] = guardarMeu(d, mesmoNome(nome, duvida.texto) ? nome : duvida.texto, { por100g, unidades: [porcao], fonte });
      itens[0] = { ...itens[0], nome: alimento.nome, chave: alimento.chave };
    }
    d = adicionar(d, duvida.dia, duvida.refeicao, itens);
  });
  return d;
}
export const esquecer = (dados, chave) => ({ ...dados, meus: dados.meus.filter((m) => m.chave !== chave) });

// ---- cardápio
const comOpcoes = (dados, refeicao, mudar) => ({ ...dados, cardapio: { ...dados.cardapio, [refeicao]: mudar(dados.cardapio[refeicao]) } });
export const salvarOpcao = (dados, refeicao, nome, itens) =>
  comOpcoes(dados, refeicao, (l) => [...l, { id: crypto.randomUUID(), nome, itens: copiarItens(itens), usos: [] }]);
export const trocarOpcao = (dados, refeicao, opcao) => comOpcoes(dados, refeicao, (l) => l.map((o) => (o.id === opcao.id ? opcao : o)));
export const apagarOpcao = (dados, refeicao, id) => comOpcoes(dados, refeicao, (l) => l.filter((o) => o.id !== id));

export function comer(dados, chave, refeicao, id) {
  const opcao = dados.cardapio[refeicao].find((o) => o.id === id);
  if (!opcao) return dados;
  const d = adicionar(dados, chave, refeicao, copiarItens(opcao.itens));
  return trocarOpcao(d, refeicao, { ...opcao, usos: [...opcao.usos, chave].slice(-40) });
}

// A mais comida nos últimos 30 dias vem primeiro; empate, a mais recente; depois, a ordem do cardápio.
export function opcoesDe(dados, refeicao, hoje) {
  const desde = somarDias(hoje, -30);
  return dados.cardapio[refeicao]
    .map((o, ordem) => {
      const usos = o.usos.filter((u) => u >= desde && u <= hoje);
      return { o, ordem, vezes: usos.length, ultimo: usos.reduce((a, b) => (a > b ? a : b), '') };
    })
    .sort((a, b) => b.vezes - a.vezes || b.ultimo.localeCompare(a.ultimo) || a.ordem - b.ordem)
    .map(({ o }) => o);
}
