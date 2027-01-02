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

## Consumo de tokens (desarrollo y modelos GLB)

* Empieza por lo último: `git log -5 --stat` y los archivos del encargo. Busca por nombre o
  texto y lee sólo el tramo necesario; no recorras el repositorio ni imprimas archivos o
  registros completos.
* No pidas ni vuelvas a leer lo que ya está en la conversación, en esta guía o en `docs/`.
* Cambia sólo lo pedido y reutiliza lo que existe. Agrupa los cambios en un solo commit y push.
* Verifica una vez, con la prueba más pequeña que cubra el cambio. Repite sólo si falló o
  cambiaste algo más. Las capturas, sólo cuando importe cómo se ve.
* Si algo falla dos veces por la misma causa, cambia de método o explica el bloqueo.
* No uses subagentes salvo que Albert lo pida.
* Pregunta sólo si la respuesta cambia el resultado. Al terminar, informa en pocas líneas qué
  cambió, qué se probó y qué falta; no afirmes ahorros que no mediste.
* Ahorrar no permite omitir la prueba de que el editor abre ni la comprobación de un GLB.

Herramientas del editor: `docs/editor-herramientas.md`. App: `tools/desktop/README.md`.

## Publicar cambios de `pc/` en dos envíos
El servidor recibe los archivos en orden alfabético y los navegadores guardan cada `archivo.js?v=` hasta 4 horas. Si `editor.js` pide `world-scene.js?v=NUEVO` antes de que llegue, queda guardada la versión vieja con el número nuevo. Por eso:
1. Primer envío: modelos, catálogos y módulos ya modificados (incluidos los `?v=` dentro de `world-scene.js`).
2. Cuando termine de publicarse, segundo envío: sólo los `?v=` de `app.js`, `editor.js`, `index.html` y `editor.html`.
