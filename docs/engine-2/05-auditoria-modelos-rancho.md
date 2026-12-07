# Auditoría de modelos de Media Luna

Se revisó la carpeta de entrega `GLB UP MEDIALUNA` del skill `medialuna-glb`, el catálogo base y los datos de borrador y publicación de beta. Las imágenes de referencia guiaron la paleta rural, el encuadre y la perspectiva atmosférica.

## Inventario incorporado

- 71 GLB finales cargaron en el importador de PlayCanvas. Se revisaron vistas de frente, posterior y planta, y se generaron 71 miniaturas con la vista previa del editor.
- El [catálogo de rancho](../../world/medialuna/catalog-rancho.json) organiza los recursos por categoría, carpeta y capa. Incluye flora, agaves, nopales, cercas y bardas, aves, fauna, familias y oficios, además del acceso, la vid, la baliza y la camioneta.
- 15 tipos procedurales conservan sus claves, instancias y variantes existentes. Se actualizaron la baliza, magueyes, piedras, nopal, cercas y seis tipos de fauna. Los tipos con modelos articulados existentes siguen usándolos al reproducir sus rutas.
- El acceso, la vid individual y la F-150 usan copias incluidas en el proyecto. El identificador histórico del acceso actualizado conserva su escala y el de la F-150 conserva su ruta. La camioneta se clasifica en Vehículos y sus cuatro ruedas giran durante el recorrido.

## Depuración

- Diez referencias anteriores se retiraron de la biblioteca de inserción. El catálogo registra el motivo de cada retiro. Las referencias que conservan instancias y archivo siguen cargando en la escena.
- Se detectó un par de accesos superpuestos. Cuando coinciden en el mismo sitio y cumplen las comprobaciones de compatibilidad, la escena conserva la versión actualizada y le transfiere el rótulo y la anotación. La limpieza pasa al borrador cuando se guarda desde el editor.
- El recurso `mod:e08eb2bcd21996658ac79688` figuraba como ausente y tenía 13 instancias en beta. Se conservan sus posiciones para poder identificarlo y sustituirlo más adelante. La auditoría encontró además variantes anteriores del acceso en `_revisiones` y prototipos en la carpeta de trabajo. La integración usa las entregas finales.
- La comprobación de ida y vuelta del mapa base reconstruyó 1,026 objetos y confirmó las tres máscaras por SHA-256.

## Cámara

El cliente inicia desde un ángulo bajo hacia el acceso y usa un campo de visión de 48°. La bruma funde el relieve distante con el cielo y cambia de color con la hora. En el editor, la bruma comienza más lejos para facilitar el trabajo en vista general.
