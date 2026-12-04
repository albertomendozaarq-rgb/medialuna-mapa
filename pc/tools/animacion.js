import { buildMotionPath, createRoutePlayer, initialRoute, MAX_ROUTE_POINTS, motionKind } from '../motion-route.js';

export default {
  id: 'animacion',
  name: 'Animación',
  help: 'Dibuja recorridos para vehículos, personas y animales.',
  panel({ panel, app, pc, W, records, catalog, camera, controls, selection, setField, heightAt, dirty, flash }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `<p class="route-object" role="status"></p>
      <fieldset class="import-fields">
        <div class="ml-chips"><button type="button" name="add">Trazar ruta</button>
        <button type="button" name="play">Previsualizar</button></div>
        <label>Velocidad (km/h) <input name="speed" type="number" min=".5" max="120" step=".5"></label>
        <label>Suavizado <input name="smoothing" type="range" min="0" max="100" step="5"></label>
        <label>Recorrido <select name="mode"><option value="return">Ida y vuelta</option><option value="loop">Circuito cerrado</option><option value="once">Una vez</option></select></label>
        <label>Orientación del modelo (°) <input name="heading" type="number" min="-180" max="180" step="5"></label>
        <label><span><input name="enabled" type="checkbox"> Animación visible al publicar</span></label>
        <label>Punto de la ruta <select name="point"></select></label>
        <div class="ml-chips"><button type="button" name="removePoint">Quitar punto</button>
        <button type="button" name="removeRoute">Quitar ruta</button></div>
      </fieldset>`;
    form.onsubmit = event => event.preventDefault();
    panel.content.dom.append(form);
    const fields = form.elements, group = form.querySelector('fieldset'), status = form.querySelector('.route-object');
    const canvas = app.graphicsDevice.canvas;
    const overlay = document.createElement('div');
    overlay.className = 'route-points';
    canvas.after(overlay);
    const lineColor = new pc.Color(1, .81, .25);
    let active = false, adding = false, index = -1, drag = null, player = null, shownId = null;
    const current = () => selection.size === 1 ? records.get(selection.keys().next().value) : null;
    const kindOf = o => motionKind(o, catalog);
    const currentRoute = () => drag?.route || current()?.motionRoute;
    let previewRevision = 0, previewEntity = null, originalEntity = null, wasEnabled = true;
    const stop = () => {
      previewRevision++;
      fields.play.removeAttribute('aria-busy');
      player?.reset();
      player = null;
      if (previewEntity) previewEntity.destroy();
      if (originalEntity) originalEntity.enabled = wasEnabled;
      previewEntity = originalEntity = null;
      fields.play.textContent = 'Previsualizar';
      dirty(2);
    };
    const refresh = () => {
      const o = current(), kind = kindOf(o);
      if (o?.id !== shownId) {
        stop();
        shownId = o?.id;
        adding = false;
        index = -1;
      }
      const route = currentRoute();
      const points = route?.points || [];
      group.disabled = !kind;
      status.textContent = kind ? `${(catalog.procedural[o.type] || catalog.modules[o.type])?.name || o.type} · ${points.length} puntos`
        : 'Selecciona un vehículo, una persona o un animal en el mapa.';
      fields.add.textContent = adding ? 'Terminar trazado' : points.length ? 'Añadir puntos' : 'Trazar ruta';
      const defaults = route || (kind && initialRoute(o, kind));
      fields.speed.value = defaults?.speed ?? 4;
      fields.smoothing.value = Math.round((defaults?.smoothing ?? .7) * 100);
      fields.mode.value = defaults?.mode ?? 'return';
      fields.heading.value = defaults?.heading ?? 0;
      fields.enabled.checked = defaults?.enabled !== false;
      fields.point.replaceChildren(new Option('Elige un punto', ''), ...points.map(([x,z], i) =>
        new Option(`${i + 1} · ${x.toFixed(1)}, ${z.toFixed(1)} m`, String(i))));
      if (index >= points.length) index = -1;
      fields.point.value = index < 0 ? '' : String(index);
      fields.removePoint.disabled = index < 0;
      fields.removeRoute.disabled = !points.length;
      fields.play.disabled = points.length < 2;
      dirty(2);
    };
    const write = (route, name) => {
      if (!current() || !kindOf(current())) return;
      stop();
      setField(record => {
        if (route) record.motionRoute = structuredClone(route);
        else delete record.motionRoute;
      }, name);
      refresh();
    };
    fields.add.onclick = () => {
      const o = current(), kind = kindOf(o);
      if (!kind) return;
      stop();
      adding = !adding;
      if (adding && !o.motionRoute?.points.length) write(initialRoute(o, kind), 'Iniciar ruta');
      if (adding) flash('Haz clic en el terreno para añadir puntos. Arrastra un número para moverlo.');
      refresh();
    };
    fields.play.onclick = async () => {
      if (player || fields.play.hasAttribute('aria-busy')) { stop(); return; }
      const o = current(), entity = selection.get(o?.id);
      if (!o || !entity || !buildMotionPath(o.motionRoute)) {
        flash('Traza al menos dos puntos distintos y usa un modelo disponible.', true);
        return;
      }
      const revision = ++previewRevision;
      fields.play.setAttribute('aria-busy', 'true');
      fields.play.textContent = 'Cargando…';
      const articulated = await W.prepareMotion(o.type);
      if (revision !== previewRevision || current()?.id !== o.id || !active) return;
      fields.play.removeAttribute('aria-busy');
      if (articulated) {
        originalEntity = entity;
        wasEnabled = entity.enabled;
        entity.enabled = false;
        previewEntity = W.standaloneEntity(o, articulated);
        W.holder.addChild(previewEntity);
      }
      player = createRoutePlayer(previewEntity || entity, o, kindOf(o), heightAt);
      adding = false;
      player.step(0);
      fields.play.textContent = 'Detener';
      refresh();
    };
    for (const name of ['speed', 'smoothing', 'mode', 'heading', 'enabled']) {
      fields[name].onchange = () => {
        const o = current(), kind = kindOf(o);
        if (!kind) return;
        const route = { ...(o.motionRoute || initialRoute(o, kind)) };
        const input = fields[name];
        if (!input.validity.valid) { input.reportValidity(); refresh(); return; }
        route[name] = name === 'mode' ? input.value : name === 'enabled' ? input.checked :
          name === 'smoothing' ? input.valueAsNumber / 100 : input.valueAsNumber;
        if (!Number.isFinite(route[name]) && name !== 'mode' && name !== 'enabled') { refresh(); return; }
        write(route, 'Ajustar animación');
      };
    }
    fields.point.onchange = () => { index = fields.point.value === '' ? -1 : Number(fields.point.value); refresh(); };
    fields.removePoint.onclick = () => {
      const route = currentRoute();
      if (!route || index < 0) return;
      const points = route.points.filter((_, i) => i !== index);
      index = -1;
      write(points.length ? { ...route, points } : null, 'Quitar punto de ruta');
    };
    fields.removeRoute.onclick = () => { adding = false; index = -1; write(null, 'Quitar ruta'); };

    const position = (x, z) => new pc.Vec3(x, heightAt(x, z) + .23, z);
    const screenPoints = () => (currentRoute()?.points || []).map(([x,z]) => camera.camera.worldToScreen(position(x,z)));
    app.on('prerender', () => {
      overlay.hidden = !active;
      if (!active) { overlay.replaceChildren(); return; }
      const path = buildMotionPath(currentRoute());
      if (path) {
        for (let i = 1; i < path.samples.length; i++) {
          const a = path.samples[i - 1], b = path.samples[i];
          app.drawLine(position(a.x,a.z), position(b.x,b.z), lineColor, false);
        }
      }
      const points = screenPoints();
      while (overlay.children.length < points.length) overlay.append(document.createElement('span'));
      while (overlay.children.length > points.length) overlay.lastElementChild.remove();
      points.forEach((point, i) => {
        const label = overlay.children[i];
        label.textContent = String(i + 1);
        label.hidden = point.z <= 0;
        label.classList.toggle('active', i === index);
        label.style.transform = `translate(${point.x}px,${point.y}px) translate(-50%,-50%)`;
      });
    });
    app.on('update', dt => {
      if (!player || player.finished || document.hidden) return;
      player.step(dt);
      dirty(1);
    });
    this.start = () => { active = true; refresh(); };
    this.finish = () => {
      active = adding = false;
      drag = null;
      controls.enabled = true;
      stop();
      overlay.hidden = true;
    };
    this.readSelection = () => { if (active) { stop(); refresh(); } };
    this.addPoint = hit => {
      if (!adding || !hit || !kindOf(current())) return false;
      const route = currentRoute();
      if (route.points.length >= MAX_ROUTE_POINTS) { flash('La ruta alcanzó el máximo de 80 puntos.', true); return true; }
      const point = [hit.x, hit.z].map(v => +v.toFixed(3));
      const last = route.points.at(-1);
      if (last && Math.hypot(last[0] - point[0], last[1] - point[1]) < .1) return true;
      index = route.points.length;
      write({ ...route, points: [...route.points, point] }, 'Añadir punto de ruta');
      return true;
    };
    this.beginDrag = event => {
      if (!kindOf(current()) || event.shiftKey) return false;
      const rect = canvas.getBoundingClientRect();
      const points = screenPoints();
      let nearest = 15;
      let chosen = -1;
      points.forEach((point, i) => {
        const distance = Math.hypot(point.x + rect.x - event.x, point.y + rect.y - event.y);
        if (point.z > 0 && distance < nearest) { nearest = distance; chosen = i; }
      });
      if (chosen < 0) return false;
      stop();
      controls.enabled = false;
      index = chosen;
      drag = { route: structuredClone(currentRoute()), moved: false };
      refresh();
      return true;
    };
    this.movePoint = hit => {
      if (!drag || !hit) return;
      drag.route.points[index] = [hit.x, hit.z].map(v => +v.toFixed(3));
      drag.moved = true;
      dirty(2);
    };
    this.endDrag = cancel => {
      if (!drag) return;
      const { route, moved } = drag;
      drag = null;
      controls.enabled = true;
      if (moved && !cancel) write(route, 'Mover punto de ruta');
      else refresh();
    };
    refresh();
  },
  activate() { this.start(); },
  deactivate() { this.finish(); },
  onSelection() { this.readSelection(); },
  clickTerrain(ctx, hit) { return this.addPoint(hit); },
  pointerDown(ctx, event) { return this.beginDrag(event); },
  pointerMove(ctx, event) { this.movePoint(event.hit); },
  pointerUp() { this.endDrag(false); },
  pointerCancel() { this.endDrag(true); },
};
