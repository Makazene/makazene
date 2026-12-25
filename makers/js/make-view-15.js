/* "Instructions how to make" for the 16-page zine #3 (maker 15). Menu → Instructions how to make, or press I.
   One A3 sheet, landscape, 8 × 2 pages, printed on one side, cut with a slit along the middle line in columns 2–3 and 6–7.
   Steps: 1) mountain-fold along the middle line, so 11, 12, back, 14, 15, front, 1, 2 show; 2) push the slits in until they stand as two crosses
   joined by a stem, a ‡ seen from above, with 14 and 15 showing on the middle part (7 and 6 on its other side); 3) fold the middle of the stem so 14 touches 15,
   which lays one cross on the other as a six-pointed star; 4) fold the arms in, around the centre, onto the middle one, with the front cover on top.
   Every page is a rigid sheet. Each of the eight "blades" (two pages back to back) stands on a vertical axis; the sheet is described by where each
   page's segment lies in the plan view, and the poses follow from that. The path was checked numerically so that no two blades cross. */
(function () {
  'use strict';
  const CELL = 5 / 7;                       // page width / height
  const TILT = 24, TILT_CROSS = 50, EPS = .9;
  const ease = t => t * t * (3 - 2 * t);
  const RAD = Math.PI / 180;

  // Top row printed upside down (10 … 3), bottom row 11, 12, back, 14, 15, front, 1, 2.
  const GRID = [['10', '9', '8', '7', '6', '5', '4', '3'], ['11', '12', 'back', '14', '15', 'front', '1', '2']];
  const LABEL = { back: '<span class="mk-m">Back<br>cover</span>', front: '<span class="mk-m">Front<br>cover</span>' };
  const label = id => LABEL[id] || `page<br><span class="mk-l">${id}</span>`;
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) cells.push({ id: GRID[r][c], c, r });
  // Cut edges: the slits along the middle line in columns 2, 3, 6 and 7.
  const CUT = new Set(['12|9', 'back|8', 'front|5', '1|4']);
  const isCut = (p, q) => CUT.has(p + '|' + q) || CUT.has(q + '|' + p);

  // ---- 4×4 matrices, row-major ----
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

  // ---- the stages ----
  //  g    the middle-line fold of the top row (0 flat … π folded behind)
  //  phi  how far the slits are pushed in (0 flat … π/2 each lozenge closed into a cross)
  //  om   the stem fold: the right half swings over the left about the middle of the stem (0 … π)
  //  d    how far the arms spread to the star (0 cross … 1 six-pointed star)
  //  s    the arms folding in (0 star … 1 booklet)
  //  beta how far the sheet has been stood up on its bottom edge (degrees); yaw its turn about the vertical (degrees)
  const STAGES = [
    { g: 0, phi: 0, om: 0, d: 0, s: 0, beta: 0, yaw: 0, lay: 0 },
    { g: Math.PI, phi: 0, om: 0, d: 0, s: 0, beta: 0, yaw: 0, lay: 0 },
    { g: Math.PI, phi: Math.PI / 2, om: 0, d: 0, s: 0, beta: 90, yaw: -28, lay: 0 },
    { g: Math.PI, phi: Math.PI / 2, om: Math.PI, d: 1, s: 0, beta: 90, yaw: -45, lay: 0 },
    { g: Math.PI, phi: Math.PI / 2, om: Math.PI, d: 1, s: 1, beta: 90, yaw: 0, lay: 1 }
  ];
  // Layer offsets (in units of EPS) along each page's own normal: 0 flat; 1, 2 the folded strip and the crosses (bottom row pages
  // in front, top row behind); 3 the star (the two crosses and the two layers of the stem told apart); 4 the finished booklet.
  // KAPPA: +1 where the page runs outwards from the centre, -1 where it runs back in.
  const KAPPA = { 11: -1, 10: -1, 14: 1, 7: 1, 15: -1, 6: -1, 2: 1, 3: 1, 12: 1, back: -1, 9: 1, 8: -1, front: 1, 1: -1, 5: 1, 4: -1 };
  const BOTTOM = new Set(GRID[1]);
  // From the top of the finished booklet: front, 1 … 5, 6, 15, 14, 7, 8 … 11, 12, back
  const STACK = ['front', '1', '2', '3', '4', '5', '6', '15', '14', '7', '8', '9', '10', '11', '12', 'back'];
  const SHIFT3 = { 15: 1, 6: 1, 14: -1, 7: -1, front: -2, 1: -2, 12: 2, back: 2 };    // star: along the arm's normal
  function offsets(stage, id) {
    if (stage === 0) return 0;
    const base = (BOTTOM.has(id) ? .5 : -.5);
    if (stage <= 2) return base * EPS;
    if (stage === 3) return (base + KAPPA[id] * (SHIFT3[id] || 0)) * EPS;
    return KAPPA[id] * (7.5 - STACK.indexOf(id)) * EPS;
  }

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
      const e = ease(t);
      for (const k of Object.keys(A)) o[k] = A[k] + (B[k] - A[k]) * e;
      if (from === 3) o.lay = ease(Math.min(1, Math.max(0, (e - .62) / .38)));   // the finished booklet lies down, front cover up
      o.from = from; o.to = to; o.e = e; return o;
    };

    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const nb = { top: k.r === 1 ? GRID[0][k.c] : null, bottom: k.r === 0 ? GRID[1][k.c] : null, left: k.c > 0 ? GRID[k.r][k.c - 1] : null, right: k.c < 7 ? GRID[k.r][k.c + 1] : null };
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
      w = Math.min(W * .86 / 8, H * .8 * CELL / 2); h = w / CELL;
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }

    // Plan view (X to the right, Z towards the viewer when the sheet is flat). Every page is a segment that starts at S and runs in direction psi
    // (its left edge first, as printed); its printed side faces the left-hand normal of that direction.
    const u = a => [Math.cos(a), Math.sin(a)];
    function plan(p) {
      const P = {}, put = (id, S, psi) => { P[id] = { S, psi }; };
      if (p.from < 2) {
        // The slits are pushed in: each lozenge is four sides of length w with half-angle phi at its ends.
        const c = Math.cos(p.phi), s = Math.sin(p.phi);
        const P1 = [-w - 2 * w * c, 0], P4 = [w, 0], P5 = [w + 2 * w * c, 0];
        put('11', [P1[0] - w, 0], 0); put('10', [P1[0] - w, 0], 0);
        put('12', P1, p.phi); put('back', [P1[0] + w * c, w * s], -p.phi);
        put('9', P1, -p.phi); put('8', [P1[0] + w * c, -w * s], p.phi);
        put('14', [-w, 0], 0); put('7', [-w, 0], 0);
        put('15', [0, 0], 0); put('6', [0, 0], 0);
        put('front', P4, p.phi); put('1', [P4[0] + w * c, w * s], -p.phi);
        put('5', P4, -p.phi); put('4', [P4[0] + w * c, -w * s], p.phi);
        put('2', P5, 0); put('3', P5, 0);
        return P;
      }
      // Cross, star and booklet: eight blades (A, B1 …) around two centres C1 (left) and C2 (right, swings over about the stem's middle).
      const om = p.om, d = p.d, s = p.s;
      const C1 = [-w, 0], C2 = [w * Math.cos(om), w * Math.sin(om)];
      const at = (C, b) => { const v = u(b); return [C[0] + w * v[0], C[1] + w * v[1]]; };
      const bA = Math.PI + Math.PI / 3 * d + 2 * Math.PI / 3 * s, bB1 = Math.PI / 2 + Math.PI / 2 * d + Math.PI * s, bB2 = -Math.PI / 2 + Math.PI / 6 * d + Math.PI / 3 * s, bD = 0;
      const bE = Math.PI + om, bH = om - Math.PI / 3 * d - 2 * Math.PI / 3 * s, bB3 = Math.PI / 2 + om - Math.PI / 2 * d - Math.PI * s, bB4 = -Math.PI / 2 + om - Math.PI / 6 * d - Math.PI / 3 * s;
      for (const id of ['11', '10']) put(id, at(C1, bA), bA + Math.PI);
      for (const id of ['14', '7']) put(id, C1, bD);
      for (const id of ['15', '6']) put(id, at(C2, bE), bE + Math.PI);
      for (const id of ['2', '3']) put(id, C2, bH);
      put('12', C1, bB1); put('back', at(C1, bB1), bB1 + Math.PI);
      put('9', C1, bB2); put('8', at(C1, bB2), bB2 + Math.PI);
      put('front', C2, bB3); put('1', at(C2, bB3), bB3 + Math.PI);
      put('5', C2, bB4); put('4', at(C2, bB4), bB4 + Math.PI);
      return P;
    }
    // Stand the sheet up on its bottom edge: the top edge of the sheet moves up, out of the screen.
    const stand = beta => about([0, h, 0], [1, 0, 0], -beta);
    const turn = p => about([-w / 2, h, 0], [0, 0, 1], p.yaw);
    const poseOf = (k, p, pl) => {
      const { S, psi } = pl[k.id];
      const lam = offsets(p.from, k.id) * (1 - p.e) + offsets(p.to, k.id) * p.e;
      const n = [-Math.sin(psi), Math.cos(psi)], cs = Math.cos(psi), sn = Math.sin(psi);
      const R = [cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, 0, 0, 0, 1];
      const x0 = (k.c - 4) * w, cx = (k.c - 3.5) * w, cy = (k.r - .5) * h;
      const flat = mul(about([0, 0, 0], [1, 0, 0], k.r === 0 ? p.g * 180 / Math.PI : 0), move(cx, cy, 0));
      return mul(move(S[0] + n[0] * lam, 0, S[1] + n[1] * lam), mul(R, mul(move(-x0, 0, 0), flat)));
    };
    function draw(p) {
      const G = stand(p.beta), Y = turn(p), pts = [];
      // The same offsets as the last frame of the booklet give the direction the front cover finally faces; lay it down to face the viewer.
      const fin = { ...STAGES[4], from: 4, to: 4, e: 1 }, plF = plan(fin);
      const kFront = cells.find(c => c.id === 'front');
      const mf = mul(turn(fin), mul(stand(fin.beta), poseOf(kFront, fin, plF)));
      const Lay = about([-w / 2, h, 0], [1, 0, 0], p.lay * 90 * (mf[6] >= 0 ? 1 : -1));
      const pl = plan(p);
      for (const k of cells) {
        const P = mul(Lay, mul(Y, mul(G, poseOf(k, p, pl))));
        els[k.id].style.transform = css(P);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(P, [sx * w, sy * h, 0]));
      }
      // keep the paper in view: centre on it and zoom in as it shrinks
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), bx = Math.max(...xs) - Math.min(...xs), by = Math.max(...ys) - Math.min(...ys);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const zoom0 = Math.min(2.2, Math.max(1, Math.min((stage.clientWidth * .8) / Math.max(bx, 1), (stage.clientHeight * .72) / Math.max(by, 1))));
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
    const DURATIONS = [1500, 2200, 2800, 3000];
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
    const PANEL = { 10: 'page1', 9: 'page2', 8: 'page3', 7: 'page4', 6: 'page5', 5: 'page6', 4: 'page7', 3: 'page8', 11: 'page9', 12: 'page10', back: 'page11', 14: 'page12', 15: 'page13', front: 'page14', 1: 'page15', 2: 'page16' };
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
