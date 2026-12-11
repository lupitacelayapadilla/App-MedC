import { cloneElement, useEffect, useId, useRef } from 'react';

const ICONOS = {
  hoy: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3.5 2',
  pastilla: 'M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7l-10 10ZM8.5 8.5l7 7',
  corazon: 'M20.8 5.6a5.2 5.2 0 0 0-7.4 0L12 7l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21.8l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z',
  personas: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1.5a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 6.6',
  ajustes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-2a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4.9a7.5 7.5 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.5 7.5 0 0 0-1.7 1l-2.4-.9-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-.9c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.4.9 2-3.4-2.1-1.6Z',
  mas: 'M12 5v14M5 12h14',
  editar: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4',
  basura: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 13l4 4L19 7',
  cerrar: 'M6 6l12 12M18 6 6 18',
  izq: 'M15 5l-7 7 7 7',
  der: 'M9 5l7 7-7 7',
  telefono: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z',
  alerta: 'M12 3 2 20h20L12 3Zm0 7v5m0 3v.01',
  salto: 'M5 12h14M13 6l6 6-6 6',
  pausa: 'M9 5v14M15 5v14',
  jugar: 'M7 4v16l13-8L7 4Z',
};

export function Icono({ nombre, tam = 24, ...resto }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...resto}>
      <path d={ICONOS[nombre]} />
    </svg>
  );
}

export function Vacio({ icono = 'hoy', titulo, children }) {
  return (
    <div className="vacio">
      <Icono nombre={icono} tam={44} />
      <h2>{titulo}</h2>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Campo({ etiqueta, error, ayuda, children }) {
  const id = useId();
  const hijo = cloneElement(children, { id, 'aria-invalid': error ? true : undefined });
  return (
    <div className={`campo${error ? ' con-error' : ''}`}>
      <label htmlFor={id}>{etiqueta}</label>
      {hijo}
      {ayuda && !error && <small className="ayuda">{ayuda}</small>}
      {error && <small className="error" role="alert">{error}</small>}
    </div>
  );
}

export function Modal({ titulo, onCerrar, children }) {
  const caja = useRef(null);
  useEffect(() => {
    const previo = document.activeElement;
    const alTecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alTecla);
    document.body.classList.add('sin-scroll');
    const primero = caja.current && caja.current.querySelector('input, select, textarea, button');
    if (primero) primero.focus();
    return () => {
      document.removeEventListener('keydown', alTecla);
      document.body.classList.remove('sin-scroll');
      if (previo && previo.focus) previo.focus();
    };
  }, [onCerrar]);
  return (
    <div className="modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} ref={caja}>
        <header>
          <h2>{titulo}</h2>
          <button type="button" className="icono-btn" onClick={onCerrar} aria-label="Cerrar"><Icono nombre="cerrar" /></button>
        </header>
        {children}
      </div>
    </div>
  );
}

export function Confirmar({ titulo, texto, textoBoton = 'Eliminar', onSi, onNo }) {
  return (
    <Modal titulo={titulo} onCerrar={onNo}>
      <p>{texto}</p>
      <div className="acciones">
        <button type="button" className="btn secundario" onClick={onNo}>Cancelar</button>
        <button type="button" className="btn peligro" onClick={onSi}>{textoBoton}</button>
      </div>
    </Modal>
  );
}

export function Aviso({ aviso }) {
  if (!aviso) return null;
  return <div className={`aviso ${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</div>;
}
