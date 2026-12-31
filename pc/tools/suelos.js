// Pincel de suelos y caminos (port del «Pintar suelo» del mapa anterior)
// ------------------------------------------------------------------------
// Galería de los 12 suelos con su textura, tamaño del pincel, traslape
// (borde orgánico), intensidad y borrador. Cada trazo se deshace completo.
// Los suelos se guardan con «Guardar borrador» y se publican con «Publicar».
const GROUPS = [
  ['Pavimentos', [12, 13]],
  ['Caminos', [10, 2, 4, 8, 7]],
  ['Pasto y tierra', [0, 1, 11, 5, 'growth']],
  ['Piedra', [3]],
  ['Agua', [6, 9]],
];
const BASE_SOIL = 0; // el borrador devuelve la Pradera (suelo base del rancho)

let s = { soil: 10, radius: 3, blend: 0.45, strength: 0.7, eraser: false, grassHeight: 25 };
let stroke = null;
const MASK_SIZE = 1024;
const TILE_SIZE = 32;

function captureTiles(terrain, region) {
  for (let y = Math.floor(region.ya / TILE_SIZE); y <= Math.floor(region.yb / TILE_SIZE); y++) {
    for (let x = Math.floor(region.xa / TILE_SIZE); x <= Math.floor(region.xb / TILE_SIZE); x++) {
      const key = y * (MASK_SIZE / TILE_SIZE) + x;
      if (stroke.before.has(key)) continue;
      const xa = x * TILE_SIZE, ya = y * TILE_SIZE;
      stroke.before.set(key, terrain.snapshot({ xa, ya, xb: xa + TILE_SIZE - 1, yb: ya + TILE_SIZE - 1 }));
    }
  }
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
        const soil = i === 'growth' ? { ...terrain.soils[0], name: 'Pasto que crece', note: 'Relieve de altura regulable' } : terrain.soils[i];
        const b = document.createElement('button');
        b.className = 'ml-swatch';
        b.title = `${soil.name} · ${soil.note || ''}`;
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = `rgb(${soil.colorB.join(' ')})`;
        const image = document.createElement('img');
        image.src = new URL(terrain.worldBase + (soil.preview || 'terrain/' + soil.tile), location.href).href;
        image.alt = '';
        if (i === 13) image.style.filter = 'saturate(.3) brightness(1.3)';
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
    const heightRow = document.createElement('label');
    heightRow.textContent = 'Altura del pasto que crece';
    heightRow.style.cssText = 'display:block;padding:8px;font-size:12px';
    const range = document.createElement('input');
    range.type = 'range'; range.min = '0'; range.max = '65'; range.step = '1'; range.value = s.grassHeight;
    range.style.width = '100%';
    const value = document.createElement('span');
    value.textContent = `${s.grassHeight} cm`;
    range.addEventListener('input', () => { s.grassHeight = Number(range.value); value.textContent = `${s.grassHeight} cm`; });
    heightRow.append(range, value);
    gallery.parentNode.insertBefore(heightRow, gallery);
    this._radius = radius;
  },

  activate(ctx) {
    ctx.controls.leftButton = 'none';
    ctx.controls.middleButton = 'pan';
    ctx.controls.rightButton = 'orbit';
  },
  deactivate(ctx) {
    this.pointerUp(ctx);
    ctx.controls.leftButton = 'pan';
    ctx.terrain.setBrush(0, 0, 0);
    ctx.dirty();
  },

  pointerDown(ctx, ev) {
    if (!ev.hit) return false;
    if (stroke) this.pointerUp(ctx);
    stroke = { before: new Map(), last: null };
    this._dab(ctx, ev.hit);
    return true;
  },
  pointerMove(ctx, ev) {
    if (!ev.hit) {
      ctx.terrain.setBrush(0, 0, 0);
      if (stroke) stroke.last = null;
      ctx.dirty();
      return;
    }
    ctx.terrain.setBrush(ev.hit.x, ev.hit.z, s.radius);
    if (ev.buttons & 1 && stroke) this._trace(ctx, ev.hit);
    ctx.dirty();
  },
  pointerUp(ctx, ev) {
    if (!stroke) return;
    if (ev?.hit) this._trace(ctx, ev.hit);
    const before = [...stroke.before.values()];
    stroke = null;
    if (!before.length) return;
    const after = before.map(tile => ctx.terrain.snapshot(tile.r));
    const restore = tiles => {
      for (const tile of tiles) ctx.terrain.restore(tile);
      ctx.markUnsaved(true);
      ctx.dirty();
    };
    ctx.markUnsaved(true);
    ctx.history.add({ name: 'pintar suelo', undo: () => restore(before), redo: () => restore(after) });
  },
  pointerCancel(ctx) {
    this.pointerUp(ctx);
  },
  _trace(ctx, hit) {
    const start = stroke.last;
    if (!start) { this._dab(ctx, hit); return; }
    const dx = hit.x - start.x, dz = hit.z - start.z;
    const distance = Math.hypot(dx, dz);
    const spacing = Math.max(.15, s.radius * .42);
    const count = Math.floor(distance / spacing);
    if (!count) return;
    // Para un salto largo, pintar desde el mismo origen y evitar bloquear el cuadro.
    const passes = Math.min(count, 192);
    const step = count > passes ? distance / passes : spacing;
    for (let i = 1; i <= passes; i++) {
      const t = i * step / distance;
      this._dab(ctx, { x: start.x + dx * t, z: start.z + dz * t });
    }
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
    const region = ctx.terrain.region(p.x, p.z, s.radius);
    if (region.xa > region.xb || region.ya > region.yb) return;
    captureTiles(ctx.terrain, region);
    ctx.terrain.paint(p.x, p.z, { soil: s.eraser || s.soil === 'growth' ? BASE_SOIL : s.soil, grassHeight: !s.eraser && s.soil === 'growth' ? s.grassHeight : 0, radius: s.radius, blend: s.blend, strength: s.strength });
    stroke.last = { x: p.x, z: p.z };
  },
};
