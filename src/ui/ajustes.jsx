import { useRef, useState } from 'preact/hooks';
import * as E from '../lib/estado.js';
import { calcularMeta } from '../lib/meta.js';
import { exportar, importar } from '../lib/copia.js';
import { fmt, lerNumero } from '../lib/numeros.js';
import { conferirLigacao, lerLigacao } from '../lib/claude.js';
import { entregarArquivo, noAparelho, noClaude, permitirAvisos } from '../lib/aparelho.js';
import { Campo, Escolha } from './comum.jsx';

const LIMITES = { idade: [10, 110], alturaCm: [100, 230], pesoMetaKg: [30, 300], pesoKg: [30, 300], metaManual: [800, 6000] };
const dentro = (campo, n) => n !== null && n >= LIMITES[campo][0] && n <= LIMITES[campo][1];

// Serve ao primeiro uso (com o peso de hoje) e aos ajustes.
export function FormPerfil({ perfil, pesoKg, comPeso, botao, aoSalvar }) {
  const [f, setF] = useState({
    sexo: perfil?.sexo ?? 'm', idade: perfil?.idade ?? '', alturaCm: perfil?.alturaCm ?? '', pesoMetaKg: perfil ? fmt(perfil.pesoMetaKg, 1) : '',
    pesoKg: pesoKg ? fmt(pesoKg, 1) : '', fixa: perfil?.metaManual != null, metaManual: perfil?.metaManual ?? '',
  });
  const [salvo, setSalvo] = useState(false);
  const por = (campo) => (e) => { const { value } = e.currentTarget; setSalvo(false); setF((x) => ({ ...x, [campo]: value })); };
  const n = Object.fromEntries(Object.keys(LIMITES).map((k) => [k, lerNumero(f[k])]));
  const corpoOk = ['idade', 'alturaCm', 'pesoKg'].every((k) => dentro(k, n[k]));
  const ok = corpoOk && dentro('pesoMetaKg', n.pesoMetaKg) && (!f.fixa || dentro('metaManual', n.metaManual));
  const calculada = corpoOk ? calcularMeta({ sexo: f.sexo, ...n }).meta : null;
  const entrada = (campo, modo = 'numeric') => <input id={`perfil-${campo}`} inputMode={modo} autocomplete="off" value={f[campo]} onInput={por(campo)} />;
  return (
    <form class="form" onSubmit={(e) => {
      e.preventDefault();
      if (!ok) return;
      aoSalvar({ sexo: f.sexo, idade: n.idade, alturaCm: n.alturaCm, pesoMetaKg: n.pesoMetaKg, metaManual: f.fixa ? Math.round(n.metaManual) : null }, n.pesoKg);
      setSalvo(true);
    }}>
      <Escolha rotulo="Sexo, para a conta das calorias" valor={f.sexo} opcoes={[['f', 'Feminino'], ['m', 'Masculino']]} aoMudar={(sexo) => { setSalvo(false); setF((x) => ({ ...x, sexo })); }} />
      <div class="dupla">
        <Campo rotulo="Idade">{entrada('idade')}</Campo>
        <Campo rotulo="Altura, em cm">{entrada('alturaCm')}</Campo>
        {comPeso && <Campo rotulo="Peso hoje, em kg">{entrada('pesoKg', 'decimal')}</Campo>}
        <Campo rotulo="Peso que você quer">{entrada('pesoMetaKg', 'decimal')}</Campo>
      </div>
      <Escolha rotulo="Meta de calorias" valor={f.fixa} opcoes={[[false, 'Calcular para mim'], [true, 'Já tenho a minha']]} aoMudar={(fixa) => { setSalvo(false); setF((x) => ({ ...x, fixa })); }} />
      {f.fixa ? <Campo rotulo="Calorias por dia">{entrada('metaManual')}</Campo>
        : <p class="nota">{calculada ? `${fmt(calculada)} kcal por dia, para perder perto de meio quilo por semana.` : 'Preencha os dados acima para ver a conta.'}</p>}
      <button class="botao largo" disabled={!ok}>{botao}</button>
      <p role="status" class="nota">{salvo && 'Guardado.'}</p>
    </form>
  );
}

export function Restaurar({ temDados, aoRestaurar }) {
  const arquivo = useRef(null);
  const [pronta, setPronta] = useState(null);
  const [erro, setErro] = useState('');
  async function ler(e) {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!f) return;
    setErro('');
    try {
      const dados = importar(await f.text());
      if (temDados) setPronta(dados);
      else aoRestaurar(dados);
    } catch (x) {
      setErro(x.message);
    }
  }
  return (
    <>
      <input id="arquivo-copia" ref={arquivo} type="file" accept=".json,application/json" hidden onChange={ler} />
      {pronta ? <div class="linha"><p>Trocar tudo que está no app por essa cópia?</p>
        <button type="button" class="botao" onClick={() => { aoRestaurar(pronta); setPronta(null); }}>Trocar tudo</button>
        <button type="button" class="texto" onClick={() => setPronta(null)}>Cancelar</button></div>
        : <button type="button" class="botao claro" onClick={() => arquivo.current.click()}>Restaurar cópia</button>}
      <p role="alert" class="nota perigo">{erro}</p>
    </>
  );
}

