// Prueba el adaptador de Firebase contra una simulación en memoria de Firestore/Auth.
// (No sustituye probarlo con un proyecto real de Firebase.)
import { beforeEach, describe, expect, it, vi } from 'vitest';

const bd = new Map(); // ruta -> datos
const escuchas = [];
const registro = { auth: [], lotes: 0, fallar: false };

vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({ app: true })) }));
vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn((_a, cb) => { cb({ uid: 'U1', email: 'a@b.com' }); return () => {}; }),
  createUserWithEmailAndPassword: vi.fn(async (_a, e, p) => registro.auth.push(['reg', e, p])),
  signInWithEmailAndPassword: vi.fn(async (_a, e, p) => registro.auth.push(['in', e, p])),
  signOut: vi.fn(async () => registro.auth.push(['out'])),
  sendPasswordResetEmail: vi.fn(async (_a, e) => registro.auth.push(['reset', e])),
}));
vi.mock('firebase/firestore', () => {
  const ref = (...partes) => ({ ruta: partes.slice(1).join('/'), partes: partes.slice(1) });
  const notificar = () => escuchas.forEach((l) => l());
  const docsDe = (c, filtro) => [...bd.entries()]
    .filter(([ruta]) => ruta.startsWith(c.ruta + '/') && ruta.split('/').length === c.partes.length + 1)
    .map(([ruta, data]) => ({ id: ruta.split('/').pop(), data: () => data, ref: { ruta } }))
    .filter((d) => !filtro || filtro(d.data()));
  const aplicarLote = () => {
    const ops = [];
    return {
      set: (r, d) => ops.push(() => bd.set(r.ruta, d)),
      delete: (r) => ops.push(() => bd.delete(r.ruta)),
      commit: async () => { if (registro.fallar) throw { code: 'permission-denied' }; registro.lotes += 1; ops.forEach((o) => o()); notificar(); },
    };
  };
  return {
    getFirestore: vi.fn(() => ({})),
    initializeFirestore: vi.fn(() => ({})),
    persistentLocalCache: vi.fn(() => ({})),
    persistentMultipleTabManager: vi.fn(() => ({})),
    collection: (_db, ...p) => ref(_db, ...p),
    doc: (_db, ...p) => ref(_db, ...p),
    where: (campo, op, valor) => ({ campo, op, valor }),
    query: (c, w) => ({ ...c, w }),
    setDoc: async (r, d) => { if (registro.fallar) throw { code: 'permission-denied' }; bd.set(r.ruta, d); notificar(); },
    deleteDoc: async (r) => { bd.delete(r.ruta); notificar(); },
    getDocs: async (q) => ({
      docs: docsDe(q, (d) => !q.w || (q.w.op === '==' ? d[q.w.campo] === q.w.valor : d[q.w.campo] >= q.w.valor)),
    }),
    onSnapshot: (q, ok) => {
      const emitir = () => ok({ docs: docsDe(q, (d) => !q.w || (q.w.op === '>=' ? d[q.w.campo] >= q.w.valor : d[q.w.campo] === q.w.valor)) });
      escuchas.push(emitir);
      emitir();
      return () => escuchas.splice(escuchas.indexOf(emitir), 1);
    },
    writeBatch: () => aplicarLote(),
  };
});

import { crearFirebaseRepo } from '../src/data/firebaseRepo.js';

let repo;
beforeEach(() => {
  bd.clear();
  escuchas.length = 0;
  registro.auth.length = 0;
  registro.lotes = 0;
  registro.fallar = false;
  repo = crearFirebaseRepo({ apiKey: 'x', projectId: 'p', appId: 'a' });
});

describe('firebaseRepo (simulado)', () => {
  it('auth delega en el SDK y entrega { uid, email }', async () => {
    let usuario;
    repo.auth.observar((u) => { usuario = u; });
    expect(usuario).toEqual({ uid: 'U1', email: 'a@b.com' });
    await repo.auth.registrar('a@b.com', '123456');
    await repo.auth.entrar('a@b.com', '123456');
    await repo.auth.recuperar('a@b.com');
    await repo.auth.salir();
    expect(registro.auth.map((x) => x[0])).toEqual(['reg', 'in', 'reset', 'out']);
  });

  it('guarda bajo users/{uid}/{colección}/{id} y devuelve el id al instante', async () => {
    const id = repo.guardar('U1', 'pacientes', { nombre: 'Ana' });
    expect(typeof id).toBe('string');
    await Promise.resolve();
    expect(bd.get(`users/U1/pacientes/${id}`)).toEqual({ nombre: 'Ana', id });
    expect(repo.guardar('U1', 'pacientes', { id: 'fijo', nombre: 'Luis' })).toBe('fijo');
  });

  it('suscribir entrega los documentos con su id y se actualiza', async () => {
    let lista = [];
    const parar = repo.suscribir('U1', 'pacientes', (l) => { lista = l; });
    repo.guardar('U1', 'pacientes', { id: 'a', nombre: 'Ana' });
    await Promise.resolve();
    repo.guardar('U2', 'pacientes', { id: 'z', nombre: 'Otro usuario' });
    await Promise.resolve();
    expect(lista.map((x) => x.id)).toEqual(['a']);
    parar();
    expect(escuchas).toHaveLength(0);
  });

  it('suscribir con `desde` filtra por fecha', async () => {
    repo.guardar('U1', 'tomas', { id: 'viejo', fecha: '2026-01-01' });
    repo.guardar('U1', 'tomas', { id: 'nuevo', fecha: '2026-12-01' });
    await Promise.resolve();
    let lista = [];
    repo.suscribir('U1', 'tomas', (l) => { lista = l; }, { desde: '2026-06-01' });
    expect(lista.map((x) => x.id)).toEqual(['nuevo']);
  });

  it('lote aplica todo junto', async () => {
    repo.guardar('U1', 'tomas', { id: 'x', fecha: '2026-12-01' });
    await Promise.resolve();
    repo.lote('U1', [
      { op: 'set', col: 'medicamentos', data: { id: 'm1', existencias: 9 } },
      { op: 'delete', col: 'tomas', id: 'x' },
    ]);
    await Promise.resolve();
    expect(registro.lotes).toBe(1);
    expect(bd.has('users/U1/tomas/x')).toBe(false);
    expect(bd.get('users/U1/medicamentos/m1')).toEqual({ id: 'm1', existencias: 9 });
  });

  it('eliminarDonde borra solo lo que coincide', async () => {
    repo.guardar('U1', 'tomas', { id: 'a', medicamentoId: 'm1' });
    repo.guardar('U1', 'tomas', { id: 'b', medicamentoId: 'm2' });
    await Promise.resolve();
    await repo.eliminarDonde('U1', 'tomas', 'medicamentoId', 'm1');
    expect([...bd.keys()]).toEqual(['users/U1/tomas/b']);
  });

  it('un error al escribir (guardar y lote) se avisa por onErrorEscritura', async () => {
    const errores = [];
    repo.onErrorEscritura((e) => errores.push(e.code));
    registro.fallar = true;
    repo.guardar('U1', 'pacientes', { nombre: 'X' });
    repo.lote('U1', [{ op: 'set', col: 'tomas', data: { id: 'a' } }]);
    await new Promise((r) => setTimeout(r, 0));
    expect(errores).toEqual(['permission-denied', 'permission-denied']);
    expect(bd.size).toBe(0);
  });
});
