# Portón eléctrico corredizo

- Modelo: `python3 tools/porton/generar.py /tmp/porton.glb`
- Optimizar: `node tools/glb/optimize.mjs /tmp/porton.glb --out /tmp/po --no-palette`
- Instalar: `python3 tools/porton/instalar.py /tmp/po/porton.lod0.glb` (restituye `variant-0` y actualiza el catálogo). La miniatura de `pc/thumbnails/` lleva la huella nueva en el nombre.
- Probar la lógica: `node tools/porton/probar.mjs`

Comportamiento en `pc/gates.js`; `pc/traffic.js` detiene a quien espera. Cualquier modelo del catálogo
puede ser portón: nodo `hoja-corrediza` y `gate: {width, line, travel, sensor, speed}` en metros.
