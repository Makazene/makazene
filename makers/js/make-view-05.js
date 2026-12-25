/* "Instructions how to make" for the 32-Page Zine (maker 5). Menu → Instructions how to make, or press I.
   One A3 sheet, portrait, a 4 × 4 grid of pages on each side. The guide starts with the reverse side up (the right-hand layout of the editor:
   -16 -15 -14 -13 / 9 10 11 12 / -8 -7 -6 -5 / 1 2 3 4); the other side of the paper carries the front layout
   (20 -19 -18 -back / 21 22 23 -25 / -29 -27 -26 -24 / -28 30 31 front).
   Cuts: three slits across three pages each, between the rows of the reverse side: 16|9 15|10 14|11 (from the left edge), 10|7 11|6 12|5 (from the right edge)
   and 8|1 7|2 6|3 (from the left edge). What is left is one strip of 16 pages, 1 2 3 … 16 on this side and back 18 19 … 31 front on the other, joined by the
   vertical creases and by three horizontal ones (4|5, 8|9, 12|13).
   Folds: 1) the right column over the third; 2) the left column over the second; 3) a mountain fold between the two stacks, the left one goes behind;
   4) turn it over (about the horizontal axis): front, 24, 25, back show; 5) the front cover row behind the 24 row; 6) the 24 row (with the front row behind it)
   over the 25 row; 7) the back cover row behind the stack, while the booklet turns by 180° so that the front cover is the right way up.
   Every page is a rigid sheet. The result reads front, 1|2, 3|4 … 15|16, back, 18|19 … 30|31, as in the preview. */
