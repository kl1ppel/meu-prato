import { useRef, useState } from 'preact/hooks';
import { REFEICOES, dataMedia, nomeDia, somarDias } from '../lib/datas.js';
import * as E from '../lib/estado.js';
import { criarItem, descreverQtd, nutrientesDo, somar } from '../lib/itens.js';
import { fmt, lerNumero } from '../lib/numeros.js';
import { contasDoDia } from '../lib/progresso.js';
import { Icone } from './comum.jsx';
import { EditorExercicio, EditorItem } from './editor.jsx';

const SELO = { aproximado: ', aproximado', claude: ', estimado' };
const kcalDe = (itens) => fmt(somar(itens).kcal);
const largura = (parte, todo) => `${Math.min(100, Math.max(0, todo > 0 ? (parte / todo) * 100 : 0))}%`;

function Topo({ dia, hoje, contas, exercicios, gasto, aoMudarDia }) {
  const { total, resta, meta, proteina } = contas;
  return (
    <>
      <nav class="dias" aria-label="Dia">
        <button class="icone-botao" aria-label="Dia anterior" onClick={() => aoMudarDia(somarDias(dia, -1))}><Icone nome="esq" /></button>
        <h1>{nomeDia(dia, hoje)}<span>{dataMedia(dia)}</span></h1>
        <button class="icone-botao" aria-label="Próximo dia" disabled={dia === hoje} onClick={() => aoMudarDia(somarDias(dia, 1))}><Icone nome="dir" /></button>
      </nav>
      <p class="resta"><strong>{fmt(Math.abs(resta))}</strong><span>{resta < 0 ? 'kcal acima da meta' : 'kcal restantes'}</span></p>
      <div class="medidores">
        <div><p><span>Calorias</span><span>{fmt(total.kcal)} de {fmt(meta)}</span></p><div class="medidor"><i style={{ width: largura(total.kcal, meta) }} /></div></div>
        <div><p><span>Proteína</span><span>{fmt(total.prot)} de {fmt(proteina)} g</span></p><div class="medidor"><i style={{ width: largura(total.prot, proteina) }} /></div></div>
        {gasto > 0 && <p class="gasto"><span>{[...new Set(exercicios.map((x) => x.nome))].join(', ')}</span><span>{fmt(gasto)} kcal gastas</span></p>}
      </div>
    </>
  );
}

function Duvida({ duvida, quando, falha, catalogo, aoEscolher, aoEnsinar, aoDispensar }) {
  const [kcal, setKcal] = useState('');
  const valor = lerNumero(kcal);
  const parecidos = catalogo.parecidos(duvida.texto);
  return (
    <form class="duvida" onSubmit={(e) => { e.preventDefault(); if (valor > 0 && valor <= 900) aoEnsinar(valor); }}>
      <p>Não conheço <b>{duvida.texto}</b>{quando}.{falha && <small>{falha}</small>}</p>
      {parecidos.length > 0 && <div class="chips" role="group" aria-label="Você quis dizer">
        {parecidos.map((a) => <button type="button" key={a.chave} onClick={() => aoEscolher(a)}>{a.nome}</button>)}
      </div>}
      <div class="linha">
        <label class="campo"><span>Calorias em {duvida.emGramas ? '100 g' : '1'}</span><input id={`kcal-${duvida.id}`} inputMode="numeric" autocomplete="off" value={kcal} onInput={(e) => setKcal(e.currentTarget.value)} /></label>
        <button class="botao" disabled={!(valor > 0 && valor <= 900)}>Guardar</button>
        <button type="button" class="texto" onClick={aoDispensar}>Ignorar</button>
      </div>
    </form>
  );
}

