# Edificios del rancho

- `base.py`: texturas propias (tabique, cascarón, madera, concreto), muros con vanos, losas y exportación a GLB.
- `spa.py`: cuartos de cascarón. Medidas deducidas de fotos y video de dron; cámbialas arriba (`W`, `LADO`, `PUNTA`, `ALTO`).

1. `cd tools/edificios && python3 spa.py /tmp/spa`
2. `node tools/edificios/plantar.mjs /tmp/spa` integra plantas de la galería (con su viento)
3. `node tools/edificios/instalar.mjs /tmp/spa` comprime y actualiza el catálogo; agregar edificios nuevos a `FICHA`
4. Miniatura en `pc/thumbnails/<id>-<12 de la huella>.webp`

Materiales: todos llevan textura (aunque sea blanca) para que `ranch-finish.js` no les ponga acabado automático.
La mampara «Spa» se retiró del conjunto el 1 ene 2027 a petición de Albert; `mampara()` sigue en el código.

## Cabañas sobre la cisterna (`cabanas.py`)
`cabanas-cisterna`: 21.2 × 7.5 m, piso alto a 3.0 m, cumbrera 6.7 m. Medidas deducidas de fotos, video y dron (auto 4.45 m, puerta 2.1 m). Las constantes de arriba (`LARGO`, `FONDO`, `PISO`, `ALERO`, `CUMBRE`, `EJES`) mueven el edificio; las ventanas y puertas están en `vanos` dentro de `volumen()`. El vano bajo la ventanita blanca del cuarto de tabique y el costado derecho son supuestos: no se ven en las fotos.

## Recepción de cabañas (`recepcion.py`)
`recepcion-cabanas`: 11.5 × 6.2 m, piso alto a 2.85 m, cumbrera 6.6 m, torre de tinaco 9 m. Medidas deducidas de foto frontal y videos (no aparece en la toma de dron). Reutiliza piezas de `cabanas.py`; `faldon()` coloca teja sobre cualquier plano. Supuestos: fachada posterior, puertas laterales y tinaco dentro de la caja.

## Arco Ojos de búho (`arco.py`)
`arco-ojos-de-buho` y `poste-letreros-rancho`. Mampostería piedra por piedra con la clase `Piedras` (`hilada()` llena cualquier superficie). Cuerpo de 6.85 × 3.5 m; coincide con el modelo de SketchUp «PORTAL DOS CIRCULOS» (6.87 × 3.53). `pc/replacements.js` lo pone en lugar de las tres versiones anteriores, que quedan en `retired` de `catalog-rancho.json`.

## Repostería (`reposteria.py`) y baños (`banos.py`)
- `reposteria`: 4.5 × 4 m, forro de retazos de lámina (`forro()`), enramada de varas, poste solar con señales. `carreta-con-capota` es la misma carreta de la azotea, suelta.
- `banos-mural`: 3.8 × 7 m. El mural es la foto de Albert enderezada con `mural.py` (`fuentes/mural-banos.jpg`); `cuadro-*.jpg` salen de la misma foto. Supuestos: largo, costado derecho (una puerta de caballeros) y fachada posterior.
- `cerco-mecate-2m`, `cerco-mecate-curvo`, `bolardo-madera` (en `banos.py`): cercos sueltos que siguen el terreno (`pc/fence-terrain.js`); el color va en el material porque ahí se pierde el color por vértice.

## Café Petra (`petra.py`)
`cafe-petra`: salón de 6.6 × 9.3 m con piso a 0.55 m y rampa de 4.6 m. Todo el interior está modelado (barra, máquina de espresso, vitrina, mesas). Sale de una sola foto: el fondo, el costado derecho por fuera y las medidas son deducidos. No incluye las calabazas ni los espantapájaros de temporada.

## Puestos y portal (`puestos.py`)
`caseta-churros`, `caseta-artesanias` (misma `caseta()`, para repetir), `punto-matcha` y `portal-vid`. Las tapas van abiertas, en horario de venta. El producto de la caseta de artesanías y el interior del Matcha son supuestos.

## Accesos y puesto de plantas (`accesos.py`)
`acceso-principal` (cúpula de piedra; `hilera()` mezcla piedra bola, tabique y sardinel; sustituye al anterior desde `pc/replacements.js`), `puerta-jardin-lavandas`, `letrero-zona-abejas` y `puesto-plantas` (puesto en activo, abierto por dos lados). Fondo del acceso y claro libre son estimados.
