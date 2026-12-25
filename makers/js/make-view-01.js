/* "Instructions how to make" for the 8 Page Wonder (maker 1). Menu → How to make it, or press I.
   One A4 sheet, landscape, 4 × 2 pages, printed on one side, cut with a slit between front|5 and 1|4 (the two middle columns, along the
   middle line). Steps: 1) mountain-fold along the middle line so back, front, 1, 2 show; 2) push the ends together and stand the pages up
   into a cross of four arms (front|1, 2|3, 4|5, 6|back; each arm is two pages back to back); 3) fold the arms onto each other
   into the booklet with the front cover showing.
   Every page is a rigid sheet; hinge angles are interpolated and each sheet's pose follows from the hinges (forward kinematics).
   The cross closes exactly (checked numerically when it was designed); the last step is a free-hand collapse. */
(function () {
  'use strict';
  // page width / height: A4 portrait pages by default; a page can set window.MAKE_PAGE_RATIO (the landscape wonder uses 7:5)
  const CELL = window.MAKE_PAGE_RATIO || (842 - 20) / 4 / ((595 - 20) / 2);
  const TILT = 24, TILT_CROSS = 50, EPS = .8;
  const ease = t => t * t * (3 - 2 * t);

  // page ids by (column, row): the bottom row reads back, front, 1, 2; the top row (printed upside down) reads 6, 5, 4, 3.
  const GRID = [['6', '5', '4', '3'], ['back', 'front', '1', '2']];
  const LABEL = { back: '<span class="mk-m">Back<br>cover</span>', front: '<span class="mk-m">Front<br>cover</span>' };
  const label = id => LABEL[id] || `page<br><span class="mk-l">${id}</span>`;
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) cells.push({ id: GRID[r][c], c, r });
  // Cut edges: front|5 and 1|4 (the slit along the middle line in the two middle columns).
  const CUT = new Set(['front|5', '1|4']);
  const isCut = (p, q) => CUT.has(p + '|' + q) || CUT.has(q + '|' + p);

  // ---- 4×4 matrices, row-major; rotation about a line ----
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j]; return o; };
  const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z, 0, 0, 0, 1];
  function rot(axis, deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [x, y, z] = axis, t = 1 - c;
    return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, 0, t * x * y + s * z, t * y * y + c, t * y * z - s * x, 0, t * x * z - s * y, t * y * z + s * x, t * z * z + c, 0, 0, 0, 0, 1];
  }
  const about = (p, axis, deg) => mul(move(...p), mul(rot(axis, deg), move(-p[0], -p[1], -p[2])));
  const apply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  const css = m => `matrix3d(${[0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15].map(i => +m[i].toFixed(4)).join(',')})`;

  // ---- the stages: hinge angles a…h (degrees) and how far the stand-up has gone (beta) ----
  //  a back|front  b front|1  c 1|2  d 6|5  e 5|4  f 4|3  g back/6 (middle line, left)  h 2/3 (middle line, right; not needed: 2 follows 1)
  // Mountain fold along the middle line: g = 180. The cross: a = m, b = e = 2m, c = d = f = −m with m = 90 closes exactly.
  // yaw: the whole model is turned about the cross's vertical axis (15° off the straight-on view while it is a cross).
  // f1, f2, f3: the three final folds (front|1 onto 2|3, then onto 4|5, then onto 6|back), each swinging 90° about that axis.
  const STAGES = [
    { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 0, beta: 0, yaw: 0, f1: 0, f2: 0, f3: 0, lay: 0 },
    { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, g: 180, beta: 0, yaw: 0, f1: 0, f2: 0, f3: 0, lay: 0 },
    { a: 90, b: 180, c: -90, d: -90, e: 180, f: -90, g: 180, beta: 90, yaw: -15, f1: 0, f2: 0, f3: 0, lay: 0 },
    { a: 90, b: 180, c: -90, d: -90, e: 180, f: -90, g: 180, beta: 90, yaw: -90, f1: 1, f2: 1, f3: 1, lay: 1 }
  ];
  // Which way each page's printed side faces and how far it is lifted off the others: 0 flat; 1 row folded behind; 2 cross; 3 booklet.
  // In the booklet the leaves stack front|1, 2|3, 4|5, 6|back from the viewer.
  const HEIGHT = { front: 7, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1, back: 0 };
  const lift = (id, stage, sg) => stage <= 2 ? EPS * (stage === 0 ? 0 : 1) : EPS * sg[id] * HEIGHT[id];
  const ARM_FOLDS = { front: [1, 1, 1], 1: [1, 1, 1], 2: [0, 1, 1], 3: [0, 1, 1], 4: [0, 0, 1], 5: [0, 0, 1], 6: [0, 0, 0], back: [0, 0, 0] };

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / CELL;
    const els = {};
    const params = (from, to, t) => {
      const A = STAGES[from], B = STAGES[to], o = {};
      // the last step is three folds one after the other; the others ease as a whole
      const e = from === 2 ? t : ease(t);   // step 3 runs at constant speed, so the folds follow each other without pauses
      for (const k of Object.keys(A)) o[k] = A[k] + (B[k] - A[k]) * e;
      if (from === 2) {
        const sub = i => Math.min(1, Math.max(0, e * 3 - (i - 1)));
        o.f1 = sub(1) * (B.f1 - A.f1); o.f2 = sub(2) * (B.f2 - A.f2); o.f3 = sub(3) * (B.f3 - A.f3);
        o.yaw = A.yaw + (B.yaw - A.yaw) * o.f3;
        o.lay = ease(Math.min(1, Math.max(0, (e - .7) / .3)));   // the finished booklet lies down, front cover up
      }
      o.liftFrom = from; o.liftTo = to; o.prog = from === 2 ? Math.min(1, e * 5) : e; return o;
    };

    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const nb = { top: k.r === 1 ? GRID[0][k.c] : null, bottom: k.r === 0 ? GRID[1][k.c] : null, left: k.c > 0 ? GRID[k.r][k.c - 1] : null, right: k.c < 3 ? GRID[k.r][k.c + 1] : null };
        const edge = q => q ? (isCut(k.id, q) ? 'cut' : 'fold') : 'edge';
        // The blank side is turned over (rotateY 180°), so its left and right edges swap places.
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edge(nb[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s])}`).join(' ');
        const printed = `<div class="mk-face a ${edges(false)}"><div class="mk-label${k.r === 0 ? ' turned' : ''}" data-page="${k.id}">${label(k.id)}</div></div>`;
        const blank = `<div class="mk-face b ${edges(true)}"></div>`;
        e.innerHTML = printed + blank;
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .86 / 4, H * .8 * CELL / 2); h = w / CELL;
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }
    // Poses of the eight pages for hinge angles p, from the front cover (which stays put) outwards.
    function poses(p) {
      const V = (k, deg) => about([k * w, 0, 0], [0, 1, 0], deg), H = deg => about([0, 0, 0], [1, 0, 0], deg);
      const M = {};
      M.front = I();
      M.back = V(-1, p.a);
      M['6'] = mul(M.back, H(p.g));
      M['5'] = mul(M['6'], V(-1, p.d));
      M['4'] = mul(M['5'], V(0, p.e));
      M['3'] = mul(M['4'], V(1, p.f));
      M['1'] = mul(M.front, V(0, p.b));
      M['2'] = mul(M['1'], V(1, p.c));
      return M;
    }
    // Stand the sheet up on its bottom edge: the top edge of the sheet moves up, out of the screen.
    const stand = beta => about([0, h, 0], [1, 0, 0], -beta);

    // pose of a page: lay out the sheet, stand it up, then swing it about the cross's vertical axis
    const turn = (p, id) => {
      const f = ARM_FOLDS[id];
      return about([-w, h, 0], [0, 0, 1], p.yaw - 90 * (f[0] * p.f1 + f[1] * p.f2 + f[2] * p.f3));
    };
    function draw(p) {
      const M = poses(p), G = stand(p.beta), pts = [], cell = {};
      for (const k of cells) cell[k.id] = k;
      // which way each page's own normal points in the finished booklet: all pages are stacked along the front cover's normal
      const fin = params(2, 3, 1), Mf = poses(fin), Gf = stand(fin.beta), zdir = {};
      for (const k of cells) { const m = mul(turn(fin, k.id), mul(Gf, Mf[k.id])); zdir[k.id] = [m[2], m[6], m[10]]; }
      const sg = {};
      for (const k of cells) sg[k.id] = zdir[k.id][0] * zdir.front[0] + zdir[k.id][1] * zdir.front[1] + zdir[k.id][2] * zdir.front[2] >= 0 ? 1 : -1;
      // lying down: tip the standing booklet about a horizontal line so the front cover faces the viewer
      const Lay = about([-w, h, 0], [1, 0, 0], p.lay * 90 * (zdir.front[1] >= 0 ? 1 : -1));
      for (const k of cells) {
        const cx = (k.c - 1.5) * w, cy = (k.r - .5) * h;
        const off = lift(k.id, p.liftFrom, sg) * (1 - p.prog) + lift(k.id, p.liftTo, sg) * p.prog;
        const P = mul(Lay, mul(turn(p, k.id), mul(G, mul(M[k.id], move(cx, cy, off)))));
        els[k.id].style.transform = css(P);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(P, [sx * w, sy * h, 0]));
      }
      // keep the paper in view: centre on it and zoom in as it shrinks
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), bx = Math.max(...xs) - Math.min(...xs), by = Math.max(...ys) - Math.min(...ys);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const zoom0 = Math.min(2.2, Math.max(1, Math.min((stage.clientWidth * .8) / Math.max(bx, 1), (stage.clientHeight * .72) / Math.max(by, 1))));
      // Fit by measuring where the pages really land on screen (tilt and perspective included), so nothing is clipped.
      const tilt = ((TILT + (TILT_CROSS - TILT) * p.beta / 90) * (1 - p.lay)).toFixed(2);
      const place = (z, dx, dy) => { cam.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotateX(${tilt}deg) scale3d(${z.toFixed(4)},${z.toFixed(4)},${z.toFixed(4)}) translate(${(-cx).toFixed(1)}px,${(-cy).toFixed(1)}px)`; };
      const measure = () => {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const k of cells) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      place(zoom0, 0, 0);
      let m = measure();
      const zoom = Math.min(2.4, Math.max(.3, zoom0 * Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1))));
      place(zoom, 0, 0);
      m = measure();
      place(zoom, sr.left + sr.width / 2 - m.x, sr.top + sr.height / 2 - m.y);
    }
        const DURATIONS = [1200, 2100, 2600];
    function go(dir) {
      const target = step + dir;
      if (busy || target < 0 || target >= STAGES.length) return Promise.resolve();
      busy = true;
      const from = dir > 0 ? step : target, to = from + 1, dur = DURATIONS[from];
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise(resolve => {
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = reduce ? 1 : Math.min(1, (now - start) / dur);
          draw(params(from, to, dir > 0 ? t : 1 - t));
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => { step = target; busy = false; text(); });
    }
    function text() {
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === STAGES.length - 1));
      host.dataset.step = step;
    }
    const still = () => draw(params(step, Math.min(step + 1, STAGES.length - 1), 0));
    build(); size(); still(); text();
    const observer = new ResizeObserver(() => { if (!busy) { size(); still(); } });
    observer.observe(stage);
    host.querySelectorAll('.sx-nav').forEach(b => b.onclick = () => go(+b.dataset.dir));
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    return () => { disposed = true; observer.disconnect(); document.removeEventListener('keydown', keyboard); };
  }

  // ---- the dialog ----
  let dialog = null, dispose = null, opening = false;
  async function open() {
    if (dialog || opening) return;
    opening = true;
    const PANEL = { front: 'page6', 1: 'page7', 2: 'page8', 3: 'page4', 4: 'page3', 5: 'page2', 6: 'page1', back: 'page5' };   // as in Menu → Preview
    let images;
    try { images = await window.MakazeneGuideImages.render(cells.map(c => c.id), id => PANEL[id]); } finally { opening = false; }
    if (dialog) { images.free(); return; }
    const previous = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.id = 'zine-preview'; dialog.className = 'make';
    dialog.setAttribute('aria-label', 'How to make the zine');
    dialog.innerHTML = '<div class="zp-main"><section class="zine"><div class="zp-host"></div><div class="viewer-links"><button type="button">Close</button></div></section></div>';
    document.body.append(dialog);
    dialog.showModal();
    const host = dialog.querySelector('.zp-host');
    const disposeView = create(host);
    images.fill(host);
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
