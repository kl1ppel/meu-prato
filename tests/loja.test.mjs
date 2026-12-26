import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFonte } from '../scripts/fonte.mjs';
import { ajustarPlist, ajustarProjeto } from '../scripts/ios.mjs';

const dados = { repo: 'fulano/meu-prato', versao: '1.2.0', build: '7', tamanho: 1234567, quando: new Date('2026-12-25T21:00:00Z'), novidades: 'Teste' };

test('a fonte da loja tem tudo que a AltStore exige', () => {
  const f = montarFonte(dados);
  assert.ok(f.name);
  const [app] = f.apps;
  for (const campo of ['name', 'bundleIdentifier', 'developerName', 'localizedDescription', 'iconURL']) assert.ok(app[campo], campo);
  assert.equal(app.bundleIdentifier, 'br.app.meuprato');
  assert.equal(app.developerName, 'fulano');
  assert.deepEqual(app.appPermissions, { entitlements: [], privacy: {} });
  assert.deepEqual(app.versions, [{
    version: '1.2.0', buildVersion: '7', date: '2026-12-25T21:00:00Z', localizedDescription: 'Teste',
    downloadURL: 'https://github.com/fulano/meu-prato/releases/download/v1.2.0/MeuPrato.ipa', size: 1234567, minOSVersion: '16.0',
  }]);
});

test('a fonte recusa repositório ou tamanho inválido', () => {
  assert.throws(() => montarFonte({ ...dados, repo: undefined }), /repositório/);
  assert.throws(() => montarFonte({ ...dados, tamanho: 0 }), /tamanho/);
});

const PLIST = `<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>UIRequiredDeviceCapabilities</key>
	<array>
		<string>armv7</string>
	</array>
	<key>UISupportedInterfaceOrientations</key>
	<array>
		<string>UIInterfaceOrientationPortrait</string>
		<string>UIInterfaceOrientationLandscapeLeft</string>
	</array>
	<key>UISupportedInterfaceOrientations~ipad</key>
	<array>
		<string>UIInterfaceOrientationLandscapeLeft</string>
	</array>
</dict>
</plist>`;

test('Info.plist em português, só em pé e para iPhone atual', () => {
  const p = ajustarPlist(PLIST);
  assert.match(p, /CFBundleDevelopmentRegion<\/key>\s*<string>pt-BR</);
  assert.match(p, /<string>arm64</);
  assert.doesNotMatch(p, /armv7/);
  assert.match(p, /ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.match(p, /NSCameraUsageDescription<\/key>\s*<string>[^<]+</); // sem isso o iPhone fecha o app ao abrir a câmera
  const iphone = p.match(/UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/)[1];
  assert.doesNotMatch(iphone, /Landscape/);
  assert.equal(ajustarPlist(p), p); // rodar de novo não muda nada
});

test('versão e número da montagem entram no projeto', () => {
  const p = ajustarProjeto('CURRENT_PROJECT_VERSION = 1;\nMARKETING_VERSION = 1.0;\nCURRENT_PROJECT_VERSION = 1;', { versao: '1.2.0', build: '7' });
  assert.equal(p, 'CURRENT_PROJECT_VERSION = 7;\nMARKETING_VERSION = 1.2.0;\nCURRENT_PROJECT_VERSION = 7;');
  assert.throws(() => ajustarProjeto('nada aqui', { versao: '1.2.0', build: '7' }), /versão/);
});
