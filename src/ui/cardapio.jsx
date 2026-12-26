import { useState } from 'preact/hooks';
import { REFEICOES } from '../lib/datas.js';
import * as E from '../lib/estado.js';
import { descreverQtd, nutrientesDo, somar } from '../lib/itens.js';
import { lerFrase } from '../lib/leitor.js';
import { fmt } from '../lib/numeros.js';
import { Folha } from './comum.jsx';
import { EditorItem } from './editor.jsx';

function FolhaOpcao({ refeicao, opcao, catalogo, aoSalvar, aoApagar, aoFechar }) {
  const [nome, setNome] = useState(opcao?.nome ?? '');
  const [itens, setItens] = useState(opcao?.itens ?? []);
  const [frase, setFrase] = useState('');
  const [editando, setEditando] = useState(null);
  const lida = frase.trim() ? lerFrase(frase, catalogo, { refeicao: refeicao.id }) : null;
  const novos = lida ? Object.values(lida.refeicoes).flat() : [];
  const todos = [...itens, ...novos];
  const t = somar(todos);
  const item = itens.find((i) => i.id === editando);
  const pronto = nome.trim() && todos.length > 0;
  return (
    <Folha titulo={opcao ? 'Mudar opção' : `Nova opção: ${refeicao.nome.toLowerCase()}`} aoFechar={aoFechar}>
      <label class="campo"><span>Nome</span><input id="opcao-nome" autocomplete="off" value={nome} placeholder="Shake da manhã" onInput={(e) => setNome(e.currentTarget.value)} /></label>
      {itens.length > 0 && <ul class="itens">{itens.map((i) => <li key={i.id}><button onClick={() => setEditando(i.id)}>
        <span>{i.nome}<small>{descreverQtd(i)}</small></span><span>{fmt(nutrientesDo(i).kcal)}</span></button></li>)}</ul>}
      <label class="campo"><span>{itens.length ? 'Juntar mais' : 'O que vai nela'}</span>
        <textarea id="opcao-frase" rows="2" value={frase} placeholder="1 scoop de whey, 300 ml de leite e 1 banana" onInput={(e) => setFrase(e.currentTarget.value)} /></label>
      <div role="status">
        {novos.length > 0 && <p class="nota">Entendi: {novos.map((i) => `${i.nome} (${descreverQtd(i)})`).join('; ')}.</p>}
        {lida?.naoAchei.length > 0 && <p class="nota">Não conheço: {lida.naoAchei.map((n) => n.texto).join(', ')}. Anote uma vez na tela Hoje para eu aprender.</p>}
      </div>
      <p class="editor-kcal"><b>{fmt(t.kcal)}</b> kcal <span>{fmt(t.prot)} g de proteína</span></p>
      <button class="botao largo" disabled={!pronto} onClick={() => aoSalvar(nome.trim().slice(0, 60), todos)}>Guardar no cardápio</button>
      {opcao && <button class="texto perigo" onClick={aoApagar}>Apagar do cardápio</button>}
      {item && <EditorItem item={item} catalogo={catalogo} aoFechar={() => setEditando(null)}
        aoMudar={(novo) => setItens((l) => l.map((i) => (i.id === novo.id ? novo : i)))}
        aoApagar={() => { setItens((l) => l.filter((i) => i.id !== item.id)); setEditando(null); }} />}
    </Folha>
  );
}

export function Cardapio({ dados, catalogo, aoMudar }) {
  const [aberta, setAberta] = useState(null); // {refeicao, opcao?}
  const fechar = () => setAberta(null);
  return (
    <main class="pagina">
      <h1>Cardápio</h1>
      <p class="intro">O que está aqui aparece na tela Hoje com um toque, e também é entendido pelo nome nas suas frases.</p>
      {REFEICOES.map((r) => <section key={r.id}>
        <header class="titulo-acao"><h2>{r.nome}</h2><button class="texto" aria-label={`Nova opção em ${r.nome}`} onClick={() => setAberta({ refeicao: r })}>Nova opção</button></header>
        {dados.cardapio[r.id].length === 0 ? <p class="fraco">Nenhuma opção.</p> : <ul class="itens">
          {dados.cardapio[r.id].map((o) => <li key={o.id}><button onClick={() => setAberta({ refeicao: r, opcao: o })}>
            <span>{o.nome}<small>{o.itens.map((i) => i.nome).join(', ')}</small></span><span>{fmt(somar(o.itens).kcal)}</span></button></li>)}
        </ul>}
      </section>)}
      {aberta && <FolhaOpcao key={aberta.opcao?.id ?? aberta.refeicao.id} {...aberta} catalogo={catalogo} aoFechar={fechar}
        aoSalvar={(nome, itens) => { aoMudar((d) => (aberta.opcao ? E.trocarOpcao(d, aberta.refeicao.id, { ...aberta.opcao, nome, itens }) : E.salvarOpcao(d, aberta.refeicao.id, nome, itens))); fechar(); }}
        aoApagar={() => { aoMudar((d) => E.apagarOpcao(d, aberta.refeicao.id, aberta.opcao.id)); fechar(); }} />}
    </main>
  );
}
