/* The carousel for Menu → Preview (makers 9 and 10, whose four printed parts are identical), worked out from the printed
   nets in generatePDF(). Defines window.PREVIEW_FACES = { faces, pose } for preview.js / cube-view.js.

   Each part (A–D) is a cube corner: a floor square (face 3) with a wall (face 1 and face 2) folded up from two adjacent edges,
   the printed side inside. The four floors form a 2×2 base whose underside carries the bottom image; the walls are glued back
   to back in pairs (A2|B1, B2|C1, C2|D1; letters on their backs say which), so each pair is one double-sided partition.
   A1 and D2 face each other across the fourth partition, with the front and back covers printed on their backs.
   Seen from above, the base is  A D / B C  (the bottom image is printed to be read from underneath, so it is mirrored there).

   FOLDING. Every floor can be creased along its diagonal through the corner where the two walls meet and folded as a mountain
   fold: the crease is pushed up and the two halves fall away from it. All the creases of a part meet at that corner, so each
   part is a rigid-faced vertex with four sectors (wall 90°, half floor 45°, half floor 45°, wall 90°) and one degree of
   freedom, the angle γ the halves drop below the flat floor (0 flat, 90° closed). In a frame whose x axis is the diagonal
   (c = √½) the two hinge edges are (c, ±c·cosγ, −c·sinγ) and the edge shared by the two walls, perpendicular to both, is
   (sinγ, 0, 1) (normalised). At γ = 90° the walls lie on top of each other and the floor halves, half squares, are folded
   into the same plane inside them, so the four parts, chained through the shared partitions, fold into a flat booklet:
   front cover, the eight wall squares with the floors between, back cover.
   pose(t) gives every face's place for t from 0 (assembled) to 1 (folded).

   Units: a square's edge is 1; x right, y up, z towards the viewer; the model is centred on the origin. */
