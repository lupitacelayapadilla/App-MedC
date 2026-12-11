import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Campo, Confirmar, Icono, Modal, Vacio } from '../components/ui.jsx';
import { edad, formatoFecha, hoyISO } from '../lib/fechas.js';
import { nuevoId } from '../lib/ids.js';
import { useApp } from '../state/AppContext.jsx';

const nuevo = () => ({
  id: nuevoId(), nombre: '', nacimiento: '', condiciones: '', alergias: '', medico: '',
  contactoNombre: '', contactoTelefono: '', notas: '',
});

function Formulario({ inicial, onCerrar }) {
  const { acciones, avisar, elegirPaciente } = useApp();
  const [f, setF] = useState({ ...nuevo(), ...inicial });
  const [mostrar, setMostrar] = useState(false);
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const errores = {};
  if (!f.nombre.trim()) errores.nombre = 'Escribe el nombre.';
  if (f.nacimiento && f.nacimiento > hoyISO()) errores.nacimiento = 'La fecha no puede ser futura.';
  if (f.contactoTelefono && f.contactoTelefono.replace(/\D/g, '').length < 7) errores.contactoTelefono = 'Escribe un teléfono válido.';
  const e = (k) => (mostrar ? errores[k] : undefined);

  function guardar(ev) {
    ev.preventDefault();
    setMostrar(true);
    if (Object.keys(errores).length) return;
    const limpio = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    acciones.guardarPaciente(limpio);
    if (!inicial.creadoEn) elegirPaciente(limpio.id);
    avisar('Persona guardada');
    onCerrar();
  }

  return (
    <Modal titulo={inicial.creadoEn ? 'Editar persona' : 'Nueva persona'} onCerrar={onCerrar}>
      <form onSubmit={guardar} noValidate>
        <Campo etiqueta="Nombre" error={e('nombre')}><input value={f.nombre} onChange={poner('nombre')} autoComplete="off" /></Campo>
        <Campo etiqueta="Fecha de nacimiento (opcional)" error={e('nacimiento')}><input type="date" value={f.nacimiento} onChange={poner('nacimiento')} /></Campo>
        <Campo etiqueta="Padecimientos (opcional)"><textarea rows={2} value={f.condiciones} onChange={poner('condiciones')} /></Campo>
        <Campo etiqueta="Alergias (opcional)"><textarea rows={2} value={f.alergias} onChange={poner('alergias')} /></Campo>
        <Campo etiqueta="Médico de cabecera (opcional)"><input value={f.medico} onChange={poner('medico')} /></Campo>
        <div className="dos">
          <Campo etiqueta="Contacto de emergencia"><input value={f.contactoNombre} onChange={poner('contactoNombre')} /></Campo>
          <Campo etiqueta="Teléfono" error={e('contactoTelefono')}><input type="tel" inputMode="tel" value={f.contactoTelefono} onChange={poner('contactoTelefono')} /></Campo>
        </div>
        <Campo etiqueta="Notas (opcional)"><textarea rows={2} value={f.notas} onChange={poner('notas')} /></Campo>
        <div className="acciones">
          <button type="button" className="btn secundario" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="btn primario">Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Pacientes() {
  const { pacientes, medicamentos, acciones, avisar } = useApp();
  const [params, setParams] = useSearchParams();
  const [editando, setEditandoEstado] = useState(() => (params.get('nuevo') ? nuevo() : null));
  const setEditando = (v) => {
    setEditandoEstado(v);
    if (params.get('nuevo')) setParams({}, { replace: true });
  };
  const [borrando, setBorrando] = useState(null);

  return (
    <>
      <div className="encabezado">
        <h1>Personas</h1>
        <button type="button" className="btn primario" onClick={() => setEditando(nuevo())}><Icono nombre="mas" tam={20} /> Agregar</button>
      </div>

      {pacientes.length === 0 ? (
        <Vacio icono="personas" titulo="Aún no hay personas">Agrega a la primera para empezar.</Vacio>
      ) : (
        <ul className="lista">
          {pacientes.map((p) => {
            const anios = edad(p.nacimiento);
            const nMeds = medicamentos.filter((m) => m.pacienteId === p.id).length;
            return (
              <li key={p.id} className="tarjeta">
                <h2>{p.nombre}</h2>
                <p className="chico">
                  {anios !== null ? `${anios} años` : 'Edad no registrada'}
                  {p.nacimiento ? ` (${formatoFecha(p.nacimiento)})` : ''} · {nMeds} {nMeds === 1 ? 'medicamento' : 'medicamentos'}
                </p>
                <dl className="datos">
                  {p.condiciones && (<><dt>Padecimientos</dt><dd>{p.condiciones}</dd></>)}
                  {p.alergias && (<><dt>Alergias</dt><dd className="peligro-texto">{p.alergias}</dd></>)}
                  {p.medico && (<><dt>Médico</dt><dd>{p.medico}</dd></>)}
                  {(p.contactoNombre || p.contactoTelefono) && (
                    <>
                      <dt>Emergencia</dt>
                      <dd>
                        {p.contactoNombre} {p.contactoTelefono && (
                          <a className="enlace-tel" href={`tel:${p.contactoTelefono.replace(/[^\d+]/g, '')}`}><Icono nombre="telefono" tam={16} /> {p.contactoTelefono}</a>
                        )}
                      </dd>
                    </>
                  )}
                  {p.notas && (<><dt>Notas</dt><dd>{p.notas}</dd></>)}
                </dl>
                <div className="acciones izq">
                  <button type="button" className="btn secundario chico" onClick={() => setEditando(p)}><Icono nombre="editar" tam={18} /> Editar</button>
                  <button type="button" className="btn secundario chico peligro-texto" onClick={() => setBorrando(p)}><Icono nombre="basura" tam={18} /> Eliminar</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editando && <Formulario inicial={editando} onCerrar={() => setEditando(null)} />}
      {borrando && (
        <Confirmar
          titulo="¿Eliminar persona?"
          texto={`Se borrarán ${borrando.nombre}, sus medicamentos, tomas y mediciones. No se puede deshacer.`}
          onNo={() => setBorrando(null)}
          onSi={async () => { const id = borrando.id; setBorrando(null); await acciones.eliminarPaciente(id); avisar('Persona eliminada'); }}
        />
      )}
    </>
  );
}
