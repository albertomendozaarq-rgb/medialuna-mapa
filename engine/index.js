// TO.DO Landscape Engine · punto de entrada
// ------------------------------------------------------------------------
// Primer módulo del motor reutilizable. app.js (la aplicación Media Luna)
// le entrega sus objetos principales y el motor añade servicios que no
// dependen del contenido del rancho: perfiles gráficos y diagnóstico.
// Ver docs/engine-2/02-arquitectura.md.
import { QualityController } from './quality.js?v=20261202-1';
import { PerformanceLab, mountQualitySelect } from './perf-lab.js?v=20261202-1';

export function installEngine(ctx) {
  const quality = new QualityController(ctx);
  const lab = new PerformanceLab({ ...ctx, quality });
  lab.mount();
  mountQualitySelect(quality);
  // Acceso para pruebas automatizadas y depuración desde la consola.
  globalThis.__landscapeEngine = { ...ctx, quality, lab };
  return { quality, lab };
}
