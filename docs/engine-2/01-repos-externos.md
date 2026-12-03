# Repositorios de código abierto evaluados

Criterio: integrar sólo lo que encaja con el motor actual (Three.js r170, WebGL2, sin compilación en producción) y no mezclar motores gráficos. Licencias verificadas en el repositorio clonado o en el registro npm el 2 dic 2026.

| Proyecto | Licencia | Decisión | Por qué |
|---|---|---|---|
| **glTF-Transform** (donmccurdy) | MIT | **Integrado** (herramienta, `tools/glb`) | Estándar para procesar glTF en Node: dedup, instancias, soldado, simplificación, cuantización, Meshopt, WebP. No se publica en el sitio; sólo procesa archivos. v4.5.1 fijada en `package.json`. |
| **meshoptimizer** (zeux) | MIT | **Integrado** | Codificador/simplificador en `tools/glb` y **decodificador en el sitio** (`meshopt_decoder.module.js`, 25 KB, WASM embebido, el mismo que distribuye Three.js r170). No requiere hospedar archivos WASM aparte, a diferencia de Draco. |
| **ez-tree** (dgreenheck) | MIT | **Integrar en Fase 04** (como generador, no en tiempo real) | Árboles procedurales de buena calidad, compatible con Three ≥0.167. Se usará para **hornear** variantes por especie (maguey no, árboles sí: eucalipto, jacaranda, majagua) y exportarlas a GLB → pipeline → instancias. Generar un árbol por ejemplar en el navegador repetiría el problema actual de draw calls. |
| **THREE.Terrain** (IceCreamYou) | MIT | **Sólo referencia** | Genera terrenos ficticios (ruido, erosión). No debemos sustituir la topografía INEGI. Útil como referencia para dispersión por pendiente/altura y mezcla de texturas por pendiente. |
| **3D-terrain-editor** (Ren23447) | **Sin licencia publicada** | **Sólo referencia conceptual** | Sin licencia, no se puede copiar código. Además es un HTML único con un enfoque más simple que el editor actual. |
| **threejs-world** (imsarah, base LAAS) | MIT | **Referencia técnica principal para Fases 04–05** | Mundo procedural de alta calidad, pero su versión completa es **solo WebGPU** (TSL/WGSL, sin respaldo WebGL) y Three 0.184. Ideas aplicables: impostores octaédricos, dispersión Poisson, tarjetas de follaje horneadas, niebla atmosférica, pruebas visuales automáticas con capturas. Su entrada móvil (WebGL2, árboles instanciados + pradera) es el modelo a seguir para el perfil MOBILE. |
| **PlayCanvas engine** | MIT | **No integrar** | Motor completo distinto. Mezclarlo con Three.js duplicaría el render, la UI de edición y el guardado. Migrar sería reescribir todo el trabajo existente; no se justifica hoy. |
| **SuperSplat** (PlayCanvas) | MIT | **Herramienta externa opcional** | Editor de Gaussian Splats. Si más adelante hay captura con dron/fotogrametría, puede usarse para limpiar splats; mostrarlos en el mapa requeriría un visor de splats para Three.js (evaluar en su momento). No forma parte del plan actual. |

## Compatibilidad de compresión con el motor instalado (Three.js r170)

| Formato | ¿Lo soporta Three r170? | Estado en el mapa |
|---|---|---|
| Meshopt (`EXT_meshopt_compression`) | Sí, con `setMeshoptDecoder` | **Activado en esta rama** (taller de módulos y `tools/glb/preview.html`). |
| Cuantización (`KHR_mesh_quantization`) | Sí, nativo | Activado (lo genera el pipeline). |
| WebP (`EXT_texture_webp`) | Sí, nativo | Activado (lo genera el pipeline). |
| Instancias (`EXT_mesh_gpu_instancing`) | Sí, nativo | Activado (lo genera el pipeline). |
| Draco (`KHR_draco_mesh_compression`) | Sí, con `DRACOLoader` + WASM | No activado: Meshopt comprime parecido, decodifica más rápido y no requiere hospedar WASM. |
| KTX2 / Basis Universal (`KHR_texture_basisu`) | Sí, con `KTX2Loader` + transcodificador WASM | **Recomendado para Fase 03b**: reduce la memoria de GPU de las texturas ~4–8×, que es el límite real en móviles. Requiere publicar `basis_transcoder.js/.wasm` (≈0.5 MB) y la herramienta `toktx` (KTX-Software) para codificar. |
