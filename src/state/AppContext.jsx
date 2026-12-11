import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { repo } from '../data/repo.js';
import { mensajeError } from '../data/errores.js';
import { hoyISO, sumarDias } from '../lib/fechas.js';
import { claveToma } from '../lib/horarios.js';
import { nuevoId } from '../lib/ids.js';
import { construirRecordatorios, iniciarAvisosWeb, programar } from '../lib/notificaciones.js';
import { ajusteExistencias } from '../lib/stock.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const DIAS_HISTORIAL = 90;
const guardado = (k, def = '') => {
  try { return localStorage.getItem(k) ?? def; } catch { return def; }
};
const guardar = (k, v) => {
  try { localStorage.setItem(k, v); } catch { /* sin almacenamiento: no pasa nada */ }
};

export function AppProvider({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = comprobando sesión
  const [datos, setDatos] = useState({ pacientes: [], medicamentos: [], tomas: [], mediciones: [] });
  const [cargados, setCargados] = useState({});
  const [seleccion, setSeleccion] = useState(() => guardado('medc_paciente', ''));
  const [ahora, setAhora] = useState(() => new Date());
  const [aviso, setAviso] = useState(null);
  const [recordatoriosActivos, setRecordatoriosActivos] = useState(() => guardado('medc_recordatorios') === '1');
  const temporizador = useRef(null);

  const avisar = useCallback((texto, tipo = 'ok') => {
    clearTimeout(temporizador.current);
    setAviso({ texto, tipo, id: nuevoId() });
    temporizador.current = setTimeout(() => setAviso(null), tipo === 'error' ? 6000 : 3000);
  }, []);

  // Sesión
  useEffect(() => repo.auth.observar((u) => setUsuario(u || null)), []);

  // Errores de escritura (p. ej. reglas de Firestore)
  useEffect(() => repo.onErrorEscritura((e) => avisar(mensajeError(e), 'error')), [avisar]);

  // Reloj: refresca "atrasada/pendiente" cada minuto
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 60000);
    const alVolver = () => { if (!document.hidden) setAhora(new Date()); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', alVolver); };
  }, []);

  // Suscripciones a los datos del usuario
  const uid = usuario ? usuario.uid : null;
  useEffect(() => {
    setDatos({ pacientes: [], medicamentos: [], tomas: [], mediciones: [] });
    setCargados({});
    if (!uid) return undefined;
    const desde = sumarDias(hoyISO(), -DIAS_HISTORIAL);
    const alError = (e) => avisar(mensajeError(e), 'error');
    const poner = (nombre) => (lista) => {
      setDatos((d) => ({ ...d, [nombre]: lista }));
      setCargados((c) => (c[nombre] ? c : { ...c, [nombre]: true }));
    };
    const paradas = [
      repo.suscribir(uid, 'pacientes', poner('pacientes'), {}, alError),
      repo.suscribir(uid, 'medicamentos', poner('medicamentos'), {}, alError),
      repo.suscribir(uid, 'tomas', poner('tomas'), { desde }, alError),
      repo.suscribir(uid, 'mediciones', poner('mediciones'), {}, alError),
    ];
    return () => paradas.forEach((p) => p && p());
  }, [uid, avisar]);

  const cargando = Boolean(uid) && !(cargados.pacientes && cargados.medicamentos && cargados.tomas && cargados.mediciones);

  const pacientes = useMemo(
    () => [...datos.pacientes].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es')),
    [datos.pacientes],
  );

  // Paciente seleccionado válido (o 'todos' solo si hay más de uno)
  const pacienteId = useMemo(() => {
    if (!pacientes.length) return '';
    if (seleccion === 'todos' && pacientes.length > 1) return 'todos';
    return pacientes.some((p) => p.id === seleccion) ? seleccion : pacientes[0].id;
  }, [pacientes, seleccion]);

  const elegirPaciente = useCallback((id) => {
    setSeleccion(id);
    guardar('medc_paciente', id);
  }, []);

  // ---- Recordatorios ----
  const recordatorios = useMemo(
    () => construirRecordatorios(pacientes, datos.medicamentos, hoyISO(ahora)),
    [pacientes, datos.medicamentos, ahora],
  );
  const refRec = useRef(recordatorios);
  refRec.current = recordatorios;
  const firma = JSON.stringify(recordatorios.map((r) => [r.id, r.hour, r.minute, r.weekday, r.title, r.body]));

  useEffect(() => {
    if (!uid || cargando || !recordatoriosActivos) return;
    programar(refRec.current).catch(() => avisar('No se pudieron programar los recordatorios.', 'error'));
  }, [uid, cargando, recordatoriosActivos, firma, avisar]);

  useEffect(() => {
    if (!uid || !recordatoriosActivos) return undefined;
    return iniciarAvisosWeb(() => refRec.current);
  }, [uid, recordatoriosActivos]);

  const activarRecordatorios = useCallback((valor) => {
    setRecordatoriosActivos(valor);
    guardar('medc_recordatorios', valor ? '1' : '0');
  }, []);

  // ---- Acciones ----
  const acciones = useMemo(() => {
    const u = () => uid;
    return {
      guardarPaciente: (p) => repo.guardar(u(), 'pacientes', { ...p, creadoEn: p.creadoEn || new Date().toISOString() }),
      async eliminarPaciente(id) {
        await Promise.all(['medicamentos', 'tomas', 'mediciones'].map((c) => repo.eliminarDonde(u(), c, 'pacienteId', id)));
        repo.eliminar(u(), 'pacientes', id);
      },
      guardarMedicamento: (m) => repo.guardar(u(), 'medicamentos', { ...m, creadoEn: m.creadoEn || new Date().toISOString() }),
      async eliminarMedicamento(id) {
        await repo.eliminarDonde(u(), 'tomas', 'medicamentoId', id);
        repo.eliminar(u(), 'medicamentos', id);
      },
      /** estado: 'tomada' | 'omitida' | null (deshacer). Ajusta existencias en el mismo lote. */
      registrarToma(item, estado) {
        const med = item.medicamento;
        const antes = item.registro ? item.registro.estado : null;
        if (antes === estado) return;
        const id = claveToma(med.id, item.fecha, item.hora);
        const ops = estado
          ? [{ op: 'set', col: 'tomas', data: { id, pacienteId: med.pacienteId, medicamentoId: med.id, fecha: item.fecha, hora: item.hora, estado, registradoEn: new Date().toISOString() } }]
          : [{ op: 'delete', col: 'tomas', id }];
        const nuevas = ajusteExistencias(med, antes, estado);
        if (nuevas !== null && nuevas !== med.existencias) ops.push({ op: 'set', col: 'medicamentos', data: { ...med, existencias: nuevas } });
        repo.lote(u(), ops);
      },
      guardarMedicion: (m) => repo.guardar(u(), 'mediciones', m),
      eliminarMedicion: (id) => repo.eliminar(u(), 'mediciones', id),
      salir: () => repo.auth.salir(),
    };
  }, [uid]);

  const valor = {
    modo: repo.modo, usuario, cargando, ...datos, pacientes, pacienteId, elegirPaciente, ahora,
    aviso, avisar, recordatorios, recordatoriosActivos, activarRecordatorios, acciones,
  };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
