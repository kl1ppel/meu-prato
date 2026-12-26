import './app.css';
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { REFEICOES, agora, chaveDia } from './lib/datas.js';
import { criarCatalogo } from './lib/catalogo.js';
import { cardapioPadrao } from './lib/cardapio-padrao.js';
import * as E from './lib/estado.js';
import { criarGuarda } from './lib/guarda.js';
import { carregarLigacao, guardarLigacao } from './lib/claude.js';
import { planejarLembretes } from './lib/lembretes.js';
import { agendarAvisos, aoVoltar, instalarAntes, prefs } from './lib/aparelho.js';
import { Icone } from './ui/comum.jsx';
import { usarAnotacao } from './ui/anotar.js';
import { Hoje } from './ui/hoje.jsx';
import { Progresso } from './ui/progresso.jsx';
import { Cardapio } from './ui/cardapio.jsx';
import { Ajustes, FormPerfil, Restaurar } from './ui/ajustes.jsx';

const guarda = criarGuarda(prefs);
const TELAS = [['hoje', 'Hoje'], ['progresso', 'Progresso'], ['cardapio', 'Cardápio'], ['ajustes', 'Ajustes']];

function Instalar({ aoPular }) {
  return (
    <main class="boas-vindas">
      <div class="campo-amarelo"><h1>Ponha na Tela de Início.</h1><p>Assim ele abre como app, funciona sem internet e guarda seus dados no ícone.</p></div>
      <div class="pagina">
        <ol class="passos">
          <li>Toque em <b>Compartilhar</b>, o quadrado com a seta para cima. Se ele não aparecer, toque antes em <b>•••</b>.</li>
          <li>Escolha <b>Adicionar à Tela de Início</b> e confirme em <b>Adicionar</b>.</li>
          <li>Feche esta aba e abra o <b>Meu Prato</b> pelo ícone.</li>
        </ol>
        <p class="nota">O que você anotar nesta aba não passa para o ícone.</p>
        <button class="texto" onClick={aoPular}>Usar nesta aba mesmo assim</button>
      </div>
    </main>
  );
}

function BoasVindas({ aoComecar, aoRestaurar }) {
  return (
    <main class="boas-vindas">
      <div class="campo-amarelo"><h1>Comeu, contou, pronto.</h1><p>Escreva como você fala. O app separa as refeições e faz a conta, sem internet e sem cadastro.</p></div>
      <div class="pagina">
        <FormPerfil comPeso botao="Começar" aoSalvar={aoComecar} />
        <section><h2>Já usava antes?</h2><Restaurar aoRestaurar={aoRestaurar} /></section>
      </div>
    </main>
  );
}

function App() {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [tela, setTela] = useState('hoje');
  const [hoje, setHoje] = useState(() => chaveDia(agora()));
  const [dia, setDia] = useState(hoje);
  const [antes, setAntes] = useState(null); // para desfazer a última frase ou foto
  const [ligacao, setLigacao] = useState(null); // com o servidor do Claude, se a pessoa ligou
  const [instalar, setInstalar] = useState(instalarAntes);
  const atual = useRef(null);
  const antesRef = useRef(null);
  const hojeRef = useRef(hoje);

  const abrir = () => {
    setErro('');
    carregarLigacao(prefs).then(setLigacao, () => {});
    guarda.carregar().then((d) => { atual.current = d; setDados(d); }, (e) => setErro(e.message));
  };
  useEffect(abrir, []);

  // O dia vira com o app aberto: quem estava em "hoje" acompanha.
  useEffect(() => {
    const conferir = () => {
      const novo = chaveDia(agora());
      if (novo === hojeRef.current) return;
      const velho = hojeRef.current;
      hojeRef.current = novo;
      setHoje(novo);
      setDia((d) => (d === velho ? novo : d));
    };
    aoVoltar(conferir);
    const t = setInterval(conferir, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => { if (dados) agendarAvisos(planejarLembretes(dados, agora())); }, [dados, hoje]);

  // Devolve {antes, depois}, ou null se nada mudou. Com `senao`, a mudança entra no "Desfazer" que já existe;
  // se não houver um, desfazer leva a senao(velho).
  function mudar(fn, podeDesfazer = false, senao = null) {
    const velho = atual.current;
    const novo = fn(velho);
    if (novo === velho) return null;
    const volta = senao ? antesRef.current ?? senao(velho) : velho;
    atual.current = novo;
    setDados(novo);
    antesRef.current = podeDesfazer ? volta : null;
    setAntes(antesRef.current);
    guarda.salvar(velho, novo).then(() => setErro(''), () => setErro('Não consegui guardar a última mudança. Veja se o aparelho está sem espaço.'));
    return { antes: volta, depois: novo };
  }
  const mudarLigacao = (l) => { setLigacao(l); guardarLigacao(prefs, l); };

  const catalogo = useMemo(() => {
    if (!dados) return null;
    const cardapio = Object.fromEntries(REFEICOES.map((r) => [r.id, E.opcoesDe(dados, r.id, hoje)]));
    return criarCatalogo({ meus: dados.meus, porcoes: dados.porcoes, cardapio });
  }, [dados?.meus, dados?.porcoes, dados?.cardapio, hoje]);
  const anotacao = usarAnotacao({ dados, catalogo, dia, hoje, mudar, ligacao });

  if (!dados) return erro ? <main class="pagina"><h1>Meu Prato</h1><p>{erro} Seus dados não foram apagados.</p><button class="botao" onClick={abrir}>Tentar de novo</button></main> : null;
  if (!dados.perfil && instalar) return <Instalar aoPular={() => setInstalar(false)} />;
  if (!dados.perfil) {
    return <BoasVindas
      aoComecar={(perfil, kg) => mudar((d) => E.registrarPeso({ ...d, perfil, cardapio: cardapioPadrao(criarCatalogo()).cardapio }, hoje, kg))}
      aoRestaurar={(novo) => mudar(() => novo)} />;
  }
  const props = { dados, catalogo, hoje, aoMudar: mudar };
  const ir = (t) => { setTela(t); scrollTo(0, 0); };
  return (
    <>
      {erro && <p class="falha" role="alert">{erro}</p>}
      {tela === 'hoje' && <Hoje {...props} anotacao={anotacao} dia={dia} aoMudarDia={setDia} podeDesfazer={antes !== null} aoDesfazer={() => mudar(() => antes)} />}
      {tela === 'progresso' && <Progresso {...props} aoAbrirDia={(d) => { setDia(d); ir('hoje'); }} />}
      {tela === 'cardapio' && <Cardapio {...props} />}
      {tela === 'ajustes' && <Ajustes {...props} ligacao={ligacao} aoLigar={mudarLigacao} aoRestaurar={(novo) => { mudar(() => ({ ...novo, perfil: novo.perfil ?? atual.current.perfil })); setDia(hoje); ir('hoje'); }} />}
      <nav class="abas" aria-label="Telas">{TELAS.map(([id, nome]) =>
        <button key={id} aria-current={tela === id ? 'page' : undefined} onClick={() => ir(id)}><Icone nome={id} />{nome}</button>)}</nav>
    </>
  );
}

render(<App />, document.getElementById('app'));
