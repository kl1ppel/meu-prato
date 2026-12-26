// O que a versão para Safari tem a mais: ícone, tela cheia e funcionar sem internet.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const FUNDO = '#ffc928';

export function manifesto() {
  const icone = (n, purpose) => ({ src: `icone-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose });
  return {
    name: 'Meu Prato', short_name: 'Meu Prato', description: 'Calorias em uma frase.', lang: 'pt-BR',
    id: './', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
    background_color: FUNDO, theme_color: FUNDO,
    icons: [icone(192, 'any'), icone(512, 'any'), icone(512, 'maskable')],
  };
}

export function cabecalho(html) {
  return html.replace('</head>', `<meta name="description" content="Calorias em uma frase, sem internet e sem cadastro.">
<meta name="apple-mobile-web-app-title" content="Meu Prato">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#14130f">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icone-192.png">
<link rel="apple-touch-icon" href="icone-180.png">
<script>navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });</script>
</head>`);
}

export function montarSW(versao, arquivos) {
  return readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8')
    .replace('__VERSAO__', versao).replace('__ARQUIVOS__', JSON.stringify(arquivos));
}

export async function prepararPagina(pasta) {
  for (const n of [180, 192, 512]) await sharp('loja/gerado/icone.png').resize(n, n).png().toFile(`${pasta}/icone-${n}.png`);
  await writeFile(`${pasta}/manifest.webmanifest`, JSON.stringify(manifesto()));
  await writeFile(`${pasta}/index.html`, cabecalho(await readFile(`${pasta}/index.html`, 'utf8')));
  const nomes = (await readdir(pasta, { recursive: true, withFileTypes: true }))
    .filter((x) => x.isFile()).map((x) => `${x.parentPath}/${x.name}`.replaceAll('\\', '/').slice(pasta.length + 1)).filter((x) => x !== 'sw.js').sort();
  const conta = createHash('sha256');
  for (const n of nomes) conta.update(n).update(await readFile(`${pasta}/${n}`));
  await writeFile(`${pasta}/sw.js`, montarSW(conta.digest('hex').slice(0, 12), nomes.map((n) => (n === 'index.html' ? './' : n))));
}
