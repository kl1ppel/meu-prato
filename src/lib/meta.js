// O gasto do dia é o de um dia sem exercício; o exercício entra só quando a pessoa registra.
const FATOR_DIA = 1.2;
const DEFICIT = 500;
const PISO = { m: 1500, f: 1200 };

// Mifflin-St Jeor
export function calcularMeta({ sexo, idade, alturaCm, pesoKg }) {
  const basal = 10 * pesoKg + 6.25 * alturaCm - 5 * idade + (sexo === 'm' ? 5 : -161);
  const gasto = basal * FATOR_DIA;
  return { gasto: Math.round(gasto), meta: Math.max(PISO[sexo] ?? PISO.f, Math.round(gasto - DEFICIT)) };
}

// Meta fixa (de um plano de nutricionista, por exemplo) já conta o treino: o exercício não soma.
export const metaDoDia = (perfil, pesoKg, exercicioKcal = 0) =>
  perfil.metaManual ?? calcularMeta({ ...perfil, pesoKg }).meta + exercicioKcal;

// 1,6 g por kg do peso-meta (ou do atual, se for menor): segura músculo e fome no déficit.
export function proteinaIdeal(pesoKg, pesoMetaKg) {
  const kg = pesoMetaKg && pesoMetaKg < pesoKg ? pesoMetaKg : pesoKg;
  return Math.round((kg * 1.6) / 5) * 5;
}

export const aguaIdeal = (pesoKg, exercicioKcal = 0) => Math.round((pesoKg * 35 + exercicioKcal) / 50) * 50;
