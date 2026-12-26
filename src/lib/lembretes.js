// Um aviso por dia, e só quando falta registrar. O iPhone precisa da lista pronta, então ela é refeita a cada mudança.
import { chaveDia } from './datas.js';
import { diaDe, refeicoesFeitas } from './estado.js';

const DIAS = 7;
const COMPLETO = 3; // com três refeições, o dia já está registrado

export function planejarLembretes(dados, agora) {
  if (!dados.lembrete.ligado) return [];
  const [h, m] = dados.lembrete.hora.split(':').map(Number);
  const lista = [];
  for (let n = 0; lista.length < DIAS; n++) {
    const quando = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + n, h, m);
    if (quando <= agora || (n === 0 && refeicoesFeitas(diaDe(dados, chaveDia(quando))) >= COMPLETO)) continue;
    lista.push({ id: lista.length + 1, quando });
  }
  return lista;
}
