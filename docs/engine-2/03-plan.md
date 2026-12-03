# Plan de implementación · Landscape Engine 2.0

Cada fase termina con mediciones comparables (`tools/bench`) y commits identificables en la rama `evolucion/landscape-engine-2`. Nada se publica en el dominio principal hasta comprobarlo en un sitio de pruebas.

| Fase | Contenido | Estado |
|---|---|---|
| 01 | Auditoría, respaldo (rama), mediciones iniciales | **Hecha** (`00-auditoria.md`) |
| 02 | Optimización del motor y recursos existentes | **Iniciada**: shader de suelos, perfiles gráficos, PERFORMANCE LAB, módulo duplicado corregido |
| 03 | Pipeline GLB SketchUp → web | **Iniciada**: `tools/glb` + decodificador Meshopt en el mapa. Pendiente: atlas de texturas, KTX2, cambio de LOD en el mapa |
| 04 | Vegetación y paisajismo naturalista | Pendiente |
| 05 | Iluminación, materiales, agua y atmósfera | Pendiente |
| 06 | Animaciones y ecosistema vivo | Pendiente |
| 07 | Adaptación móvil y perfiles (los perfiles ya existen) | Parcial |
| 08 | Validación, documentación, publicación | Pendiente |

## Próximos pasos concretos

**Fase 02 (continuación)**
1. Prototipos compartidos por especie: cada especie construye N variantes una sola vez (geometría + materiales compartidos) y los ejemplares las reutilizan. Es el cambio que más reduce draw calls (hoy 106 elementos = 1 236 mallas). Conserva semillas y formas guardadas.
2. Cargar sólo el código de edición en modo diseño.
3. ~~Formato de proyecto v5 con máscaras binarias~~ **Hecho** (ver `02-arquitectura.md`).

**Fase 03**
4. Paso de atlas de texturas para modelos de SketchUp (1 716 texturas → decenas).
5. KTX2/Basis en el pipeline y `KTX2Loader` en el mapa.
6. Cambio automático de LOD (lod0/1/2) según distancia, con transición suave (sin «pops»).

**Fase 04**
7. Malla del terreno por sectores con más resolución donde hay detalle (hoy ≈11 m entre vértices) — siempre a partir de los datos INEGI.
8. Pinceles de vegetación (densidad, radio, altura, escala y rotación aleatoria, variación de color, separación mínima, pendiente, mezcla de especies, semilla reproducible) sobre `InstancedMesh`/`BatchedMesh` por especie, viento en el vertex shader, impostores para lejanía. Árboles horneados con ez-tree.
9. Senderos por curvas editables (anchura, material, pendiente, bordes) adaptados al relieve.

**Fase 05:** cielo físico, niebla atmosférica ligera, AO, corrección de color, agua con reflejo adaptativo, iluminación horneada opcional para edificios.
**Fase 06:** personas, vehículos y animales sobre rutas compartidas, actualizados según distancia a cámara.

## Riesgos y decisiones abiertas

| Tema | Riesgo | Propuesta |
|---|---|---|
| Publicar la rama | El flujo `deploy.yml` sube **todo** el repo a la carpeta de producción. | **Hecho:** sitio de pruebas en `https://mapamedialuna.albertovelasco.com.mx/beta/`, publicado automáticamente por `deploy-beta.yml` en cada envío a una rama `evolucion/…`. La beta lee los datos del sitio principal sin modificarlos y guarda en `beta/data/`. |
| Archivos pesados en Git | 170 MB de GLB ya están en el historial. Reescribir el historial para pasarlos a LFS es irreversible y obliga a reclonar. | No reescribir. A partir de ahora: maestros fuera de Git (almacenamiento de objetos o Drive), y sólo versiones optimizadas pequeñas en Git. Ver `05-recursos-pesados.md`. |
| Formato v5 | Toca el guardado compartido. | Hecho y probado en local (ida y vuelta idéntica). Se valida en la beta antes de pasarlo al sitio principal. |
| Calidad Planet Zoo en móviles | Un juego nativo usa GPU dedicada; un navegador móvil no. | Esa calidad es la referencia de ULTRA/HIGH; MOBILE prioriza fluidez con el mismo lenguaje visual. |
| Metas de rendimiento | No se pueden declarar cumplidas sin equipo real. | Medir con el PERFORMANCE LAB en tu PC, una laptop y un teléfono, y guardar los informes JSON en `docs/engine-2/mediciones/`. |
