// Lê uma frase do jeito que se fala e devolve o que foi comido, por refeição, e o exercício feito. Roda no aparelho, sem internet.
// "café foi 2 ovos, almoço marmita de frango e à tarde um pastel" → {refeicoes: {cafe, almoco, lanches...}, naoAchei, ...}
import { GRAMA, criarUnidade } from './medidas.js';
import { criarItem, copiarItens } from './itens.js';
import { criarLeitorDeExercicio } from './exercicio.js';
import { lerNumero } from './numeros.js';
import { semAcento, singular, ehLigacao } from './texto.js';

const conjunto = (texto) => new Set(texto.split(/\s+/).filter(Boolean));

const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, meio: 0.5, meia: 0.5 };
const FRACOES = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

// nome da medida → [peso comum em gramas, jeitos de escrever (no singular, sem "de")]
const MEDIDAS = {
  g: [1, 'g', 'gr', 'grama'],
  ml: [1, 'ml', 'mililitro'],
  kg: [1000, 'kg', 'quilo', 'kilo'],
  litro: [1000, 'l', 'litro'],
  'colher de sopa': [20, 'colher sopa', 'c sopa', 'col sopa', 'colher', 'colherada'],
  'colher de servir': [60, 'colher servir', 'c servir', 'col servir', 'colher grande'],
  'colher de chá': [5, 'colher cha', 'c cha', 'col cha', 'colherzinha', 'colherinha'],
  'colher de sobremesa': [10, 'colher sobremesa'],
  concha: [100, 'concha'], escumadeira: [90, 'escumadeira'], pegador: [100, 'pegador'],
  copo: [200, 'copo'], 'xícara': [160, 'xicara'], caneca: [300, 'caneca'], 'taça': [150, 'taca'], cuia: [300, 'cuia'],
  lata: [350, 'lata', 'latinha', 'latao'], garrafa: [600, 'garrafa'], garrafinha: [250, 'garrafinha'], 'long neck': [330, 'long neck'],
  caixinha: [200, 'caixinha', 'caixa'], pote: [170, 'pote', 'potinho'], pacote: [100, 'pacote'], 'sachê': [8, 'sache'],
  fatia: [30, 'fatia'], 'pedaço': [60, 'pedaco', 'pedacinho'], 'filé': [100, 'file'], bife: [100, 'bife'], posta: [150, 'posta'],
  espeto: [70, 'espeto', 'espetinho'], folha: [10, 'folha'], quadrado: [5, 'quadrado', 'quadradinho'], barra: [45, 'barra', 'barrinha'],
  bola: [60, 'bola'], cacho: [150, 'cacho'], espiga: [100, 'espiga'], 'peça': [28, 'peca'], punhado: [30, 'punhado', 'mao cheia'],
  prato: [300, 'prato'], tigela: [350, 'tigela', 'bowl'], scoop: [30, 'scoop', 'medidor'], dose: [50, 'dose'],
  'ponta de faca': [5, 'ponta faca'], fio: [4, 'fio'], balde: [80, 'balde'], metade: [null, 'metade'],
  unidade: [null, 'unidade', 'un', 'und', 'unid'], 'porção': [null, 'porcao'],
};
const medidaPorTexto = new Map(Object.entries(MEDIDAS).flatMap(([nome, [, ...jeitos]]) => jeitos.map((j) => [j, nome])));

const TAMANHOS = { grande: 1.3, grandao: 1.6, gigante: 1.6, pequeno: 0.75, pequena: 0.75, medio: 1, media: 1, cheio: 1, cheia: 1, raso: 1, rasa: 1 }; // no singular
const EM_GRAMAS = 25; // "100 de arroz": a partir daqui, número sem medida é peso
const MAIS_OU_MENOS = { pouco: 0.5, pouquinho: 0.5, bastante: 1.5, muito: 1.5, muita: 1.5, pouca: 0.5 }; // "um pouco de": dispensa o número

