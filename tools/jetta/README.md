# Jetta clásico

Rehecho sobre la carrocería del modelo original de SketchUp (`mod:8483d2dc73446687032030a2`, en la rama
`respaldos/datos-servidor`, `principal/modules/`). Requiere Python con numpy y scipy.

1. `node tools/jetta/preparar.mjs original.glb /tmp/o.json`
2. `python3 tools/jetta/generar.py /tmp/o.json /tmp/jetta.glb`
3. `node tools/glb/optimize.mjs /tmp/jetta.glb --out /tmp/jo --no-palette`
4. `python3 tools/jetta/instalar.py /tmp/jo/jetta.lod0.glb` y miniatura nueva en `pc/thumbnails/` con la huella en el nombre.

Los materiales usan los nombres de `pc/vehicle-finish.js`. `pc/replacements.js` cambia los autos ya colocados.
