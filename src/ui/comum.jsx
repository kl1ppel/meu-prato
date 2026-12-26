import { useEffect, useRef } from 'preact/hooks';

const DESENHOS = {
  hoje: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></>,
  progresso: <path d="M4 19V11M10 19V5M16 19v-6M22 19H2" />,
  cardapio: <><path d="M6 3v7a2 2 0 0 0 4 0V3M8 3v18M17 21V3c-2.4 1.2-3.5 4-3.5 7.5S15 14 17 14" /></>,
  ajustes: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></>,
  esq: <path d="M15 5l-7 7 7 7" />,
  dir: <path d="M9 5l7 7-7 7" />,
  enviar: <path d="M12 20V5M5.5 11.5L12 5l6.5 6.5" />,
  camera: <><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.7l1.6-2.5h6.4L16.8 7h2.7A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /><circle cx="12" cy="12.8" r="3.6" /></>,
  feito: <path d="M4.5 12.5l5 5L19.5 7" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
};
export const Icone = ({ nome }) => <svg class="icone" viewBox="0 0 24 24" aria-hidden="true">{DESENHOS[nome]}</svg>;

// Folha que sobe do rodapé. O <dialog> prende o foco e fecha no Esc sozinho.
export function Folha({ titulo, aoFechar, children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} class="folha" aria-label={titulo} onClose={aoFechar} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div class="folha-corpo">
        <header class="folha-topo">
          <h2>{titulo}</h2>
          <button class="icone-botao" aria-label="Fechar" onClick={() => ref.current.close()}><Icone nome="fechar" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Campo({ rotulo, dica, children }) {
  return <label class="campo"><span>{rotulo}</span>{children}{dica && <small>{dica}</small>}</label>;
}

// Escolha entre poucas opções, sem abrir lista.
export function Escolha({ rotulo, valor, opcoes, aoMudar }) {
  return (
    <fieldset class="escolha">
      <legend>{rotulo}</legend>
      <div>{opcoes.map(([v, nome]) => <button type="button" key={v} aria-pressed={v === valor} onClick={() => aoMudar(v)}>{nome}</button>)}</div>
    </fieldset>
  );
}