const REFEICAO = [
  ['cafe da manha', 'cafe'], ['de manha', 'cafe'], ['pela manha', 'cafe'], ['ao acordar', 'cafe'],
  ['cafe da tarde', 'lanches'], ['lanche da manha', 'lanches'], ['lanche da tarde', 'lanches'], ['lanche', 'lanches'], ['lanchei', 'lanches'],
  ['a tarde', 'lanches'], ['de tarde', 'lanches'], ['pela tarde', 'lanches'],
  ['almoco', 'almoco'], ['almocei', 'almoco'], ['meio dia', 'almoco'],
  ['jantar', 'jantar'], ['jantei', 'jantar'], ['janta', 'jantar'], ['a noite', 'jantar'], ['de noite', 'jantar'],
  ['ceia', 'extras'], ['besteira', 'extras'], ['besteiras', 'extras'], ['extra', 'extras'], ['extras', 'extras'], ['de madrugada', 'extras'], ['antes de dormir', 'extras'],
].map(([t, id]) => [t.split(' '), id]).sort((a, b) => b[0].length - a[0].length);
const PREPOSICAO = conjunto('no na nos nas de a pro pra');

const IGNORAR = conjunto(`
  e com mais menos comi comemos comido comer comendo tomei tomar bebi beber foi foram era teve tive tinha fiz fez eu a o as os de do da dos das
  no na nos nas num numa ao em hoje ontem agora so apenas tava estava bem bom boa gostoso gostosa delicioso delicia depois antes ainda tambem acho que
  uns umas uns meu minha pra pro para por junto cerca aproximadamente quase tipo mesmo la aqui casa trabalho restaurante dia vapor forno
  grelhado grelhada cozido cozida assado assada frito frita cru crua refogado refogada caseiro caseira mineral gas gelo gelado gelada quente normal
  inteiro inteira nao nada pulei bati preparei misturei almocar sobremesa sobra resto mae pai avo sogra namorada namorado amigo amiga festa aniversario casa treino treinar pos pre kcal x repeti novamente outro outra
  fui vou vim estive voltei cheguei joguei pratiquei dei andei subi exercicio queimei gastei`);

const PREPARO = conjunto('grelhado cozido assado frito cru crua refogado caseiro mineral gelado grelhada cozida assada frita refogada caseira gelada natural');
const VAGAS = conjunto('shake marmita marmitex'); // só dizem algo quando estão no cardápio
export const ehVaga = (texto) => VAGAS.has(singular(semAcento(texto.trim())));
const OCASIAO = 'x:churrasco';
const AGUA = { agua: true };
const ML_AGUA = { copo: 250, garrafa: 500, garrafinha: 500, unidade: 250 };

function separar(texto) {
  const achados = String(texto ?? '').match(/\d+\s*\/\s*\d+|\d+(?:[.,]\d+)*|[½¼¾]|\p{L}[\p{L}\d]*|[,;.\n:+()]/gu) ?? [];
  return achados.map((orig) => {
    const t = semAcento(orig);
    return { orig, t, s: singular(t), sep: /^[,;.\n+]$/.test(orig), mudo: /^[:()]$/.test(orig) };
  });
}

