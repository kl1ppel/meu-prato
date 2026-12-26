// Junta TACO, comuns, alimentos aprendidos e opções do cardápio num lugar só para achar por nome.
// Alimento = {chave, nome, fonte: 'taco'|'aproximado'|'meu'|'claude', por100g, unidades: [{nome, plural, gramas}], porcao}
import { TACO } from '../dados/taco.js';
import { COMUNS } from '../dados/comuns.js';
import { GRAMA, criarUnidade } from './medidas.js';
import { chaveDe, palavras, semAcento } from './texto.js';

const macros = ([kcal, prot, carb, gord]) => ({ kcal, prot, carb, gord });
const lerUnidades = (texto) => texto.split(',').map((u) => {
  const [, nome, gramas] = u.trim().match(/^(.+?) ([\d.]+)$/);
  return criarUnidade(nome, Number(gramas));
});

// Base fixa: montada uma vez.
const BASE = (() => {
  const tacoPorNome = new Map(TACO.map((l) => [l[1], l]));
  const usados = new Set();
  const lista = COMUNS.map((c, ordem) => {
    const linha = c.t ? tacoPorNome.get(c.t) : null;
    if (linha) usados.add(linha[0]);
    return {
      chave: linha ? `t${linha[0]}` : `x:${c.x}`,
      nome: c.n,
      fonte: linha ? 'taco' : 'aproximado',
      por100g: macros(linha ? linha.slice(3) : c.m ?? [0, 0, 0, 0]),
      unidades: [...lerUnidades(c.u), GRAMA],
      porcao: c.q ?? 1,
      apelidos: [c.n, ...c.a.split(',').map((a) => a.trim())],
      ordem,
    };
  });
  for (const [id, nome, , ...valores] of TACO) {
    if (usados.has(id)) continue;
    lista.push({ chave: `t${id}`, nome, fonte: 'taco', por100g: macros(valores), unidades: [GRAMA], porcao: 100, apelidos: [], ordem: Infinity });
  }
  return lista;
})();

const doMeu = (m) => ({
  chave: m.chave, nome: m.nome, fonte: m.fonte ?? 'meu', por100g: m.por100g, porcao: 1, apelidos: [m.nome], ordem: -1,
  unidades: [...m.unidades.map((u) => criarUnidade(u.nome, u.gramas)), GRAMA],
});

const CRU = /\bcr[ua]s?\b/;

// Quantas letras trocar, pôr ou tirar para ir de uma palavra à outra; para no limite.
function distancia(a, b, limite) {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let linha = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    linha = nova;
  }
  return linha[b.length];
}

export function criarCatalogo({ meus = [], cardapio = {}, porcoes = {} } = {}) {
  const lista = [...meus.map(doMeu), ...BASE];
  const porChave = new Map(lista.map((a) => [a.chave, a]));
  const apelidos = new Map(); // 'pao queijo' → alimento
  const repetidos = [];
  let maior = 1;
  for (const a of lista) {
    for (const apelido of new Set(a.apelidos.map((x) => chaveDe(x).join(' ')))) {
      if (!apelido) continue;
      const dono = apelidos.get(apelido);
      if (dono) {
        if (dono.ordem >= 0) repetidos.push(apelido);
        continue;
      }
      apelidos.set(apelido, a);
      maior = Math.max(maior, apelido.split(' ').length);
    }
  }
  const indice = lista.map((a) => ({ a, nomes: [a.nome, ...a.apelidos].map(palavras), cru: CRU.test(semAcento(a.nome)), exatas: new Set(chaveDe(a.nome)) }));
  const opcoes = Object.values(cardapio).flat().map((opcao) => ({ opcao, palavras: chaveDe(opcao.nome) })).filter((o) => o.palavras.length);

  return {
    lista, porcoes, opcoes, maior, repetidos,
    porChave: (chave) => porChave.get(chave) ?? null,
    porPalavras: (ps) => apelidos.get(ps.join(' ')) ?? null,
    porApelido: (nome) => apelidos.get(chaveDe(nome).join(' ')) ?? null,

    // Para a frase: cada palavra tem que estar inteira no nome ("vatapá" acha "Vatapá"; "gosto" não acha nada).
    porNomeExato(ps) {
      const achados = indice.filter(({ exatas }) => ps.every((p) => exatas.has(p)));
      achados.sort((x, y) => x.a.ordem - y.a.ordem || x.cru - y.cru || x.a.nome.length - y.a.nome.length);
      return achados[0]?.a ?? null;
    },

    // Para "não conheço isso": nomes a 1 ou 2 letras de distância, ou que começam com a mesma palavra.
    parecidos(texto, limite = 3) {
      const ps = chaveDe(texto);
      const alvo = ps.join(' ');
      if (alvo.length < 3) return [];
      const margem = alvo.length < 8 ? 1 : 2;
      const notas = new Map();
      for (const [apelido, a] of apelidos) {
        const d = distancia(alvo, apelido, margem);
        const nota = d <= margem ? d : ps[0].length > 3 && apelido.split(' ')[0] === ps[0] ? 5 : null;
        if (nota !== null && nota < (notas.get(a) ?? Infinity)) notas.set(a, nota);
      }
      return [...notas].sort((x, y) => x[1] - y[1] || x[0].ordem - y[0].ordem).slice(0, limite).map(([a]) => a);
    },

    // Todas as palavras digitadas têm que aparecer, pelo começo, em algum nome do alimento.
    buscar(termo, limite = 20) {
      const termos = palavras(termo).filter((p) => p.length > 1);
      if (!termos.length) return [];
      const achados = [];
      for (const { a, nomes, cru } of indice) {
        let pontos = -1;
        for (const nome of nomes) {
          if (!termos.every((t) => nome.some((p) => p.startsWith(t)))) continue;
          pontos = Math.max(pontos, (nome[0].startsWith(termos[0]) ? 4 : 0) + (nome.length === termos.length ? 3 : 0));
        }
        if (pontos < 0) continue;
        achados.push({ a, pontos: pontos + (a.ordem < 0 ? 15 : a.ordem < Infinity ? 5 : 0) - (cru ? 2 : 0) });
      }
      return achados
        .sort((x, y) => y.pontos - x.pontos || x.a.ordem - y.a.ordem || x.a.nome.length - y.a.nome.length)
        .slice(0, limite)
        .map(({ a }) => a);
    },
  };
}
