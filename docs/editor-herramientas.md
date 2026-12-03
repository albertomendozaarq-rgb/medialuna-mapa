# Editor PlayCanvas · herramientas del modo diseñador

El editor (`pc/editor.html`) carga sus herramientas desde `pc/tools/`.
Cada herramienta es **un archivo**; la lista y el orden de los botones están en
`pc/tools/index.js`.

| Herramienta | Archivo | Qué hace |
|---|---|---|
| Suelos y caminos (B) | `pc/tools/suelos.js` | Galería de los 12 suelos con su textura, pincel con tamaño, traslape (borde orgánico), intensidad y borrador. `[` `]` cambian el tamaño. Cada trazo se deshace completo. |
| Iluminación (L) | `pc/tools/iluminacion.js` | Hora del día / tiempo real, galería de lámparas para colocar y ajuste de la lámpara seleccionada (color, intensidad, alcance; ángulo y penumbra en reflectores). |

## Dónde se guarda

* **Guardar borrador**: objetos + hora del día (`data/world/draft.json`) y
  suelos pintados (`data/world/masks/draft-a|b|c.rgba.gz`).
* **Publicar**: copia ambos a «publicado» y deja una copia fechada en
  `data/world/history/` (60 versiones de objetos, 20 de suelos).
* El visualizador del cliente sólo lee lo publicado. Si el servidor aún no
  tiene suelos, se usan los del repositorio (`world/medialuna/terrain/masks`).

## Agregar una herramienta personalizada

1. Copiar `pc/tools/_plantilla.js` con un nombre nuevo (p. ej. `pc/tools/cercas.js`).
2. Editar `id`, `name`, `icon`, `help` y las funciones que use
   (`panel`, `activate`, `deactivate`, `pointerDown/Move/Up`, `onSelection`, `keyDown`).
   La plantilla documenta todo lo que el editor ofrece (`ctx`).
3. Añadir `'./cercas.js'` a `pc/tools/index.js`.
4. Si guarda datos propios, usar `ctx.onSave(async () => …)` y, para el
   servidor, una acción nueva en `api/world.php` con la misma clave.
5. Probar en local y publicar en `/beta/` como siempre.

Reglas: deshacer con `ctx.history.add`, cambios de objetos con `ctx.setField`,
pedir dibujo con `ctx.dirty()`, nada de claves en el código.

## Terreno (`pc/terrain-layer.js`)

* 12 suelos en un arreglo de texturas (`world/medialuna/terrain/soils/*.jpg`,
  generadas por el mismo `soilTexture()` del mapa anterior) mezclados por las
  3 máscaras RGBA 1024² de siempre.
* Cada suelo se muestrea 3 veces con giro y escala distintos (no se nota la
  repetición) y sólo se leen los suelos presentes en cada píxel.

## Iluminación (`pc/lighting.js`)

* Sol real para lat 32.1 / lon −116.59 según la hora; luna de noche.
* Lámparas con luz real (iluminación en clústeres: todas encendidas a la vez).
* Tonos ACES. `?hora=21` en el visualizador fuerza una hora para revisar.
