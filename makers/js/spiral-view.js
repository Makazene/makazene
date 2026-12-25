/* Preview of the 40-page spiral zine (maker 17). The sheet is one long strip of 20 cells folded along the uncut edges; this preview
   follows all twenty cells, C1 to C20, hinged one after the other:
     C1 = pages 1 | 2, C2 = front cover | 3, C3 = 39 | 4, C4 = 38 | 5, C5 = 9 | 6, C6 = 10 | 7, C7 = 11 | 8, C8 = 12 | 37, C9 = 13 | 36, C10 = 14 | 35, C11 = 15 | 34 ... C19 = back cover | 23, C20 = 22 | 24
   (front side | back side; the back side is the one drawn flat, so C1 C2 C3 C4 run left to right showing 2 3 4 5 and C5 C6 C7 C8 hang below C4 showing 6 7 8 37).
   Closed, the strip is a pile in one 5 x 7 footprint: C2 on top, C1, C3, C4, C5, C6 ... each folded under the one before (C1 sits between C2 and C3).
   Reading it is opening that pile one fold at a time: the cells above a fold swing over the edge where it is hinged. The strip is held by its far
   end (the pile does not move) and every step changes some hinge angles; see K and STEPS below.
   window.MakazeneSpiral.create(host, { urls: { F, B, 1 ... 39 }, turned: [page keys printed upside down] }) returns a function that tears it down; its .go(dir) moves one step. */
