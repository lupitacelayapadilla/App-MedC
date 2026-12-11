import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { Aviso, Icono } from './components/ui.jsx';
import Acceso from './pages/Acceso.jsx';
import Ajustes from './pages/Ajustes.jsx';
import Hoy from './pages/Hoy.jsx';
import Medicamentos from './pages/Medicamentos.jsx';
import Pacientes from './pages/Pacientes.jsx';
import Salud from './pages/Salud.jsx';
import { AppProvider, useApp } from './state/AppContext.jsx';

const PESTANAS = [
  { a: '/', texto: 'Hoy', icono: 'hoy' },
  { a: '/medicinas', texto: 'Medicinas', icono: 'pastilla' },
  { a: '/salud', texto: 'Salud', icono: 'corazon' },
  { a: '/pacientes', texto: 'Personas', icono: 'personas' },
  { a: '/ajustes', texto: 'Ajustes', icono: 'ajustes' },
];

function Contenido() {
  const { usuario, cargando, aviso, modo } = useApp();
  if (usuario === undefined) return <div className="cargando" role="status">Cargando…</div>;
  if (!usuario) return <><Acceso /><Aviso aviso={aviso} /></>;
  return (
    <div className="app">
      {modo === 'demo' && <div className="banner-demo">Modo demostración · datos solo en este dispositivo</div>}
      <main className="contenido">
        {cargando ? (
          <div className="cargando" role="status">Cargando tus datos…</div>
        ) : (
          <Routes>
            <Route path="/" element={<Hoy />} />
            <Route path="/medicinas" element={<Medicamentos />} />
            <Route path="/salud" element={<Salud />} />
            <Route path="/pacientes" element={<Pacientes />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
      <Aviso aviso={aviso} />
      <nav className="pestanas" aria-label="Secciones">
        {PESTANAS.map((p) => (
          <NavLink key={p.a} to={p.a} end={p.a === '/'} className={({ isActive }) => `pestana${isActive ? ' activa' : ''}`}>
            <Icono nombre={p.icono} />
            <span>{p.texto}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Contenido />
      </AppProvider>
    </HashRouter>
  );
}
