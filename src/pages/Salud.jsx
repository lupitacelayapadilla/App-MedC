import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Grafica from '../components/Grafica.jsx';
import PacienteSelector, { usePacienteActual } from '../components/PacienteSelector.jsx';
import { Campo, Confirmar, Icono, Modal, Vacio } from '../components/ui.jsx';
import { ahoraLocalInput, formatoFechaHora } from '../lib/fechas.js';
import { nuevoId } from '../lib/ids.js';
import { MOMENTOS_GLUCOSA, ORDEN_TIPOS, TIPOS, formatoMedicion, series, validarMedicion } from '../lib/medidas.js';
import { useApp } from '../state/AppContext.jsx';

function Formulario({ pacienteId, tipoInicial, onCerrar }) {
  const { acciones, avisar } = useApp();
  const [tipo, setTipo] = useState(tipoInicial);
  const [campos, setCampos] = useState({});
  const [momento, setMomento] = useState(MOMENTOS_GLUCOSA[0]);
  const [nota, setNota] = useState('');
  const [cuando, setCuando] = useState(() => ahoraLocalInput());
  const [mostrar, setMostrar] = useState(false);
  const def = TIPOS[tipo];
  const { errores, valores } = validarMedicion(tipo, campos, nota);
  const err = (k) => (mostrar ? errores[k] : undefined);

  function guardar(e) {
    e.preventDefault();
    setMostrar(true);
    if (Object.keys(errores).length) return;
    const fecha = cuando ? new Date(cuando) : new Date();
    acciones.guardarMedicion({
      id: nuevoId(), pacienteId, tipo, valores, nota: nota.trim(),
      ...(def.momento ? { momento } : {}),
      fechaHora: (Number.isNaN(fecha.getTime()) ? new Date() : fecha).toISOString(),
    });
    avisar('Medición guardada');
    onCerrar();
  }

  return (
    <Modal titulo="Registrar medición" onCerrar={onCerrar}>
      <form onSubmit={guardar} noValidate>
        <Campo etiqueta="¿Qué se midió?">
          <select value={tipo} onChange={(e) => { setTipo(e.target.value); setCampos({}); setMostrar(false); }}>
            {ORDEN_TIPOS.map((t) => <option key={t} value={t}>{TIPOS[t].nombre}</option>)}
          </select>
        </Campo>
        {def.campos.map((c) => (
          <Campo key={c.k} etiqueta={c.etiqueta + (c.requerido ? '' : ' (opcional)')} error={err(c.k)}>
            <input inputMode="decimal" value={campos[c.k] || ''} onChange={(e) => setCampos({ ...campos, [c.k]: e.target.value })} />
          </Campo>
        ))}
        {def.momento && (
          <Campo etiqueta="Momento">
            <select value={momento} onChange={(e) => setMomento(e.target.value)}>
              {MOMENTOS_GLUCOSA.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Campo>
        )}
        <Campo etiqueta={tipo === 'nota' ? 'Nota' : 'Nota (opcional)'} error={err('nota')}>
          <textarea rows={tipo === 'nota' ? 4 : 2} value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
        <Campo etiqueta="Fecha y hora"><input type="datetime-local" value={cuando} onChange={(e) => setCuando(e.target.value)} /></Campo>
        <div className="acciones">
          <button type="button" className="btn secundario" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="btn primario">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Salud() {
  const { mediciones, acciones, avisar } = useApp();
  const paciente = usePacienteActual();
  const [tipo, setTipo] = useState('presion');
  const [nueva, setNueva] = useState(false);
  const [borrando, setBorrando] = useState(null);

  const propias = useMemo(
    () => (paciente ? mediciones.filter((m) => m.pacienteId === paciente.id) : []),
    [mediciones, paciente],
  );
  const delTipo = propias.filter((m) => m.tipo === tipo).sort((a, b) => new Date(b.fechaHora) - new Date(a.fechaHora));
  const grafica = useMemo(() => series(propias, tipo), [propias, tipo]);

  if (!paciente) {
    return (
      <Vacio icono="personas" titulo="Primero agrega a una persona">
        El estado físico se registra por persona.<br />
        <Link to="/pacientes?nuevo=1" className="btn primario">Agregar persona</Link>
      </Vacio>
    );
  }

  return (
    <>
      <PacienteSelector />
      <div className="encabezado">
        <h1>Salud de {paciente.nombre}</h1>
        <button type="button" className="btn primario" onClick={() => setNueva(true)}><Icono nombre="mas" tam={20} /> Registrar</button>
      </div>

      <div className="fichas" role="tablist" aria-label="Tipo de medición">
        {ORDEN_TIPOS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tipo === t} className={`ficha${tipo === t ? ' activa' : ''}`} onClick={() => setTipo(t)}>{TIPOS[t].corto}</button>
        ))}
      </div>

      {grafica.length > 0 && (
        <section className="tarjeta">
          <h2>{TIPOS[tipo].nombre} <small>({TIPOS[tipo].unidad})</small></h2>
          <Grafica series={grafica} unidad={TIPOS[tipo].unidad} titulo={TIPOS[tipo].nombre} />
        </section>
      )}

      {delTipo.length === 0 ? (
        <Vacio icono="corazon" titulo="Sin registros">Todavía no hay {TIPOS[tipo].nombre.toLowerCase()} registrada.</Vacio>
      ) : (
        <ul className="lista">
          {delTipo.map((m) => (
            <li key={m.id} className="tarjeta fila">
              <div>
                <strong>{formatoMedicion(m)}</strong>
                <span className="chico bloque">{formatoFechaHora(m.fechaHora)}</span>
                {m.nota && m.tipo !== 'nota' && <span className="chico bloque">{m.nota}</span>}
              </div>
              <button type="button" className="icono-btn" aria-label="Eliminar registro" onClick={() => setBorrando(m)}><Icono nombre="basura" /></button>
            </li>
          ))}
        </ul>
      )}

      {nueva && <Formulario pacienteId={paciente.id} tipoInicial={tipo} onCerrar={() => setNueva(false)} />}
      {borrando && (
        <Confirmar
          titulo="¿Eliminar registro?"
          texto={`${formatoMedicion(borrando)} (${formatoFechaHora(borrando.fechaHora)})`}
          onNo={() => setBorrando(null)}
          onSi={() => { acciones.eliminarMedicion(borrando.id); setBorrando(null); avisar('Registro eliminado'); }}
        />
      )}
    </>
  );
}
