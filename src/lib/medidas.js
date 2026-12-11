/** Tipos de medición del estado físico y su validación. */
export const MOMENTOS_GLUCOSA = ['Ayunas', 'Después de comer', 'Antes de dormir', 'Otro'];

export const TIPOS = {
  presion: {
    nombre: 'Presión arterial',
    corto: 'Presión',
    unidad: 'mmHg',
    campos: [
      { k: 'sis', etiqueta: 'Sistólica (la alta)', min: 50, max: 260, requerido: true },
      { k: 'dia', etiqueta: 'Diastólica (la baja)', min: 30, max: 160, requerido: true },
      { k: 'pulso', etiqueta: 'Pulso (latidos por minuto)', min: 30, max: 220, requerido: false },
    ],
  },
  glucosa: {
    nombre: 'Glucosa',
    corto: 'Glucosa',
    unidad: 'mg/dL',
    campos: [{ k: 'valor', etiqueta: 'Glucosa (mg/dL)', min: 20, max: 700, requerido: true }],
    momento: true,
  },
  peso: {
    nombre: 'Peso',
    corto: 'Peso',
    unidad: 'kg',
    campos: [{ k: 'valor', etiqueta: 'Peso (kg)', min: 20, max: 300, requerido: true, decimales: true }],
  },
  temperatura: {
    nombre: 'Temperatura',
    corto: 'Temp.',
    unidad: '°C',
    campos: [{ k: 'valor', etiqueta: 'Temperatura (°C)', min: 30, max: 45, requerido: true, decimales: true }],
  },
  oxigeno: {
    nombre: 'Oxigenación',
    corto: 'Oxígeno',
    unidad: '%',
    campos: [
      { k: 'valor', etiqueta: 'Saturación de oxígeno (%)', min: 50, max: 100, requerido: true },
      { k: 'pulso', etiqueta: 'Pulso (latidos por minuto)', min: 30, max: 220, requerido: false },
    ],
  },
  dolor: {
    nombre: 'Dolor',
    corto: 'Dolor',
    unidad: '/10',
    campos: [{ k: 'valor', etiqueta: 'Nivel de dolor (0 = ninguno, 10 = máximo)', min: 0, max: 10, requerido: true }],
  },
  nota: {
    nombre: 'Nota',
    corto: 'Nota',
    unidad: '',
    campos: [],
  },
};

export const ORDEN_TIPOS = ['presion', 'glucosa', 'peso', 'temperatura', 'oxigeno', 'dolor', 'nota'];

/** Acepta "36,5" y "36.5". Devuelve NaN si no es número. */
export function aNumero(texto) {
  if (typeof texto === 'number') return texto;
  if (texto === null || texto === undefined) return NaN;
  const limpio = String(texto).trim().replace(',', '.');
  if (limpio === '') return NaN;
  return Number(limpio);
}

/**
 * Valida y normaliza una medición.
 * Devuelve { errores: {campo: mensaje}, valores: {...} }.
 */
export function validarMedicion(tipo, entrada, nota = '') {
  const def = TIPOS[tipo];
  const errores = {};
  const valores = {};
  if (!def) return { errores: { tipo: 'Elige qué quieres registrar.' }, valores };

  for (const c of def.campos) {
    const crudo = entrada[c.k];
    const vacio = crudo === undefined || crudo === null || String(crudo).trim() === '';
    if (vacio) {
      if (c.requerido) errores[c.k] = 'Escribe un valor.';
      continue;
    }
    const n = aNumero(crudo);
    if (Number.isNaN(n)) {
      errores[c.k] = 'Escribe solo números.';
    } else if (n < c.min || n > c.max) {
      errores[c.k] = `Debe estar entre ${c.min} y ${c.max}.`;
    } else if (!c.decimales && !Number.isInteger(n)) {
      errores[c.k] = 'Escribe un número entero.';
    } else {
      valores[c.k] = n;
    }
  }
  if (tipo === 'presion' && valores.sis !== undefined && valores.dia !== undefined && valores.dia >= valores.sis) {
    errores.dia = 'La baja debe ser menor que la alta.';
  }
  if (tipo === 'nota' && !String(nota).trim()) errores.nota = 'Escribe la nota.';
  return { errores, valores };
}

export function formatoMedicion(m) {
  const v = m.valores || {};
  switch (m.tipo) {
    case 'presion':
      return `${v.sis}/${v.dia} mmHg${v.pulso ? ` · pulso ${v.pulso}` : ''}`;
    case 'glucosa':
      return `${v.valor} mg/dL${m.momento ? ` · ${m.momento.toLowerCase()}` : ''}`;
    case 'peso':
      return `${v.valor} kg`;
    case 'temperatura':
      return `${v.valor} °C`;
    case 'oxigeno':
      return `${v.valor} %${v.pulso ? ` · pulso ${v.pulso}` : ''}`;
    case 'dolor':
      return `${v.valor} de 10`;
    default:
      return m.nota || '';
  }
}

/** Series para la gráfica: [{nombre, puntos:[{t, y}]}], ordenadas por fecha. */
export function series(mediciones, tipo) {
  const filas = mediciones.filter((m) => m.tipo === tipo).sort((a, b) => new Date(a.fechaHora) - new Date(b.fechaHora));
  const def = TIPOS[tipo];
  if (!def || tipo === 'nota') return [];
  const claves = tipo === 'presion' ? [['sis', 'Alta'], ['dia', 'Baja']] : [['valor', def.nombre]];
  return claves
    .map(([k, nombre]) => ({
      nombre,
      puntos: filas
        .filter((m) => m.valores && typeof m.valores[k] === 'number')
        .map((m) => ({ t: new Date(m.fechaHora).getTime(), y: m.valores[k] })),
    }))
    .filter((s) => s.puntos.length > 0);
}
