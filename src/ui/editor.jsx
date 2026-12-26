import { useState } from 'preact/hooks';
import { MAX_GRAMAS, ajustar, gramasDo, nutrientesDo, trocarUnidade } from '../lib/itens.js';
import { REFEICOES } from '../lib/datas.js';
import { fmt, lerNumero } from '../lib/numeros.js';
import { Folha } from './comum.jsx';

export const FONTE = { aproximado: 'aproximado', meu: 'ensinado por você', claude: 'estimado pelo Claude' };

// Cada mudança vale na hora; não há o que confirmar.
export function EditorItem({ item, catalogo, refeicao, aoMudar, aoMover, aoApagar, aoFechar }) {
  const [digitado, setDigitado] = useState(null);
  const unidades = [...(catalogo.porChave(item.chave)?.unidades ?? [])];
  if (!unidades.some((u) => u.nome === item.unidade.nome)) unidades.unshift(item.unidade);
  if (!unidades.some((u) => u.nome === 'g')) unidades.push({ nome: 'g', plural: 'g', gramas: 1 });
  const n = nutrientesDo(item);
  const mudar = (novo) => { setDigitado(null); aoMudar(novo); };
  const digitar = (e) => {
    setDigitado(e.currentTarget.value);
    const qtd = lerNumero(e.currentTarget.value);
    if (qtd > 0 && qtd * item.unidade.gramas <= MAX_GRAMAS) aoMudar({ ...item, qtd });
  };
  return (
    <Folha titulo={item.nome} aoFechar={aoFechar}>
      <p class="editor-kcal"><b>{fmt(n.kcal)}</b> kcal <span>{fmt(n.prot)} g de proteína, {fmt(n.carb)} g de carboidrato, {fmt(n.gord)} g de gordura</span></p>
      <div class="passo">
        <button aria-label="Menos" onClick={() => mudar(ajustar(item, -1))}>−</button>
        <input id="qtd-item" aria-label={`Quantidade em ${item.unidade.plural}`} inputMode="decimal" autocomplete="off"
          value={digitado ?? fmt(item.qtd, 2).replace(/\./g, '')} onInput={digitar} onBlur={() => setDigitado(null)} />
        <button aria-label="Mais" onClick={() => mudar(ajustar(item, 1))}>+</button>
        <span>{item.unidade.nome === 'g' ? 'gramas' : `${item.qtd < 2 ? item.unidade.nome : item.unidade.plural}, ${fmt(gramasDo(item))} g`}</span>
      </div>
      {unidades.length > 1 && <div class="chips" role="group" aria-label="Medida">
        {unidades.map((u) => <button key={u.nome} aria-pressed={u.nome === item.unidade.nome} onClick={() => u.nome !== item.unidade.nome && mudar(trocarUnidade(item, u))}>{u.nome === 'g' ? 'gramas' : u.nome}</button>)}
      </div>}
      {aoMover && <label class="campo"><span>Refeição</span>
        <select id="mover-item" value={refeicao} onChange={(e) => aoMover(e.currentTarget.value)}>
          {REFEICOES.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
      </label>}
      {FONTE[item.fonte] && <p class="nota">Valor {FONTE[item.fonte]}{item.fonte === 'aproximado' ? ': média de rótulos e tabelas, porque a tabela brasileira não traz esse alimento.' : '.'}</p>}
      <button class="texto perigo" onClick={aoApagar}>Apagar {item.nome.toLowerCase()}</button>
    </Folha>
  );
}
