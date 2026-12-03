# Pipeline GLB · SketchUp → mapa

```bash
npm install                                   # una vez (sólo herramientas)
npm run glb:inspect  -- modelo.glb            # diagnóstico sin modificar nada
npm run glb:optimize -- modelo.glb --join     # genera lod0/lod1/lod2 + informe
```

Abre `tools/glb/preview.html` (con cualquier servidor local, p. ej. `php -S localhost:8000` en la raíz del repo) para comparar el maestro y el optimizado con la misma cámara, medidas, triángulos y draw calls, **antes** de sustituir nada en el mapa. Después, el GLB optimizado se importa en el Taller de módulos como hasta ahora.

## Qué hace, en orden

1. Analiza el maestro (mallas, triángulos, materiales, texturas, nodos, caja envolvente).
2. `dedup` — geometrías, materiales y texturas duplicados.
3. `instance` — mallas repetidas (sillas, postes, tejas) → instancias de GPU.
4. `flatten` + `palette` — jerarquía plana; materiales de color liso → una textura paleta.
5. `join` (con `--join`) — une mallas que comparten material: menos draw calls.
6. `weld`, `resample`, `prune` — vértices repetidos y restos sin uso.
7. `simplify` (meshoptimizer) — sólo en lod1 (~50 %) y lod2 (~15 %).
8. Texturas a WebP, máximo 2048 px (`--max-texture 1024` para móviles).
9. Cuantización + compresión Meshopt.
10. **Control dimensional**: compara la caja envolvente exacta (vértice por vértice, incluidas instancias) con el maestro. Si algo se mueve más de 5 mm, ese nivel se rechaza y no se escribe.

El maestro nunca se modifica.

## Resultados medidos (2 dic 2026)

| Modelo | Maestro | lod0 | lod1 | lod2 |
|---|---|---|---|---|
| `rancho-medialuna-v1.glb` (conceptual, colores por vértice) | 5.14 MB · 49 860 tri | **0.59 MB (−88.6 %)** · 49 860 tri | 0.58 MB · 49 305 | 0.58 MB · 49 214 |
| `MediaLuna-Rancho-reinterpretado.glb` (SketchUp real) | 93.1 MB · 1.45 M tri · 4 591 mallas · 1 785 materiales · 1 716 texturas · 104 277 nodos | **27.1 MB (−71 %)** · 1 860 primitivas · 1 860 nodos | 25.4 MB · 0.95 M tri dibujados | 24.5 MB · 0.65 M tri dibujados |

Informes completos en `docs/engine-2/mediciones/`.

Desviación dimensional máxima: 1.9 mm (cuantización). El GLB comprimido se cargó con el mismo `parseModel` del Taller de módulos: mismas medidas, mismos triángulos.

**Lectura:** el modelo conceptual casi no se simplifica porque cada triángulo tiene su propio color (no hay aristas compartidas que colapsar); su ganancia es la compresión. En el modelo de SketchUp, lo que queda son **texturas**: 1 690 imágenes distintas. El siguiente paso (Fase 03b) es un **atlas de texturas** y **KTX2**, que es lo que realmente baja el peso y la memoria de GPU. Para el mapa, el edificio debería quedar en el orden de 3–8 MB y ≤ 300 draw calls.

## Recomendaciones para exportar desde SketchUp

- Purgar componentes y materiales sin uso antes de exportar.
- Usar componentes para elementos repetidos (se convierten en instancias).
- Evitar texturas de 8192 px: con 2048 basta para el mapa.
- Exportar en metros, con Y hacia arriba y sin cámaras ni luces.