function Refeicao({ refeicao, dia, dados, hoje, aberta, aoAbrir, aoMudar, aoEditar }) {
  const { id, nome } = refeicao;
  const itens = E.diaDe(dados, dia)[id];
  const opcoes = E.opcoesDe(dados, id, hoje);
  const anteriores = E.diaDe(dados, somarDias(dia, -1))[id];
  const [guardando, setGuardando] = useState(null);
  const vazia = itens.length === 0;
  const visiveis = aberta ? opcoes : vazia && id !== 'extras' ? opcoes.slice(0, 1) : [];
  const outras = opcoes.length - visiveis.length + (anteriores.length && !aberta ? 1 : 0);
  return (
    <section class={vazia ? 'refeicao' : 'refeicao feita'} aria-label={nome}>
      <header><h2>{nome}</h2>{!vazia && <p><b>{kcalDe(itens)}</b> kcal</p>}</header>
      {!vazia && <ul class="itens">
        {itens.map((i) => <li key={i.id}><button onClick={() => aoEditar(id, i.id)}>
          <span>{i.nome}<small>{descreverQtd(i)}{SELO[i.fonte]}</small></span><span>{fmt(nutrientesDo(i).kcal)}</span>
        </button></li>)}
      </ul>}
      {(visiveis.length > 0 || aberta) && <ul class="opcoes">
        {visiveis.map((o) => {
          const t = somar(o.itens);
          return <li key={o.id}>
            <span>{o.nome}<small>{fmt(t.kcal)} kcal, {fmt(t.prot)} g de proteína</small></span>
            <button class="botao" aria-label={`Comi ${o.nome}`} onClick={() => { aoMudar((d) => E.comer(d, dia, id, o.id)); aoAbrir(null); }}>Comi isso</button>
          </li>;
        })}
        {aberta && anteriores.length > 0 && <li key="anterior">
          <span>Igual ao dia anterior<small>{kcalDe(anteriores)} kcal</small></span>
          <button class="botao" aria-label="Comi igual ao dia anterior" onClick={() => { aoMudar((d) => E.repetirDiaAnterior(d, dia, id)); aoAbrir(null); }}>Comi isso</button>
        </li>}
        {aberta && opcoes.length + anteriores.length === 0 && <li key="nada"><span>Nenhuma opção no cardápio ainda.</span></li>}
      </ul>}
      <div class="acoes">
        {aberta
          ? <button class="texto" onClick={() => aoAbrir(null)}>Fechar opções</button>
          : outras > 0 && <button class="texto" onClick={() => aoAbrir(id)}>{vazia && visiveis.length ? 'Outras opções' : 'Do cardápio'}</button>}
        {!vazia && guardando === null && <button class="texto" onClick={() => setGuardando('')}>Guardar no cardápio</button>}
      </div>
      {guardando !== null && <form class="linha" onSubmit={(e) => {
        e.preventDefault();
        if (!guardando.trim()) return;
        aoMudar((d) => E.salvarOpcao(d, id, guardando.trim().slice(0, 60), itens));
        setGuardando(null);
      }}>
        <label class="campo"><span>Nome dessa refeição</span><input id={`guardar-${id}`} autocomplete="off" value={guardando} onInput={(e) => setGuardando(e.currentTarget.value)} /></label>
        <button class="botao" disabled={!guardando.trim()}>Guardar</button>
        <button type="button" class="texto" onClick={() => setGuardando(null)}>Cancelar</button>
      </form>}
    </section>
  );
}

function Exercicios({ exercicios, gasto, metaFixa, aoEditar }) {
  if (!exercicios.length) return <section class="refeicao" aria-label="Exercício"><header><h2>Exercício</h2></header><p class="nota">Escreva no campo lá de cima, como “caminhei 40 min”.</p></section>;
  return (
    <section class="refeicao feita" aria-label="Exercício">
      <header><h2>Exercício</h2><p><b>{fmt(gasto)}</b> kcal gastas</p></header>
      <ul class="itens">
        {exercicios.map((x) => <li key={x.id}><button onClick={() => aoEditar(x.id)}>
          <span>{x.nome}<small>{[x.minutos && `${fmt(x.minutos)} min`, x.fonte === 'estimado' && 'estimado'].filter(Boolean).join(', ')}</small></span><span>{fmt(x.kcal)}</span>
        </button></li>)}
      </ul>
      <p class="nota">{metaFixa ? 'Sua meta é fixa: o exercício não muda as calorias que restam.' : 'Já somado na meta do dia.'}</p>
    </section>
  );
}

function Foto({ foto, aoRepetir, aoLargar }) {
  return (
    <div class="duvida foto">
      <img src={foto.url} alt="Foto que você mandou" />
      <p>{foto.lendo ? 'Olhando a foto…' : foto.erro}</p>
      {!foto.lendo && <div class="acoes"><button class="botao" onClick={aoRepetir}>Tentar de novo</button><button class="texto" onClick={aoLargar}>Descartar</button></div>}
    </div>
  );
}

