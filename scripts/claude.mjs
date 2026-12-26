// Monta a página que mora dentro do Claude: o mesmo app, com os dados na conta e as perguntas pela assinatura.
import * as esbuild from 'esbuild';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const caminho = (x) => fileURLToPath(new URL(x, import.meta.url));
const BUSCA = 'Diário de calorias em português. A pessoa escreve o que comeu, ou manda a foto do prato, e a página separa as refeições e soma calorias e proteína. Tem cardápio próprio, água, exercício, peso e gráficos de progresso. Topo amarelo com as calorias que restam no dia.';

// O Claude escolhe o tema com data-theme; o app só conhece o do aparelho. Repete as mesmas cores para os dois casos.
export function temas(css) {
  const claro = css.match(/:root \{([^}]*)\}/)[1].replace(/color-scheme:[^;]*;/, '');
  const escuro = css.match(/@media \(prefers-color-scheme: dark\) \{\s*:root \{([^}]*)\}/)[1];
  return `:root[data-theme=light] { color-scheme: light; ${claro.trim()} }\n:root[data-theme=dark] { color-scheme: dark; ${escuro.trim()} }\n`;
}

export const paginaDoClaude = (html) => html.replace(', viewport-fit=cover', '').replace('</title>', `</title>\n<meta name="claude:search" content="${BUSCA}">`);

const trocas = {
  name: 'versao-do-claude',
  setup(b) {
    b.onResolve({ filter: /\/aparelho\.js$/ }, () => ({ path: caminho('../src/claude/aparelho.js') }));
    b.onResolve({ filter: /archivo\.woff2$/ }, () => ({ path: caminho('../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2') }));
  },
};

export async function montarClaude(saida) {
  await rm(saida, { recursive: true, force: true });
  await mkdir(saida);
  await esbuild.build({
    entryPoints: { app: 'src/app.jsx' }, outdir: saida, bundle: true, format: 'iife', target: ['safari16'], charset: 'utf8',
    jsx: 'automatic', jsxImportSource: 'preact', legalComments: 'none', loader: { '.woff2': 'dataurl' }, plugins: [trocas], logLevel: 'info',
  });
  await writeFile(`${saida}/app.css`, `${await readFile(`${saida}/app.css`, 'utf8')}\n${temas(await readFile('src/app.css', 'utf8'))}`);
  await writeFile(`${saida}/index.html`, paginaDoClaude(await readFile('src/index.html', 'utf8')));
}
