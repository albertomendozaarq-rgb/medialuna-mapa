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
