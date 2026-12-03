// Plantilla de herramienta personalizada (no se carga: no está en index.js)
// ------------------------------------------------------------------------
// Una herramienta es un objeto con:
//   id, name, icon (emoji o texto corto), key (atajo opcional), help
//   panel(ctx)            → arma los controles en ctx.panel (pcui)
//   activate(ctx)         → al elegirla (opcional)
//   deactivate(ctx)       → al dejarla (opcional)
//   pointerDown(ctx, ev)  → devuelve true si usa el clic (ev.hit = punto del terreno)
//   pointerMove(ctx, ev)  → arrastre o paso del puntero
//   pointerUp(ctx, ev)
//   onSelection(ctx, ids) → cambió la selección (opcional)
//
// ctx (lo que el editor ofrece a las herramientas):
//   app, pc, W (mundo), records, heightAt, camera, controls, lighting, terrain
//   ui: { Panel, Button, Label, LabelGroup, NumericInput, SelectInput, BooleanInput, TextInput, Container }
//   dirty()                    pide redibujar
//   history.add({name, undo, redo})
//   markUnsaved()              marca cambios pendientes
//   onSave(async fn)           se ejecuta al «Guardar borrador»
//   setField(fn, nombre)       cambia los objetos seleccionados con deshacer
//   startPlacing(tipo)         colocar un elemento del catálogo
//   selection, setSelection(ids), flash(texto)
export default {
  id: 'ejemplo',
  name: 'Ejemplo',
  icon: '★',
  help: 'Clic en el terreno: muestra las coordenadas.',
  panel(ctx) {
    ctx.panel.append(new ctx.ui.Label({ text: 'Herramienta de ejemplo' }));
  },
  pointerDown(ctx, ev) {
    if (!ev.hit) return false;
    ctx.flash(`x ${ev.hit.x.toFixed(1)} · z ${ev.hit.z.toFixed(1)} · altura ${ev.hit.y.toFixed(1)} m`);
    return true;
  },
};
