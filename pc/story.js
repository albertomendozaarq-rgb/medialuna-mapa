import { thumbnailFile } from './catalog-assets.js?v=20261206-7';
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

export const visitCategories = {
  naturaleza: 'Naturaleza', gastronomia: 'Gastronomía', experiencias: 'Experiencias',
  aventura: 'Aventura', servicios: 'Servicios',
};

function visitCategory(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function categoryFor(marker, object) {
  const category = visitCategory(marker.category || object?.annotation?.group);
  return Object.hasOwn(visitCategories, category) ? category : '';
}

function visitorPlaces(story, records, catalog) {
  const numbers = new Set(story.markers.map(marker => Number(marker.number)));
  const objects = new Set(story.markers.map(marker => marker.objectId));
  const legacy = [];
  for (const object of records.values()) {
    const annotation = object.annotation;
    const number = Number(annotation?.number);
    if (!Number.isInteger(number) || number < 1 || numbers.has(number) || objects.has(object.id)) continue;
    const entry = catalog?.procedural[object.type] || catalog?.modules[object.type];
    const name = object.label || object.title || entry?.name;
    if (!name) continue;
    legacy.push({ id: 'annotation:' + object.id, objectId: object.id, name, number,
      category: categoryFor({}, object), opacity: annotation.opacity });
    numbers.add(number);
  }
  return orderedMarkers([...story.markers, ...legacy]);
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
      const category = categoryFor(marker, records.get(marker.objectId));
      if (category) button.dataset.category = category;
      else delete button.dataset.category;
      button.onclick = () => onClick(marker, position, isStory);
    }
    for (const [id, button] of buttons) if (!ids.has(id)) { button.remove(); buttons.delete(id); }
  }
  app.on('prerender', refresh);
  return refresh;
}

