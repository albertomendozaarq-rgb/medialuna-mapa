# Arquitectura propuesta · dos productos, un repositorio

| | **MEDIA LUNA WORLD** | **TO.DO LANDSCAPE ENGINE** |
|---|---|---|
| Para quién | Visitantes del rancho | TO.DO Arquitectura (diseño de parques, desarrollos, planes maestros) |
| Qué es | Exploración, experiencias, información turística, animaciones, navegación móvil | Terreno, paisajismo procedural, importación arquitectónica, optimización, publicación de mundos 3D |
| Contenido | Específico del rancho: topografía INEGI, edificios, especies, historias, lugares | Genérico: no sabe qué es «Media Luna» |
| Se publica | `mapamedialuna.albertovelasco.com.mx` | Se reutiliza en otros proyectos (cada uno con su propio «World») |

Media Luna es el **primer mundo** construido con el motor. La regla para separar: si una pieza serviría igual en otro proyecto (un desarrollo inmobiliario, un parque temático), pertenece al motor; si menciona el rancho, pertenece al mundo.

## Estructura objetivo (migración gradual, sin compilación obligatoria)

```
engine/                     TO.DO Landscape Engine (genérico)
  index.js                  instalación del motor en una app            ← YA EXISTE
  quality.js                perfiles gráficos + resolución dinámica    ← YA EXISTE
  perf-lab.js               PERFORMANCE LAB                             ← YA EXISTE
  terrain/                  malla por sectores con LOD, pintura de suelos, senderos por curvas (Fase 04)
  vegetation/               prototipos por especie, pinceles, instancias, viento en shader, impostores (Fase 04)
  world/                    streaming por sectores, caché, liberación de memoria (hoy en world.js)
  atmosphere/               cielo, niebla, agua, postproceso (Fase 05)
  life/                     agentes sobre rutas compartidas, LOD de animación (Fase 06)
  io/                       formato de proyecto versionado, cargadores (GLB+Meshopt, KTX2)
worlds/media-luna/          MEDIA LUNA WORLD (contenido)
  terrain.inegi.json        topografía real
  species/, props/          catálogo propio del rancho
  places/, stories/         lugares, fichas, recorridos
tools/                      herramientas de Node (no se publican)
  glb/                      pipeline SketchUp → web                     ← YA EXISTE
  bench/                    mediciones reproducibles                    ← YA EXISTE
studio.html                 modo diseñador (carga el motor completo)
index.html                  modo visitante (carga sólo lo necesario)
```

Hoy `index.html` sirve ambos modos y separa por la clase `design-mode`. **Se conserva así** hasta la Fase 07: el siguiente paso seguro es que el visitante no descargue el código de edición (catálogo, inspector, taller de módulos), lo cual reduce la carga inicial sin cambiar lo que ve.

## Formato de proyecto v5 (aprobado e implementado el 2 dic 2026)

El avance actual vive en un JSON de 16.8 MB con las máscaras dentro. Propuesta para la versión 5 del formato, **compatible hacia atrás** (se seguirán leyendo los proyectos v2–v4):

```
data/project/
  project.json      objetos, cámara, ambiente, referencias  (KB)
  masks/a.png …     máscaras de suelo como imágenes binarias (sólo las que tienen pintura)
  vegetation.bin    instancias de pinceles: posición/rotación/escala/especie (Fase 04)
```

Implementación real (`engine/io/project-v5.js` + `api/save.php`):

- `data/project-state.json` guarda objetos, cámara, ambiente y `masks: {rev, a, b, c}`.
- Cada máscara no vacía se guarda como `data/masks/<rev>-<a|b|c>.mask` (gzip). Se sirve con `save.php?mask=a&rev=…` y caché permanente (la revisión cambia en cada publicación).
- Se conservan las máscaras del estado actual y del respaldo (`project-state.backup.json`); las demás se borran al publicar.
- Los avances v2–v4 se siguen leyendo; la primera publicación desde la versión nueva los convierte a v5.

Medido con el avance actual: **16.8 MB → 17.8 KB de JSON + 481 KB de máscaras** (la vacía no se descarga). Las máscaras recuperadas son idénticas byte por byte (SHA-256).

**Precaución:** una vez que el sitio principal guarde en v5, volver a publicar una versión anterior del código (que sólo entiende v2–v4) no podría leer el avance. Antes de regresar a una versión vieja, restaurar `project-state.backup.json` si es v4.

## Decisiones que se mantienen

- **Three.js, no PlayCanvas.** Todo el editor, el guardado y la UI están hechos sobre Three.js r170; cambiar de motor no aporta calidad visual que Three no pueda alcanzar en WebGL2.
- **WebGL2 primero, WebGPU después.** WebGPU aún no está en todos los móviles; se evaluará como perfil ULTRA cuando Three lo estabilice en la versión instalada.
- **Sin paso de compilación para publicar.** Seguir publicando archivos tal cual en cPanel. Las herramientas de Node sólo procesan recursos.
- **Colocación manual y pinceles conviven.** Los pinceles crean masas vegetales; los ejemplares importantes (un árbol frente al restaurante) se siguen colocando a mano.
