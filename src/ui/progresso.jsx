import { useState } from 'preact/hooks';
import { agora, refeicaoDaHora, dataCurta, letraSemana, nomeDia, dataDe } from '../lib/datas.js';
import * as E from '../lib/estado.js';
import { fmt, fmtVariacao, lerNumero } from '../lib/numeros.js';
import { aguaIdeal } from '../lib/meta.js';
import { contasDoDia, resumoDoPeriodo, sugestao } from '../lib/progresso.js';

const DIAS = 14;

function fraseDoDia({ registrado, resta, total, proteina }) {
  if (!registrado) return 'Nada registrado hoje ainda.';
  const falta = Math.round(proteina - total.prot);
  const calorias = resta >= 0 ? `Ainda cabem ${fmt(resta)} kcal` : `O dia passou ${fmt(-resta)} kcal da meta`;
  return `${calorias}${falta > 0 ? ` e faltam ${fmt(falta)} g de proteína.` : ' e a proteína do dia está completa.'}`;
}

function DiaDeHoje({ dados, hoje, aoMudar }) {
  const dia = E.diaDe(dados, hoje);
  const ideal = aguaIdeal(E.pesoEm(dados, hoje), dia.exercicioKcal);
  const ideia = sugestao(dados, hoje, refeicaoDaHora(agora()));
  const [treino, setTreino] = useState(null);
  const agua = (ml) => aoMudar((d) => E.mudarDia(d, hoje, { aguaMl: E.diaDe(d, hoje).aguaMl + ml }));
  return (
    <section>
      <h2>Hoje</h2>
      <p class="destaque">{fraseDoDia(contasDoDia(dados, hoje))}</p>
      {ideia && <div class="opcao-solta">
        <span><small>Do seu cardápio, o que mais ajuda agora:</small>{ideia.nome}<small>{fmt(ideia.kcal)} kcal, {fmt(ideia.prot)}{'\u00a0'}g de proteína</small></span>
        <button class="botao" aria-label={`Comi ${ideia.nome}`} onClick={() => aoMudar((d) => E.comer(d, hoje, ideia.refeicao, ideia.id))}>Comi isso</button>
      </div>}
      <div class="contador">
        <p><b>Água</b><span>{fmt(dia.aguaMl)} de {fmt(ideal)} ml</span></p>
        <div class="medidor agua"><i style={{ width: `${Math.min(100, (dia.aguaMl / ideal) * 100)}%` }} /></div>
        <div class="chips">
          <button onClick={() => agua(250)}>+ 250 ml</button><button onClick={() => agua(500)}>+ 500 ml</button>
          <button disabled={!dia.aguaMl} onClick={() => agua(-250)}>− 250 ml</button>
        </div>
      </div>
      <label class="campo em-linha"><span>Exercício de hoje, em kcal<small>{dados.perfil.metaManual ? 'Sua meta é fixa, então não soma nela.' : 'Soma na meta do dia.'}</small></span>
        <input id="treino" inputMode="numeric" autocomplete="off" placeholder="0" value={treino ?? (dia.exercicioKcal || '')}
          onInput={(e) => { setTreino(e.currentTarget.value); aoMudar((d) => E.mudarDia(d, hoje, { exercicioKcal: lerNumero(e.currentTarget.value) ?? 0 })); }}
          onBlur={() => setTreino(null)} />
      </label>
    </section>
  );
}

function Calorias({ dados, hoje, aoAbrirDia }) {
  const { dias, media, registrados, dentroDaMeta } = resumoDoPeriodo(dados, hoje, DIAS);
  const [visto, setVisto] = useState(null);
  const meta = dias.at(-1).meta;
  const teto = Math.max(meta, ...dias.map((d) => d.total.kcal)) * 1.08;
  const v = dias.find((d) => d.data === visto);
  return (
    <section>
      <h2>Calorias, últimos {DIAS} dias</h2>
      <p class="destaque">{media === null ? 'A média aparece depois do primeiro dia completo.' : `Média de ${fmt(media)} kcal por dia. ${fmt(dentroDaMeta)} de ${fmt(registrados)} ${registrados === 1 ? 'dia registrado ficou' : 'dias registrados ficaram'} na meta.`}</p>
      <p class="nota">Linha tracejada: meta de {fmt(meta)} kcal.</p>
      <div class="colunas">
        <div class="area">
          <div class="linha-meta" style={{ bottom: `${(meta / teto) * 100}%` }} />
          {dias.map((d) => <button key={d.data} aria-pressed={d.data === visto} class={d.data === hoje ? 'hoje' : ''}
            aria-label={`${nomeDia(d.data, hoje)}, ${dataCurta(d.data)}: ${d.registrado ? `${fmt(d.total.kcal)} kcal` : 'sem registro'}`}
            onClick={() => setVisto(d.data === visto ? null : d.data)} onPointerEnter={(e) => e.pointerType === 'mouse' && setVisto(d.data)}>
            <i style={{ height: `${(d.total.kcal / teto) * 100}%` }} />
          </button>)}
        </div>
        <div class="eixo" aria-hidden="true">{dias.map((d) => <span key={d.data}>{letraSemana(d.data)}<br />{dataDe(d.data).getDate()}</span>)}</div>
      </div>
      <div class="detalhe" role="status">
        {v ? <><span>{nomeDia(v.data, hoje)}, {dataCurta(v.data)}: {v.registrado ? `${fmt(v.total.kcal)} kcal, ${fmt(Math.abs(v.resta))} ${v.resta >= 0 ? 'abaixo' : 'acima'} da meta` : 'sem registro'}</span>
          <button class="texto" onClick={() => aoAbrirDia(v.data)}>Abrir dia</button></> : <span class="fraco">Toque numa coluna para ver o dia.</span>}
      </div>
    </section>
  );
}

