/* "Instructions how to make" for the foldable cube (maker 6). Menu → Instructions how to make, or press I.
   The printed net (2 in the middle of the row 1 2 3 4, 5 above 2, 6 below 3, seven glue flaps) is folded away from the printed side:
   1) every flap 90° inwards; 2) 5 up from the edge 2|5; 3) 1 round to meet 5; 4) 3 to meet 5; 5) 4 to close the back; 6) 6 as the last face.
   Every face and flap is a rigid sheet; each pose follows from the hinge angles of its parents (forward kinematics). The camera turns to
   the face that matters in each step. */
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

  // ---- the net. Lengths in face sizes s; the sheet's x runs right, y down, z towards the viewer; face 2 is at the origin's right (col 1, row 1).
  // Every fold turns the child away from the viewer (the printed side ends up outside). hinge: v = vertical line x = at, h = horizontal line y = at.
  // step: which phase folds it (1 = the flaps, 2 = 5, 3 = 1, 4 = 3, 5 = 4, 6 = 6).
  const NET = [
    { id: '2', cx: -.5, cy: 0 },
    { id: '5', cx: -.5, cy: -1, parent: '2', v: 0, at: -.5, deg: 90, step: 2, h: 1 },
    { id: '1', cx: -1.5, cy: 0, parent: '2', at: -1, deg: -90, step: 3 },
    { id: '3', cx: .5, cy: 0, parent: '2', at: 0, deg: 90, step: 4 },
    { id: '4', cx: 1.5, cy: 0, parent: '3', at: 1, deg: 90, step: 5 },
    { id: '6', cx: .5, cy: 1, parent: '3', at: .5, deg: -90, step: 6, h: 1 },
    // glue flaps, each hung from the edge named by `att` (the side of the flap that is attached)
    { id: 'f2b', cx: -.5, cy: 1, parent: '2', at: .5, deg: -90, step: 1, h: 1, att: 'top' },
    { id: 'f1l', cx: -2.5, cy: 0, parent: '1', at: -2, deg: -90, step: 1, att: 'right' },
    { id: 'f4t', cx: 1.5, cy: -1, parent: '4', at: -.5, deg: 90, step: 1, h: 1, att: 'bottom' },
    { id: 'f4b', cx: 1.5, cy: 1, parent: '4', at: .5, deg: -90, step: 1, h: 1, att: 'top' },
    { id: 'f5l', cx: -1.5, cy: -1, parent: '5', at: -1, deg: -90, step: 1, att: 'right' },
    { id: 'f5r', cx: .5, cy: -1, parent: '5', at: 0, deg: 90, step: 1, att: 'left' },
    { id: 'f6b', cx: .5, cy: 2, parent: '6', at: 1.5, deg: -90, step: 1, h: 1, att: 'top' }
  ];
  const FACES = ['1', '2', '3', '4', '5', '6'];
  // Neighbours of each face (a fold line where there is a face or a flap, a plain cut edge otherwise).
  const FOLD = { 2: ['top', 'bottom', 'left', 'right'], 1: ['right', 'left'], 3: ['left', 'right', 'bottom'], 4: ['left', 'top', 'bottom'], 5: ['bottom', 'left', 'right'], 6: ['top', 'bottom'] };
  // The camera in each phase: yaw (turn about the vertical; + shows the left side) and pitch (negative looks down on the top, positive up at the bottom). Phase j is the state after step j.
  const CAMS = [{ yaw: 0, pitch: -12 }, { yaw: 150, pitch: -35 }, { yaw: 25, pitch: -38 }, { yaw: 45, pitch: -25 }, { yaw: -45, pitch: -25 }, { yaw: 155, pitch: -25 }, { yaw: 35, pitch: 35 }];
  const DURATIONS = [1800, 1500, 1500, 1500, 1500, 1500];
  const STEPS = DURATIONS.length + 1;
  const label = id => `page<br><span class="mk-l">${id}</span>`;

  // The flap outline (attached side first), as percentages of the cell, turned to sit on the side `att`.
  function flapPoints(att, mirror) {
    const base = [[0, 0], [100, 0], [95, 15], [5, 15]];      // attached along the top
    const turn = { top: p => p, right: p => [100 - p[1], p[0]], bottom: p => [100 - p[0], 100 - p[1]], left: p => [p[1], 100 - p[0]] }[att];
    return base.map(turn).map(p => (mirror ? [100 - p[0], p[1]] : p).join(',')).join(' ');
  }
  function attachLine(att) { return { top: [0, 0, 100, 0], right: [100, 0, 100, 100], bottom: [0, 100, 100, 100], left: [0, 0, 0, 100] }[att]; }

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, s = 100;
    const els = {};

    function build() {
      for (const k of NET) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        if (k.att) {
          const shape = mirror => {
            const [x1, y1, x2, y2] = attachLine(k.att).map(v => mirror ? v : v);
            const ax1 = mirror ? 100 - x1 : x1, ax2 = mirror ? 100 - x2 : x2;
            return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><polygon points="${flapPoints(k.att, mirror)}" fill="${mirror ? '#d6d2c8' : '#b4b4b4'}" stroke="#333" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line x1="${ax1}" y1="${y1}" x2="${ax2}" y2="${y2}" stroke="#ddd" stroke-width="2" vector-effect="non-scaling-stroke"/><line x1="${ax1}" y1="${y1}" x2="${ax2}" y2="${y2}" stroke="#8d887c" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>`;
          };
          e.innerHTML = `<div class="mk-flapface">${shape(false)}</div><div class="mk-flapface b">${shape(true)}</div>`;
        } else {
          const folds = FOLD[k.id];
          const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(side => {
            const real = mirrored ? ({ left: 'right', right: 'left' }[side] || side) : side;
            return `e-${side}-${folds.includes(real) ? 'fold' : 'edge'}`;
          }).join(' ');
          e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label" data-page="${k.id}">${label(k.id)}</div></div><div class="mk-face b ${edges(true)}"></div>`;
        }
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      s = Math.min(W * .8 / 4, H * .7 / 3);
      stage.style.setProperty('--cw', s + 'px'); stage.style.setProperty('--ch', s + 'px');
      for (const k of NET) els[k.id].style.cssText = `width:${s}px;height:${s}px;left:${-s / 2}px;top:${-s / 2}px`;
    }
    // Pose of every sheet when `at` steps have been done (a fraction in between is a fold in progress).
    function poses(at) {
      const M = {}, byId = Object.fromEntries(NET.map(k => [k.id, k]));
      const get = id => {
        if (M[id]) return M[id];
        const k = byId[id];
        if (!k.parent) return M[id] = I();
        const p = Math.min(1, Math.max(0, at - (k.step - 1)));
        // 6's own flap leans in further while 6 is closing, so it stays inside the box instead of swinging out through the wall
        const q = Math.min(1, Math.max(0, at - 5)), lean = k.id === 'f6b' ? 90 * (1 - q) * Math.min(1, 2 * q) : 0;
        const line = k.h ? about([0, k.at * s, 0], [1, 0, 0], k.deg * p - lean) : about([k.at * s, 0, 0], [0, 1, 0], k.deg * p);
        return M[id] = mul(get(k.parent), line);
      };
      NET.forEach(k => get(k.id));
      return M;
    }
    const camAt = at => {
      const i = Math.min(CAMS.length - 2, Math.max(0, Math.floor(at))), f = Math.min(1, Math.max(0, at - i)), A = CAMS[i], B = CAMS[i + 1];
      return { yaw: A.yaw + (B.yaw - A.yaw) * f, pitch: A.pitch + (B.pitch - A.pitch) * f };
    };

    function draw(at) {
      const M = poses(at), pose = (m, k) => mul(m, move(k.cx * s, k.cy * s, 0));
      // which way each flap must be nudged: towards the middle of the finished cube, so it does not fight the face it lies against
      const Mf = poses(STEPS - 1), fin = {};
      let cx = 0, cy = 0, cz = 0;
      for (const k of NET) { const P = pose(Mf[k.id], k); fin[k.id] = P; if (!k.att) { const c = apply(P, [0, 0, 0]); cx += c[0] / 6; cy += c[1] / 6; cz += c[2] / 6; } }
      const pts = [];
      for (const k of NET) {
        let off = 0;
        if (k.att) { const P = fin[k.id], c = apply(P, [0, 0, 0]), n = [P[2], P[6], P[10]]; off = ((cx - c[0]) * n[0] + (cy - c[1]) * n[1] + (cz - c[2]) * n[2] >= 0 ? 1 : -1) * EPS; }
        const P = mul(M[k.id], move(k.cx * s, k.cy * s, off));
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
        for (const k of NET) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      place(1, 0, 0);
      let m = measure();
      const zoom = Math.min(2.4, Math.max(.3, Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1))));
      // the zoom scales the scene inside the perspective, which would exaggerate it (faces look stretched): move the eye back by the same factor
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
    const PANEL = { 1: 'page0', 2: 'page1', 3: 'page2', 4: 'page3', 5: 'page4', 6: 'page5' };   // face n is the panel page(n-1)
    let images;
    try { images = await window.MakazeneGuideImages.render(FACES, id => PANEL[id]); } finally { opening = false; }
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
