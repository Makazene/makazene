/* "Instructions how to make" for the Fold-In-Pages zine (maker 13). Menu → Instructions how to make, or press I.
   One A3 sheet, landscape, 8 × 2 cells, printed on one side. Seen with the cover row at the bottom (the editor's sheet turned half a
   turn) the cover row holds the wide page 7, page 8, the back cover, the front cover, page 1 and the wide page 2; the row behind it
   holds the wide page 6, page 5, the glue tabs g2 and g1, page 4 and the wide page 3. The middle line is cut under the four middle
   columns (page 8 | 5, back cover | glue A, front cover | glue A, page 1 | 4) and holds only under the two wide pages at each end.
   Steps: 1) fold the sheet along the middle line; 2) fold it into a star with five wedge-shaped arms: backs of front cover and page 1
   together, backs of page 8 and back cover together, glue A to glue A (page 4 | glue | glue | page 5), which leaves two long arms
   (pages 2 + 3 and 6 + 7) and three short ones; 3) fold the long pages 2 + 3 in half; 4) the same with 6 + 7;
   5) close the book: the arms swing onto each other and the booklet lies down, front cover up.
   Every page is a rigid sheet; the star follows from hinge angles (forward kinematics from the folded stack). */
(function () {
  'use strict';
  const RATIO = 5 / 7;                                         // width / height of one page
  const TILT = 24, TILT_CROSS = 64;
  const ease = t => t * t * (3 - 2 * t);

  // The sheet as the 8 Page Wonder sees it: the cover row (as printed upside down in the editor) at the bottom, upright.
  // o / i: the outer and inner half of a wide page (each wide page is folded in half along its dotted line).
  const GRID = [['L6o', 'L6i', 'p5', 'g2', 'g1', 'p4', 'L3i', 'L3o'], ['L7o', 'L7i', 'p8', 'back', 'front', 'p1', 'L2i', 'L2o']];
  const TURNED = [true, false];                                // the top row is printed upside down in this view
  const HALF = { L6o: 1, L6i: 0, L3i: 1, L3o: 0, L7o: 0, L7i: 1, L2i: 0, L2o: 1 };   // which half of the wide page's image (0 = left as read)
  const WIDE = id => /^L\d/.test(id) ? id.slice(0, 2) : null;
  const label = id => {
    const wide = WIDE(id);
    if (wide) return `<span class="mk-m">page ${wide[1]}</span><br><span class="mk-s">${HALF[id] ? 'right' : 'left'} half</span>`;
    if (id === 'front') return '<span class="mk-m">Front<br>cover</span>';
    if (id === 'back') return '<span class="mk-m">Back<br>cover</span>';
    if (id[0] === 'g') return '<span class="mk-m">Glue</span><br><span class="mk-l">A</span>';
    return `page<br><span class="mk-l">${id.slice(1)}</span>`;
  };
  const cells = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) cells.push({ id: GRID[r][c], c, r });
  const SLIT = new Set([2, 3, 4, 5]);                          // the middle line is cut under the four middle columns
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

  // ---- the flat fold: the top row folds back behind the cover row, along the middle line ----
  const TOP = GRID[0];
  const FOLDS = [[{ cells: TOP, axis: 'h', at: 0, side: -1, up: -1, k: .55 }]];
  // The five arms of the star, in order round the middle: front cover + page 1, wide pages 2 + 3, page 4 + glue A + glue A + page 5,
  // wide pages 6 + 7, page 8 + back cover. ARM: the arm each page belongs to. The closing swings turn arm 3 (and the arms before it)
  // onto arm 4, then arm 2 onto them, and so on, so that arm 0 ends on top.
  const ARM = { front: 0, p1: 0, L2i: 1, L2o: 1, L3i: 1, L3o: 1, p4: 2, g1: 2, g2: 2, p5: 2, L6i: 3, L6o: 3, L7i: 3, L7o: 3, p8: 4, back: 4 };
  // the finished booklet, from the top (the wide pages are folded in half)
  const ORDER = ['front', 'p1', 'L2i', 'L3i', 'L3o', 'L2o', 'p4', 'g1', 'g2', 'p5', 'L6i', 'L7i', 'L7o', 'L6o', 'p8', 'back'];
  // hinge angles of the star, degrees: a back|front, b0 front|p1 (backs together), c1 p1|wide 2, b4 back|p8 (backs together), c3 p8|wide 7,
  // d wide 3|p4, e p4|g1 and g p5|g2 (the two mountain folds of the Glue A strip), f wide 6|p5; w3 / w0: the wide pages' own folds; beta: standing up; f1…f4: the closing swings
  // where each hinge axis lies, in thicknesses G from the cover row's plane: chosen so that the closed stack comes out in the right order,
  // evenly spaced, with the hinges still closed (a thick hinge leaves the edges a thickness or two apart)
  const AX = { a: 1.88, b4: -.91, c3: 1.49, b0: -.71, c1: .49, d: -2.62, e: -.53, f: -1.63, g: -.59, w3: -1.57, w0: .62 };
  const REF = { a: 0, b0: 0, c1: 0, b4: 0, c3: 0, d: 0, e: 0, f: 0, g: 0, w3: 0, w0: 0, beta: 0, yaw: 0, f1: 0, f2: 0, f3: 0, f4: 0, lay: 0 };
  const CROSS = Object.assign({}, REF, { a: 108, b0: 180, c1: -108, b4: -180, c3: 108, d: -108, e: 180, f: 108, g: -180, beta: 90 });
  const FOLD2 = Object.assign({}, CROSS, { w3: 180 });
  const FOLD6 = Object.assign({}, FOLD2, { w0: 180 });

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, w = 100, h = 100 / RATIO, G = 1.2;
    const els = {};
    const STEPS = 6;                                             // flat, folded, star, pages 2+3 folded, pages 6+7 folded, booklet

    function build() {
      for (const k of cells) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const nb = { top: k.r === 1 ? GRID[0][k.c] : null, bottom: k.r === 0 ? GRID[1][k.c] : null, left: k.c > 0 ? GRID[k.r][k.c - 1] : null, right: k.c < 7 ? GRID[k.r][k.c + 1] : null };
        const edge = (side, q) => q ? ((side === 'top' || side === 'bottom') && SLIT.has(k.c) ? 'cut' : 'fold') : 'edge';
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edge(s, nb[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s])}`).join(' ');
        const wide = WIDE(k.id), data = wide ? `data-page="${wide}" data-half="${HALF[k.id]}"` : `data-page="${k.id}"`;
        e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label${TURNED[k.r] ? ' turned' : ''}" ${data}>${label(k.id)}</div></div><div class="mk-face b ${edges(true)}"></div>`;
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .86 / 8, H * .7 * RATIO / 2); h = w / RATIO; G = Math.max(2, w * .025);
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }

    // ---- flat phase ----
    const flat = () => { const M = {}; for (const k of cells) M[k.id] = move((k.c - 3.5) * w, (k.r - .5) * h, 0); return M; };
    function lineZ(M, f) {
      const x = f.at * w, y = f.at * h, dest = [];
      for (const id of f.cells) {
        const gx = M[id][3], gy = M[id][7], mx = f.axis === 'v' ? 2 * x - gx : gx, my = f.axis === 'h' ? 2 * y - gy : gy;
        for (const k of cells) if (!f.cells.includes(k.id) && Math.abs(M[k.id][3] - mx) < w * .5 && Math.abs(M[k.id][7] - my) < h * .5) dest.push(M[k.id][11]);
      }
      if (!dest.length) return 0;
      const g = G * (f.k || 1);
      return f.up > 0 ? Math.max(...dest) + g : Math.min(...dest) - g;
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
    function reference() {
      const M = settle(1), zs = cells.map(k => M[k.id][11]), zc = (Math.max(...zs) + Math.min(...zs)) / 2;
      const T = move(0, 0, -zc), out = {};
      for (const k of cells) out[k.id] = mul(T, M[k.id]);
      return out;
    }
    const stand = beta => about([0, h, 0], [1, 0, 0], -beta);
    // The closing swings: swing j turns the arms up to 3 − j by 72° about the hinge that joins them to the next arm, so every hinge stays
    // closed except the one that wraps round the whole stack (back cover | front cover). Then the whole star turns by yaw about its axis.
    function swings(p, R) {
      const zt = R.front[11], V = (x, z, d) => about([x, 0, z], [0, 1, 0], d), z = k => zt + AX[k] * G;
      const Ea = V(0, z('a'), p.a), E4 = V(-w, z('b4'), p.b4), Ec3 = V(-2 * w, z('c3'), p.c3), Eb = V(w, z('b0'), p.b0), Ec1 = V(2 * w, z('c1'), p.c1);
      const P = [mul(Ea, E4), mul(mul(Ea, E4), Ec3), mul(Eb, Ec1), Eb].map((m, j) => apply(m, [[-2 * w, 0, z('c3')], [-2 * w, 0, z('f')], [2 * w, 0, z('d')], [2 * w, 0, z('c1')]][j]));
      const C = {}; for (const k of cells) C[k.id] = I();
      let acc = I();
      [p.f1, p.f2, p.f3, p.f4].forEach((f, j) => {
        const Q = about(apply(acc, P[j]), [0, 1, 0], 72 * f);
        for (const k of cells) if (ARM[k.id] <= 3 - j) C[k.id] = mul(Q, C[k.id]);
        acc = mul(Q, acc);
      });
      const Y = about([0, 0, zt], [0, 1, 0], p.yaw), out = {};
      for (const k of cells) out[k.id] = mul(Y, C[k.id]);
      return out;
    }
    function articulated(p, R) {
      const zt = R.front[11], V = (x, z, d) => about([x, 0, z], [0, 1, 0], d), I4 = I(), z = k => zt + AX[k] * G;
      const Ea = V(0, z('a'), p.a), E4 = V(-w, z('b4'), p.b4), Ec3 = V(-2 * w, z('c3'), p.c3), Eb = V(w, z('b0'), p.b0), Ec1 = V(2 * w, z('c1'), p.c1);
      const Ed = V(2 * w, z('d'), p.d), Ee = V(w, z('e'), p.e), Ef = V(-2 * w, z('f'), p.f), Eg = V(-w, z('g'), p.g);
      const W3 = V(3 * w, z('w3'), p.w3), W0 = V(-3 * w, z('w0'), p.w0);
      const T = { front: I4, back: Ea, p8: mul(Ea, E4), L7i: mul(Ea, mul(E4, Ec3)), p1: Eb, L2i: mul(Eb, Ec1) };
      T.L7o = T.L6i = T.L6o = T.L7i; T.L2o = T.L3i = T.L3o = T.L2i;
      T.p4 = mul(T.L2i, Ed); T.g1 = mul(T.p4, Ee); T.p5 = mul(T.L7i, Ef); T.g2 = mul(T.p5, Eg);
      for (const id of ['L2o', 'L3o']) T[id] = mul(T[id], W3);
      for (const id of ['L7o', 'L6o']) T[id] = mul(T[id], W0);
      const M = {};
      for (const k of cells) M[k.id] = mul(T[k.id], R[k.id]);
      return M;
    }
    const finalParams = () => Object.assign({}, FOLD6, { yaw: 72, f1: 1, f2: 1, f3: 1, f4: 1, lay: 1 });
    // The pages meet only to within the thickness of a stack, so the finished booklet is tidied: every page slides to sit exactly above the next.
    function crossPoses(p, R) {
      const M = articulated(p, R), G0 = stand(p.beta), fin = finalParams(), Mf = articulated(fin, R), S = swings(p, R), Sf = swings(fin, R);
      const F = {};
      for (const k of cells) F[k.id] = mul(stand(fin.beta), mul(Sf[k.id], Mf[k.id]));
      const mf = F.front, nrm = [mf[2], mf[6], mf[10]], base = apply(mf, [0, 0, 0]);
      const Lay = about([0, h, 0], [1, 0, 0], p.lay * 90 * (mf[6] >= 0 ? 1 : -1));
      const out = {};
      for (const k of cells) {
        const pos = apply(F[k.id], [0, 0, 0]), i = ORDER.indexOf(k.id), lam = p.f4;
        const d = [0, 1, 2].map(a => lam * (base[a] - nrm[a] * 1.1 * G * i - pos[a]));
        out[k.id] = mul(Lay, mul(move(...d), mul(G0, mul(S[k.id], M[k.id]))));
      }
      return out;
    }
    // From the folded strip to the star the sheet stays one closed band: the two Glue A flaps meet along their free edges at every moment.
    // Seen from above the band is a closed polygon of unit edges (front cover, page 1, page 4, glue, glue, page 5, page 8, back cover) that is
    // mirror-symmetric; th1…th3 and the wide page's turn are interpolated and th4 follows from closure, which fixes every hinge angle.
    function starPath(s) {
      const cs = d => Math.cos(d * Math.PI / 180), t1 = -54 * s, t2 = 126 * s, t3 = 180 - 90 * s, pw = 18 * s;
      const k = Math.max(-1, Math.min(1, -(cs(t1) + cs(t2) + cs(t3)))), t4 = 360 - Math.acos(k) * 180 / Math.PI;
      return Object.assign({}, REF, { a: -2 * t1, b0: t2 - t1, c1: pw - t2, d: t3 - pw - 180, e: t4 - t3, b4: t1 - t2, c3: t2 - pw, f: 180 - t3 + pw, g: t3 - t4, beta: 90 * s });
    }
    const mix = (A, B, t) => { const o = {}; for (const k of Object.keys(A)) o[k] = A[k] + (B[k] - A[k]) * t; return o; };
    // the last step: the arms swing onto each other one after the other, then the booklet lies down
    function closing(t) {
      const fin = finalParams(), o = Object.assign({}, FOLD6), sub = (a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
      o.f1 = ease(sub(.02, .26)); o.f2 = ease(sub(.26, .5)); o.f3 = ease(sub(.5, .74)); o.f4 = ease(sub(.74, .92));
      o.yaw = fin.yaw * (o.f1 + o.f2 + o.f3 + o.f4) / 4;
      o.lay = ease(sub(.9, 1));
      return o;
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
    const tiltOf = p => (TILT + (TILT_CROSS - TILT) * p.beta / 90) * (1 - p.lay);
    // state of step s (t = 0) or a point between step s and s+1
    function show(s, t) {
      if (s === 0) return draw(foldPoses(0, ease(t)), TILT);
      const R = reference();
      let p;
      if (s === 1) p = starPath(ease(t));
      else if (s === 2) p = mix(CROSS, FOLD2, ease(t));
      else if (s === 3) p = mix(FOLD2, FOLD6, ease(t));
      else p = closing(t);
      draw(crossPoses(p, R), tiltOf(p));
    }
    const still = () => { if (step === 0) show(0, 0); else if (step === 1) show(0, 1); else show(step - 1, 1); };
    const DURATIONS = [1800, 3000, 1700, 1700, 5200];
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
          // step s runs from state s to state s+1; state 1 is the folded sheet, so step 0 is the fold and step s>0 starts at state s
          const e = dir > 0 ? t : 1 - t;
          if (from === 0) show(0, e); else show(from, e);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => { step = target; busy = false; text(); still(); });
    }
    const NOTES = ['The sheet, printed on one side.', 'Fold the sheet in half along the middle line.',
      'Fold into a star and glue all three at the same time: back of the front cover to back of page 1, back of the back cover to back of page 8, and Glue A to Glue A.',
      'Fold the long pages 2 + 3 in half: page 2 covers page 3.', 'Fold the long pages 6 + 7 in half: page 6 covers page 7.', 'Close the book.'];
    const note = document.createElement('p');
    note.className = 'mk-note'; note.setAttribute('aria-live', 'polite');
    note.style.cssText = 'margin:.4rem auto 0;max-width:34rem;text-align:center;font-size:.9rem;min-height:2.6em';
    host.append(note);
    function text() {
      note.textContent = NOTES[step];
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
    // panels as in the editor (Menu → Preview uses the same ones)
    const PANEL = { front: 'page3', p1: 'page2', L2: 'page1', L3: 'page7', p4: 'page8', p5: 'page11', L6: 'page12', L7: 'page6', p8: 'page5', back: 'page4' };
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
    // a wide page is printed over two cells: each shows its half of the image
    host.querySelectorAll('.mk-label[data-half].has-img').forEach(l => {
      const img = l.querySelector('img'), half = +l.dataset.half;
      l.style.position = 'relative'; l.style.overflow = 'hidden';
      img.style.cssText = `position:absolute;max-width:none;width:200%;height:100%;top:0;left:${-100 * half}%`;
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
