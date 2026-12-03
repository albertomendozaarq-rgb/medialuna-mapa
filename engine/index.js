// TO.DO Landscape Engine · punto de entrada
// ------------------------------------------------------------------------
// Primer módulo del motor reutilizable. app.js (la aplicación Media Luna)
// le entrega sus objetos principales y el motor añade servicios que no
// dependen del contenido del rancho: perfiles gráficos y diagnóstico.
// Ver docs/engine-2/02-arquitectura.md.
import { QualityController } from './quality.js?v=20261202-4';
import { PerformanceLab, mountQualitySelect } from './perf-lab.js?v=20261202-4';

export function installEngine(ctx) {
  const quality = new QualityController(ctx);
  const lab = new PerformanceLab({ ...ctx, quality });
  lab.mount();
  mountQualitySelect(quality);
  // Acceso para pruebas automatizadas y depuración desde la consola.
  globalThis.__landscapeEngine = { ...ctx, quality, lab };
  // Si el teléfono se queda sin memoria gráfica, el navegador «pierde» el
  // contexto WebGL. En vez de quedar en negro o recargar sin explicación,
  // se avisa, se pasa a calidad MOBILE y se recarga una sola vez.
  ctx.renderer.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    let tries = 0;
    try { tries = +sessionStorage.getItem('ml-context-lost') || 0; sessionStorage.setItem('ml-context-lost', tries + 1); } catch { /* sin almacenamiento */ }
    if (quality.id !== 'mobile') quality.choose('mobile');
    const note = document.querySelector('#loading');
    if (note) { note.hidden = false; note.textContent = 'La memoria gráfica del dispositivo se agotó. Se cambió a calidad MOBILE.'; }
    if (tries < 1) setTimeout(() => location.reload(), 1500);
  });
  return { quality, lab };
}
