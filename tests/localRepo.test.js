import { beforeEach, describe, expect, it } from 'vitest';
import { crearLocalRepo } from '../src/data/localRepo.js';

let repo;
beforeEach(() => {
  localStorage.clear();
  repo = crearLocalRepo(localStorage);
});
const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('autenticación local', () => {
  it('registra, entra, sale y valida', async () => {
    const eventos = [];
    repo.auth.observar((u) => eventos.push(u && u.email));
    await esperar();
    await expect(repo.auth.registrar('malcorreo', '123456')).rejects.toMatchObject({ code: 'auth/invalid-email' });
    await expect(repo.auth.registrar('a@b.com', '123')).rejects.toMatchObject({ code: 'auth/weak-password' });
    await repo.auth.registrar('A@b.com', '123456');
    await expect(repo.auth.registrar('a@b.com', '123456')).rejects.toMatchObject({ code: 'auth/email-already-in-use' });
    await repo.auth.salir();
    await expect(repo.auth.entrar('a@b.com', 'mala')).rejects.toMatchObject({ code: 'auth/invalid-credential' });
    await repo.auth.entrar('a@b.com', '123456');
    expect(eventos).toEqual([null, 'a@b.com', null, 'a@b.com']);
  });
});

describe('datos locales', () => {
  it('guardar / suscribir / eliminar con avisos en tiempo real', async () => {
    const vistos = [];
    repo.suscribir('u1', 'pacientes', (l) => vistos.push(l.map((x) => x.nombre)));
    await esperar();
    const id = repo.guardar('u1', 'pacientes', { nombre: 'Ana' });
    repo.guardar('u1', 'pacientes', { id, nombre: 'Ana María' }); // actualiza, no duplica
    repo.guardar('u1', 'pacientes', { nombre: 'Luis' });
    repo.eliminar('u1', 'pacientes', id);
    expect(vistos).toEqual([[], ['Ana'], ['Ana María'], ['Ana María', 'Luis'], ['Luis']]);
  });
  it('aísla los datos de cada usuario', async () => {
    repo.guardar('u1', 'pacientes', { nombre: 'Ana' });
    const l2 = [];
    repo.suscribir('u2', 'pacientes', (l) => l2.push(l.length));
    await esperar();
    expect(l2).toEqual([0]);
  });
  it('filtra por fecha con `desde`', async () => {
    repo.guardar('u1', 'tomas', { id: 'a', fecha: '2026-01-01' });
    repo.guardar('u1', 'tomas', { id: 'b', fecha: '2026-12-01' });
    let ids = [];
    repo.suscribir('u1', 'tomas', (l) => { ids = l.map((x) => x.id); }, { desde: '2026-06-01' });
    await esperar();
    expect(ids).toEqual(['b']);
  });
  it('lote y eliminarDonde', async () => {
    repo.lote('u1', [
      { op: 'set', col: 'tomas', data: { id: 't1', medicamentoId: 'm1', fecha: '2026-12-01' } },
      { op: 'set', col: 'tomas', data: { id: 't2', medicamentoId: 'm2', fecha: '2026-12-01' } },
      { op: 'set', col: 'medicamentos', data: { id: 'm1', nombre: 'X' } },
    ]);
    await repo.eliminarDonde('u1', 'tomas', 'medicamentoId', 'm1');
    let tomas = [];
    repo.suscribir('u1', 'tomas', (l) => { tomas = l.map((x) => x.id); });
    await esperar();
    expect(tomas).toEqual(['t2']);
    repo.lote('u1', [{ op: 'delete', col: 'tomas', id: 't2' }]);
    await esperar();
    expect(tomas).toEqual([]);
  });
});