(function () {
  'use strict';

  // Net of each part as printed on the front of the sheet (maker 9): [column, row (upwards), quarter-turns (anticlockwise) of
  // the image] for face 1, 2, 3. `sides` are the sides of the base the walls stand on; `cell` where the part's floor lies.
  // `back` (parts A and D, which carry the covers on the back of face 1 / face 2): how the sheet is turned over to print the
  // back (on its 'short' or 'long' edge) and the quarter turns of the cover image there.
  const PARTS = {
    A: { net: [[3, 1, 2], [2, 2, 1], [3, 2, 1]], sides: ['E', 'S'], cell: [-1, -1], quadrant: 'tr', back: { flip: 'short', turns: 2 } },
    B: { net: [[2, 1, 0], [3, 0, 3], [2, 0, 3]], sides: ['N', 'E'], cell: [-1, 1], quadrant: 'br' },
    C: { net: [[0, 0, 1], [1, 1, 0], [1, 0, 0]], sides: ['W', 'N'], cell: [1, 1], quadrant: 'bl' },
    D: { net: [[1, 2, 3], [0, 1, 2], [0, 2, 2]], sides: ['S', 'W'], cell: [1, -1], quadrant: 'tl', back: { flip: 'short', turns: 2 } }
  };
  const ORDER = ['A', 'B', 'C', 'D'];
  const SIDE = { E: [1, 0, 0], W: [-1, 0, 0], N: [0, 0, -1], S: [0, 0, 1] };   // in the plan, from above
  const UP = [0, 1, 0];
  const PIVOT = [0, -0.5, 0];        // the corner where all four parts meet, at floor level
  const EPSILON = 0.002;             // keeps the two sides of a partition from fighting over their plane
  const STACK = 0.01;                // thickness of one layer once folded flat (the booklet is then about a tenth of a page thick)

  const add = (a, b) => a.map((n, i) => n + b[i]);
  const sub = (a, b) => a.map((n, i) => n - b[i]);
  const mul = (a, k) => a.map(n => n * k);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => mul(a, 1 / Math.hypot(...a));
  const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];

  // 3×3 matrices, row-major arrays of 9
  const fromColumns = (a, b, c) => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
  const transpose = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const times = (a, b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return r; };
  const apply = (m, v) => [dot(m.slice(0, 3), v), dot(m.slice(3, 6), v), dot(m.slice(6, 9), v)];
  const rx = g => [1, 0, 0, 0, Math.cos(g), -Math.sin(g), 0, Math.sin(g), Math.cos(g)];
  const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  function build(parts = PARTS) {
    const faces = {}, kinds = {};
    const order = ORDER;
    for (const [letter, part] of Object.entries(parts)) {
      const [f1, f2, f3] = part.net;
      const away = [f1, f2].map(f => [f[0] - f3[0], f[1] - f3[1]]);            // in the net, from the floor to each wall
      const P = part.sides.map(s => SIDE[s]);                                  // the same, in the plan
      // Where the net's right (u) and up (v) directions point on the floor.
      const U = add(mul(P[0], away[0][0]), mul(P[1], away[1][0]));
      const V = add(mul(P[0], away[0][1]), mul(P[1], away[1][1]));
      if (cross(U, V)[1] !== 1) throw new Error('Part ' + letter + ' would be mirrored.');
      const plan = n => add(mul(U, n[0]), mul(V, n[1]));                       // net direction → plan
      const floor = [part.cell[0] / 2, -0.5, part.cell[1] / 2];
      const turned = (r, u, v) => ({                                           // image axes after r anticlockwise quarter turns
        right: add(mul(u, COS[r]), mul(v, SIN[r])), up: add(mul(u, -SIN[r]), mul(v, COS[r]))
      });
      const check = (id, f) => {
        if (cross(f.right, f.up).some((n, i) => n !== f.normal[i])) throw new Error(id + ' would be mirrored.');
        return f;
      };
      const edges = [mul(P[1], -1), mul(P[0], -1)];                            // floor edge each wall hangs from, away from the corner
      kinds[letter] = { edges };

      // The floor is two triangles, one each side of the diagonal through the corner, so that it can fold. Each belongs to
      // the wall on its hinge edge. `clip` are its corners as fractions of the square (CSS: y down).
      const halves = (id, f, image, quadrant) => [0, 1].forEach(k => {
        const corner = [dot(sub(PIVOT, f.center), f.right), dot(sub(PIVOT, f.center), f.up)];   // the shared corner, ±½
        const at = (a, b) => [0.5 + a, 0.5 - b];
        const e = [dot(edges[k], f.right), dot(edges[k], f.up)];
        const key = id + (k ? '~' : '');
        faces[key] = {
          ...(image ? { image, quadrant } : {}), ...f, half: k,
          clip: [at(corner[0], corner[1]), at(corner[0] + e[0], corner[1] + e[1]), at(-corner[0], -corner[1])]
        };
      });
      // Floor, printed side up, and its underside showing a quarter of the bottom image (read from below, north up).
      const top = check('page' + letter + '3', { ...turned(f3[2], U, V), normal: UP, center: add(floor, mul(UP, EPSILON)) });
      halves('page' + letter + '3', top, 'page' + letter + '3');
      const under = check('page' + letter + '3-under', { right: [-1, 0, 0], up: [0, 0, -1], normal: [0, -1, 0], center: add(floor, mul(UP, -EPSILON)) });
      halves('page' + letter + '3-under', under, 'page0', part.quadrant);

      // Walls: the net square beyond the hinge folds up, so the direction away from the hinge becomes "up" in space.
      [0, 1].forEach(k => {
        const a = away[k], w = [-a[1], a[0]];                                  // across the wall, in the net
        const toSpace = e => add(mul(UP, e[0] * a[0] + e[1] * a[1]), plan(mul(w, e[0] * w[0] + e[1] * w[1])));
        const normal = mul(P[k], -1);                                           // printed side faces into the cell
        const id = 'page' + letter + (k + 1);
        const center = add(add(floor, mul(P[k], 0.5)), mul(UP, 0.5));
        faces[id] = check(id, {
          ...turned(part.net[k][2], toSpace([1, 0]), toSpace([0, 1])), normal, center: add(center, mul(normal, EPSILON)), wall: k
        });
        // Front cover on the back of face 1 of the first part, back cover on the back of face 2 of the last.
        const cover = (letter === order[0] && k === 0) ? 'pageX1' : (letter === order[order.length - 1] && k === 1) ? 'pageX2' : null;
        if (cover) {
          const back = mul(normal, -1), r = toSpace([1, 0]), u = toSpace([0, 1]);
          // The back of the sheet seen from behind: turned over on the short edge it is mirrored left–right, on the long edge top–bottom.
          const seen = part.back.flip === 'short' ? [mul(r, -1), u] : [r, mul(u, -1)];
          faces[cover] = check(cover, { ...turned(part.back.turns, ...seen), normal: back, center, wall: k, offset: 0 });   // no offset: it sits between the two walls back to back, hidden until folded
        }
      });
    }
    return { faces, kinds };
  }

  // Rotation about the pivot of each face of one part for lift γ (see the comment at the top).
  function partPoses(edges, gamma) {
    const d = unit(add(edges[0], edges[1]));
    const xLocal = d, zLocal = UP, yLocal = cross(zLocal, xLocal);
    const frame = fromColumns(xLocal, yLocal, zLocal);
    const plus = dot(edges[0], yLocal) > 0 ? 0 : 1;                            // the wall whose edge lies on the +y side
    const c = Math.SQRT1_2, s0 = [0, 0, 1];
    const s = unit([-Math.sin(gamma), 0, 1]);
    const wall = sign => {                                                     // sign = +1 for the +y wall
      const flat = [c, sign * c, 0], bent = [c, sign * c * Math.cos(gamma), c * Math.sin(gamma)];
      return times(fromColumns(bent, s, cross(bent, s)), transpose(fromColumns(flat, s0, cross(flat, s0))));
    };
    const local = [null, null];
    local[plus] = { wall: wall(1), half: rx(gamma) };
    local[1 - plus] = { wall: wall(-1), half: rx(-gamma) };
    return local.map(({ wall: w, half }) => ({ wall: times(frame, times(w, transpose(frame))), half: times(frame, times(half, transpose(frame))) }));
  }

  // Poses of all four parts with the chain of shared partitions held together (the first partition stays put).
  function chain(kinds, gamma) {
    const result = {};
    let target = IDENTITY;                           // where the next part's first wall must be
    ORDER.forEach(letter => {
      const own = partPoses(kinds[letter].edges, -gamma);       // the crease is a mountain fold: the diagonal rises, the halves fall away from it
      const G = times(target, transpose(own[0].wall));                          // brings this part's wall 1 to the target
      if (letter === ORDER[0]) {                                                // the first part: hold its wall 2 instead
        const H = transpose(own[1].wall);
        result[letter] = own.map(o => ({ wall: times(H, o.wall), half: times(H, o.half) }));
      } else result[letter] = own.map(o => ({ wall: times(G, o.wall), half: times(G, o.half) }));
      target = result[letter][1].wall;
    });
    return result;
  }

  function model(parts = PARTS) {
    const { faces, kinds } = build(parts);
    const base = {};                                 // each face without its small offset
    for (const [id, f] of Object.entries(faces)) base[id] = { ...f, center: sub(f.center, mul(f.normal, f.offset ?? EPSILON)) };

    // Where each face sits in the stack of the closed booklet (in STACK units, along the booklet's normal N0, which points
    // out of the front cover): cover, wall 1, wall 2 of A, … , wall 2 of D, cover. The folded floor halves lie between the
    // two walls of their part: outer sides of the floor outermost, printed sides inside.
    const closed = chain(kinds, Math.PI / 2);
    const owner = id => id === 'pageX1' ? ORDER[0] : id === 'pageX2' ? ORDER[ORDER.length - 1] : id[4];
    const rotation = (poses, id) => { const f = faces[id], q = poses[owner(id)][f.wall !== undefined ? f.wall : f.half]; return f.wall !== undefined ? q.wall : q.half; };
    const N0 = apply(rotation(closed, 'pageX1'), faces.pageX1.normal);                // out of the front cover
    const sign = {};                                                                    // +1 if the closed face looks the way its own offset points
    const level = { pageX1: 9, pageX2: 0 };
    ORDER.forEach((letter, i) => {
      level['page' + letter + '1'] = 8 - 2 * i; level['page' + letter + '2'] = 7 - 2 * i;
      const mid = 7.5 - 2 * i, facing = id => dot(apply(rotation(closed, id), faces[id].normal), N0) > 0;
      for (const k of [0, 1]) for (const [name, outer] of [['3', 0.125], ['3-under', 0.375]]) {
        const id = 'page' + letter + name + (k ? '~' : '');
        level[id] = mid + (facing(id) ? 1 : -1) * outer * (name === '3' ? -1 : 1);       // undersides outermost, printed sides inside
      }
    });
    for (const id of Object.keys(faces)) sign[id] = dot(apply(rotation(closed, id), faces[id].normal), N0) > 0 ? 1 : -1;

    function pose(t) {
      const poses = chain(kinds, t * Math.PI / 2), result = {};
      // The layers only spread into a stack as the booklet closes, so the hinges stay together while it folds.
      const k = Math.min(1, Math.max(0, (t - 0.6) / 0.4)), settle = k * k * (3 - 2 * k);
      for (const [id, f] of Object.entries(base)) {
        const q = rotation(poses, id), normal = apply(q, f.normal);
        const w = (1 - settle) * (f.offset ?? EPSILON) + settle * STACK * level[id] * sign[id];                // offset along the normal; at t = 1 it stacks the booklet
        result[id] = {
          clip: f.clip, right: apply(q, f.right), up: apply(q, f.up), normal,
          center: add(add(PIVOT, apply(q, sub(f.center, PIVOT))), mul(normal, w))
        };
      }
      return result;
    }
    return { faces, pose };
  }

  window.MakazeneCarousel = { build: parts => build(parts).faces, model, PARTS };
  const assembled = model();
  window.PREVIEW_FACES = { faces: assembled.faces, pose: assembled.pose };
})();
