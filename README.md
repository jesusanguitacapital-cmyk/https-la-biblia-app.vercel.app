# La Biblia App

Aplicacion web personal para llevar un journal de trading, controlar estrategias, cuentas de fondeo, operaciones, retiros, calendarios y analisis visuales.

## Estado actual

- Frontend: React + Vite + TypeScript.
- Persistencia actual en navegador: `localStorage`.
- Build de produccion: `npm run build`.
- Carpeta de salida para publicar: `dist`.

## Desarrollo local

```bash
npm install
npm run dev:vite
```

Abre la app en:

```text
http://127.0.0.1:5173/
```

## Chat IA de la oficina

Cada trabajador tiene una especialidad y unas instrucciones privadas editables desde `Editar oficina`. El chat guarda un historial separado por trabajador en el dispositivo y utiliza una clave solo en el proceso backend/Electron.

Para activar respuestas reales en Electron, inicia la aplicación con:

```bash
OPENAI_API_KEY=tu_clave npm run dev
```

Opcionalmente puedes elegir el modelo con `OPENAI_CHAT_MODEL`. En Vercel, configura esas mismas variables en el proyecto; la ruta protegida es `/api/office-chat`. No pongas la clave en una variable `VITE_*` ni dentro del código del frontend.

## Publicar en Vercel

Configuracion recomendada:

- Framework Preset: `Vite`
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

## Oficina online y publicación

La oficina se guarda en la cuenta online mediante `/api/office-layout`, junto con la sesión protegida. Al iniciar sesión desde otro dispositivo se recuperan la distribución, las suboficinas, trabajadores, puertas, ventanas, colores y objetos editados. En la aplicación web el modo local no se ofrece; el modo local se conserva únicamente para Electron.

La habitación mantiene una vista isométrica fija: no se puede rotar la habitación. Desde `Editar oficina` se pueden mover y cambiar objetos, trabajadores, puertas y ventanas, crear o modificar suboficinas y guardar los cambios en la nube.

## Nota importante sobre datos

Ahora mismo los datos se guardan en el navegador mediante `localStorage`. Al publicar la web, podras abrir la app desde cualquier ordenador, pero cada navegador tendra sus propios datos.

Para sincronizar datos entre ordenadores hay que conectar una base de datos online, por ejemplo Supabase o Firebase, y migrar el guardado desde `localStorage` a usuario + base de datos.
