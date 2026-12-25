/* "Instructions how to make" for the 24-square-page zine (maker 18). Menu → Instructions how to make, or press I.
   One A4 sheet, landscape, a 6 × 4 grid of square pages printed on one side, the hidden poster on the other. The cuts are the solid lines (the slits).
   The steps so far (the rest will follow):
   1) Fold the top row (labelled 9 to 14) behind the second row, and the bottom row (19 to front) behind the third row.
   2) Fold the column 16, 17 over the column 15, 18.
   3) Fold the column 5, 4 over the column 6, 3.
   4) Flip the four squares 7, 2 and the two squares beside them (6, 3, with the folded 5, 4 on top) over to the right, so that 7, 2 are over 1, 8:
      the pages 5, 4 end up behind, sticking out on the extreme right. The rest of the sheet stays where it is.
   5) Flip the rightmost two squares (6, 3, with 5, 4) back to the left, on top of the stack of 7, 2 and 1, 8.
   6) Fold the top row over the bottom one, showing 9 to 14.
   7) Turn the strip over to see 19, 20, 21, 22, back, front.
   8) Stand it on its edge and push the slits in: two lozenges, the first with 20, 21 showing, the second with 22, back showing.
   9) Push in further: the lozenges close into a cross with four arms (a four-pointed star): 1 … 10 | 11 … 14 | 15 … 20 | 21 … 24 (page numbers of the template).
  10) Fold the arms in around the centre onto the first one, like a fan closing, and lay the booklet down with the front cover showing.
      Same construction as the guide of the 16-page zine #3 (make-view-15.js), without the stem.
   Page names are the labels of the editor (the inside pages are numbered 1 to 22); the ids are the template numbers (page n of the template is labelled n − 1).
   Every page is a rigid sheet with two faces. A fold turns some pages by 180° about a line and lays them on top of (or behind) the pages they land on.
   The folds were checked with a simulator of flat folds (every hinge edge stays together, the layers nest); see docs/CHANGES-2026-12-11-phone-and-export.md. */