export function mountStoryVisitor(app, camera, canvas, controls, story, records, dirty, catalog, heightAt) {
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
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const dock = document.createElement('section');
  dock.className = 'visitor-dock';
  dock.innerHTML = `<div class="visitor-dock-head">
    <div class="visitor-guide"><img alt=""></div>
    <div class="visitor-dock-title"><h2>Explora el rancho</h2><p role="status"></p></div>
    <div class="visitor-dock-controls">
      <button type="button" data-scroll="-1" aria-label="Destinos anteriores">‹</button>
      <button type="button" data-scroll="1" aria-label="Más destinos">›</button>
      <button type="button" data-collapse aria-controls="visit-destinations" aria-expanded="true" aria-label="Plegar destinos">⌄</button>
    </div>
  </div>`;
  const guide = dock.querySelector('img');
  const travelStatus = dock.querySelector('[role=status]');
  const guides = [
    ['burrita', 'La burrita'], ['chivo-enano', 'El chivo'], ['pavo-real', 'El pavo real'], ['gavilan-vuelo', 'El gavilán'],
  ];
  function showGuide(mascot, number = 0) {
    const [type, name] = guides[Math.abs(number) % guides.length];
    const entry = catalog?.procedural?.[type];
    const thumbnail = entry && thumbnailFile(type, entry);
    const art = mascot && mascotUrl(mascot.asset);
    const fallback = thumbnail ? './thumbnails/' + thumbnail : '';
    guide.hidden = !(art || fallback);
    guide.alt = art ? mascot.name : name;
    guide.onerror = () => {
      guide.onerror = null;
      if (art && fallback) { guide.src = fallback; guide.alt = name; }
      else guide.hidden = true;
    };
    if (!guide.hidden) guide.src = art || fallback;
    guide.classList.toggle('visitor-guide-illustration', !!art);
  }
  showGuide(story.mascots.find(item => mascotUrl(item.asset)));
  let frame, timer;
  function cancelTravel() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    dock.classList.remove('is-traveling');
    travelStatus.textContent = '';
  }
  canvas.addEventListener('pointerdown', cancelTravel);
  canvas.addEventListener('wheel', cancelTravel, { passive: true });
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    for (const image of dialog.querySelectorAll('img')) image.removeAttribute('src');
  });
  const linkedStories = new Map(story.stories.filter(item => item.markerId).map(item => [item.markerId, item]));
  const independentStories = story.stories.filter(item => !item.markerId && records.has(item.objectId));
  const storiesByObject = new Map(independentStories.map(item => [item.objectId, item]));
  function visit(marker, position, isStory = false) {
    const article = isStory ? marker : linkedStories.get(marker.id) || storiesByObject.get(marker.objectId);
    const url = storyPhotoUrl(article?.photo);
    photoFigure.hidden = !url;
    photoFigure.querySelector('figcaption').textContent = article?.caption || '';
    photo.alt = `Foto de ${marker.name}`;
    if (url) photo.src = url;
    else photo.removeAttribute('src');
    cancelTravel();
    const mascot = story.mascots.find(item => item.id === (article ? article.mascotId : marker.mascotId));
    showGuide(mascot, Number(marker.number) || 0);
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
    const start = camera.getPosition().clone();
    const ray = start.clone().sub(position);
    ray.y = 0;
    if (ray.lengthSq() < 0.01) ray.set(0, 0, 1);
    const distance = start.distance(position);
    index.querySelectorAll("button").forEach(button => button.setAttribute("aria-current", String(button.dataset.id === marker.id || button.dataset.id === article?.id)));
    const focus = position.clone();
    focus.y += 1.5;
    const finish = position.clone().add(ray.normalize().mulScalar(13));
    const clearGround = point => {
      if (heightAt) point.y = Math.max(point.y, heightAt(point.x, point.z) + 2);
      return point;
    };
    finish.y += 5;
    clearGround(finish);
    const previousTarget = start.clone().add(camera.forward.clone().mulScalar(Math.max(5, distance)));
    const shown = () => {
      dock.classList.remove('is-traveling');
      travelStatus.textContent = `En ${marker.name}`;
      if ((article || marker.info || mascot) && !dialog.open) dialog.showModal();
    };
    if (reducedMotion.matches) {
      controls.reset(focus, finish); dirty(3); shown(); return;
    }
    dock.classList.add('is-traveling');
    travelStatus.textContent = `Rumbo a ${marker.name}`;
    const began = performance.now();
    const duration = Math.min(1550, 650 + 48 * Math.sqrt(distance));
    const lift = Math.min(26, distance * 0.13);
    const viewpoint = new pc.Vec3(), lookAt = new pc.Vec3();
    function animate(now) {
      const f = Math.min(1, (now - began) / duration);
      const easing = f * f * f * (f * (f * 6 - 15) + 10);
      viewpoint.lerp(start, finish, easing);
      viewpoint.y += Math.sin(Math.PI * easing) * lift;
      controls.reset(lookAt.lerp(previousTarget, focus, easing), clearGround(viewpoint));
      dirty(2);
      if (f < 1) frame = requestAnimationFrame(animate);
      else timer = setTimeout(shown, 100);
    }
    frame = requestAnimationFrame(animate);
  }
  const index = document.createElement('nav');
  index.className = 'story-index';
  index.id = 'visit-destinations';
  index.setAttribute('aria-label', 'Lugares del recorrido');
  const places = visitorPlaces(story, records, catalog);
  const indexedStories = new Set();
  for (const marker of [...places, ...independentStories]) {
    const isStory = marker.number == null;
    if (isStory && indexedStories.has(marker.id)) continue;
    if (!markerPosition(marker, records)) continue;
    const article = isStory ? marker : linkedStories.get(marker.id) || storiesByObject.get(marker.objectId);
    if (article) indexedStories.add(article.id);
    const button = document.createElement('button');
    const badge = document.createElement('strong');
    const category = categoryFor(marker, records.get(marker.objectId)) || categoryFor(article || {}, records.get(marker.objectId));
    const hasStory = !!article;
    button.type = 'button';
    button.dataset.id = article?.id || marker.id;
    if (category) button.dataset.category = category;
    badge.textContent = isStory ? '✦' : marker.number;
    badge.setAttribute('aria-hidden', 'true');
    button.setAttribute('aria-label', [isStory ? marker.name : `${marker.number}. ${marker.name}`,
      visitCategories[category], hasStory ? 'Conoce más' : ''].filter(Boolean).join(' · '));
    const copy = document.createElement('span');
    copy.className = 'visitor-stop-copy';
    const title = document.createElement('span');
    title.className = 'visitor-stop-name';
    title.textContent = marker.name;
    copy.append(title);
    if (category || hasStory) {
      const label = document.createElement('small');
      label.textContent = visitCategories[category] || 'Conoce más';
      copy.append(label);
    }
    button.append(badge, copy);
    if (hasStory && !isStory) {
      const star = document.createElement('span');
      star.className = 'visitor-story-star';
      star.textContent = '✦';
      star.setAttribute('aria-hidden', 'true');
      button.append(star);
    }
    button.onclick = () => {
      const position = markerPosition(marker, records);
      if (position) visit(marker, position, isStory);
    };
    index.append(button);
  }
  if (index.children.length) {
    dock.append(index);
    document.body.append(dock);
    const fold = dock.querySelector('[data-collapse]');
    const arrows = [...dock.querySelectorAll('[data-scroll]')];
    function updateArrows() {
      arrows[0].disabled = index.scrollLeft < 2;
      arrows[1].disabled = index.scrollLeft + index.clientWidth >= index.scrollWidth - 2;
    }
    for (const arrow of arrows) arrow.onclick = () => index.scrollBy({
      left: Number(arrow.dataset.scroll) * Math.max(150, index.clientWidth * 0.8),
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
    index.addEventListener('scroll', updateArrows, { passive: true });
    new ResizeObserver(updateArrows).observe(index);
    fold.onclick = () => {
      index.hidden = !index.hidden;
      fold.setAttribute('aria-expanded', String(!index.hidden));
      fold.setAttribute('aria-label', index.hidden ? 'Mostrar destinos' : 'Plegar destinos');
      dock.classList.toggle('is-collapsed', index.hidden);
    };
    document.body.classList.add('has-story-index');
  }
  mountMarkers(app, camera, canvas, { ...story, markers: places }, records, visit);
}
