import { describe, expect, it } from 'vitest';
import { aplicaEn, claveToma, cumplimiento, proximaToma, resumenDia, tomasDelDia } from '../src/lib/horarios.js';
import { aISO, deISO, diaSemana, edad, hora12, sumarDias } from '../src/lib/fechas.js';

const LUNES = '2026-12-07'; // es lunes
const med = (extra = {}) => ({ id: 'm1', pacienteId: 'p1', nombre: 'Losartán', horarios: ['08:00', '20:00'], dias: [], activo: true, ...extra });
const A = (iso, h, m = 0) => { const d = deISO(iso); d.setHours(h, m, 0, 0); return d; };

describe('fechas', () => {
  it('usa la fecha local, no UTC (23:30 sigue siendo el mismo día)', () => {
    expect(aISO(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
    expect(aISO(new Date(2026, 11, 7, 0, 5))).toBe('2026-12-07');
  });
  it('suma días cruzando mes y año', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('día de la semana (0 = domingo)', () => {
    expect(diaSemana(LUNES)).toBe(1);
    expect(diaSemana('2026-12-06')).toBe(0);
  });
  it('formato 12 horas', () => {
    expect(hora12('00:05')).toBe('12:05 a. m.');
    expect(hora12('12:00')).toBe('12:00 p. m.');
    expect(hora12('20:30')).toBe('8:30 p. m.');
  });
  it('edad respeta si ya cumplió años', () => {
    expect(edad('1950-12-08', new Date(2026, 11, 7))).toBe(75);
    expect(edad('1950-12-07', new Date(2026, 11, 7))).toBe(76);
    expect(edad('', new Date())).toBeNull();
  });
});

describe('aplicaEn', () => {
  it('sin días = todos los días', () => {
    for (let i = 0; i < 7; i += 1) expect(aplicaEn(med(), sumarDias(LUNES, i))).toBe(true);
  });
  it('solo los días elegidos', () => {
    const m = med({ dias: [1, 3, 5] }); // L, M, V
    expect(aplicaEn(m, LUNES)).toBe(true);
    expect(aplicaEn(m, sumarDias(LUNES, 1))).toBe(false);
    expect(aplicaEn(m, sumarDias(LUNES, 2))).toBe(true);
  });
  it('respeta inicio, fin y activo', () => {
    const m = med({ inicio: '2026-12-08', fin: '2026-12-10' });
    expect(aplicaEn(m, LUNES)).toBe(false);
    expect(aplicaEn(m, '2026-12-08')).toBe(true);
    expect(aplicaEn(m, '2026-12-10')).toBe(true);
    expect(aplicaEn(m, '2026-12-11')).toBe(false);
    expect(aplicaEn(med({ activo: false }), LUNES)).toBe(false);
  });
});

describe('tomasDelDia', () => {
  it('ordena por hora y marca pendiente / atrasada según la hora', () => {
    const items = tomasDelDia([med({ horarios: ['20:00', '08:00'] })], [], LUNES, A(LUNES, 8, 30));
    expect(items.map((i) => [i.hora, i.estado])).toEqual([['08:00', 'pendiente'], ['20:00', 'pendiente']]);
    const tarde = tomasDelDia([med()], [], LUNES, A(LUNES, 9, 5));
    expect(tarde[0].estado).toBe('atrasada'); // pasó más de 1 h de las 08:00
  });
  it('usa el registro cuando existe', () => {
    const reg = { id: claveToma('m1', LUNES, '08:00'), estado: 'tomada' };
    const items = tomasDelDia([med()], [reg], LUNES, A(LUNES, 23, 0));
    expect(items[0].estado).toBe('tomada');
    expect(items[1].estado).toBe('atrasada');
  });
  it('un día futuro nunca está atrasado y uno pasado sí', () => {
    expect(tomasDelDia([med()], [], sumarDias(LUNES, 1), A(LUNES, 23, 0)).every((i) => i.estado === 'pendiente')).toBe(true);
    expect(tomasDelDia([med()], [], sumarDias(LUNES, -1), A(LUNES, 1, 0)).every((i) => i.estado === 'atrasada')).toBe(true);
  });
  it('horarios repetidos se cuentan una vez', () => {
    expect(tomasDelDia([med({ horarios: ['08:00', '08:00'] })], [], LUNES, A(LUNES, 7)).length).toBe(1);
  });
  it('resumen cuenta cada estado', () => {
    const reg = [{ id: claveToma('m1', LUNES, '08:00'), estado: 'omitida' }];
    const r = resumenDia(tomasDelDia([med()], reg, LUNES, A(LUNES, 21, 30)));
    expect(r).toEqual({ total: 2, tomadas: 0, omitidas: 1, pendientes: 0, atrasadas: 1 });
  });
});

describe('cumplimiento', () => {
  it('no cuenta tomas futuras y devuelve null si aún no hay ninguna vencida', () => {
    expect(cumplimiento([med()], [], 1, A(LUNES, 6, 0))).toBeNull();
  });
  it('porcentaje de tomadas sobre las vencidas', () => {
    const regs = [
      { id: claveToma('m1', LUNES, '08:00'), estado: 'tomada' },
      { id: claveToma('m1', LUNES, '20:00'), estado: 'omitida' },
    ];
    expect(cumplimiento([med()], regs, 1, A(LUNES, 21, 30))).toBe(50);
  });
});

describe('proximaToma', () => {
  it('devuelve la siguiente sin registrar, incluso mañana', () => {
    expect(proximaToma([med()], [], A(LUNES, 7, 0)).hora).toBe('08:00');
    expect(proximaToma([med()], [], A(LUNES, 21, 0)).fecha).toBe(sumarDias(LUNES, 1));
  });
});
