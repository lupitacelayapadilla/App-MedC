import { describe, expect, it } from 'vitest';
import { ajusteExistencias, consumoSemanal, diasRestantes, pocoStock } from '../src/lib/stock.js';

const med = (e = {}) => ({ horarios: ['08:00', '20:00'], dias: [], porToma: 1, existencias: 28, avisoDias: 5, activo: true, ...e });

describe('existencias', () => {
  it('consumo semanal y días restantes', () => {
    expect(consumoSemanal(med())).toBe(14);
    expect(diasRestantes(med())).toBe(14); // 28 / 2 por día
    expect(diasRestantes(med({ porToma: 0.5 }))).toBe(28);
    expect(diasRestantes(med({ dias: [1, 3, 5] }))).toBe(Math.floor(28 / (6 / 7)));
  });
  it('sin control de existencias no hay aviso', () => {
    expect(diasRestantes(med({ existencias: null }))).toBeNull();
    expect(pocoStock(med({ existencias: null }))).toBe(false);
    expect(pocoStock(med({ existencias: '' }))).toBe(false);
  });
  it('avisa cuando alcanzan para pocos días y no en medicamentos inactivos', () => {
    expect(pocoStock(med({ existencias: 10 }))).toBe(true); // 5 días
    expect(pocoStock(med({ existencias: 12 }))).toBe(false); // 6 días
    expect(pocoStock(med({ existencias: 0 }))).toBe(true);
    expect(pocoStock(med({ existencias: 2, activo: false }))).toBe(false);
  });
  it('el ajuste descuenta al tomar, devuelve al deshacer y nunca baja de cero', () => {
    const m = med({ existencias: 10, porToma: 2 });
    expect(ajusteExistencias(m, null, 'tomada')).toBe(8);
    expect(ajusteExistencias(m, 'tomada', null)).toBe(12);
    expect(ajusteExistencias(m, 'omitida', 'tomada')).toBe(8);
    expect(ajusteExistencias(m, 'tomada', 'omitida')).toBe(12);
    expect(ajusteExistencias(m, null, 'omitida')).toBe(10);
    expect(ajusteExistencias(med({ existencias: 1, porToma: 2 }), null, 'tomada')).toBe(0);
    expect(ajusteExistencias(med({ existencias: null }), null, 'tomada')).toBeNull();
  });
});
