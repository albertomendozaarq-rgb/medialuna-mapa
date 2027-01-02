import { visitCategories, mascotUrl, orderedMarkers, storyPhotoUrl } from '../story.js?v=20270101-20';

const maxPhotoEdge = 2048;
const maxPhotoBytes = 1024 * 1024;

async function preparePhoto(file) {
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('La foto no se pudo abrir. Elige una imagen JPG, PNG o WebP válida.');
  }
  try {
    const edge = Math.max(image.width, image.height);
    if (edge <= maxPhotoEdge && file.size <= maxPhotoBytes &&
        ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
    const ratio = Math.min(1, maxPhotoEdge / edge);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('No se pudo preparar la foto en este navegador.');
    function encode(quality) {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    }
    let photo = await encode(0.85);
    if (photo?.size > maxPhotoBytes) {
      canvas.width = Math.max(1, Math.round(canvas.width * 0.65));
      canvas.height = Math.max(1, Math.round(canvas.height * 0.65));
      photo = await encode(0.75);
    }
    if (!photo || photo.size > maxPhotoBytes) throw new Error('La foto sigue siendo demasiado pesada. Elige una imagen más pequeña.');
    return new File([photo], 'historia.jpg', { type: 'image/jpeg' });
  } finally {
    image.close();
  }
}

