import { buildMotionPath, createRoutePlayer, initialRoute, MAX_ROUTE_POINTS, motionKind } from '../motion-route.js?v=20270101-13';

export default {
  id: 'animacion',
  name: 'Animación',
  help: 'Dibuja recorridos para vehículos, personas y animales.',
  panel({ panel, app, pc, W, records, catalog, camera, controls, selection, setSelection, setField, heightAt, dirty, flash }) {
    const form = document.createElement('form');
    form.className = 'model-import';
    form.innerHTML = `<p class="route-object" role="status"></p>
      <button type="button" name="choose">Elegir objeto en el mapa</button>
      <fieldset class="import-fields">
        <div class="ml-chips"><button type="button" name="add">Trazar ruta</button>
        <button type="button" name="play">Previsualizar</button></div>
        <label>Velocidad (km/h) <input name="speed" type="number" min=".5" max="120" step=".5"></label>
        <label>Suavizado <input name="smoothing" type="range" min="0" max="100" step="5"></label>
        <label>Recorrido <select name="mode"><option value="return">Ida y vuelta</option><option value="loop">Circuito cerrado</option><option value="once">Una vez</option></select></label>
        <label>Orientación del modelo (°) <input name="heading" type="number" min="-180" max="180" step="5"></label>
        <p class="route-instructions"></p>
        <label>Punto de la ruta <select name="point"></select></label>
        <label>Tipo de nodo <select name="nodeType"><option value="smooth">Curva suave</option><option value="corner">Esquina</option><option value="straight">Tramo recto al siguiente</option></select></label>
        <label class="route-parking" hidden>Estacionamiento (segundos) <input name="parking" type="number" min="0" max="600" step="1"></label>
        <label hidden><input name="reverse" type="checkbox"> En reversa desde este punto (R)</label>
        <button type="button" name="insert">Insertar punto después</button>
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
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const wire = document.createElementNS(svg.namespaceURI, 'path');
    const guide = document.createElementNS(svg.namespaceURI, 'path');
    wire.classList.add('route-wire');
    guide.classList.add('route-guide');
    svg.append(wire, guide);
    overlay.append(svg);
    const labels = document.createElement('div');
    overlay.append(labels);
    const instructions = form.querySelector('.route-instructions');
    let hover = null, insertAfter = null, choosing = false;
    let active = false, adding = false, index = -1, drag = null, player = null, shownId = null;
    const current = () => selection.size === 1 ? records.get(selection.keys().next().value) : null;
    const kindOf = o => motionKind(o, catalog);
    const currentRoute = () => drag?.route || current()?.motionRoute;
    let previewTraffic = null, previewRevision = 0, previewEntity = null, originalEntity = null, wasEnabled = true;
    const stop = () => {
      previewRevision++;
      fields.play.removeAttribute('aria-busy');
      player?.reset();
      player = null;
      previewTraffic?.reset(); // cierra los portones
      previewTraffic = null;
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
        hover = insertAfter = null;
        index = -1;
      }
      const route = currentRoute();
      const points = route?.points || [];
      group.hidden = !kind || choosing;
      fields.choose.textContent = choosing ? 'Haz clic en el objeto' : o ? 'Cambiar objeto' : 'Elegir objeto en el mapa';
      status.textContent = kind ? `${(catalog.procedural[o.type] || catalog.modules[o.type])?.name || o.type} · ${points.length} puntos`
        : 'Elige el objeto que quieres animar con un clic en el mapa.';
      canvas.classList.toggle('tracing-route', active && adding);
      fields.add.textContent = adding ? 'Terminar trazado' : points.length ? 'Añadir puntos' : 'Trazar ruta';
      const defaults = route || (kind && initialRoute(o, kind));
      fields.speed.value = defaults?.speed ?? 4;
      fields.smoothing.value = Math.round((defaults?.smoothing ?? .7) * 100);
      fields.mode.value = defaults?.mode ?? 'return';
      fields.heading.value = defaults?.heading ?? 0;
      fields.point.replaceChildren(new Option('Elige un punto', ''), ...points.map(([x,z], i) =>
        new Option(`${i + 1} · ${x.toFixed(1)}, ${z.toFixed(1)} m`, String(i))));
      if (index >= points.length) index = -1;
      fields.point.value = index < 0 ? '' : String(index);
      fields.nodeType.disabled = fields.removePoint.disabled = index < 0;
      fields.nodeType.value = route?.nodeTypes?.[index] || 'smooth';
      fields.insert.disabled = index < 0;
      fields.parking.closest('label').hidden = kind !== 'vehicle' || index < 0;
      fields.parking.disabled = kind !== 'vehicle' || index < 0;
      fields.parking.value = route?.parkingSeconds?.[index] ?? 0;
      const canReverse = kind === 'vehicle' && index >= 0 &&
        (index < points.length - 1 || (route?.mode === 'loop' && points.length > 2));
      fields.reverse.closest('label').hidden = !canReverse;
      fields.reverse.disabled = !canReverse;
      fields.reverse.checked = route?.reverseSegments?.[index] === true;
      instructions.textContent = adding
        ? insertAfter === null ? 'Arrastra Fin desde el primer tramo o haz clic en el terreno para continuar. Pulsa Terminar trazado al llegar al destino.' : 'Haz clic en el terreno para insertar el nodo.'
        : points.length ? 'Arrastra Inicio, Fin o cualquier nodo. Selecciónalo para cambiar la curva o insertar otro punto.' : '';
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
    const seed = () => {
      const o = current(), kind = kindOf(o);
      if (!kind || o.motionRoute?.points.length) return;
      adding = true;
      index = 1;
      write(initialRoute(o, kind), 'Iniciar ruta hacia delante');
    };
    fields.choose.onclick = () => {
      stop();
      choosing = true;
      adding = false;
      hover = insertAfter = null;
      setSelection([]);
      refresh();
    };
    fields.add.onclick = () => {
      const o = current(), kind = kindOf(o);
      if (!kind) return;
      stop();
      adding = !adding;
      hover = insertAfter = null;
      if (adding) seed();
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
      player = createRoutePlayer(previewEntity || entity, o, kindOf(o), heightAt, W);
      adding = false;
      hover = insertAfter = null;
      previewTraffic = W.trafficFor([player]);
      player.step(0);
      fields.play.textContent = 'Detener';
      refresh();
    };
    for (const name of ['speed', 'smoothing', 'mode', 'heading']) {
      fields[name].onchange = () => {
        const o = current(), kind = kindOf(o);
        if (!kind) return;
        const route = { ...(o.motionRoute || initialRoute(o, kind)) };
        const input = fields[name];
        if (!input.validity.valid) { input.reportValidity(); refresh(); return; }
        route[name] = name === 'mode' ? input.value :
          name === 'smoothing' ? input.valueAsNumber / 100 : input.valueAsNumber;
        if (!Number.isFinite(route[name]) && name !== 'mode') { refresh(); return; }
        write(route, 'Ajustar animación');
      };
    }
    fields.point.onchange = () => { index = fields.point.value === '' ? -1 : Number(fields.point.value); refresh(); };
    const nodeTypes = route => route.points.map((_, i) => route.nodeTypes?.[i] || 'smooth');
    const parkingTimes = route => route.points.map((_, i) => route.parkingSeconds?.[i] ?? 0);
    const reverseSegments = route => route.points.map((_, i) => route.reverseSegments?.[i] === true);
    fields.reverse.onchange = () => {
      const route = currentRoute();
      if (!route || fields.reverse.disabled) return;
      const shifts = reverseSegments(route);
      shifts[index] = fields.reverse.checked;
      write({ ...route, reverseSegments: shifts }, 'Ajustar reversa');
    };
    fields.parking.onchange = () => {
      const route = currentRoute();
      if (kindOf(current()) !== 'vehicle' || !route || index < 0) return;
      if (!fields.parking.validity.valid) { refresh(); return; }
      const parkingSeconds = parkingTimes(route);
      parkingSeconds[index] = fields.parking.valueAsNumber || 0;
      write({ ...route, parkingSeconds }, 'Ajustar estacionamiento');
    };
    fields.nodeType.onchange = () => {
      const route = currentRoute();
      if (!route || index < 0) return;
      const types = nodeTypes(route);
      types[index] = fields.nodeType.value;
      write({ ...route, nodeTypes: types }, 'Cambiar tipo de nodo');
    };
    fields.insert.onclick = () => {
      if (index < 0) return;
      stop();
      insertAfter = index;
      hover = null;
      adding = true;
      refresh();
    };
    fields.removePoint.onclick = () => {
      const route = currentRoute();
      if (!route || index < 0) return;
      const removedIndex = index;
      const points = route.points.filter((_, i) => i !== index);
      const types = nodeTypes(route).filter((_, i) => i !== index);
      hover = insertAfter = null;
      index = -1;
      const parkingSeconds = parkingTimes(route).filter((_, i) => i !== removedIndex);
      const shifts = reverseSegments(route).filter((_, i) => i !== removedIndex);
      write(points.length ? { ...route, points, nodeTypes: types, parkingSeconds, reverseSegments: shifts } : null, 'Quitar punto de ruta');
    };
    fields.removeRoute.onclick = () => { adding = false; index = -1; write(null, 'Quitar ruta'); };

    const position = (x, z) => new pc.Vec3(x, W.routeHeightAt(x, z) + .23, z);
    const project = (x,z) => camera.camera.worldToScreen(position(x,z));
    const screenPoints = () => (currentRoute()?.points || []).map(([x,z]) => project(x,z));
    function svgPath(points) {
      let pen = false;
      return points.map(point => {
        if (point.z <= 0) { pen = false; return ''; }
        const op = pen ? 'L' : 'M';
        pen = true;
        return `${op}${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
      }).join(' ');
    }
    app.on('prerender', () => {
      overlay.hidden = !active;
      if (!active) return;
      const route = currentRoute();
      const path = buildMotionPath(route);
      wire.setAttribute('d', path ? svgPath(path.samples.map(({x,z}) => project(x,z))) : '');
      const points = screenPoints();
      const anchor = points[insertAfter ?? points.length - 1];
      guide.setAttribute('d', adding && hover && anchor ? svgPath([anchor, project(...hover)]) : '');
      while (labels.children.length < points.length) labels.append(document.createElement('span'));
      while (labels.children.length > points.length) labels.lastElementChild.remove();
      points.forEach((point, i) => {
        const label = labels.children[i];
        label.textContent = i === 0 ? 'Inicio' : i === points.length - 1 ? 'Fin' : String(i + 1);
        const reverse = route?.reverseSegments?.[i] === true &&
          (i < points.length - 1 || (route.mode === 'loop' && points.length > 2));
        if (reverse) label.textContent += ' · R';
        label.classList.toggle('reverse', reverse);
        label.hidden = point.z <= 0;
        label.classList.toggle('active', i === index);
        label.style.transform = `translate(${point.x}px,${point.y}px) translate(-50%,-50%)`;
      });
    });
    app.on('update', dt => {
      if (!player || player.finished || document.hidden) return;
      previewTraffic.update(dt);
      player.step(dt);
      dirty(1);
    });
    this.start = () => { active = true; choosing = !kindOf(current()); refresh(); seed(); };
    this.finish = () => {
      active = adding = choosing = false;
      hover = insertAfter = null;
      drag = null;
      controls.enabled = true;
      stop();
      overlay.hidden = true;
      canvas.classList.remove('tracing-route');
    };
    this.readSelection = () => {
      if (!active) return;
      const changedActor = shownId !== current()?.id;
      stop();
      if (kindOf(current())) choosing = false;
      refresh();
      if (changedActor && !choosing) seed();
    };
    this.addPoint = hit => {
      if (choosing || !adding || !kindOf(current())) return false;
      if (!hit) return true;
      const route = currentRoute() || initialRoute(current(), kindOf(current()));
      if (route.points.length >= MAX_ROUTE_POINTS) { flash('La ruta alcanzó el máximo de 80 puntos.', true); return true; }
      const point = [hit.x, hit.z].map(v => +v.toFixed(3));
      const after = insertAfter ?? route.points.length - 1;
      const previous = route.points[after];
      if (previous && Math.hypot(previous[0] - point[0], previous[1] - point[1]) < .1) return true;
      const points = [...route.points], types = nodeTypes(route), parkingSeconds = parkingTimes(route);
      index = after + 1;
      points.splice(index, 0, point);
      types.splice(index, 0, 'smooth');
      parkingSeconds.splice(index, 0, 0);
      const shifts = reverseSegments(route);
      shifts.splice(index, 0, shifts[after] && (after < route.points.length - 1 || route.mode === 'loop'));
      if (insertAfter !== null) adding = false;
      hover = insertAfter = null;
      write({ ...route, points, nodeTypes: types, parkingSeconds, reverseSegments: shifts }, 'Añadir punto de ruta');
      return true;
    };
    this.beginDrag = event => {
      if (choosing || !kindOf(current()) || event.shiftKey) return false;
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
      if (!drag) {
        if (adding) { hover = hit ? [hit.x, hit.z] : null; dirty(2); }
        return;
      }
      if (!hit) return;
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
