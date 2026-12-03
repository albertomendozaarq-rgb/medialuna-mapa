// Iluminación: sol según la hora, noche y lámparas
// ------------------------------------------------------------------------
// Port de «Sol y noche» y del editor de lámparas del mapa anterior:
//  · Hora del día (o tiempo real) con amanecer, atardecer y luna.
//  · Galería de lámparas para colocar en el terreno.
//  · Propiedades de la lámpara seleccionada: color, intensidad, alcance y,
//    en postes de área (reflector), ángulo y penumbra.
// La hora elegida se guarda con el borrador y la ve el cliente al publicar.
import { FIXTURE_TYPES, lightDefaults, validLight } from '../lighting.js?v=20261203-4';

const LAMPS = ['farol', 'luzCalida', 'luzSendero', 'luzPoste', 'luzProyector'];
let ui = null;

export default {
  id: 'iluminacion',
  name: 'Iluminación',
  icon: '💡',
  key: 'l',
  help: 'Mueve la hora para ver el rancho de día o de noche. Elige una lámpara y haz clic en el terreno para colocarla; selecciona una lámpara para ajustar su luz.',

  panel(ctx) {
    const { ui: U, panel, lighting } = ctx;
    // ---------------------------------------------------- hora
    const hourBox = document.createElement('div');
    hourBox.className = 'ml-hour';
    hourBox.innerHTML = `<div class="ml-gallery-title">Hora del día <b></b></div>
      <input type="range" min="0" max="24" step="0.25" aria-label="Hora del día">
      <div class="ml-chips"><button data-h="6.75">Amanecer</button><button data-h="12">Mediodía</button><button data-h="18.6">Atardecer</button><button data-h="21.5">Noche</button><button data-h="now">Tiempo real</button></div>`;
    panel.content.dom.append(hourBox);
    const range = hourBox.querySelector('input'), out = hourBox.querySelector('b');
    const show = () => {
      const h = lighting.hourNow();
      range.value = h;
      out.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round(h % 1 * 60) % 60).padStart(2, '0')}${lighting.state.realTime ? ' · real' : ''}`;
    };
    const changed = () => { show(); ctx.markUnsaved(); ctx.dirty(3); };
    range.oninput = () => { lighting.setHour(+range.value); changed(); };
    hourBox.querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
      if (b.dataset.h === 'now') lighting.setRealTime(true); else lighting.setHour(+b.dataset.h);
      changed();
    });
    show();

    // ---------------------------------------------------- galería
    const gal = document.createElement('div');
    gal.className = 'ml-gallery';
    gal.innerHTML = '<div class="ml-gallery-title">Lámparas · clic y luego clic en el terreno</div>';
    const row = document.createElement('div');
    row.className = 'ml-gallery-row';
    for (const t of LAMPS) {
      const entry = ctx.catalog.procedural[t];
      if (!entry) continue;
      const d = lightDefaults(t);
      const b = document.createElement('button');
      b.className = 'ml-swatch ml-lamp';
      b.title = `${entry.name} · ${d.kind === 'spot' ? 'reflector' : 'luz en todas direcciones'} · alcance ${d.distance} m`;
      b.innerHTML = `<span style="background:radial-gradient(circle at 50% 40%, ${d.color} 0 18%, ${d.color}66 36%, #1b2219 70%)"></span><small>${entry.name}</small>`;
      b.onclick = () => { if (lighting.state.night < 0.3) { lighting.setHour(21.5); changed(); } ctx.startPlacing(t); };
      row.append(b);
    }
    gal.append(row);
    panel.content.dom.append(gal);

    // ---------------------------------------------------- lámpara seleccionada
    const box = new U.Container();
    const title = new U.Label({ text: 'Selecciona una lámpara en el mapa para ajustar su luz.' });
    title.style.whiteSpace = 'normal';
    const color = document.createElement('input');
    color.type = 'color';
    color.setAttribute('aria-label', 'Color de la luz');
    const colorGroup = new U.Container({ class: 'ml-row' });
    colorGroup.dom.append(Object.assign(document.createElement('span'), { textContent: 'Color' }), color);
    const intensity = new U.NumericInput({ min: 0, max: 200, step: 1, precision: 0 });
    const distance = new U.NumericInput({ min: 2, max: 100, step: 1, precision: 0 });
    const angle = new U.NumericInput({ min: 5, max: 100, step: 1, precision: 0 });
    const penumbra = new U.NumericInput({ min: 0, max: 100, step: 5, precision: 0 });
    const reset = new U.Button({ text: 'Valores de fábrica', size: 'small' });
    const gI = new U.LabelGroup({ text: 'Intensidad', field: intensity }), gD = new U.LabelGroup({ text: 'Alcance (m)', field: distance });
    const gA = new U.LabelGroup({ text: 'Ángulo (°)', field: angle }), gP = new U.LabelGroup({ text: 'Penumbra (%)', field: penumbra });
    box.append(title); box.append(colorGroup); colorGroup.dom.className += ' ml-row'; box.append(gI); box.append(gD); box.append(gA); box.append(gP); box.append(reset);
    panel.append(box);
    ui = { title, color, intensity, distance, angle, penumbra, groups: [colorGroup, gI, gD, gA, gP, reset], gA, gP, syncing: false };

    const edit = (fn, name) => ctx.setField(o => {
      if (!FIXTURE_TYPES.has(o.type)) return;
      const l = validLight(o.light) ? { ...o.light } : lightDefaults(o.type);
      fn(l, o);
      o.light = l;
    }, name);
    color.oninput = () => edit(l => { l.color = color.value; }, 'color de luz');
    intensity.on('change', v => { if (!ui.syncing) edit(l => { l.intensity = v; }, 'intensidad'); });
    distance.on('change', v => { if (!ui.syncing) edit(l => { l.distance = v; }, 'alcance'); });
    angle.on('change', v => { if (!ui.syncing) edit(l => { if (l.kind === 'spot') l.angle = v; }, 'ángulo'); });
    penumbra.on('change', v => { if (!ui.syncing) edit(l => { if (l.kind === 'spot') l.penumbra = v / 100; }, 'penumbra'); });
    reset.on('click', () => edit((l, o) => Object.assign(l, lightDefaults(o.type)), 'luz de fábrica'));
    this.onSelection(ctx, [...ctx.selection.keys()]);
  },

  onSelection(ctx, ids) {
    if (!ui) return;
    const lamps = ids.map(id => ctx.records.get(id)).filter(o => o && FIXTURE_TYPES.has(o.type));
    const on = lamps.length > 0;
    for (const g of ui.groups) g.hidden = !on;
    if (!on) { ui.title.text = 'Selecciona una lámpara en el mapa para ajustar su luz.'; return; }
    const o = lamps[0], l = validLight(o.light) ? o.light : lightDefaults(o.type);
    ui.syncing = true;
    ui.title.text = `${ctx.catalog.procedural[o.type]?.name || o.type}${lamps.length > 1 ? ` (+${lamps.length - 1})` : ''}`;
    ui.color.value = l.color;
    ui.intensity.value = l.intensity;
    ui.distance.value = l.distance;
    ui.gA.hidden = ui.gP.hidden = l.kind !== 'spot';
    if (l.kind === 'spot') { ui.angle.value = l.angle; ui.penumbra.value = Math.round(l.penumbra * 100); }
    ui.syncing = false;
  },

  // Esta herramienta no usa el clic del terreno: la selección y la colocación
  // siguen funcionando igual que con «Seleccionar».
  pointerDown() { return false; },
};
