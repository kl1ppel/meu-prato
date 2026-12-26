// Monta www/ (o que vai dentro do app). Com --servir, abre um servidor local e remonta a cada mudança.
import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const servir = process.argv.includes('--servir');
await rm('www', { recursive: true, force: true });
await mkdir('www/fontes', { recursive: true });
await cp('src/index.html', 'www/index.html');
await cp('node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', 'www/fontes/archivo.woff2');

const opcoes = {
  entryPoints: { app: 'src/app.jsx' },
  outdir: 'www', bundle: true, format: 'iife', target: ['safari16'],
  jsx: 'automatic', jsxImportSource: 'preact',
  minify: !servir, legalComments: 'none', external: ['*.woff2'], logLevel: 'info',
};
if (servir) {
  const ctx = await esbuild.context(opcoes);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: 'www', port: Number(process.env.PORT) || 5190 });
  console.log(`Meu Prato em http://localhost:${port}`);
} else await esbuild.build(opcoes);
