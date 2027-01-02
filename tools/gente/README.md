# Personas sentadas y muebles de madera

29 modelos: 9 muebles, 12 personas sentadas (contemplan, comen, beben) y 8 grupos con su mobiliario.

1. `python3 tools/gente/generar.py /tmp/gente [id...]` (numpy)
2. `node tools/gente/ver.mjs /tmp/gente hoja.png 3 grupo-pareja-cafe:35:4.7` (id:giro:segundo)
3. `node tools/gente/instalar.mjs /tmp/gente` comprime, copia a `procedural/gente/` y actualiza el catálogo
4. Miniatura en `pc/thumbnails/<id>-<12 de la huella>.webp` y subir los `?v=` tocados

- `formas.py`: muebles y utensilios. `cuerpo.py`: postura, brazos y piernas. `generar.py`: `G` (personas: ropa, piel, pelo, edad), `actuar` (acciones), `PERSONAS` y `GRUPOS`.
- Figuras base: Quaternius, CC0 1.0 (`procedural/animated/SOURCE.md`). Lo demás es obra propia.
- Asientos a 45 cm y mesas a 75.5 cm. Persona y silla comparten origen: en el mismo punto y giro, coinciden.
- Huesos con nombre único por persona (`-p0`, `-p1`): el motor los busca por nombre. No cuantizar posiciones de mallas con huesos.
- `seated: true` en el catálogo evita que se les asigne ruta.
