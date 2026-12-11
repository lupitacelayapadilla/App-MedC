import { describe, expect, it } from 'vitest';
import { aNumero, formatoMedicion, series, validarMedicion } from '../src/lib/medidas.js';

describe('validarMedicion', () => {
  it('acepta coma decimal', () => {
    expect(aNumero('36,5')).toBe(36.5);
    expect(validarMedicion('temperatura', { valor: '36,8' }).valores).toEqual({ valor: 36.8 });
  });
  it('presión: requiere alta y baja, la baja menor que la alta, pulso opcional', () => {
    expect(validarMedicion('presion', { sis: '', dia: '' }).errores).toMatchObject({ sis: expect.any(String), dia: expect.any(String) });
    expect(validarMedicion('presion', { sis: '120', dia: '130' }).errores.dia).toMatch(/menor/);
    const ok = validarMedicion('presion', { sis: '120', dia: '80', pulso: '' });
    expect(ok.errores).toEqual({});
    expect(ok.valores).toEqual({ sis: 120, dia: 80 });
  });
  it('rechaza texto, fuera de rango y decimales donde no se permiten', () => {
    expect(validarMedicion('glucosa', { valor: 'abc' }).errores.valor).toMatch(/números/);
    expect(validarMedicion('glucosa', { valor: '5' }).errores.valor).toMatch(/entre/);
    expect(validarMedicion('glucosa', { valor: '99.5' }).errores.valor).toMatch(/entero/);
    expect(validarMedicion('temperatura', { valor: '50' }).errores.valor).toMatch(/entre/);
    expect(validarMedicion('dolor', { valor: '0' }).errores).toEqual({});
  });
  it('la nota exige texto', () => {
    expect(validarMedicion('nota', {}, '  ').errores.nota).toBeTruthy();
    expect(validarMedicion('nota', {}, 'Mareo por la tarde').errores).toEqual({});
  });
  it('tipo desconocido', () => {
    expect(validarMedicion('xyz', {}).errores.tipo).toBeTruthy();
  });
});

describe('formato y series', () => {
  it('da formato legible', () => {
    expect(formatoMedicion({ tipo: 'presion', valores: { sis: 120, dia: 80, pulso: 70 } })).toBe('120/80 mmHg · pulso 70');
    expect(formatoMedicion({ tipo: 'glucosa', valores: { valor: 95 }, momento: 'Ayunas' })).toBe('95 mg/dL · ayunas');
    expect(formatoMedicion({ tipo: 'nota', nota: 'Hola' })).toBe('Hola');
  });
  it('ordena por fecha y separa alta/baja', () => {
    const ms = [
      { tipo: 'presion', fechaHora: '2026-12-02T10:00:00Z', valores: { sis: 130, dia: 85 } },
      { tipo: 'presion', fechaHora: '2026-12-01T10:00:00Z', valores: { sis: 120, dia: 80 } },
      { tipo: 'peso', fechaHora: '2026-12-01T10:00:00Z', valores: { valor: 70 } },
    ];
    const s = series(ms, 'presion');
    expect(s.map((x) => x.nombre)).toEqual(['Alta', 'Baja']);
    expect(s[0].puntos.map((p) => p.y)).toEqual([120, 130]);
    expect(series(ms, 'nota')).toEqual([]);
  });
});
