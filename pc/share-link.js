// Botón «Compartir»: entrega el enlace del mapa publicado, el mismo que abre el cliente.
const CHAIN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
const TEXT = 'Mapa interactivo del Rancho La Media Luna';

async function copy(text, field) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  field.select(); // navegadores sin permiso de portapapeles
  try { return document.execCommand('copy'); } catch { return false; }
}

// status(): { publishedAt, pending } · pending = hay cambios que el cliente todavía no ve.
export function mountShareButton(button, { status, flash }) {
  const url = new URL('./', location.href).href;
  button.innerHTML = `${CHAIN}<span>Compartir</span>`;
  Object.assign(button.style, { display: 'inline-flex', alignItems: 'center', gap: '5px' });
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  const panel = document.createElement('div');
  panel.id = 'share-link'; panel.hidden = true;
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Compartir el mapa publicado');
  panel.innerHTML = `<strong>Enlace del mapa publicado</strong><p data-state aria-live="polite"></p>
    <div><input readonly aria-label="Enlace"><button type="button" data-copy>Copiar</button></div>
    <nav><a data-wa target="_blank" rel="noopener">WhatsApp</a><a data-open target="_blank" rel="noopener">Abrir</a></nav>`;
  const style = document.createElement('style');
  style.textContent = `#share-link{position:fixed;z-index:60;box-sizing:border-box;width:min(340px,calc(100vw - 16px));padding:12px;color:#eaf0e4;background:#19251ef5;border:1px solid #647664;border-radius:9px;box-shadow:0 8px 26px #0c150d73;font:13px system-ui}
#share-link[hidden]{display:none}#share-link p{margin:5px 0 9px;font-size:12px;line-height:1.4;color:#c6d2c2}#share-link p.warn{color:#f0c674}
#share-link div,#share-link nav{display:flex;gap:6px}#share-link nav{margin-top:8px}#share-link input{flex:1;min-width:0;padding:7px;color:#eaf0e4;background:#0f1712;border:1px solid #52685b;border-radius:6px;font:12px system-ui}
#share-link button,#share-link a{padding:7px 10px;color:#fff;background:#546145;border:1px solid #7d8d69;border-radius:6px;font:600 12px system-ui;text-align:center;text-decoration:none;cursor:pointer}#share-link a{flex:1;background:#27352e;border-color:#52685b}
#share-link :is(button,a,input):focus-visible{outline:2px solid #e2c48a;outline-offset:1px}`;
  document.head.append(style); document.body.append(panel);
  const field = panel.querySelector('input'), state = panel.querySelector('[data-state]'), copyButton = panel.querySelector('[data-copy]');
  field.value = url;
  panel.querySelector('[data-wa]').href = `https://wa.me/?text=${encodeURIComponent(`${TEXT}: ${url}`)}`;
  panel.querySelector('[data-open]').href = url;
  const close = () => { panel.hidden = true; button.setAttribute('aria-expanded', 'false'); };
  const doCopy = async () => {
    const done = await copy(url, field);
    copyButton.textContent = done ? 'Copiado ✓' : 'Copiar';
    flash(done ? 'Enlace copiado: ya puedes pegarlo en un mensaje' : 'Selecciona el enlace y cópialo', !done);
    setTimeout(() => { copyButton.textContent = 'Copiar'; }, 2500);
  };
  copyButton.onclick = doCopy;
  field.onclick = () => field.select();
  button.addEventListener('click', async () => {
    if (!panel.hidden) { close(); return; }
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    const box = button.getBoundingClientRect();
    panel.style.top = `${box.bottom + 6}px`;
    panel.style.left = `${Math.max(8, Math.min(box.left, innerWidth - panel.offsetWidth - 8))}px`;
    state.className = ''; state.textContent = 'Comprobando qué versión está publicada…';
    void doCopy();
    const { publishedAt, pending, error } = await status();
    state.className = !publishedAt || pending ? 'warn' : '';
    state.textContent = error ? 'No se pudo comprobar la versión publicada. El enlace funciona igual.'
      : !publishedAt ? 'Todavía no has publicado. Usa «Publicar» para que se vea tu mapa.'
      : `Publicado: ${new Date(publishedAt).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · ` + (pending ? 'tienes cambios más recientes que aún no se ven: usa «Publicar» para incluirlos.' : 'es tu versión más reciente.');
  });
  addEventListener('pointerdown', event => { if (!panel.hidden && !panel.contains(event.target) && !button.contains(event.target)) close(); }, true);
  addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) { event.stopPropagation(); close(); button.focus(); } }, true);
}
