/* "Instructions how to make" for the foldable rhombicuboctahedra (makers 7 and 8). Menu → Instructions how to make, or press I.
   The page defines window.PREVIEW_SOLID.net (every square's cell; the same net as Menu → Preview) and window.MAKE_SOLID.flaps (glue flaps:
   the cell and edge each hangs from). Every hinge folds 45° away from the printed side. Steps: 1) every flap 45° inwards; 2) the belt of eight
   squares curls into a ring; 3) the square that carries the top, then the top; 4) the other three squares above the belt; 5) the square that carries the
   bottom, then the bottom; 6) the other three squares below the belt.
   Every square and flap is a rigid sheet; each pose follows from the hinge angles of its parents (forward kinematics). */
(function () {
  'use strict';
  const EPS = .7;
  const ease = t => t * t * (3 - 2 * t);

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

  // ---- the net, from the page. Cells are (column, row), rows growing downwards; the sheet's x runs right, y down, z towards the viewer.
  const ANGLE = 45;
  const NETDEF = () => window.PREVIEW_SOLID.net;
  const FLAPS = () => window.MAKE_SOLID.flaps;
  const DIRS = { right: [1, 0], left: [-1, 0], top: [0, -1], bottom: [0, 1] };
  const ATT = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' };
  // the phase in which a hinge into a square of this row folds: belt row 2 → 2; the square that carries the top (or the bottom) and the top
  // (bottom) itself, one after the other, in 3 (5); the other squares above the belt in 4, below it in 6
  const PHASE = { 2: 2, 1: 4, 0: 3, 3: 6, 4: 5 };
  // The camera in each phase: yaw (turn about the vertical; + shows the left side) and pitch (negative looks down from above, positive up from below).
  const CAMS = [{ yaw: 0, pitch: -12 }, { yaw: 150, pitch: -35 }, { yaw: 35, pitch: -35 }, { yaw: 25, pitch: -50 }, { yaw: 15, pitch: -60 }, { yaw: 30, pitch: 40 }, { yaw: 20, pitch: 60 }];
  const DURATIONS = [1800, 1800, 1800, 1600, 1800, 1600];
  const STEPS = DURATIONS.length + 1;
  const COLS = 8, ROWS = 5;
  const label = id => `page<br><span class="mk-l">${+id.replace('page', '') + 1}</span>`;

  // The flap outline (attached side first), as percentages of the cell, turned to sit on the side `att`.
  function flapPoints(att, mirror) {
    const base = [[0, 0], [100, 0], [95, 15], [5, 15]];      // attached along the top
    const turn = { top: p => p, right: p => [100 - p[1], p[0]], bottom: p => [100 - p[0], 100 - p[1]], left: p => [p[1], 100 - p[0]] }[att];
    return base.map(turn).map(p => (mirror ? [100 - p[0], p[1]] : p).join(',')).join(' ');
  }
  function attachLine(att) { return { top: [0, 0, 100, 0], right: [100, 0, 100, 100], bottom: [0, 100, 100, 100], left: [0, 0, 0, 100] }[att]; }

  // The tree of squares and flaps: each has its cell, parent, hinge line (in units of s) and phase.
  function buildTree() {
    const net = NETDEF(), ids = Object.keys(net), at = new Map(ids.map(id => [net[id].at.join(), id]));
    const nodes = [], seen = new Set([ids[0]]);
    nodes.push({ id: ids[0], c: net[ids[0]].at[0], r: net[ids[0]].at[1], turned: !!net[ids[0]].turned });
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      for (const [dc, dr] of Object.values(DIRS)) {
        const next = at.get([n.c + dc, n.r + dr].join());
        if (next === undefined || seen.has(next)) continue;
        seen.add(next);
        const c = n.c + dc, r = n.r + dr;
        nodes.push({ id: next, c, r, turned: !!net[next].turned, parent: n.id, dc, dr, phase: PHASE[r] });
      }
    }
    // the square carrying the top (bottom) folds first, in the first half of its phase; the top (bottom) follows in the second half
    for (const n of nodes) if (n.r === 0 || n.r === ROWS - 1) {
      const key = nodes.find(m => m.id === n.parent);
      key.phase = n.phase; key.sub = [0, .5]; n.sub = [.5, 1];
    }
    for (const f of FLAPS()) {
      const parent = at.get(f.at.join()), [dc, dr] = DIRS[f.edge];
      nodes.push({ id: 'flap' + f.at.join('_') + f.edge, c: f.at[0] + dc, r: f.at[1] + dr, flap: true, att: ATT[f.edge], parent, dc, dr, phase: 1 });
    }
    return nodes;
  }

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    const NODES = buildTree(), cellSet = new Set(Object.values(NETDEF()).map(n => n.at.join()));
    const flapEdges = new Set(FLAPS().map(f => f.at.join() + f.edge));
    let step = 0, busy = false, disposed = false, s = 100;
    const els = {};

    function build() {
      for (const k of NODES) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        if (k.flap) {
          const shape = mirror => {
            const [x1, y1, x2, y2] = attachLine(k.att);
            const ax1 = mirror ? 100 - x1 : x1, ax2 = mirror ? 100 - x2 : x2;
            return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><polygon points="${flapPoints(k.att, mirror)}" fill="${mirror ? '#d6d2c8' : '#b4b4b4'}" stroke="#333" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line x1="${ax1}" y1="${y1}" x2="${ax2}" y2="${y2}" stroke="#ddd" stroke-width="2" vector-effect="non-scaling-stroke"/><line x1="${ax1}" y1="${y1}" x2="${ax2}" y2="${y2}" stroke="#8d887c" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>`;
          };
          e.innerHTML = `<div class="mk-flapface">${shape(false)}</div><div class="mk-flapface b">${shape(true)}</div>`;
        } else {
          // a side is a fold line where a square or a flap is attached, a plain cut edge otherwise
          const fold = side => { const [dc, dr] = DIRS[side]; return cellSet.has([k.c + dc, k.r + dr].join()) || flapEdges.has([k.c, k.r].join() + side); };
          const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(side => {
            const real = mirrored ? ({ left: 'right', right: 'left' }[side] || side) : side;
            return `e-${side}-${fold(real) ? 'fold' : 'edge'}`;
          }).join(' ');
          e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label${k.turned ? ' turned' : ''}" data-page="${k.id}">${label(k.id)}</div></div><div class="mk-face b ${edges(true)}"></div>`;
        }
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      s = Math.min(W * .9 / COLS, H * .8 / ROWS);
      stage.style.setProperty('--cw', s + 'px'); stage.style.setProperty('--ch', s + 'px');
      for (const k of NODES) els[k.id].style.cssText = `width:${s}px;height:${s}px;left:${-s / 2}px;top:${-s / 2}px`;
    }
    const centre = k => [(k.c - (COLS - 1) / 2) * s, (k.r - (ROWS - 1) / 2) * s];
    // Pose of every sheet when `at` steps have been done (a fraction in between is a fold in progress).
    function poses(at) {
      const M = {}, byId = Object.fromEntries(NODES.map(k => [k.id, k]));
      const get = id => {
        if (M[id]) return M[id];
        const k = byId[id];
        if (!k.parent) return M[id] = I();
        let p = Math.min(1, Math.max(0, at - (k.phase - 1)));
        if (k.sub) p = Math.min(1, Math.max(0, (p - k.sub[0]) / (k.sub[1] - k.sub[0])));
        const par = byId[k.parent];
        // the hinge is the shared edge; the child turns away from the viewer
        const line = k.dc ? about([((par.c + k.c) / 2 - (COLS - 1) / 2) * s, 0, 0], [0, 1, 0], k.dc * ANGLE * p)
                          : about([0, ((par.r + k.r) / 2 - (ROWS - 1) / 2) * s, 0], [1, 0, 0], -k.dr * ANGLE * p);
        return M[id] = mul(get(k.parent), line);
      };
      NODES.forEach(k => get(k.id));
      return M;
    }
    const camAt = at => {
      const i = Math.min(CAMS.length - 2, Math.max(0, Math.floor(at))), f = Math.min(1, Math.max(0, at - i)), A = CAMS[i], B = CAMS[i + 1];
      return { yaw: A.yaw + (B.yaw - A.yaw) * f, pitch: A.pitch + (B.pitch - A.pitch) * f };
    };

    function draw(at) {
      const M = poses(at), pose = (m, k) => { const [x, y] = centre(k); return mul(m, move(x, y, 0)); };
      // flaps are nudged towards the middle of the finished solid, so they do not fight the square they lie against
      const Mf = poses(STEPS - 1), fin = {};
      let cx = 0, cy = 0, cz = 0, count = 0;
      for (const k of NODES) { const P = pose(Mf[k.id], k); fin[k.id] = P; if (!k.flap) { const c = apply(P, [0, 0, 0]); cx += c[0]; cy += c[1]; cz += c[2]; count++; } }
      cx /= count; cy /= count; cz /= count;
      const pts = [];
      for (const k of NODES) {
        let off = 0;
        if (k.flap) { const P = fin[k.id], c = apply(P, [0, 0, 0]), n = [P[2], P[6], P[10]]; off = ((cx - c[0]) * n[0] + (cy - c[1]) * n[1] + (cz - c[2]) * n[2] >= 0 ? 1 : -1) * EPS; }
        const [x, y] = centre(k);
        const P = mul(M[k.id], move(x, y, off));
        els[k.id].style.transform = css(P);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(P, [sx * s, sy * s, 0]));
      }
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
      const c = camAt(at);
      const place = (z, dx, dy) => { cam.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotateX(${c.pitch.toFixed(2)}deg) rotateY(${c.yaw.toFixed(2)}deg) scale3d(${z.toFixed(4)},${z.toFixed(4)},${z.toFixed(4)}) translate(${(-mx).toFixed(1)}px,${(-my).toFixed(1)}px)`; };
      // fit by measuring where the pages really land on screen (turn, tilt and perspective included), so nothing is clipped
      const measure = () => {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const k of NODES) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      place(1, 0, 0);
      let m = measure();
      const zoom = Math.min(2.4, Math.max(.3, Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1))));
      stage.style.perspective = Math.max(2800, 24 * s * zoom).toFixed(0) + 'px';
      place(zoom, 0, 0);
      m = measure();
      place(zoom, sr.left + sr.width / 2 - m.x, sr.top + sr.height / 2 - m.y);
    }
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
          draw(from + ease(dir > 0 ? t : 1 - t));
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => { step = target; busy = false; text(); });
    }
    function text() {
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === STEPS - 1));
      host.dataset.step = step;
    }
    const still = () => draw(step);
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
    try { images = await window.MakazeneGuideImages.render(Object.keys(window.PREVIEW_SOLID.net), id => id); } finally { opening = false; }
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
