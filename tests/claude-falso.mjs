// Um Claude de mentira: recebe o pedido como a API recebe e devolve o que o teste mandar.
import { createServer } from 'node:http';

export async function claudeFalso(responder) {
  const pedidos = [];
  const servidor = createServer(async (req, res) => {
    let corpo = '';
    for await (const parte of req) corpo += parte;
    const pedido = { caminho: req.url, cabecalhos: req.headers, corpo: JSON.parse(corpo || '{}') };
    pedidos.push(pedido);
    const { status = 200, ...resposta } = await responder(pedido, pedidos.length);
    res.writeHead(status, { 'content-type': 'application/json', 'request-id': 'req_teste' });
    res.end(JSON.stringify(resposta));
  });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${servidor.address().port}`, pedidos, fechar: () => servidor.close() };
}

export const mensagem = (itens, extra = {}) => ({
  id: 'msg_teste', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_sequence: null, stop_reason: 'end_turn',
  usage: { input_tokens: 10, output_tokens: 10 },
  content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: JSON.stringify({ itens }) }],
  ...extra,
});
export const erro = (status, type) => ({ status, type: 'error', error: { type, message: 'detalhe interno' } });
