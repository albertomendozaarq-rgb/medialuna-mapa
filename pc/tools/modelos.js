import { CATEGORIES, MAX_BYTES } from '../../module-format.js';

export default {
  id: 'modelos',
  name: 'Importar GLB',
  help: 'Agrega un modelo al catálogo para colocarlo en el terreno.',
  panel({ panel, importModel }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `
      <label>Archivo GLB <input name="file" type="file" accept=".glb,model/gltf-binary" required></label>
      <label>Nombre <input name="title" required maxlength="80"></label>
      <label>Categoría <select name="category"></select></label>
      <label>Altura en metros <input name="height" type="number" min="0.05" max="100" step="any" placeholder="Usar escala del archivo"></label>
      <button type="submit">Agregar y colocar</button>
      <p role="status"></p>`;
    const { file, title, category, height } = form.elements;
    for (const [id, name] of Object.entries(CATEGORIES)) category.add(new Option(name, id, id === 'buildings', id === 'buildings'));
    file.addEventListener('change', () => {
      title.value = file.files[0]?.name.replace(/\.glb$/i, '').slice(0, 80) || '';
    });
    const submit = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      status.textContent = 'Comprobando geometría y escala…';
      try {
        const model = file.files[0];
        if (model.size > MAX_BYTES) throw new Error('El GLB supera el límite de 80 MB.');
        const result = await importModel(model, {
          name: title.value.trim(), category: category.value, height: height.valueAsNumber,
        });
        status.textContent = result ? '' : 'No se agregó el modelo.';
        if (result) form.reset();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    panel.content.dom.append(form);
  },
};
