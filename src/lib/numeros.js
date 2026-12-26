const formatos = new Map();

export function fmt(n, casas = 0) {
  if (!formatos.has(casas)) formatos.set(casas, new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas }));
  return formatos.get(casas).format(n);
}

// "−0,8 kg", "+1,3 kg"; null quando a diferença arredonda para zero.
export function fmtVariacao(kg) {
  const arredondado = Math.round(kg * 10) / 10;
  if (arredondado === 0) return null;
  return `${arredondado < 0 ? '−' : '+'}${fmt(Math.abs(arredondado), 1)} kg`;
}

// Aceita "72,5", "72.5" e "1.900" (ponto de milhar).
export function lerNumero(texto) {
  let s = String(texto ?? '').replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
