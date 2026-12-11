import { useEffect, useState } from 'react';
import { cancelarTodos, esNativo, estadoPermiso, pedirPermiso } from '../lib/notificaciones.js';
import { useApp } from '../state/AppContext.jsx';

export default function Ajustes() {
  const { usuario, modo, acciones, recordatoriosActivos, activarRecordatorios, recordatorios, avisar } = useApp();
  const [permiso, setPermiso] = useState('prompt');

  useEffect(() => {
    estadoPermiso().then(setPermiso).catch(() => {});
  }, []);

  async function alternar(e) {
    if (!e.target.checked) {
      activarRecordatorios(false);
      await cancelarTodos().catch(() => {});
      avisar('Recordatorios desactivados');
      return;
    }
    const resultado = await pedirPermiso().catch(() => 'denied');
    setPermiso(resultado);
    if (resultado === 'granted') {
      activarRecordatorios(true);
      avisar('Recordatorios activados');
    } else {
      activarRecordatorios(false);
      avisar('No se concedió el permiso de notificaciones. Actívalo en los ajustes del teléfono.', 'error');
    }
  }

  return (
    <>
      <h1>Ajustes</h1>

      <section className="tarjeta">
        <h2>Recordatorios</h2>
        <label className="interruptor">
          <input type="checkbox" role="switch" checked={recordatoriosActivos && permiso === 'granted'} onChange={alternar} />
          <span>Avisarme a la hora de cada toma</span>
        </label>
        <p className="chico">
          {recordatoriosActivos && permiso === 'granted'
            ? `${recordatorios.length} ${recordatorios.length === 1 ? 'aviso programado' : 'avisos programados'}.`
            : permiso === 'denied'
              ? 'Las notificaciones están bloqueadas. Actívalas en los ajustes del dispositivo.'
              : 'Activa los avisos para recibir una notificación en cada horario.'}
        </p>
        {!esNativo() && (
          <p className="chico">En el navegador los avisos solo suenan mientras esta página está abierta. En la app del teléfono funcionan aunque esté cerrada.</p>
        )}
      </section>

      <section className="tarjeta">
        <h2>Cuenta</h2>
        <p>{usuario && usuario.email}</p>
        <p className="chico">{modo === 'demo' ? 'Modo demostración: los datos están solo en este dispositivo.' : 'Tus datos se sincronizan en la nube con tu cuenta.'}</p>
        <button type="button" className="btn secundario" onClick={() => acciones.salir()}>Cerrar sesión</button>
      </section>

      <section className="tarjeta">
        <h2>Importante</h2>
        <p className="chico">Esta app es una ayuda para organizar la medicación. No sustituye la indicación del médico ni de la farmacia.</p>
      </section>
    </>
  );
}
