import { useState } from 'react';
import { repo } from '../data/repo.js';
import { mensajeError } from '../data/errores.js';
import { Campo, Icono } from '../components/ui.jsx';

export default function Acceso() {
  const [modo, setModo] = useState('entrar'); // entrar | registrar | recuperar
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const cambiar = (m) => { setModo(m); setError(''); setInfo(''); };

  async function enviar(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setOcupado(true);
    try {
      if (modo === 'entrar') await repo.auth.entrar(correo.trim(), clave);
      else if (modo === 'registrar') await repo.auth.registrar(correo.trim(), clave);
      else {
        await repo.auth.recuperar(correo.trim());
        setInfo('Listo. Si el correo está registrado, te llegará un mensaje para cambiar la contraseña.');
      }
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setOcupado(false);
    }
  }

  const titulos = { entrar: 'Iniciar sesión', registrar: 'Crear cuenta', recuperar: 'Recuperar contraseña' };

  return (
    <main className="acceso">
      <div className="acceso-marca">
        <span className="logo"><Icono nombre="pastilla" tam={36} /></span>
        <h1>Control Meds</h1>
        <p>Medicamentos, horarios y salud de tus adultos mayores.</p>
      </div>

      {repo.modo === 'demo' && (
        <p className="banner">
          <strong>Modo demostración.</strong> Los datos se guardan solo en este dispositivo. Para guardarlos en la nube, configura Firebase (ver README).
        </p>
      )}

      <form onSubmit={enviar} noValidate className="tarjeta">
        <h2>{titulos[modo]}</h2>
        <Campo etiqueta="Correo electrónico">
          <input type="email" inputMode="email" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
        </Campo>
        {modo !== 'recuperar' && (
          <Campo etiqueta="Contraseña" ayuda={modo === 'registrar' ? 'Mínimo 6 caracteres.' : undefined}>
            <input type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={clave} onChange={(e) => setClave(e.target.value)} required />
          </Campo>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {info && <p className="exito" role="status">{info}</p>}
        <button type="submit" className="btn primario ancho" disabled={ocupado}>
          {ocupado ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : modo === 'registrar' ? 'Crear cuenta' : 'Enviar correo'}
        </button>
        <div className="enlaces">
          {modo !== 'entrar' && <button type="button" className="enlace" onClick={() => cambiar('entrar')}>Ya tengo cuenta</button>}
          {modo !== 'registrar' && <button type="button" className="enlace" onClick={() => cambiar('registrar')}>Crear cuenta</button>}
          {modo === 'entrar' && <button type="button" className="enlace" onClick={() => cambiar('recuperar')}>Olvidé mi contraseña</button>}
        </div>
      </form>
    </main>
  );
}
