import { isPhotoTexture, prepareSurfacePhoto, stoneTexture } from '../relief-textures.js?v=20261209-2';
import { namedSurfaces } from '../surfaces.js?v=20261209-2';

const palette = [
  ['Adobe crudo','#b68d69',.92,.09,0], ['Adobe quemado','#905739',.88,.1,0], ['Cal blanca','#e4dec9',.78,.18,0],
  ['Estuco arena','#c6ab83',.82,.15,0], ['Cantera rosa','#ae857a',.8,.14,0], ['Cantera gris','#8c8981',.82,.12,0],
  ['Piedra bola','#716d59',.88,.12,0], ['Basalto','#484847',.77,.2,0], ['Concreto aparente','#a4a49c',.72,.2,0],
  ['Teja de barro','#9f5439',.67,.22,0], ['Terracota','#ad6746',.55,.26,0], ['Ladrillo envejecido','#7c4837',.87,.12,0],
  ['Encino','#8d623f',.68,.21,0], ['Pino claro','#c5a16e',.59,.24,0], ['Madera quemada','#453126',.78,.12,0],
  ['Acero negro','#3e4240',.38,.65,.8], ['Acero galvanizado','#a1aaa9',.31,.72,.9], ['Corten','#884e32',.79,.31,.6],
  ['Bronce','#82704b',.36,.65,.85], ['Cobre envejecido','#796446',.58,.49,.6], ['Esmalte verde','#455d47',.33,.46,.1],
];

export default {
  id: 'materiales',
  name: 'Materiales',
  help: 'Selecciona un GLB y elige una de sus superficies.',
  panel({ panel, W, records, selection, setField }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `<p role="status"></p><fieldset class="import-fields" disabled>
      <label>Superficie <select name="surface"></select></label>
      <div class="ml-gallery-row" aria-label="Paleta de rancho"></div>
      <label>Color <input name="color" type="color"></label>
      <label>Rugosidad (%) <input name="roughness" type="number" min="0" max="100" step="1" required></label>
      <label>Reflectancia (%) <input name="reflectance" type="number" min="0" max="100" step="1" required></label>
      <label>Metalización (%) <input name="metalness" type="number" min="0" max="100" step="1" required></label>
      <label>Textura <select name="texture" aria-label="Textura"></select></label>
      <img class="material-preview" alt="Muestra de la textura" hidden>
      <label>Cargar una textura <input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <label>Bump (%) <input name="bump" type="number" min="0" max="200" required></label>
      <label>Profundidad aparente (%) <input name="relief" type="number" min="0" max="20" step="1" required></label>
      <label>Escala de textura UV <input name="uvScale" type="number" min=".05" max="20" step=".05" required></label>
      <button type="submit">Aplicar a la superficie</button>
      <button type="button" name="resetSurface">Restaurar superficie original</button>
    </fieldset>`;
    const fields = form.elements;
    const status = form.querySelector('p'), fieldset = form.querySelector('fieldset');
    const gallery = form.querySelector('[aria-label="Paleta de rancho"]');
    fields.texture.add(new Option('Conservar textura original', ''));
    fields.texture.add(new Option('Muro de piedra · Rancho', stoneTexture));
    const custom = new Option('Mi textura cargada', 'photo', false, false);
    custom.disabled = true;
    fields.texture.add(custom);
    const preview = form.querySelector('.material-preview');
    let photo = '';
    function updatePreview() {
      const soil = fields.texture.value !== '' && W.terrainLayer.soils[Number(fields.texture.value)];
      const url = fields.texture.value === 'photo' ? photo : fields.texture.value === stoneTexture ?
        W.terrainLayer.worldBase + 'materials/stone-wall/diff.jpg' :
        soil ? W.terrainLayer.worldBase + 'terrain/' + soil.tile : '';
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
    this.refresh = () => {
      const nextId = selection.size === 1 ? selection.keys().next().value : '';
      const index = nextId === id ? Number(fields.surface.value) : 0;
      id = nextId;
      slots = namedSurfaces(W.moduleEntityOf(id));
      fieldset.disabled = !slots.length;
      status.textContent = slots.length ? (records.get(id)?.title || 'Superficies del GLB seleccionado') : 'Selecciona un solo edificio o modelo GLB.';
      fields.surface.replaceChildren(...slots.map((slot, i) => new Option(slot.name, String(i))));
      fields.surface.value = String(Math.min(index, slots.length - 1));
      read();
    };
    const change = override => {
      const index = fields.surface.value;
      if (!slots.length || selection.size !== 1 || !selection.has(id)) return;
      setField(record => {
        record.surfaces = { ...record.surfaces };
        if (override) record.surfaces[index] = override;
        else delete record.surfaces[index];
      }, 'Editar superficie');
    };
    const texture = () => {
      const value = fields.texture.value;
      if (value === '') return undefined;
      if (value === 'photo') return photo;
      return value === stoneTexture ? value : Number(value);
    };
    const reliefControls = () => ({ bump: fields.bump.valueAsNumber / 100, relief: fields.relief.valueAsNumber / 100 });
    fields.surface.onchange = read;
    fields.resetSurface.onclick = () => change(null);
    form.onsubmit = event => {
      event.preventDefault();
      change({ color: fields.color.value, roughness: fields.roughness.valueAsNumber / 100,
        reflectance: fields.reflectance.valueAsNumber / 100, metalness: fields.metalness.valueAsNumber / 100,
        uvScale: fields.uvScale.valueAsNumber, texture: texture(), ...reliefControls() });
    };
    for (const [name, color, roughness, reflectance, metalness] of palette) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'ml-swatch';
      const swatch = document.createElement('span'), label = document.createElement('small');
      swatch.style.background = color; label.textContent = name;
      button.append(swatch, label);
      button.onclick = () => change({ color, roughness, reflectance, metalness, uvScale: fields.uvScale.valueAsNumber || 1, texture: name === 'Piedra bola' ? stoneTexture : texture(), ...reliefControls() });
      gallery.append(button);
    }
    panel.content.dom.append(form);
    this.refresh();
  },
  onSelection() { this.refresh(); },
  clickScene({ app, pc, camera, selection }, event) {
    if (selection.size !== 1) return false;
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
