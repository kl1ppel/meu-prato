// Exercício = {id, nome, minutos (ou null), kcal, fonte: 'estimado'|'dito', porMinuto (só no estimado)}
// Gasto = (MET − 1) × peso × horas. O −1 tira o que o corpo gastaria parado: é o que o relógio chama de calorias ativas,
// e o repouso já está na meta. MET de 2024 Adult Compendium of Physical Activities (pacompendium.com).
import { palavras, singular, ehLigacao } from './texto.js';

export const MAX_MINUTOS = 600;
export const MAX_KCAL = 5000;
const KM_POR_PASSO = 0.0007;

const conjunto = (texto) => new Set(texto.split(/\s+/).filter(Boolean));
const limitar = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)));

// nome, MET, minutos de um treino comum, jeitos de dizer, km/h de quem não disse o tempo
const ATIVIDADES = [
  ['Caminhada', 3.8, 30, 'caminhada, caminhei, caminhar, caminhando, andei, andar, andando', 5],
  ['Corrida', 8.5, 30, 'corrida, corri, correr, correndo, trote, cooper', 8.4],
  ['Esteira', 4.8, 30, 'esteira', 6],
  ['Bicicleta', 7, 30, 'bicicleta, bike, ciclismo, pedal, pedalada, pedalei, pedalar, pedalando', 18],
  ['Bicicleta ergométrica', 6.8, 30, 'bicicleta ergométrica, bike ergométrica, ergométrica'],
  ['Spinning', 9, 45, 'spinning, aula de bike'],
  ['Elíptico', 5, 30, 'elíptico, transport'],
  ['Escada', 6.8, 10, 'escada, escadaria, simulador de escada'],
  ['Remo', 5, 20, 'remo, remei, remar, remador, remando'],
  ['Musculação', 3.5, 60, 'musculação, malhei, malhar, malhando, malhação, levantei peso'],
  ['Academia', 3.5, 60, 'academia, acad'],
  ['Treino', 3.5, 60, 'treino, treinei, treinar, treinando'],
  ['Crossfit', 7.5, 50, 'crossfit, cross fit, cross'],
  ['Treino funcional', 5, 50, 'funcional, treino funcional, circuito, hiit, calistenia'],
  ['Corda', 8.3, 10, 'corda'],
  ['Alongamento', 2.3, 15, 'alongamento, alonguei, alongar'],
  ['Yoga', 2.3, 60, 'yoga, ioga'],
  ['Pilates', 2.8, 60, 'pilates'],
  ['Natação', 5.8, 45, 'natação, nadei, nadar, nadando', 2],
  ['Hidroginástica', 5.3, 45, 'hidroginástica, hidro'],
  ['Futebol', 7, 60, 'futebol, futsal, fut, society, joguei bola, jogar bola'],
  ['Basquete', 6, 60, 'basquete'],
  ['Vôlei', 4, 60, 'vôlei, voleibol'],
  ['Vôlei de praia', 8, 60, 'vôlei de praia, futevôlei'],
  ['Handebol', 8, 60, 'handebol'],
  ['Tênis', 6.8, 60, 'tênis'],
  ['Beach tennis', 6, 60, 'beach tennis, beach tênis, beach'],
  ['Padel', 6, 60, 'padel, paddle'],
  ['Tênis de mesa', 4, 30, 'tênis de mesa, ping pong, pingue pongue'],
  ['Luta', 5.3, 60, 'luta, lutei, jiu jitsu, jiu, judô, karatê, muay thai, boxe, kickboxing, taekwondo, capoeira, mma'],
  ['Dança', 5, 60, 'dança, dancei, dançar, dançando, balé, ballet, forró, samba'],
  ['Zumba', 7.3, 50, 'zumba, aeróbica, ginástica aeróbica, jump, step'],
  ['Trilha', 5.3, 90, 'trilha'],
  ['Escalada', 5.8, 60, 'escalada, escalei, escalar'],
  ['Patins', 7, 40, 'patins, patinação, patinei, patinar'],
  ['Skate', 5, 40, 'skate'],
  ['Surfe', 3, 60, 'surfe, surf, surfei, surfar'],
  ['Faxina', 3.3, 60, 'faxina, faxinei'],
  ['Exercício', 5, 30, 'exercício, atividade física, aula, joguei, jogar, pratiquei, praticar, queimei, gastei'],
];

