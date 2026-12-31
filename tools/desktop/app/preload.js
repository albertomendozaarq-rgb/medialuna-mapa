// Aviso de versión nueva dentro del editor. No expone nada a la página.
const { ipcRenderer } = require('electron');

let lastInput = Date.now();
for (const type of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
  window.addEventListener(type, () => { lastInput = Date.now(); }, { passive: true, capture: true });
ipcRenderer.on('idle?', (event, id) => ipcRenderer.send('idle', id, Date.now() - lastInput));

ipcRenderer.on('notice', (event, { text, action }) => {
  document.getElementById('ml-desktop-notice')?.remove();
  if (!text) return;
  const box = document.createElement('div');
  box.id = 'ml-desktop-notice';
  box.setAttribute('role', 'status');
  box.style.cssText = 'position:fixed;z-index:30;left:50%;bottom:38px;transform:translateX(-50%);display:flex;gap:12px;align-items:center;max-width:min(640px,90vw);padding:10px 14px;border:1px solid #e2c48a;border-radius:9px;background:#20251ff5;color:#f0eddc;font:13px system-ui;box-shadow:0 8px 26px #0008';
  const label = document.createElement('span');
  label.textContent = text;
  box.append(label);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action;
    button.style.cssText = 'flex:0 0 auto;padding:6px 11px;border:0;border-radius:6px;background:#e2c48a;color:#20251f;font:600 13px system-ui;cursor:pointer';
    button.onclick = () => { button.disabled = true; ipcRenderer.send('apply-update'); };
    box.append(button);
  } else setTimeout(() => box.remove(), 7000);
  document.body.append(box);
});
