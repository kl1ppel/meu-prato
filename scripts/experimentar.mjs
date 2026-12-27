// node scripts/experimentar.mjs "frase" ["outra frase"]: mostra como o leitor entende.
import { criarCatalogo } from '../src/lib/catalogo.js';
import { lerFrase } from '../src/lib/leitor.js';
import { nutrientesDo, gramasDo } from '../src/lib/itens.js';
import { criarExercicio } from '../src/lib/exercicio.js';
const c = criarCatalogo();
for (const f of process.argv.slice(2)) {
  const r = lerFrase(f, c, { refeicao: 'almoco' });
  console.log(`\n» ${f}`);
  for (const [k, v] of Object.entries(r.refeicoes)) if (v.length) console.log(`  ${k}: ` + v.map((i) => `${i.nome} ${Math.round(gramasDo(i))}g/${Math.round(nutrientesDo(i).kcal)}kcal`).join(' · '));
  if (r.naoAchei.length) console.log('  ?', r.naoAchei.map((n) => `${n.qtd}× ${n.texto} [${n.refeicao}]`).join(' · '));
  for (const x of r.exercicios.map((e) => criarExercicio(e, 80))) console.log(`  exercício: ${x.nome} ${x.minutos ?? '?'}min/${x.kcal}kcal (${x.fonte}, 80 kg)`);
  if (r.aguaMl) console.log('  água', r.aguaMl);
  if (r.pesoKg) console.log('  peso', r.pesoKg);
  if (r.dia) console.log('  dia', r.dia);
}
