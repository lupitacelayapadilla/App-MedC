const MENSAJES = {
  'auth/invalid-email': 'El correo no es válido.',
  'auth/missing-email': 'Escribe tu correo.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/email-already-in-use': 'Ya existe una cuenta con ese correo.',
  'auth/weak-password': 'La contraseña es muy corta (mínimo 6 caracteres).',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'Correo o contraseña incorrectos.',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.',
  'auth/network-request-failed': 'No hay conexión a internet.',
  'auth/operation-not-allowed': 'El acceso con correo y contraseña no está activado en Firebase.',
  'permission-denied': 'Sin permiso para guardar. Revisa las reglas de Firestore.',
  unavailable: 'Sin conexión. Se guardará cuando vuelva el internet.',
};

export function mensajeError(e) {
  const codigo = (e && (e.code || e.message)) || '';
  return MENSAJES[codigo] || (e && e.mensaje) || 'Ocurrió un error. Inténtalo de nuevo.';
}

export function errorApp(mensaje) {
  const e = new Error(mensaje);
  e.mensaje = mensaje;
  return e;
}
