// Guarda os dados no banco da página, na conta do Claude: um documento por parte (dados/perfil) e um por dia (dias/2026-12-25).
import { mesDe } from '../lib/datas.js';
import { dadosVazios } from '../lib/estado.js';
import { PARTES } from '../lib/guarda.js';

const COLECOES = ['dados', 'dias'];
const espera = (ms) => new Promise((r) => { setTimeout(r, ms); });

// O banco devolve os campos em outra ordem: compara sempre com eles em ordem alfabética.
const textos = new WeakMap();
function texto(v) {
  if (!v || typeof v !== 'object') return JSON.stringify(v);
  if (!textos.has(v)) textos.set(v, JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x)));
  return textos.get(v);
}

const registros = (dados) => new Map([
  ...PARTES.map((p) => [`dados/${p}`, dados[p]]),
  ...Object.values(dados.meses).flatMap((dias) => Object.entries(dias).map(([dia, v]) => [`dias/${dia}`, v])),
]);

// Troca um registro nos dados; devolve os mesmos dados se nada mudou.
function por(dados, caminho, valor) {
  const [colecao, id] = caminho.split('/');
  if (colecao === 'dados') {
    if (!PARTES.includes(id) || valor === undefined || texto(dados[id]) === texto(valor)) return dados;
    return { ...dados, [id]: valor };
  }
  const mes = mesDe(id);
  if (texto(dados.meses[mes]?.[id]) === texto(valor)) return dados;
  const { [id]: _, ...dias } = dados.meses[mes] ?? {};
  if (valor !== undefined) dias[id] = valor;
  const { [mes]: __, ...meses } = dados.meses;
  return { ...dados, meses: Object.keys(dias).length ? { ...meses, [mes]: dias } : meses };
}

export function criarGuardaNuvem(pegarBanco, { limite = 12000, pausa = 1500 } = {}) {
  const docs = new Map(); // o que se sabe do banco, por caminho
  const pendentes = new Map(); // mudanças daqui que o banco ainda não confirmou
  let banco = null;
  let ouvindo = null;
  let aviso = () => {};
  let fila = Promise.resolve();

  const lerDoc = (colecao, doc) => {
    if (!doc.exists) return undefined;
    const v = JSON.parse(JSON.stringify(doc.data())); // vem congelado
    return colecao === 'dados' ? v.valor : v;
  };

  function ouvir(colecao) {
    return new Promise((pronto, falhou) => {
      let completo = false;
      banco.collection(colecao).onSnapshot((foto) => {
        if (foto.metadata.fromCache) return; // cópia antiga ou incompleta: espera a resposta de verdade
        const mudancas = completo ? foto.docChanges().map(({ type, doc }) => [`${colecao}/${doc.id}`, type === 'removed' ? undefined : lerDoc(colecao, doc)])
          : foto.docs.map((doc) => [`${colecao}/${doc.id}`, lerDoc(colecao, doc)]);
        for (const [caminho, valor] of mudancas) valor === undefined ? docs.delete(caminho) : docs.set(caminho, valor);
        if (completo) aviso((dados) => mudancas.filter(([c]) => !pendentes.has(c)).reduce((d, [c, v]) => por(d, c, v), dados));
        completo = true;
        pronto();
      }, (e) => { ouvindo = null; falhou(e); });
    });
  }

  async function carregar() {
    banco ??= await pegarBanco();
    if (!banco) throw new Error('Abra o Meu Prato dentro do Claude, com a sua conta.');
    ouvindo ??= Promise.all(COLECOES.map(ouvir));
    ouvindo.catch(() => {});
    const demora = espera(limite).then(() => { throw new Error('Não consegui abrir seus dados. Veja se há internet.'); });
    demora.catch(() => {});
    await Promise.race([ouvindo.catch(() => { throw new Error('Não consegui abrir seus dados agora.'); }), demora]);
    return [...docs].reduce((d, [caminho, valor]) => por(d, caminho, valor), dadosVazios());
  }

  async function mandar(caminho, valor) {
    const doc = banco.doc(caminho);
    if (valor === undefined) return doc.delete();
    return doc.set(caminho.startsWith('dados/') ? { valor } : valor);
  }

  async function gravar() {
    for (const [caminho, valor] of [...pendentes]) {
      try {
        await mandar(caminho, valor);
      } catch (e) {
        if (!['unavailable', 'resource_exhausted'].includes(e?.code)) throw e;
        await espera(pausa * (1 + Math.random()));
        await mandar(caminho, valor);
      }
      if (pendentes.get(caminho) === valor) pendentes.delete(caminho);
    }
  }

  // Manda só o que mudou entre antes e depois, e o que ficou de outra vez. Uma gravação por vez.
  function salvar(antes, depois) {
    const [velho, novo] = [registros(antes), registros(depois)];
    for (const [caminho, valor] of novo) if (texto(velho.get(caminho)) !== texto(valor)) pendentes.set(caminho, valor);
    for (const caminho of velho.keys()) if (!novo.has(caminho)) pendentes.set(caminho, undefined);
    const vez = fila.then(gravar);
    fila = vez.catch(() => {});
    return vez;
  }

  return { carregar, salvar, aoChegar(fn) { aviso = fn; }, falha: 'A última mudança ainda não foi guardada. Veja a internet e não feche o app.' };
}
