const ANCHO = 340;
const ALTO = 190;
const M = { izq: 40, der: 12, arr: 14, abajo: 28 };
const COLORES = ['var(--c-serie1)', 'var(--c-serie2)'];

const fecha = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });

/** Gráfica de líneas simple en SVG. series: [{nombre, puntos:[{t,y}]}] */
export default function Grafica({ series, unidad, titulo }) {
  const todos = series.flatMap((s) => s.puntos);
  if (!todos.length) return null;
  let minY = Math.min(...todos.map((p) => p.y));
  let maxY = Math.max(...todos.map((p) => p.y));
  if (minY === maxY) { minY -= 1; maxY += 1; }
  const holgura = (maxY - minY) * 0.1;
  minY -= holgura;
  maxY += holgura;
  const minT = Math.min(...todos.map((p) => p.t));
  const maxT = Math.max(...todos.map((p) => p.t));
  const x = (t) => (maxT === minT ? (M.izq + ANCHO - M.der) / 2 : M.izq + ((t - minT) / (maxT - minT)) * (ANCHO - M.izq - M.der));
  const y = (v) => M.arr + (1 - (v - minY) / (maxY - minY)) * (ALTO - M.arr - M.abajo);
  const redondeo = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  const marcas = [minY + holgura, (minY + maxY) / 2, maxY - holgura];
  const resumen = series
    .map((s) => `${s.nombre}: ${s.puntos.map((p) => redondeo(p.y)).join(', ')} ${unidad}`)
    .join('. ');

  return (
    <figure className="grafica">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={`${titulo}. ${resumen}`}>
        {marcas.map((v, i) => (
          <g key={i}>
            <line x1={M.izq} x2={ANCHO - M.der} y1={y(v)} y2={y(v)} className="rejilla" />
            <text x={M.izq - 6} y={y(v) + 4} textAnchor="end" className="eje">{redondeo(v)}</text>
          </g>
        ))}
        <text x={M.izq} y={ALTO - 6} className="eje">{fecha(minT)}</text>
        {maxT !== minT && <text x={ANCHO - M.der} y={ALTO - 6} textAnchor="end" className="eje">{fecha(maxT)}</text>}
        {series.map((s, i) => (
          <g key={s.nombre} style={{ color: COLORES[i % COLORES.length] }}>
            {s.puntos.length > 1 && (
              <polyline fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" points={s.puntos.map((p) => `${x(p.t)},${y(p.y)}`).join(' ')} />
            )}
            {s.puntos.map((p) => <circle key={p.t} cx={x(p.t)} cy={y(p.y)} r="4" fill="currentColor" />)}
          </g>
        ))}
      </svg>
      {series.length > 1 && (
        <figcaption className="leyenda">
          {series.map((s, i) => (
            <span key={s.nombre}><i style={{ background: COLORES[i % COLORES.length] }} />{s.nombre}</span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
