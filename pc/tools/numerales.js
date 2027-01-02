import { visitCategories, orderedMarkers } from '../story.js?v=20270101-20';

export default {
  id: 'numerales',
  name: 'Numerar lugares',
  help: 'Guarda un numeral en un objeto o colócalo en el terreno.',
  panel({ panel, story, selection, records, changeStory, flash }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `
      <label>Numeral <select name="existing"></select></label>
      <label>Número <input name="number" type="number" min="1" max="9999" required></label>
      <label>Nombre del sitio <input name="title" maxlength="100" required></label>
      <label>Categoría <select name="category" aria-label="Categoría"></select></label>
      <label>¿Sabías que? <textarea name="info" rows="3" maxlength="2000"></textarea></label>
      <label>Mascota <select name="mascot" aria-label="Mascota"></select></label>
      <label>Tamaño <input name="size" type="number" min="18" max="75" value="32" required></label>
      <label>Opacidad (%) <input name="opacity" type="number" min="15" max="100" value="100" required></label>
      <button type="submit">Guardar lugar</button>
      <button type="button" name="locate">Elegir posición en el mapa</button>
      <button type="button" name="remove">Eliminar numeral</button>
      <p role="status"></p>`;
    const fields = form.elements, status = form.querySelector('p');
    fields.category.replaceChildren(new Option('Sin categoría', ''), ...Object.entries(visitCategories)
      .map(([id, label]) => new Option(label, id)));
    let pending, relocate = false;
    const choose = id => {
      fields.existing.value = id || '';
      const marker = story.markers.find(item => item.id === id);
      if (!marker) {
        fields.number.value = Math.max(0, ...story.markers.map(item => Number(item.number))) + 1;
        fields.title.value = fields.info.value = fields.mascot.value = fields.category.value = '';
        fields.size.value = 32; fields.opacity.value = 100;
        fields.remove.hidden = true;
        return;
      }
      fields.number.value = marker.number; fields.title.value = marker.name; fields.info.value = marker.info || '';
      fields.category.value = marker.category || '';
      fields.mascot.value = marker.mascotId || '';
      fields.size.value = marker.size ?? 32; fields.opacity.value = Math.round((marker.opacity ?? 1) * 100);
      fields.remove.hidden = false;
    };
    this.refresh = id => {
      fields.existing.replaceChildren(new Option('Nuevo numeral', ''), ...orderedMarkers(story.markers).map(m => new Option(`${m.number} · ${m.name}`, m.id)));
      fields.mascot.replaceChildren(new Option('Sin mascota', ''), ...story.mascots.map(m => new Option(m.name, m.id)));
      choose(id);
    };
    const store = marker => {
      const next = story.markers.filter(item => item.id !== marker.id);
      changeStory('Guardar numeral', { markers: [...next, marker] });
      pending = null;
      status.textContent = 'Numeral guardado en la edición.';
      this.refresh(marker.id);
    };
    this.selectMarker = id => this.refresh(id);
    this.placeMarker = hit => {
      if (!pending || !hit) return false;
      store({ ...pending, position: [hit.x, hit.y, hit.z], offset: 0.9 });
      return true;
    };
    this.cancelMarker = () => { pending = null; status.textContent = ''; };
    fields.locate.onclick = () => {
      relocate = true;
      try { form.requestSubmit(); } finally { relocate = false; }
    };
    fields.existing.onchange = () => { pending = null; choose(fields.existing.value); };
    fields.remove.onclick = () => {
      const id = fields.existing.value;
      changeStory('Eliminar numeral', {
        markers: story.markers.filter(m => m.id !== id),
        stories: story.stories.filter(item => item.markerId !== id),
      });
      this.refresh();
    };
    form.onsubmit = event => {
      event.preventDefault();
      const existing = story.markers.find(m => m.id === fields.existing.value);
      const number = fields.number.valueAsNumber;
      if (story.markers.some(m => m.id !== existing?.id && m.number === number)) {
        flash('Ese número ya está asignado.', true);
        return;
      }
      const marker = { ...existing, id: existing?.id || crypto.randomUUID(), number, name: fields.title.value.trim(),
        info: fields.info.value.trim(), category: fields.category.value, mascotId: fields.mascot.value, size: fields.size.valueAsNumber,
        opacity: fields.opacity.valueAsNumber / 100 };
      const object = records.get(selection.keys().next().value);
      if (relocate) {
        delete marker.objectId;
        pending = marker;
        status.textContent = 'Haz clic en el terreno para ubicar el lugar.';
      } else if (existing) store(marker);
      else if (object) store({ ...marker, objectId: object.id, position: [...object.position], offset: 1.25 });
      else { pending = marker; status.textContent = 'Haz clic en el terreno para ubicarlo.'; }
    };
    panel.content.dom.append(form);
    this.refresh();
  },
  activate() { this.refresh(); },
  onStoryChange() { this.refresh(); },
  deactivate() { this.cancelMarker(); },
  clickTerrain(ctx, hit) { return this.placeMarker(hit); },
};
