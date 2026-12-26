import { useRef, useState } from 'preact/hooks';
import { REFEICOES, dataMedia, nomeDia, refeicaoDaHora, somarDias, agora } from '../lib/datas.js';
import * as E from '../lib/estado.js';
import { criarItem, descreverQtd, nutrientesDo, somar } from '../lib/itens.js';
import { lerFrase } from '../lib/leitor.js';
import { fmt, lerNumero } from '../lib/numeros.js';
import { contasDoDia } from '../lib/progresso.js';
import { Icone } from './comum.jsx';
import { EditorItem } from './editor.jsx';

const kcalDe = (itens) => fmt(somar(itens).kcal);
const largura = (parte, todo) => `${Math.min(100, Math.max(0, todo > 0 ? (parte / todo) * 100 : 0))}%`;

function Topo({ dia, hoje, contas, aoMudarDia }) {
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
      </div>
    </>
  );
}

function Duvida({ duvida, catalogo, aoEscolher, aoEnsinar, aoDispensar }) {
  const [kcal, setKcal] = useState('');
  const valor = lerNumero(kcal);
  const parecidos = catalogo.parecidos(duvida.texto);
  return (
    <form class="duvida" onSubmit={(e) => { e.preventDefault(); if (valor > 0 && valor <= 900) aoEnsinar(valor); }}>
      <p>Não conheço <b>{duvida.texto}</b>.</p>
      {parecidos.length > 0 && <div class="chips" role="group" aria-label="Você quis dizer">
        {parecidos.map((a) => <button type="button" key={a.chave} onClick={() => aoEscolher(a)}>{a.nome}</button>)}
      </div>}
      <div class="linha">
        <label class="campo"><span>Calorias em 1</span><input id={`kcal-${duvida.id}`} inputMode="numeric" autocomplete="off" value={kcal} onInput={(e) => setKcal(e.currentTarget.value)} /></label>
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
          <span>{i.nome}<small>{descreverQtd(i)}{i.fonte === 'aproximado' ? ', aproximado' : ''}</small></span><span>{fmt(nutrientesDo(i).kcal)}</span>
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

function contar(leitura, antes, depois, dia) {
  const alvo = somarDias(dia, leitura.dia);
  const partes = REFEICOES.map((r) => {
    const novos = E.diaDe(depois, alvo)[r.id].slice(E.diaDe(antes, alvo)[r.id].length);
    return novos.length ? `${r.nome}: ${kcalDe(novos)} kcal` : null;
  });
  if (leitura.aguaMl) partes.push(`Água: ${fmt(leitura.aguaMl)} ml`);
  if (leitura.pesoKg) partes.push(`Peso: ${fmt(leitura.pesoKg, 1)} kg`);
  return partes.filter(Boolean);
}

export function Hoje({ dados, catalogo, dia, hoje, aoMudarDia, aoMudar, aoDesfazer, podeDesfazer }) {
  const [frase, setFrase] = useState('');
  const [resposta, setResposta] = useState(null); // {linhas, ontem}
  const [duvidas, setDuvidas] = useState([]);
  const [aberta, setAberta] = useState(null);
  const [editando, setEditando] = useState(null); // {refeicao, id}
  const campo = useRef(null);
  const contas = contasDoDia(dados, dia);
  const item = editando && E.diaDe(dados, dia)[editando.refeicao].find((i) => i.id === editando.id);

  function enviar(e) {
    e?.preventDefault();
    if (!frase.trim()) return;
    const leitura = lerFrase(frase, catalogo, { refeicao: dia === hoje ? refeicaoDaHora(agora()) : 'almoco' });
    const depois = E.aplicarFrase(dados, leitura, dia);
    const linhas = contar(leitura, dados, depois, dia);
    if (!linhas.length && !leitura.naoAchei.length) {
      setResposta({ linhas: ['Não achei comida nessa frase. Tente algo como “2 ovos e 1 pão”.'], nada: true });
      return;
    }
    if (depois !== dados) aoMudar(() => depois, true);
    setResposta({ linhas, ontem: leitura.dia < 0, nada: !linhas.length });
    setDuvidas(leitura.naoAchei.map((n, i) => ({ ...n, id: `${Date.now()}-${i}`, dia: somarDias(dia, leitura.dia) })));
    setFrase('');
    campo.current?.blur();
  }
  const resolver = (duvida, mudanca) => {
    if (mudanca) aoMudar(mudanca);
    setDuvidas((l) => l.filter((d) => d !== duvida));
  };

  return (
    <main>
      <div class="campo-amarelo">
        <Topo dia={dia} hoje={hoje} contas={contas} aoMudarDia={(d) => { setResposta(null); setDuvidas([]); setAberta(null); aoMudarDia(d); }} />
        <form class="frase" onSubmit={enviar}>
          <label for="frase">O que você comeu?</label>
          <div>
            <textarea id="frase" ref={campo} rows="2" enterkeyhint="send" value={frase}
              placeholder="Exemplo: café foi 2 ovos e 1 pão, almoço arroz, feijão e bife"
              onInput={(e) => setFrase(e.currentTarget.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.isComposing && enviar(e)} />
            <button aria-label="Anotar" disabled={!frase.trim()}><Icone nome="enviar" /></button>
          </div>
        </form>
        <div role="status">
          {resposta && resposta.linhas.length > 0 && <div class="resposta">
            <p>{resposta.ontem && 'No dia anterior. '}{resposta.linhas.join(' · ')}</p>
            {!resposta.nada && podeDesfazer && <button class="texto" onClick={() => { aoDesfazer(); setResposta(null); setDuvidas([]); }}>Desfazer</button>}
          </div>}
        </div>
        {duvidas.map((d) => <Duvida key={d.id} duvida={d} catalogo={catalogo}
          aoEscolher={(a) => resolver(d, (x) => E.adicionar(x, d.dia, d.refeicao, [criarItem(a, a.unidades[0], a.porcao * d.qtd)]))}
          aoEnsinar={(kcal) => resolver(d, (x) => E.aprender(x, d.dia, { ...d, kcal }))}
          aoDispensar={() => resolver(d)} />)}
      </div>
      <div class="refeicoes">
        {REFEICOES.map((r) => <Refeicao key={r.id} refeicao={r} dia={dia} dados={dados} hoje={hoje} aberta={aberta === r.id}
          aoAbrir={setAberta} aoMudar={aoMudar} aoEditar={(refeicao, id) => setEditando({ refeicao, id })} />)}
      </div>
      {item && <EditorItem key={item.id} item={item} catalogo={catalogo} refeicao={editando.refeicao}
        aoMudar={(novo) => aoMudar((d) => E.trocarItem(d, dia, editando.refeicao, novo))}
        aoMover={(para) => { aoMudar((d) => E.moverItem(d, dia, editando.refeicao, para, item.id)); setEditando({ refeicao: para, id: item.id }); }}
        aoApagar={() => { aoMudar((d) => E.apagarItem(d, dia, editando.refeicao, item.id)); setEditando(null); }}
        aoFechar={() => setEditando(null)} />}
    </main>
  );
}
