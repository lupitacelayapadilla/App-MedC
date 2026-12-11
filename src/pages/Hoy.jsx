import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PacienteSelector from '../components/PacienteSelector.jsx';
import { Icono, Vacio } from '../components/ui.jsx';
import { formatoLargo, hoyISO, hora12, sumarDias } from '../lib/fechas.js';
import { cumplimiento, resumenDia, tomasDelDia } from '../lib/horarios.js';
import { diasRestantes, pocoStock } from '../lib/stock.js';
import { useApp } from '../state/AppContext.jsx';

const ETIQUETA = { tomada: 'Tomada', omitida: 'Omitida', atrasada: 'Atrasada', pendiente: 'Pendiente' };

export default function Hoy() {
  const { pacientes, pacienteId, medicamentos, tomas, ahora, acciones } = useApp();
  const hoy = hoyISO(ahora);
  const [fecha, setFecha] = useState(hoy);

  const nombres = useMemo(() => Object.fromEntries(pacientes.map((p) => [p.id, p.nombre])), [pacientes]);
  const meds = useMemo(
    () => medicamentos.filter((m) => pacienteId === 'todos' || m.pacienteId === pacienteId),
    [medicamentos, pacienteId],
  );
  const items = useMemo(() => tomasDelDia(meds, tomas, fecha, ahora), [meds, tomas, fecha, ahora]);
  const resumen = resumenDia(items);
  const cumple = useMemo(() => cumplimiento(meds, tomas, 7, ahora), [meds, tomas, ahora]);
  const bajos = meds.filter(pocoStock);
  const esHoy = fecha === hoy;

  if (!pacientes.length) {
    return (
      <Vacio icono="personas" titulo="Empecemos">
        Agrega a la primera persona para registrar sus medicamentos.
        <br /><Link to="/pacientes?nuevo=1" className="btn primario">Agregar persona</Link>
      </Vacio>
    );
  }

  const hecho = resumen.tomadas + resumen.omitidas;
  const porcentaje = resumen.total ? Math.round((hecho / resumen.total) * 100) : 0;

  return (
    <>
      <PacienteSelector conTodos />

      <nav className="fecha-nav" aria-label="Día">
        <button type="button" className="icono-btn" onClick={() => setFecha(sumarDias(fecha, -1))} aria-label="Día anterior"><Icono nombre="izq" /></button>
        <div>
          <strong>{esHoy ? 'Hoy' : formatoLargo(fecha)}</strong>
          {esHoy && <span>{formatoLargo(fecha)}</span>}
        </div>
        <button type="button" className="icono-btn" onClick={() => setFecha(sumarDias(fecha, 1))} aria-label="Día siguiente"><Icono nombre="der" /></button>
      </nav>
      {!esHoy && <button type="button" className="enlace centrado" onClick={() => setFecha(hoy)}>Volver a hoy</button>}

      {bajos.length > 0 && (
        <section className="alerta" aria-label="Medicamentos por terminarse">
          <Icono nombre="alerta" />
          <div>
            <strong>Se está acabando:</strong>
            <ul>
              {bajos.map((m) => {
                const d = diasRestantes(m);
                return (
                  <li key={m.id}>
                    {m.nombre}{pacienteId === 'todos' && nombres[m.pacienteId] ? ` (${nombres[m.pacienteId]})` : ''}: {d === 0 ? 'ya no hay' : `alcanza para ${d} ${d === 1 ? 'día' : 'días'}`}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}

      {resumen.total > 0 && (
        <section className="tarjeta resumen" aria-label="Resumen del día">
          <div className="barra" role="progressbar" aria-valuemin="0" aria-valuemax={resumen.total} aria-valuenow={hecho} aria-label="Tomas atendidas">
            <span style={{ width: `${porcentaje}%` }} />
          </div>
          <p>
            <strong>{hecho} de {resumen.total}</strong> tomas atendidas
            {resumen.atrasadas > 0 && <span className="etiqueta atrasada">{resumen.atrasadas} atrasada{resumen.atrasadas > 1 ? 's' : ''}</span>}
          </p>
          {cumple !== null && <p className="chico">Últimos 7 días: {cumple}% de las tomas realizadas</p>}
        </section>
      )}

      {items.length === 0 ? (
        <Vacio icono="pastilla" titulo="Sin tomas para este día">
          {meds.length === 0 ? 'Aún no hay medicamentos.' : 'No hay medicamentos programados.'}
          <br /><Link to="/medicinas" className="btn secundario">Ir a medicinas</Link>
        </Vacio>
      ) : (
        <ul className="lista tomas">
          {items.map((it) => (
            <li key={it.id} className={`toma ${it.estado}`}>
              <div className="hora">{hora12(it.hora)}</div>
              <div className="info">
                <strong>{it.medicamento.nombre}</strong>
                <span>
                  {[it.medicamento.dosis, pacienteId === 'todos' ? nombres[it.pacienteId] : ''].filter(Boolean).join(' · ')}
                </span>
                {it.medicamento.indicaciones && <span className="chico">{it.medicamento.indicaciones}</span>}
                <span className={`etiqueta ${it.estado}`}>{ETIQUETA[it.estado]}</span>
              </div>
              <div className="botones">
                {it.registro ? (
                  <button type="button" className="btn secundario chico" onClick={() => acciones.registrarToma(it, null)}>Deshacer</button>
                ) : (
                  <>
                    <button type="button" className="btn primario" onClick={() => acciones.registrarToma(it, 'tomada')}>
                      <Icono nombre="check" tam={20} /> Tomada
                    </button>
                    <button type="button" className="btn secundario chico" onClick={() => acciones.registrarToma(it, 'omitida')}>Omitir</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