(function () {
  'use strict';
  const RATIO = (842 - 20) / (1191 - 20);                     // width / height of one page: A3 portrait, 4 × 4
  const TILT = 24;
  const ease = t => t * t * (3 - 2 * t);

  // The reverse side, as seen from the back, and the front side that lies behind it (mirrored: the cell in column c has the front cell of column 3 − c behind it).
  const REV = [['16', '15', '14', '13'], ['9', '10', '11', '12'], ['8', '7', '6', '5'], ['1', '2', '3', '4']];
  const REV_TURNED = [1, 0, 1, 0];                            // rows printed upside down
  const FRONT = [['20', '19', '18', 'back'], ['21', '22', '23', '25'], ['29', '27', '26', '24'], ['28', '30', '31', 'front']];
  const FRONT_TURNED = [[0, 1, 1, 1], [0, 0, 0, 1], [1, 1, 1, 1], [1, 0, 0, 0]];
  // the editor's dropzones: front side page1 … page16 in the order of FRONT (row 3 runs right to left in the template), reverse side page17 … page32
  const PANEL = {};
  ['20', '19', '18', 'back', '21', '22', '23', '25', '24', '26', '27', '29', '28', '30', '31', 'front'].forEach((id, i) => PANEL[id] = 'page' + (i + 1));
  REV.flat().forEach((id, i) => PANEL[id] = 'page' + (17 + i));

  const label = id => id === 'front' ? '<span class="mk-m">Front<br>cover</span>' : id === 'back' ? '<span class="mk-m">Back<br>cover</span>' : `page<br><span class="mk-l">${id}</span>`;
  const cells = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) cells.push({ id: REV[r][c], front: FRONT[r][3 - c], turnedFront: FRONT_TURNED[r][3 - c], c, r });
  const byId = {}; cells.forEach(k => byId[k.id] = k);
  const row = r => REV[r].slice();
  // The creases between the rows are cut everywhere except at one cell per line: 4|5 (column 4), 8|9 (column 1), 12|13 (column 4).
  const HINGE = [3, 0, 3];                                    // column of the uncut edge below row r (r = 0 … 2)
  const joined = (a, b) => a.c === b.c ? HINGE[Math.min(a.r, b.r)] === a.c : true;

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

  // ---- the steps (sheet units: origin at the centre of the sheet, x right, y down, z towards the viewer) ----
  // A fold turns a group of pages by 180° about the line x = at (axis 'v') or y = at (axis 'h'), in cell widths / heights of the sheet as it lies flat or as it
  // was turned over. side: which side of the line the turning pages are on; up: +1 they land on top (towards the viewer), −1 they land behind.
  const COL = c => cells.filter(k => k.c === c).map(k => k.id);
  const OPS = [
    { type: 'fold', cells: COL(3), axis: 'v', at: 1, side: 1, up: 1, ms: 1600 },                           // the right column over the third
    { type: 'fold', cells: COL(0), axis: 'v', at: -1, side: -1, up: 1, ms: 1600 },                         // the left column over the second
    { type: 'fold', cells: [...COL(0), ...COL(1)], axis: 'v', at: 0, side: -1, up: -1, ms: 1900 },         // mountain fold: the left stack goes behind
    { type: 'turn', ms: 1900 },                                                                           // turned over about the horizontal axis
    { type: 'fold', cells: row(3), axis: 'h', at: -1, side: -1, up: -1, ms: 1700 },                        // the front cover row behind the 24 row
    { type: 'fold', cells: [...row(2), ...row(3)], axis: 'h', at: 0, side: -1, up: 1, ms: 2000 },          // the 24 row (with the front row) over the 25 row
    { type: 'fold', cells: row(0), axis: 'h', at: 1, side: 1, up: -1, spin: true, ms: 3000 }               // the back cover row behind the stack, while the booklet turns by 180° in its plane
  ];
  const STEPS = OPS.length + 1;

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / RATIO, G = 1.2;
    const els = {};

    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const at = (r, c) => r >= 0 && r < 4 && c >= 0 && c < 4 ? byId[REV[r][c]] : null;
        const nb = { top: at(k.r - 1, k.c), bottom: at(k.r + 1, k.c), left: at(k.r, k.c - 1), right: at(k.r, k.c + 1) };
        const edge = q => q ? (joined(k, q) ? 'fold' : 'cut') : 'edge';
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edge(nb[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s])}`).join(' ');
        // the other side of the paper is turned over about its vertical axis: behind the cell in column c lies the front cell of column 3 − c
        e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label${REV_TURNED[k.r] ? ' turned' : ''}" data-page="${k.id}">${label(k.id)}</div></div>` +
          `<div class="mk-face b ${edges(true)}"><div class="mk-label${k.turnedFront ? ' turned' : ''}" data-page="${k.front}">${label(k.front)}</div></div>`;
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .86 / 4, H * .8 * RATIO / 4); h = w / RATIO; G = Math.max(1, w * .012);
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }

    // ---- poses ----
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
    const centre = (M, ids) => { const ps = (ids || cells.map(k => k.id)).map(id => byId[id]).map(k => apply(M[k.id], [0, 0, 0])); const m = a => (Math.max(...a) + Math.min(...a)) / 2; return [m(ps.map(p => p[0])), m(ps.map(p => p[1])), m(ps.map(p => p[2]))]; };
    // pose of every page `e` (0 … 1) of the way through step i, starting from the poses M
    function through(op, M, e) {
      const out = Object.assign({}, M);
      if (op.type === 'fold') {
        const R = turnMatrix(op, lineZ(M, op), 180 * e);
        for (const id of op.cells) out[id] = mul(R, M[id]);
        if (op.spin) {                                           // the booklet turns about its own centre while the last row folds
          const c = centre(M, cells.map(k => k.id).filter(id => !op.cells.includes(id))), Rz = about([c[0], c[1], 0], [0, 0, 1], 180 * e);
          for (const k of cells) out[k.id] = mul(Rz, out[k.id]);
        }
      } else {
        const c = centre(M), R = about([0, 0, c[2]], [1, 0, 0], 180 * e);
        for (const k of cells) out[k.id] = mul(R, M[k.id]);
      }
      return out;
    }
    const settled = [];                                         // settled[i]: the poses before step i
    function settle(i) {
      if (settled[i] && settled[i].w === w) return settled[i].M;
      const M = i === 0 ? flat() : through(OPS[i - 1], settle(i - 1), 1);
      settled[i] = { w, M }; return M;
    }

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
    // the last step also lays the booklet flat, so that the cover is seen from above
    const tiltAt = (s, t) => s === STEPS - 2 ? TILT * (1 - ease(t)) : s === STEPS - 1 ? 0 : TILT;
    // state of a step (t = 0), or a point between step s and s + 1
    const show = (s, t) => draw(through(OPS[s], settle(s), ease(t)), tiltAt(s, t));
    const still = () => draw(settle(step), tiltAt(step, 0));
    function go(dir) {
      const target = step + dir;
      if (busy || target < 0 || target >= STEPS) return Promise.resolve();
      busy = true;
      const from = dir > 0 ? step : target, dur = OPS[from].ms;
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
    let images;
    try { images = await window.MakazeneGuideImages.render(Object.keys(PANEL), id => PANEL[id]); } finally { opening = false; }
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
