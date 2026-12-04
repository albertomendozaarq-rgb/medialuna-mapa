# Migración a PlayCanvas · estado y decisiones

Rama: `migration/playcanvas` · Inicio: 3 dic 2026.

## Fase 1 · Respaldo, punto de restauración e inventario

| Respaldo | Dónde |
|---|---|
| Sitio publicado (sin cambios) | rama `main` y https://mapamedialuna.albertovelasco.com.mx/ |
| Último estado Three.js antes de migrar | rama `restauracion/antes-playcanvas` (= `evolucion/landscape-engine-2` @ f0f3fa5) |
| Datos del servidor (avance, máscaras, catálogo, cada GLB publicado) | rama `respaldos/datos-servidor`, actualizada automáticamente por `.github/workflows/snapshot-data.yml` en cada envío a `migration/**` (también se guarda como artefacto de GitHub 90 días) |

### Dónde vive la información del rancho

| Información | Ubicación actual |
|---|---|
| Objetos colocados, cámara, ambiente, pintura de suelos | Servidor: `data/project-state.json` (vía `api/save.php`) |
| Modelos GLB publicados (edificios, vehículos, palmas…) | Servidor: `data/modules/*.glb` + `data/modules.json` |
| Topografía INEGI | Código: `inegi-data.js` (rejilla 70 × 64, 770 × 710 m) |
| Generadores procedurales (especies, mobiliario, animales) | Código: `flora.js`, `props.js`, `fauna.js` |
| Copia local de trabajo | IndexedDB del navegador del diseñador |

### Inventario (avance del servidor, actualizado 3 dic 2026 07:03 UTC)

**1 026 elementos** · 54 tipos procedurales · 9 modelos GLB · 22 luces · 5 fichas/etiquetas de storytelling · 3 máscaras de suelo (12 materiales).

| Capa | Elementos | Principales |
|---|---|---|
| Vegetación | 824 | lavanda 138 · maguey 135 · vid 134 · eucalipto 129 · washingtonia 78 · arbusto 55 · dólar 47 · jacaranda 25 · majagua 24 · formio 15 · cactus 12 |
| Rancho | 106 | cercas (acero 38, palos 38, madera 29), carretas, barriles, regaderas |
| Fauna | 22 | gallos, pollitos, chivos, ovejas, burros, yegua, caballo, gavilanes |
| Iluminación | 22 | luces de sendero, cálidas, faroles, poste |
| Decoración, personas, vehículos, juegos, agua, edificios, señalización | 39 | arco principal, «PORTAL DOS CIRCULOS», jetta, f150, juegos infantiles, estanques, puente |
| Otros | 13 | **ver hallazgo abajo** |

**Hallazgo importante:** 13 elementos usan el modelo `mod:e08eb2bcd21996658ac79688`, pero ese GLB **no existe en el servidor** (responde 404). Es el origen del aviso «elementos no pudieron cargar su GLB». Sus posiciones están conservadas; falta volver a publicar el modelo desde el Taller de módulos (o indicar cuál era).

## Evaluación de los repositorios de PlayCanvas

Licencias verificadas en cada repositorio (3 dic 2026). Todas MIT.

| Repositorio | ¿Se usa? | Depende de servicios de PlayCanvas | Decisión |
|---|---|---|---|
| **engine** 2.24.3 | **Sí, integrado** (`pc/vendor/playcanvas.min.mjs`) | No | Motor objetivo. Incluye lo que el editor necesita y se puede usar sin la nube: gizmos de traslación/rotación/escala, `Picker` para seleccionar, `BatchManager`, instancing, sombras en cascada, cámara (`scripts/esm/camera-controls.mjs`), agua, cielo procedural y dinámico, efectos de cámara. |
| **pcui** 6.2 | Sí (Fase 6) | No | Componentes de interfaz del editor (paneles, inspector, árbol, selectores). Se usará para el inspector y el catálogo. |
| **observer** 1.8 | Sí (Fase 6) | No | Observación de datos e **historial (deshacer/rehacer)** que usa el editor oficial. Base del historial del nuevo editor. |
| **editor** 2.37 | **Sólo como referencia y fuente de código** | **Sí**: el frontend requiere el backend de playcanvas.com (inicio de sesión, almacenamiento de escenas y recursos, colaboración en tiempo real). Su guía de desarrollo local carga el frontend dentro de `playcanvas.com/editor/scene/<id>`. | No se puede alojar completo en tu dominio. Se reutilizan sus piezas independientes (gizmos del motor, pcui, observer) y se estudia su código de selección, jerarquía e inspector para adaptarlo. |
| **editor-api** | No | — | Archivado: se integró en el repositorio `editor`. |
| **editor-mcp-server** 0.7 | Opcional | **Sí**: controla una sesión abierta del Editor oficial en playcanvas.com | Útil sólo si decides usar también el Editor en la nube. No es necesario para operar ni publicar Media Luna. |
| **playcanvas-sync** | No | **Sí**: sincroniza archivos con un proyecto en playcanvas.com | No aplica a un proyecto alojado en tu propio dominio y en GitHub. |
| glTF-Transform / meshoptimizer | Sí (ya integrados) | No | Compresión Meshopt de todo el catálogo; PlayCanvas la lee con el mismo decodificador que ya publica el sitio. |

**Conclusión:** el motor PlayCanvas, pcui y observer se pueden usar 100 % bajo tu control (GitHub + tu hosting). El Editor oficial, su MCP y playcanvas-sync **requieren una cuenta y los servidores de PlayCanvas**; quedan como opción, no como dependencia.

## Fases 2–5 · Hechas en esta etapa