const chaveDe = (jeito) => palavras(jeito).filter((p) => !ehLigacao(p)).map(singular).join(' ');
// A palavra vaga cede o lugar à mais exata: "gastei" < "academia" < "esteira".
const VAGAS = conjunto('exercicio aula joguei jogar pratiquei praticar queimei gastei andei andar andando').add('atividade fisica');
const GERAIS = conjunto('academia acad treino treinei treinar treinando');
const nivelDe = (chave) => (VAGAS.has(chave) ? 0 : GERAIS.has(chave) ? 1 : 2);
const porTexto = new Map(ATIVIDADES.flatMap(([nome, met, comum, jeitos, kmh]) =>
  jeitos.split(', ').map(chaveDe).map((chave) => [chave, { nome, met, comum, kmh, chave, nivel: nivelDe(chave) }])));

const FEITO = conjunto('corri caminhei pedalei nadei malhei treinei dancei remei lutei escalei patinei surfei alonguei'); // o verbo já diz que fez
const SO_CITA = conjunto('treino treinar'); // junto com as vagas, sozinhas não dizem que houve exercício
const FUI = conjunto('fui fiz fazer fazendo voltei cheguei vim estive tive teve comecei terminei dei');
const NAO_FEZ = conjunto('nao nem vou quero queria pretendo preciso amanha');
const CITA = conjunto('antes depois pre pos apos');
const LUGAR = conjunto('no na nos nas pro pra para por pelo pela um uma o meu minha');
const DA_NOME = conjunto('aula joguei jogar pratiquei praticar'); // "joguei peteca"
const FIM_DO_NOME = conjunto('com no na nos nas hoje ontem depois antes por durante pela pelo');
const PARAR = conjunto('comi comemos comendo tomei tomando bebi bebendo depois antes mas');
const CONTA = conjunto('gastei queimei gastando queimando foram foi deu deram uns umas cerca de quase aproximadamente total');
const MUSCULO = new Set([...conjunto('peito peitoral costas perna ombro braco biceps triceps quadriceps gluteo abdomen abdominais posterior panturrilha superior inferior membros')].map(singular));

