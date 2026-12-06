const MODES = new Set(['off', 'auto', 'on']);
const WINDOW = 6 * 60 * 1000;

export function rainAt(mode, now = Date.now()) {
  if (mode !== 'auto') return mode === 'on';
  const window = Math.floor(now / WINDOW);
  let hash = Math.imul(window ^ (window >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  const seed = (hash ^ (hash >>> 16)) >>> 0;
  const start = (seed % 220) * 1000;
  const elapsed = now - window * WINDOW;
  return seed % 5 < 2 && elapsed >= start && elapsed < start + 65000;
}

export function mountRain(canvas, initialMode, windSpeed) {
  const overlay = document.createElement('canvas');
  overlay.className = 'rain-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  canvas.after(overlay);
  const context = overlay.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let mode, frame = 0, timer = 0, last = 0;
  let width = 0, height = 0;
  const drops = Array.from({ length: 120 }, () => ({
    x: Math.random(), y: Math.random(), speed: .65 + Math.random() * .55, length: 9 + Math.random() * 20,
  }));

  function draw(now) {
    const dt = last ? Math.min(.04, (now - last) / 1000) : 0;
    last = now;
    const w = overlay.clientWidth, h = overlay.clientHeight;
    if (w !== width || h !== height) {
      overlay.width = width = w;
      overlay.height = height = h;
    }
    const slant = .12 + (windSpeed?.() || 0) / 170;
    context.clearRect(0, 0, w, h);
    context.beginPath();
    for (const drop of drops) {
      drop.y = (drop.y + dt * drop.speed) % 1;
      drop.x = (drop.x + dt * drop.speed * slant * h / Math.max(1, w)) % 1;
      const x = drop.x * w, y = drop.y * h;
      context.moveTo(x, y);
      context.lineTo(x - drop.length * slant, y - drop.length);
    }
    context.strokeStyle = 'rgba(214,234,246,.46)';
    context.stroke();
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    clearTimeout(timer);
    const wet = rainAt(mode) && !document.hidden;
    overlay.hidden = !wet;
    if (!wet || reduce.matches || !context) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      context?.clearRect(0, 0, width, height);
    } else if (!frame) frame = requestAnimationFrame(draw);
    if (mode === 'auto' && !document.hidden) timer = setTimeout(sync, 1000);
  }

  const setMode = value => { mode = MODES.has(value) ? value : 'off'; sync(); };
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  setMode(initialMode);
  return { setMode, get mode() { return mode; } };
}
