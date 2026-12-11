import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { nuevoId } from '../lib/ids.js';

/**
 * Estructura en Firestore (todo cuelga del usuario, por eso las reglas son simples):
 *   users/{uid}/pacientes/{id}
 *   users/{uid}/medicamentos/{id}
 *   users/{uid}/tomas/{id}
 *   users/{uid}/mediciones/{id}
 */
export function crearFirebaseRepo(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  let db;
  try {
    // Caché en el dispositivo: la app sigue funcionando sin internet y sincroniza al volver.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    db = getFirestore(app);
  }

  let alErrorEscritura = () => {};
  const guardarError = (p) => p.catch((e) => alErrorEscritura(e));

  return {
    modo: 'firebase',

    onErrorEscritura(fn) {
      alErrorEscritura = fn;
    },

    auth: {
      observar(cb) {
        return onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null));
      },
      async registrar(email, password) {
        await createUserWithEmailAndPassword(auth, email, password);
      },
      async entrar(email, password) {
        await signInWithEmailAndPassword(auth, email, password);
      },
      async salir() {
        await signOut(auth);
      },
      async recuperar(email) {
        await sendPasswordResetEmail(auth, email);
      },
    },

    /** Escucha una colección completa en tiempo real. `desde` filtra por el campo `fecha`. */
    suscribir(uid, nombre, cb, { desde } = {}, onError = () => {}) {
      const base = collection(db, 'users', uid, nombre);
      const consulta = desde ? query(base, where('fecha', '>=', desde)) : base;
      return onSnapshot(
        consulta,
        (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
        (e) => onError(e),
      );
    },

    // No se espera la confirmación del servidor: con la caché local la pantalla se actualiza
    // al instante y, sin internet, la escritura queda pendiente hasta que vuelva la conexión.
    guardar(uid, nombre, objeto) {
      const id = objeto.id || nuevoId();
      guardarError(setDoc(doc(db, 'users', uid, nombre, id), { ...objeto, id }));
      return id;
    },

    eliminar(uid, nombre, id) {
      guardarError(deleteDoc(doc(db, 'users', uid, nombre, id)));
    },

    /** ops: [{ op:'set', col, data } | { op:'delete', col, id }] — todo o nada. */
    lote(uid, ops) {
      const lote = writeBatch(db);
      for (const o of ops) {
        if (o.op === 'delete') {
          lote.delete(doc(db, 'users', uid, o.col, o.id));
        } else {
          const id = o.data.id || nuevoId();
          lote.set(doc(db, 'users', uid, o.col, id), { ...o.data, id });
        }
      }
      guardarError(lote.commit());
    },

    /** Borra todos los documentos de una colección donde `campo == valor` (de a 400 por lote). */
    async eliminarDonde(uid, nombre, campo, valor) {
      const snap = await getDocs(query(collection(db, 'users', uid, nombre), where(campo, '==', valor)));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const lote = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref));
        await lote.commit();
      }
    },
  };
}
