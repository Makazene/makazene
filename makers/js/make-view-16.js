/* "Instructions how to make" for the doubling zine (maker 16). Menu → Instructions how to make, or press I.
   One A4 sheet, landscape, 4 × 4 cells of 70 × 50 mm, uncut. Poster 3 is printed on the side that starts face up; the pieces of the
   other side are as in the PDF (as seen when the sheet is turned over about its short edge): D2 | C2 over (A back, B front) over C1 | D1.
   1) The poster side shows. 2) Crease along the middle line (parallel to the short edge) and unfold. 3) Fold the left and right quarters
   in to the middle, side by side: poster 2 shows. 4) Fold the top and bottom quarters in to the middle: poster 1 shows. 5) Fold the left
   edge over to the right edge: the front cover shows.
   Cells are rigid sheets with two faces; a fold turns the cells on one side of a crease through 180° about it and lays them on top. */
(function () {
  'use strict';
  const CELL = 70 / 50;                                    // width / height of one cell
  const GAP = 2;                                           // px between stacked layers of paper
  const TILT = 22;                                         // camera tilt, degrees
  const COLS = 4, ROWS = 4;

  // What is on each face of the cell in column c, row r (counted from the top left of the poster side): a piece of one of the five panels.
  const third = (i, n) => [i / n, (i + 1) / n];
  function faceA(c, r) { return { p: 'p3', u: third(c, 4), v: third(r, 4) }; }
  function faceB(c, r) {
    if (c === 0) return { p: 'p2', u: [0, .5], v: third(r, 4) };                  // D1
    if (c === 3) return { p: 'p2', u: [.5, 1], v: third(r, 4) };                // D2
    if (r === 0 || r === 3)                                                                               // C2 (top of poster 1) and C1 (bottom), upside down
      return { p: 'p1', u: c === 1 ? [0, .5] : [.5, 1], v: r === 0 ? [0, .5] : [.5, 1], turned: true };
    return c === 1 ? { p: 'front', u: [0, 1], v: third(r - 1, 2) } : { p: 'back', u: [0, 1], v: third(r - 1, 2) };
  }
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ id: c + '' + r, c, r, a: faceA(c, r), b: faceB(c, r) });

  // 4×4 matrices, column-major as CSS matrix3d wants them.
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const move = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const rotY = d => { const a = d * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), m = I(); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  const rotX = d => { const a = d * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), m = I(); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };

  // The folds (sheet units: w = one cell wide, h = one cell high, origin at the centre of the sheet, y down).
  // axis 'v' is the line x = at·w, 'h' the line y = at·h; side is which side of it the turning cells are on.
  // pick(x, y) chooses the turning cells by where their centres lie when the fold is made (in cell widths and heights from the sheet's centre).
  const FOLDS = [
    { crease: true, parts: [{ pick: (x, y) => x > 0, axis: 'v', at: 0, side: 1 }] },
    { parts: [{ pick: (x, y) => x < -1, axis: 'v', at: -1, side: -1 }, { pick: (x, y) => x > 1, axis: 'v', at: 1, side: 1 }] },
    { parts: [{ pick: (x, y) => y < -1, axis: 'h', at: -1, side: -1 }, { pick: (x, y) => y > 1, axis: 'h', at: 1, side: 1 }] },
    { parts: [{ pick: (x, y) => x < 0, axis: 'v', at: 0, side: -1 }] }
  ];
  // Camera after each step: shift of the sheet's centre (in cells) and zoom, so the folded paper stays in view.
  const VIEWS = [{ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 1.1 }, { x: 0, y: 0, z: 1.85 }, { x: -.5, y: 0, z: 1.85 }];

  // A panel with no picture yet is drawn as a blank page carrying its name once, across the middle, so that the folded pieces
  // show a single label across the page that is on show.
  const NAME = { front: 'Front cover', back: 'Back cover', p1: 'Poster 1', p2: 'Poster 2', p3: 'Poster 3' };
  const RATIO = { front: .7, back: .7, p1: 1.4, p2: .7, p3: 1.4 };
  function nameImage(p) {
    const h = 600, w = Math.round(h * RATIO[p]), c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.font = `bold ${Math.round(Math.min(h / 9, w / 6.5))}px sans-serif`;
    x.fillStyle = '#c00'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(NAME[p], w / 2, h / 2);
    return c.toDataURL();
  }
  function create(host, given) {
    const urls = { ...given };
    for (const p of Object.keys(NAME)) if (!urls[p]) urls[p] = nameImage(p);
    const chevron = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${chevron('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${chevron('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / CELL;
    const M = {};                                                // current (settled) matrix of each cell
    const els = {};

    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .9 / COLS, H * .84 * CELL / ROWS / Math.cos(TILT * Math.PI / 180)); h = w / CELL;
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      // Cells are a hair taller than they are, so that no pale seam shows where two of them meet: downwards, and for the top row upwards
      // (its top edge is the one that is folded in to meet the bottom row's bottom edge in the middle).
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h + .8}px;left:${-w / 2}px;top:${-h / 2 - (k.r === 0 ? .8 : 0)}px`;
    }
    // A face shows its piece of the picture (or of the page's name, until the panel has a picture).
    function face(f, cls, edges) {
      const fw = f.u[1] - f.u[0], fh = f.v[1] - f.v[0];
      const inner = `<div class="mk-label" style="width:100%;height:100%;background-image:url(${urls[f.p]});background-repeat:no-repeat;background-size:${100 / fw}% ${100 / fh}%;background-position:${fw === 1 ? 0 : f.u[0] / (1 - fw) * 100}% ${fh === 1 ? 0 : f.v[0] / (1 - fh) * 100}%${f.turned ? ';transform:rotate(180deg)' : ''}"></div>`;
      return `<div class="mk-face ${cls} ${edges}">${inner}</div>`;
    }
    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        // every line between cells is a fold mark; the outer edges are the edge of the sheet
        const has = { top: k.r > 0, bottom: k.r < ROWS - 1, left: k.c > 0, right: k.c < COLS - 1 };
        // Side B is turned over (rotateY 180°), so its left and right edges swap places.
        // No line across the middle of the sheet (between rows 2 and 3: it is never folded), and none where the top and bottom edges of
        // the sheet are folded in to meet in the middle of the pages (the reverse of the top row's top edge and of the bottom row's bottom edge).
        const kind = (s, mirrored) => {
          if ((s === 'bottom' && k.r === 1) || (s === 'top' && k.r === 2)) return 'gone';
          if (mirrored && ((s === 'top' && k.r === 0) || (s === 'bottom' && k.r === ROWS - 1))) return 'gone';
          return has[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s] ? 'fold' : 'edge';
        };
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${kind(s, mirrored)}`).join(' ');
        e.innerHTML = face(k.a, 'a', edges(false)) + face(k.b, 'b', edges(true));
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
    const reset = () => { for (const k of cells) M[k.id] = move((k.c - (COLS - 1) / 2) * w, (k.r - (ROWS - 1) / 2) * h, 0); };
    // The turning edge sits just above the highest layer, so the folded cells land on top. The cells that turn are the ones
    // whose centres are on the chosen side when the fold is made.
    function prepare(fold) {
      const top = Math.max(...cells.map(k => M[k.id][14]));
      return fold.parts.map(p => Object.assign({}, p, { hz: top + GAP, cells: cells.filter(k => p.pick(M[k.id][12] / w, M[k.id][13] / h)).map(k => k.id) }));
    }
    // Matrices depend on the cell size, so rebuild them from the folds done so far. (A crease is folded and unfolded again, so it changes nothing.)
    function settle(upTo) {
      reset();
      for (let i = 0; i < upTo; i++) {
        if (FOLDS[i].crease) continue;
        for (const p of prepare(FOLDS[i])) for (const id of p.cells) M[id] = mul(move(p.axis === 'v' ? p.at * w : 0, p.axis === 'h' ? p.at * h : 0, p.hz), mul(p.axis === 'v' ? rotY(-p.side * 180) : rotX(p.side * 180), mul(move(p.axis === 'v' ? -p.at * w : 0, p.axis === 'h' ? -p.at * h : 0, -p.hz), M[id])));
      }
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
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, dur = fold.crease ? 2600 : 1900;
      return new Promise(resolve => {
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = reduce ? 1 : Math.min(1, (now - start) / dur), s = dir > 0 ? t : 1 - t;
          // a crease: folded over and back again; the other folds ease the whole way
          const e = fold.crease ? ease(1 - Math.abs(2 * s - 1)) : ease(s);
          place(parts, e); camera(ease(s), va, vb);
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
  const PANELS = { front: 'page1', back: 'page2', p1: 'page3', p2: 'page4', p3: 'page5' };
  let dialog = null, dispose = null, opening = false;
  async function open() {
    if (dialog || opening) return;
    opening = true;
    let images;
    try { images = await window.MakazeneGuideImages.render(Object.keys(PANELS), id => PANELS[id]); } finally { opening = false; }
    if (dialog) { images.free(); return; }
    const previous = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.id = 'zine-preview'; dialog.className = 'make make16';
    dialog.setAttribute('aria-label', 'How to make the zine');
    dialog.innerHTML = '<div class="zp-main"><section class="zine"><div class="zp-host"></div><div class="viewer-links"><button type="button">Close</button></div></section></div>';
    document.body.append(dialog);
    dialog.showModal();
    const disposeView = create(dialog.querySelector('.zp-host'), images.urls);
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
