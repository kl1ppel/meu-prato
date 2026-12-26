// Desenha loja/icone.svg nos tamanhos que o app e a loja pedem.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const png = (tamanho) => sharp('loja/icone.svg', { density: 144 }).resize(tamanho, tamanho).flatten({ background: '#ffc928' }).png();
await mkdir('loja/gerado', { recursive: true });
await png(1024).toFile('loja/gerado/icone.png');
// Tela de abertura: só a cor, para virar o app sem piscar.
await sharp({ create: { width: 512, height: 512, channels: 3, background: '#ffc928' } }).png().toFile('loja/gerado/abertura.png');
