export const REFEICOES = [
  { id: 'cafe', nome: 'Café da manhã', artigo: 'no café da manhã' },
  { id: 'almoco', nome: 'Almoço', artigo: 'no almoço' },
  { id: 'lanches', nome: 'Lanches', artigo: 'nos lanches' },
  { id: 'jantar', nome: 'Jantar', artigo: 'no jantar' },
  { id: 'extras', nome: 'Extras', artigo: 'nos extras' }, // ceia, doce, besteira
];
export const refeicaoPorId = (id) => REFEICOES.find((r) => r.id === id);

// globalThis.__agoraTeste fixa o relógio nos testes de tela.
export const agora = () => (globalThis.__agoraTeste ? new Date(globalThis.__agoraTeste) : new Date());

const dois = (n) => String(n).padStart(2, '0');
export const chaveDia = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const mesDe = (chave) => chave.slice(0, 7);

// Meio-dia: somar dias nunca cai na troca de horário.
export function dataDe(chave) {
  const [a, m, d] = chave.split('-').map(Number);
  return new Date(a, m - 1, d, 12);
}
export function somarDias(chave, n) {
  const d = dataDe(chave);
  d.setDate(d.getDate() + n);
  return chaveDia(d);
}

export function refeicaoDaHora(d) {
  const minutos = d.getHours() * 60 + d.getMinutes();
  if (minutos < 4 * 60) return 'extras';
  if (minutos < 10 * 60 + 30) return 'cafe';
  if (minutos < 15 * 60) return 'almoco';
  if (minutos < 18 * 60) return 'lanches';
  return minutos < 22 * 60 + 30 ? 'jantar' : 'extras';
}

const formato = (op) => {
  const f = new Intl.DateTimeFormat('pt-BR', op);
  return (chave) => f.format(dataDe(chave));
};
const semana = formato({ weekday: 'long' });
const curta = formato({ day: 'numeric', month: 'short' });
export const dataCurta = (chave) => curta(chave).replace(/\./g, '');
export const dataMedia = formato({ day: 'numeric', month: 'long' });
export const letraSemana = formato({ weekday: 'narrow' });

export function nomeDia(chave, hoje) {
  if (chave === hoje) return 'Hoje';
  if (chave === somarDias(hoje, -1)) return 'Ontem';
  const s = semana(chave);
  return s[0].toUpperCase() + s.slice(1);
}
