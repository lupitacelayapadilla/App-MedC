# Control Meds (app_medC)

Aplicación para el **control de medicamentos y el estado físico de adultos mayores**. Funciona en Android (y se puede compilar para iOS) con una sola base de código.

**Qué hace**

- **Hoy**: las tomas del día de una persona (o de todas), con botones *Tomada* / *Omitir* / *Deshacer*, progreso del día, tomas atrasadas y cumplimiento de los últimos 7 días.
- **Medicinas**: nombre, dosis, indicaciones, varios horarios al día, días de la semana, fechas de inicio y fin, pausar/reactivar, y **control de existencias** (descuenta al marcar *Tomada* y avisa cuando quedan pocos días).
- **Salud**: presión (con pulso), glucosa (con momento del día), peso, temperatura, oxigenación, dolor y notas; historial y gráfica.
- **Personas**: varios adultos mayores en una misma cuenta, con padecimientos, alergias, médico y contacto de emergencia (el teléfono se marca con un toque).
- **Recordatorios**: notificación a la hora de cada toma, aunque la app esté cerrada (en el teléfono).
- **Nube**: los datos viven en Firebase (Auth + Firestore) y se sincronizan; también funciona sin internet y se sube al volver la conexión.

> Esta app ayuda a organizar la medicación. No sustituye la indicación del médico ni de la farmacia.

## Tecnología

React 18 + Vite · Capacitor 7 (Android / iOS) · Firebase 11 (Auth + Firestore) · notificaciones locales de Capacitor · Vitest.

```
src/
  lib/        lógica pura (fechas, horarios, existencias, mediciones, recordatorios)
  data/       acceso a datos: firebaseRepo.js (nube) y localRepo.js (modo demostración)
  state/      AppContext.jsx (sesión, suscripciones, acciones)
  pages/      Hoy, Medicamentos, Salud, Pacientes, Ajustes, Acceso
  components/ piezas de interfaz
tests/        pruebas unitarias
android/ ios/ proyectos nativos generados por Capacitor
firestore.rules  reglas de seguridad (cada usuario solo ve lo suyo)
```

## 1. Requisitos

- [Node.js](https://nodejs.org) 20 o superior.
- Para Android: [Android Studio](https://developer.android.com/studio).
- Para iOS: una **Mac** con Xcode (Apple no permite compilar iOS desde Windows).
- Una cuenta de Google para Firebase (el plan gratuito *Spark* alcanza).

## 2. Instalar y probar sin configurar nada (modo demostración)

```powershell
npm install
npm run dev
```

Abre la dirección que muestre (normalmente http://localhost:5173). Sin Firebase configurado, la app arranca en **modo demostración**: crea una cuenta local y los datos se guardan solo en ese navegador. Sirve para ver y probar todo.

## 3. Conectar Firebase (datos en la nube)

1. Entra a <https://console.firebase.google.com> → **Agregar proyecto**.
2. **Authentication** → *Comenzar* → pestaña *Sign-in method* → activa **Correo electrónico/contraseña**.
3. **Firestore Database** → *Crear base de datos* → modo producción → elige una región.
4. **Configuración del proyecto** (engrane) → *Tus apps* → icono **Web (`</>`)** → registra la app → copia los valores de `firebaseConfig`.
5. Copia `.env.example` a `.env` y llena los valores:

   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

6. **Publica las reglas de seguridad** (¡importante!, sin esto cualquiera podría leer los datos o nadie podría guardar):

   ```powershell
   npm install -g firebase-tools
   firebase login
   firebase use --add        # elige tu proyecto
   firebase deploy --only firestore:rules,firestore:indexes
   ```

   También puedes pegar el contenido de `firestore.rules` en *Firestore → Reglas* desde la consola.
7. Reinicia `npm run dev`. Ya no aparece el aviso de modo demostración.

La llave `apiKey` de Firebase para web **no es un secreto** (la seguridad la dan las reglas), pero el archivo `.env` está en `.gitignore` de todos modos.

Estructura en Firestore: `users/{uid}/pacientes | medicamentos | tomas | mediciones`.

## 4. Compilar la app de Android

```powershell
npm run build
npx cap sync android
npx cap open android
```

En Android Studio espera a que termine *Gradle sync*, conecta un teléfono con *depuración USB* (o crea un emulador) y pulsa **Run ▶**. Para un instalable: *Build → Build Bundle(s) / APK(s)*.

- Si cambias código web, repite `npm run build` y `npx cap sync android`.
- Los recordatorios piden el permiso de notificaciones la primera vez (Ajustes → "Avisarme a la hora de cada toma"). En Android 12+ conviene permitir también *Alarmas y recordatorios* para la app, para que suenen a la hora exacta.
- Si algún fabricante (Xiaomi, Huawei, etc.) detiene apps en segundo plano, hay que desactivar el ahorro de batería para la app.

## 5. Compilar para iOS (solo en Mac)

```bash
npm run build
npx cap sync ios
npx cap open ios
```

En Xcode elige tu equipo en *Signing & Capabilities* y ejecuta. Nota: iOS permite como máximo **64 notificaciones programadas**; la app programa hasta 60 y las vuelve a programar cada vez que se abre y cada vez que cambias medicamentos, así que conviene abrirla de vez en cuando.

## 6. Cómo funcionan los recordatorios

- Se programan notificaciones locales repetidas (diarias o por día de la semana) para cada horario de cada medicamento activo.
- Se reprograman solas al agregar, editar, pausar o eliminar medicamentos.
- En el navegador solo avisan **mientras la página está abierta**.

## 7. Pruebas

```powershell
npm test
```

Cubren horarios, existencias, validación de mediciones, recordatorios y las dos capas de datos. La capa de Firebase se prueba contra una simulación de Firestore; **probarla con tu proyecto real de Firebase** (paso 3) es parte de la puesta en marcha.

## 8. Reemplazar el contenido viejo del repositorio

El repositorio original tenía solo un esqueleto de Gradle sin código. Este proyecto lo reemplaza por completo:

```powershell
git clone <tu-repo> ; cd app_medC
# borra los archivos viejos y copia aquí el contenido de este proyecto
git add -A
git commit -m "Reconstrucción de Control Meds (React + Capacitor + Firebase)"
git push
```

No subas `.env` ni `android/app/google-services.json` (ya están en `.gitignore`).

## Pendientes / ideas

- Notificaciones push para que un familiar vea las tomas omitidas.
- Compartir una persona entre varias cuentas (cuidadores).
- Exportar el historial a PDF para llevarlo al médico.
