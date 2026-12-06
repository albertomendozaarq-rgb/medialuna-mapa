import * as pc from 'playcanvas';

export function storyData(raw) {
  return {
    markers: Array.isArray(raw?.markers) ? raw.markers : [],
    stories: Array.isArray(raw?.stories) ? raw.stories : [],
    mascots: Array.isArray(raw?.mascots) ? raw.mascots : [],
  };
}

export function orderedMarkers(markers) {
  return [...markers].sort((a, b) => (Number(a.number) || 0) - (Number(b.number) || 0));
}

export function moveStoryMarker(markers, id, offset) {
  const ordered = orderedMarkers(markers);
  const from = ordered.findIndex(marker => marker.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= ordered.length) return null;
  [ordered[from], ordered[to]] = [ordered[to], ordered[from]];
  return ordered.map((marker, index) => ({ ...marker, number: index + 1 }));
}

function markerPosition(marker, records) {
  const base = records.get(marker.objectId)?.position || marker.position;
  return Array.isArray(base) && base.length === 3 && base.every(Number.isFinite) ? new pc.Vec3(...base) : null;
}

export function storyPhotoUrl(asset) {
  return imageUrl('story_photo', asset);
}

export function mascotUrl(asset) {
  return imageUrl('mascot', asset);
}

function imageUrl(kind, asset) {
  return /^[a-f0-9]{64}\.(gif|webp|png|jpg)$/.test(asset) ? '../api/world.php?' + kind + '=' + encodeURIComponent(asset) : '';
}

const storyFadeStart = 35;
const storyFadeEnd = 90;

export function mountMarkers(app, camera, canvas, story, records, onClick) {
  const layer = document.createElement('div');
  layer.className = 'map-markers';
  canvas.after(layer);
  const buttons = new Map();
  function refresh() {
    const parent = layer.getBoundingClientRect();
    const cameraPosition = camera.getPosition();
    const markers = [...story.markers, ...story.stories.filter(item => !item.markerId && records.has(item.objectId))];
    const ids = new Set();
    for (const marker of markers) {
      const isStory = !Object.hasOwn(marker, 'number');
      const key = `${isStory ? 'story' : 'place'}:${marker.id}`;
      ids.add(key);
      let button = buttons.get(key);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = '<span class="marker-number"></span><span class="marker-title"></span>';
        button.classList.toggle('story-marker', isStory);
        buttons.set(key, button);
        layer.append(button);
      }
      const position = markerPosition(marker, records);
      if (!position) { button.hidden = true; continue; }
      let visibility = 1;
      if (isStory) {
        const distance = cameraPosition.distance(position);
        const progress = Math.max(0, Math.min(1, (distance - storyFadeStart) / (storyFadeEnd - storyFadeStart)));
        visibility = 1 - progress * progress * (3 - 2 * progress);
      }
      if (visibility === 0) { button.hidden = true; continue; }
      const screen = camera.camera.worldToScreen(position);
      button.hidden = screen.z <= 0 || screen.x < 0 || screen.y < 0 || screen.x > parent.width || screen.y > parent.height;
      button.style.transform = `translate(${screen.x}px,${screen.y}px) translate(-50%,-100%)`;
      button.style.setProperty('--marker-size', `${Math.min(75, Math.max(18, Number(marker.size) || 32))}px`);
      const opacity = Number.isFinite(marker.opacity) ? Math.max(0.15, Math.min(1, marker.opacity)) : 1;
      button.style.opacity = String(opacity * visibility);
      button.querySelector('.marker-number').textContent = isStory ? '' : marker.number;
      button.querySelector('.marker-title').textContent = isStory ? `${marker.name} · Conoce más` : marker.name;
      button.setAttribute('aria-label', isStory ? `${marker.name} · Conoce más` : `${marker.number}. ${marker.name}`);
      button.onclick = () => onClick(marker, position, isStory);
    }
    for (const [id, button] of buttons) if (!ids.has(id)) { button.remove(); buttons.delete(id); }
  }
  app.on('prerender', refresh);
  return refresh;
}

