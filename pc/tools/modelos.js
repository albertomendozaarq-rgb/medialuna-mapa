import { CATEGORIES, MAX_BYTES } from '../../module-format.js';

export default {
  id: 'modelos',
  name: 'Modelos y reemplazos',
  help: 'Importa GLB o reemplaza todas las instancias de un modelo.',
  panel({ panel, records, catalog, selection, importModel, replaceModels, placeRuralContext }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `
      <label>Operación <select name="action">
        <option value="import">Cargar un GLB nuevo</option>
        <option value="replace-file">Reemplazar todo con un GLB nuevo</option>
        <option value="replace-model">Reemplazar todo con otro modelo</option>
      </select></label>
      <label hidden>Modelo a reemplazar <select name="source"></select></label>
      <label hidden>Modelo de la biblioteca <select name="target"></select></label>
      <label hidden><span><input type="checkbox" name="onlySelected"> Solo objetos seleccionados</span></label>
      <fieldset class="import-fields">
        <label>Archivo GLB <input name="file" type="file" accept=".glb,model/gltf-binary" required></label>
        <label>Nombre <input name="title" required maxlength="40"></label>
        <label>Categoría <select name="category"></select></label>
        <label>Carpeta <input name="folder" maxlength="40" placeholder="Usar categoría"></label>
        <label>Altura en metros <input name="height" type="number" min="0.05" max="100" step="any" placeholder="Usar escala del archivo"></label>
      </fieldset>
      <label>Capa <input name="layer" list="model-layers" maxlength="40"><datalist id="model-layers"></datalist></label>
      <button type="submit">Agregar y colocar</button>
      <p role="status"></p>`;
    const { action, source, target, onlySelected, file, title, category, folder, height, layer } = form.elements;
    const fields = form.querySelector('fieldset');
    const submit = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    const layers = form.querySelector('datalist');
    const labelFor = type => (catalog.procedural[type] || catalog.modules[type])?.name || type;
    const byName = (a, b) => labelFor(a).localeCompare(labelFor(b), 'es');
    const typesInSelection = () => new Set([...selection.keys()].map(id => records.get(id)?.type).filter(Boolean));
    const selectionKey = () => [...typesInSelection()].sort().join('|');
    let previousSelection = '';
    const refresh = (preferSelection = false) => {
      const current = source.value, destination = target.value;
      const counts = new Map();
      for (const o of records.values()) counts.set(o.type, (counts.get(o.type) || 0) + 1);
      source.replaceChildren(new Option('Elige el modelo', ''), ...[...counts.keys()].sort(byName)
        .map(type => new Option(`${labelFor(type)} (${counts.get(type)})`, type)));
      const available = [...Object.keys(catalog.procedural), ...Object.keys(catalog.modules)]
        .filter(type => !catalog.modules[type]?.missing && !catalog.modules[type]?.hidden).sort(byName);
      target.replaceChildren(new Option('Elige el modelo', ''), ...available.map(type => new Option(labelFor(type), type)));
      const selectedTypes = typesInSelection();
      const selected = selectedTypes.size === 1 ? [...selectedTypes][0] : '';
      source.value = preferSelection ? selected : counts.has(current) ? current : selected;
      previousSelection = selectionKey();
      target.value = available.includes(destination) ? destination : '';
      layers.replaceChildren(...[...new Set([...records.values()].map(o => o.layer))].sort().map(name => new Option(name)));
    };
    this.refreshModels = () => {
      if (typesInSelection().size === 1 && action.value === 'import') {
        action.value = 'replace-model';
        onlySelected.checked = true;
        update();
      }
      refresh(true);
    };
    this.syncSource = () => {
      if (!panel.dom.hidden && selectionKey() !== previousSelection) refresh(true);
    };
    const update = () => {
      const replace = action.value !== 'import';
      const existing = action.value === 'replace-model';
      source.parentElement.hidden = !replace;
      source.required = replace;
      target.parentElement.hidden = !existing;
      target.required = existing;
      onlySelected.parentElement.parentElement.hidden = !existing;
      fields.hidden = fields.disabled = existing;
      layer.placeholder = replace ? 'Conservar capas originales' : 'Usar capa de categoría';
      submit.textContent = replace ? 'Reemplazar todas las instancias' : 'Agregar y colocar';
      if (replace) refresh();
    };
    this.openReplace = () => {
      source.value = '';
      action.value = 'replace-model';
      onlySelected.checked = selection.size > 0;
      update();
    };
    action.addEventListener('change', update);
    for (const [id, name] of Object.entries(CATEGORIES)) category.add(new Option(name, id, id === 'buildings', id === 'buildings'));
    file.addEventListener('change', () => {
      title.value = file.files[0]?.name.replace(/\.glb$/i, '').slice(0, 40) || '';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      status.textContent = 'Procesando modelo…';
      try {
        if (action.value === 'replace-model') {
          const count = await replaceModels(source.value, target.value, layer.value.trim(), onlySelected.checked ? new Set(selection.keys()) : null);
          status.textContent = `${count} instancias reemplazadas.`;
          refresh();
          return;
        }
        const model = file.files[0];
        if (model.size > MAX_BYTES) throw new Error('El GLB supera el límite de 80 MB.');
        const result = await importModel(model, {
          name: title.value.trim(), category: category.value, height: height.valueAsNumber,
          folder: folder.value.trim(), layer: layer.value.trim(),
        }, action.value === 'replace-file' ? source.value : '');
        status.textContent = result ? '' : 'No se agregó el modelo.';
        if (result) { form.reset(); update(); }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    const context = document.createElement('div');
    context.className = 'model-import';
    const insert = document.createElement('button'), feedback = document.createElement('p');
    insert.type = 'button';
    insert.textContent = 'Colocar edificios del sector oeste';
    feedback.setAttribute('role', 'status');
    insert.onclick = async () => {
      insert.disabled = true;
      try {
        const count = await placeRuralContext();
        feedback.textContent = count ? `${count} edificios de contexto colocados. Puedes deshacer la operación.` :
          'La propuesta ya está colocada o los lotes de referencia cambiaron.';
      } catch (error) { feedback.textContent = error.message; }
      finally { insert.disabled = false; }
    };
    context.append(insert, feedback);
    panel.content.dom.append(context, form);
    update();
  },
  activate() { this.refreshModels(); },
  onSelection() { this.syncSource(); },
};
