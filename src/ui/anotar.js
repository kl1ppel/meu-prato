// O caminho de uma anotação: a frase é lida na hora, no aparelho. Se o Claude estiver ligado,
// ele responde depois o que o app não conhece e lê as fotos. Nada disso pede conferência.
import { useEffect, useRef, useState } from 'preact/hooks';
import { REFEICOES, agora, refeicaoDaHora, somarDias } from '../lib/datas.js';
import * as E from '../lib/estado.js';
import { perguntar } from '../lib/claude.js';
import { aoVoltar } from '../lib/aparelho.js';
import { reduzirFoto } from '../lib/foto.js';
import { somar } from '../lib/itens.js';
import { lerFrase } from '../lib/leitor.js';
import { fmt } from '../lib/numeros.js';

// O que entrou no dia entre dois momentos: ['Almoço: 420 kcal', 'Caminhada: 168 kcal gastas', 'Água: 500 ml'].
function novidades(antes, depois, dia) {
  const [a, b] = [E.diaDe(antes, dia), E.diaDe(depois, dia)];
  const peso = (d) => d.pesos.find((p) => p.data === dia)?.kg;
  const partes = REFEICOES.map((r) => {
    const novos = b[r.id].slice(a[r.id].length);
    return novos.length && `${r.nome}: ${fmt(somar(novos).kcal)} kcal`;
  });
  for (const x of E.exerciciosDo(b).slice(E.exerciciosDo(a).length)) partes.push(`${x.nome}: ${fmt(x.kcal)} kcal gastas`);
  if (b.aguaMl > a.aguaMl) partes.push(`Água: ${fmt(b.aguaMl - a.aguaMl)} ml`);
  if (peso(depois) !== peso(antes)) partes.push(`Peso: ${fmt(peso(depois), 1)} kg`);
  return partes.filter(Boolean);
}

export function usarAnotacao({ dados, catalogo, dia, hoje, mudar, ligacao }) {
  const [resposta, setResposta] = useState(null); // {linhas, dia, nada}
  const [falhas, setFalhas] = useState({}); // id da dúvida → por que o Claude não respondeu
  const [foto, setFoto] = useState(null); // {url, dia, pedido, lendo, erro}
  const emCurso = useRef(new Set());
  const refeicao = () => (dia === hoje ? refeicaoDaHora(agora()) : 'almoco');

  function anotarFrase(frase) {
    const leitura = lerFrase(frase, catalogo, { refeicao: refeicao() });
    const r = mudar((d) => E.aplicarFrase(d, leitura, dia, frase), true);
    if (!r) {
      setResposta({ linhas: ['Não achei comida nem exercício nessa frase. Tente algo como “2 ovos e 1 pão” ou “caminhei 40 min”.'], dia, nada: true });
      return false;
    }
    const alvo = somarDias(dia, leitura.dia);
    const linhas = novidades(r.antes, r.depois, alvo);
    setResposta({ linhas, dia: alvo, nada: !linhas.length });
    return true;
  }

  async function pedirAjuda(grupo) {
    const ids = grupo.map((d) => d.id);
    ids.forEach((id) => emCurso.current.add(id));
    try {
      const respostas = await perguntar(ligacao, { texto: grupo[0].frase, refeicao: grupo[0].refeicao, desconhecidos: grupo.map(({ texto, qtd }) => ({ texto, qtd })) });
      // Entra no mesmo "Desfazer" da frase. Se já não der, desfazer devolve a pergunta para a pessoa.
      const r = mudar((d) => E.responderDuvidas(d, grupo, respostas), true, (d) => E.responderDuvidas(d, grupo, []));
      const linhas = r ? novidades(r.antes, r.depois, grupo[0].dia) : [];
      if (linhas.length) setResposta({ linhas, dia: grupo[0].dia });
    } catch (e) {
      setFalhas((f) => ({ ...f, ...Object.fromEntries(ids.map((id) => [id, e.message])) }));
    } finally {
      ids.forEach((id) => emCurso.current.delete(id));
    }
  }

  // Uma pergunta por frase. O que ficou de uma vez sem internet vai quando ela voltar.
  const duvidas = dados?.duvidas ?? [];
  const comClaude = (d) => ligacao && !d.semResposta && !falhas[d.id];
  useEffect(() => {
    const grupos = {};
    for (const d of duvidas) if (comClaude(d) && !emCurso.current.has(d.id)) (grupos[`${d.dia} ${d.frase}`] ??= []).push(d);
    Object.values(grupos).forEach(pedirAjuda);
  }, [dados?.duvidas, ligacao, falhas]);
  useEffect(() => {
    const denovo = () => setFalhas((f) => (Object.keys(f).length ? {} : f));
    aoVoltar(denovo);
    addEventListener('online', denovo);
  }, []);
  useEffect(() => setFalhas({}), [ligacao]);

  async function enviarFoto(f) {
    setFoto({ ...f, lendo: true, erro: '' });
    try {
      const pedido = f.pedido ?? { foto: await reduzirFoto(f.arquivo), texto: f.texto, refeicao: f.refeicao };
      f = { ...f, pedido };
      const itens = await perguntar(ligacao, pedido);
      if (!itens.length) throw new Error('Não achei comida nessa foto.');
      const r = mudar((d) => itens.reduce((x, { refeicao, item }) => E.adicionar(x, f.dia, refeicao, [item]), d), true);
      setResposta({ linhas: novidades(r.antes, r.depois, f.dia), dia: f.dia });
      largarFoto(f);
    } catch (e) {
      setFoto({ ...f, lendo: false, erro: e.message });
    }
  }
  const largarFoto = (f) => { URL.revokeObjectURL(f.url); setFoto(null); };

  return {
    resposta, foto, falhas,
    perguntando: duvidas.filter(comClaude),
    duvidas: duvidas.filter((d) => !comClaude(d)),
    anotarFrase,
    anotarFoto: ligacao && ligacao.fotos !== false ? (arquivo, texto) => enviarFoto({ arquivo, texto, dia, refeicao: refeicao(), url: URL.createObjectURL(arquivo) }) : null,
    repetirFoto: () => enviarFoto(foto),
    largarFoto: () => largarFoto(foto),
    limparResposta: () => setResposta(null),
  };
}
