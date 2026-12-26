// Escreve a fonte que a AltStore e a SideStore leem para mostrar e atualizar o app.
// node scripts/fonte.mjs <arquivo.ipa> <saida.json>   (GITHUB_REPOSITORY e GITHUB_RUN_NUMBER vêm do GitHub Actions)
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function montarFonte({ repo, versao, build, tamanho, quando, novidades }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('Falta o repositório (dono/nome).');
  if (!(tamanho > 0)) throw new Error('O tamanho do .ipa não pode ser zero.');
  const site = `https://github.com/${repo}`;
  const icone = `${site}/releases/latest/download/icone.png`;
  return {
    name: 'Meu Prato',
    subtitle: 'Calorias em uma frase.',
    iconURL: icone,
    website: site,
    tintColor: '#1f6b3a',
    apps: [{
      name: 'Meu Prato',
      bundleIdentifier: 'br.app.meuprato',
      developerName: repo.split('/')[0],
      subtitle: 'Calorias em uma frase.',
      localizedDescription: 'Escreva o que comeu do jeito que você fala: "café foi 2 ovos e 1 pão, almoço arroz, feijão e bife". O app separa as refeições e faz a conta.\n\nSeguiu o cardápio? Um toque em "Comi isso" e pronto.\n\n• Funciona sem internet, sem cadastro e sem anúncio\n• Medidas de casa: escumadeira, concha, colher, fatia\n• Aprende as suas porções e os alimentos que não conhece\n• Peso, água e calorias dos últimos 14 dias\n• Os dados ficam só no seu iPhone\n\nValores da tabela TACO (NEPA/Unicamp) e médias aproximadas. As metas são estimativas e não substituem um nutricionista.',
      iconURL: icone,
      tintColor: '#1f6b3a',
      category: 'lifestyle',
      versions: [{
        version: versao, buildVersion: build, date: quando.toISOString().replace(/\.\d+Z$/, 'Z'), localizedDescription: novidades,
        downloadURL: `${site}/releases/download/v${versao}/MeuPrato.ipa`, size: tamanho, minOSVersion: '16.0',
      }],
      appPermissions: { entitlements: [], privacy: {} },
    }],
    news: [],
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , ipa, saida] = process.argv;
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const fonte = montarFonte({
    repo: process.env.GITHUB_REPOSITORY, versao: version, build: process.env.GITHUB_RUN_NUMBER ?? '1',
    tamanho: statSync(ipa).size, quando: new Date(), novidades: readFileSync('loja/novidades.txt', 'utf8').trim(),
  });
  writeFileSync(saida, `${JSON.stringify(fonte, null, 2)}\n`);
}
