// Passa os dados do Cronograma alimentar (o app antigo, dentro do Claude) para uma cópia do Meu Prato.
// node scripts/importar-antigo.mjs <documentos.jsonl> <cardapio.json> <meta fixa ou 0> <saida.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { lerCardapio } from '../src/lib/cardapio-padrao.js';
import { exportar, importar } from '../src/lib/copia.js';
import * as E from '../src/lib/estado.js';
import { somar } from '../src/lib/itens.js';

const [, , docs, menu, meta, saida] = process.argv;
const antigos = new Map(readFileSync(docs, 'utf8').split('\n').filter((l) => l.trim().startsWith('{')).map((l) => JSON.parse(l)).filter((d) => d.id && d.data).map((d) => [d.id, d.data]));
const catalogo = criarCatalogo();
const { cardapio, duvidas } = lerCardapio(JSON.parse(readFileSync(menu, 'utf8')), catalogo);
if (duvidas.length) throw new Error(`cardápio com itens desconhecidos: ${duvidas.join('; ')}`);

const item = (i) => ({ ...i, chave: i.tacoId != null ? `t${i.tacoId}` : null, fonte: i.tacoId != null ? 'taco' : 'aproximado' });
const p = antigos.get('perfil');
let d = { ...E.dadosVazios(), cardapio, perfil: { sexo: p.sexo, idade: p.idade, alturaCm: p.alturaCm, pesoMetaKg: p.pesoMetaKg, metaManual: Number(meta) || p.metaManual } };
d.pesos = antigos.get('pesos')?.lista ?? [];
for (const [id, dia] of antigos) {
  const chave = id.match(/^dia-(\d{4}-\d{2}-\d{2})$/)?.[1];
  if (!chave) continue;
  for (const r of ['cafe', 'almoco', 'lanches', 'jantar']) d = E.adicionar(d, chave, r, (dia[r] ?? []).map(item));
  d = E.adicionar(d, chave, 'extras', (dia.besteiras ?? []).map(item));
  d = E.mudarDia(d, chave, { aguaMl: dia.aguaMl ?? 0, exercicioKcal: dia.exercicioKcal ?? 0 });
}
const limpo = importar(exportar(d));
writeFileSync(saida, exportar(limpo));
const conta = (o) => { const t = somar(o.itens); return `${Math.round(t.kcal)} kcal, ${Math.round(t.prot)} g prot`; };
for (const [r, l] of Object.entries(limpo.cardapio)) for (const o of l) console.log(`${r}: ${o.nome} = ${conta(o)}`);
console.log('dias:', Object.values(limpo.meses).flatMap((m) => Object.entries(m)).map(([k, x]) => `${k} ${Math.round(somar(E.itensDoDia(x)).kcal)} kcal`).join(' | '), '| pesos:', limpo.pesos.length, '| meta:', limpo.perfil.metaManual);
