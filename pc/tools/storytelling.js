import { mascotUrl } from '../story.js';

export default {
  id: 'storytelling',
  name: 'Storytelling',
  help: 'Organiza las mascotas animadas que acompañan los numerales.',
  panel({ panel, story, changeStory, post, openStorySite }) {
    const place = document.createElement('button');
    place.type = 'button';
    place.textContent = 'Crear parte de la historia en el mapa';
    place.onclick = () => openStorySite();
    panel.content.dom.append(place);
    const list = document.createElement('div');
    list.className = 'story-mascots';
    panel.content.dom.append(list);
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `
      <label>Nombre <input name="title" maxlength="100" required></label>
      <label>Historia <textarea name="history" rows="4" maxlength="2000"></textarea></label>
      <label>Imagen animada o fija <input name="media" type="file" accept="image/gif,image/webp,image/png,image/jpeg"></label>
      <button type="submit">Guardar mascota</button>
      <button type="button" class="new-mascot">Nueva mascota</button>
      <button type="button" class="remove-mascot" hidden>Eliminar mascota</button>
      <p role="status"></p>`;
    const fields = form.elements, status = form.querySelector('p');
    const remove = form.querySelector('.remove-mascot');
    let current = '';
    function edit(item) {
      current = item?.id || '';
      fields.title.value = item?.name || '';
      fields.history.value = item?.history || '';
      fields.media.value = '';
      fields.media.required = !item;
      remove.hidden = !item;
    }
    this.refresh = () => {
      list.replaceChildren(...story.mascots.map(item => {
        const button = document.createElement('button'), img = document.createElement('img');
        button.type = 'button'; img.src = mascotUrl(item.asset); img.alt = '';
        button.append(img, document.createTextNode(item.name));
        button.onclick = () => edit(item);
        return button;
      }));
    };
    form.querySelector('.new-mascot').onclick = () => edit();
    remove.onclick = () => {
      changeStory('Eliminar mascota', {
        mascots: story.mascots.filter(item => item.id !== current),
        markers: story.markers.map(marker => marker.mascotId === current ? { ...marker, mascotId: '' } : marker),
      });
      edit();
    };
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      try {
        const file = fields.media.files[0], previous = story.mascots.find(item => item.id === current);
        let asset = previous?.asset;
        if (file) {
          if (file.size > 8 * 1024 * 1024) throw new Error('La imagen debe pesar como máximo 8 MiB.');
          asset = (await post('upload_mascot', { image: file }))?.asset;
        }
        if (!asset) throw new Error('No se pudo guardar la imagen.');
        const item = { id: previous?.id || crypto.randomUUID(), name: fields.title.value.trim(),
          history: fields.history.value.trim(), asset };
        changeStory('Guardar mascota', { mascots: [...story.mascots.filter(m => m.id !== item.id), item] });
        edit(item);
        status.textContent = 'Mascota disponible para asignar a un numeral.';
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
    panel.content.dom.append(form);
    edit();
    this.refresh();
  },
  activate() { this.refresh(); },
  onStoryChange() { this.refresh(); },
};