// Lê os exercícios de uma frase já separada em palavras. As peças comuns vêm do leitor da comida.
export function criarLeitorDeExercicio(T, { numero, eMeio, corte, sequencia, comida, marca }) {
  const t = (i) => T[i]?.t ?? '';
  const ehLugar = (p) => ehLigacao(p) || LUGAR.has(p);
  const pularLugar = (i) => { while (!corte(i) && ehLugar(T[i].t)) i++; return i; };

  function atividade(i) {
    if (corte(i) || ehLigacao(T[i].t)) return null;
    const seq = sequencia(i, 3);
    for (let k = seq.length; k > 0; k--) {
      const a = porTexto.get(seq.slice(0, k).map((p) => p.s).join(' '));
      if (a) return { ...a, n: seq[k - 1].fim - i };
    }
    return null;
  }

  // "peito e tríceps" → onde termina, ou 0
  function musculos(i) {
    let fim = 0;
    for (let k = i; !corte(k); k++) {
      if (MUSCULO.has(T[k].s)) fim = k + 1;
      else if (t(k) !== 'e' && !ehLigacao(t(k))) break;
    }
    return fim;
  }

  // "40 min", "1h30", "1 hora e 20 minutos", "5 km", "10 mil passos", "320 kcal"
  function quantidade(i, jaTemExercicio = false) {
    const num = corte(i) ? null : numero(i);
    if (!num) return null;
    let { v } = num;
    let k = i + num.n;
    if (t(k) === 'mil') { v *= 1000; k++; }
    const achei = (o_que, valor, fim) => ({ o_que, v: valor, n: fim - i });
    if (/^(mins?|minut(inh)?os?)$/.test(t(k))) return achei('minutos', v, k + 1);
    if (/^(k|kms?|quilometros?)$/.test(t(k))) return achei('km', v, k + 1);
    if (/^(m|metros?)$/.test(t(k))) return achei('km', v / 1000, k + 1);
    if (/^passos?$/.test(t(k))) return achei('passos', v, k + 1);
    if (/^(kcals?|cal|calorias?)$/.test(t(k))) return achei('kcal', v, k + 1);
    const colado = /^h(\d{1,2})(m|min)?$/.exec(t(k)); // "1h30"
    if (colado) return achei('minutos', v * 60 + Number(colado[1]), k + 1);
    if (!/^(h|hs|hrs?|horas?)$/.test(t(k))) {
      // "20 de bike", "esteira 30": sem unidade são minutos
      const minutos = v >= 5 && v <= 300 && (corte(k) ? jaTemExercicio : t(k) === 'de' && atividade(pularLugar(k)));
      return minutos ? achei('minutos', v, k) : null;
    }
    k++;
    const meia = eMeio(k);
    if (meia.n) return achei('minutos', (v + meia.v) * 60, k + meia.n);
    const p = t(k) === 'e' ? k + 1 : k;
    const resto = corte(p) ? null : numero(p);
    if (resto && resto.v < 60) {
      const semUnidade = p + resto.n;
      const comUnidade = /^min/.test(t(semUnidade));
      const depois = semUnidade + (comUnidade ? 1 : 0);
      const deOutro = atividade(pularLugar(depois)); // "musculação 1 hora e 20 min de bike"
      if (deOutro ? !jaTemExercicio : comUnidade || corte(depois)) return achei('minutos', v * 60 + resto.v, depois);
    }
    return achei('minutos', v * 60, k);
  }

  // "corri no parque 30 min": o tempo que vem depois de onde, quando ou com quem.
  function adiante(i, dito) {
    for (let k = i; k <= i + 6 && !corte(k) && t(k) !== 'e'; k++) {
      const x = quantidade(k);
      if (x) return x.o_que in dito ? 0 : k;
      if (numero(k) || atividade(k) || /^(comi|tomei|bebi)$/.test(t(k)) || ehComida(k)) return 0;
    }
    return 0;
  }
  const ehComida = (i) => {
    if (t(i) === 'cachorro' && t(i + 1) !== 'quente') return false;
    if (t(i) === 'cafe' && /^d[oe]$/.test(t(i - 1))) return false; // "depois do café"
    return comida(i);
  };

  // O que vem antes de i: "na", "depois da", "fui na" → {lugar, palavra}
  function antesDe(i) {
    let k = i - 1;
    while (k >= 0 && !corte(k) && ehLugar(T[k].t)) k--;
    const artigo = /^(um|uma|o|a|meu|minha)$/;
    return { lugar: T.slice(k + 1, i).some((p) => !artigo.test(p.t)), palavra: k >= 0 && !corte(k) ? T[k].t : '' };
  }
  function naoFez(i) {
    for (let k = i - 1; k >= 0 && k >= i - 4 && !corte(k) && !T[k].mudo && !/^(e|mas)$/.test(T[k].t); k--) if (NAO_FEZ.has(T[k].t)) return true;
    return false;
  }

  // Devolve {n: quantas palavras ocupa, feito: o exercício, ou null se só foi citado}, ou null se não é exercício.
  return function exercicio(i) {
    if (corte(i) || T[i].mudo) return null;
    const dito = {};
    const nome = [];
    let achado = null;
    let musculo = false;
    let j = i;
    const temDito = () => Object.keys(dito).length > 0;

    // "40 min de esteira", "5 km em 30 min de corrida"
    for (let x = quantidade(j); x && !(x.o_que in dito); x = quantidade(j)) {
      dito[x.o_que] = x.v;
      j = pularLugar(j + x.n);
    }
    if (!atividade(j)) {
      const fim = musculos(j); // "peito e tríceps 1 hora": só com o tempo é treino; sem ele pode ser comida
      if (dito.passos) achado = porTexto.get('caminhada');
      else if (fim && (dito.minutos || quantidade(fim)?.o_que === 'minutos')) achado = porTexto.get('treino');
      else return null;
    }
    let citado = j;

    while (!corte(j)) {
      if (T[j].mudo) { j++; continue; }
      const x = quantidade(j, achado !== null);
      if (x) {
        if (x.o_que in dito) break;
        dito[x.o_que] = x.v;
        j += x.n;
        continue;
      }
      const a = atividade(j);
      if (a) {
        const outro = achado?.nivel > 0 && temDito() && !ehLugar(T[j - 1].t) && quantidade(pularLugar(j + a.n));
        if (outro) break;
        if (!achado || a.nivel > achado.nivel) achado = a;
        j += a.n;
        if (!temDito()) citado = j;
        continue;
      }
      const fim = achado.nivel < 2 && musculos(j);
      if (fim) {
        musculo = true;
        j = fim;
        if (!temDito()) citado = j;
        continue;
      }
      if (t(j) === 'e') break;
      const k = adiante(j, dito);
      if (!k && (PARAR.has(t(j)) || numero(j) || marca(j) || ehComida(j))) break;
      const ate = k || j + 1;
      nome.push(...T.slice(j, ate));
      j = ate;
    }

    // "musculação 1 hora, 320 kcal", "corri 30 min e gastei 310 calorias", "30 min de manhã e 30 min à noite"
    for (;;) {
      let k = j + (marca(j)?.n ?? 0);
      if (!/^([,.;\n]|e)$/.test(t(k))) break;
      k++;
      while (CONTA.has(t(k))) k++;
      const x = quantidade(k);
      const fim = k + (x?.n ?? 0);
      if (!x || (ehLigacao(t(fim)) && !marca(fim)) || atividade(pularLugar(fim)) || (x.o_que === 'kcal' && dito.kcal)) break;
      dito[x.o_que] = (dito[x.o_que] ?? 0) + x.v;
      j = fim;
    }

    if (naoFez(i)) return { n: j - i, feito: null };
    if (!temDito() && !FEITO.has(t(i))) {
      const { lugar, palavra } = antesDe(i);
      const vaga = (achado.nivel === 0 || SO_CITA.has(achado.chave)) && !musculo;
      if (CITA.has(palavra) || ((lugar || vaga) && !FUI.has(palavra))) return { n: citado - i, feito: null };
    }
    const { met, comum, kmh } = musculo ? porTexto.get('musculacao') : achado;
    const corteDoNome = nome.findIndex((p) => FIM_DO_NOME.has(p.t));
    const proprio = DA_NOME.has(achado.chave) ? nome.slice(0, corteDoNome < 0 ? undefined : corteDoNome).map((p) => p.orig).join(' ').replace(/^(de|do|da)\s+/i, '').slice(0, 40).trim() : '';
    return { n: j - i, feito: { nome: proprio ? proprio[0].toUpperCase() + proprio.slice(1) : musculo ? 'Musculação' : achado.nome, met, comum, kmh, ...dito } };
  };
}

