import { describe, expect, it } from 'vitest';
import { aProgramacion, construirRecordatorios, hashId } from '../src/lib/notificaciones.js';

const pacientes = [{ id: 'p1', nombre: 'Doña Lupe' }];
const med = (e = {}) => ({ id: 'm1', pacienteId: 'p1', nombre: 'Metformina', dosis: '850 mg', horarios: ['08:00', '14:00'], dias: [], activo: true, ...e });

describe('construirRecordatorios', () => {
  it('uno por horario, diario cuando no hay días elegidos', () => {
    const r = construirRecordatorios(pacientes, [med()], '2026-12-07');
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ hour: 8, minute: 0, weekday: null, title: 'Doña Lupe: Metformina' });
    expect(r[0].body).toContain('850 mg');
    expect(aProgramacion(r[0]).schedule.on).toEqual({ hour: 8, minute: 0 });
  });
  it('uno por día elegido, con weekday 1 = domingo', () => {
    const r = construirRecordatorios(pacientes, [med({ horarios: ['09:30'], dias: [1, 3] })], '2026-12-07');
    expect(r.map((x) => x.weekday)).toEqual([2, 4]); // lunes=2, miércoles=4
    expect(aProgramacion(r[0]).schedule.on).toEqual({ weekday: 2, hour: 9, minute: 30 });
  });
  it('omite inactivos, terminados y de pacientes que ya no existen', () => {
    expect(construirRecordatorios(pacientes, [med({ activo: false })], '2026-12-07')).toHaveLength(0);
    expect(construirRecordatorios(pacientes, [med({ fin: '2026-12-01' })], '2026-12-07')).toHaveLength(0);
    expect(construirRecordatorios(pacientes, [med({ pacienteId: 'otro' })], '2026-12-07')).toHaveLength(0);
  });
  it('los ids son enteros positivos de 32 bits y no se repiten', () => {
    const meds = Array.from({ length: 40 }, (_, i) => med({ id: `m${i}`, horarios: ['08:00', '12:00', '20:00'] }));
    const ids = construirRecordatorios(pacientes, meds, '2026-12-07').map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => { expect(Number.isInteger(id) && id > 0 && id < 2147483648).toBe(true); });
    expect(hashId('a')).toBe(hashId('a'));
  });
});
