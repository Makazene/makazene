/* "Instructions how to make" for the 40-page spiral zine (maker 17). Menu → Instructions how to make, or press I.
   One A3 sheet, upright, 4 × 5 cells, cut in a spiral so that all 20 cells hang together in one long strip (the cells are joined along the
   edges that are not cut). The front layout is face up and the back layout is underneath, as printed. The cells are the same ones as in the
   preview (see spiral-view.js, which also explains the strip), so a fold here is a hinge turned from flat to folded over.
   1) Fold page 1 under the front cover.
   2) Fold 39 over 38; the front cover folds over to show on top.
   3) Fold 9 over 10; the front cover folds over to show on top.
   4-10) The same again: 11 over 12, 13 over 14, the front under 15, 15 over 16 (the front shows), 17 over 18, 19 over 20, 26 over 27.
   11) Fold 22 under the back cover, the back cover under the front, and turn the stack half way round.
   (more steps to come) */
(function () {
  'use strict';
  const K = window.MakazeneSpiral && window.MakazeneSpiral.kin;
  if (!K) return;
  const { CELLS, timeline, mul, move, rotY, rotZ, about, ease, steady, through, onSwipe } = K;
  const PI = Math.PI, W = 5, H = 7;
  const TILT = 22;                                         // camera tilt, degrees
  const NH = K.HINGES.length;

  // States: which hinges are folded over (1) or flat (0). Folding hinge k brings cell k+1 and the rest of the sheet together with the cells before it
  // (the stack so far). The held cell stays where it is on the table.
  const upTo = n => Array.from({ length: n }, (_, i) => i + 1);
  const state = on => ({ h: Array.from({ length: NH }, (_, i) => on.includes(i + 1) ? 1 : 0) });
  const ON = [
    [],                          // 0 the sheet, front layout face up
    [1],                         // 1 page 1 folded under the front cover
    [1, 3],                      // 2 39 folded over 38 (the front cover is out to the left)
    [1, 2, 3],                   // 3 the front cover folded over to show on top
    [1, 2, 3, 5],                // 4 9 folded over 10
    upTo(5),                     // 5 the front cover on top
    [...upTo(5), 7],             // 6 11 folded over 12
    upTo(7),                     // 7 the front cover on top, over 12
    [...upTo(7), 9],             // 8 13 folded over 14
    upTo(9),                     // 9 front on top
    upTo(10),                    // 10 the stack folded under 15
    upTo(11),                    // 11 15 folded over 16: the front shows
    [...upTo(11), 13],           // 12 17 folded over 18
    upTo(13),                    // 13 front on top
    [...upTo(13), 15],           // 14 19 folded over 20
    upTo(15),                    // 15 front on top
    [...upTo(15), 17],           // 16 26 folded over 27
    upTo(17),                    // 17 front on top
    [...upTo(17), 19],           // 18 22 folded under the back cover
    upTo(19),                    // 19 the back cover folded under the front: the whole zine is one stack
    upTo(19)                     // 20 the same, turned half way round
  ];
  const SEQ = ON.map(state);
  const HELD = [1, 3, 3, 5, 5, 7, 7, 9, 9, 10, 11, 13, 13, 15, 15, 17, 17, 17, 17, 17];
  const ROT_J = 19;                                        // the last movement turns the stack round in its place (a half turn about the middle of cell 18)
  const base = timeline(SEQ, HELD);
  const posesAt = (j, e) => {
    const m = base(j, e);
    if (j !== ROT_J) return m;
    const R = about(rotZ(e * PI), 2.5, 21, 0);
    return m.map(x => mul(R, x));
  };
  // Camera: the whole sheet stays in view all the time (page units from the middle of the sheet, zoom 1 shows all of it).
  const V = (x, y, z) => ({ cx: x, cy: y, w: z, h: 0 });
  const V0 = V(0, 0, 1), HOLD = [[0, V0], [1, V0]];
  const STEPS = [
    { ms: 2200, subs: [0], path: HOLD },                    // fold 1 under the front cover
    { ms: 4200, subs: [1, 2], path: HOLD },                 // 39 over 38, the front cover on top
    { ms: 4200, subs: [3, 4], path: HOLD },                 // 9 over 10, the front on top
    { ms: 4200, subs: [5, 6], path: HOLD },                 // 11 over 12, the front on top
    { ms: 4200, subs: [7, 8], path: HOLD },                 // 13 over 14, the front on top
    { ms: 2400, subs: [9], path: HOLD },                    // the front under 15
    { ms: 2400, subs: [10], path: HOLD },                   // 15 over 16: the front shows
    { ms: 4200, subs: [11, 12], path: HOLD },               // 17 over 18, the front on top
    { ms: 4200, subs: [13, 14], path: HOLD },               // 19 over 20, the front on top
    { ms: 4200, subs: [15, 16], path: HOLD },               // 26 over 27, the front on top
    { ms: 6600, subs: [17, 18, 19], path: HOLD }            // 22 under the back cover, the back cover under the front, turn the stack half way round
  ];
  const N = STEPS.length;

  // What a face shows until the page has a picture: its name, as in the editor.
  const label = key => key === 'F' ? '<span class="mk-m">Front<br>cover</span>' : key === 'B' ? '<span class="mk-m">Back<br>cover</span><br><span class="mk-s">(page 25)</span>' : `page<br><span class="mk-l">${key}</span>`;

  // Every edge between two cells is a fold when the cells are neighbours in the strip, a cut when they are not, and an edge of the sheet when there is no cell.
  const at = (x, y) => CELLS.findIndex(c => c.x === x && c.y === y);
  const edgeKind = (i, side) => {
    const c = CELLS[i], j = at(c.x + (side === 'left' ? -W : side === 'right' ? W : 0), c.y + (side === 'top' ? -H : side === 'bottom' ? H : 0));
    return j < 0 ? 'edge' : Math.abs(j - i) === 1 ? 'fold' : 'cut';
  };

  function create(host, images) {
    // Pages printed upside down on the sheet (negative numbers in the layout) are drawn turned half a turn, as in the editor.
    // (Read when the guide opens: the page defines them after this script has loaded.)
    const turnedPages = new Set(((window.PREVIEW_SPIRAL || {}).turned || []).map(String));
    const chevron = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${chevron('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${chevron('M6 3l13 17L6 37')}</button></div>
      <div class="sx-steps"><span class="sx-count" aria-live="polite"></span><span class="sx-dots">${Array.from({ length: N + 1 }, (_, i) => `<button type="button" data-step="${i}" aria-label="${i ? 'Step ' + i : 'The flat sheet'}"></button>`).join('')}</span></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let disposed = false, frame = 0, w = 40;
    const els = CELLS.map((c, i) => {
      const e = document.createElement('div'); e.className = 'mk-cell';
      // The upper face (the back layout) is drawn as it is; the lower face is turned over, so its left and right edges swap places.
      const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edgeKind(i, mirrored ? { left: 'right', right: 'left' }[s] || s : s)}`).join(' ');
      const face = (key, cls, mirrored) => `<div class="mk-face ${cls} ${edges(mirrored)}"><div class="mk-label${turnedPages.has(String(key)) ? ' turned' : ''}" data-page="${key}">${label(key)}</div></div>`;
      e.innerHTML = face(c.up, 'a', false) + face(c.down, 'b', true);
      scene.append(e);
      return e;
    });
    images.fill(host);

    function size() {
      const Wd = stage.clientWidth || 600, Hd = stage.clientHeight || 500;
      w = Math.min(Wd * .9 / 4, Hd * .84 / 5 / (H / W) / Math.cos(TILT * PI / 180));
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', w * H / W + 'px');
      els.forEach(e => { e.style.cssText = `width:${w}px;height:${w * H / W}px;left:0;top:0;transform-origin:0 0`; });
    }
    // The sheet, face up as in the front layout: columns run the other way from the flat strip (turned over), and rows start at the top.
    const G = mul(move(0, -2 * H, 0), rotY(PI));
    function apply(poses, v) {
      const s = w / W;
      cam.style.transform = `rotateX(${TILT}deg) scale3d(${v.w},${v.w},${v.w}) translate(${(-v.cx * s).toFixed(1)}px,${(-v.cy * s).toFixed(1)}px)`;
      CELLS.forEach((c, i) => {
        const t = mul(G, mul(poses[i], move(c.x, c.y, 0)));
        t[12] *= s; t[13] *= s; t[14] *= s;
        els[i].style.transform = `matrix3d(${t.map(n => +n.toFixed(5)).join(',')})`;
      });
    }
    function render(P) {
      P = Math.max(0, Math.min(N, P));
      const n = Math.min(Math.floor(P + 1e-9), N - 1), f = P - n, S = STEPS[n], k = S.subs.length;
      const g = k === 1 ? ease(f) : steady(f), i = Math.min(k - 1, Math.floor(g * k));
      apply(posesAt(S.subs[i], g * k - i), through(S.path, g));
    }
    function buttons() {
      const step = Math.round(target);
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === N));
      host.dataset.step = step;
      host.querySelector('.sx-count').textContent = step ? `Step ${step} of ${N}` : 'The flat sheet';
      host.querySelectorAll('.sx-dots button').forEach(b => { if (+b.dataset.step === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    }
    let P = 0, target = 0, last = 0;
    function tick(now) {
      frame = 0;
      if (disposed) return;
      const dt = Math.max(0, Math.min(64, now - last)); last = now;
      const d = target - P, st = Math.max(0, Math.min(N - 1, d > 0 ? Math.floor(P + 1e-9) : Math.ceil(P - 1e-9) - 1));
      const speed = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1e3 : Math.min(3, Math.max(1, Math.abs(d))) / STEPS[st].ms;
      const mv = Math.min(Math.abs(d), speed * dt);
      P = Math.abs(d) - mv < 1e-6 ? target : P + Math.sign(d) * mv;
      render(P);
      if (P !== target) frame = requestAnimationFrame(tick);
    }
    function go(dir) { jump(Math.round(target) + dir); }
    function jump(step) {
      if (disposed) return;
      target = Math.max(0, Math.min(N, step));
      buttons();
      if (!frame && P !== target) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }
    size(); render(0); buttons();
    const observer = new ResizeObserver(() => { size(); render(P); });
    observer.observe(stage);
    host.querySelectorAll('.sx-nav').forEach(b => b.onclick = () => go(+b.dataset.dir));
    host.querySelectorAll('.sx-dots button').forEach(b => b.onclick = () => jump(+b.dataset.step));
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    const swiper = onSwipe(host.querySelector('.sx'), go);                       // swipe left for the next step, right for the one before
    return () => { swiper.off(); disposed = true; cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('keydown', keyboard); };
  }

  // ---- the dialog ----
  let dialog = null, dispose = null, opening = false;
  async function open() {
    if (dialog || opening) return;
    opening = true;
    const panels = (window.PREVIEW_SPIRAL || {}).pages || {};
    let images;
    try { images = await window.MakazeneGuideImages.render(Object.keys(panels), id => panels[id]); } finally { opening = false; }
    if (dialog) { images.free(); return; }
    const previous = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.id = 'zine-preview'; dialog.className = 'make make17';
    dialog.setAttribute('aria-label', 'How to make the zine');
    dialog.innerHTML = '<div class="zp-main"><section class="zine"><div class="zp-host"></div><div class="viewer-links"><button type="button">Close</button></div></section></div>';
    document.body.append(dialog);
    dialog.showModal();
    const disposeView = create(dialog.querySelector('.zp-host'), images);
    dispose = () => { disposeView(); images.free(); };
    dialog.querySelector('.viewer-links button').onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dispose(); dialog.remove(); dialog = null;
      (previous && document.contains(previous) ? previous : document.getElementById('menu-toggle'))?.focus({ preventScroll: true });
    });
  }
  window.openMake = open;

  document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'i' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (dialog) { if (!event.repeat) { event.preventDefault(); dialog.close(); } return; }
    if (event.repeat || event.target.isContentEditable || event.target.closest?.('input, textarea, select') ||
        document.querySelector('dialog[open], #instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open')) return;
    event.preventDefault();
    const panel = document.getElementById('menu-panel');
    if (panel && !panel.hidden) { panel.hidden = true; document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false'); }
    open();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('make-button');
    if (!button) return;
    const hint = document.createElement('kbd');
    hint.setAttribute('aria-hidden', 'true'); hint.textContent = 'I';
    button.setAttribute('aria-keyshortcuts', 'i'); button.append(hint);
  });
})();
