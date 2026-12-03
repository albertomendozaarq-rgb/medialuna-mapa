# Mediciones reproducibles

Requiere Python 3 con Playwright y Chrome. Sirve el proyecto con PHP local:

```bash
cp data/project-seed.json data/project-state.json      # sólo en una copia de prueba
php -S 127.0.0.1:8081 -t .
python3 -I tools/bench/measure.py http://127.0.0.1:8081/ etiqueta [--mobile]
python3 -I tools/bench/compare.py URL_BASE URL_NUEVA carpeta_capturas   # misma hora y cámara, diferencia de píxeles
python3 -I tools/bench/e2e_engine.py URL CLAVE_LOCAL carpeta_capturas    # perfiles + PERFORMANCE LAB
```

Sin GPU (servidores, CI) Chrome usa render por software: los FPS sólo sirven para comparar versiones.
Las cifras de escena (draw calls, triángulos, bytes) son válidas en cualquier equipo.
Los FPS reales se leen en el PERFORMANCE LAB (modo diseño) y se guardan con el botón «Informe».
