// Servidor pequeno (Cloudflare Workers) entre o app e o Claude: guarda a chave, que não pode ficar numa página pública.
// Não guarda nem registra foto ou frase. Segredos: ANTHROPIC_API_KEY e CODIGO (o código pessoal que o app manda).
import Anthropic from '@anthropic-ai/sdk';
import { IDS_REFEICOES as REFEICOES, INSTRUCOES, textoDaFoto, textoDaFrase } from '../src/lib/pedido.js';

const MAX_FOTO = 5_000_000; // letras em base64; o app manda perto de 300 mil

const numero = { type: 'number' };
const ITEM = {
  numero: { type: 'integer' }, nome: { type: 'string' }, refeicao: { type: 'string', enum: REFEICOES }, medida: { type: 'string' },
  gramas: numero, quantidade: numero, kcal: numero, proteina: numero, carboidrato: numero, gordura: numero,
};
const FORMATO = {
  type: 'json_schema',
  schema: {
    type: 'object', additionalProperties: false, required: ['itens'],
    properties: { itens: { type: 'array', items: { type: 'object', additionalProperties: false, required: Object.keys(ITEM), properties: ITEM } } },
  },
};

class Falha extends Error {
  constructor(status, aviso) {
    super(aviso);
    this.status = status;
  }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' };
const json = (dados, status = 200) => Response.json(dados, { status, headers: { ...CORS, 'cache-control': 'no-store' } });

const resumo = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).join();
async function conferirCodigo(pedido, env) {
  const codigo = pedido.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!env.CODIGO || !codigo || (await resumo(codigo)) !== (await resumo(env.CODIGO))) throw new Falha(401, 'O servidor não reconheceu a ligação. Cole o endereço de novo.');
}

// Confere o pedido do app e monta a mensagem para o Claude.
function montar(p) {
  const texto = typeof p?.texto === 'string' ? p.texto.trim().slice(0, 1000) : '';
  if (!REFEICOES.includes(p?.refeicao)) throw new Falha(400, 'Pedido sem refeição.');
  if (p.foto !== undefined) {
    if (typeof p.foto !== 'string' || !p.foto || p.foto.length > MAX_FOTO || !/^[A-Za-z0-9+/]+={0,2}$/.test(p.foto)) throw new Falha(400, 'Não consegui ler essa foto.');
    return [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.foto } },
      { type: 'text', text: textoDaFoto({ texto, refeicao: p.refeicao }) },
    ];
  }
  const lista = Array.isArray(p.desconhecidos) ? p.desconhecidos.slice(0, 20).filter((d) => typeof d?.texto === 'string' && d.texto.trim()) : [];
  if (!texto || !lista.length) throw new Falha(400, 'Pedido sem comida.');
  return [{ type: 'text', text: textoDaFrase({ texto, refeicao: p.refeicao, desconhecidos: lista }) }];
}

function avisoDe(e) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return 'A chave do Claude foi recusada. Crie outra no Console da Anthropic.';
  if (e instanceof Anthropic.APIConnectionError) return 'O Claude não respondeu a tempo.';
  if (e instanceof Anthropic.APIError) {
    if (e.status === 402) return 'Acabou o crédito no Console da Anthropic.';
    if (e.status === 429 || e.status >= 500) return 'O Claude está ocupado agora.';
    return 'O Claude não aceitou o pedido. Veja se há crédito no Console da Anthropic.';
  }
  return 'O Claude não conseguiu responder.';
}

async function analisar(content, env) {
  const claude = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.CLAUDE_URL, timeout: 50_000, maxRetries: 1 });
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const r = await claude.beta.messages.create({
      model: 'claude-opus-5-6', max_tokens: 16000,
      output_config: { effort: content.length > 1 ? 'medium' : 'low', format: FORMATO },
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system: INSTRUCOES,
      messages: [{ role: 'user', content }],
    });
    if (r.stop_reason === 'schema_enforcement_failed') continue;
    if (r.stop_reason !== 'end_turn') break;
    return JSON.parse(r.content.findLast((b) => b.type === 'text').text).itens;
  }
  throw new Falha(502, 'O Claude não conseguiu responder.');
}

async function atender(pedido, env) {
  const { pathname } = new URL(pedido.url);
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (pedido.method === 'GET' && pathname === '/') {
    return new Response('Este endereço liga o Meu Prato ao Claude. Copie ele inteiro e cole no app, em Ajustes > Claude.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  await conferirCodigo(pedido, env);
  if (!env.ANTHROPIC_API_KEY) throw new Falha(503, 'Falta pôr a chave do Claude no servidor.');
  if (pedido.method === 'GET' && pathname === '/ligacao') return json({ ok: true });
  if (pedido.method !== 'POST' || pathname !== '/analisar') throw new Falha(404, 'Endereço não encontrado.');
  const content = montar(await pedido.json().catch(() => null));
  return json({ itens: await analisar(content, env) });
}

export default {
  async fetch(pedido, env) {
    try {
      return await atender(pedido, env);
    } catch (e) {
      if (e instanceof Falha) return json({ erro: e.message }, e.status);
      console.error(e.name, e.status ?? '', e.type ?? ''); // só o tipo do erro: nada do que a pessoa mandou
      return json({ erro: avisoDe(e) }, 502);
    }
  },
};
