/* "Instructions how to make" for the 16-Page Zine #2 (maker 4). Menu → Instructions how to make, or press I.
   One A4 sheet, portrait, 4 × 4 pages (the editor's layout), printed on both sides: the pages on one side, the hidden poster on the other.
   Cuts: back|2, 14|11, 2|11, 3|10, 3|6, 10|7. Folds: 1) the flaps 2+3 and 11+10 over 1+4 and 12+9; 2) the top row (front, back, 14, 13)
   back behind; 3) the bottom row (5 6 7 8) back behind; 4) the bottom half over the top, which leaves 5 6 7 8 on top; 5) as in the
   8 Page Wonder: the middle of that strip is closed to a cross; 6) the cross is closed into the booklet, front cover on top.
   Every page is a rigid sheet. The flat folds turn groups of pages about lines; the cross follows from the hinge angles (forward
   kinematics from the flat stack), the same cross as the 8 Page Wonder with the two spine stacks (5 4 3 2 1 front and 8 9 10 11 12 13)
   standing in for its two pairs of pages. */
(function () {
  'use strict';
  const RATIO = (595 - 20) / (842 - 20);                      // width / height of one page: A4 portrait, 4 × 4
  const TILT = 24, TILT_CROSS = 50;
  const ease = t => t * t * (3 - 2 * t);

  const GRID = [['front', 'back', '14', '13'], ['1', '2', '11', '12'], ['4', '3', '10', '9'], ['5', '6', '7', '8']];
  const TURNED = [true, false, true, false];                  // rows printed upside down
  const label = id => id === 'front' ? '<span class="mk-m">Front<br>cover</span>' : id === 'back' ? '<span class="mk-m">Back<br>cover</span>' : `page<br><span class="mk-l">${id}</span>`;
  const cells = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) cells.push({ id: GRID[r][c], c, r });
  const CUT = new Set(['back|2', '14|11', '2|11', '3|10', '3|6', '10|7']);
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

  // ---- the flat folds (sheet units: origin at the centre of the sheet, x right, y down, z towards the viewer) ----
  // axis 'v' is the line x = at, 'h' the line y = at (in cell widths / heights); side: which side of the line the turning pages are on;
  // up: +1 they land on top (towards the viewer), −1 they land behind.
  const FOLDS = [
    [{ cells: ['2', '3'], axis: 'v', at: -1, side: 1, up: 1 }, { cells: ['11', '10'], axis: 'v', at: 1, side: -1, up: 1 }],
    [{ cells: ['front', 'back', '14', '13'], axis: 'h', at: -1, side: -1, up: -1 }],
    [{ cells: ['5', '6', '7', '8'], axis: 'h', at: 1, side: 1, up: -1 }],
    [{ cells: ['4', '3', '9', '10', '5', '6', '7', '8'], axis: 'h', at: 0, side: 1, up: 1 }]
  ];
  // Spine stacks and the arms of the cross (see the header): which of the three closing folds turns each page.
  const BLOCK0 = ['5', '4', '3', '2', '1', 'front'], BLOCK3 = ['8', '9', '10', '11', '12', '13'];
  const ARM = {};
  BLOCK0.forEach(i => ARM[i] = [1, 1, 1]); ['6', '7'].forEach(i => ARM[i] = [0, 1, 1]); BLOCK3.forEach(i => ARM[i] = [0, 0, 1]); ['back', '14'].forEach(i => ARM[i] = [0, 0, 0]);
  // hinge angles of the cross, degrees: a 5|6, b 6|7 (mountain), c 7|8, d front|back, e back|14 (valley), f 14|13
  const REF = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, beta: 0, yaw: 0, f1: 0, f2: 0, f3: 0, lay: 0 };
  // where each hinge axis lies, in thicknesses G from the plane it starts in (fitted so that the closed stack comes out in reading order with the
  // hinges still closed: a thick hinge leaves the edges a thickness or two apart)
  const AX = { a: 1, b: -1, c: 1, d: -1, e: 1, f: -1 };
  const CROSS = { a: 90, b: 180, c: -90, d: 90, e: -180, f: 90, beta: 90, yaw: -15, f1: 0, f2: 0, f3: 0, lay: 0 };

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / RATIO, G = 1.2;
    const els = {};
    const STEPS = FOLDS.length + 3;                              // flat, four folds, cross, booklet

    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const nb = { top: k.r > 0 ? GRID[k.r - 1][k.c] : null, bottom: k.r < 3 ? GRID[k.r + 1][k.c] : null, left: k.c > 0 ? GRID[k.r][k.c - 1] : null, right: k.c < 3 ? GRID[k.r][k.c + 1] : null };
        const edge = q => q ? (isCut(k.id, q) ? 'cut' : 'fold') : 'edge';
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edge(nb[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s])}`).join(' ');
        // the poster is on the other side: turned over about its vertical axis, the page in column c shows the poster's column 3 − c
        const tile = `${3 - k.c},${k.r}`;
        e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label${TURNED[k.r] ? ' turned' : ''}" data-page="${k.id}">${label(k.id)}</div></div>` +
          `<div class="mk-face b ${edges(true)}"><div class="mk-label" data-page="Q" data-tile="${tile}"><span class="mk-s">poster</span></div></div>`;
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .86 / 4, H * .8 * RATIO / 4); h = w / RATIO; G = Math.max(1, w * .012);
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }

    // ---- flat phase ----
    const flat = () => { const M = {}; for (const k of cells) M[k.id] = move((k.c - 1.5) * w, (k.r - 1.5) * h, 0); return M; };
    // the turning line sits just above (or below) the pages the group lands on, so it ends up on top (or behind)
    function lineZ(M, f) {
      const x = f.at * w, y = f.at * h, dest = [];
      for (const id of f.cells) {
        const gx = M[id][3], gy = M[id][7], mx = f.axis === 'v' ? 2 * x - gx : gx, my = f.axis === 'h' ? 2 * y - gy : gy;
        for (const k of cells) if (!f.cells.includes(k.id) && Math.abs(M[k.id][3] - mx) < w * .5 && Math.abs(M[k.id][7] - my) < h * .5) dest.push(M[k.id][11]);
      }
      if (!dest.length) return 0;
      return f.up > 0 ? Math.max(...dest) + G : Math.min(...dest) - G;
    }
    function turnMatrix(f, hz, deg) {
      if (f.axis === 'v') return about([f.at * w, 0, hz], [0, 1, 0], -f.up * f.side * deg);
      return about([0, f.at * h, hz], [1, 0, 0], f.up * f.side * deg);
    }
    function settle(upTo) {
      const M = flat();
      for (let i = 0; i < upTo; i++) {
        const parts = FOLDS[i].map(f => ({ f, hz: lineZ(M, f) }));
        for (const p of parts) { const R = turnMatrix(p.f, p.hz, 180); for (const id of p.f.cells) M[id] = mul(R, M[id]); }
      }
      return M;
    }
    function foldPoses(i, e) {
      const M = settle(i), out = Object.assign({}, M);
      const parts = FOLDS[i].map(f => ({ f, hz: lineZ(M, f) }));
      for (const p of parts) { const R = turnMatrix(p.f, p.hz, 180 * e); for (const id of p.f.cells) out[id] = mul(R, M[id]); }
      return out;
    }

    // ---- the cross and the booklet ----
    // reference: the folded stack, standing on the sheet's lower edge region (y from 0 to h) and centred in depth
    function reference() {
      const M = settle(FOLDS.length), zs = cells.map(k => M[k.id][11]), zc = (Math.max(...zs) + Math.min(...zs)) / 2;
      const T = move(0, h, -zc), out = {};
      for (const k of cells) out[k.id] = mul(T, M[k.id]);
      return out;
    }
    const stand = beta => about([0, h, 0], [1, 0, 0], -beta);
    // The closing swings: each turns the arms on its side by 90° about the hinge that joins them to the next arm, so the hinges stay closed.
    // Then the whole cross turns by yaw about its axis (hinge 5 | 6).
    function swings(p, R) {
      const zt = R['6'][11], zb = R.back[11], V = (x, z, d) => about([x, 0, z], [0, 1, 0], d), z = k => (/[def]/.test(k) ? zb : zt) + AX[k] * G;
      const Aa = V(-w, z('a'), p.a), Ad = V(-w, z('d'), p.d), Ae = V(0, z('e'), p.e), Ab = V(0, z('b'), p.b);
      const P = [[-w, 0, z('a')], apply(Ab, [w, 0, z('c')]), apply(mul(Aa, mul(Ad, Ae)), [w, 0, z('f')])];
      const C = {}; for (const k of cells) C[k.id] = I();
      [p.f1, p.f2, p.f3].forEach((f, j) => {
        const Q = about(P[j], [0, 1, 0], 90 * f);
        for (const k of cells) if (ARM[k.id][j]) C[k.id] = mul(Q, C[k.id]);
      });
      const Y = about([-w, 0, z('a')], [0, 1, 0], -p.yaw), out = {};
      for (const k of cells) out[k.id] = mul(Y, C[k.id]);
      return out;
    }
    function articulated(p, R) {
      const zt = R['6'][11], zb = R.back[11], V = (x, z, d) => about([x, 0, z], [0, 1, 0], d), z = k => (/[def]/.test(k) ? zb : zt) + AX[k] * G;
      const Aa = V(-w, z('a'), p.a), Ab = V(0, z('b'), p.b), Ac = V(w, z('c'), p.c), Ad = V(-w, z('d'), p.d), Ae = V(0, z('e'), p.e), Af = V(w, z('f'), p.f);
      const chain = {};
      BLOCK0.forEach(i => chain[i] = Aa);
      chain['6'] = I(); chain['7'] = Ab;
      ['8', '9', '10', '11', '12'].forEach(i => chain[i] = mul(Ab, Ac));
      chain.back = mul(Aa, Ad); chain['14'] = mul(chain.back, Ae); chain['13'] = mul(chain['14'], Af);
      const M = {};
      for (const k of cells) M[k.id] = mul(chain[k.id], R[k.id]);
      return M;
    }
    let yawFinal = null;
    function finalYaw(R) {
      if (yawFinal !== null && yawFinal.w === w) return yawFinal.v;
      const p = Object.assign({}, CROSS, { yaw: 0, f1: 1, f2: 1, f3: 1 }), M = articulated(p, R), m = mul(stand(p.beta), mul(swings(p, R).front, M.front));
      const phi = Math.atan2(m[6], m[2]) * 180 / Math.PI;
      let best = null;
      for (let k = -4; k <= 4; k++) { const y = 90 - phi + 180 * k; if (best === null || Math.abs(y + 180) < Math.abs(best + 180)) best = y; }
      yawFinal = { w, v: best }; return best;
    }
    const finalParams = R => Object.assign({}, CROSS, { yaw: finalYaw(R), f1: 1, f2: 1, f3: 1, lay: 1 });
    // The arms meet only to within the thickness of a stack, so the finished booklet is tidied: every page slides to sit exactly above
    // the next, in reading order, with the cover on top.
    const ORDER = ['front', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', 'back'];
    function crossPoses(p, R) {
      const M = articulated(p, R), G0 = stand(p.beta), fin = finalParams(R), Mf = articulated(fin, R), S = swings(p, R), Sf = swings(fin, R);
      const F = {};
      for (const k of cells) F[k.id] = mul(stand(fin.beta), mul(Sf[k.id], Mf[k.id]));
      const mf = F.front, nrm = [mf[2], mf[6], mf[10]], base = apply(mf, [0, 0, 0]);
      const Lay = about([-w, h, 0], [1, 0, 0], p.lay * 90 * (mf[6] >= 0 ? 1 : -1));
      const out = {};
      for (const k of cells) {
        const pos = apply(F[k.id], [0, 0, 0]), i = ORDER.indexOf(k.id), lam = p.f3;
        const d = [0, 1, 2].map(a => lam * (base[a] - nrm[a] * 2 * G * i - pos[a]));
        out[k.id] = mul(Lay, mul(move(...d), mul(G0, mul(S[k.id], M[k.id]))));
      }
      return out;
    }
    const paramsBetween = (A, B, t, closing) => {
      const o = {};
      for (const k of Object.keys(A)) o[k] = A[k] + (B[k] - A[k]) * (closing ? t : ease(t));
      if (closing) {
        const sub = i => Math.min(1, Math.max(0, t * 3 - (i - 1)));
        o.f1 = sub(1); o.f2 = sub(2); o.f3 = sub(3);
        o.yaw = A.yaw + (B.yaw - A.yaw) * o.f3;
        o.lay = ease(Math.min(1, Math.max(0, (t - .7) / .3)));
      }
      return o;
    };

    // ---- drawing ----
    function draw(M, tilt) {
      const pts = [];
      for (const k of cells) {
        els[k.id].style.transform = css(M[k.id]);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(M[k.id], [sx * w, sy * h, 0]));
      }
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), bx = Math.max(...xs) - Math.min(...xs), by = Math.max(...ys) - Math.min(...ys);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const zoom0 = Math.min(2.6, Math.max(.8, Math.min((stage.clientWidth * .8) / Math.max(bx, 1), (stage.clientHeight * .72) / Math.max(by, 1))));
      const place = (z, dx, dy) => { cam.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotateX(${tilt.toFixed(2)}deg) scale3d(${z.toFixed(4)},${z.toFixed(4)},${z.toFixed(4)}) translate(${(-cx).toFixed(1)}px,${(-cy).toFixed(1)}px)`; };
      const measure = () => {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const k of cells) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      place(zoom0, 0, 0);
      let m = measure();
      const zoom = Math.min(2.6, Math.max(.3, zoom0 * Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1))));
      place(zoom, 0, 0);
      m = measure();
      place(zoom, sr.left + sr.width / 2 - m.x, sr.top + sr.height / 2 - m.y);
    }
    // state of a step (t = 0) or a point between step s and s+1
    function show(s, t) {
      if (s < FOLDS.length) return draw(foldPoses(s, ease(t)), TILT);
      const R = reference();
      if (s === FOLDS.length) {                                    // folded stack → cross
        const p = paramsBetween(REF, CROSS, t, false);
        return draw(crossPoses(p, R), TILT + (TILT_CROSS - TILT) * p.beta / 90);
      }
      const fin = finalParams(R), p = paramsBetween(CROSS, fin, t, true);
      draw(crossPoses(p, R), (TILT + (TILT_CROSS - TILT) * p.beta / 90) * (1 - p.lay));
    }
    const still = () => {
      if (step === 0) show(0, 0);
      else if (step <= FOLDS.length) show(step - 1, 1);
      else if (step === FOLDS.length + 1) show(FOLDS.length, 1);
      else show(FOLDS.length + 1, 1);
    };
    const DURATIONS = [1600, 1600, 1600, 2000, 2200, 3400];
    function go(dir) {
      const target = step + dir;
      if (busy || target < 0 || target >= STEPS) return Promise.resolve();
      busy = true;
      const from = dir > 0 ? step : target, dur = DURATIONS[from];
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise(resolve => {
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = reduce ? 1 : Math.min(1, (now - start) / dur);
          show(from, dir > 0 ? t : 1 - t);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => { step = target; busy = false; text(); still(); });
    }
    function text() {
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === STEPS - 1));
      host.dataset.step = step;
    }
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
    // panels as in the editor: front, back, 14, 13 / 1, 2, 11, 12 / 4, 3, 10, 9 / 5, 6, 7, 8 are page1 … page16; the poster is page0
    const PANEL = {}; cells.forEach((c, i) => PANEL[c.id] = 'page' + (i + 1)); PANEL.Q = 'page0';
    let images;
    try { images = await window.MakazeneGuideImages.render([...cells.map(c => c.id), 'Q'], id => PANEL[id]); } finally { opening = false; }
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
    // the poster is printed on the sheet's other side, 4 × 4 tiles, one on the back of each page
    host.querySelectorAll('.mk-label[data-tile].has-img').forEach(l => {
      const img = l.querySelector('img'), [tc, tr] = l.dataset.tile.split(',').map(Number);
      l.style.position = 'relative'; l.style.overflow = 'hidden';
      img.style.cssText = `position:absolute;max-width:none;width:400%;height:400%;left:${-100 * tc}%;top:${-100 * tr}%`;
    });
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
