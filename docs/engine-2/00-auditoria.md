# FASE 01 · Auditoría y mediciones iniciales

Fecha: 2 dic 2026 · Rama: `evolucion/landscape-engine-2` · Punto de partida: `main` @ `5474fae` («Bust cached map resources», 14 oct 2026).
El sitio publicado sirve el mismo `index.html` («Media Luna · Taller de paisaje») que `main`.

## 1. Cómo está construido

| Aspecto | Estado actual |
|---|---|
| Motor gráfico | Three.js **r170** (`three.module.js`, WebGL2), sin compilación: módulos ES + `importmap`. |
| Aplicación | `index.html` + `app.js` (orquestación, UI, guardado) + módulos: `terrain.js`, `flora.js`, `fauna.js`, `props.js`, `modules.js`, `lighting.js`, `world.js`, `gestures.js`, `inegi-data.js`. |
| Terreno | Malla de **70 × 64 vértices** (≈11 m entre vértices) sobre `HEIGHT_GRID` de INEGI (770 × 710 m). Pintura de suelos en 3 máscaras RGBA de 1024² (12 suelos). |
| Vegetación y objetos | 100 % procedurales (sin archivos). Cada ejemplar construye **su propia geometría y su propio material**. Las hojas sí usan `InstancedMesh` dentro de cada árbol. |
| GLB | Taller de módulos: `GLTFLoader` sin decodificadores; Draco, Meshopt y KTX2 eran rechazados. Publicación en `data/modules/*.glb` vía `api/save.php`. |
| Iluminación | Hemisférica + sol direccional con sombra PCFSoft 1024², posición solar real de Baja California, 8 ranuras de luces nocturnas, sombra recalculada sólo bajo demanda. |
| Carga inteligente | Ya existe: rejilla de 140 m (`StreamingGrid`), carga progresiva por cuadrantes, descarga de lejanos, resolución adaptativa (1 en movimiento / 1.25 en reposo). |
| Almacenamiento | Un solo JSON (`data/project-state.json`, o `project-seed.json` si no existe) con objetos + máscaras en base64. Copia local en IndexedDB. Escritura con clave de administrador (`X-Admin-Token`, `api/config.php` fuera de Git). |
| Despliegue | Dos mecanismos: `.cpanel.yml` (lista explícita de archivos) y `.github/workflows/deploy.yml` (FTPS manual que sincroniza **todo el repositorio**). |

## 2. Inventario de funcionalidades existentes (se conservan todas)

- **Visitante:** vista general, cenital, límite del predio, historias (etiquetas), brújula, zoom, gestos táctiles (1 dedo gira, pellizco, 2 dedos desplazan, doble toque acerca), botón «Lugares», panel «Sol y noche» con hora real o manual.
- **Diseñador (con clave):** catálogo con Vegetación (17 especies: maguey, majagua, vid, eucalipto, jacaranda, palma washingtonia, nopal, cirio, lavanda…), Suelos (12 materiales con mezcla de borde), Piedras, Animales (yegua, burros, chivas, aves, vacas…), Personas, Autos (12 vehículos), Corrales y cercas, Agua (arroyo, estanques, puente), Edificios, Decoración, Luces, Señalética de servicios y Juegos infantiles.
- Herramientas: explorar / seleccionar / mover / pintar / colocar; inspector con posición, rotación, escala, etiqueta narrativa, número de lugar, ver de cerca, apoyar sobre el terreno, duplicar, eliminar; deshacer/rehacer.
- Taller de módulos GLB con vista previa, categoría, altura real y orientación; exportación `.mlmod`.
- Guardado local + publicación compartida verificada; exportar / importar / recuperar respaldo.

## 3. Mediciones (estado inicial)

Método reproducible: `tools/bench/measure.py` (Chrome sin pantalla, servidor PHP local con `project-seed.json`). **En este entorno no hay GPU: Chrome usa render por software (SwiftShader).** Por eso los FPS y tiempos de fotograma sirven sólo para comparar antes/después; las cifras de escena (draw calls, triángulos, geometrías, bytes) sí son las mismas que en cualquier equipo. Los FPS reales deben leerse en el PERFORMANCE LAB desde un equipo del usuario.