export function mountStoryVisitor(app, camera, canvas, controls, story, records, dirty) {
  const dialog = document.createElement('dialog');
  dialog.className = 'story-dialog';
  dialog.innerHTML = '<form method="dialog"><button aria-label="Cerrar historia">×</button></form><strong>¿Sabías que?</strong><h2></h2><figure class="story-photo-figure" hidden><img class="story-photo" alt=""><figcaption></figcaption></figure><figure class="mascot-picture" hidden><img alt=""><figcaption></figcaption></figure><p></p><blockquote class="mascot-history" hidden></blockquote>';
  const heading = dialog.querySelector('h2');
  heading.id = 'story-dialog-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const photo = dialog.querySelector('.story-photo');
  const photoFigure = photo.closest('figure');
  photo.onerror = () => { photoFigure.hidden = true; };
  document.body.append(dialog);
  let frame, timer;
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    for (const image of dialog.querySelectorAll('img')) image.removeAttribute('src');
  });
  function visit(marker, position, isStory = false) {
    const article = isStory ? marker : story.stories.find(item => item.markerId === marker.id);
    const url = storyPhotoUrl(article?.photo);
    photoFigure.hidden = !url;
    photoFigure.querySelector('figcaption').textContent = article?.caption || '';
    photo.alt = `Foto de ${marker.name}`;
    if (url) photo.src = url;
    else photo.removeAttribute('src');
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    const mascot = story.mascots.find(item => item.id === (article ? article.mascotId : marker.mascotId));
    const picture = dialog.querySelector('.mascot-picture');
    picture.hidden = !mascot;
    if (mascot) {
      picture.querySelector('img').src = mascotUrl(mascot.asset);
      picture.querySelector('img').alt = mascot.name;
      picture.querySelector('figcaption').textContent = mascot.name;
    }
    heading.textContent = marker.name;
    dialog.querySelector('p').textContent = article?.info || marker.info || '';
    const narration = dialog.querySelector('.mascot-history');
    narration.textContent = article?.dialogue || mascot?.history || '';
    narration.hidden = !narration.textContent;
    picture.append(narration);
    if (!mascot) picture.after(narration);
    const start = camera.getPosition().clone(), direction = start.clone().sub(position).normalize();
    index.querySelectorAll("button").forEach(button => button.setAttribute("aria-current", String(!isStory && button.dataset.id === marker.id)));
    const finish = position.clone().add(direction.mulScalar(11));
    finish.y = Math.max(finish.y, position.y + 4);
    const previousTarget = start.clone().add(camera.forward.clone().mulScalar(start.distance(position)));
    const shown = () => { if (!dialog.open) dialog.showModal(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      controls.reset(position, finish); dirty(3); shown(); return;
    }
    const began = performance.now();
    function animate(now) {
      const f = Math.min(1, (now - began) / 700);
      const easing = f * f * (3 - 2 * f);
      controls.reset(new pc.Vec3().lerp(previousTarget, position, easing), new pc.Vec3().lerp(start, finish, easing));
      dirty(2);
      if (f < 1) frame = requestAnimationFrame(animate);
      else timer = setTimeout(shown, 100);
    }
    frame = requestAnimationFrame(animate);
  }
  const index = document.createElement('nav');
  index.className = 'story-index';
  index.setAttribute('aria-label', 'Lugares del recorrido');
  for (const marker of orderedMarkers(story.markers)) {
    if (!markerPosition(marker, records)) continue;
    const button = document.createElement('button');
    const numeral = document.createElement('strong');
    button.type = 'button';
    button.dataset.id = marker.id;
    numeral.textContent = marker.number;
    button.append(numeral, document.createTextNode(marker.name));
    button.onclick = () => {
      const position = markerPosition(marker, records);
      if (position) visit(marker, position);
    };
    index.append(button);
  }
  if (index.children.length) {
    document.body.append(index);
    document.body.classList.add('has-story-index');
  }
  mountMarkers(app, camera, canvas, story, records, visit);
}
