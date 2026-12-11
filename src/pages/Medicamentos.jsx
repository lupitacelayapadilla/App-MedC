import { useState } from 'react';
import { Link } from 'react-router-dom';
import PacienteSelector, { usePacienteActual } from '../components/PacienteSelector.jsx';
import { Campo, Confirmar, Icono, Modal, Vacio } from '../components/ui.jsx';
import { DIAS_CORTOS, DIAS_NOMBRES, formatoFecha, hoyISO, hora12 } from '../lib/fechas.js';
import { horariosOrdenados } from '../lib/horarios.js';
import { nuevoId } from '../lib/ids.js';
import { aNumero } from '../lib/medidas.js';
import { diasRestantes, pocoStock } from '../lib/stock.js';
import { useApp } from '../state/AppContext.jsx';

const vacio = (pacienteId) => ({
  id: nuevoId(), pacienteId, nombre: '', dosis: '', indicaciones: '', horarios: ['08:00'], dias: [],
  inicio: hoyISO(), fin: '', existencias: '', porToma: '1', avisoDias: '5', activo: true,
});

function aFormulario(m) {
  return {
    ...m,
    horarios: m.horarios && m.horarios.length ? [...m.horarios] : ['08:00'],
    dias: m.dias || [],
    inicio: m.inicio || '',
    fin: m.fin || '',
    existencias: m.existencias === null || m.existencias === undefined ? '' : String(m.existencias),
    porToma: String(m.porToma ?? 1),
    avisoDias: String(m.avisoDias ?? 5),
    dosis: m.dosis || '',
    indicaciones: m.indicaciones || '',
  };
}

function validar(f) {
  const errores = {};
  if (!f.nombre.trim()) errores.nombre = 'Escribe el nombre del medicamento.';
  const horas = f.horarios.filter(Boolean);
  if (!horas.length) errores.horarios = 'Agrega al menos una hora.';
  if (f.inicio && f.fin && f.fin < f.inicio) errores.fin = 'La fecha final debe ser posterior al inicio.';
  const ex = f.existencias === '' ? null : aNumero(f.existencias);
  if (ex !== null && (Number.isNaN(ex) || ex < 0)) errores.existencias = 'Escribe un número de 0 o más.';
  const por = aNumero(f.porToma);
  if (Number.isNaN(por) || por <= 0) errores.porToma = 'Debe ser mayor que 0.';
  const aviso = aNumero(f.avisoDias);
  if (Number.isNaN(aviso) || aviso < 1) errores.avisoDias = 'Mínimo 1 día.';
  return { errores, ex, por, aviso, horas };
}

