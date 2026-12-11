import { nuevoId } from '../lib/ids.js';
import { errorApp } from './errores.js';

/**
 * Modo demostración: mismos métodos que firebaseRepo, pero los datos viven en localStorage
 * de este dispositivo. Sirve para probar la app sin configurar Firebase.
 */
export function crearLocalRepo(almacen = globalThis.localStorage) {
  const K_USUARIOS = 'medc_demo_usuarios';
  const K_SESION = 'medc_demo_sesion';
  const leer = (k, def) => {
    try {
      const v = almacen.getItem(k);
      return v ? JSON.parse(v) : def;
    } catch {
      return def;
    }
  };
  const escribir = (k, v) => almacen.setItem(k, JSON.stringify(v));
  const kDatos = (uid) => `medc_demo_datos_${uid}`;

  const oyentesSesion = new Set();
  const oyentesDatos = new Set(); // { uid, nombre, cb, desde }

  const sesion = () => leer(K_SESION, null);
  const avisarSesion = () => oyentesSesion.forEach((cb) => cb(sesion()));

  const filas = (uid, nombre, desde) => {
    const todas = Object.values(leer(kDatos(uid), {})[nombre] || {});
    return desde ? todas.filter((x) => x.fecha >= desde) : todas;
  };
  const avisarDatos = (uid, nombre) =>
    oyentesDatos.forEach((o) => {
      if (o.uid === uid && o.nombre === nombre) o.cb(filas(uid, nombre, o.desde));
    });

  const mutar = (uid, fn) => {
    const datos = leer(kDatos(uid), {});
    const tocadas = new Set();
    fn(datos, tocadas);
    escribir(kDatos(uid), datos);
    tocadas.forEach((n) => avisarDatos(uid, n));
  };
  const poner = (datos, tocadas, nombre, objeto) => {
    const id = objeto.id || nuevoId();
    datos[nombre] = datos[nombre] || {};
    datos[nombre][id] = { ...objeto, id };
    tocadas.add(nombre);
    return id;
  };
  const quitar = (datos, tocadas, nombre, id) => {
    if (datos[nombre]) delete datos[nombre][id];
    tocadas.add(nombre);
  };

  return {
    modo: 'local',
    onErrorEscritura() {},

    auth: {
      observar(cb) {
        oyentesSesion.add(cb);
        queueMicrotask(() => cb(sesion()));
        return () => oyentesSesion.delete(cb);
      },
      async registrar(email, password) {
        const correo = email.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(correo)) throw { code: 'auth/invalid-email' };
        if (password.length < 6) throw { code: 'auth/weak-password' };
        const usuarios = leer(K_USUARIOS, {});
        if (usuarios[correo]) throw { code: 'auth/email-already-in-use' };
        usuarios[correo] = { uid: nuevoId(), password };
        escribir(K_USUARIOS, usuarios);
        escribir(K_SESION, { uid: usuarios[correo].uid, email: correo });
        avisarSesion();
      },
      async entrar(email, password) {
        const correo = email.trim().toLowerCase();
        const u = leer(K_USUARIOS, {})[correo];
        if (!u || u.password !== password) throw { code: 'auth/invalid-credential' };
        escribir(K_SESION, { uid: u.uid, email: correo });
        avisarSesion();
      },
      async salir() {
        almacen.removeItem(K_SESION);
        avisarSesion();
      },
      async recuperar(email) {
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw { code: 'auth/invalid-email' };
        throw errorApp('En modo demostración no se pueden enviar correos de recuperación.');
      },
    },

    suscribir(uid, nombre, cb, { desde } = {}) {
      const o = { uid, nombre, cb, desde };
      oyentesDatos.add(o);
      queueMicrotask(() => cb(filas(uid, nombre, desde)));
      return () => oyentesDatos.delete(o);
    },

    guardar(uid, nombre, objeto) {
      let id;
      mutar(uid, (d, t) => {
        id = poner(d, t, nombre, objeto);
      });
      return id;
    },

    eliminar(uid, nombre, id) {
      mutar(uid, (d, t) => quitar(d, t, nombre, id));
    },

    lote(uid, ops) {
      mutar(uid, (d, t) => {
        for (const o of ops) {
          if (o.op === 'delete') quitar(d, t, o.col, o.id);
          else poner(d, t, o.col, o.data);
        }
      });
    },

    async eliminarDonde(uid, nombre, campo, valor) {
      mutar(uid, (d, t) => {
        for (const [id, x] of Object.entries(d[nombre] || {})) if (x[campo] === valor) quitar(d, t, nombre, id);
      });
    },
  };
}
