// No iPhone, a aba do Safari e o ícone da Tela de Início guardam dados separados.
// Quem começa pela aba perde tudo ao instalar, então a página pede o ícone primeiro.
export function precisaInstalar({ nativo, comoApp, navegador, toques }) {
  if (nativo || comoApp) return false;
  return /iPhone|iPad|iPod/.test(navegador) || (/Macintosh/.test(navegador) && toques > 1); // o iPad se apresenta como Mac
}
