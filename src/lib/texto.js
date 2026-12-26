// Tudo que compara palavras passa por aqui: sem acento, minúsculo e no singular.
export const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const palavras = (t) => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);

// Só precisa dar o mesmo resultado dos dois lados da comparação, não acertar a gramática.
export function singular(p) {
  if (p.length <= 3 || /^\d/.test(p)) return p;
  if (/(oes|aes)$/.test(p)) return p.slice(0, -3) + 'ao';
  if (/eis$/.test(p)) return p.slice(0, -3) + 'el';
  if (/ais$/.test(p)) return p.slice(0, -2) + 'l';
  if (/ns$/.test(p)) return p.slice(0, -2) + 'm';
  if (/[rz]es$/.test(p)) return p.slice(0, -2);
  if (/ses$/.test(p)) return p.slice(0, -2);
  if (/s$/.test(p)) return p.slice(0, -1);
  return p;
}

const LIGACAO = new Set(['de', 'do', 'da', 'dos', 'das', 'a', 'ao', 'o', 'em']);
export const ehLigacao = (p) => LIGACAO.has(p);

// Palavras que identificam um nome: "Pão de queijo" → ['pao', 'queijo'].
export const chaveDe = (nome) => palavras(nome).filter((p) => !ehLigacao(p)).map(singular);
