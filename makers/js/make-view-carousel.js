/* "Instructions how to make" for the carousel (makers 9 and 10, whose printed parts are identical). Menu → Instructions how to make, or press I.
   The printed sheet is four corner parts, each an L of three squares (a floor with a wall on two adjacent sides) with one glue flap
   (as printed: D3 D1 · · A2 A3 / D2 · C2 B1 · A1 / C1 C3 B3 B2). The guide starts with the four parts cut out, turned the way they will stand in the
   carousel and spread out around the middle, so that bringing them together is only a slide.
   1) the parts are turned over to show the back (glue letters, the covers on A1 and D2, a quarter of the bottom image on each floor), and back;
   2) every floor is creased along its diagonal (a mountain fold) and opened again; 3) the walls are bent up along the floor edges;
   4) the flaps are bent round and glued to the back of the wall beside them, which makes four cube corners;
   5) A and B are slid together (glue the matching letters A2|B1), 6) then C (B2|C1), 7) then D (C2|D1; the covers of A1 and D2 face each other);
   8) the finished carousel is tipped to show the underside with the bottom image; 9) it is folded flat into a booklet as in Menu → Preview.
   Every square is a rigid sheet; each pose follows from the hinge angles of its parents (forward kinematics). The last step follows the preview's model. */
(function () {
  'use strict';
  const EPS = .7;
  const ease = t => t * t * (3 - 2 * t);
  const clamp = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));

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

  // ---- the printed sheet, as generatePDF() lays it out (rows from the bottom; lengths in face sizes) ----
  const IDS = [['C1', 'C3', 'B3', 'B2'], ['D2', 'C2', 'B1', 'A1'], ['D3', 'D1', 'A2', 'A3']];
  const TURNS = [[1, 0, 3, 3], [2, 0, 0, 2], [2, 3, 1, 1]];            // quarter turns (anticlockwise) of each face's picture
  const FLAP = 25 / 267.5, INSET = 12.5 / 267.5;                         // flap depth and inset (A3 sheet, 10 pt margin)
  const GAP = (c, row) => row === 0 ? 2 * FLAP : row === 1 ? (c === 0 ? 0 : c === 3 ? 4 * FLAP : 2 * FLAP) : (c < 2 ? 0 : 4 * FLAP);
  const SIZE_W = 4 + 4 * FLAP;
  // What is printed on the back of each face, as seen when the sheet is turned over on its short edge.
  const BACK = {
    A1: { cover: 'X1', turns: 2, text: 'Front<br>cover' }, D2: { cover: 'X2', turns: 2, text: 'Back<br>cover' },
    A3: { quad: 'tr', turns: 1 }, D3: { quad: 'tl', turns: 3 }, B3: { quad: 'br', turns: 0 }, C3: { quad: 'bl', turns: 0 },
    A2: { letter: 'C', turns: 3 }, B1: { letter: 'C', turns: 0 }, D1: { letter: 'A', turns: 1 }, C2: { letter: 'A', turns: 0 }, B2: { letter: 'B', turns: 1 }, C1: { letter: 'B', turns: 3 }
  };
  const POS = {};
  IDS.forEach((line, row) => line.forEach((id, c) => { POS[id] = { x: c + .5 + GAP(c, row) - SIZE_W / 2, y: (2 - row) + .5 - 1.5, turns: TURNS[row][c] }; }));

  // The four parts: floor, the walls (on the sides named) and the flap (on which wall, which edge). `cell` is where the part ends up in the carousel.
  const PARTS = {
    A: { floor: 'A3', walls: ['A1', 'A2'], sides: ['E', 'S'], cell: [-1, -1], flap: { wall: 'A1', side: 'W' } },
    B: { floor: 'B3', walls: ['B1', 'B2'], sides: ['N', 'E'], cell: [-1, 1], flap: { wall: 'B1', side: 'E' } },
    C: { floor: 'C3', walls: ['C1', 'C2'], sides: ['W', 'N'], cell: [1, 1], flap: { wall: 'C2', side: 'W' } },
    D: { floor: 'D3', walls: ['D1', 'D2'], sides: ['S', 'W'], cell: [1, -1], flap: { wall: 'D2', side: 'E' } }
  };
  const SIDE = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };         // seen from above, north up
  const SPREAD = [2.2, 1.75];                                             // where the floors start: the carousel's cell centres (±½) times this, so the parts begin well apart
  const PHI = 75;                                                         // how far each half of a floor is bent for the diagonal crease (degrees)
  for (const P of Object.values(PARTS)) {
    const F = POS[P.floor];
    P.F = F;
    P.a = P.walls.map(w => [Math.round(POS[w].x - F.x), Math.round(POS[w].y - F.y)]);     // from the floor to each wall, on the sheet (right, down)
    const net = P.a.map(v => [v[0], -v[1]]), S = P.sides.map(k => SIDE[k]);
    const U = [S[0][0] * net[0][0] + S[1][0] * net[1][0], S[0][1] * net[0][0] + S[1][1] * net[1][0]];
    const V = [S[0][0] * net[0][1] + S[1][0] * net[1][1], S[0][1] * net[0][1] + S[1][1] * net[1][1]];
    P.psi = Math.atan2(U[1], U[0]) * 180 / Math.PI;
    const r = P.psi * Math.PI / 180;
    if (Math.abs(Math.sin(r) - V[0]) > 1e-6 || Math.abs(-Math.cos(r) - V[1]) > 1e-6) console.error('Part would be mirrored');
    P.F1 = [P.cell[0] / 2, P.cell[1] / 2];
    P.F0 = [P.cell[0] * SPREAD[0], P.cell[1] * SPREAD[1]];
    const k = P.walls.indexOf(P.flap.wall);
    P.flap.k = k;
    P.flap.ex = P.flap.side === 'E' ? 1 : -1;
  }
  const label = id => `<span class="mk-l">${id}</span>`;
  const sideName = v => v[1] < 0 ? 'top' : v[1] > 0 ? 'bottom' : v[0] < 0 ? 'left' : 'right';

  // The flap outline (attached side first), as percentages of the cell, turned to sit on the side `att`.
  function flapPoints(att, mirror) {
    const base = [[0, 0], [100, 0], [100 - INSET * 100, FLAP * 100], [INSET * 100, FLAP * 100]];
    const turn = { top: p => p, right: p => [100 - p[1], p[0]], bottom: p => [100 - p[0], 100 - p[1]], left: p => [p[1], 100 - p[0]] }[att];
    return base.map(turn).map(p => (mirror ? [100 - p[0], p[1]] : p).join(',')).join(' ');
  }
  function attachLine(att) { return { top: [0, 0, 100, 0], right: [100, 0, 100, 100], bottom: [0, 100, 100, 100], left: [0, 0, 0, 100] }[att]; }

  // Every cell that is drawn: the two halves of each floor, the walls and the flap of each part.
  const CELLS = [];
  for (const [L, P] of Object.entries(PARTS)) {
    const [a0, a1] = P.a;
    [0, 1].forEach(k => CELLS.push({ id: P.floor + '~' + k, part: L, kind: 'half', k, face: P.floor, x: 0, y: 0 }));
    P.walls.forEach((w, k) => CELLS.push({ id: w, part: L, kind: 'wall', k, face: w, x: P.a[k][0], y: P.a[k][1] }));
    const W = POS[P.flap.wall];
    CELLS.push({ id: 'f' + L, part: L, kind: 'flap', k: P.flap.k, x: P.a[P.flap.k][0] + P.flap.ex, y: P.a[P.flap.k][1], att: P.flap.ex > 0 ? 'left' : 'right' });
  }

  // The camera in each state: tilt of the table (negative values are not used), spin about the vertical.
  const CAMS = [{ pitch: 14, spin: 0 }, { pitch: 14, spin: 0 }, { pitch: 40, spin: 0 }, { pitch: 60, spin: 28 }, { pitch: 60, spin: 28 }, { pitch: 58, spin: 14 }, { pitch: 56, spin: 0 }, { pitch: 54, spin: -20 }, { pitch: 140, spin: 160 }, { pitch: 52, spin: 160 }];
  const DURATIONS = [1800, 2600, 1800, 1500, 2200, 1800, 1800, 2400, 3200];
  const STEPS = DURATIONS.length + 1;

  function create(host) {
    const svg = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Previous step">${svg('M18 3 5 20l13 17')}</button>
      <div class="mk-stage"><div class="mk-cam"><div class="mk-scene"></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next step">${svg('M6 3l13 17L6 37')}</button></div>`;
    const stage = host.querySelector('.mk-stage'), cam = host.querySelector('.mk-cam'), scene = host.querySelector('.mk-scene');
    let step = 0, busy = false, disposed = false, s = 100;
    const els = {};

    function build() {
      for (const k of CELLS) {
        const e = document.createElement('div'); e.className = 'mk-cell';
        const P = PARTS[k.part];
        if (k.kind === 'flap') {
          const shape = mirror => {
            const [x1, y1, x2, y2] = attachLine(k.att);
            const ax1 = mirror ? 100 - x1 : x1, ax2 = mirror ? 100 - x2 : x2;
            return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><polygon points="${flapPoints(k.att, mirror)}" fill="${mirror ? '#d6d2c8' : '#e9e5da'}" stroke="#333" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line x1="${ax1}" y1="${y1}" x2="${ax2}" y2="${y2}" stroke="#8d887c" stroke-width="1.2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>`;
          };
          e.innerHTML = `<div class="mk-flapface">${shape(false)}</div><div class="mk-flapface b">${shape(true)}</div>`;
        } else {
          // which sides are folds and which are cut edges
          const folds = {};
          let clip = '', mirrorClip = '', diag = '', diagMirror = '';
          const [a0, a1] = P.a;
          if (k.kind === 'wall') {
            const a = P.a[k.k];
            ['top', 'bottom', 'left', 'right'].forEach(n => { folds[n] = 'edge'; });
            folds[sideName([-a[0], -a[1]])] = 'fold';
            if (P.flap.wall === k.id) folds[sideName([P.flap.ex, 0])] = 'fold';
          } else {
            const a = P.a[k.k], b = P.a[1 - k.k];
            folds[sideName(a)] = 'fold'; folds[sideName([-b[0], -b[1]])] = 'edge';
            // the triangle of this half: the corner where the walls meet, the end of its own wall's edge, and the opposite corner
            const c = [(a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2], tip = [c[0] - b[0], c[1] - b[1]];       // c + e (the edge runs away from the corner)
            const pts = [c, tip, [-c[0], -c[1]]].map(p => [50 + 100 * p[0], 50 + 100 * p[1]]);
            clip = `polygon(${pts.map(p => p[0] + '% ' + p[1] + '%').join(',')})`;
            mirrorClip = `polygon(${pts.map(p => (100 - p[0]) + '% ' + p[1] + '%').join(',')})`;
            const [d0, d1] = [[50 + 100 * c[0], 50 + 100 * c[1]], [50 - 100 * c[0], 50 - 100 * c[1]]];
            const line = (m) => `<svg class="mk-diag" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="${m ? 100 - d0[0] : d0[0]}" y1="${d0[1]}" x2="${m ? 100 - d1[0] : d1[0]}" y2="${d1[1]}" stroke="#8d887c" stroke-width="1.4" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>`;
            diag = line(false); diagMirror = line(true);
          }
          const edges = mirrored => ['top', 'bottom', 'left', 'right'].map(side => {
            const real = mirrored ? ({ left: 'right', right: 'left' }[side] || side) : side;
            return `e-${side}-${folds[real] || 'none'}`;
          }).join(' ');
          const turns = POS[k.face].turns, back = BACK[k.face];
          const front = `<div class="mk-label" data-page="${k.face}" style="transform:rotate(${-90 * turns}deg)">${label(k.face)}</div>`;
          let rear = '';
          if (back?.letter) rear = `<div class="mk-letter" style="transform:rotate(${-90 * back.turns}deg)">${back.letter}</div>`;
          else if (back?.cover) rear = `<div class="mk-label" data-page="${back.cover}" style="transform:rotate(${-90 * back.turns}deg)"><span class="mk-m">${back.text}</span></div>`;
          else if (back?.quad) rear = `<div class="mk-label" data-page="Q" data-quad="${back.quad}" style="transform:rotate(${-90 * back.turns}deg)"><span class="mk-s">Bottom<br>image</span></div>`;
          e.innerHTML = `<div class="mk-face a ${edges(false)}"${clip ? ` style="clip-path:${clip}"` : ''}>${front}${diag}</div><div class="mk-face b ${edges(true)}"${mirrorClip ? ` style="clip-path:${mirrorClip}"` : ''}>${rear}${diagMirror}</div>`;
        }
        els[k.id] = e; scene.append(e);
      }
    }
    function size() {
      const W = stage.clientWidth || 600, H = stage.clientHeight || 400;
      s = Math.min(W * .8 / 5.4, H * .7 / 4.5);
      stage.style.setProperty('--cw', s + 'px'); stage.style.setProperty('--ch', s + 'px');
      for (const k of CELLS) els[k.id].style.cssText = `width:${s}px;height:${s}px;left:${-s / 2}px;top:${-s / 2}px`;
    }

    // What has been done at `at` steps (a fraction in between is a step in progress).
    function state(at) {
      const f = at - 1;
      const flip = at <= 1 ? 180 * at : at <= 2 ? 180 * (1 - ease(clamp(f / .3))) : 0;
      const u = clamp((at - 1.3) / .7);
      return {
        flip, phi: PHI * Math.sin(Math.PI * u), alpha: 90 * clamp(at - 2), beta: 90 * clamp(at - 3),
        q: { A: clamp(at - 4), B: clamp(at - 4), C: clamp(at - 5), D: clamp(at - 6) }, fold: clamp(at - 8)
      };
    }
    const sgnOf = (d, v) => Math.sign(d[0] * v[1] - d[1] * v[0]) || 1;
    // Rotation of a child about a hinge (flat sheet coordinates in face sizes): the child, which lies along `side`, swings towards the printed side (up = 1) or away from it.
    const fold = (p, d, side, deg, up) => about([p[0] * s, p[1] * s, 0], [d[0], d[1], 0], deg * up * sgnOf(d, side));
    // Where a part stands: turned the way it will stand in the carousel, and slid from its spread-out place (q = 0) to its place in the carousel (q = 1).
    function carry(P, q) {
      const x = (P.F0[0] + (P.F1[0] - P.F0[0]) * q) * s, y = (P.F0[1] + (P.F1[1] - P.F0[1]) * q) * s;
      return mul(move(x, y, 0), rot([0, 0, 1], P.psi));
    }
    function poses(st) {
      const M = {};
      for (const [L, P] of Object.entries(PARTS)) {
        const T = carry(P, st.q[L]);
        const [a0, a1] = P.a, n = Math.hypot(a0[0] + a1[0], a0[1] + a1[1]), dd = [(a0[0] + a1[0]) / n, (a0[1] + a1[1]) / n];
        const Mh = [0, 1].map(k => {
          const a = P.a[k], b = P.a[1 - k], sv = [(a[0] - b[0]) / 2, (a[1] - b[1]) / 2];
          return mul(T, about([0, 0, 0], [dd[0], dd[1], 0], st.phi * -1 * sgnOf(dd, sv)));
        });
        [0, 1].forEach(k => {
          M[P.floor + '~' + k] = Mh[k];
          const a = P.a[k], w = P.walls[k];
          const hinge = [a[0] / 2, a[1] / 2];
          M[w] = mul(Mh[k], fold(hinge, [-a[1], a[0]], a, st.alpha, 1));
        });
        const fl = P.flap, W = P.a[fl.k];
        const edge = [W[0] + fl.ex / 2, W[1]];
        M['f' + L] = mul(M[fl.wall], fold(edge, [0, 1], [fl.ex, 0], st.beta, 1));
      }
      return M;
    }
    // which way each flap is nudged: to the outside of its corner, where it lies against the back of the wall beside it
    const flapSign = {};
    function nudge() {
      const M = poses({ phi: 0, alpha: 90, beta: 90, q: { A: 1, B: 1, C: 1, D: 1 } });
      for (const [L, P] of Object.entries(PARTS)) {
        const m = mul(M['f' + L], move(CELLS.find(c => c.id === 'f' + L).x * s, CELLS.find(c => c.id === 'f' + L).y * s, 0));
        const c = apply(m, [0, 0, 0]), n = [m[2], m[6], m[10]], F = [P.F1[0] * s, P.F1[1] * s, 0];
        flapSign[L] = ((F[0] - c[0]) * n[0] + (F[1] - c[1]) * n[1] + (F[2] - c[2]) * n[2]) >= 0 ? -1 : 1;
      }
    }
    // The last step: the carousel closes into a booklet as in the preview. Each face moves by the rigid motion its preview model gives between t = 0 and t.
    const A4 = [s, 0, 0, 0, 0, 0, s, 0, 0, s, 0, s / 2, 0, 0, 0, 1], A4i = [1 / s, 0, 0, 0, 0, 0, 1 / s, -.5, 0, 1 / s, 0, 0, 0, 0, 0, 1];   // model (x, y up, z) to this table (x, y down, z up), in px
    const frame = f => [f.right[0], f.up[0], f.normal[0], f.center[0], f.right[1], f.up[1], f.normal[1], f.center[1], f.right[2], f.up[2], f.normal[2], f.center[2], 0, 0, 0, 1];
    const rigidInverse = m => { const r = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]], t = [m[3], m[7], m[11]]; return [r[0], r[1], r[2], -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2]), r[3], r[4], r[5], -(r[3] * t[0] + r[4] * t[1] + r[5] * t[2]), r[6], r[7], r[8], -(r[6] * t[0] + r[7] * t[1] + r[8] * t[2]), 0, 0, 0, 1]; };
    let start = null;
    function foldMatrices(t) {
      const pose = window.PREVIEW_FACES.pose;
      start = start || pose(0);
      const now = pose(t), out = {};
      for (const id of Object.keys(now)) {
        if (/-under|^pageX/.test(id)) continue;
        out[id] = mul(A4, mul(mul(frame(now[id]), rigidInverse(frame(start[id]))), A4i));
      }
      return out;
    }
    const camAt = at => {
      const i = Math.min(CAMS.length - 2, Math.max(0, Math.floor(at))), f = clamp(at - i), A = CAMS[i], B = CAMS[i + 1];
      return { pitch: A.pitch + (B.pitch - A.pitch) * f, spin: A.spin + (B.spin - A.spin) * f };
    };

    function draw(at) {
      const st = state(at), M = poses(st);
      const e = .002 * s, pts = [], G = st.fold > 0 ? foldMatrices(st.fold) : null;
      for (const k of CELLS) {
        const off = k.kind === 'flap' ? -.34 * e * flapSign[k.part] : e;      // walls and floors sit the preview model's hair off their plane, so the folded booklet stacks in the right order; a flap lies on the back of its wall, in the gap between the two glued walls, and goes with that wall when the carousel folds
        let P = mul(M[k.id], move(k.x * s, k.y * s, off));
        if (G) P = mul(G[k.kind === 'flap' ? 'page' + PARTS[k.part].walls[1 - PARTS[k.part].flap.k] : 'page' + k.face + (k.kind === 'half' && k.k ? '~' : '')], P);
        els[k.id].style.transform = css(P);
        for (const [sx, sy] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pts.push(apply(P, [sx * s, sy * s, 0]));
      }
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
      const c = camAt(at);
      const place = (z, dx, dy) => { cam.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotateX(${c.pitch.toFixed(2)}deg) rotateZ(${c.spin.toFixed(2)}deg) rotateY(${st.flip.toFixed(2)}deg) scale3d(${z.toFixed(4)},${z.toFixed(4)},${z.toFixed(4)}) translate(${(-mx).toFixed(1)}px,${(-my).toFixed(1)}px)`; };
      // fit by measuring where the pages really land on screen (turn, tilt and perspective included), so nothing is clipped
      const measure = () => {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const k of CELLS) { const q = els[k.id].getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
        return { w: r - l, h: b - t, x: (l + r) / 2, y: (t + b) / 2 };
      };
      const sr = stage.getBoundingClientRect();
      place(1, 0, 0);
      let m = measure();
      const zoom = clamp(Math.min(sr.width * .84 / Math.max(m.w, 1), sr.height * .8 / Math.max(m.h, 1)), .3, 2.4);
      // the zoom scales the scene inside the perspective, which would exaggerate it: move the eye back by the same factor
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
    build(); size(); nudge(); still(); text();
    const observer = new ResizeObserver(() => { if (!busy) { size(); nudge(); still(); } });
    observer.observe(stage);
    host.querySelectorAll('.sx-nav').forEach(b => b.onclick = () => go(+b.dataset.dir));
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    host.draw = draw;
    return () => { disposed = true; observer.disconnect(); document.removeEventListener('keydown', keyboard); };
  }

  // ---- the dialog ----
  let dialog = null, dispose = null, opening = false;
  async function open() {
    if (dialog || opening) return;
    opening = true;
    const PAGES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3', 'X1', 'X2', 'Q'];
    let images;
    try { images = await window.MakazeneGuideImages.render(PAGES, id => id === 'Q' ? 'page0' : 'page' + id); } finally { opening = false; }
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
    // the bottom image is printed in quarters, one on the back of each floor
    host.querySelectorAll('.mk-label[data-quad].has-img').forEach(l => {
      const img = l.querySelector('img'), q = l.dataset.quad;
      l.style.position = 'relative'; l.style.overflow = 'hidden';
      img.style.cssText = `position:absolute;max-width:none;width:200%;height:200%;left:${q[1] === 'r' ? '-100%' : '0'};top:${q[0] === 'b' ? '-100%' : '0'}`;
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
