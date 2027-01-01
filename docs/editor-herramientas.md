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

## Importar y colocar modelos GLB

En **Modelos y reemplazos → Cargar un GLB nuevo**, elige un archivo GLB 2 con
texturas incluidas, indica su nombre y categoría y pulsa **Agregar y
colocar**. La altura es opcional. Si se deja vacía se conservan las
dimensiones del archivo. El editor centra el apoyo del modelo en el terreno
y conserva las asignaciones originales de materiales. El servidor usa la
clave de diseño para incorporar el archivo a la biblioteca. El modelo queda
disponible para abrir su **Vista 3D** y volver a colocarlo. El editor genera y guarda una miniatura WebP al importar cuando el navegador
puede renderizarla. Las miniaturas del catálogo versionado se regeneran por lotes.

En **Biblioteca de objetos**, activa **Colocar en fila**, ajusta la
separación en metros, elige un recurso y marca el inicio y el extremo en
el terreno. La fila sigue las alturas del mapa, admite hasta 200 elementos
por operación y se deshace o rehace como una unidad. **Guardar borrador**
persiste las colocaciones en World Data. El GLB original se guarda
separadamente por su hash. Un archivo idéntico que ya esté en el catálogo
reutiliza su ficha existente.

PlayCanvas Engine 2.24.3 (MIT), ya vendorizado, lee el GLB y mide sus
geometrías. PCUI y Observer mantienen los controles y el historial.
Se reutilizan la validación del formato del Taller de módulos, extraída a
`module-format.js`, y la carga autenticada de `api/save.php`. No se
instalan dependencias nuevas. El límite de la aplicación es 80 MiB y el
hosting puede imponer uno menor. Para GLB estáticos de SketchUp, exporta
con unidades correctas y texturas integradas. Los archivos que requieren
Draco, KTX2 o esqueletos quedan fuera de este flujo.

### Referencias para las siguientes herramientas