(function () {
  'use strict';
  const RATIO = 1;                                            // width / height of one page (square)
  const COLS = 6, ROWS = 4;
  const TILT = 24;
  const ease = t => t * t * (3 - 2 * t);

  // Template numbers of the pages (the editor ids are page<number>); rows 1 and 3 are printed upside down.
  const GRID = [[15, 14, 13, 12, 11, 10], [16, 17, 6, 7, 8, 9], [19, 18, 5, 4, 3, 2], [20, 21, 22, 23, 24, 1]];
  const TURNED = [true, false, true, false];
  const label = n => n === 1 ? '<span class="mk-m">Front<br>cover</span>' : n === 24 ? '<span class="mk-m">Back<br>cover</span>' : `page<br><span class="mk-l">${n - 1}</span>`;
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ id: String(GRID[r][c]), c, r });
  // The slits: between rows 1 and 2 (columns 2 to 5), 2 and 3 (1, 4, 5, 6), 3 and 4 (2 to 5), and between 17|6 and 18|5.
  const CUT = new Set(['14|17', '13|6', '12|7', '11|8', '16|19', '7|4', '8|3', '9|2', '18|21', '5|22', '4|23', '3|24', '17|6', '18|5']);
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

  // ---- the folds (sheet units: origin at the centre of the sheet, x right, y down, z towards the viewer) ----
  // axis 'v' is the line x = at (in page widths), 'h' the line y = at (in page heights); side: which side of the line the turning pages are on;
  // up: +1 they land on top (towards the viewer), −1 they land behind. One step may hold several folds at once.
  // Columns c and c+1 are separated by x = c − 2, rows r and r+1 by y = r − 1; after a fold the line is where the folded pages now are.
  const ROW0 = ['15', '14', '13', '12', '11', '10'], ROW3 = ['20', '21', '22', '23', '24', '1'];
  // A step is a list of groups (one after the other); a group is a list of parts that turn together.
  const FOLDS = [
    [[{ cells: ROW0, axis: 'h', at: -1, side: -1, up: -1 }, { cells: ROW3, axis: 'h', at: 1, side: 1, up: -1 }]],     // top and bottom rows behind
    [[{ cells: ['17', '18'], axis: 'v', at: -2, side: 1, up: 1 }]],                                                  // 16, 17 over 15, 18
    [[{ cells: ['6', '5'], axis: 'v', at: 0, side: -1, up: 1 }]],                                                    // 5, 4 over 6, 3
    [[{ cells: ['8', '7', '6', '5', '4', '3'], axis: 'v', at: 2, side: -1, up: 1 }]],                                // 7, 2 (with 6, 3 and the folded 5, 4) flip over onto 1, 8
    [[{ cells: ['7', '6', '5', '4'], axis: 'v', at: 3, side: 1, up: 1 }]]                                            // the rightmost two squares flip back to the left, on top
    ,[[{ cells: ['6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'], axis: 'h', at: 0, side: -1, up: 1 }]]     // the top row over the bottom one, showing 9 to 14
  ];
  const DURATIONS = [1800, 1500, 1500, 2600, 2200, 2400];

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
        const at = (r, c) => (r >= 0 && r < ROWS && c >= 0 && c < COLS) ? String(GRID[r][c]) : null;
        const nb = { top: at(k.r - 1, k.c), bottom: at(k.r + 1, k.c), left: at(k.r, k.c - 1), right: at(k.r, k.c + 1) };
        const edge = q => q ? (isCut(k.id, q) ? 'cut' : 'fold') : 'edge';
        const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(s => `e-${s}-${edge(nb[mirrored ? ({ left: 'right', right: 'left' }[s] || s) : s])}`).join(' ');
        // the poster is on the other side: turned over about its vertical axis, the page in column c shows the poster's column 5 − c
        const tile = `${COLS - 1 - k.c},${k.r}`;
        e.innerHTML = `<div class="mk-face a ${edges(false)}"><div class="mk-label${TURNED[k.r] ? ' turned' : ''}" data-page="${k.id}">${label(+k.id)}</div></div>` +
          `<div class="mk-face b ${edges(true)}"><div class="mk-label" data-page="Q" data-tile="${tile}"><span class="mk-s">poster</span></div></div>`;
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      w = Math.min(W * .86 / COLS, H * .8 * RATIO / ROWS); h = w / RATIO; G = Math.max(.4, w * .004);
      stage.style.setProperty('--cw', w + 'px'); stage.style.setProperty('--ch', h + 'px');
      for (const k of cells) els[k.id].style.cssText = `width:${w}px;height:${h}px;left:${-w / 2}px;top:${-h / 2}px`;
    }

    // ---- the folds ----
    const flat = () => { const M = {}; for (const k of cells) M[k.id] = move((k.c - (COLS - 1) / 2) * w, (k.r - (ROWS - 1) / 2) * h, 0); return M; };
    // The turning line sits at the height at which the group lands just above (or behind) the pages it lands on; the group starts below (or above)
    // the line, so that it swings over the others and not through them.
    function lineZ(M, f) {
      const x = f.at * w, y = f.at * h, dest = [], mov = f.cells.map(id => M[id][11]);
      for (const id of f.cells) {
        const gx = M[id][3], gy = M[id][7], mx = f.axis === 'v' ? 2 * x - gx : gx, my = f.axis === 'h' ? 2 * y - gy : gy;
        for (const k of cells) if (!f.cells.includes(k.id) && Math.abs(M[k.id][3] - mx) < w * .5 && Math.abs(M[k.id][7] - my) < h * .5) dest.push(M[k.id][11]);
      }
      if (f.up > 0) { const top = Math.max(...mov); return dest.length ? Math.max(top + G / 2, (Math.max(...dest) + G + top) / 2) : top + G / 2; }
      const bottom = Math.min(...mov); return dest.length ? Math.min(bottom - G / 2, (Math.min(...dest) - G + bottom) / 2) : bottom - G / 2;
    }
    function turnMatrix(f, hz, deg) {
      if (f.axis === 'v') return about([f.at * w, 0, hz], [0, 1, 0], -f.up * f.side * deg);
      return about([0, f.at * h, hz], [1, 0, 0], f.up * f.side * deg);
    }
    function apply1(M, parts, e) {                              // parts turn together by e × 180°, from the state M (M is changed)
      const list = parts.map(f => ({ f, hz: lineZ(M, f) }));
      for (const p of list) { const R = turnMatrix(p.f, p.hz, 180 * e); for (const id of p.f.cells) M[id] = mul(R, M[id]); }
    }
    function settle(upTo) {
      const M = flat();
      for (let i = 0; i < upTo; i++) for (const group of FOLDS[i]) apply1(M, group, 1);
      return M;
    }
    function foldPoses(i, e) {
      const M = settle(i), groups = FOLDS[i], n = groups.length, k = Math.max(0, Math.min(n - 1, Math.ceil(e * n) - 1));
      for (let g = 0; g < k; g++) apply1(M, groups[g], 1);
      apply1(M, groups[k], Math.max(0, Math.min(1, e * n - k)));
      return M;
    }

    // ---- drawing ----
    let lastFit = null;
    function draw(M, tilt, keepFit) {
      const pts = [];
      for (const k of cells) {
        els[k.id].style.transform = css(M[k.id]);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(M[k.id], [sx * w, sy * h, 0]));
      }
      if (keepFit && lastFit) { cam.style.transform = lastFit.css(tilt); return; }
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), bx = Math.max(...xs) - Math.min(...xs), by = Math.max(...ys) - Math.min(...ys);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const zoom0 = Math.min(2.6, Math.max(.8, Math.min((stage.clientWidth * .8) / Math.max(bx, 1), (stage.clientHeight * .72) / Math.max(by, 1))));
      const place = (z, dx, dy, t = tilt) => `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotateX(${t.toFixed(2)}deg) scale3d(${z.toFixed(4)},${z.toFixed(4)},${z.toFixed(4)}) translate(${(-cx).toFixed(1)}px,${(-cy).toFixed(1)}px)`;
      const measure = () => {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const k of cells) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      cam.style.transform = place(zoom0, 0, 0);
      let m = measure();
      const zoom = Math.min(2.6, Math.max(.3, zoom0 * Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1))));
      cam.style.transform = place(zoom, 0, 0);
      m = measure();
      const dx = sr.left + sr.width / 2 - m.x, dy = sr.top + sr.height / 2 - m.y;
      cam.style.transform = place(zoom, dx, dy);
      lastFit = { css: t => place(zoom, dx, dy, t) };
    }
    // What can be seen from the front: for every place, the top page and the side that faces the viewer. A step that changes nothing
    // you can see (it all happens behind) is not a stop of its own: it is done at once, together with the next visible one.
    function look(M) {
      const top = {};
      for (const k of cells) {
        const m = M[k.id], key = Math.round(m[3] / w * 2) + ',' + Math.round(m[7] / h * 2);
        if (!top[key] || m[11] > top[key].z) top[key] = { z: m[11], id: k.id, face: m[10] > 0 };
      }
      return Object.keys(top).sort().map(q => q + ':' + top[q].id + (top[q].face ? 'a' : 'b')).join(' ');
    }
    let stops = [0];                                            // the steps (counted in folds) that are shown one by one
    function findStops() {
      stops = [0];
      let last = look(settle(0));
      for (let i = 1; i <= FOLDS.length; i++) { const now = look(settle(i)); if (now !== last) { stops.push(i); last = now; } }
    }
    // ---- after the folds: turn the strip over, push the slits in (two lozenges), fold in to the six-pointed star ----
    // The strip is six places wide; each place holds a stack of pages. Once it is turned over, the bottom row shows (19, 20, 21, 22, back, front), and the
    // pages in front and behind are laid out as in zine 15: the strip stands on its bottom edge, the slits are pushed in, and the pages stand as segments in
    // the plan view (X to the right, Z towards the viewer). A page is a segment that starts at S and runs in direction psi (its left edge first).
    //   A      the pages of place 0 (15 … 20), a stack that is hinged to 21 and 14 at its right end
    //   B1, B3 the front pages 21, 22 and 23, 24;  B2, B4 the pages behind 14, 13 and 12, 11 (each pair stands as a blade, hinged at its tip)
    //   H      the pages of place 5 (1 … 10)
    // Around the centre the ring is A, B1, B3, H, B4, B2: with the lozenges closed all six meet in one point and spread to the six-pointed star.
    const A_IDS = ['15', '16', '17', '18', '19', '20'], H_IDS = ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'];
    const FRONT = { 21: 1, 22: 2, 23: 3, 24: 4 }, BEHIND = { 14: 1, 13: 2, 12: 3, 11: 4 };
    const COL = {}; for (const id of A_IDS) COL[id] = 0; for (const id of H_IDS) COL[id] = 5; Object.assign(COL, FRONT, BEHIND);
    // layer offsets along the page normal in units of G: compact stack, then the accordion order where blades lie on each other
    const ACC = { 21: 3, 22: -1, 23: -1, 24: 3, 14: -3, 13: 1, 12: 1, 11: -3 };
    let strip = null;
    function stripInfo() {
      if (strip && strip.w === w) return strip;
      const M6 = settle(FOLDS.length), zs = cells.map(k => M6[k.id][11]), z0 = (Math.max(...zs) + Math.min(...zs)) / 2;
      const flip = about([0, h / 2, z0], [1, 0, 0], 180), F = {}, flipped = {}, lam0 = {}, lamC = {};
      for (const k of cells) {
        const m = mul(flip, M6[k.id]); flipped[k.id] = m; lam0[k.id] = m[11];
        const c = COL[k.id], n = m.slice(); n[3] = (c - 2.5) * w; n[7] = h / 2; n[11] = 0; F[k.id] = n;
      }
      for (const group of [A_IDS, H_IDS]) {
        const order = group.slice().sort((a, b) => flipped[b][11] - flipped[a][11]);
        order.forEach((id, i) => { lamC[id] = ((group.length - 1) / 2 - i) * G; });
      }
      for (const id of Object.keys(FRONT)) lamC[id] = 3 * G;
      for (const id of Object.keys(BEHIND)) lamC[id] = -3 * G;
      strip = { w, M6, flip, flipped, F, lam0, lamC };
      return strip;
    }
    const u = a => [Math.cos(a), Math.sin(a)];
    // Where every page stands in the plan view. phi: how far the slits are pushed in (0 flat … π/2 the lozenges are closed, a cross with four arms:
    // H = 1 … 10, D2 = 11 … 14, A = 15 … 20, D1 = 21 … 24); s (once phi = π/2): the arms fold in around the centre onto H, 0 cross … 1 booklet.
    function plan(p) {
      const P = {}, put = (ids, S, psi) => { for (const id of [].concat(ids)) P[id] = { S, psi }; };
      if (p.s === undefined) {
        const c = Math.cos(p.phi), s = Math.sin(p.phi), P1 = [-2 * w * c, 0], M = [0, 0], P7 = [2 * w * c, 0];
        put(A_IDS, [P1[0] - w, 0], 0); put(H_IDS, P7, 0);
        put('21', P1, p.phi); put('22', [P1[0] + w * c, w * s], -p.phi); put('14', P1, -p.phi); put('13', [P1[0] + w * c, -w * s], p.phi);
        put('23', M, p.phi); put('24', [M[0] + w * c, w * s], -p.phi); put('12', M, -p.phi); put('11', [M[0] + w * c, -w * s], p.phi);
        return P;
      }
      const C = [0, 0], at = b => { const v = u(b); return [C[0] + w * v[0], C[1] + w * v[1]]; }, k = 1 - p.s;
      const bA = -Math.PI * k, bD2 = -Math.PI / 2 * k, bD1 = -3 * Math.PI / 2 * k;    // arm directions: they close like a fan onto H, which stays
      put(H_IDS, C, 0); put(A_IDS, at(bA), bA + Math.PI);
      put(['21', '23'], C, bD1); put(['22', '24'], at(bD1), bD1 + Math.PI);
      put(['14', '12'], C, bD2); put(['13', '11'], at(bD2), bD2 + Math.PI);
      return P;
    }
    // Layers of the finished booklet: page k (template number) at the height (11.5 − (k − 1)) G, front cover on top; the offset along each page's own normal
    // is that height for the pages that run outwards and its negative for the ones that run back in.
    const RUN_BACK = new Set([...A_IDS, '22', '24', '13', '11']);
    const finalLam = id => (11.5 - (+id - 1)) * G * (RUN_BACK.has(id) ? -1 : 1);
    // p: { phi | s, beta, yaw, mix (compact layers), acc (blades on each other), fin (booklet layers), lay (laid down) }
    function planPoses(p) {
      const st = stripInfo(), pl = plan(p), P = {};
      const stand = about([0, h, 0], [1, 0, 0], -p.beta), yaw = about([0, h, 0], [0, 0, 1], p.yaw);
      let lay = I();
      if (p.lay) {                                              // the same offsets as the last frame give the direction the front cover finally faces; lay it down to face the viewer
        const f = mul(yaw, mul(stand, poseFor('1', { ...p, s: 1, fin: 1, acc: 1, mix: 1, lay: 0 }, plan({ ...p, s: 1 }), st)));
        lay = about([0, h, 0], [1, 0, 0], p.lay * 90 * (f[6] >= 0 ? 1 : -1));
      }
      for (const k of cells) P[k.id] = mul(lay, mul(yaw, mul(stand, poseFor(k.id, p, pl, st))));
      return P;
    }
    function poseFor(id, p, pl, st) {
      const { S, psi } = pl[id], fin = p.fin || 0;
      const l1 = st.lam0[id] * (1 - p.mix) + st.lamC[id] * p.mix, l2 = l1 * (1 - p.acc) + (ACC[id] === undefined ? st.lamC[id] : ACC[id] * G) * p.acc;
      const lam = l2 * (1 - fin) + finalLam(id) * fin;
      const n = [-Math.sin(psi), Math.cos(psi)], cs = Math.cos(psi), sn = Math.sin(psi), x0 = (COL[id] - 3) * w;
      const R = [cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, 0, 0, 0, 1];
      return mul(move(S[0] + n[0] * lam, 0, S[1] + n[1] * lam), mul(R, mul(move(-x0, 0, 0), st.F[id])));
    }
    const TILT_CROSS = 55;
    host._planPoses = p => planPoses(p);                        // for the tests
    const clamp01 = t => Math.max(0, Math.min(1, t));
    // The three movements after the folds (e: 0 … 1); returns the poses and the camera tilt.
    function extra(k, e) {
      if (k === 0) {                                            // turn the strip over about its long axis
        const st = stripInfo(), M = {};
        const zs = cells.map(c => st.M6[c.id][11]), zc = (Math.max(...zs) + Math.min(...zs)) / 2, T = about([0, h / 2, zc], [1, 0, 0], 180 * e);
        for (const c of cells) M[c.id] = mul(T, st.M6[c.id]);
        return { M, tilt: TILT };
      }
      if (k === 1) {                                            // stand it up and push the slits in: two lozenges
        const q = ease(e), p = { phi: Math.PI / 3 * q, beta: 90 * q, yaw: -28 * q, mix: ease(clamp01(e * 2.5)), acc: 0 };
        return { M: planPoses(p), tilt: TILT + (TILT_CROSS - TILT) * p.beta / 90 };
      }
      if (k === 2) {                                            // push in further: the lozenges close, a cross with four arms
        const q = ease(e), p = { phi: Math.PI / 3 + Math.PI / 6 * q, beta: 90, yaw: -28, mix: 1, acc: q };
        return { M: planPoses(p), tilt: TILT_CROSS };
      }
      const q = ease(e), p = { s: q, beta: 90, yaw: -28, mix: 1, acc: 1, fin: clamp01((q - .35) / .65), lay: ease(clamp01((e - .6) / .4)) };   // fold the arms in, then lay the booklet down
      return { M: planPoses(p), tilt: TILT_CROSS + (TILT - TILT_CROSS) * p.lay };
    }
    const EXTRA = 4, EXTRA_DURATIONS = [2200, 3000, 2200, 4200];
    const total = () => stops.length + EXTRA;
    // Step 0 is the sheet face up; steps up to stops.length − 1 are the folds; then the turn over, the lozenges and the star.
    function at(stepNo, e) {                                    // the movement that ends at step `stepNo`, e: 0 … 1
      if (stepNo < stops.length) return { M: foldPoses(stops[stepNo] - 1, e), tilt: TILT };
      return extra(stepNo - stops.length, e);
    }
    const still = () => {
      if (step === 0) lastFit = null;
      if (step < stops.length) draw(settle(stops[step]), TILT); else { const r = extra(step - stops.length, 1); draw(r.M, r.tilt); }
    };
    const queue = [];
    let skip = false;
    function go(dir) {
      if (busy) { if (queue.length < 4) queue.push(dir); skip = true; return Promise.resolve(); }   // a key pressed while a fold is playing finishes it at once
      const target = step + dir;
      if (target < 0 || target >= total()) return Promise.resolve();
      busy = true; skip = false;
      const end = dir > 0 ? target : step, dur = end < stops.length ? DURATIONS[stops[end] - 1] : EXTRA_DURATIONS[end - stops.length];
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      return new Promise(resolve => {
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = reduce || skip ? 1 : Math.min(1, (now - start) / dur);
          // every movement goes from the state before to the state after; going back plays the same movement backwards
          const r = at(end, dir > 0 ? t : 1 - t);
          draw(r.M, r.tilt);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      }).then(() => {
        step = target; busy = false; skip = false; text(); still();
        if (queue.length && !disposed) go(queue.shift());
      });
    }
    function text() {
      host.querySelectorAll('.sx-nav').forEach(b => b.disabled = (+b.dataset.dir < 0 && step === 0) || (+b.dataset.dir > 0 && step === total() - 1));
      host.dataset.step = step;
    }
    build(); size(); findStops(); still(); text();
    const observer = new ResizeObserver(() => { if (!busy) { size(); lastFit = null; still(); } });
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
    // panels as in the editor: page<n> is template page n; the poster is page0
    const PANEL = {}; cells.forEach(c => PANEL[c.id] = 'page' + c.id); PANEL.Q = 'page0';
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
    // the poster is printed on the sheet's other side, 6 × 4 tiles, one on the back of each page
    host.querySelectorAll('.mk-label[data-tile].has-img').forEach(l => {
      const img = l.querySelector('img'), [tc, tr] = l.dataset.tile.split(',').map(Number);
      l.style.position = 'relative'; l.style.overflow = 'hidden';
      img.style.cssText = `position:absolute;max-width:none;width:${COLS * 100}%;height:${ROWS * 100}%;left:${-100 * tc}%;top:${-100 * tr}%`;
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
