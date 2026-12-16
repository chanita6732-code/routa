/* =========================================================
   Liquid — the moving parts of the Liquid Glass look (plain JavaScript)
   ---------------------------------------------------------
     const liquid = createLiquid({ panel: dockPanel, dock: dockNav, tilt: false });
     liquid.syncGlider(true);   // after the active dock item changed (true = animate)
     liquid.tilt.needsPermission / liquid.tilt.enable() → Promise<boolean> / liquid.tilt.disable()

   1. Glider: one glass drop over the active dock item. On a page change it
      runs along the dock to the new item like a drop of water.
   2. Compact dock: scrolling down shrinks the dock a little; scrolling up,
      reaching the bottom or touching the dock brings it back.
   3. Shine: the highlight on the glass (--shine-x / --shine-y, see style.css)
      follows the mouse on computers and the device's tilt on phones.
      iPhone/iPad ask permission for tilt, so there it starts only when the
      person turns it on in Settings (tilt: true).
   Nothing moves for people who prefer reduced motion.
   ========================================================= */
'use strict';

function createLiquid({ panel, dock, tilt: tiltWanted = false }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canHover = window.matchMedia('(hover: hover)');

  /* ---------- 1. Glider ---------- */
  const glider = document.createElement('span');
  glider.className = 'dock-glider';
  glider.setAttribute('aria-hidden', 'true');
  glider.hidden = true;
  panel.prepend(glider);
  panel.classList.add('has-glider');
  let shown = null; // where the glider sits now: { x, y, w, h } in panel coordinates
  let shownEl = null; // the item it sits on
  let glide = null; // running slide: { from, toEl, start }

  const rectOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  const place = (r) => {
    glider.style.transform = `translate(${r.x}px, ${r.y}px)`;
    glider.style.width = `${r.w}px`;
    glider.style.height = `${r.h}px`;
  };
  const activeItem = () => { const el = panel.querySelector('.dock-item.active'); return el && el.offsetWidth ? el : null; };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // While the glider passes over an item that item drops its own frame (glider-over), so the
  // glider reads as one drop running along the dock; the new item keeps its frame until reached (glider-wait)
  const clearMarks = () => panel.querySelectorAll('.glider-over, .glider-wait').forEach((el) => el.classList.remove('glider-over', 'glider-wait'));

  // Like a drop of water: the leading edge runs ahead, the trailing edge lets go of the
  // old item a moment later and follows; the drop never grows past MAX_STRETCH items.
  // Longer jumps take only a little longer. Aims at the live position every frame:
  // item sizes keep changing while the magnification eases off.
  const MAX_STRETCH = 1.9;
  const LAG = 110; // ms the trailing edge waits
  function stepGlide(now) {
    const el = activeItem();
    if (!el || !glide) { glide = null; clearMarks(); syncGlider(false); return; }
    const t = now - glide.start;
    const from = glide.from;
    const to = rectOf(el);
    const steps = Math.max(1, Math.abs(to.x - from.x) / (to.w + 6));
    const run = 200 + 40 * steps; // ms for each edge
    const lead = easeInOut(clamp01(t / run));
    const trail = easeInOut(clamp01((t - LAG) / run));
    const lerp = (a, b, p) => a + (b - a) * p;
    const right = from.x <= to.x;
    const mid = (lead + trail) / 2;
    const size = lerp(from.w, to.w, mid);
    let left;
    let end;
    if (right) {
      end = lerp(from.x + from.w, to.x + to.w, lead);
      left = Math.min(end - size, Math.max(lerp(from.x, to.x, trail), end - size * MAX_STRETCH));
    } else {
      left = lerp(from.x, to.x, lead);
      end = Math.max(left + size, Math.min(lerp(from.x + from.w, to.x + to.w, trail), left + size * MAX_STRETCH));
    }
    const stretch = (end - left) / size - 1;
    const h = lerp(from.h, to.h, mid) * (1 - Math.min(0.14, stretch * 0.12)); // a long drop gets a little thinner
    const cy = lerp(from.y + from.h / 2, to.y + to.h / 2, mid);
    shown = { x: left, y: cy - h / 2, w: end - left, h };
    place(shown);
    panel.querySelectorAll('.dock-item:not(.dock-add)').forEach((item) => {
      const over = left < item.offsetLeft + item.offsetWidth - 6 && end > item.offsetLeft + 6;
      item.classList.toggle('glider-over', over);
      if (over) item.classList.remove('glider-wait');
    });
    if (t < run + LAG) { requestAnimationFrame(stepGlide); return; }
    glide = null;
    clearMarks();
    shown = to;
    place(to);
  }

  function syncGlider(animate = false) {
    const el = activeItem();
    if (!el) { glider.hidden = true; shown = null; shownEl = null; glide = null; clearMarks(); return; }
    glider.hidden = false;
    const previous = glide ? glide.toEl : shownEl;
    shownEl = el;
    const to = rectOf(el);
    if (animate && shown && previous !== el && !reduce.matches) {
      if (!glide) requestAnimationFrame(stepGlide);
      clearMarks();
      if (previous) previous.classList.add('glider-over');
      el.classList.add('glider-wait');
      glide = { from: shown, toEl: el, start: performance.now() };
      return;
    }
    if (glide) return; // the running slide already follows the item
    place(to);
    shown = to;
  }
  // Item sizes change when the dock is shown, resized or magnified under the mouse (dock.js)
  const resize = new ResizeObserver(() => syncGlider(false));
  resize.observe(panel);

  /* ---------- 2. Compact dock while scrolling down ---------- */
  let lastY = window.scrollY;
  let travel = 0; // px scrolled in the current direction
  const setCompact = (on) => dock.classList.toggle('is-compact', on && !reduce.matches);
  function onScroll() {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 40;
    if (y < 60 || atBottom) { travel = 0; setCompact(false); return; }
    travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
    if (travel > 24) setCompact(true);
    else if (travel < -24) setCompact(false);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  panel.addEventListener('pointerdown', () => setCompact(false));

  /* ---------- 3. Shine follows the mouse or the tilt ---------- */
  const shine = { x: 30, y: 0, tx: 30, ty: 0, frame: null };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function aim(x, y) {
    if (reduce.matches) return;
    shine.tx = clamp(x, 0, 100);
    shine.ty = clamp(y, 0, 35); // light stays near the top edge, as if from above
    if (!shine.frame) shine.frame = requestAnimationFrame(stepShine);
  }
  function stepShine() {
    shine.x += (shine.tx - shine.x) * 0.15;
    shine.y += (shine.ty - shine.y) * 0.15;
    const done = Math.abs(shine.tx - shine.x) < 0.2 && Math.abs(shine.ty - shine.y) < 0.2;
    if (done) { shine.x = shine.tx; shine.y = shine.ty; }
    document.querySelectorAll('.dock-panel, .theme-btn, .sync-pill, .modal[open]').forEach((el) => {
      el.style.setProperty('--shine-x', `${shine.x.toFixed(1)}%`);
      el.style.setProperty('--shine-y', `${shine.y.toFixed(1)}%`);
    });
    shine.frame = done ? null : requestAnimationFrame(stepShine);
  }

  if (canHover.matches) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') aim((e.clientX / window.innerWidth) * 100, (e.clientY / window.innerHeight) * 35);
    }, { passive: true });
  }

  function onTilt(e) {
    if (e.gamma == null || e.beta == null) return;
    gotTilt = true;
    // Left–right and front–back tilt, turned to match the screen's orientation
    const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    const side = angle === 90 ? e.beta : angle === 270 || angle === -90 ? -e.beta : angle === 180 ? -e.gamma : e.gamma;
    const fwd = angle === 90 ? -e.gamma : angle === 270 || angle === -90 ? e.gamma : e.beta;
    aim(50 + side * 1.4, (55 - fwd) * 0.6); // held at ~55° the light sits on the top edge
  }
  const hasTilt = typeof window.DeviceOrientationEvent === 'function' && !canHover.matches;
  const needsPermission = hasTilt && typeof window.DeviceOrientationEvent.requestPermission === 'function';
  let listening = false;
  let gotTilt = false;
  const listen = () => { if (!listening) { window.addEventListener('deviceorientation', onTilt); listening = true; } };

  const tilt = {
    needsPermission,
    /** Ask for tilt (iPhone/iPad show Apple's prompt; must run from a tap). Resolves true when tilt is on. */
    async enable() {
      if (!hasTilt) return false;
      if (needsPermission) {
        try { if (await window.DeviceOrientationEvent.requestPermission() !== 'granted') return false; } catch { return false; }
      }
      listen();
      return true;
    },
    disable() {
      window.removeEventListener('deviceorientation', onTilt);
      listening = false;
      aim(30, 0);
    },
  };

  if (hasTilt && !needsPermission) listen(); // Android: no prompt needed
  if (needsPermission && tiltWanted) {
    // Turned on earlier. iOS may want the permission asked again (only from a tap):
    // if no tilt arrives, ask on the next tap; a past "allow" answers without a prompt.
    listen();
    setTimeout(() => {
      if (gotTilt) return;
      window.addEventListener('pointerup', () => { tilt.enable(); }, { once: true });
    }, 1500);
  }

  return { syncGlider, tilt };
}