function Formulario({ inicial, onCerrar }) {
  const { acciones, avisar } = useApp();
  const [f, setF] = useState(() => aFormulario(inicial));
  const [mostrar, setMostrar] = useState(false);
  const { errores, ex, por, aviso, horas } = validar(f);
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function guardar(e) {
    e.preventDefault();
    setMostrar(true);
    if (Object.keys(errores).length) return;
    acciones.guardarMedicamento({
      id: f.id, pacienteId: f.pacienteId, creadoEn: f.creadoEn,
      nombre: f.nombre.trim(), dosis: f.dosis.trim(), indicaciones: f.indicaciones.trim(),
      horarios: [...new Set(horas)].sort(), dias: [...f.dias].sort(), inicio: f.inicio || '', fin: f.fin || '',
      existencias: ex, porToma: por, avisoDias: Math.round(aviso), activo: f.activo,
    });
    avisar('Medicamento guardado');
    onCerrar();
  }
  const e = (k) => (mostrar ? errores[k] : undefined);
  const alternarDia = (d) => setF({ ...f, dias: f.dias.includes(d) ? f.dias.filter((x) => x !== d) : [...f.dias, d] });
  const cambiarHora = (i, v) => setF({ ...f, horarios: f.horarios.map((h, j) => (j === i ? v : h)) });

  return (
    <Modal titulo={inicial.creadoEn ? 'Editar medicamento' : 'Nuevo medicamento'} onCerrar={onCerrar}>
      <form onSubmit={guardar} noValidate>
        <Campo etiqueta="Nombre" error={e('nombre')}><input value={f.nombre} onChange={poner('nombre')} autoComplete="off" /></Campo>
        <Campo etiqueta="Dosis (opcional)" ayuda="Ej. 1 tableta de 50 mg"><input value={f.dosis} onChange={poner('dosis')} /></Campo>
        <Campo etiqueta="Indicaciones (opcional)" ayuda="Ej. Con alimentos"><input value={f.indicaciones} onChange={poner('indicaciones')} /></Campo>

        <fieldset className="campo">
          <legend>Horarios</legend>
          {f.horarios.map((h, i) => (
            <div className="fila-hora" key={i}>
              <input type="time" value={h} onChange={(ev) => cambiarHora(i, ev.target.value)} aria-label={`Hora ${i + 1}`} />
              {f.horarios.length > 1 && (
                <button type="button" className="icono-btn" aria-label={`Quitar hora ${i + 1}`} onClick={() => setF({ ...f, horarios: f.horarios.filter((_, j) => j !== i) })}>
                  <Icono nombre="cerrar" />
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn secundario chico" onClick={() => setF({ ...f, horarios: [...f.horarios, '12:00'] })}>
            <Icono nombre="mas" tam={18} /> Agregar hora
          </button>
          {e('horarios') && <small className="error" role="alert">{e('horarios')}</small>}
        </fieldset>

        <fieldset className="campo">
          <legend>Días <small className="ayuda">(sin elegir = todos los días)</small></legend>
          <div className="dias">
            {DIAS_CORTOS.map((d, i) => (
              <button key={i} type="button" className={`dia${f.dias.includes(i) ? ' activo' : ''}`} aria-pressed={f.dias.includes(i)} aria-label={DIAS_NOMBRES[i]} onClick={() => alternarDia(i)}>{d}</button>
            ))}
          </div>
        </fieldset>

        <div className="dos">
          <Campo etiqueta="Desde"><input type="date" value={f.inicio} onChange={poner('inicio')} /></Campo>
          <Campo etiqueta="Hasta (opcional)" error={e('fin')}><input type="date" value={f.fin} onChange={poner('fin')} /></Campo>
        </div>

        <h3>Existencias (opcional)</h3>
        <Campo etiqueta="Piezas que quedan" error={e('existencias')} ayuda="Déjalo vacío si no quieres llevar el control.">
          <input inputMode="decimal" value={f.existencias} onChange={poner('existencias')} />
        </Campo>
        <div className="dos">
          <Campo etiqueta="Piezas por toma" error={e('porToma')}><input inputMode="decimal" value={f.porToma} onChange={poner('porToma')} /></Campo>
          <Campo etiqueta="Avisar con (días)" error={e('avisoDias')}><input inputMode="numeric" value={f.avisoDias} onChange={poner('avisoDias')} /></Campo>
        </div>

        <div className="acciones">
          <button type="button" className="btn secundario" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="btn primario">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Medicamentos() {
  const { medicamentos, acciones, avisar } = useApp();
  const paciente = usePacienteActual();
  const [editando, setEditando] = useState(null);
  const [borrando, setBorrando] = useState(null);

  if (!paciente) {
    return (
      <Vacio icono="personas" titulo="Primero agrega a una persona">
        Los medicamentos se registran por persona.<br />
        <Link to="/pacientes?nuevo=1" className="btn primario">Agregar persona</Link>
      </Vacio>
    );
  }
  const lista = medicamentos
    .filter((m) => m.pacienteId === paciente.id)
    .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <>
      <PacienteSelector />
      <div className="encabezado">
        <h1>Medicinas de {paciente.nombre}</h1>
        <button type="button" className="btn primario" onClick={() => setEditando(vacio(paciente.id))}><Icono nombre="mas" tam={20} /> Agregar</button>
      </div>

      {lista.length === 0 ? (
        <Vacio icono="pastilla" titulo="Sin medicamentos">Agrega el primero con el botón de arriba.</Vacio>
      ) : (
        <ul className="lista">
          {lista.map((m) => {
            const d = diasRestantes(m);
            return (
              <li key={m.id} className={`tarjeta med${m.activo ? '' : ' pausado'}`}>
                <div className="med-cabeza">
                  <div>
                    <strong>{m.nombre}</strong>
                    {m.dosis && <span> · {m.dosis}</span>}
                    {!m.activo && <span className="etiqueta">En pausa</span>}
                  </div>
                </div>
                <p className="chico">
                  {horariosOrdenados(m).map(hora12).join(' · ')}
                  {m.dias && m.dias.length > 0 && m.dias.length < 7 ? ` — ${[...m.dias].sort().map((x) => DIAS_NOMBRES[x]).join(', ')}` : ' — todos los días'}
                </p>
                {m.indicaciones && <p className="chico">{m.indicaciones}</p>}
                {(m.inicio || m.fin) && (
                  <p className="chico">{m.inicio ? `Desde ${formatoFecha(m.inicio)}` : ''}{m.fin ? ` hasta ${formatoFecha(m.fin)}` : ''}</p>
                )}
                {d !== null && (
                  <p className={`chico${pocoStock(m) ? ' peligro-texto' : ''}`}>
                    Quedan {m.existencias} · {d === 0 ? 'ya no alcanza' : `alcanza para ${d} ${d === 1 ? 'día' : 'días'}`}
                  </p>
                )}
                <div className="acciones izq">
                  <button type="button" className="btn secundario chico" onClick={() => setEditando(m)}><Icono nombre="editar" tam={18} /> Editar</button>
                  <button type="button" className="btn secundario chico" onClick={() => { acciones.guardarMedicamento({ ...m, activo: !m.activo }); avisar(m.activo ? 'Medicamento en pausa' : 'Medicamento reactivado'); }}>
                    <Icono nombre={m.activo ? 'pausa' : 'jugar'} tam={18} /> {m.activo ? 'Pausar' : 'Reactivar'}
                  </button>
                  <button type="button" className="btn secundario chico peligro-texto" onClick={() => setBorrando(m)}><Icono nombre="basura" tam={18} /> Eliminar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editando && <Formulario inicial={editando} onCerrar={() => setEditando(null)} />}
      {borrando && (
        <Confirmar
          titulo="¿Eliminar medicamento?"
          texto={`Se borrará ${borrando.nombre} y todo su historial de tomas.`}
          onNo={() => setBorrando(null)}
          onSi={async () => { const id = borrando.id; setBorrando(null); await acciones.eliminarMedicamento(id); avisar('Medicamento eliminado'); }}
        />
      )}
    </>
  );
}
