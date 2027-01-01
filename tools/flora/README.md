# Flora del rancho

59 especies generadas por código (Python: numpy, scipy, Pillow). No usa servicios externos.

- Generar: `python3 tools/flora/generar.py /tmp/flora [especie]` (máximo 2 procesos a la vez por memoria).
- Instalar en el mapa: `python3 tools/flora/instalar.py` copia los GLB y llena la tabla de `pc/flora.js`.
- Agregar especie: `arboles.py`, `palmas.py`, `agaves.py` o `cactus.py`; después generar e instalar.
- Revisar: copiar los GLB a `outputs/_flora/` y usar `ver.mjs`. Borrar esa carpeta al terminar.
- Miniatura: `world/medialuna/procedural/flora/<especie>.webp`, 709×418, desde `pc/model-preview.html?thumbnail=1&type=<especie>`.

Formato: `flora` → `variant-N` → `lod-alta` / `lod-baja`, metros reales, base en Y=0. Materiales con
nombre terminado en ` flora`. `TEXCOORD_1` = (flexión de rama, aleteo de hoja).

Viento: `pc/flora.js` lo calcula en la GPU. La base queda fija: todo el movimiento se anula a ras de
suelo y crece con la altura. No girar plantas ni copas desde `pc/wind.js`.

Reemplazos: `replaceOldPlants` cambia al abrir el mapa los módulos viejos por la especie nueva y
conserva posición, giro y altura. El siguiente guardado del borrador conserva el cambio.
