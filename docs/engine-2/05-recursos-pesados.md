# Estrategia para modelos, texturas y recursos pesados

## Situación

- 256 MB de repositorio sin Git LFS; 170 MB son GLB en `outputs/`.
- El historial ya contiene esos archivos: aunque se borren, cada clon los descarga.
- `deploy.yml` (FTPS) sube todo el repositorio a la carpeta pública.

## Reglas a partir de esta rama

1. **Maestros (SketchUp `.skp`, GLB originales, texturas fuente):** fuera de Git. Viven en un almacenamiento de objetos o en la carpeta de Drive del proyecto, con nombre versionado (`edificio-principal_v3_2026-12-02.glb`) y su suma SHA-256 anotada en `assets/manifest.json`.
2. **Versiones optimizadas para el mapa** (salida de `tools/glb`, normalmente < 10 MB): en Git **con LFS** cuando se active (`.gitattributes` con `*.glb filter=lfs diff=lfs merge=lfs -text`).
3. **Publicación:** sólo lo que el mapa carga. `deploy.yml` excluye ahora `outputs/`, `docs/`, `tools/`, `node_modules/` y `package*.json`.

## Por qué no se activa LFS todavía

- Si `actions/checkout` no usa `lfs: true`, el despliegue publicaría **punteros de texto** en lugar de modelos: el mapa se rompería. Activarlo requiere cambiar el flujo y comprobar la cuota LFS de GitHub (1 GB gratis de almacenamiento y de transferencia al mes).
- Mover los 170 MB existentes a LFS exige reescribir el historial (`git lfs migrate`), que es irreversible y obliga a reclonar. **No se hará sin tu aprobación.** Alternativa sin reescritura: dejar el historial como está y retirar `outputs/` de la rama principal cuando sus contenidos estén respaldados fuera de Git.

## Secretos

Ninguna clave en el repositorio. `api/config.php` sigue ignorado por Git; las credenciales FTPS viven en *GitHub Secrets*.