export default {
  id: 'storytelling',
  name: 'Storytelling',
  help: 'Cuenta una historia en un lugar numerado o sobre un objeto del mapa.',
  panel({ panel, story, changeStory, post, openStorySite, selection, records, nameOf }) {
    const article = document.createElement('form');
    article.className = 'model-import story-editor';
    article.innerHTML = `
      <h3>Historia del mapa</h3>
      <label>Vincular a un lugar numerado <select name="site"></select></label>
      <label class="object-story">Historias de objetos <select name="existing"></select></label>
      <p class="object-story" data-anchor></p>
      <label class="object-story">Nombre del objeto <input name="title" maxlength="100"></label>
      <label class="object-story">Categoría <select name="category" aria-label="Categoría"></select></label>
      <label>Historia breve <textarea name="info" rows="3" maxlength="650" required></textarea></label>
      <label>Mascota narradora <select name="narrator" required></select></label>
      <label>¿Qué explica la mascota? <textarea name="dialogue" rows="2" maxlength="350" required></textarea></label>
      <label>Foto real <input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
      <a data-photo target="_blank" rel="noopener" hidden>Ver foto guardada</a>
      <label>Pie de foto o crédito <input name="caption" maxlength="160"></label>
      <button type="submit">Guardar historia</button>
      <button type="button" name="remove" hidden>Eliminar historia</button>
      <p role="status"></p>`;
    panel.content.dom.append(article);
    const fieldsStory = article.elements;
    fieldsStory.category.replaceChildren(new Option('Sin categoría', ''), ...Object.entries(visitCategories)
      .map(([id, label]) => new Option(label, id)));
    const articleStatus = article.querySelector('[role=status]');
    const photoLink = article.querySelector('[data-photo]');
    let saving = false;
    const currentArticle = () => story.stories.find(item => fieldsStory.site.value ?
      item.markerId === fieldsStory.site.value : item.id === fieldsStory.existing.value);
    const selectedObject = () => selection.size === 1 ? records.get(selection.keys().next().value) : null;
    const anchor = () => records.get(currentArticle()?.objectId) || selectedObject();
    this.onSelection = () => {
      const object = anchor();
      if (!fieldsStory.title.value && object && !fieldsStory.site.value && !currentArticle()) {
        fieldsStory.title.value = object.title || nameOf(object.type);
      }
      article.querySelector('[data-anchor]').textContent = object ?
        `Objeto vinculado: ${object.title || nameOf(object.type)}` :
        'Selecciona un objeto en el mapa para colocar su indicador.';
    };
    const fillArticle = () => {
      const item = currentArticle();
      const marker = story.markers.find(entry => entry.id === fieldsStory.site.value);
      for (const element of article.querySelectorAll('.object-story')) element.hidden = !!marker;
      fieldsStory.title.required = !marker;
      fieldsStory.title.value = item?.name || selectedObject()?.title || (selectedObject() ? nameOf(selectedObject().type) : '');
      fieldsStory.category.value = item?.category || '';
      fieldsStory.info.value = item?.info || marker?.info || '';
      fieldsStory.narrator.value = item?.mascotId || marker?.mascotId || '';
      fieldsStory.dialogue.value = item?.dialogue || '';
      fieldsStory.photo.value = '';
      fieldsStory.photo.required = !item?.photo;
      photoLink.hidden = !item?.photo;
      if (item?.photo) photoLink.href = storyPhotoUrl(item.photo);
      else photoLink.removeAttribute('href');
      fieldsStory.caption.value = item?.caption || '';
      fieldsStory.remove.hidden = !item;
      articleStatus.textContent = '';
      this.onSelection();
    };
    const refreshArticles = () => {
      const site = fieldsStory.site.value, existing = fieldsStory.existing.value, narrator = fieldsStory.narrator.value;
      fieldsStory.site.replaceChildren(new Option('Historia de un objeto', ''),
        ...orderedMarkers(story.markers).map(item => new Option(`${item.number} · ${item.name}`, item.id)));
      fieldsStory.existing.replaceChildren(new Option('Nueva historia de objeto', ''),
        ...story.stories.filter(item => !item.markerId).map(item => new Option(item.name, item.id)));
      fieldsStory.narrator.replaceChildren(new Option('Elige una mascota', ''),
        ...story.mascots.map(item => new Option(item.name, item.id)));
      fieldsStory.site.value = story.markers.some(item => item.id === site) ? site : '';
      fieldsStory.existing.value = story.stories.some(item => item.id === existing) ? existing : '';
      fieldsStory.narrator.value = story.mascots.some(item => item.id === narrator) ? narrator : '';
    };
    fieldsStory.site.onchange = () => { fieldsStory.existing.value = ''; fillArticle(); };
    fieldsStory.existing.onchange = fillArticle;
    this.selectArticle = id => {
      const item = story.stories.find(entry => entry.id === id);
      refreshArticles();
      fieldsStory.site.value = item?.markerId || '';
      fieldsStory.existing.value = item && !item.markerId ? item.id : '';
      fillArticle();
    };
    fieldsStory.remove.onclick = () => {
      const item = currentArticle();
      if (!item) return;
      changeStory('Eliminar historia', { stories: story.stories.filter(entry => entry.id !== item.id) });
      fillArticle();
    };
    article.onsubmit = async event => {
      event.preventDefault();
      if (saving) return;
      const previous = currentArticle();
      const markerId = fieldsStory.site.value;
      const object = markerId ? null : anchor();
      if (!markerId && !object) {
        articleStatus.textContent = 'Selecciona primero un objeto en el mapa.';
        return;
      }
      if (object && story.stories.some(item => item.id !== previous?.id && item.objectId === object.id)) {
        articleStatus.textContent = 'Este objeto ya tiene una historia. Elígela en Historias de objetos para editarla.';
        return;
      }
      const file = fieldsStory.photo.files[0];
      const item = { id: previous?.id || crypto.randomUUID(), name: markerId ? '' : fieldsStory.title.value.trim(),
        info: fieldsStory.info.value.trim(), mascotId: fieldsStory.narrator.value, dialogue: fieldsStory.dialogue.value.trim(),
        caption: fieldsStory.caption.value.trim(), photo: previous?.photo };
      if (!item.info || !item.dialogue || (!markerId && !item.name)) {
        articleStatus.textContent = 'Completa el nombre, la historia y la explicación que correspondan.';
        return;
      }
      if (markerId) item.markerId = markerId;
      else Object.assign(item, { category: fieldsStory.category.value, objectId: object.id, position: [...object.position] });
      saving = true;
      const inputs = [...fieldsStory].filter(field => !field.disabled);
      inputs.forEach(field => { field.disabled = true; });
      try {
        if (file) {
          articleStatus.textContent = 'Preparando y subiendo la foto…';
          const image = await preparePhoto(file);
          item.photo = (await post('upload_story_photo', { image }, { reportError: true }))?.asset;
        }
        if (!item.photo) throw new Error('No se pudo guardar la foto.');
        if (!story.mascots.some(entry => entry.id === item.mascotId)) throw new Error('Elige una mascota disponible.');
        if (markerId && !story.markers.some(entry => entry.id === markerId)) throw new Error('El numeral ya no existe.');
        if (object && !records.has(object.id)) throw new Error('El objeto ya no está en el mapa.');
        changeStory('Guardar historia', { stories: [
          ...story.stories.filter(entry => entry.id !== item.id && (!markerId || entry.markerId !== markerId)), item,
        ] });
        this.selectArticle(item.id);
        articleStatus.textContent = 'Historia guardada en la edición.';
      } catch (error) { articleStatus.textContent = error.message; }
      finally {
        saving = false;
        inputs.forEach(field => { field.disabled = false; });
      }
    };
    const createSite = document.createElement('button');
    createSite.type = 'button';
    createSite.textContent = 'Crear lugar numerado';
    createSite.onclick = () => openStorySite();
    const mascots = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Gestionar mascotas';
    mascots.append(summary);
    panel.content.dom.append(createSite, mascots);
    const list = document.createElement('div');
    list.className = 'story-mascots';
    mascots.append(list);
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `
      <label>Nombre <input name="title" maxlength="100" required></label>
      <label>Historia <textarea name="history" rows="4" maxlength="2000"></textarea></label>
      <label>Imagen animada o fija <input name="media" type="file" accept="image/gif,image/webp,image/png,image/jpeg"></label>
      <button type="submit">Guardar mascota</button>
      <button type="button" class="new-mascot">Nueva mascota</button>
      <p role="status"></p>`;
    const fields = form.elements, status = form.querySelector('p');
    let current = '';
    function edit(item) {
      current = item?.id || '';
      fields.title.value = item?.name || '';
      fields.history.value = item?.history || '';
      fields.media.value = '';
      fields.media.required = !item;
    }
    this.refresh = () => {
      refreshArticles();
      list.replaceChildren(...story.mascots.map(item => {
        const card = document.createElement('div');
        const button = document.createElement('button'), img = document.createElement('img');
        button.type = 'button'; img.src = mascotUrl(item.asset); img.alt = '';
        button.append(img, document.createTextNode(item.name));
        button.onclick = () => edit(item);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'remove-mascot';
        remove.textContent = 'Eliminar';
        remove.setAttribute('aria-label', `Eliminar mascota: ${item.name}`);
        remove.onclick = () => {
          changeStory('Eliminar mascota', {
            mascots: story.mascots.filter(mascot => mascot.id !== item.id),
            markers: story.markers.map(marker => marker.mascotId === item.id ? { ...marker, mascotId: '' } : marker),
            stories: story.stories.map(entry => entry.mascotId === item.id ? { ...entry, mascotId: '' } : entry),
          });
          if (current === item.id) edit();
          status.textContent = `${item.name} se eliminó de la galería. Puedes recuperarla con Deshacer.`;
          const next = list.querySelector('.remove-mascot') || newMascot;
          next.focus();
        };
        card.append(button, remove);
        return card;
      }));
    };
    const newMascot = form.querySelector('.new-mascot');
    newMascot.onclick = () => edit();
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      try {
        const file = fields.media.files[0], previous = story.mascots.find(item => item.id === current);
        const name = fields.title.value.trim(), history = fields.history.value.trim();
        let asset = previous?.asset;
        if (file) {
          if (file.size > 8 * 1024 * 1024) throw new Error('La imagen debe pesar como máximo 8 MiB.');
          asset = (await post('upload_mascot', { image: file }))?.asset;
        }
        if (!asset) throw new Error('No se pudo guardar la imagen.');
        if (previous && !story.mascots.some(item => item.id === previous.id)) return;
        const item = { id: previous?.id || crypto.randomUUID(), name, history, asset };
        changeStory('Guardar mascota', { mascots: [...story.mascots.filter(m => m.id !== item.id), item] });
        edit(item);
        status.textContent = 'Mascota disponible para narrar una historia.';
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
    mascots.append(form);
    edit();
    this.refresh();
    fillArticle();
  },
  activate() { this.refresh(); },
  onStoryChange() { this.refresh(); },
};
