import * as pc from 'playcanvas';

export function storyData(raw) {
  return {
    markers: Array.isArray(raw?.markers) ? raw.markers : [],
    mascots: Array.isArray(raw?.mascots) ? raw.mascots : [],
  };
}

export function mascotUrl(asset) {
  return /^[a-f0-9]{64}\.(gif|webp|png|jpg)$/.test(asset) ? '../api/world.php?mascot=' + encodeURIComponent(asset) : '';
}

export function mountMarkers(app, camera, canvas, story, records, onClick) {
  const layer = document.createElement('div');
  layer.className = 'map-markers';
  canvas.after(layer);
  const buttons = new Map();
  function refresh() {
    const parent = layer.getBoundingClientRect();
    for (const marker of story.markers) {
      let button = buttons.get(marker.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        buttons.set(marker.id, button);
        layer.append(button);
      }
      const record = records.get(marker.objectId);
      const base = record?.position || marker.position;
      if (!Array.isArray(base) || base.length !== 3) continue;
      const position = new pc.Vec3(...base).add(new pc.Vec3(0, marker.offset || 0, 0));
      const screen = camera.camera.worldToScreen(position);
      button.hidden = screen.z <= 0 || screen.x < 0 || screen.y < 0 || screen.x > parent.width || screen.y > parent.height;
      button.style.transform = `translate(${screen.x}px,${screen.y}px) translate(-50%,-50%)`;
      button.style.setProperty('--marker-size', `${Math.min(75, Math.max(18, Number(marker.size) || 32))}px`);
      button.style.setProperty('--marker-color', /^#[0-9a-f]{6}$/i.test(marker.color) ? marker.color : '#80603d');
      button.style.opacity = String(Number.isFinite(marker.opacity) ? Math.max(0.15, Math.min(1, marker.opacity)) : 1);
      button.textContent = marker.number;
      button.setAttribute('aria-label', `${marker.number}. ${marker.name}`);
      button.onclick = () => onClick(marker, position);
    }
    const ids = new Set(story.markers.map(marker => marker.id));
    for (const [id, button] of buttons) if (!ids.has(id)) { button.remove(); buttons.delete(id); }
  }
  app.on('prerender', refresh);
  return refresh;
}

export function mountStoryVisitor(app, camera, canvas, controls, story, records, dirty) {
  const dialog = document.createElement('dialog');
  dialog.className = 'story-dialog';
  dialog.innerHTML = '<form method="dialog"><button aria-label="Cerrar historia">×</button></form><strong>¿Sabías que?</strong><h2></h2><figure hidden><img alt=""><figcaption></figcaption></figure><p></p><p class="mascot-history"></p>';
  document.body.append(dialog);
  let frame, timer;
  dialog.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    dialog.querySelector('img').removeAttribute('src');
  });
  mountMarkers(app, camera, canvas, story, records, (marker, position) => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    const mascot = story.mascots.find(item => item.id === marker.mascotId);
    const picture = dialog.querySelector('figure');
    picture.hidden = !mascot;
    if (mascot) {
      picture.querySelector('img').src = mascotUrl(mascot.asset);
      picture.querySelector('img').alt = mascot.name;
      picture.querySelector('figcaption').textContent = mascot.name;
    }
    dialog.querySelector('h2').textContent = marker.name;
    dialog.querySelector('p').textContent = marker.info;
    dialog.querySelector('.mascot-history').textContent = mascot?.history || '';
    const start = camera.getPosition().clone(), direction = start.clone().sub(position).normalize();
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
  });
}
