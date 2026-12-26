// Gera uma cópia com dados inventados, para testar as telas: node scripts/exemplo.mjs <saida.json> <hoje AAAA-MM-DD>
import { writeFileSync } from 'node:fs';
import { criarCatalogo } from '../src/lib/catalogo.js';
import { cardapioPadrao } from '../src/lib/cardapio-padrao.js';
import { exportar } from '../src/lib/copia.js';
import { somarDias } from '../src/lib/datas.js';
import * as E from '../src/lib/estado.js';

const [, , saida, hoje] = process.argv;
let d = { ...E.dadosVazios(), perfil: { sexo: 'f', idade: 34, alturaCm: 165, pesoMetaKg: 64, metaManual: null }, cardapio: cardapioPadrao(criarCatalogo()).cardapio };
[78.4, 78, 77.1, 77.5, 76.2, 75.8].forEach((kg, i) => { d = E.registrarPeso(d, somarDias(hoje, -35 + i * 7), kg); });
for (let i = 1; i < 14; i++) {
  if (i === 5 || i === 9) continue; // dias sem registro
  const dia = somarDias(hoje, -i);
  for (const r of ['cafe', 'almoco', 'lanches', 'jantar']) d = E.comer(d, dia, r, d.cardapio[r][i % d.cardapio[r].length].id);
  if (i % 4 === 0) d = E.comer(d, dia, 'jantar', d.cardapio.jantar[0].id);
  d = E.mudarDia(d, dia, { aguaMl: 1500 + i * 100 });
}
d = E.comer(d, hoje, 'cafe', d.cardapio.cafe[0].id);
writeFileSync(saida, exportar(d));
