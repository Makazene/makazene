/* "Instructions how to make": an animated folding guide for the 16-page zine (maker 3). Menu → How to make it, or press I.
   An A4 sheet (landscape, the side with pages 9 and 2 in the middle of the lower row facing up) is cut with a T and folded in
   three stages. Every cell is a rigid sheet with two printed faces; a fold turns some cells 180° about a crease and lays them on top.
   Cells are numbered by the page printed on the side that starts face up; the other side holds the page numbers of the front print. */
(function () {
  'use strict';
  const RATIO = 842 - 20, RATIO_H = 595 - 20;              // printable A4 landscape, as in the PDF: 4 cells wide, 2 high
  const CELL = (RATIO / 4) / (RATIO_H / 2);                 // width / height of one page
  const GAP = 2;                                            // px between stacked layers of paper
  const TILT = 22;                                          // camera tilt, degrees

  // What is printed on each cell, as the page template shows it. Printed side A starts face up; side B is the other side.
  const sideA = [['7', '6', '5', '4'], ['8', '9', '2', '3']];
  const sideB = [['12', '16', '15', '14'], ['11', '1', '10', '13']];   // as printed, left to right when that side is turned to face you
  const label = n => n === '1' ? '<span class="mk-m">Front<br>cover</span>' : n === '10' ? '<span class="mk-m">Back<br>cover</span><br><span class="mk-s">(page 10)</span>' : `page<br><span class="mk-l">${n}</span>`;

  // Cells are numbered by the page on side A. Row 0 is printed rotated 180° on both sides, like the template.
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) cells.push({ id: sideA[r][c], c, r, a: sideA[r][c], b: sideB[r][3 - c], turned: r === 0 });
  const cell = id => cells.find(k => k.id === id);
  // Cut (separate) edges: the T cut between 9|2, 6|9 and 5|2.
  const CUT = new Set(['9|2', '6|9', '5|2']);
  const isCut = (p, q) => CUT.has(p + '|' + q) || CUT.has(q + '|' + p);

  // 4×4 matrices, column-major as CSS matrix3d wants them.
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const move = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const rotY = d => { const a = d * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), m = I(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  const rotX = d => { const a = d * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), m = I(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };

  // The folds (sheet units: w = one cell wide, h = one cell high, origin at the centre of the sheet, y down).
  // axis 'v' is the line x = at·w, 'h' the line y = at·h; side is which side of it the turning cells are on.
  const FOLDS = [
    { name: 'Fold the two outer flaps in', parts: [{ cells: ['4', '3'], axis: 'v', at: 1, side: 1 }, { cells: ['7', '8'], axis: 'v', at: -1, side: -1 }] },
    { name: 'Fold the top over the bottom', parts: [{ cells: ['7', '6', '5', '4'], axis: 'h', at: 0, side: -1 }] },
    { name: 'Fold the right half over the left', parts: [{ cells: ['5', '4', '3', '2'], axis: 'v', at: 0, side: 1 }] }
  ];
  // Camera after each step: shift of the sheet's centre (in cells) and zoom, so the folded paper stays in view.
  const VIEWS = [{ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }, { x: 0, y: -.5, z: 1.45 }, { x: .5, y: -.5, z: 1.85 }];

  function create(host) {
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step"><svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="M18 3 5 20l13 17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step"><svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="M6 3l13 17L6 37" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / CELL;
    const M = {};                                                // current (settled) matrix of each cell
    const els = {};

    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .92 / 4, H * .86 / 2 / (1 / CELL) / Math.cos(TILT * Math.PI / 180) / 1.05); h = w / CELL;
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }
    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const edge = (q, side) => q ? (isCut(k.id, q) ? 'cut' : 'fold') : 'edge';   // an outer edge of the sheet is a cut edge too
        const nb = { top: k.r > 0 ? sideA[k.r - 1][k.c] : null, bottom: k.r < 1 ? sideA[k.r + 1][k.c] : null, left: k.c > 0 ? sideA[k.r][k.c - 1] : null, right: k.c < 3 ? sideA[k.r][k.c + 1] : null };
        // Side B is turned over (rotateY 180°), so its left and right edges swap places.
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => {
          const from = mirrored ? { left: 'right', right: 'left' }[s] || s : s;
          return `e-${s}-${edge(nb[from])}`;
        }).join(' ');
        const faces = (n, cls, rot) => `<div class="mk-face ${cls} ${edges(cls === 'b')}"><div class="mk-label${rot ? ' turned' : ''}" data-page="${n}">${label(n)}</div></div>`;
        e.innerHTML = faces(k.a, 'a', k.turned) + faces(k.b, 'b', k.turned);
        e.setAttribute('data-page', k.id);
        els[k.id] = e; scene.append(e);
      }
    }
    // Place every cell: settled matrices, with the cells of the folds in `moving` turned by `deg` degrees about their creases.
    function place(moving, e) {
      for (const k of cells) {
        let m = M[k.id];
        const f = moving.find(p => p.cells.includes(k.id));
        if (f) {
          const deg = 180 * e, a = f.axis === 'v' ? rotY(-f.side * deg) : rotX(f.side * deg);
          const x = f.axis === 'v' ? f.at * w : 0, y = f.axis === 'h' ? f.at * h : 0;
          m = mul(move(x, y, f.hz), mul(a, mul(move(-x, -y, -f.hz), m)));
        }
        els[k.id].style.transform = `matrix3d(${m.map(v => +v.toFixed(4)).join(',')})`;
      }
    }
    const reset = () => { for (const k of cells) M[k.id] = move((k.c - 1.5) * w, (k.r - .5) * h, 0); };
    // Matrices depend on the cell size, so rebuild them from the folds done so far.
    function settle(upTo) {
      reset();
      for (let i = 0; i < upTo; i++) {
        const parts = prepare(FOLDS[i]);
        for (const p of parts) for (const id of p.cells) M[id] = mul(move(p.axis === 'v' ? p.at * w : 0, p.axis === 'h' ? p.at * h : 0, p.hz), mul(p.axis === 'v' ? rotY(-p.side * 180) : rotX(p.side * 180), mul(move(p.axis === 'v' ? -p.at * w : 0, p.axis === 'h' ? -p.at * h : 0, -p.hz), M[id])));
      }
    }
    // The turning edge sits just above the highest layer, so the folded cells land on top.
    function prepare(fold) {
      const top = Math.max(...cells.map(k => M[k.id][14]));
      return fold.parts.map(p => Object.assign({}, p, { hz: top + GAP }));
    }
    function camera(e, from, to) {
      const v = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e };
      cam.style.transform = `rotateX(${TILT}deg) scale3d(${v.z.toFixed(4)},${v.z.toFixed(4)},${v.z.toFixed(4)}) translate(${(v.x * w).toFixed(1)}px,${(v.y * h).toFixed(1)}px)`;
    }
    const ease = t => t * t * (3 - 2 * t);
    function go(dir) {
      const target = step + dir;
      if (busy || target < 0 || target > FOLDS.length) return Promise.resolve();
      busy = true;
      const i = dir > 0 ? step : target, fold = FOLDS[i];          // the fold that is being done or undone
      settle(i);
      const parts = prepare(fold), va = VIEWS[i], vb = VIEWS[i + 1];
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = 1700;
      return new Promise(resolve => {
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = reduce ? 1 : Math.min(1, (now - start) / dur), e = ease(dir > 0 ? t : 1 - t);
          place(parts, e); camera(e, va, vb);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => { step = target; busy = false; settle(step); place([], 0); camera(1, VIEWS[step], VIEWS[step]); text(); });
    }
    function text() {
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === FOLDS.length));
      host.dataset.step = step;
    }
    build(); size(); settle(0); place([], 0); camera(1, VIEWS[0], VIEWS[0]); text();
    const observer = new ResizeObserver(() => { if (!busy) { size(); settle(step); place([], 0); camera(1, VIEWS[step], VIEWS[step]); } });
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
    try { images = await window.MakazeneGuideImages.render([...new Set(cells.flatMap(c => [c.a, c.b]))], n => window.PREVIEW_SIXTEEN.pages[n]); } finally { opening = false; }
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
