// Fechas en hora LOCAL (nunca toISOString, que usa UTC y cambia el día por la noche).
const pad = (n) => String(n).padStart(2, '0');

export const DIAS_CORTOS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
export const DIAS_NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function aISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function hoyISO(ahora = new Date()) {
  return aISO(ahora);
}

export function deISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function sumarDias(iso, n) {
  const d = deISO(iso);
  d.setDate(d.getDate() + n);
  return aISO(d);
}

/** 0 = domingo … 6 = sábado */
export function diaSemana(iso) {
  return deISO(iso).getDay();
}

export function aMinutos(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fechaHoraDe(iso, hhmm) {
  const d = deISO(iso);
  const [h, m] = hhmm.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
}

export function formatoLargo(iso) {
  return deISO(iso).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function formatoFecha(iso) {
  return deISO(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Valor para <input type="datetime-local"> */
export function ahoraLocalInput(d = new Date()) {
  return `${aISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatoFechaHora(valor) {
  const d = new Date(valor);
  return d.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function hora12(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const sufijo = h >= 12 ? 'p. m.' : 'a. m.';
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m)} ${sufijo}`;
}

export function edad(nacimientoISO, hoy = new Date()) {
  if (!nacimientoISO) return null;
  const n = deISO(nacimientoISO);
  let años = hoy.getFullYear() - n.getFullYear();
  const cumplio = hoy.getMonth() > n.getMonth() || (hoy.getMonth() === n.getMonth() && hoy.getDate() >= n.getDate());
  if (!cumplio) años -= 1;
  return años >= 0 ? años : null;
}