| Métrica | Escritorio 960×600 | Móvil 390×700 @2x |
|---|---|---|
| Draw calls por fotograma | **459** | 117 |
| Triángulos renderizados | **407 k** | 179 k |
| Mallas en escena / geometrías en GPU | 1 236 / 1 237 | 1 236 / 1 163 |
| Instancias (hojas) | 91 685 en 63 `InstancedMesh` | igual |
| Texturas / programas de shader | 18 / 15 | 18 / 15 |
| Memoria JS | 94 MB | 58 MB |
| Bytes descargados (sin compresión) | 18.5 MB | 18.5 MB |
| Bytes descargados (gzip, como los sirve el hosting) | ≈1.0 MB | ≈1.0 MB |
| Tiempo de fotograma (software, sólo comparativo) | 1 830–2 500 ms | 1 250 ms |

Datos del proyecto publicado (106 elementos):

- `api/save.php` entrega **16.8 MB de JSON** (0.64 MB comprimido). El 99 % son las tres máscaras de suelo en base64; **la máscara `c` está completamente vacía** (5.6 MB de ceros). El navegador debe descomprimir, leer y decodificar todo antes de mostrar el avance.
- 106 elementos generan 1 236 mallas: **un material por malla**. Los más costosos: maguey (31 mallas por ejemplar), gavilán (62), SUV (37), pickup (37), washingtonia (28).

## 4. Diagnóstico: dónde está el problema

No es sólo el peso de los GLB. Clasificado por tipo:

1. **Renderizado (principal).**
   - El shader del terreno muestreaba **39 texturas por píxel** (12 suelos × 3 muestras + 3 máscaras) aunque el 95 % del terreno sólo usa 1–2 suelos. Usa 15 unidades de textura + la sombra = 16, **el límite de muchos teléfonos**: no cabe ni una textura más.
   - Cada ejemplar es un conjunto de mallas y materiales propios → las llamadas de dibujo crecen linealmente con la cantidad de plantas. Con este modelo, «miles de plantas» significaría decenas de miles de draw calls. Es el cuello de botella que impide la vegetación masiva.
2. **Almacenamiento / transferencia de datos.** El JSON de 16.8 MB (ver arriba) cuesta tiempo de lectura y memoria en móviles, aunque viaje comprimido. Además `save.php` lo comprime con gzip **en cada visita** (CPU del servidor).
3. **Archivos GLB.** El modelo arquitectónico real (`MediaLuna-Rancho-reinterpretado.glb`) pesa **93 MB**, con 1.45 M triángulos, 4 591 mallas, 1 785 materiales, **1 716 texturas** (una de 8192², que sola ocuparía 256 MB de memoria gráfica) y 104 277 nodos. Así no se puede cargar en un teléfono. Ver resultados del pipeline en `04-glb-pipeline.md`.
4. **Memoria.** 3 máscaras RGBA 1024² = 12 MB en RAM + 12 MB en GPU, más las copias para deshacer (`history` guarda instantáneas completas).
5. **Repositorio y despliegue.**
   - El repositorio ocupa 256 MB sin Git LFS: `outputs/` contiene 170 MB de GLB, prototipos HTML de 7 MB y tres copias de Three.js.
   - `deploy.yml` sincroniza **todo** el repositorio al servidor público (incluye `outputs/` con archivos maestros y el prototipo `media_luna_etapa1_territorio_7.html` de 1.8 MB). Conviene excluirlos.
   - Si el flujo de GitHub Actions se ejecuta desde otra rama, publicaría esa rama en producción: no hay sitio de pruebas.

## 5. Duplicados y dependencias innecesarias

- `flora.js` se importaba con dos URL distintas (`./flora.js` y `./flora.js?v=…`), así que el navegador lo cargaba y ejecutaba **dos veces**. Corregido.
- `outputs/muestra-paisaje/` y `outputs/rancho-reinterpretado/vendor/` duplican Three.js, GLTFLoader y la app anterior (respaldos, no se cargan en el sitio).
- No hay dependencias npm en producción (bien). Las nuevas dependencias de `package.json` son sólo herramientas de desarrollo.

## 6. Hallazgos menores

- En pantallas bajas (≈500 px) los botones +/− se encimaban con los de vista (presente desde antes).
- La luz de luna está activa con intensidad 0 durante el día: cuesta poco, pero participa en el shader.
- No existe `favicon.ico` (404 en cada visita).
