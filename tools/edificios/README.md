# Edificios del rancho

- `base.py`: texturas propias (tabique, cascarón, madera, concreto), muros con vanos, losas y exportación a GLB.
- `spa.py`: cuartos de cascarón. Medidas deducidas de fotos y video de dron; cámbialas arriba (`W`, `LADO`, `PUNTA`, `ALTO`).

1. `cd tools/edificios && python3 spa.py /tmp/spa`
2. `node tools/edificios/plantar.mjs /tmp/spa` integra plantas de la galería (con su viento)
3. `node tools/edificios/instalar.mjs /tmp/spa` comprime y actualiza el catálogo; agregar edificios nuevos a `FICHA`
4. Miniatura en `pc/thumbnails/<id>-<12 de la huella>.webp`

Materiales: todos llevan textura (aunque sea blanca) para que `ranch-finish.js` no les ponga acabado automático.
La mampara «Spa» se retiró del conjunto el 1 ene 2027 a petición de Albert; `mampara()` sigue en el código.
