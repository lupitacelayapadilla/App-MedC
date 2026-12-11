import { Capacitor } from '@capacitor/core';
import { horariosOrdenados } from './horarios.js';
import { hora12, hoyISO } from './fechas.js';

/** iOS solo permite 64 notificaciones pendientes; dejamos margen. */
export const LIMITE_IOS = 60;

export function esNativo() {
  return Capacitor.isNativePlatform();
}

export function hashId(texto) {
  let h = 5381;
  for (let i = 0; i < texto.length; i += 1) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return Math.abs(h) % 2147483647 || 1;
}

/**
 * Lista de recordatorios repetitivos a partir de los medicamentos.
 * weekday sigue la convención de Capacitor: 1 = domingo … 7 = sábado; null = todos los días.
 */
export function construirRecordatorios(pacientes, medicamentos, hoy = hoyISO()) {
  const nombres = new Map(pacientes.map((p) => [p.id, p.nombre]));
  const salida = [];
  const usados = new Set();
  for (const med of medicamentos) {
    if (med.activo === false) continue;
    if (med.fin && med.fin < hoy) continue; // tratamiento terminado
    if (!nombres.has(med.pacienteId)) continue;
    const todos = !med.dias || med.dias.length === 0 || med.dias.length === 7;
    const dias = todos ? [null] : [...med.dias].sort().map((d) => d + 1);
    for (const hora of horariosOrdenados(med)) {
      const [hour, minute] = hora.split(':').map(Number);
      for (const weekday of dias) {
        let id = hashId(`${med.id}|${hora}|${weekday ?? 'x'}`);
        while (usados.has(id)) id = (id % 2147483646) + 1;
        usados.add(id);
        salida.push({
          id,
          title: `${nombres.get(med.pacienteId)}: ${med.nombre}`,
          body: `${med.dosis ? `${med.dosis} · ` : ''}${hora12(hora)}${med.indicaciones ? ` · ${med.indicaciones}` : ''}`,
          hour,
          minute,
          weekday,
        });
      }
    }
  }
  return salida;
}

export function aProgramacion(r) {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    schedule: {
      on: r.weekday ? { weekday: r.weekday, hour: r.hour, minute: r.minute } : { hour: r.hour, minute: r.minute },
      allowWhileIdle: true,
    },
  };
}

async function plugin() {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return LocalNotifications;
}

export async function estadoPermiso() {
  if (esNativo()) {
    const ln = await plugin();
    return (await ln.checkPermissions()).display; // 'granted' | 'denied' | 'prompt' ...
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}

export async function pedirPermiso() {
  if (esNativo()) {
    const ln = await plugin();
    return (await ln.requestPermissions()).display;
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  const r = await Notification.requestPermission();
  return r === 'default' ? 'prompt' : r;
}

/** Reemplaza todos los recordatorios programados por los nuevos. */
export async function programar(recordatorios) {
  if (!esNativo()) return { programados: 0, omitidos: 0, web: true };
  const ln = await plugin();
  const pendientes = await ln.getPending();
  if (pendientes.notifications.length) await ln.cancel({ notifications: pendientes.notifications });
  const limite = Capacitor.getPlatform() === 'ios' ? LIMITE_IOS : recordatorios.length;
  const aProgramar = recordatorios.slice(0, limite);
  if (aProgramar.length) await ln.schedule({ notifications: aProgramar.map(aProgramacion) });
  return { programados: aProgramar.length, omitidos: recordatorios.length - aProgramar.length, web: false };
}

export async function cancelarTodos() {
  if (!esNativo()) return;
  const ln = await plugin();
  const pendientes = await ln.getPending();
  if (pendientes.notifications.length) await ln.cancel({ notifications: pendientes.notifications });
}

/**
 * Respaldo para el navegador: avisa mientras la página está abierta.
 * Devuelve una función para detenerlo.
 */
export function iniciarAvisosWeb(obtenerRecordatorios) {
  if (esNativo() || typeof Notification === 'undefined') return () => {};
  let ultimo = '';
  const revisar = () => {
    if (Notification.permission !== 'granted') return;
    const ahora = new Date();
    const clave = `${hoyISO(ahora)} ${ahora.getHours()}:${ahora.getMinutes()}`;
    if (clave === ultimo) return;
    for (const r of obtenerRecordatorios()) {
      const dia = ahora.getDay() + 1;
      if (r.hour === ahora.getHours() && r.minute === ahora.getMinutes() && (!r.weekday || r.weekday === dia)) {
        ultimo = clave;
        new Notification(r.title, { body: r.body });
      }
    }
  };
  const t = setInterval(revisar, 20000);
  return () => clearInterval(t);
}