const DIA_MS = 86400000;
function Linha({ pesos, alvo }) {
  const L = 340, A = 150, mx = 8, topo = 20, base = 22;
  const t = pesos.map((p) => dataDe(p.data).getTime());
  const valores = [...pesos.map((p) => p.kg), alvo];
  const min = Math.min(...valores) - 1;
  const max = Math.max(...valores) + 1;
  const x = (ms) => mx + ((ms - t[0]) / Math.max(DIA_MS, t.at(-1) - t[0])) * (L - 2 * mx);
  const y = (kg) => topo + ((max - kg) / (max - min)) * (A - topo - base);
  const pontos = pesos.map((p, i) => [x(t[i]), y(p.kg)]);
  const ultimo = pontos.at(-1);
  const abaixo = ultimo[1] < topo + 16;
  return (
    <svg class="linha-peso" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Peso de ${fmt(pesos[0].kg, 1)} kg em ${dataCurta(pesos[0].data)} até ${fmt(pesos.at(-1).kg, 1)} kg em ${dataCurta(pesos.at(-1).data)}; alvo ${fmt(alvo, 1)} kg`}>
      <line class="alvo" x1={mx} x2={L - mx} y1={y(alvo)} y2={y(alvo)} />
      <text x={mx} y={y(alvo) - 6}>alvo {fmt(alvo, 1)} kg</text>
      <polyline points={pontos.map((p) => p.join(',')).join(' ')} />
      {pontos.map(([cx, cy], i) => <circle key={pesos[i].data} cx={cx} cy={cy} r={i === pontos.length - 1 ? 5 : 3} />)}
      <text class="valor" x={ultimo[0]} y={abaixo ? ultimo[1] + 20 : ultimo[1] - 11} text-anchor="end">{fmt(pesos.at(-1).kg, 1)} kg</text>
      <text x={mx} y={A - 4}>{dataCurta(pesos[0].data)}</text>
      <text x={L - mx} y={A - 4} text-anchor="end">{dataCurta(pesos.at(-1).data)}</text>
    </svg>
  );
}

function Peso({ dados, hoje, aoMudar }) {
  const [texto, setTexto] = useState('');
  const kg = lerNumero(texto);
  const vale = kg >= 30 && kg <= 300;
  const { pesos, perfil } = dados;
  const variacao = pesos.length > 1 ? fmtVariacao(pesos.at(-1).kg - pesos[0].kg) : null;
  return (
    <section>
      <h2>Peso</h2>
      {pesos.length > 0 && <p class="destaque">{fmt(pesos.at(-1).kg, 1)} kg{variacao ? `, ${variacao} desde ${dataCurta(pesos[0].data)}.` : `, registrado em ${dataCurta(pesos.at(-1).data)}.`}</p>}
      <form class="linha" onSubmit={(e) => { e.preventDefault(); if (vale) { aoMudar((d) => E.registrarPeso(d, hoje, kg)); setTexto(''); } }}>
        <label class="campo"><span>Peso de hoje, em kg</span><input id="peso-hoje" inputMode="decimal" autocomplete="off" value={texto} onInput={(e) => setTexto(e.currentTarget.value)} /></label>
        <button class="botao" disabled={!vale}>Guardar</button>
      </form>
      {pesos.length > 1 && <Linha pesos={pesos.slice(-60)} alvo={perfil.pesoMetaKg} />}
      {pesos.length > 0 && <ul class="lista">
        {[...pesos].reverse().slice(0, 8).map((p) => <li key={p.data}><span>{fmt(p.kg, 1)} kg<small>{dataCurta(p.data)}</small></span>
          <button class="texto perigo" aria-label={`Apagar peso de ${dataCurta(p.data)}`} onClick={() => aoMudar((d) => E.apagarPeso(d, p.data))}>Apagar</button></li>)}
      </ul>}
    </section>
  );
}

export function Progresso(props) {
  return <main class="pagina"><h1>Progresso</h1><DiaDeHoje {...props} /><Calorias {...props} /><Peso {...props} /></main>;
}
