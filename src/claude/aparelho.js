// O mesmo que src/lib/aparelho.js, para a página que mora dentro do Claude. O build troca um pelo outro.
import { criarGuardaNuvem } from './guarda.js';
import { ligarClaude } from './ligacao.js';

const usar = async (nome) => (await globalThis.claude?.use(nome)) ?? null;

export const noAparelho = false;
export const noClaude = true;
export const instalarAntes = false;
export const guarda = criarGuardaNuvem(() => usar('db'));
export const carregarClaude = async () => ligarClaude(await usar('sample'));
export const guardarClaude = () => {};
export const permitirAvisos = async () => false; // os avisos são uma tarefa agendada na conta do Claude
export const agendarAvisos = () => {};

export async function entregarArquivo(filename, data) {
  const downloads = await usar('downloads');
  if (!downloads) throw new Error('sem downloads');
  await downloads.save({ filename, data }).catch((e) => { throw new Error(e?.code ?? 'falhou'); });
}

export function aoVoltar(fn) {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && fn());
}