export function lerFrase(texto, catalogo, { refeicao = 'almoco' } = {}) {
  const T = separar(texto);
  const refeicoes = { cafe: [], almoco: [], lanches: [], jantar: [], extras: [] };
  const naoAchei = [];
  const exercicios = [];
  let aguaMl = 0;
  let pesoKg = null;
  let atual = refeicao;
  let semDono = []; // o que foi lido sem refeição dita: "pizza" em "comi pizza no jantar"
  let temDona = false;
  const vagas = [];
  const repetirOntem = [];

  const fim = (i) => i >= T.length;
  const corte = (i) => fim(i) || T[i].sep;

  // ---- peças da frase: cada uma devolve {n: quantas palavras ocupa, ...} ou null
  function numero(i) {
    if (fim(i)) return null;
    const { t, orig } = T[i];
    let v = null;
    let n = 1;
    if (/^\d+\s*\/\s*\d+$/.test(orig)) {
      const [a, b] = orig.split('/').map(Number);
      v = b ? a / b : null;
    } else if (/^\d/.test(orig)) v = lerNumero(orig);
    else if (orig in FRACOES) v = FRACOES[orig];
    else if (Object.hasOwn(NUMEROS, t)) v = NUMEROS[t];
    else if (t === 'duzia') return { v: 12, n: 1 };
    if (v === null) return null;
    if (T[i + 1]?.s === 'duzia') return { v: v * 12, n: 2 };
    if (FRACOES[T[i + 1]?.orig]) { v += FRACOES[T[i + 1].orig]; n++; }
    const mais = eMeio(i + n);
    return { v: v + mais.v, n: n + mais.n };
  }

  // "e meia" depois do número, da medida ou do alimento
  function eMeio(i) {
    if (T[i]?.t !== 'e') return { v: 0, n: 0 };
    const p = T[i + 1];
    if (!p || !(/^mei[oa]$/.test(p.t) || p.orig === '1/2')) return { v: 0, n: 0 };
    const depois = T[i + 2];
    // "arroz e meia maçã": o "meia" é da maçã
    if (depois && !depois.sep && !ehLigacao(depois.t) && (alimento(i + 2) || medida(i + 2))) return { v: 0, n: 0 };
    return { v: 0.5, n: 2 };
  }

  const pularLigacao = (i) => {
    while (!fim(i) && (ehLigacao(T[i].t) || T[i].mudo)) i++;
    return i;
  };

  // Palavras seguidas (sem contar "de/do/da") a partir de i, até o corte: [{s, fim}]
  function sequencia(i, max) {
    const saida = [];
    for (let j = i; !corte(j) && saida.length < max; j++) {
      if (ehLigacao(T[j].t)) continue;
      if (T[j].mudo) break;
      saida.push({ s: T[j].s, fim: j + 1 });
    }
    return saida;
  }

  function medida(i) {
    if (corte(i)) return null;
    // "c." de "c. sopa": o ponto não é corte
    if (/^(c|col)$/.test(T[i].t) && T[i + 1]?.orig === '.') {
      const nome = medidaPorTexto.get(`${T[i].t} ${T[pularLigacao(i + 2)]?.s}`);
      if (nome) return { nome, n: pularLigacao(i + 2) + 1 - i };
    }
    const seq = sequencia(i, 2);
    for (let k = seq.length; k > 0; k--) {
      const nome = medidaPorTexto.get(seq.slice(0, k).map((p) => p.s).join(' '));
      if (nome) return { nome, n: seq[k - 1].fim - i };
    }
    return null;
  }

  function alimento(i) {
    if (corte(i) || ehLigacao(T[i].t)) return null;
    const seq = sequencia(i, catalogo.maior);
    for (let k = seq.length; k > 0; k--) {
      const a = catalogo.porPalavras(seq.slice(0, k).map((p) => p.s));
      if (a) return { a, n: seq[k - 1].fim - i, palavras: k };
    }
    if (T[i].t === 'agua') return { a: AGUA, n: 1, palavras: 1 };
    return null;
  }

  // Opção do cardápio pelo nome inteiro, ou por parte dele quando começa com uma palavra que não é comida ("marmita").
  function opcao(i, temQtd) {
    if (corte(i) || ehLigacao(T[i].t)) return null;
    const ehAlimento = !!alimento(i);
    const comida = ehAlimento || !!medida(i);
    let melhor = null;
    for (const { opcao: o, palavras } of catalogo.opcoes) {
      const nome = new Set(palavras.filter((p) => p !== 'e' && p !== 'com'));
      if (T[i].s !== palavras[0]) continue;
      const vistas = new Set();
      let ultimo = i;
      for (let j = i; !corte(j); j++) {
        if (nome.has(T[j].s)) { vistas.add(T[j].s); ultimo = j + 1; } else if (!ehLigacao(T[j].t) && T[j].t !== 'e' && T[j].t !== 'com') break;
      }
      const inteiro = vistas.size === nome.size;
      if (inteiro ? ehAlimento && temQtd : comida) continue;
      if (!melhor || vistas.size > melhor.palavras) melhor = { o, n: ultimo - i, palavras: vistas.size, inteiro };
    }
    return melhor;
  }

  function marca(i) {
    if (corte(i)) return null;
    for (const [ps, id] of REFEICAO) if (ps.every((p, k) => T[i + k]?.t === p)) return { id, n: ps.length };
    if (T[i].t !== 'cafe') return null;
    // "café" sozinho: refeição em "no café", "café: 2 ovos", "café foi", "café 2 ovos"; bebida no resto.
    const antes = T[i - 1];
    const depois = T[i + 1];
    if (antes && PREPOSICAO.has(antes.t) && /^n/.test(antes.t)) return { id: 'cafe', n: 1 };
    if (antes && !antes.sep) return null;
    if (!depois || depois.sep || (alimento(i)?.palavras ?? 0) > 1) return null;
    if (['com', 'e', 'sem', 'da'].includes(depois.t)) return null;
    return { id: 'cafe', n: 1 };
  }

  const exercicio = criarLeitorDeExercicio(T, {
    numero, eMeio, corte, sequencia, marca,
    comida: (i) => !!alimento(i) || VAGAS.has(T[i].s) || !!opcao(i, false),
  });

  // ---- o que fazer com cada peça
  const guardar = (itens) => {
    if (temDona) refeicoes[atual].push(...itens);
    else semDono.push(...itens);
  };
  const entregarSemDono = (id) => {
    refeicoes[id].push(...semDono);
    semDono = [];
  };

  function unidadeDo(a, nome) {
    const propria = a.unidades.find((u) => u.nome === nome);
    if (propria) return [propria, 1];
    const irma = { 'pedaço': 'fatia', fatia: 'pedaço' }[nome];
    const daIrma = irma && a.unidades.find((u) => u.nome === irma);
    if (daIrma) return [daIrma, 1];
    if (nome === 'metade') return [a.unidades[0], 0.5];
    if (nome === 'unidade') return [a.unidades[0], a.unidades[0].nome === 'g' ? a.porcao : 1];
    if (nome === 'porção') return [a.unidades[0], a.porcao];
    const peso = MEDIDAS[nome][0];
    if (/^(ml|kg|litro)$/.test(nome)) return [GRAMA, peso];
    return [criarUnidade(nome, peso), 1];
  }

  function montar(a, { qtd, nomeMedida, tamanho, palavraTamanho }) {
    if (nomeMedida) {
      const [u, vezes] = unidadeDo(a, nomeMedida);
      const t = u.gramas === 1 ? 1 : tamanho;
      return criarItem(a, u, (qtd ?? 1) * vezes * t);
    }
    const especial = palavraTamanho && a.unidades.find((u) => u.nome === `unidade ${palavraTamanho.replace(/o$/, 'a')}`);
    if (especial) return criarItem(a, especial, qtd ?? 1);
    if (qtd === null) {
      const aprendida = catalogo.porcoes[a.chave];
      return aprendida ? criarItem(a, aprendida.unidade, aprendida.qtd * tamanho) : criarItem(a, a.unidades[0], a.porcao * tamanho);
    }
    if (qtd >= EM_GRAMAS) return criarItem(a, GRAMA, qtd);
    const [u, vezes] = unidadeDo(a, 'unidade');
    return criarItem(a, u, qtd * vezes * tamanho);
  }

  // ---- leitura
  let i = 0;
  let dia = 0;
  let q = novaQtd();
  let desconhecido = null; // {de, ate}
  let ultimaMedida = null; // "1 colher de arroz e 2 de feijão"
  let depoisDeItem = false; // palavras coladas num alimento são detalhe dele ("arroz soltinho")

  function novaQtd() {
    return { qtd: null, nomeMedida: null, tamanho: 1, palavraTamanho: null };
  }

  function fecharDesconhecido() {
    if (!desconhecido) return;
    const trecho = T.slice(desconhecido.de, desconhecido.ate);
    desconhecido = null;
    const ps = trecho.filter((p) => !ehLigacao(p.t)).map((p) => p.s);
    const a = catalogo.porNomeExato(ps);
    if (a) guardar([montar(a, q)]);
    else {
      const peso = /^(g|ml|kg|litro)$/.test(q.nomeMedida) ? MEDIDAS[q.nomeMedida][0] : !q.nomeMedida && q.qtd >= EM_GRAMAS ? 1 : null;
      naoAchei.push({ texto: trecho.map((p) => p.orig).join(' '), qtd: (q.qtd ?? 1) * (peso ?? 1), refeicao: temDona ? atual : null, ...(peso && { emGramas: true }) });
    }
    q = novaQtd();
  }

  if (T[0]?.t === 'ontem') dia = -1;

  // "igual ontem", "igual a ontem", "mesma coisa de ontem"
  function igualOntem(i) {
    if (!/^(igual|mesm[oa])$/.test(T[i]?.t ?? '')) return 0;
    for (let j = i + 1; j <= i + 3 && !corte(j); j++) if (T[j].t === 'ontem') return j + 1 - i;
    return 0;
  }

  while (!fim(i)) {
    const { t, s, sep, mudo } = T[i];
    if (sep) {
      fecharDesconhecido();
      q = novaQtd();
      depoisDeItem = false;
      i++;
      continue;
    }
    if (mudo) { i++; continue; }

    const ex = exercicio(i);
    if (ex) {
      fecharDesconhecido();
      if (ex.feito) { exercicios.push(ex.feito); depoisDeItem = false; }
      q = novaQtd();
      i += ex.n;
      continue;
    }

    // peso do corpo
    if (t === 'pesei' || t === 'peso') {
      const j = [1, 2, 3, 4].map((k) => i + k).find((k) => !fim(k) && /^\d/.test(T[k].orig));
      const kg = j ? lerNumero(T[j].orig) : null;
      if (kg !== null) {
        if (kg >= 30 && kg <= 300) pesoKg = kg;
        i = j + 1;
        if (/^(kg|quilo|kilo)$/.test(T[i]?.s)) i++;
        continue;
      }
    }

    // refeição
    const m = marca(i);
    if (m) {
      fecharDesconhecido();
      const depois = i + m.n;
      const noFim = corte(depois) || T[depois].t === 'e';
      const comPreposicao = PREPOSICAO.has(t) || PREPOSICAO.has(T[i - 1]?.t);
      if (semDono.length && noFim && comPreposicao) {
        entregarSemDono(m.id);
        naoAchei.forEach((x) => { x.refeicao ??= m.id; });
        temDona = false;
      } else {
        entregarSemDono(atual);
        naoAchei.forEach((x) => { x.refeicao ??= atual; });
        temDona = true;
      }
      atual = m.id; // o que vier depois continua nela até outra ser dita
      q = novaQtd();
      depoisDeItem = false;
      i = depois;
      continue;
    }

    const igual = igualOntem(i);
    if (igual) {
      repetirOntem.push(temDona ? atual : null);
      i += igual;
      continue;
    }

    if (t === 'nao' && /^(comi|tomei|bebi|jantei|almocei|lanchei|teve|tinha)$/.test(T[i + 1]?.t ?? '')) {
      while (!corte(i) && !['e', 'mas', 'so'].includes(T[i].t)) i++;
      continue;
    }

    if (t === 'sem') {
      i = pularLigacao(i + 1);
      i += alimento(i)?.n ?? (corte(i) ? 0 : 1);
      continue;
    }

    if (Object.hasOwn(MAIS_OU_MENOS, t)) {
      q.tamanho *= MAIS_OU_MENOS[t];
      q.qtd = null;
      i++;
      continue;
    }

    // quantidade
    const num = numero(i);
    if (num) {
      fecharDesconhecido();
      depoisDeItem = false;
      q = { ...novaQtd(), qtd: num.v, tamanho: q.tamanho };
      i += num.n;
      if (T[i]?.t === 'de' && num.v < EM_GRAMAS && !medida(i + 1)) q.nomeMedida = ultimaMedida;
      continue;
    }

    // medida, só quando vem comida logo depois ("2 fatias de pão"); senão a palavra pode ser a própria comida ("bife")
    const med = medida(i);
    const aqui = alimento(i);
    const op = opcao(i, q.qtd !== null);
    const nomeInteiro = op?.inteiro && op.n > (med?.n ?? 0); // "prato de domingo" é o nome, não um prato de algo
    if (med && !nomeInteiro) {
      let j = i + med.n;
      const mais = eMeio(j);
      j += mais.n;
      const tam = TAMANHOS[T[pularLigacao(j)]?.s];
      if (tam) j = pularLigacao(j) + 1;
      j = pularLigacao(j);
      const comida = alimento(j) ?? opcao(j, true);
      const outra = !comida && !corte(j) && !aqui;
      if ((comida && (!aqui || j + comida.n >= i + aqui.n)) || outra) {
        fecharDesconhecido();
        ultimaMedida = med.nome;
        q = { qtd: (q.qtd ?? 1) + mais.v, nomeMedida: med.nome, tamanho: q.tamanho * (tam ?? 1), palavraTamanho: null };
        depoisDeItem = false;
        i = j;
        continue;
      }
    }

    // opção do cardápio
    if (op && op.palavras >= (aqui?.palavras ?? 0)) {
      fecharDesconhecido();
      if (q.qtd !== 0) guardar(copiarItens(op.o.itens, q.qtd ?? 1));
      q = novaQtd();
      depoisDeItem = true;
      i += op.n;
      continue;
    }

    if (aqui) {
      // "torta de frango" com "torta" desconhecida é um prato, não um frango
      if (desconhecido && ehLigacao(T[i - 1].t)) {
        desconhecido.ate = i + aqui.n;
        i += aqui.n;
        continue;
      }
      fecharDesconhecido();
      i += aqui.n;
      const mais = eMeio(i);
      if (mais.n) { q.qtd = (q.qtd ?? 1) + mais.v; i += mais.n; }
      const lerTamanho = () => {
        while (Object.hasOwn(TAMANHOS, T[i]?.s ?? '')) {
          q.tamanho *= TAMANHOS[T[i].s];
          q.palavraTamanho = T[i].s;
          i++;
        }
      };
      lerTamanho();
      // quantidade depois do nome: "arroz 150 g", "frango (140 g)", "banana 2"
      if (q.qtd === null && !q.nomeMedida) {
        let j = i;
        while (T[j]?.mudo || PREPARO.has(T[j]?.s) || (/^(com|sem)$/.test(T[j]?.t) && T[j + 1]?.t === 'gas') || T[j]?.t === 'gas') j++;
        const n2 = numero(j);
        if (n2) {
          const m2 = medida(j + n2.n);
          let k = j + n2.n + (m2?.n ?? 0);
          if (m2 ? !ehLigacao(T[k]?.t) : corte(k)) {
            while (T[k]?.mudo) k++;
            q.qtd = n2.v;
            q.nomeMedida = m2?.nome ?? null;
            i = k;
            lerTamanho();
          }
        }
      }
      if (aqui.a === AGUA) {
        const porMedida = MEDIDAS[q.nomeMedida]?.[0];
        aguaMl += Math.round((q.qtd ?? 1) * (ML_AGUA[q.nomeMedida ?? 'unidade'] ?? porMedida ?? 250));
      } else if (q.qtd !== 0) guardar([montar(aqui.a, q)]);
      q = novaQtd();
      depoisDeItem = true;
      continue;
    }

    if (Object.hasOwn(TAMANHOS, s)) {
      q.tamanho *= TAMANHOS[s];
      q.palavraTamanho = s;
      i++;
      continue;
    }

    if (VAGAS.has(s) && !desconhecido) {
      vagas.push({ texto: T[i].orig, qtd: q.qtd ?? 1, refeicao: temDona ? atual : null });
      q = novaQtd();
      i++;
      continue;
    }

    if (ehLigacao(t) && desconhecido) { i++; continue; }
    if (IGNORAR.has(t)) {
      fecharDesconhecido();
      if (t === 'e' || t === 'com') depoisDeItem = false;
      i++;
      continue;
    }

    if (depoisDeItem || s.length < 2) { i++; continue; }
    desconhecido ??= { de: i, ate: i + 1 };
    desconhecido.ate = i + 1;
    i++;
  }
  fecharDesconhecido();
  entregarSemDono(atual);
  naoAchei.forEach((x) => { x.refeicao ??= atual; });
  for (const itens of Object.values(refeicoes)) {
    // "churrasco, 300 g de picanha": a carne dita vale; o churrasco era só a ocasião.
    const k = itens.findIndex((x) => x.chave === OCASIAO);
    if (k >= 0 && itens.some((x) => x.chave !== OCASIAO && x.por100g.prot >= 15)) itens.splice(k, 1);
  }
  for (const v of vagas) if (!refeicoes[v.refeicao ?? atual].length) naoAchei.push({ ...v, refeicao: v.refeicao ?? atual });

  return { dia, refeicoes, naoAchei, repetirOntem: [...new Set(repetirOntem.map((x) => x ?? atual))], aguaMl: Math.min(aguaMl, 10000), pesoKg, exercicios };
}
