# Media Luna · guía para Claude, GPT y cualquier otro asistente

* Rama de trabajo: `evolucion/landscape-playcanvas`. Parte siempre de su último
  commit (`git fetch`) y no uses `push --force`: otro asistente puede haber subido cambios.
* No tocar `main`: es el sitio público principal.
* Cada push a esa rama llega a dos lugares:
  1. **App de escritorio** (Media Luna Editor): revisa GitHub cada 20 segundos y baja sólo
     los archivos cambiados de `pc/`, `world/`, `catalogo/`, `module-format.js` y
     `meshopt_decoder.module.js`. No hay que reconstruirla.
  2. **Web** `/beta/pc/`, por GitHub Actions.
* Al cambiar un módulo de `pc/`, sube su `?v=` en quienes lo importan, hasta `editor.html`
  e `index.html`: la versión web guarda copia por ese número.
* El mapa (borrador, publicado, fotos, modelos subidos) vive en el servidor, no en Git.
  No escribas datos del mapa ni claves en el repositorio.
* `editor.js` debe conservar `__mleditor.prepareReload()` y `__mleditor.status()`: la app
  los usa para no perder trabajo al actualizarse.
* Prueba que el editor abra antes de subir; la app de Albert se actualiza sola.

Herramientas del editor: `docs/editor-herramientas.md`. App: `tools/desktop/README.md`.
