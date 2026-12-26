// Fala com o servidor que consulta o Claude (servidor/worker.js). É opcional: sem ligação, tudo acontece no aparelho.
// ligação = {url, codigo}, colada em Ajustes como "https://servidor/#CODIGO". Fica fora da cópia dos dados.
// Dentro do Claude a ligação é {pedir, fotos} e vem pronta (src/claude/ligacao.js).
import { refeicaoPorId } from './datas.js';
import { MAX_GRAMAS, criarItem } from './itens.js';
import { GRAMA, criarUnidade } from './medidas.js';

const CHAVE = 'mp.claude';
export async function carregarLigacao(prefs) {
  const { value } = await prefs.get({ key: CHAVE });
  return value ? lerLigacao(value) : null;
}
export const guardarLigacao = (prefs, l) => (l ? prefs.set({ key: CHAVE, value: `${l.url}/#${l.codigo}` }) : prefs.remove({ key: CHAVE }));

export function lerLigacao(texto) {
  let u;
  try {
    u = new URL(texto.trim());
  } catch {
    return null;
  }
  const segura = u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === 'localhost');
  const codigo = u.hash.slice(1);
  return segura && /^[\w-]{12,}$/.test(codigo) ? { url: u.origin, codigo } : null;
}

async function chamar({ url, codigo }, caminho, opcoes, { buscar = fetch, espera = 100000 } = {}) {
  let r;
  try {
    r = await buscar(url + caminho, { ...opcoes, headers: { authorization: `Bearer ${codigo}`, ...opcoes?.headers }, signal: AbortSignal.timeout(espera) });
  } catch (e) {
    throw new Error(e?.name === 'TimeoutError' ? 'O Claude demorou demais.' : 'Não consegui falar com o Claude. Veja se há internet.');
  }
  const dados = await r.json().catch(() => null);
  if (!r.ok || !dados) throw new Error(dados?.erro ?? 'O Claude não conseguiu responder.');
  return dados;
}

export const conferirLigacao = (ligacao, op) => chamar(ligacao, '/ligacao', {}, op);
export const perguntar = async (ligacao, pedido, op) =>
  lerItens((ligacao.pedir ? await ligacao.pedir(pedido) : await chamar(ligacao, '/analisar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pedido) }, op))?.itens);

const entre = (n, min, max) => typeof n === 'number' && n >= min && n <= max;
const texto = (t, max) => (typeof t === 'string' ? t.trim().slice(0, max) : '');

// Confere cada valor antes de entrar no dia: o que não fecha fica de fora. Devolve [{numero, refeicao, item}].
export function lerItens(lista) {
  return (Array.isArray(lista) ? lista : []).flatMap((x) => {
    const nome = texto(x?.nome, 80);
    const medida = texto(x?.medida, 40).toLowerCase();
    const certo = nome && medida && Number.isInteger(x.numero) && refeicaoPorId(x.refeicao)
      && entre(x.gramas, 0.1, MAX_GRAMAS) && entre(x.quantidade, 0.01, MAX_GRAMAS) && entre(x.gramas * x.quantidade, 0.1, MAX_GRAMAS)
      && entre(x.kcal, 0, 900) && [x.proteina, x.carboidrato, x.gordura].every((n) => entre(n, 0, 100));
    if (!certo) return [];
    const alimento = { nome, chave: null, fonte: 'claude', por100g: { kcal: x.kcal, prot: x.proteina, carb: x.carboidrato, gord: x.gordura } };
    const emGramas = /^(g|gr|gramas?|ml|mililitros?)$/.test(medida);
    const item = emGramas ? criarItem(alimento, GRAMA, x.gramas * x.quantidade) : criarItem(alimento, criarUnidade(medida, x.gramas), x.quantidade);
    return [{ numero: x.numero, refeicao: x.refeicao, item }];
  });
}
