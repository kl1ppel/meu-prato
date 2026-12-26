// Gera src/dados/taco.js a partir de fontes/taco-alimentos.csv
// (TACO 4ª edição, NEPA/UNICAMP 2011, via github.com/machine-learning-mocha/taco).
import { readFileSync, writeFileSync } from 'node:fs';

const CATEGORIAS = {
  'Cereais e derivados': 'cereais',
  'Verduras, hortaliças e derivados': 'verduras',
  'Frutas e derivados': 'frutas',
  'Gorduras e óleos': 'gorduras',
  'Pescados e frutos do mar': 'pescados',
  'Carnes e derivados': 'carnes',
  'Leite e derivados': 'leite',
  'Bebidas (alcoólicas e não alcoólicas)': 'bebidas',
  'Ovos e derivados': 'ovos',
  'Produtos açucarados': 'acucarados',
  'Miscelâneas': 'miscelanea',
  'Outros alimentos industrializados': 'industrializados',
  'Alimentos preparados': 'preparados',
  'Leguminosas e derivados': 'leguminosas',
  'Nozes e sementes': 'nozes',
};

// Sem kcal na TACO, mas são sal: 0 kcal de fato.
const SAL = new Set(['Sal, dietético', 'Sal, grosso']);

// Valores por 100 g para o que a TACO não traz (leite líquido sem dados, macarrão só cru).
const EXTRAS = [
  [9001, 'Leite, de vaca, integral (média de rótulos)', 'leite', 61, 3.0, 4.7, 3.1],
  [9002, 'Leite, de vaca, semidesnatado (média de rótulos)', 'leite', 45, 3.0, 4.7, 1.5],
  [9003, 'Leite, de vaca, desnatado (média de rótulos)', 'leite', 35, 3.1, 4.9, 0.1],
  [9004, 'Macarrão, trigo, cozido (USDA)', 'cereais', 158, 5.8, 30.9, 0.9],
];

function lerCsv(texto) {
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

// NA, vazio e traço viram 0; 1 casa decimal.
function numero(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0;
}

const [cabecalho, ...linhas] = lerCsv(readFileSync(new URL('../fontes/taco-alimentos.csv', import.meta.url), 'utf8'));
const col = (nome) => {
  const i = cabecalho.indexOf(nome);
  if (i < 0) throw new Error(`coluna ausente: ${nome}`);
  return i;
};
const c = {
  id: col('Número do Alimento'), categoria: col('Categoria do alimento'), nome: col('Descrição dos alimentos'),
  kcal: col('Energia..kcal.'), prot: col('Proteína..g.'), gord: col('Lipídeos..g.'), carb: col('Carboidrato..g.'),
};

const saida = [];
for (const l of linhas) {
  if (l.length < cabecalho.length) continue;
  // Tira espaços duplos e as notas de rodapé no fim do nome ("Cerveja, pilsen 2").
  const nome = l[c.nome].replace(/\s+/g, ' ').trim().replace(/ \d$/, '');
  const categoria = CATEGORIAS[l[c.categoria]];
  if (!categoria) throw new Error(`categoria desconhecida: ${l[c.categoria]}`);
  const semKcal = !Number.isFinite(Number(l[c.kcal])) || l[c.kcal] === '';
  if (semKcal && !SAL.has(nome)) continue;
  saida.push([Number(l[c.id]), nome, categoria, numero(l[c.kcal]), numero(l[c.prot]), numero(l[c.carb]), numero(l[c.gord])]);
}
saida.push(...EXTRAS);

const js = `// Gerado por scripts/build-taco.mjs a partir de fontes/taco-alimentos.csv. Não edite à mão.
// [id, nome, categoria, kcal, prot, carb, gord] por 100 g
export const TACO = [
${saida.map((r) => JSON.stringify(r)).join(',\n')}
];
`;
writeFileSync(new URL('../src/dados/taco.js', import.meta.url), js);
console.log(`${saida.length} alimentos gravados em src/dados/taco.js`);