- **Formato Media Luna World Data v1.0** — `world/SPEC.md`. Datos maestros en `world/medialuna/` (13 MB, en Git).
- **Exportador** — `npm run world:export -- <respaldo>`: lee el respaldo del servidor y escribe todo el formato. Los generadores procedurales del mapa se ejecutan en un navegador sin pantalla y cada especie se hornea en 6 variantes GLB (Meshopt).
- **Verificación de ida y vuelta** — `npm run world:verify -- <respaldo>`: reconstruye el avance desde World Data y lo compara campo por campo con el original. Resultado: **1 026 / 1 026 objetos idénticos, cámara, ambiente y las 3 máscaras idénticas byte por byte (SHA-256). 0 diferencias.**
- **Visor PlayCanvas** — `pc/` (se publica en `/beta/pc/`): lee únicamente World Data. Coloca automáticamente **1 013 de 1 026** elementos (los 13 restantes son el modelo que falta en el servidor).

### Decisiones técnicas a tu consideración

- **Variantes de especie.** En PlayCanvas cada especie se dibuja con 6 formas (variantes) en lugar de una forma única por semilla. Es lo que permite dibujar todos los ejemplares de una variante en una sola llamada (técnica de juegos). La semilla original se conserva en los datos: nada se pierde, y el número de variantes es configurable.
- **Suelo.** El primer visor usa el color del suelo horneado a partir de las 12 máscaras. La mezcla detallada de texturas (shader) se porta en la Fase 8.
- **Hojas.** Las hojas instanciadas pierden su tinte por hoja al exportarse (se ven claras). Se corrige en la Fase 8.

## Mediciones (MacBook Pro M5 Pro, navegador del Claude desktop app, 3 dic 2026)

Misma información del rancho, mismo punto de vista general, ventana ≈1536 px de ancho.

| | Three.js (beta, perfil ULTRA) | PlayCanvas (`/beta/pc/`) |
|---|---|---|
| Elementos dibujados | 1 055 | 1 013 (13 sin modelo en el servidor) |
| Llamadas de dibujo por cuadro | 6 004 | **3 597** |
| Tiempo por cuadro (dibujando sin parar) | 21.2 ms (≈47 FPS) | **12.1 ms (≈83 FPS)** |
| Cuadros dibujados por segundo **con la vista quieta** | ≈49 (dibuja siempre) | **≈0** (bajo demanda: sólo dibuja al moverse) |
| Memoria JavaScript | 301 MB | **145 MB** |
| Tiempo hasta ver el mapa | 5.9 s | **2.4 s** |

La reducción de esfuerzo con la vista quieta (≈49 → ≈0 cuadros por segundo) es la que más impacta los ventiladores: mientras se piensa o se edita un panel, la GPU queda en reposo.

Pendiente de medir: CPU/GPU del sistema con el Monitor de Actividad (no es accesible desde el navegador) y teléfono.

## Biblioteca de objetos · primera integración

El icono **Biblioteca de objetos** de la barra izquierda abre el catálogo
en una ventana lateral con desplazamiento horizontal. El **Inspector** se despliega sobre el visor desde
la esquina superior derecha, sin reducir el ancho del lienzo. La biblioteca usa el catálogo
existente de World Data para buscar por nombre, categoría o identificador,
mostrar la altura declarada y el peso del archivo, y contar triángulos cuando
el catálogo dispone de ese dato. Los favoritos se guardan en el navegador.
Para colocar un recurso, selecciónalo y haz clic en el terreno. La colocación
entra en el historial y se guarda mediante el flujo de borrador existente.

El visor y el editor precargan únicamente los tipos presentes en la escena.
Al colocar un tipo nuevo, el editor carga su GLB y reúne las solicitudes
simultáneas del mismo tipo. Si falla la descarga, puede reintentarse sin
agregar un registro vacío al proyecto.

Esta integración reutiliza PlayCanvas Engine 2.24.3 y los componentes PCUI
6.2 y Observer 1.8 ya vendorizados (MIT). Los archivos de origen y sus
licencias se indican en `pc/vendor/README.txt`. Para la biblioteca se
adaptaron `pc/editor.html`, `pc/editor.js` y `pc/world-scene.js`.
El sitio estático se sirve sin compilación. Para ejecutar el verificador
de datos, instala las dependencias con `npm ci` y ejecuta
`npm run world:verify -- <carpeta-respaldo>`.

### Miniaturas y vista previa orbital

Cada ficha del catálogo muestra una miniatura WebP de 320 × 200 renderizada
desde su GLB. Las miniaturas se cargan conforme se recorren las fichas.
El botón **Vista 3D** abre un visor PlayCanvas independiente para girar y
acercar el modelo. La vista pide el GLB al abrirse y redibuja al interactuar
o cambiar de tamaño. Los modelos procedurales muestran la primera variante.
Las dos etiquetas virtuales disponibles muestran su texto de catálogo:
ambas usan geometría transparente como anclaje.

Se reutiliza el motor MIT vendorizado y el decodificador Meshopt del mapa.
La vista está en `pc/model-preview.html` y `pc/model-preview.js`. Las
miniaturas viven en `pc/thumbnails/` y su nombre incorpora el hash del GLB.
Para regenerarlas desde la raíz, instala las dependencias con `npm ci` y
ejecuta `npm run world:thumbnails -- <carpeta-respaldo> <ruta-a-Chrome>`.
El generador verifica los hashes contra el catálogo y crea los WebP con
Playwright y Sharp, dependencias de desarrollo existentes. Para comprobar
la integración, abre la biblioteca en el editor, selecciona **Vista 3D**,
gira y acerca el modelo y cierra el diálogo. La ficha sigue disponible para
colocarlo en el terreno.

Quedan pendientes la importación validada de edificios y la edición
persistente de materiales por superficie.
