// Ajusta o projeto que o "cap add ios" gera: português, só em pé, ícone, cor de abertura e versão.
// node scripts/ios.mjs [pasta ios/App]
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function trocar(texto, de, para, oQue) {
  if (!de.test(texto)) throw new Error(`O modelo do Capacitor mudou: não achei ${oQue}.`);
  return texto.replace(de, para);
}

export function ajustarPlist(p) {
  p = trocar(p, /(CFBundleDevelopmentRegion<\/key>\s*<string>)[^<]*/, '$1pt-BR', 'o idioma');
  p = trocar(p, /(UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>)[^<]*/, '$1arm64', 'o tipo de aparelho');
  p = trocar(p, /(UISupportedInterfaceOrientations<\/key>\s*<array>)[\s\S]*?(\s*<\/array>)/, '$1\n\t\t<string>UIInterfaceOrientationPortrait</string>$2', 'as orientações');
  if (!p.includes('ITSAppUsesNonExemptEncryption')) p = trocar(p, /<\/dict>\s*<\/plist>\s*$/, '\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n</dict>\n</plist>\n', 'o fim do arquivo');
  if (!p.includes('NSCameraUsageDescription')) p = trocar(p, /<\/dict>\s*<\/plist>\s*$/, '\t<key>NSCameraUsageDescription</key>\n\t<string>Para anotar a refeição pela foto do prato.</string>\n</dict>\n</plist>\n', 'o fim do arquivo');
  return p;
}

export function ajustarProjeto(p, { versao, build }) {
  p = trocar(p, /MARKETING_VERSION = [^;]*;/g, `MARKETING_VERSION = ${versao};`, 'a versão');
  return trocar(p, /CURRENT_PROJECT_VERSION = [^;]*;/g, `CURRENT_PROJECT_VERSION = ${build};`, 'o número da montagem');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raiz = process.argv[2] ?? 'ios/App';
  const editar = (caminho, fn) => writeFileSync(join(raiz, caminho), fn(readFileSync(join(raiz, caminho), 'utf8')));
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  editar('App/Info.plist', ajustarPlist);
  editar('App.xcodeproj/project.pbxproj', (p) => ajustarProjeto(p, { versao: version, build: process.env.GITHUB_RUN_NUMBER ?? '1' }));
  copyFileSync('loja/gerado/icone.png', join(raiz, 'App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'));
  for (const n of ['', '-1', '-2']) copyFileSync('loja/gerado/abertura.png', join(raiz, `App/Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`));
}
