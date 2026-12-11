import { useApp } from '../state/AppContext.jsx';

/** Fichas para cambiar de adulto mayor. `conTodos` agrega "Todos" (solo en Hoy). */
export default function PacienteSelector({ conTodos = false }) {
  const { pacientes, pacienteId, elegirPaciente } = useApp();
  if (pacientes.length < 2) return null;
  return (
    <div className="fichas" role="tablist" aria-label="Persona">
      {conTodos && (
        <button type="button" role="tab" aria-selected={pacienteId === 'todos'} className={`ficha${pacienteId === 'todos' ? ' activa' : ''}`} onClick={() => elegirPaciente('todos')}>
          Todos
        </button>
      )}
      {pacientes.map((p) => {
        const activa = pacienteId === p.id || (!conTodos && pacienteId === 'todos' && p.id === pacientes[0].id);
        return (
          <button key={p.id} type="button" role="tab" aria-selected={activa} className={`ficha${activa ? ' activa' : ''}`} onClick={() => elegirPaciente(p.id)}>
            {p.nombre}
          </button>
        );
      })}
    </div>
  );
}

/** Paciente "actual" para pantallas que trabajan con una sola persona. */
export function usePacienteActual() {
  const { pacientes, pacienteId } = useApp();
  if (!pacientes.length) return null;
  return pacientes.find((p) => p.id === pacienteId) || pacientes[0];
}
