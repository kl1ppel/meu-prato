// Guarda os dados no aparelho (Preferences do Capacitor; no navegador, localStorage). Um registro por mês.
import { dadosVazios } from './estado.js';

const PREFIXO = 'mp.';
const MES = 'mp.mes.';
export const PARTES = ['perfil', 'pesos', 'cardapio', 'meus', 'porcoes', 'lembrete', 'duvidas'];

export function criarGuarda(prefs) {
  let fila = Promise.resolve();

  async function ler(chave) {
    const { value } = await prefs.get({ key: chave });
    if (value === null) return undefined;
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`Não consegui ler ${chave.slice(PREFIXO.length)}.`);
    }
  }

  async function carregar() {
    const dados = dadosVazios();
    for (const p of PARTES) dados[p] = (await ler(PREFIXO + p)) ?? dados[p];
    const { keys } = await prefs.keys();
    for (const k of keys.filter((x) => x.startsWith(MES))) dados.meses[k.slice(MES.length)] = await ler(k);
    return dados;
  }

  const registros = (dados) => new Map([
    ...PARTES.map((p) => [PREFIXO + p, dados[p]]),
    ...Object.entries(dados.meses).map(([m, dias]) => [MES + m, dias]),
  ]);

  // Compara com o que está mesmo no aparelho: o que falhou antes continua diferente e vai de novo.
  let gravado = null;
  async function gravar(antes, depois) {
    gravado ??= registros(antes);
    const novo = registros(depois);
    for (const [key, valor] of novo) {
      if (gravado.get(key) === valor) continue;
      await prefs.set({ key, value: JSON.stringify(valor) });
      gravado.set(key, valor);
    }
    for (const key of [...gravado.keys()]) {
      if (novo.has(key)) continue;
      await prefs.remove({ key });
      gravado.delete(key);
    }
  }

  // Uma gravação por vez, na ordem das mudanças.
  function salvar(antes, depois) {
    const vez = fila.then(() => gravar(antes, depois));
    fila = vez.catch(() => {});
    return vez;
  }

  return { carregar, salvar, aoChegar() {}, falha: 'Não consegui guardar a última mudança. Veja se o aparelho está sem espaço.' };
}