(function () {
  'use strict';
  const W = 5, H = 7;                                   // one cell, in page units (pages are 5:7)
  const PI = Math.PI;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp01 = t => Math.min(1, Math.max(0, t));

  // 4 x 4 matrices, column-major as CSS matrix3d wants them (translations in page units; scaled to pixels when drawn).
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const move = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  // CSS rotations: rotateX(a), rotateY(a) and rotateZ(a)
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  // Turn about the line through (x, y, z) parallel to an axis: m = T · R · T⁻¹
  const about = (r, x, y, z) => mul(move(x, y, z), mul(r, move(-x, -y, -z)));
  // Inverse of a rigid motion (rotation and translation only)
  const inv = m => {
    const o = I();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[c * 4 + r] = m[r * 4 + c];
    for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
    return o;
  };

  // The cells: top left corner when flat (back view, y down from the middle of the top row), the page on the upper (back) and lower (front) face.
  const CELLS = [
    { x: -10, y: -3.5, up: 2, down: 1 }, { x: -5, y: -3.5, up: 3, down: 'F' }, { x: 0, y: -3.5, up: 4, down: 39 }, { x: 5, y: -3.5, up: 5, down: 38 },
    { x: 5, y: 3.5, up: 6, down: 9 }, { x: 5, y: 10.5, up: 7, down: 10 }, { x: 5, y: 17.5, up: 8, down: 11 }, { x: 5, y: 24.5, up: 37, down: 12 },
    { x: 0, y: 24.5, up: 36, down: 13 }, { x: -5, y: 24.5, up: 35, down: 14 }, { x: -10, y: 24.5, up: 34, down: 15 }, { x: -10, y: 17.5, up: 32, down: 16 },
    { x: -10, y: 10.5, up: 33, down: 17 }, { x: -10, y: 3.5, up: 31, down: 18 }, { x: -5, y: 3.5, up: 30, down: 19 }, { x: 0, y: 3.5, up: 29, down: 20 },
    { x: 0, y: 10.5, up: 28, down: 26 }, { x: 0, y: 17.5, up: 21, down: 27 }, { x: -5, y: 17.5, up: 23, down: 'B' }, { x: -5, y: 10.5, up: 24, down: 22 }
  ];
  // Hinge k joins cell k and cell k + 1 (the child). n: from parent to child; at: where the shared edge is; s: +1 folds the child over the parent's
  // upper face, -1 under its lower face when the pile is closed; d: half the thickness left between folded layers (so they never share a plane).
  const HINGES = [
    { n: [1, 0], at: -5, s: 1, d: .03 }, { n: [1, 0], at: 0, s: 1, d: .07 }, { n: [1, 0], at: 5, s: -1, d: .04 },
    { n: [0, 1], at: 3.5, s: 1, d: .04 }, { n: [0, 1], at: 10.5, s: -1, d: .04 }, { n: [0, 1], at: 17.5, s: 1, d: .04 }, { n: [0, 1], at: 24.5, s: -1, d: .04 },
    { n: [-1, 0], at: 5, s: 1, d: .04 }, { n: [-1, 0], at: 0, s: -1, d: .04 }, { n: [-1, 0], at: -5, s: 1, d: .04 },
    { n: [0, -1], at: 24.5, s: -1, d: .04 }, { n: [0, -1], at: 17.5, s: 1, d: .04 }, { n: [0, -1], at: 10.5, s: -1, d: .04 },
    { n: [1, 0], at: -5, s: 1, d: .04 }, { n: [1, 0], at: 0, s: -1, d: .04 },
    { n: [0, 1], at: 10.5, s: 1, d: .04 }, { n: [0, 1], at: 17.5, s: -1, d: .04 },
    { n: [-1, 0], at: 0, s: 1, d: .04 }, { n: [0, -1], at: 17.5, s: 1, d: .02 }   // the last one folds C20 over C19, between C18 and C19, like C1 at the other end
  ];
  // a: 0 is flat, 1 is folded right over (half a turn)
  function hinge(k, a) {
    const h = HINGES[k], phi = h.s * a * PI, z = (phi < 0 ? -1 : 1) * h.d;      // a negative angle folds the other way
    const r = h.n[1] === 1 ? rotX(phi) : h.n[1] === -1 ? rotX(-phi) : h.n[0] === 1 ? rotY(-phi) : rotY(phi);
    return h.n[0] ? about(r, h.at, 0, z) : about(r, 0, h.at, z);
  }
  // Where every cell is, relative to cell 1, for the given hinge angles
  function chain(h) { const P = [I()]; for (let k = 0; k < HINGES.length; k++) P.push(mul(P[k], hinge(k, h[k]))); return P; }

  // States. h: the nine hinge angles; rot: half turns of the whole zine in the plane of the page (about the middle of two stacked cells).
  const st = (open, rot) => { const h = new Array(HINGES.length).fill(1); for (const [k, v] of Object.entries(open || {})) h[k - 1] = v; return { h, rot: rot || 0 }; };
  const SEQ = [
    st(),                          //  0 front cover: everything folded
    st({ 2: 0 }),                  //  1 the cover turned like a page: 1 + 4
    st({ 1: 0, 2: 0 }),            //  2 page 1 opened to the left: 2 + 3 + 4
    st({ 2: 0 }),                  //  3 page 2 closed over 3: 1 + 4
    st(),                          //  4 page 1 closed over 4: front cover
    st({ 4: 0 }),                  //  5 turned down like a page about C4's bottom edge: an upside down 5 below an upside down 6
    st({ 4: 0 }, 1),               //  6 and half a turn: 5 over 6
    st({ 6: 0 }, 1),               //  7 6 turned up (with 7 under it) over the zine: 7 over 8
    st({ 6: 0 }, 2),               //  8 half a turn
    st(null, 2),                   //  9 7 flipped up over 8: front cover again
    st({ 5: 0 }, 2),               // 10 turned up like a page: 9 over 10
    st({ 7: 0 }, 2),               // 11 pages 10 and 11 turned up over it: 11 over 12
    st(null, 2),                   // 12 closed: front cover
    st({ 9: 0 }, 2),               // 13 turned forward like a page: 13 + 14
    st(null, 2),                   // 14 13 closed over 14: front cover
    st({ 11: 0 }, 2),              // 15 turned up like a page: 15 over 16
    st({ 13: 0 }, 2),              // 16 pages 16 and 17 turned up over it: 17 over 18
    st(null, 2),                   // 17 closed: front cover
    st({ 15: 0 }, 2),              // 18 turned forward like a page: 19 + 20
    st({ 18: 0 }, 2),              // 19 pages 20, 21 and 22 turned forward over it: 21 + 22
    st({ 18: 0, 19: 0 }, 2),       // 20 22 turned down: 23 over 24
    st({ 18: 0 }, 2),              // 21 24 closed on 23: 21 + 22
    st(null, 2),                   // 22 turned forward like a page: the whole zine turned over, the back cover
    st({ 17: 0 }, 2),              // 23 turned down like a page: 26 over 27
    st(null, 2),                   // 24 27 turned back up over 26: the back cover
    st({ 16: 0 }, 2),              // 25 turned up like a page: 28 over 29
    st(null, 2),                   // 26 28 turned back down: the back cover
    st({ 14: 0 }, 2),              // 27 turned forward like a page: 30 + 31
    st(null, 2),                   // 28 31 turned over onto 30: the back cover
    st({ 12: 0 }, 2),              // 29 turned down like a page: 32 over 33
    st(null, 2),                   // 30 33 turned back up over 32: the back cover
    st({ 10: 0 }, 2),              // 31 turned forward like a page: 34 + 35
    st({ 8: 0 }, 2),               // 32 pages 35 and 36 turned forward: 36 + 37
    st({ 3: 0 }, 2),               // 33 pages 37 to 41 turned forward: 38 + 39
    st(null, 2)                    // 34 turned forward over the others: the front cover
  ];
  // Step j goes from SEQ[j] to SEQ[j + 1]. held: the cell that stays where it is (the pile is held, the rest moves).
  const HELD = [2, 2, 2, 2, 4, 4, 6, 6, 6, 5, 7, 7, 9, 9, 11, 13, 13, 15, 18, 18, 18, 17, 16, 16, 15, 15, 13, 13, 11, 11, 9, 7, 2, 3];

  // Anchors: the pose of the held cell is carried on from step to step so that nothing jumps.
  // timeline(seq, held) returns posesAt(j, e): where every cell is e (0 to 1) of the way through movement j (from seq[j] to seq[j + 1]).
  function timeline(seq, held) {
    const Q = [];
    let D = null;
    held.forEach((hd, j) => {
      Q[j] = D ? mul(D, chain(seq[j].h)[hd]) : I();
      D = mul(Q[j], inv(chain(seq[j + 1].h)[hd]));
    });
    return (j, e) => {
      const A = seq[j], B = seq[j + 1], rotA = A.rot || 0, rotB = B.rot || 0;
      const h = A.h.map((v, i) => v + (B.h[i] - v) * e), rot = rotA + (rotB - rotA) * e;
      const P = chain(h), Dj = mul(Q[j], inv(P[held[j]])), R = about(rotZ(rot * PI), 2.5, H / 2, 0);
      return P.map(m => mul(R, mul(Dj, m)));
    };
  }
  const posesAt = timeline(SEQ, HELD);

  // Camera views: centre and the area to fit (page units; x from the left edge of C3, y down from its middle).
  const V0 = { cx: 2.5, cy: 0, w: 5, h: 7 }, V10 = { cx: 0, cy: 0, w: 10, h: 7 }, V15 = { cx: -2.5, cy: 0, w: 15, h: 7 };
  const VT = { cx: 2.5, cy: 3.5, w: 5, h: 14 }, VU = { cx: 2.5, cy: -3.5, w: 5, h: 14 }, VL = { cx: 0, cy: 0, w: 10, h: 7 };
  const VD = { cx: 0, cy: 3.5, w: 10, h: 14 }, VB = { cx: -2.5, cy: 0, w: 5, h: 7 };
  // The turned-over zine sits one cell to the left (x from -5 to 0): its back cover, then pages opened below, above or to its left.
  const VQ = { cx: -2.5, cy: 3.5, w: 5, h: 14 }, VQU = { cx: -2.5, cy: -3.5, w: 5, h: 14 }, VS = { cx: -5, cy: 0, w: 10, h: 7 }, VF = { cx: -7.5, cy: 0, w: 5, h: 7 };
  // A step is one press of the key. It may chain several movements (subs, indexes into SEQ: each takes an equal part of the step, with no pause
  // between them) and moves the camera: path lists the view reached at moments of the step (0 to 1, as the movement goes, not as the clock goes).
  const STEPS = [
    { ms: 1500, subs: [0], path: [[0, V0], [1, V10]] },                                                           // turn the cover: 1 + 4
    { ms: 1400, subs: [1], path: [[0, V10], [1, V15]] },                                                          // open page 1: 2 + 3 + 4
    { ms: 5500, subs: [2, 3, 4, 5], path: [[0, V15], [.5, V0], [.75, VT], [1, VT]] },                             // close, close, turn down, turn round: 5 over 6
    { ms: 2200, subs: [6], path: [[0, VT], [1, VT]] },                                                            // turn 6 up: 7 over 8
    { ms: 7000, subs: [7, 8, 9], path: [[0, VT], [.33, VT], [.66, V0], [1, VU]] },                                // turn round, close: front cover, turn up: 9 over 10
    { ms: 2200, subs: [10], path: [[0, VU], [1, VU]] },                                                           // turn 10 and 11 up: 11 over 12
    { ms: 5500, subs: [11, 12], path: [[0, VU], [.5, V0], [1, VL]] },                                             // close: front cover, turn forward: 13 + 14
    { ms: 6000, subs: [13, 14], path: [[0, VL], [.5, V0], [1, VU]] },                                             // close: front cover, turn up: 15 over 16
    { ms: 2400, subs: [15], path: [[0, VU], [1, VU]] },                                                           // turn 16 and 17 up: 17 over 18
    { ms: 6000, subs: [16, 17], path: [[0, VU], [.5, V0], [1, VL]] },                                             // close: front cover, turn forward: 19 + 20
    { ms: 3000, subs: [18], path: [[0, VL], [1, VL]] },                                                           // turn 20 to 22 forward: 21 + 22
    { ms: 2200, subs: [19], path: [[0, VL], [.2, VL], [.7, VD], [1, VD]] },                                       // turn 22 down: 23 over 24 (the view only zooms out as it swings)
    { ms: 5500, subs: [20, 21], path: [[0, VD], [.5, VL], [1, VB]] },                                             // close 24 on 23: 21 + 22, turn forward: the back cover
    { ms: 2600, subs: [22], path: [[0, VB], [.2, VB], [.7, VQ], [1, VQ]] },                                       // turn down: 26 over 27
    { ms: 6000, subs: [23, 24], path: [[0, VQ], [.5, VB], [1, VQU]] },                                            // turn 27 back up: the back cover, turn up: 28 over 29
    { ms: 6000, subs: [25, 26], path: [[0, VQU], [.5, VB], [1, VS]] },                                            // turn 28 back down, turn forward: 30 + 31
    { ms: 6000, subs: [27, 28], path: [[0, VS], [.5, VB], [1, VQ]] },                                             // turn 31 back over 30, turn down: 32 over 33
    { ms: 6000, subs: [29, 30], path: [[0, VQ], [.5, VB], [1, VS]] },                                             // turn 33 back over 32, turn forward: 34 + 35
    { ms: 3000, subs: [31], path: [[0, VS], [1, VS]] },                                                           // turn forward: 36 + 37
    { ms: 3000, subs: [32], path: [[0, VS], [1, VS]] },                                                           // turn forward: 38 + 39
    { ms: 3200, subs: [33], path: [[0, VS], [.6, VS], [1, VF]] }                                                  // turn forward over the others: the front cover (the loop goes on from here)
  ];
  const N = STEPS.length;
  const wrap = x => ((x % N) + N) % N;
  // A step of several movements runs at a steady pace, easing in and out only at its ends (a, the share of the step spent speeding up and slowing down).
  const steady = f => { const a = .12, k = 1 - a; return f < a ? f * f / (2 * a * k) : f <= 1 - a ? (a / 2 + f - a) / k : 1 - (1 - f) * (1 - f) / (2 * a * k); };
  // Smooth curve through the camera's views (cubic, never overshooting between them)
  function through(path, g) {
    const xs = path.map(p => p[0]);
    let i = 0;
    while (i < path.length - 2 && g > xs[i + 1]) i++;
    const out = {};
    for (const key of ['cx', 'cy', 'w', 'h']) {
      const ys = path.map(p => p[1][key]), d = ys.slice(1).map((y, j) => (y - ys[j]) / (xs[j + 1] - xs[j]));
      const slope = j => {
        if (j === 0) return d[0];
        if (j === ys.length - 1) return d[d.length - 1];
        if (d[j - 1] * d[j] <= 0) return 0;
        const h0 = xs[j] - xs[j - 1], h1 = xs[j + 1] - xs[j], w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
        return (w0 + w1) / (w0 / d[j - 1] + w1 / d[j]);
      };
      const h = xs[i + 1] - xs[i], s = clamp01((g - xs[i]) / h), s2 = s * s, s3 = s2 * s;
      out[key] = (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * slope(i) + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * slope(i + 1);
    }
    return out;
  }

  function create(host, config) {
    const U = config.urls;
    host.innerHTML = '<div class="dstage" tabindex="-1"><div class="dworld"></div></div>';
    const stage = host.querySelector('.dstage'), world = host.querySelector('.dworld');
    let disposed = false, frame = 0;

    // Pages printed upside down on the sheet (negative numbers in the layout) are drawn turned half a turn.
    const turned = new Set((config.turned || []).map(String));
    const face = (key, cls) => turned.has(String(key))
      ? `<div class="dface${cls}"><div style="position:absolute;inset:0;background:url(${U[key]}) 0 0/100% 100% no-repeat;transform:rotate(180deg)"></div></div>`
      : `<div class="dface${cls}" style="background-image:url(${U[key]});background-size:100% 100%"></div>`;
    const leaves = CELLS.map(c => {
      const el = document.createElement('div');
      el.className = 'dleaf';
      el.style.transformOrigin = '0 0';
      el.innerHTML = face(c.up, '') + face(c.down, ' rev Y');
      world.append(el);
      return { el, x: c.x, y: c.y };
    });

    function apply(m, v) {
      const w = stage.clientWidth, h = stage.clientHeight, sc = Math.min(w / (v.w * 1.12), h / (v.h * 1.12));
      world.style.transform = `translate(${w / 2 - v.cx * sc}px,${h / 2 - v.cy * sc}px)`;
      leaves.forEach((l, i) => {
        const t = mul(m[i], move(l.x, l.y, 0));
        const s = t.slice(); s[12] *= sc; s[13] *= sc; s[14] *= sc;          // page units to pixels
        Object.assign(l.el.style, { width: W * sc + 'px', height: H * sc + 'px', transform: `matrix3d(${s.map(n => +n.toFixed(5)).join(',')})` });
      });
    }
    // Show the zine at progress P: 0 is the front cover, each whole number one step on; after the last step it starts again.
    function render(P) {
      P = wrap(P);
      const n = Math.min(Math.floor(P + 1e-9), N - 1), f = P - n, S = STEPS[n], k = S.subs.length;
      const g = k === 1 ? ease(f) : steady(f), i = Math.min(k - 1, Math.floor(g * k));
      apply(posesAt(S.subs[i], g * k - i), through(S.path, g));
    }

    // Every press moves the target one step on (or back); the zine glides towards it, faster the further it has to go,
    // and turns round in mid-movement if the target changes direction.
    let P = 0, target = 0, last = 0, waiting = [];
    function tick(now) {
      frame = 0;
      if (disposed) return;
      const dt = Math.max(0, Math.min(64, now - last)); last = now;
      const d = target - P;
      const st = wrap(d > 0 ? Math.floor(P + 1e-9) : Math.ceil(P - 1e-9) - 1);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const speed = reduced ? 1e3 : Math.min(3, Math.max(1, Math.abs(d))) / STEPS[st].ms;
      const mv = Math.min(Math.abs(d), speed * dt);
      P = Math.abs(d) - mv < 1e-6 ? target : P + Math.sign(d) * mv;
      render(P);
      if (P !== target) frame = requestAnimationFrame(tick);
      else { const turns = Math.floor(P / N) * N; P -= turns; target -= turns; const done = waiting; waiting = []; done.forEach(f => f()); }
    }
    function go(dir) {
      if (disposed) return Promise.resolve();
      target = Math.round(target) + dir;
      if (!frame && P !== target) { last = performance.now(); frame = requestAnimationFrame(tick); }
      return P === target ? Promise.resolve() : new Promise(r => waiting.push(r));
    }

    const swiper = onSwipe(stage, go);
    stage.onclick = e => {
      if (swiper.recent()) return;
      const r = stage.getBoundingClientRect();
      go(e.clientX < r.left + r.width / 2 ? -1 : 1);
    };
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    const observer = new ResizeObserver(() => render(P));
    observer.observe(stage);
    render(0);
    const dispose = () => { disposed = true; cancelAnimationFrame(frame); waiting.forEach(f => f()); observer.disconnect(); swiper.off(); document.removeEventListener('keydown', keyboard); };
    dispose.go = go;
    dispose.state = () => wrap(Math.round(P));
    return dispose;
  }

  // Swiping sideways on el calls step(1) for a swipe to the left (go on) and step(-1) for one to the right (go back); drags that are mostly vertical are
  // left to the page scroll. recent() tells whether a swipe has just happened, so that a tap that follows it is not taken for a click.
  function onSwipe(el, step) {
    let from = null, at = 0;
    const start = e => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; };
    const cancel = () => { from = null; };
    const end = e => {
      if (!from || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - from.x, dy = e.changedTouches[0].clientY - from.y, fast = Date.now() - from.t < 800;
      from = null;
      if (fast && Math.abs(dx) >= 45 && Math.abs(dx) > 1.6 * Math.abs(dy)) { at = Date.now(); step(dx < 0 ? 1 : -1); }
    };
    el.style.touchAction = 'pan-y';
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchcancel', cancel, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return { recent: () => Date.now() - at < 500, off() { el.removeEventListener('touchstart', start); el.removeEventListener('touchcancel', cancel); el.removeEventListener('touchend', end); } };
  }

  window.MakazeneSpiral = { create, model: { CELLS, SEQ, STEPS, posesAt }, kin: { CELLS, HINGES, timeline, mul, move, rotY, rotX, rotZ, about, ease, steady, through, clamp01, onSwipe } };
})();