export function criarExercicio({ nome, met, comum, kmh, minutos, km, passos, kcal }, pesoKg) {
  const distancia = km ?? (passos ? passos * KM_POR_PASSO : null);
  const pelaDistancia = distancia && kmh ? Math.min(MAX_MINUTOS, (distancia / kmh) * 60) : null;
  const tempo = minutos || pelaDistancia || (kcal ? null : comum);
  const base = { id: crypto.randomUUID(), nome, minutos: tempo ? limitar(tempo, 1, MAX_MINUTOS) : null };
  if (kcal) return { ...base, kcal: limitar(kcal, 1, MAX_KCAL), fonte: 'dito' };
  const gasto = (((met - 1) * pesoKg) / 60) * (pelaDistancia ?? base.minutos);
  return { ...base, kcal: limitar(gasto, 1, MAX_KCAL), fonte: 'estimado', porMinuto: Math.round((gasto / base.minutos) * 100) / 100 };
}

// Mudar o tempo refaz a estimativa. O número que a pessoa disse só muda se ela mudar.
export function mudarExercicio(ex, { minutos, kcal }) {
  if (kcal !== undefined) {
    const { porMinuto: _, ...resto } = ex;
    return { ...resto, kcal: limitar(kcal, 1, MAX_KCAL), fonte: 'dito' };
  }
  const novo = { ...ex, minutos: limitar(minutos, 1, MAX_MINUTOS) };
  return ex.fonte === 'estimado' ? { ...novo, kcal: limitar(ex.porMinuto * novo.minutos, 1, MAX_KCAL) } : novo;
}

export const somarExercicios = (lista) => Math.min(MAX_KCAL, lista.reduce((s, x) => s + x.kcal, 0));
