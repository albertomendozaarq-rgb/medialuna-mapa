# Fauna de Media Luna: animales con esqueleto

Genera animales realistas, con esqueleto y clips `Idle` (mira, mueve orejas o alas, come) y
`Walk`, compatibles con `pc/animated-characters.js`. Todo es obra propia, sin servicios externos.

    pip install numpy scipy scikit-image fast-simplification xatlas pillow
    python3 tools/fauna/generar.py <salida> oveja gallo      # sin nombres: todos
    python3 tools/fauna/verificar.py <salida>/*.glb          # huesos, pesos, medidas, patinaje
    node tools/fauna/ver.mjs hoja.png <ruta del GLB relativa al repo> todo|cerca|paso
    python3 tools/fauna/instalar.py <salida>                 # copia al mapa y actualiza la tabla

| Archivo | Contenido |
|---|---|
| `nucleo.py` | campo de distancia, malla, UV, horneado, tarjetas de pelo y pluma, esqueleto, GLB |
| `tarjetas.py` | dibujo de mechones y plumas |
| `cuadrupedos.py` | ovejas y chivos |
| `aves.py` | gallinas, gallo, patos, crías |
| `mayores.py` | caballo, yegua, burra, burrito, vaca |
| `perro.py` | perro ranchero |
| `vuelo.py` | gavilán, gorrión y golondrina con las alas abiertas |
| `catalogo.py` | lista de animales que se generan |

## Agregar un animal
1. Variante: clase hija con `name` y los colores o medidas que cambian (ver `OvejaCaraNegra`, `GallinaPonedora`).
   Especie nueva: hereda de `Cuadrupedo` o `Ave` y define `trunk`/`headprims`/`color` o `prims`/`plumage`/`cards`.
2. Súmalo a `catalogo.py` y a `FICHA` en `instalar.py` (nombre, carpeta, alto en el mapa, nota).
3. Genera, revisa `todo`, `cerca` y `paso`, verifica, instala y crea la miniatura WebP de 709 × 418
   en `world/medialuna/procedural/animated/<id>.webp` (captura de `pc/model-preview.html?thumbnail=1&type=<id>`).
4. Sube el `?v=` de los módulos tocados en `pc/` y abre visor y editor antes de subir.

## Reglas aprendidas
* El botón de importar del editor rechaza esqueletos: los animales entran por el repositorio.
* Frente en +Z, alto 1 m, suelo en Y=0, nodo raíz `variant-0`. El alto real lo da `heightM`.
* Nombres de material: evita `main|hair|fur|coat` (el acabado reemplaza la textura) y usa `eye` en los ojos.
  No incluyas textura de rugosidad: el acabado fija el brillo.
* `paso` (m/s del clip Walk con 1 m de alto) evita que las patas patinen; lo calcula `generar.py`.
* Lana: esculpida en la malla y la normal, sin mechones encima. Pelo de chivo: mechones sólo en flanco bajo,
  vientre y lomo. Plumas: por capas y pegadas al cuerpo; en patos, cabeza y cuello sólo con textura.
* Peso de referencia: 5 000 a 12 000 triángulos y 0.5 a 1.5 MB por animal.
* Aves en vuelo: su altura está en `flight` (`pc/animated-characters.js`). Se colocan a 20 m y recorren a esa
  altura, o a la que Albert les dé moviendo Y, una ruta trazada en el suelo. No participan en el tráfico.
  En `FICHA` su medida es la envergadura, no el alto.
* Crin y cola: `ribbon` con la normal del cuerpo y algo de azar; con una sola normal todo el pelo brilla igual.
* Genera dos animales a la vez como máximo: los grandes usan más de 1 GB cada uno.
