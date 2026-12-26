// O que depende do aparelho: guardar, avisar, compartilhar. No navegador, cada um tem um substituto simples.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';
import { carregarLigacao, guardarLigacao } from './claude.js';
import { criarGuarda } from './guarda.js';
import { precisaInstalar } from './instalar.js';

export const noAparelho = Capacitor.isNativePlatform();
export const noClaude = false; // a versão dentro do Claude troca este arquivo por src/claude/aparelho.js
export const guarda = criarGuarda(Preferences);
export const carregarClaude = () => carregarLigacao(Preferences);
export const guardarClaude = (l) => guardarLigacao(Preferences, l);

const comoApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const instalarAntes = precisaInstalar({ nativo: noAparelho, comoApp, navegador: navigator.userAgent, toques: navigator.maxTouchPoints });
if (comoApp && !noAparelho) navigator.storage?.persist?.().catch(() => {}); // pede ao Safari para não limpar os dados sozinho

export async function permitirAvisos() {
  if (!noAparelho) return false;
  const { display } = await LocalNotifications.requestPermissions();
  return display === 'granted';
}

let vez = Promise.resolve();
export function agendarAvisos(lista) {
  if (!noAparelho) return;
  vez = vez.then(async () => {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    if (lista.length) {
      await LocalNotifications.schedule({
        notifications: lista.map(({ id, quando }) => ({ id, title: 'O que você comeu hoje?', body: 'Uma frase com o dia inteiro já resolve.', schedule: { at: quando } })),
      });
    }
  }).catch((e) => console.error('avisos', e));
}

export async function entregarArquivo(nome, texto) {
  if (noAparelho) {
    const { uri } = await Filesystem.writeFile({ path: nome, data: texto, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: nome, files: [uri] });
    return;
  }
  const arquivo = new File([texto], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    await navigator.share({ files: [arquivo] }).catch((e) => { if (e.name !== 'AbortError') throw e; }); // desistir não é erro
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function aoVoltar(fn) {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && fn());
  if (noAparelho) App.addListener('resume', fn);
}
