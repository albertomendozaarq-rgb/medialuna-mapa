import { isPhotoTexture, prepareSurfacePhoto, presetTextureUrl, ranchMaterials } from '../relief-textures.js?v=20261230-6';
import { namedSurfaces } from '../surfaces.js?v=20270101-23';

export default {
  id: 'materiales',
  name: 'Materiales',
  help: 'Selecciona un modelo en el mapa o desde la lista y elige su superficie.',
  panel({ panel, W, records, selection, setField, setSelection, nameOf }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `<label>Modelo en el mapa <select name="model" aria-label="Modelo en el mapa"></select></label><p role="status"></p><fieldset class="import-fields" disabled>
      <label>Superficie <select name="surface"></select></label>
      <label><input type="checkbox" name="allSurfaces"> Aplicar a todas las superficies del modelo</label>
      <div class="ml-gallery-row" aria-label="Paleta de rancho"></div>
      <details class="material-advanced"><summary>Ajustes del material</summary>
      <label>Color <input name="color" type="color"></label>
      <label>Rugosidad (%) <input name="roughness" type="number" min="0" max="100" step="1" required></label>
      <label>Reflectancia (%) <input name="reflectance" type="number" min="0" max="100" step="1" required></label>
      <label>Metalización (%) <input name="metalness" type="number" min="0" max="100" step="1" required></label>
      <label>Opacidad (%) <input name="opacity" type="number" min="5" max="100" step="1" required></label>
      <label>Textura <select name="texture" aria-label="Textura"></select></label>
      <img class="material-preview" alt="Muestra de la textura" hidden>
      <label>Cargar una textura <input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <label>Bump (%) <input name="bump" type="number" min="0" max="200" required></label>
      <label>Profundidad aparente (%) <input name="relief" type="number" min="0" max="20" step="1" required></label>
      <label>Escala de textura UV <input name="uvScale" type="number" min=".05" max="20" step=".05" required></label>
      </details>
      <button type="submit">Aplicar ajustes</button>
      <button type="button" name="resetSurface">Restaurar superficie original</button>
    </fieldset>`;
    const fields = form.elements;
    const status = form.querySelector('p'), fieldset = form.querySelector('fieldset');
    const gallery = form.querySelector('[aria-label="Paleta de rancho"]');
    fields.texture.add(new Option('Conservar textura original', ''));
    for (const material of ranchMaterials) fields.texture.add(new Option(material.name, material.id));
    const custom = new Option('Mi textura cargada', 'photo', false, false);
    custom.disabled = true;
    fields.texture.add(custom);
    const preview = form.querySelector('.material-preview');
    let photo = '';
    function updatePreview() {
      const soil = fields.texture.value !== '' && W.terrainLayer.soils[Number(fields.texture.value)];
      const url = fields.texture.value === 'photo' ? photo :
        presetTextureUrl(W.terrainLayer.worldBase, fields.texture.value) || (soil ? W.terrainLayer.worldBase + (soil.preview || 'terrain/' + soil.tile) : '');
      if (url) preview.src = url;
      else preview.removeAttribute('src');
      preview.hidden = !url;
    }
    fields.texture.onchange = updatePreview;
    fields.photo.onchange = async () => {
      const file = fields.photo.files[0];
      if (!file) return;
      const instance = id, face = fields.surface.value;
      try {
        const prepared = await prepareSurfacePhoto(file);
        if (instance !== id || face !== fields.surface.value || fields.photo.files[0] !== file) return;
        photo = prepared;
        custom.disabled = false;
        fields.texture.value = 'photo';
        fields.color.value = '#ffffff';
        updatePreview();
      } catch { status.textContent = 'No se pudo leer la imagen. Elige un JPG, PNG o WebP más pequeño.'; }
    };
    for (const soil of W.terrainLayer.soils) fields.texture.add(new Option(soil.name, String(soil.index)));
    let id = '', slots = [];
    this.pickSurface = mesh => {
      const index = slots.findIndex(item => item.mesh === mesh);
      if (index < 0) return false;
      fields.surface.value = String(index);
      read();
      return true;
    };
    const read = () => {
      const index = Number(fields.surface.value);
      const slot = slots[index]?.mesh.material;
      const override = records.get(id)?.surfaces?.[index];
      if (!slot) return;
      fields.color.value = override?.color || slot.diffuse?.toString() || '#ffffff';
      fields.roughness.value = Math.round((override?.roughness ?? (slot.glossInvert ? slot.gloss : 1 - (slot.gloss ?? .5))) * 100);
      fields.reflectance.value = Math.round((override?.reflectance ?? slot.reflectivity ?? .3) * 100);
      fields.opacity.value = Math.round((override?.opacity ?? slot.opacity ?? 1) * 100);
      fields.metalness.value = Math.round((override?.metalness ?? (slot.useMetalness ? slot.metalness : 0)) * 100);
      photo = isPhotoTexture(override?.texture) ? override.texture : '';
      custom.disabled = !photo;
      fields.photo.value = '';
      fields.texture.value = photo ? 'photo' : override?.texture == null ? '' : String(override.texture);
      fields.bump.value = Math.round((override?.bump ?? 1.1) * 100);
      fields.relief.value = Math.round((override?.relief ?? .055) * 100);
      updatePreview();
      fields.uvScale.value = override?.uvScale ?? 1;
    };
    fields.model.onchange = () => setSelection(fields.model.value ? [fields.model.value] : []);
    this.refresh = () => {
      const available = [...records.values()]
        .filter(record => W.moduleEntityOf(record.id) || W.batches.has(W.keyOf(record)))
        .map(record => new Option(`${record.title || record.label || nameOf(record.type)} · ${record.id}`, record.id))
        .sort((a, b) => a.text.localeCompare(b.text, 'es'));
      fields.model.replaceChildren(new Option('Elige un modelo', ''), ...available);
      const selectedIds=[...selection.keys()];
      const sameType=selectedIds.length>0 && selectedIds.every(key=>records.get(key)?.type===records.get(selectedIds[0])?.type);
      const nextId = sameType ? selectedIds[0] : '';
      const index = nextId === id ? Number(fields.surface.value) : 0;
      id = nextId;
      fields.model.value = id;
      slots = namedSurfaces(selection.get(id) || W.moduleEntityOf(id));
      fieldset.disabled = !slots.length;
      status.textContent = slots.length ? (selection.size>1 ? `${selection.size} modelos seleccionados · mismo tipo` : records.get(id)?.title || 'Superficies del modelo seleccionado') : 'Selecciona un modelo de la lista o del mapa.';
      fields.surface.replaceChildren(...slots.map((slot, i) => new Option(slot.name, String(i))));
      fields.surface.value = String(Math.min(index, slots.length - 1));
      read();
    };
    const change = override => {
      const index = fields.surface.value;
      if (!slots.length || !selection.has(id)) return;
      const indices=fields.allSurfaces.checked ? slots.map((_,i)=>i) : [Number(index)];
      setField(record => {
        record.surfaces = { ...record.surfaces };
        for(const index of indices) { if(override) record.surfaces[index] = {...override}; else delete record.surfaces[index]; }
      }, 'Editar superficie');
    };
    const texture = () => {
      const value = fields.texture.value;
      if (value === '') return undefined;
      if (value === 'photo') return photo;
      return Number.isNaN(Number(value)) ? value : Number(value);
    };
    const reliefControls = () => ({ bump: fields.bump.valueAsNumber / 100, relief: fields.relief.valueAsNumber / 100 });
    fields.surface.onchange = read;
    fields.resetSurface.onclick = () => change(null);
    form.onsubmit = event => {
      event.preventDefault();
      change({ color: fields.color.value, roughness: fields.roughness.valueAsNumber / 100,
        reflectance: fields.reflectance.valueAsNumber / 100, metalness: fields.metalness.valueAsNumber / 100,
        uvScale: fields.uvScale.valueAsNumber, opacity: fields.opacity.valueAsNumber / 100, texture: texture(), ...reliefControls() });
    };
    for (const material of ranchMaterials) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ml-swatch';
      button.title = `${material.name} · Bump ${Math.round(material.bump * 100)} % · Profundidad ${Math.round(material.relief * 100)} %`;
      const swatch = document.createElement('span');
      const image = document.createElement('img');
      image.src = presetTextureUrl(W.terrainLayer.worldBase, material.id);
      image.alt = '';
      image.loading = 'lazy';
      swatch.append(image);
      const label = document.createElement('small');
      label.textContent = material.name;
      button.append(swatch, label);
      button.onclick = () => change({ color: '#ffffff', roughness: material.roughness, reflectance: .13,
        metalness: material.metalness ?? 0, opacity: 1, uvScale: fields.uvScale.valueAsNumber || 1,
        texture: material.id, bump: material.bump, relief: material.relief });
      gallery.append(button);
    }
    panel.content.dom.append(form);
    this.refresh();
  },
  activate() { this.refresh(); },
  onSelection() { if (!this.box.dom.hidden) this.refresh(); },
  clickScene({ app, pc, camera, selection }, event) {
    if (selection.size < 1) return false;
    const rect = app.graphicsDevice.canvas.getBoundingClientRect();
    const scale = Math.min(1, 850 / rect.width);
    const width = Math.round(rect.width * scale), height = Math.round(rect.height * scale);
    this.picker ||= new pc.Picker(app, width, height);
    this.picker.resize(width, height);
    this.picker.prepare(camera.camera, app.scene);
    const [mesh] = this.picker.getSelection(
      Math.floor((event.clientX - rect.x) * scale), Math.floor((event.clientY - rect.y) * scale));
    return this.pickSurface(mesh);
  },
};
