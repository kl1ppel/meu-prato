// Monta www/ (o que vai dentro do app). Com --pagina, monta pagina/ (a versão para Safari). Com --claude, monta claude/ (a página dentro do Claude).
// Com --servir, abre um servidor local e remonta a cada mudança.
import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { prepararPagina } from './pagina.mjs';
import { montarClaude } from './claude.mjs';

const servir = process.argv.includes('--servir');
const pagina = process.argv.includes('--pagina');
if (process.argv.includes('--claude')) {
  await montarClaude('claude');
  process.exit();
}
const saida = pagina ? 'pagina' : 'www';
await rm(saida, { recursive: true, force: true });
await mkdir(`${saida}/fontes`, { recursive: true });
await cp('src/index.html', `${saida}/index.html`);
await cp('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', `${saida}/fontes/archivo.woff2`);

const opcoes = {
  entryPoints: { app: 'src/app.jsx' },
  outdir: saida, bundle: true, format: 'iife', target: ['safari16'],
  jsx: 'automatic', jsxImportSource: 'preact',
  minify: !servir, legalComments: 'none', external: ['*.woff2'], logLevel: 'info',
};
if (servir) {
  const ctx = await esbuild.context(opcoes);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: saida, port: Number(process.env.PORT) || 5190 });
  console.log(`Meu Prato em http://localhost:${port}`);
} else await esbuild.build(opcoes);
if (pagina) await prepararPagina(saida);