- **Superficies y materiales.** Usar el picking de PlayCanvas para identificar
  malla y material y guardar variantes por instancia en World Data. El
  visor oficial sirve como referencia para inspeccionar el GLB. La
  edición de materiales requiere conservar jerarquía e identidad de
  primitivas desde la importación.
  [PlayCanvas Editor](https://github.com/playcanvas/editor) · [Model Viewer](https://github.com/playcanvas/model-viewer)
- **Terreno.** Usar las herramientas de esculpido y edición regional como
  referencia para añadir elevación, nivelado y restauración mediante
  diferencias sobre el heightmap INEGI. Los ejemplos de Three.js y Godot
  se evalúan a nivel de algoritmo, con PlayCanvas como motor de escena.
  [OpenRootdev](https://github.com/OpenRootdev/terrain-editor/blob/main/docs/REFERENCE.md) · [Terrain3D](https://github.com/TokisanGames/Terrain3D/blob/main/doc/api/class_terrain3dregion.rst) · [3dmap-creator](https://github.com/danielsapps2/3dmap-creator) · [3D-terrain-editor](https://github.com/Ren23447/3D-terrain-editor)
- **Vegetación.** Extender la fila con pincel de dispersión, densidad,
  distancia mínima y límites de pendiente. Para ampliar las especies,
  evaluar variantes procedurales horneadas a GLB e instanciadas en el
  motor del mapa.
  [OpenRootdev](https://github.com/OpenRootdev/terrain-editor/blob/main/docs/REFERENCE.md) · [ez-tree](https://github.com/dgreenheck/ez-tree)
- **Optimización.** Aprovechar `npm run glb:inspect` y `npm run glb:optimize`
  para preparar archivos antes de importarlos. Incorporar estadísticas
  en el editor antes de añadir reducción automática.
  [glTF Transform](https://github.com/donmccurdy/glTF-Transform) · [meshoptimizer](https://github.com/zeux/meshoptimizer)

## Paneles flotantes y reemplazo de modelos

La barra izquierda agrupa Transformar, Edición, Biblioteca, Modelos y
reemplazos, Suelos y caminos, Iluminación, Capas y Calidad. Cada icono abre
una ventana que se puede cerrar con el mismo icono. La biblioteca muestra
una tira horizontal de miniaturas sobre el mapa. El nombre y el favorito
van debajo de la imagen. El selector de carpeta filtra las fichas y la
miniatura abre la vista 3D.

En **Modelos y reemplazos**, elige un GLB nuevo o un modelo de la biblioteca.
El selector de origen muestra cuántas instancias tiene cada recurso.
El reemplazo conserva los identificadores, las posiciones, las rotaciones
y las escalas. Conserva las capas existentes si el campo **Capa** se deja
vacío. Una capa indicada se aplica a todo el lote. La edición queda en un
solo paso del historial y se conserva al guardar el borrador. Los GLB nuevos
admiten carpeta y capa y su miniatura se guarda con el recurso cuando el
navegador puede generarla en WebP.

El cuadro dorado identifica la selección. Los ejes X, Y y Z se marcan con
rojo, verde y azul. **Mover** muestra flechas y planos, **Rotar** muestra
anillos y el inspector admite giro numérico por eje.

## Selección, numerales y acabados

**Modo diseño** valida la clave al inicio de la edición. **Transformar →
Seleccionar similares** selecciona todas las instancias de los modelos
seleccionados, incluso en capas ocultas. **Eliminar** actúa sobre todo el
grupo y se puede deshacer. El panel de reemplazos admite todo el tipo o,
si se usa un modelo de la biblioteca, solamente la selección.

**Storytelling** guarda mascotas con nombre, historia e imagen GIF, WebP,
PNG o JPEG de hasta 8 MiB. GIF y WebP animados conservan su animación.
**Numerar lugares** vincula el numeral con la selección actual o permite
marcar un punto en el terreno. Configura número, nombre, texto, color,
tamaño, opacidad y mascota. Al publicar el borrador, la vista del cliente
acerca la cámara y abre «¿Sabías que?». Se respeta la preferencia de
movimiento reducido.

**Materiales** permite elegir una superficie del GLB desde la lista o con
un clic en el modelo seleccionado. Incluye 21 acabados y las 12 texturas
del terreno del rancho. Cada instancia conserva su color, rugosidad,
reflectancia, metalización y escala UV. Las superficies editables son
las separaciones de malla y material que trae el GLB.

**Iluminación** incluye una baliza urbana, un farol de plaza, un poste vial
de brazo y un poste rural de madera. Los GLB se generan desde la raíz
con `node tools/world/generate-fixtures.mjs`. El editor permite ajustar
color, intensidad, alcance y altura del emisor, así como el cono de los
reflectores. También permite añadir emisión a un modelo propio y abrir
el reemplazo de las luminarias seleccionadas.

## Viento de oeste a este

Abre **Viento** en la barra lateral y ajusta la velocidad de 0 a 60 km/h.
El valor inicial es 12 km/h y 0 deja los modelos en reposo. El borrador y
la vista publicada usan el valor de `environment.wind`. La animación
respeta la preferencia de movimiento reducido del navegador.

Responden al viento las especies con perfil de flexión, por ejemplo las
hojas de majagua y eucalipto, el maguey, la lavanda, el formio y las flores
del florero. La base del florero queda fija. En un GLB propio, coloca la
parte flexible bajo un nodo cuyo nombre empiece por `wind-pivot-` y
ubica el origen de ese nodo en el punto de flexión. Los modelos con
este nodo se animan una vez colocados en la escena.

**Clima** está siempre visible en la barra superior. Selecciona Día, Noche,
Hora real o ajusta la hora con la barra. Activa **Solo edición** para
cambiar temporalmente la luz mientras trabajas. Al desactivarlo se restaura
la hora del borrador. Los cambios hechos con **Solo edición** apagado se
guardan con el borrador.

En **Transformar → Escalar**, una selección de varios objetos muestra
el deslizador **Escala de la selección**. El porcentaje multiplica la
escala de cada objeto y conserva su posición, rotación y proporciones.
Cada ajuste del deslizador se puede deshacer en un paso. Con un solo
objeto se mantienen los controles de escala en el visor.

## Animación por rutas

Abre **Animación** y elige el objeto con un clic en el mapa. Si ya hay un
objeto seleccionado, el panel lo toma al abrir. Una ruta nueva empieza
en el centro del objeto y muestra un primer tramo hacia delante. Arrastra
**Fin** para dirigirlo o añade puntos haciendo clic sobre el terreno.
**Cambiar objeto** vuelve a activar la selección sobre el mapa.
La base del modelo se apoya en el relieve durante la reproducción.

Ajusta velocidad en km/h, suavizado y orientación. **Ida y vuelta** repite
el recorrido, **Circuito cerrado** une sus extremos cuando hay tres puntos
o más y **Una vez** termina en el último punto. **Previsualizar** reproduce
la ruta en el editor. Guarda el borrador y publica para mostrarla al cliente.
La ruta sigue la altura del terreno y queda guardada junto al objeto.

Las personas básicas, el caballo, la yegua y los burros tienen movimiento
articulado. Sus GLB se generan con `node tools/world/generate-motion-models.mjs`.
Los demás modelos compatibles recorren la ruta con su geometría original.

Al trazar, una línea punteada conecta el último nodo con el cursor. La
línea continua muestra el recorrido guardado y se actualiza mientras
arrastras un nodo, incluidos **Inicio** y **Fin**. Elige **Curva suave**,
**Esquina** o **Tramo recto al siguiente** en el selector de tipo de nodo.
**Insertar punto después** añade un nodo entre dos puntos ya trazados.

Los vehículos de catálogo con modelo articulado giran sus cuatro ruedas
según la distancia recorrida y el radio de cada llanta. Los pasos de las
personas articuladas alternan los pies y acompañan la velocidad de la ruta.
Para preparar un GLB propio, separa cada rueda y coloca su pivote en el
centro del eje. El nombre `wheel-x-0.37` indica eje X positivo y radio
de 0.37 m. Se admiten también `nx`, `z` y `nz`. Para las extremidades
se admiten pivotes como `gait-x-positive` y `gait-x-negative`.

En **Storytelling → Crear parte de la historia en el mapa**, escribe el
título y el texto y elige la ubicación en el terreno. Para mover un lugar
existente, selecciónalo en **Numerar lugares** y usa **Elegir posición en
el mapa**. El **Organizador de espacios** permite subir o bajar lugares;
al reordenarlos se renumeran y la operación se puede deshacer. El índice
inferior del cliente lleva a la ubicación publicada de cada lugar.

En **Modelos y reemplazos → Colocar edificios del sector oeste** se carga
una propuesta esquemática de vivienda rural, acotada al recorte de referencia.
La herramienta coteja las huellas con la máscara de lotes y evita ocupar
el espacio de los objetos ya colocados. Toda la propuesta entra en la capa
**Edificios de contexto** y se puede deshacer en un paso. **Ver edificios**
y **Ocultar edificios** alternan solo esa capa. El botón aparece en la vista
cliente al publicar un borrador que incluya edificios de contexto.

## Convivencia entre recorridos (`pc/traffic.js`)

Todo elemento con ruta (vehículo, persona, animal u otro modelo) participa sin
configurar nada: sigue al de adelante con margen, se detiene en los cruces para
dejar pasar (los vehículos ceden a personas y animales), de frente uno casi se para
a su derecha y el otro pasa, y rodea a los detenidos. Cada encuentro se decide una
vez y se mantiene; recalcularlo a cada instante los hacía «bailar». Las luces de alto
siguen a `agent.braking`. Cada hora (`ROUTES_RESTART_MS`, `pc/world-scene.js`) todos
los recorridos vuelven a empezar. Las rutas
guardadas no cambian. Se ve en la vista del cliente; la prueba de una sola ruta
en el editor no incluye a los demás. Tamaño de cada uno: `footprint()` en
`pc/motion-route.js`. Márgenes: `standoff` y `sideGap`.
Prueba sin gráficos: `node tools/traffic/simulate.mjs [rutas.json]`.
