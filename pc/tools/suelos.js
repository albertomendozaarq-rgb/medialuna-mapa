// Pincel de suelos y caminos (port del «Pintar suelo» del mapa anterior)
// ------------------------------------------------------------------------
// Galería de los 12 suelos con su textura, tamaño del pincel, traslape
// (borde orgánico), intensidad y borrador. Cada trazo se deshace completo.
// Los suelos se guardan con «Guardar borrador» y se publican con «Publicar».
const GROUPS = [
  ['Caminos', [10, 2, 4, 8, 7]],
  ['Pasto y tierra', [0, 1, 11, 5]],
  ['Piedra', [3]],
  ['Agua', [6, 9]],
];
const BASE_SOIL = 0; // el borrador devuelve la Pradera (suelo base del rancho)

let s = { soil: 10, radius: 3, blend: 0.45, strength: 0.7, eraser: false };
let stroke = null, last = null, backup = null;

function bbox(a, r) {
  if (!a) return { ...r };
  return { xa: Math.min(a.xa, r.xa), xb: Math.max(a.xb, r.xb), ya: Math.min(a.ya, r.ya), yb: Math.max(a.yb, r.yb) };
}
// Copia de una región (filas) de las tres máscaras.
function cut(masks, r) {
  const out = {}, RES = 1024;
  for (const k of ['a', 'b', 'c']) {
    out[k] = [];
    for (let y = r.ya; y <= r.yb; y++) out[k].push(masks[k].slice((y * RES + r.xa) * 4, (y * RES + r.xb + 1) * 4));
  }
  return { r, s: out };
}

export default {
  id: 'suelos',
  name: 'Suelos y caminos',
  icon: '🖌',
  key: 'b',
  help: 'Pinta arrastrando sobre el terreno. Botón derecho gira la vista, botón central o dos dedos desplazan. [ y ] cambian el tamaño.',

  panel(ctx) {
    const { ui, terrain, panel } = ctx;
    const gallery = document.createElement('div');
    gallery.className = 'ml-gallery';
    const buttons = new Map();
    for (const [title, ids] of GROUPS) {
      const h = document.createElement('div');
      h.className = 'ml-gallery-title';
      h.textContent = title;
      gallery.append(h);
      const row = document.createElement('div');
      row.className = 'ml-gallery-row';
      for (const i of ids) {
        const soil = terrain.soils[i];
        const b = document.createElement('button');
        b.className = 'ml-swatch';
        b.title = `${soil.name} · ${soil.note || ''}`;
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = `rgb(${soil.colorB.join(' ')})`;
        const image = document.createElement('img');
        image.src = new URL(terrain.worldBase + 'terrain/' + soil.tile, location.href).href;
        image.alt = '';
        image.onerror = () => image.remove();
        swatch.append(image);
        const label = document.createElement('small');
        label.textContent = soil.name;
        b.append(swatch, label);
        b.onclick = () => { s.soil = i; s.eraser = false; eraser.value = false; mark(); };
        buttons.set(i, b);
        row.append(b);
      }
      gallery.append(row);
    }
    panel.content.dom.append(gallery);
    const mark = () => { for (const [i, b] of buttons) b.classList.toggle('active', !s.eraser && i === s.soil); };
    mark();

    const radius = new ui.NumericInput({ value: s.radius, min: 0.5, max: 40, step: 0.5, precision: 1 });
    radius.on('change', v => { s.radius = v; });
    const blend = new ui.NumericInput({ value: s.blend * 100, min: 10, max: 75, step: 5, precision: 0 });
    blend.on('change', v => { s.blend = v / 100; });
    const strength = new ui.NumericInput({ value: s.strength * 100, min: 5, max: 100, step: 5, precision: 0 });
    strength.on('change', v => { s.strength = v / 100; });
    const eraser = new ui.BooleanInput({ value: false });
    eraser.on('change', v => { s.eraser = v; mark(); });
    panel.append(new ui.LabelGroup({ text: 'Tamaño (m)', field: radius }));
    panel.append(new ui.LabelGroup({ text: 'Traslape (%)', field: blend }));
    panel.append(new ui.LabelGroup({ text: 'Intensidad (%)', field: strength }));
    panel.append(new ui.LabelGroup({ text: 'Borrador', field: eraser }));
    this._radius = radius;
  },

  activate(ctx) {
    ctx.controls.leftButton = 'none';
    ctx.controls.middleButton = 'pan';
    ctx.controls.rightButton = 'orbit';
  },
  deactivate(ctx) {
    ctx.controls.leftButton = 'pan';
    ctx.terrain.setBrush(0, 0, 0);
    ctx.dirty();
  },

  pointerDown(ctx, ev) {
    if (!ev.hit) return false;
    const T = ctx.terrain;
    // Copia completa sólo al empezar el trazo; al terminar se guarda
    // únicamente la región tocada (antes y después) para deshacer.
    backup = backup || { a: new Uint8Array(T.masks.a), b: new Uint8Array(T.masks.b), c: new Uint8Array(T.masks.c) };
    for (const k of ['a', 'b', 'c']) backup[k].set(T.masks[k]);
    stroke = null;
    last = null;
    this._dab(ctx, ev.hit);
    return true;
  },
  pointerMove(ctx, ev) {
    if (!ev.hit) { ctx.terrain.setBrush(0, 0, 0); ctx.dirty(); return; }
    ctx.terrain.setBrush(ev.hit.x, ev.hit.z, s.radius);
    if (ev.buttons & 1 && backup && stroke) {
      // Puntos intermedios: trazo continuo aunque el puntero vaya rápido.
      const step = Math.max(0.3, s.radius * 0.35);
      const dx = ev.hit.x - last.x, dz = ev.hit.z - last.z, d = Math.hypot(dx, dz);
      for (let t = step; t <= d; t += step) this._dab(ctx, { x: last.x + dx * t / d, z: last.z + dz * t / d });
    }
    ctx.dirty();
  },
  pointerUp(ctx) {
    if (!stroke) return;
    const T = ctx.terrain, region = stroke, before = cut(backup, region), after = cut(T.masks, region);
    stroke = null;

    ctx.markUnsaved(true);
    ctx.history.add({
      name: 'pintar suelo',
      undo: () => { T.restore(before); ctx.markUnsaved(true); ctx.dirty(); },
      redo: () => { T.restore(after); ctx.markUnsaved(true); ctx.dirty(); },
    });
  },
  keyDown(ctx, e) {
    if (e.key === '[' || e.key === ']') {
      s.radius = Math.max(0.5, Math.min(40, s.radius * (e.key === ']' ? 1.25 : 0.8)));
      this._radius.value = +s.radius.toFixed(1);
      return true;
    }
    return false;
  },

  _dab(ctx, p) {
    const r = ctx.terrain.paint(p.x, p.z, { soil: s.eraser ? BASE_SOIL : s.soil, radius: s.radius, blend: s.blend, strength: s.strength });
    stroke = bbox(stroke, r);
    last = { x: p.x, z: p.z };
    ctx.dirty();
  },
};
