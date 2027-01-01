# Media Luna Editor (app de Mac)

El mismo editor de `/beta/pc/editor.html` en una ventana propia. Programa, modelos y
texturas se leen del disco; `api/` va al servidor. Comparte borrador, clave de diseño y
Publicar con la web.

* **Actualización**: `app/updater.js`. Cada 20 s consulta la rama en GitHub (público, sin
  clave), baja lo que cambió y verifica cada archivo. Sin cambios pendientes y tras 4 s sin
  usar el editor, entra sola; si hay cambios, muestra «Actualizar ahora».
* **Regresar**: menú Versión → Volver a la versión anterior.
* **Fallos**: la ventana se reabre con la última copia local. Registro en menú Versión.
* **Reconstruir** (sólo si cambia `tools/desktop/app`): `npm install` y `npm run build` en
  esta carpeta; queda en `dist/`. En Linux hace falta `rcodesign` (crate `apple-codesign`).
* Datos en el Mac: `~/Library/Application Support/Media Luna Editor/`.
* Pruebas: `MEDIALUNA_DATA` cambia la carpeta de datos y `MEDIALUNA_API` el servidor.
