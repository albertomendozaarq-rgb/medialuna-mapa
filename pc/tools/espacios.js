import { moveStoryMarker, orderedMarkers } from '../story.js?v=20270101-20';

export default {
  id: 'espacios',
  name: 'Organizador de espacios',
  help: 'Ordena las paradas del recorrido y actualiza sus números.',
  panel({ panel, story, changeStory, openStorySite }) {
    const list = document.createElement('ol');
    list.className = 'space-list';
    const empty = document.createElement('p');
    empty.textContent = 'Todavía no hay lugares. Añade una parada desde Storytelling.';
    panel.content.dom.append(empty, list);
    this.refresh = (focusId, focusOffset) => {
      const markers = orderedMarkers(story.markers);
      empty.hidden = !!markers.length;
      list.replaceChildren(...markers.map((marker, index) => {
        const row = document.createElement('li');
        const title = document.createElement('button');
        title.textContent = `${marker.number}. ${marker.name}`;
        title.onclick = () => openStorySite(marker.id);
        row.append(title);
        for (const offset of [-1, 1]) {
          const button = document.createElement('button');
          button.textContent = offset < 0 ? '↑' : '↓';
          button.setAttribute('aria-label', `${offset < 0 ? 'Subir' : 'Bajar'} ${marker.name}`);
          button.disabled = index + offset < 0 || index + offset >= markers.length;
          button.onclick = () => {
            const reordered = moveStoryMarker(story.markers, marker.id, offset);
            if (reordered) {
              changeStory('Reordenar espacios', { markers: reordered });
              this.refresh(marker.id, offset);
            }
          };
          row.append(button);
          if (focusId === marker.id && offset === focusOffset) {
            queueMicrotask(() => (button.disabled ? title : button).focus());
          }
        }
        return row;
      }));
    };
    this.refresh();
  },
  activate() { this.refresh(); },
  onStoryChange() { this.refresh(); },
};
