// Pergunta ao Claude pela assinatura de quem está com a página aberta (capacidade "sample"). Não há chave nem servidor.
import { INSTRUCOES, textoDaFoto, textoDaFrase } from '../lib/pedido.js';

const FORMATO = `Responda só com um JSON neste formato, com todos os campos em todos os itens e números sem aspas:
{"itens":[{"numero":1,"nome":"Arroz branco","refeicao":"almoco","medida":"colher de servir","gramas":45,"quantidade":3,"kcal":128,"proteina":2.5,"carboidrato":28.1,"gordura":0.2}]}`;

const AVISOS = {
  not_granted: 'Permita que a página use o Claude. Feche e abra de novo para ele perguntar.',
  sampling_disabled: 'O Claude não está disponível na sua conta agora.',
  session_expired: 'Entre de novo na sua conta do Claude.',
  images_unavailable: 'Aqui o Claude não recebe fotos.',
  image_rejected: 'O Claude não conseguiu abrir essa foto.',
  refused: 'O Claude não aceitou esse pedido.',
};
const avisoDe = (e) => {
  if (e?.code === 'rate_limited') return e.reason === 'usage_limit' ? 'Seu limite de uso do Claude acabou por agora. Tente mais tarde.' : 'O Claude está ocupado agora.';
  return AVISOS[e?.code] ?? 'O Claude não conseguiu responder.';
};

const imagem = (base64) => new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });

export async function ligarClaude(sample) {
  if (!sample) return null;
  const limites = await sample.limits().catch(() => null);
  return {
    fotos: Boolean(limites?.images),
    async pedir({ foto, ...p }) {
      const texto = [INSTRUCOES, foto ? textoDaFoto(p) : textoDaFrase(p), FORMATO].join('\n\n');
      try {
        const r = await sample.json(texto, foto ? { images: [imagem(foto)] } : {});
        return Array.isArray(r) ? { itens: r } : r;
      } catch (e) {
        console.error('claude', e?.code, e?.message);
        throw new Error(avisoDe(e));
      }
    },
  };
}
