// Diminui a foto antes de mandar: vai mais rápido, custa menos e sai sem o local onde foi tirada.
const LADO = 1232; // múltiplo de 28, o quadradinho em que o Claude divide a imagem

export async function reduzirFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(img.naturalWidth * escala));
    tela.height = Math.max(1, Math.round(img.naturalHeight * escala));
    tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
    return tela.toDataURL('image/jpeg', 0.8).split(',')[1];
  } catch {
    throw new Error('Não consegui abrir essa foto.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
