// Servidor pequeno (Cloudflare Workers) entre o app e o Claude: guarda a chave, que não pode ficar numa página pública.
// Não guarda nem registra foto ou frase. Segredos: ANTHROPIC_API_KEY e CODIGO (o código pessoal que o app manda).
import Anthropic from '@anthropic-ai/sdk';

const REFEICOES = ['cafe', 'almoco', 'lanches', 'jantar', 'extras'];
const MAX_FOTO = 5_000_000; // letras em base64; o app manda perto de 300 mil

const INSTRUCOES = `Você preenche o diário de calorias de uma pessoa no Brasil. O que você responder é gravado direto, sem ninguém conferir. Por isso, estime sempre: na dúvida, escolha a porção e o preparo mais comuns.

Cada item é uma comida ou bebida:
- nome: como a pessoa chamaria, em português, sem quantidade. Exemplos: "Arroz branco", "Bife acebolado".
- refeicao: cafe (café da manhã), almoco, lanches, jantar ou extras (ceia, doce, besteira). Use a refeição informada, a não ser que a pessoa diga outra.
- medida: medida caseira no singular, como colher de servir, concha, fatia, filé, copo ou unidade.
- gramas: peso de uma medida, pronta para comer.
- quantidade: quantas medidas a pessoa comeu.
- kcal, proteina, carboidrato, gordura: em 100 g do alimento pronto, com o óleo do preparo. Siga a tabela TACO quando ela tiver o alimento, e o rótulo quando for produto de marca.`;

const PARA_FOTO = `Anote o que aparece na foto para ser comido ou bebido, com numero 0 em todos os itens. Separe o que está separado no prato (arroz, feijão, carne) e mantenha inteiro o que é um prato só (lasanha, pizza, sanduíche). Use o prato, os talheres e as mãos para calcular o tamanho. Se houver rótulo legível, use os valores dele. Se a observação citar comida que não aparece, anote também. Se não houver comida na foto nem na observação, devolva a lista vazia.`;

const PARA_FRASE = `O app leu a frase e já anotou o que conhece. Anote só os alimentos numerados abaixo, usando a frase para saber o tamanho e a quantidade. Em numero, repita o número da lista. Se um deles for um combo, use um item para cada parte, com o mesmo número. Se um deles não for comida nem bebida, deixe de fora.`;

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
  const refeicao = `Refeição informada: ${p.refeicao}.`;
  if (p.foto !== undefined) {
    if (typeof p.foto !== 'string' || !p.foto || p.foto.length > MAX_FOTO || !/^[A-Za-z0-9+/]+={0,2}$/.test(p.foto)) throw new Falha(400, 'Não consegui ler essa foto.');
    return [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.foto } },
      { type: 'text', text: [PARA_FOTO, refeicao, texto && `Observação da pessoa: ${texto}`].filter(Boolean).join('\n\n') },
    ];
  }
  const lista = Array.isArray(p.desconhecidos) ? p.desconhecidos.slice(0, 20).filter((d) => typeof d?.texto === 'string' && d.texto.trim()) : [];
  if (!texto || !lista.length) throw new Falha(400, 'Pedido sem comida.');
  const numerada = lista.map((d, i) => `${i + 1}. ${d.texto.trim().slice(0, 120)}`).join('\n');
  return [{ type: 'text', text: [PARA_FRASE, refeicao, `Frase: ${texto}`, numerada].join('\n\n') }];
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