export function Hoje({ dados, catalogo, dia, hoje, anotacao, aoMudarDia, aoMudar, aoDesfazer, podeDesfazer }) {
  const { resposta, foto, falhas, perguntando, duvidas, anotarFrase, anotarFoto } = anotacao;
  const [frase, setFrase] = useState('');
  const [aberta, setAberta] = useState(null);
  const [editando, setEditando] = useState(null); // {refeicao, id}
  const [treino, setTreino] = useState(null); // id do exercício aberto
  const campo = useRef(null);
  const camera = useRef(null);
  const contas = contasDoDia(dados, dia);
  const exercicios = E.exerciciosDo(E.diaDe(dados, dia));
  const gasto = E.diaDe(dados, dia).exercicioKcal;
  const exercicio = exercicios.find((x) => x.id === treino);
  const item = editando && E.diaDe(dados, dia)[editando.refeicao].find((i) => i.id === editando.id);
  const deOutroDia = (d) => (d === dia ? '' : ` (${nomeDia(d, hoje).toLowerCase()}, ${dataMedia(d)})`);

  function enviar(e) {
    e?.preventDefault();
    if (!frase.trim() || !anotarFrase(frase)) return;
    setFrase('');
    campo.current?.blur();
  }
  function fotografar(e) {
    const arquivo = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!arquivo) return;
    anotarFoto(arquivo, frase.trim());
    setFrase('');
  }
  const resolver = (duvida, mudanca = (d) => d) => aoMudar((d) => E.dispensar(mudanca(d), duvida.id));

  return (
    <main>
      <div class="campo-amarelo">
        <Topo dia={dia} hoje={hoje} contas={contas} exercicios={exercicios} gasto={gasto} aoMudarDia={(d) => { anotacao.limparResposta(); setAberta(null); aoMudarDia(d); }} />
        <form class="frase" onSubmit={enviar}>
          <label for="frase">O que você comeu ou treinou?</label>
          <div class={anotarFoto ? 'com-camera' : undefined}>
            <textarea id="frase" ref={campo} rows="2" enterkeyhint="send" value={frase}
              placeholder="Exemplo: café foi 2 ovos e 1 pão, caminhei 40 min"
              onInput={(e) => setFrase(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.isComposing && enviar(e)} />
            {anotarFoto && <button type="button" class="camera" aria-label="Anotar pela foto" disabled={foto?.lendo} onClick={() => camera.current.click()}><Icone nome="camera" /></button>}
            <button aria-label="Anotar" disabled={!frase.trim()}><Icone nome="enviar" /></button>
          </div>
          {anotarFoto && <input id="foto" ref={camera} type="file" accept="image/*" hidden onChange={fotografar} />}
        </form>
        <div role="status">
          {resposta && resposta.linhas.length > 0 && <div class="resposta">
            <p>{resposta.dia !== dia && `Em ${dataMedia(resposta.dia)}. `}{resposta.linhas.join(' · ')}</p>
            {!resposta.nada && podeDesfazer && <button class="texto" onClick={() => { aoDesfazer(); anotacao.limparResposta(); }}>Desfazer</button>}
          </div>}
          {perguntando.length > 0 && <p class="pensando">Perguntando ao Claude: {perguntando.map((d) => d.texto).join(', ')}…</p>}
          {foto && <Foto foto={foto} aoRepetir={anotacao.repetirFoto} aoLargar={() => { setFrase((f) => f || foto.texto); anotacao.largarFoto(); }} />}
        </div>
        {duvidas.map((d) => <Duvida key={d.id} duvida={d} quando={deOutroDia(d.dia)} falha={falhas[d.id]} catalogo={catalogo}
          aoEscolher={(a) => resolver(d, (x) => E.adicionar(x, d.dia, d.refeicao, [criarItem(a, a.unidades[0], a.porcao * d.qtd)]))}
          aoEnsinar={(kcal) => resolver(d, (x) => E.aprender(x, d.dia, { ...d, kcal }))}
          aoDispensar={() => resolver(d)} />)}
      </div>
      <div class="refeicoes">
        {REFEICOES.map((r) => <Refeicao key={r.id} refeicao={r} dia={dia} dados={dados} hoje={hoje} aberta={aberta === r.id}
          aoAbrir={setAberta} aoMudar={aoMudar} aoEditar={(refeicao, id) => setEditando({ refeicao, id })} />)}
        <Exercicios exercicios={exercicios} gasto={gasto} metaFixa={dados.perfil.metaManual != null} aoEditar={setTreino} />
      </div>
      {item && <EditorItem key={item.id} item={item} catalogo={catalogo} refeicao={editando.refeicao}
        aoMudar={(novo) => aoMudar((d) => E.trocarItem(d, dia, editando.refeicao, novo))}
        aoMover={(para) => { aoMudar((d) => E.moverItem(d, dia, editando.refeicao, para, item.id)); setEditando({ refeicao: para, id: item.id }); }}
        aoApagar={() => { aoMudar((d) => E.apagarItem(d, dia, editando.refeicao, item.id)); setEditando(null); }}
        aoFechar={() => setEditando(null)} />}
      {exercicio && <EditorExercicio key={exercicio.id} exercicio={exercicio}
        aoMudar={(novo) => aoMudar((d) => E.trocarExercicio(d, dia, novo))}
        aoApagar={() => { aoMudar((d) => E.apagarExercicio(d, dia, exercicio.id)); setTreino(null); }}
        aoFechar={() => setTreino(null)} />}
    </main>
  );
}
