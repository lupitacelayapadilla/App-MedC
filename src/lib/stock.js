/** Unidades que se gastan en una semana, según horarios y días del medicamento. */
export function consumoSemanal(med) {
  const porToma = Number(med.porToma) > 0 ? Number(med.porToma) : 1;
  const horas = new Set(med.horarios || []).size;
  const dias = med.dias && med.dias.length ? med.dias.length : 7;
  return porToma * horas * dias;
}

/** Días que alcanzan las existencias; null si no se lleva control de existencias. */
export function diasRestantes(med) {
  if (med.existencias === null || med.existencias === undefined || med.existencias === '') return null;
  const semanal = consumoSemanal(med);
  if (semanal <= 0) return null;
  return Math.floor(Number(med.existencias) / (semanal / 7));
}

export function pocoStock(med) {
  if (med.activo === false) return false;
  const dias = diasRestantes(med);
  if (dias === null) return false;
  const aviso = Number(med.avisoDias) > 0 ? Number(med.avisoDias) : 5;
  return dias <= aviso;
}

/** Cambio de existencias al pasar una toma de `antes` a `despues` (estados o null). */
export function ajusteExistencias(med, antes, despues) {
  if (med.existencias === null || med.existencias === undefined || med.existencias === '') return null;
  const porToma = Number(med.porToma) > 0 ? Number(med.porToma) : 1;
  const gasto = (e) => (e === 'tomada' ? porToma : 0);
  const nuevo = Number(med.existencias) - (gasto(despues) - gasto(antes));
  return Math.max(0, Math.round(nuevo * 100) / 100);
}
