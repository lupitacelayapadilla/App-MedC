import { aMinutos, diaSemana, fechaHoraDe, hoyISO, sumarDias } from './fechas.js';

/** Minutos después de la hora programada en que una toma pendiente se marca como "atrasada". */
export const MINUTOS_GRACIA = 60;

export function claveToma(medicamentoId, fecha, hora) {
  return `${medicamentoId}_${fecha}_${hora.replace(':', '')}`;
}

/** ¿Hay que tomar este medicamento ese día? */
export function aplicaEn(med, fecha) {
  if (med.activo === false) return false;
  if (med.inicio && fecha < med.inicio) return false;
  if (med.fin && fecha > med.fin) return false;
  const dias = med.dias && med.dias.length ? med.dias : [0, 1, 2, 3, 4, 5, 6];
  return dias.includes(diaSemana(fecha));
}

export function horariosOrdenados(med) {
  return [...new Set(med.horarios || [])].sort((a, b) => aMinutos(a) - aMinutos(b));
}

/**
 * Tomas programadas de un día, con su estado:
 * 'tomada' | 'omitida' (registradas) · 'atrasada' | 'pendiente' (sin registrar).
 */
export function tomasDelDia(medicamentos, tomas, fecha, ahora = new Date()) {
  const registro = new Map(tomas.map((t) => [t.id, t]));
  const lista = [];
  for (const med of medicamentos) {
    if (!aplicaEn(med, fecha)) continue;
    for (const hora of horariosOrdenados(med)) {
      const id = claveToma(med.id, fecha, hora);
      const reg = registro.get(id);
      let estado;
      if (reg) {
        estado = reg.estado;
      } else {
        const limite = fechaHoraDe(fecha, hora).getTime() + MINUTOS_GRACIA * 60000;
        estado = ahora.getTime() > limite ? 'atrasada' : 'pendiente';
      }
      lista.push({ id, medicamento: med, pacienteId: med.pacienteId, fecha, hora, estado, registro: reg || null });
    }
  }
  lista.sort((a, b) => aMinutos(a.hora) - aMinutos(b.hora) || a.medicamento.nombre.localeCompare(b.medicamento.nombre, 'es'));
  return lista;
}

export function resumenDia(items) {
  const r = { total: items.length, tomadas: 0, omitidas: 0, pendientes: 0, atrasadas: 0 };
  for (const i of items) {
    if (i.estado === 'tomada') r.tomadas += 1;
    else if (i.estado === 'omitida') r.omitidas += 1;
    else if (i.estado === 'atrasada') r.atrasadas += 1;
    else r.pendientes += 1;
  }
  return r;
}

/**
 * Cumplimiento = tomadas / tomas que ya debieron ocurrir (las futuras no cuentan).
 * Devuelve null si todavía no hay tomas vencidas.
 */
export function cumplimiento(medicamentos, tomas, dias = 7, ahora = new Date()) {
  const hoy = hoyISO(ahora);
  let esperadas = 0;
  let tomadas = 0;
  for (let i = 0; i < dias; i += 1) {
    const fecha = sumarDias(hoy, -i);
    for (const t of tomasDelDia(medicamentos, tomas, fecha, ahora)) {
      const vencida = fechaHoraDe(fecha, t.hora).getTime() <= ahora.getTime();
      if (!vencida) continue;
      esperadas += 1;
      if (t.estado === 'tomada') tomadas += 1;
    }
  }
  return esperadas === 0 ? null : Math.round((tomadas / esperadas) * 100);
}

/** Próxima toma sin registrar a partir de ahora (hoy o mañana). */
export function proximaToma(medicamentos, tomas, ahora = new Date()) {
  const hoy = hoyISO(ahora);
  for (const fecha of [hoy, sumarDias(hoy, 1)]) {
    const siguiente = tomasDelDia(medicamentos, tomas, fecha, ahora).find(
      (t) => t.estado === 'pendiente' && fechaHoraDe(fecha, t.hora).getTime() >= ahora.getTime(),
    );
    if (siguiente) return siguiente;
  }
  return null;
}

