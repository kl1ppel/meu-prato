export const GRAMA = { nome: 'g', plural: 'g', gramas: 1 };

// Só a primeira palavra vai para o plural: "colher de sopa" → "colheres de sopa". Abreviações (g, ml) não mudam.
export function pluralizar(nome) {
  if (/^[a-z]{1,2}$/.test(nome)) return nome;
  const [primeira, ...resto] = nome.split(' ');
  let plural;
  if (primeira.endsWith('ão')) plural = primeira.slice(0, -2) + 'ões';
  else if (/[rsz]$/.test(primeira)) plural = primeira + 'es';
  else if (primeira.endsWith('l')) plural = primeira.slice(0, -1) + 'is';
  else plural = primeira + 's';
  return [plural, ...resto].join(' ');
}

export const criarUnidade = (nome, gramas) => ({ nome, plural: pluralizar(nome), gramas });