function Claude({ ligacao, aoLigar }) {
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');
  const [indo, setIndo] = useState(false);
  async function ligar(e) {
    e.preventDefault();
    const nova = lerLigacao(texto);
    if (!nova) { setAviso('Esse endereço está incompleto. Copie desde o https:// até o fim do código.'); return; }
    setAviso('');
    setIndo(true);
    try {
      await conferirLigacao(nova);
      aoLigar(nova);
      setTexto('');
    } catch (x) {
      setAviso(x.message);
    }
    setIndo(false);
  }
  return (
    <section><h2>Claude</h2>
      {ligacao ? <>
        <p class="fraco">Ligado. Toque na câmera, na tela Hoje, para anotar pela foto. Comida que o app não conhece ele pergunta ao Claude. Só essa foto ou essa frase sai do aparelho.</p>
        <button class="texto perigo" onClick={() => aoLigar(null)}>Desligar</button>
      </> : <form class="form" onSubmit={ligar}>
        <p class="fraco">Lê a foto do prato e a comida que o app não conhece. Precisa de internet e de um servidor seu, com a sua chave do Claude.</p>
        <Campo rotulo="Endereço da ligação"><input id="ligacao" type="url" autocomplete="off" autocapitalize="off" spellcheck={false} value={texto} onInput={(e) => setTexto(e.currentTarget.value)} /></Campo>
        <button class="botao largo" disabled={!texto.trim() || indo}>{indo ? 'Ligando…' : 'Ligar'}</button>
      </form>}
      <p role="alert" class="nota perigo">{aviso}</p>
    </section>
  );
}

export function Ajustes({ dados, hoje, ligacao, aoLigar, aoMudar, aoRestaurar }) {
  const [aviso, setAviso] = useState('');
  const [avisoCopia, setAvisoCopia] = useState('');
  const { lembrete } = dados;
  async function ligar(ligado) {
    if (ligado && !(await permitirAvisos())) {
      setAviso('O iPhone não deixou. Libere em Ajustes > Notificações > Meu Prato.');
      return;
    }
    setAviso('');
    aoMudar((d) => ({ ...d, lembrete: { ...d.lembrete, ligado } }));
  }
  return (
    <main class="pagina">
      <h1>Ajustes</h1>
      <section><h2>Você e a meta</h2>
        <FormPerfil perfil={dados.perfil} pesoKg={E.pesoEm(dados, hoje)} botao="Guardar" aoSalvar={(perfil) => aoMudar((d) => ({ ...d, perfil }))} />
      </section>
      {noClaude ? <>
        <section><h2>Claude</h2><p class="fraco">{ligacao
          ? 'Ligado pela sua assinatura. Toque na câmera, na tela Hoje, para anotar pela foto. Comida que o app não conhece ele pergunta ao Claude. Cada pergunta gasta um pouco do seu limite de uso.'
          : 'Não consegui ligar o Claude agora. O resto do app funciona.'}</p></section>
        <section><h2>Avisos no iPhone</h2>
          <p class="fraco">São uma tarefa agendada na sua conta do Claude. Ela vê o que falta anotar e avisa. Para mudar o horário ou desligar, abra <a href="https://claude.ai/code/routines" target="_blank" rel="noopener">as tarefas agendadas</a>. No iPhone, deixe ligado no app do Claude, em Settings &gt; Notifications, a opção Scheduled tasks.</p>
        </section>
      </> : <Claude ligacao={ligacao} aoLigar={aoLigar} />}
      {noAparelho && <section><h2>Lembrete</h2>
        <p class="fraco">Um aviso por dia, e só quando o dia tem menos de três refeições anotadas.</p>
        <div class="dupla">
          <Escolha rotulo="Aviso" valor={lembrete.ligado} opcoes={[[false, 'Desligado'], [true, 'Ligado']]} aoMudar={ligar} />
          <Campo rotulo="Horário"><input id="lembrete-hora" type="time" value={lembrete.hora} onChange={(e) => { const { value } = e.currentTarget; if (value) aoMudar((d) => ({ ...d, lembrete: { ...d.lembrete, hora: value } })); }} /></Campo>
        </div>
        <p role="status" class="nota">{aviso}</p>
      </section>}
      {dados.meus.length > 0 && <section><h2>Alimentos aprendidos</h2>
        <ul class="lista">{dados.meus.map((m) => <li key={m.chave}><span>{m.nome}<small>{fmt(m.por100g.kcal * (m.unidades[0].gramas / 100))} kcal por {m.unidades[0].nome}{m.fonte === 'claude' && ', estimado pelo Claude'}</small></span>
          <button class="texto perigo" aria-label={`Esquecer ${m.nome}`} onClick={() => aoMudar((d) => E.esquecer(d, m.chave))}>Esquecer</button></li>)}</ul>
      </section>}
      <section><h2>Seus dados</h2>
        <p class="fraco">{noClaude ? 'Ficam nesta página, na sua conta do Claude, e aparecem em qualquer aparelho em que você entrar.' : 'Ficam só neste aparelho. Guarde uma cópia de vez em quando: se o app for apagado, eles vão junto.'}</p>
        <div class="linha">
          <button class="botao claro" onClick={() => { setAvisoCopia(''); entregarArquivo(`meu-prato-${hoje}.json`, exportar(dados)).catch((e) => { if (!/cancel/i.test(e?.message ?? '')) setAvisoCopia('Não consegui gerar a cópia.'); }); }}>Guardar cópia</button>
          <Restaurar temDados aoRestaurar={aoRestaurar} />
        </div>
        <p role="status" class="nota perigo">{avisoCopia}</p>
      </section>
      <section class="sobre"><p>Valores da Tabela Brasileira de Composição de Alimentos (TACO, 4ª edição, NEPA/Unicamp). Os marcados como aproximados são médias. As metas são estimativas e não substituem um nutricionista.</p></section>
    </main>
  );
}
