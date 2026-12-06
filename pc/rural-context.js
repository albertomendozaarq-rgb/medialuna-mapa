export const RURAL_CONTEXT_LAYER = 'edificios-contexto';

export function createContextToggle(isVisible, setVisible) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'context-toggle';
  function refresh() {
    const visible = isVisible();
    button.textContent = visible ? 'Ocultar edificios' : 'Ver edificios';
    button.setAttribute('aria-pressed', String(visible));
  }
  button.onclick = () => { setVisible(!isVisible()); refresh(); };
  refresh();
  return { button, refresh };
}
