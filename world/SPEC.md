# Media Luna World Data · especificación v1.0

Formato maestro del diseño del rancho, **independiente del motor gráfico**. Three.js (versión actual), PlayCanvas (versión nueva) o cualquier motor futuro leen y escriben esto; ninguno es la fuente de verdad.

Formatos abiertos únicamente: JSON, GeoJSON, GLB (glTF 2.0), PNG y binarios crudos documentados.

## Convenciones

| Tema | Convención |
|---|---|
| Unidades | Metros |
| Ejes | Derecha, **Y hacia arriba** (igual que glTF, Three.js y PlayCanvas: no hay conversión de ejes entre motores) |
| Plano | X y Z horizontales. `terrain.heightmap` define la correspondencia exacta X/Z ↔ rejilla INEGI |
| Rotación | `rotation.euler` en radianes, orden `XYZ` (Three.js); `rotation.quaternion` [x, y, z, w] equivalente. Los importadores deben usar el cuaternión |
| Escala | `[sx, sy, sz]` |
| Pivote | Base del objeto en `position` (a nivel del suelo); modelos GLB normalizados según `catalog.modules[].normalization` |
| Colores | sRGB |
| Identificadores | `obj-NNNNNN` estable por objeto (deriva del id interno); tipos de catálogo por nombre estable (`eucalipto`, `mod:<hash>`) |

## Estructura

```
world/medialuna/
  world.json              índice: versión, fuentes, conteos, sumas SHA-256 de cada archivo
  objects.json            todos los elementos colocados (lista)
  catalog.json            tipos: procedurales (generador + semilla) y modelos GLB
  layers.json             capas y categorías
  terrain/
    heightmap.json        rejilla INEGI: dimensiones, límites, alturas (m)
    soils.json            12 materiales de suelo: nombre, colores, canal de máscara
    masks/a.rgba.gz …     las mismas máscaras en binario exacto (gzip) para los motores
    soils/00.jpg … 11.jpg texturas repetibles de cada suelo (512²)
    masks/a.png b.png c.png  máscaras de pintura 1024×1024 RGBA8, PNG sin pérdida (ver soils.json);
                          cada canal es el peso 0–255 de un suelo. Ojo: editarlas en programas que
                          premultiplican alfa altera los canales RGB.
    albedo.png            color del suelo horneado 2048² (para motores sin el shader de mezcla)
  paths.geojson           senderos y caminos como curvas (FeatureCollection, coordenadas locales en m)
  vegetation-areas.geojson áreas de vegetación procedural (polígono + especies + densidad + semilla)
  routes.geojson          rutas de personajes, vehículos y animales
  stories.json            fichas, etiquetas, números de lugar y storytelling
  environment.json        hora/sol, cámara inicial
  procedural/<tipo>.glb   variantes horneadas de cada tipo procedural, comprimidas con Meshopt
                          (para motores que no ejecutan el generador)
```

Los modelos GLB publicados (edificios, vehículos) no se duplican en Git: `catalog.json` guarda su URL en el servidor, su SHA-256 y su copia en la rama `respaldos/datos-servidor`.

## objects.json

```json
{
  "id": "obj-000009",
  "legacyId": 9,
  "type": "eucalipto",
  "layer": "vegetacion",
  "category": "arboles",
  "position": [-60.108, 56.739, 84.901],
  "rotation": { "euler": [0, 4.43, 0], "quaternion": [0, 0.799, 0, -0.602] },
  "scale": [1, 1, 1],
  "procedural": { "seed": 16143, "variant": 3 },
  "title": "", "label": "", "annotation": null, "light": null
}
```

- `procedural.seed` es la información maestra: el generador reproduce exactamente la forma.
- `procedural.variant` indica cuál de las variantes horneadas (`procedural/<tipo>.glb`, nodo `variant-<n>`) usar en motores que no ejecutan el generador.
- Campos desconocidos se conservan: un importador nunca debe borrar lo que no entiende.

## Compatibilidad hacia atrás

`tools/world/export-world.mjs` convierte el avance v2–v5 del mapa actual a este formato. El proceso inverso (World Data → avance del mapa Three.js) es `tools/world/to-legacy.mjs` y se usa para verificar ida y vuelta sin pérdida.
