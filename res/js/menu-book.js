/* "Make a zine" and "Helper tools" menus: a little book you can leaf through, one spread per zine format.
   Left page: a drawing of the sheet and the finished zine. Right page: what it is and a link to make it.
   The contents list (the <li data-art> items in the page) is real HTML, so it works without scripting. */
(function () {
  'use strict';
  const INK = '#1c1a17', RED = '#b3261e', CREAM = '#e8dfc6', YELLOW = '#e9c46a', WHITE = '#fffdf7';
  const PALETTE = [CREAM, RED, WHITE, YELLOW, INK];
  const W = 320, H = 400;                                   // viewBox of the drawings

  // ---------- drawings ----------
  const pick = i => PALETTE[(i * 7 + 3) % PALETTE.length];
  const rect = (x, y, w, h, fill, extra = '') =>
    `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" ${extra}/>`;
  const doodle = (x, y, w, h, i) => {                        // a tiny "picture" inside a page
    const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.22;
    const kind = i % 3, dark = pick(i) === INK;
    const c = dark ? WHITE : INK;
    if (kind === 0) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c}" stroke-width="2"/>`;
    if (kind === 1) return `<path d="M${cx - r} ${cy + r} L${cx} ${cy - r} L${cx + r} ${cy + r}Z" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
    return `<path d="M${cx - r} ${cy - r / 2} H${cx + r} M${cx - r} ${cy + r / 2} H${cx + r}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;
  };

  // The finished zine lying open at a spread: two facing pages at the zine's real proportions (pr = width / height),
  // the cover showing as a rim, and a stack of leaves whose thickness follows the page count.
  function bookArt(o) {
    const w = Math.min(138, 270 * o.pr), h = w / o.pr, x0 = W / 2 - w, y0 = (H - h) / 2 - 12;
    const leaves = Math.min(6, Math.max(2, Math.round(o.n / 3)));
    let s = `<rect x="${x0 - 5}" y="${y0 + 9}" width="${2 * w + 22}" height="${h + 8}" fill="rgba(0,0,0,.14)"/>`;
    s += rect(x0 - 12, y0 - 7, 2 * w + 24, h + 16, RED);                              // the cover, seen as a rim
    for (let k = leaves; k >= 1; k--) {                                              // the leaves beneath each page
      s += rect(x0 - k * 1.6, y0 + k * 1.2, w, h, CREAM, 'stroke-width="1"') + rect(x0 + w + k * 1.6, y0 + k * 1.2, w, h, CREAM, 'stroke-width="1"');
    }
    s += rect(x0, y0, w, h, WHITE) + rect(x0 + w, y0, w, h, WHITE);
    // a picture on the left page, a caption and a small picture on the right
    const m = Math.min(w, h) * 0.1, iw = w - 2 * m, ih = Math.min(h - 2 * m, iw / (o.pr > 1 ? 1.2 : 0.9));
    s += `<rect x="${x0 + m}" y="${y0 + m}" width="${iw}" height="${ih}" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/>` +
         `<path d="M${x0 + m} ${y0 + m + ih} L${x0 + m + iw * .38} ${y0 + m + ih * .38} L${x0 + m + iw * .62} ${y0 + m + ih * .7} L${x0 + m + iw * .78} ${y0 + m + ih * .5} L${x0 + m + iw} ${y0 + m + ih}Z" fill="${INK}"/>` +
         `<circle cx="${x0 + m + iw * .75}" cy="${y0 + m + ih * .24}" r="${Math.min(iw, ih) * .1}" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>`;
    const rx = x0 + w + m, lines = Math.max(3, Math.floor((h - 2 * m) / 14) - 2);
    for (let i = 0; i < Math.min(lines, 8); i++) {
      const ly = y0 + m + 6 + i * 13, lw = (iw) * (i % 3 === 2 ? .6 : 1);
      s += `<path d="M${rx} ${ly} H${rx + lw}" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>`;
    }
    s += `<rect x="${rx}" y="${y0 + h - m - ih * .42}" width="${iw * .42}" height="${ih * .42}" fill="${CREAM}" stroke="${INK}" stroke-width="2"/>`;
    // the gutter: shading either side of the spine, and the spine itself
    s += `<rect x="${x0 + w - 14}" y="${y0}" width="14" height="${h}" fill="url(#gutL)"/><rect x="${x0 + w}" y="${y0}" width="14" height="${h}" fill="url(#gutR)"/>` +
         `<path d="M${x0 + w} ${y0} V${y0 + h}" stroke="${INK}" stroke-width="2"/>`;
    s += `<text x="${W - 22}" y="${H - 20}" text-anchor="end" font-family="Courier New, monospace" font-size="13" fill="${INK}">${o.n} pages</text>`;
    return s;
  }

  // a tiny orthographic 3D drawer for the solids and the carousel
  function project(faces, yaw, pitch, scale, cx, cy, extra) {
    const cy_ = Math.cos(yaw), sy_ = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const rot = ([x, y, z]) => {
      const x1 = x * cy_ + z * sy_, z1 = -x * sy_ + z * cy_;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    };
    const out = [];
    for (const f of faces) {
      const back = f.n && rot(f.n)[2] <= 0.001;
      if (back && !f.inside) continue;                       // back face of a convex solid
      const p = f.pts.map(rot);
      out.push({ layer: back ? -1 : f.layer, z: p.reduce((a, q) => a + q[2], 0) / p.length, fill: back ? f.inside : f.fill, pts: p.map(q => [cx + q[0] * scale, cy - q[1] * scale]), sw: f.sw });
    }
    out.sort((a, b) => (a.layer || 0) - (b.layer || 0) || a.z - b.z);
    // extra(to): more drawing on top, where to([x, y, z]) gives the point on the page
    const to = q => { const r = rot(q); return [cx + r[0] * scale, cy - r[1] * scale]; };
    return out.map(f => `<path d="M${f.pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L')}Z" fill="${f.fill}" stroke="${INK}" stroke-width="${f.sw === undefined ? 2.5 : f.sw}" stroke-linejoin="round"/>`).join('') + (extra ? extra(to) : '');
  }

  // Give every face a colour different from all the faces it shares an edge with (greedy colouring, most constrained first).
  function colourFaces(faces, palette = [YELLOW, RED, WHITE, '#cdbb8e', INK]) {
    const key = p => p.map(v => Math.round(v * 20)).join(',');
    const owners = new Map();
    faces.forEach((f, i) => f.pts.forEach((p, k) => {
      const a = key(p), b = key(f.pts[(k + 1) % f.pts.length]), e = a < b ? a + '|' + b : b + '|' + a;
      if (!owners.has(e)) owners.set(e, []);
      owners.get(e).push(i);
    }));
    const near = faces.map(() => new Set());
    for (const list of owners.values()) for (const i of list) for (const j of list) if (i !== j) near[i].add(j);
    const colour = faces.map(() => -1);
    for (let step = 0; step < faces.length; step++) {
      let best = -1, bestSat = -1, bestDeg = -1;
      faces.forEach((_, i) => {
        if (colour[i] >= 0) return;
        const sat = new Set([...near[i]].map(j => colour[j]).filter(c => c >= 0)).size;
        if (sat > bestSat || (sat === bestSat && near[i].size > bestDeg)) { best = i; bestSat = sat; bestDeg = near[i].size; }
      });
      const used = new Set([...near[best]].map(j => colour[j])), count = palette.map((_, c) => colour.filter(x => x === c).length);
      let c = -1;                                                  // of the colours still allowed, the least used so far
      palette.forEach((_, k) => { if (!used.has(k) && (c < 0 || count[k] < count[c])) c = k; });
      colour[best] = c < 0 ? 0 : c;
    }
    faces.forEach((f, i) => { f.fill = palette[colour[i]]; });
    return faces;
  }

  function polyhedron(verts, normals, colour) {
    const faces = [];
    for (const n of normals) {
      const d = v => v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
      const m = Math.max(...verts.map(d));
      const on = verts.filter(v => d(v) > m - 1e-6);
      const len = Math.hypot(...n), u = n.map(a => a / len);
      const a = Math.abs(u[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
      let e1 = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
      const l1 = Math.hypot(...e1); e1 = e1.map(q => q / l1);
      const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
      const c = [0, 1, 2].map(k => on.reduce((s, v) => s + v[k], 0) / on.length);
      const ang = v => { const r = [v[0] - c[0], v[1] - c[1], v[2] - c[2]]; return Math.atan2(r[0] * e2[0] + r[1] * e2[1] + r[2] * e2[2], r[0] * e1[0] + r[1] * e1[1] + r[2] * e1[2]); };
      on.sort((p, q) => ang(p) - ang(q));
      faces.push({ pts: on, n: u, fill: colour(on.length, n, faces.length) });
    }
    return faces;
  }
  const sgn = [-1, 1];
  const cubeFaces = () => polyhedron(
    sgn.flatMap(x => sgn.flatMap(y => sgn.map(z => [x, y, z]))),
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    (_, __, i) => [RED, CREAM, YELLOW, WHITE, INK, CREAM][i % 6]);
  const solidArt = (faces, yaw, pitch, scale) => project(faces, yaw, pitch, scale, 160, 190);

  // The solids folded straight from their printed nets, exactly as Menu → Preview does (every hinge 45°), with the
  // triangles left open. The nets are the ones in makers/index07.html and index08.html.
  function netFaces(net) {
    const ids = Object.keys(net), cells = new Map(ids.map(id => [net[id].at.join(), id]));
    const add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map(v => v * k);
    const frames = { [ids[0]]: { c: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] } }, queue = [ids[0]];
    const cs = Math.SQRT1_2, steps = [[1, 0, 'u', 1], [-1, 0, 'u', -1], [0, -1, 'v', 1], [0, 1, 'v', -1]];
    while (queue.length) {
      const id = queue.shift(), f = frames[id];
      for (const [dc, dr, name, sign] of steps) {
        const next = cells.get([net[id].at[0] + dc, net[id].at[1] + dr].join());
        if (next === undefined || frames[next]) continue;
        const d = mul(f[name], sign), along = add(mul(d, cs), mul(f.n, -cs));
        const child = { c: add(add(f.c, mul(d, .5)), mul(along, .5)), u: f.u, v: f.v, n: add(mul(f.n, cs), mul(d, cs)) };
        child[name] = mul(along, sign);
        frames[next] = child; queue.push(next);
      }
    }
    const mid = mul(ids.map(id => frames[id].c).reduce(add), 1 / ids.length);
    return colourFaces(ids.map((id, i) => {
      const f = frames[id], c = add(f.c, mul(mid, -1));
      const corner = (a, b) => add(c, add(mul(f.u, a / 2), mul(f.v, b / 2)));
      return { pts: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n: f.n, fill: CREAM, inside: '#d6cfba' };
    }));
  }
  const rhombiNet = lowerShift => {
    const net = {};
    for (let p = 0; p < 8; p++) net['p' + p] = { at: [p, 2] };
    for (let p = 8; p < 12; p++) net['p' + p] = { at: [(p - 8) * 2, 1] };
    for (let p = 12; p < 16; p++) net['p' + p] = { at: [lowerShift + (p - 12) * 2, 3] };
    net.p16 = { at: [2, 0] };
    net.p17 = { at: [2 + lowerShift, 4] };
    return net;
  };

  // The carousel as Menu → Preview builds it (carousel-model.js): four square floors side by side and four square walls
  // crossing in the middle, each wall printed on both sides. One entry per face: centre, right, up and outward normal,
  // in units of a face's edge.
  const CAROUSEL = [[-0.5,-0.498,-0.5,-1,0,0,0,0,1,0,1,0],[-0.5,-0.502,-0.5,-1,0,0,0,0,-1,0,-1,0],[-0.002,0,-0.5,0,0,1,0,1,0,-1,0,0],[0,0,-0.5,0,0,-1,0,1,0,1,0,0],[-0.5,0,-0.002,-1,0,0,0,1,0,0,0,-1],[-0.5,-0.498,0.5,0,0,1,1,0,0,0,1,0],[-0.5,-0.502,0.5,-1,0,0,0,0,-1,0,-1,0],[-0.5,0,0.002,1,0,0,0,1,0,0,0,1],[-0.002,0,0.5,0,0,1,0,1,0,-1,0,0],[0.5,-0.498,0.5,1,0,0,0,0,-1,0,1,0],[0.5,-0.502,0.5,-1,0,0,0,0,-1,0,-1,0],[0.002,0,0.5,0,0,-1,0,1,0,1,0,0],[0.5,0,0.002,1,0,0,0,1,0,0,0,1],[0.5,-0.498,-0.5,0,0,-1,-1,0,0,0,1,0],[0.5,-0.502,-0.5,-1,0,0,0,0,-1,0,-1,0],[0.5,0,-0.002,-1,0,0,0,1,0,0,0,-1]];
  function carouselArt(big) {
    let fl = 0;
    const faces = CAROUSEL.map(([cx, cy, cz, rx, ry, rz, ux, uy, uz, nx, ny, nz], i) => {
      const c = [cx, cy, cz], r = [rx, ry, rz], u = [ux, uy, uz];
      const pt = (a, b) => c.map((v, k) => v + a * r[k] / 2 + b * u[k] / 2);
      const floor = Math.abs(ny) > .5;
      return { pts: [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], n: [nx, ny, nz], fill: floor ? [YELLOW, CREAM, RED, WHITE][fl++ % 4] : (i % 2 ? WHITE : CREAM) };
    });
    return project(colourFaces(faces), .62, .55, big ? 112 : 92, 160, 205);
  }

  function neverArt() {                                         // four pictures chained in a loop
    let s = '', r = 62;
    const pos = [[0, -r], [r, 0], [0, r], [-r, 0]];
    pos.forEach(([x, y], i) => { s += `<g transform="rotate(${i * 12 - 18} ${160 + x} ${190 + y})">${rect(160 + x - 34, 190 + y - 34, 68, 68, pick(i + 2))}${doodle(160 + x - 34, 190 + y - 34, 68, 68, i)}</g>`; });
    s += `<path d="M232 120 A 96 96 0 0 1 258 205" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round"/><path d="M248 196 L259 210 L270 196" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
         `<path d="M88 260 A 96 96 0 0 1 62 175" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round"/><path d="M52 184 L61 170 L74 183" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
    return s;
  }

  function doublingArt() {                                      // three posters, each double the last, stacked with arrows
    const u = 6, cx = 160, gap = 34;
    const sizes = [[14, 10], [14, 20], [28, 20]];
    let s = '', y = 16;
    sizes.forEach(([w, h], i) => {
      w *= u; h *= u;
      s += rect(cx - w / 2, y, w, h, pick(i + 2)) + doodle(cx - w / 2, y, w, h, i);
      y += h;
      if (i < 2) {
        const a = y + 5, b = y + gap - 5;
        s += `<path d="M${cx} ${a} V${b}" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round"/>` +
             `<path d="M${cx - 9} ${b - 10} L${cx} ${b} L${cx + 9} ${b - 10}" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
             `<text x="${cx + 18}" y="${y + gap / 2 + 6}" font-family="sans-serif" font-size="18" font-weight="bold" fill="${RED}">×2</text>`;
        y += gap;
      }
    });
    return s;
  }

  // The 40-page spiral zine: the open zine in front, and behind it the A3 sheet as it is cut, its 20 pages hanging together
  // in one long strip that winds in to the middle (red: the cuts, dashed: the folds, and the strip's path through the pages).
  function spiralArt() {
    const cells = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [3, 4], [2, 4], [1, 4], [0, 4], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [1, 3], [1, 2]];
    const cw = 48, ch = cw * 7 / 5, ox = 160 - 2 * cw, oy = 16, at = (c, r) => cells.findIndex(([a, b]) => a === c && b === r);
    let s = `<g transform="rotate(-4 160 150)">`;
    cells.forEach(([c, r], i) => { s += `<rect x="${ox + c * cw}" y="${oy + r * ch}" width="${cw}" height="${ch}" fill="${[CREAM, WHITE, YELLOW][i % 3]}" stroke="none"/>`; });
    let fold = '', cut = '';
    cells.forEach(([c, r], i) => {
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const j = at(c + dc, r + dr);
        if (j < 0) continue;
        const x = ox + (c + dc) * cw, y = oy + (r + dr) * ch, d = dc ? `M${x} ${y}v${ch}` : `M${x} ${y}h${cw}`;
        if (Math.abs(i - j) === 1) fold += d; else cut += d;
      }
    });
    s += `<path d="${fold}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3" opacity=".6"/><path d="${cut}" stroke="${RED}" stroke-width="4" stroke-linecap="round"/>`;
    s += `<path d="M${cells.map(([c, r]) => `${ox + (c + .5) * cw} ${oy + (r + .5) * ch}`).join('L')}" fill="none" stroke="${INK}" stroke-width="2" opacity=".35" stroke-linejoin="round"/>`;
    s += `<rect x="${ox}" y="${oy}" width="${4 * cw}" height="${5 * ch}" fill="none" stroke="${INK}" stroke-width="2.5"/></g>`;
    return s + `<g transform="translate(160 296) scale(.86) translate(-160 -200)">${openBook({ n: 40, pr: 5 / 7 })}</g>`;
  }

  // The 24-square-page zine: the open zine in front, and behind it the A4 sheet, a 6 x 4 grid of square pages (red: the slits, dashed: the folds).
  function twentyFourArt() {
    const cw = 40, ox = 160 - 3 * cw, oy = 18;
    const cuts = ['FCCCCF', 'CFFCCC', 'FCCCCF'];                       // horizontal edges between rows r and r+1, per column: F fold, C slit
    let s = `<g transform="rotate(-4 160 150)">`;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) s += `<rect x="${ox + c * cw}" y="${oy + r * cw}" width="${cw}" height="${cw}" fill="${[CREAM, WHITE, YELLOW][(r * 6 + c) % 3]}" stroke="none"/>`;
    let fold = '', cut = '';
    for (let r = 1; r < 4; r++) for (let c = 0; c < 6; c++) { const d = `M${ox + c * cw} ${oy + r * cw}h${cw}`; if (cuts[r - 1][c] === 'C') cut += d; else fold += d; }
    for (let c = 1; c < 6; c++) for (let r = 0; r < 4; r++) { const d = `M${ox + c * cw} ${oy + r * cw}v${cw}`; if (c === 2 && (r === 1 || r === 2)) cut += d; else fold += d; }
    s += `<path d="${fold}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="4 3" opacity=".6"/><path d="${cut}" stroke="${RED}" stroke-width="4" stroke-linecap="round"/>`;
    s += `<rect x="${ox}" y="${oy}" width="${6 * cw}" height="${4 * cw}" fill="none" stroke="${INK}" stroke-width="2.5"/></g>`;
    return s + `<g transform="translate(160 288) scale(.9) translate(-160 -200)">${openBook({ n: 24, pr: 1 })}</g>`;
  }

  // A zine lying open at a spread, seen from a little above: thin paper, full-bleed pictures, pages curling a little into
  // the gutter. pr = page width / height, n = page count (the stack's thickness). With `flap`, the right page is a folded
  // landscape page with its flap opened out, and the flap carries the sun (the fold-in-pages zine).
  function openBook({ pr, n, flap }) {
    const f = [], D = 1.3, W3 = D * pr, N = 12, BAND = '#f3ecd8';
    const dip = x => .08 * (1 - Math.exp(-5 * Math.abs(x) / W3));                      // pages sink into the gutter
    const surf = (side, z, u0 = 0, u1 = 1) => [...Array(N + 1).keys()].map(i => { const x = side * W3 * (u0 + (u1 - u0) * i / N); return [x, dip(x) + .004, z]; });
    const on = (side, u0, u1, v0, v1) => [...surf(side, D * (v0 - .5), u0, u1), ...surf(side, D * (v1 - .5), u0, u1).reverse()];   // a rectangle drawn on a page
    const uv = (side, u, v) => [side * W3 * u, dip(side * W3 * u) + .006, D * (v - .5)];
    const th = .015 + .004 * n, edges = n > 8 ? 2 : 1;                                  // a zine is thin paper
    for (const side of [-1, 1]) {
      const top = surf(side, D / 2).map(([x, y, z]) => [x, y - .004, z]);
      f.push({ layer: 1, fill: BAND, pts: [...top, ...top.map(([x, y, z]) => [x, y - th, z]).reverse()] });
      for (let k = 1; k <= edges; k++) {                                               // leaf edges
        const line = top.map(([x, y, z]) => [x, y - k * th / (edges + 1), z]);
        f.push({ layer: 2, fill: 'none', pts: [...line, ...line.slice().reverse()], sw: 1.4 });
      }
    }
    // left page: a sunny range of mountains, full bleed
    f.push({ layer: 3, fill: YELLOW, pts: on(-1, 0, 1, 0, 1) });
    f.push({ layer: 5, fill: WHITE, sw: 2, pts: [...Array(15).keys()].map(i => { const t = i / 14 * Math.PI * 2; return uv(-1, .68 + .1 * Math.cos(t), .24 + .1 * pr * Math.sin(t)); }) });
    f.push({ layer: 5, fill: INK, pts: [...[[0, .7], [.26, .4], [.46, .62], [.7, .36], [1, .66]].map(([u, v]) => uv(-1, u, v)), ...surf(-1, D / 2, 1, 0)] });
    // right page: a big pale sun on red (the flap, when open, carries the sun instead)
    f.push({ layer: 3, fill: RED, pts: on(1, 0, 1, 0, 1) });
    const sun = (from, to, map) => [...Array(17).keys()].map(i => { const t = from + (to - from) * i / 16; return map(.3 * Math.cos(t), .3 * pr * Math.sin(t)); });
    if (!flap) f.push({ layer: 5, fill: CREAM, sw: 2, pts: sun(0, Math.PI * 2, (du, dv) => uv(1, .5 + du, .46 + dv)) });
    f.push({ layer: 5, fill: INK, pts: on(1, 0, 1, .82, 1) });
    if (flap) {                                                                         // the other half of the page, opened out
      const ang = Math.PI * .3, hinge = dip(W3) + .004, fp = (x, z) => [W3 + x * W3 * Math.cos(ang), hinge + x * W3 * Math.sin(ang), D * (z - .5)];
      f.push({ layer: 6, fill: RED, pts: [fp(0, 0), fp(1, 0), fp(1, 1), fp(0, 1)] });
      f.push({ layer: 7, fill: CREAM, sw: 2, pts: sun(0, Math.PI * 2, (du, dv) => fp(.5 + du, .46 + dv)) });
      f.push({ layer: 7, fill: INK, pts: [fp(0, .82), fp(1, .82), fp(1, 1), fp(0, 1)] });
    }
    if (flap) return project(f, .1, .95, 112, 128, 205);
    const k = Math.min(290 / (2 * W3), 150);                                              // seen from well above, so that square pages look square
    // the page count, handwritten in the sun on the right page: laid on the page, so it is drawn with the page's own axes
    const count = to => {
      const c = uv(1, .5, .46), a = to(c), ex = to([c[0] + 1, c[1], c[2]]), ez = to([c[0], c[1], c[2] + 1]);
      const m = [ex[0] - a[0], ex[1] - a[1], ez[0] - a[0], ez[1] - a[1]].map(v => v.toFixed(3)).join(' ');
      const t = (px, dy, txt) => `<text x="0" y="${(dy / k).toFixed(4)}" text-anchor="middle" font-family="Caveat, 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive" font-weight="700" font-size="${(px / k).toFixed(4)}" fill="${INK}">${txt}</text>`;
      return `<g transform="matrix(${m} ${a[0].toFixed(1)} ${a[1].toFixed(1)}) rotate(-5)">${t(54, 6, n)}${t(25, 30, 'pages')}</g>`;
    };
    return project(f, .06, 1.1, k, 160, 200, count);
  }
  const foldInArt = () => openBook({ pr: 5 / 7, n: 8, flap: true });


  // ---------- the helper tools ----------
  // A little picture (sky, sun, mountains) drawn full bleed in a w × h box at the origin.
  const scene = (w, h, sx = .7, sy = .3, sea = false) => {
    const m = Math.min(w, h), mt = [[0, .78], [.25, .42], [.45, .65], [.68, .35], [1, .7], [1, 1], [0, 1]].map(([a, b]) => `${(a * w).toFixed(1)} ${(b * h).toFixed(1)}`).join('L');
    const sun = `<circle cx="${(sx * w).toFixed(1)}" cy="${(sy * h).toFixed(1)}" r="${(m * .13).toFixed(1)}" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>`;
    if (sea) {                                                             // a headland, a red sea and a few waves
      const y = n => (n * h).toFixed(1), x = n => (n * w).toFixed(1);
      return `<rect width="${w}" height="${h}" fill="${YELLOW}"/>${sun}<path d="M0 ${y(.62)}L${x(.18)} ${y(.44)}L${x(.34)} ${y(.62)}L${x(.62)} ${y(.5)}L${x(.8)} ${y(.62)}Z" fill="${INK}"/>` +
             `<rect y="${y(.62)}" width="${w}" height="${y(.38)}" fill="${RED}"/><path d="M${x(.12)} ${y(.74)}h${x(.18)}M${x(.5)} ${y(.82)}h${x(.22)}M${x(.2)} ${y(.9)}h${x(.16)}M${x(.66)} ${y(.7)}h${x(.14)}" stroke="${WHITE}" stroke-width="4" stroke-linecap="round"/>`;
    }
    return `<rect width="${w}" height="${h}" fill="${YELLOW}"/><path d="M${mt}Z" fill="${INK}"/>` +
           `<circle cx="${(sx * w).toFixed(1)}" cy="${(sy * h).toFixed(1)}" r="${(m * .13).toFixed(1)}" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>`;
  };
  let uid = 0;
  const arrowHead = (x, y, ang, len = 11) => `M${(x + len * Math.cos(ang + 2.6)).toFixed(1)} ${(y + len * Math.sin(ang + 2.6)).toFixed(1)} L${x} ${y} L${(x + len * Math.cos(ang - 2.6)).toFixed(1)} ${(y + len * Math.sin(ang - 2.6)).toFixed(1)}`;
  const arrowLine = (d, heads) => `<path d="${d}${heads}" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;

  // Cube mapper: one square picture, laid out so that it looks whole from the corner, drawn on the inside corner of a cube.
  // Each face shows the picture as seen from the ideal viewpoint (looking down the diagonal); we then look from a little to
  // one side, so you can see how the picture is stretched across the three faces.
  function cubeCornerArt() {
    const S = 150, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = v => { const l = Math.hypot(...v); return v.map(a => a / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const basis = d => { const r = norm(cross([0, 1, 0], d)); return [r, cross(d, r)]; };
    const cam = d => { const [r, u] = basis(norm(d)); return p => [dot(p, r) * S, -dot(p, u) * S]; };
    const ideal = cam([1, 1, 1]), view = cam([1.3, 1.12, .8]);
    const faces = [{ A: [1, 0, 0], B: [0, 0, 1] }, { A: [0, 1, 0], B: [0, 0, 1] }, { A: [1, 0, 0], B: [0, 1, 0] }];
    const pt = (f, s, t) => [0, 1, 2].map(k => s * f.A[k] + t * f.B[k]);
    const art = scene(300, 300, .5, .38, true).replace(/^/, '<g transform="translate(-150 -150)">') + '</g>';
    let s = '';
    for (const f of faces) {
      const o0 = ideal(pt(f, 0, 0)), a0 = ideal(pt(f, 1, 0)), b0 = ideal(pt(f, 0, 1)), o1 = view(pt(f, 0, 0)), a1 = view(pt(f, 1, 0)), b1 = view(pt(f, 0, 1));
      const m0 = [a0[0] - o0[0], a0[1] - o0[1], b0[0] - o0[0], b0[1] - o0[1]], m1 = [a1[0] - o1[0], a1[1] - o1[1], b1[0] - o1[0], b1[1] - o1[1]];
      const det = m0[0] * m0[3] - m0[2] * m0[1], inv = [m0[3] / det, -m0[1] / det, -m0[2] / det, m0[0] / det];     // inverse of [[m0[0], m0[2]], [m0[1], m0[3]]]
      const L = [m1[0] * inv[0] + m1[2] * inv[1], m1[1] * inv[0] + m1[3] * inv[1], m1[0] * inv[2] + m1[2] * inv[3], m1[1] * inv[2] + m1[3] * inv[3]];
      const e = o1[0] - (L[0] * o0[0] + L[2] * o0[1]), g = o1[1] - (L[1] * o0[0] + L[3] * o0[1]);
      const id = 'cc' + (++uid), q0 = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => ideal(pt(f, a, b)).map(v => v.toFixed(1)).join(' ')).join('L');
      s += `<clipPath id="${id}"><path d="M${q0}Z"/></clipPath><g transform="matrix(${[...L, e, g].map(v => v.toFixed(4)).join(' ')})"><g clip-path="url(#${id})">${art}</g></g>`;
    }
    faces.forEach((f, i) => { s += `<path d="M${[[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => view(pt(f, a, b)).map(v => v.toFixed(1)).join(' ')).join('L')}Z" fill="#000" opacity="${[0, .12, .24][i]}"/>`; });      // shading: the walls are darker than the floor
    for (const f of faces) s += `<path d="M${[[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => view(pt(f, a, b)).map(v => v.toFixed(1)).join(' ')).join('L')}Z" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
    s = `<g transform="translate(172 184)">${s}</g>`;
    // the flat original, small, bottom left, with an arrow to the corner
    s += `<svg x="18" y="318" width="60" height="60" viewBox="0 0 300 300" overflow="hidden">${scene(300, 300, .5, .38, true)}</svg><rect x="18" y="318" width="60" height="60" fill="none" stroke="${INK}" stroke-width="2.5"/>` +
         arrowLine('M86 350 C 108 350 114 336 126 330', arrowHead(128, 329, -.5));
    s += `<text x="${W - 22}" y="${H - 20}" text-anchor="end" font-family="Courier New, monospace" font-size="13" fill="${INK}">1 image → 3 faces</text>`;
    return s;
  }

  // Image manipulation: a photograph with a crop frame, and the arrows for resizing and rotating it; below, the same
  // picture cropped to the canvas ratios.
  function manipulateArt() {
    const px = 44, py = 58, pw = 200, ph = 150, cx = 78, cy = 80, cw = 144, ch = 108;
    const handle = (x, y) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${WHITE}" stroke="${INK}" stroke-width="2"/>`;
    let s = `<g transform="rotate(-3 ${px + pw / 2} ${py + ph / 2})">` +
      `<g transform="translate(${px} ${py})">${scene(pw, ph)}</g>` +
      `<path d="M${px} ${py}h${pw}v${ph}h${-pw}ZM${cx} ${cy}v${ch}h${cw}v${-ch}Z" fill="rgba(28,26,23,.55)" fill-rule="evenodd"/>` +
      `<path d="M${cx + cw / 3} ${cy}v${ch}M${cx + 2 * cw / 3} ${cy}v${ch}M${cx} ${cy + ch / 3}h${cw}M${cx} ${cy + 2 * ch / 3}h${cw}" stroke="${WHITE}" stroke-width="1" opacity=".7"/>` +
      `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="none" stroke="${WHITE}" stroke-width="2.5" stroke-dasharray="7 4"/>` +
      `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="none" stroke="${INK}" stroke-width="2.5"/>` +
      [[cx, cy], [cx + cw, cy], [cx, cy + ch], [cx + cw, cy + ch], [cx + cw / 2, cy], [cx + cw / 2, cy + ch], [cx, cy + ch / 2], [cx + cw, cy + ch / 2]].map(([x, y]) => handle(x, y)).join('') + '</g>';
    s += arrowLine('M238 196 L272 230', arrowHead(274, 232, Math.PI / 4) + arrowHead(236, 194, Math.PI / 4 + Math.PI));            // resize
    s += arrowLine('M32 44 A 30 30 0 0 1 70 22', arrowHead(72, 22, .3));                                                         // rotate
    const row = [[40, 56], [56, 40], [46, 46]], labels = ['5×7', '7×5', '1×1'];
    let x = 52;
    row.forEach(([w, h], i) => {
      s += `<g transform="translate(${x} ${352 - h})">${scene(w, h, .66, .34)}<rect width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="2.5"/></g>` +
           `<text x="${x + w / 2}" y="372" text-anchor="middle" font-family="Courier New, monospace" font-size="12" fill="${INK}">${labels[i]}</text>`;
      x += w + 38;
    });
    return s;
  }

  // Image overlay: two pictures laid over each other, the top one blended so the lower one shows through.
  function overlayArt() {
    const back = `<g transform="rotate(-5 120 160)"><g transform="translate(46 76)">${scene(150, 190)}</g><rect x="46" y="76" width="150" height="190" fill="none" stroke="${INK}" stroke-width="2.5"/></g>`;
    let dots = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) dots += `<circle cx="${25 + c * 50}" cy="${25 + r * 47}" r="14" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>`;
    const top = `<g transform="rotate(6 200 230)" style="mix-blend-mode:multiply"><g transform="translate(125 128)"><rect width="150" height="190" fill="${RED}"/>${dots}<path d="M0 150 H150 M0 170 H150" stroke="${INK}" stroke-width="3" opacity=".8"/></g><rect x="125" y="128" width="150" height="190" fill="none" stroke="${INK}" stroke-width="2.5"/></g>`;
    let s = back + top;
    s += `<path d="M88 358 H232" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="168" cy="358" r="8" fill="${WHITE}" stroke="${INK}" stroke-width="2.5"/>` +
         `<text x="76" y="363" text-anchor="end" font-family="Courier New, monospace" font-size="12" fill="${INK}">0</text><text x="244" y="363" font-family="Courier New, monospace" font-size="12" fill="${INK}">100%</text>`;
    return s;
  }

  // Image border: a photograph with a white border, and the same picture with a thin, a normal and a fat one.
  function borderArt() {
    const framed = (x, y, w, h, b, fill) => `<g transform="translate(${x} ${y})"><rect width="${w + 2 * b}" height="${h + 2 * b}" fill="${fill}" stroke="${INK}" stroke-width="2.5"/>` +
      `<g transform="translate(${b} ${b})">${scene(w, h)}<rect width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="1.5"/></g></g>`;
    let s = `<g transform="rotate(-4 160 150)">${framed(45, 58, 196, 146, 17, WHITE)}</g>`;
    [[3, WHITE, 'thin'], [7, RED, 'normal'], [13, INK, 'fat']].forEach(([b, fill, name], i) => {
      const cx = 70 + i * 90, w = 48, h = 36;
      s += framed(cx - w / 2 - b, 318 - h / 2 - b, w, h, b, fill) +
           `<text x="${cx}" y="372" text-anchor="middle" font-family="Courier New, monospace" font-size="12" fill="${INK}">${name}</text>`;
    });
    return s;
  }

  // Image filters: the same picture four times, in colour, in black and white, as halftone dots and in two inks.
  function filtersArt() {
    const w = 122, h = 122, grey = '#a9a49a';
    const view = (sky, hill, sun) => `<rect width="${w}" height="${h}" fill="${sky}"/><circle cx="84" cy="36" r="16" fill="${sun}" stroke="${INK}" stroke-width="2.5"/><path d="M0 96L32 52L56 80L82 58L${w} 92V${h}H0Z" fill="${hill}"/>`;
    let dots = '';
    for (let r = 0; r < 12; r++) for (let c = 0; c < 12; c++) {
      const x = 5 + c * 10.2 + (r % 2 ? 5 : 0), y = 5 + r * 10.2, inSun = Math.hypot(x - 84, y - 36) < 17;
      if (!inSun && x < w - 2) dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.6 + 2.6 * (1 - y / h)).toFixed(1)}" fill="${INK}"/>`;
    }
    const looks = [view(YELLOW, RED, WHITE), view(grey, INK, WHITE), `<rect width="${w}" height="${h}" fill="${WHITE}"/>${dots}<path d="M0 96L32 52L56 80L82 58L${w} 92V${h}H0Z" fill="${INK}"/>`, view(RED, '#1f2a5c', YELLOW)];
    return looks.map((art, i) => `<g transform="translate(${30 + i % 2 * 138} ${62 + (i >> 1) * 138}) rotate(${[-2, 1.5, 1, -1.5][i]} 61 61)">${art}<rect width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="2.5"/></g>`).join('');
  }

  const ART = {
    'index01.html': () => openBook({ n: 8, pr: 5 / 7 }),
    'index11.html': () => openBook({ n: 8, pr: 7 / 5 }),
    'index14.html': () => openBook({ n: 8, pr: 1 }),
    'index02.html': () => openBook({ n: 12, pr: 5 / 7 }),
    'index03.html': () => openBook({ n: 16, pr: 5 / 7 }),
    'index04.html': () => openBook({ n: 16, pr: 575 / 822 }),
    'index15.html': () => openBook({ n: 16, pr: 5 / 7 }),
    'index16.html': doublingArt,
    'index17.html': spiralArt,
    'index18.html': twentyFourArt,
    'index05.html': () => openBook({ n: 32, pr: 575 / 822 }),
    'index06.html': () => solidArt(colourFaces(cubeFaces()), .6, .5, 78),
    'index07.html': () => solidArt(netFaces(rhombiNet(1)), .5, .3, 84),      // #1: lower band on the other belt squares, so the bottom is a quarter-turn off the top
    'index08.html': () => solidArt(netFaces(rhombiNet(0)), .5, .3, 84),
    'index09.html': () => carouselArt(false),
    'index10.html': () => carouselArt(true),
    'index12.html': neverArt,
    'index13.html': foldInArt,
    'cube-mapper/index.html': cubeCornerArt,
    'image-manipulator/index.html': manipulateArt,
    'image-overlay/index.html': overlayArt,
    'image-border/index.html': borderArt,
    'image-filters/index.html': filtersArt
  };

  // ---------- the book ----------
  const items = [...document.querySelectorAll('[data-art]')].map(li => {
    const a = li.querySelector('a');
    return { li, link: a, href: a.getAttribute('href'), title: a.textContent.trim(), desc: li.querySelector('.desc').innerHTML, facts: (li.dataset.facts || '').split('|').filter(Boolean), go: li.dataset.go || 'Make this zine' };
  });
  const book = document.getElementById('book');
  if (!items.length || !book) return;
  document.documentElement.classList.add('js');

  const left = book.querySelector('.page.left'), right = book.querySelector('.page.right');
  const leaf = book.querySelector('.leaf'), leafFront = leaf.querySelector('.front'), leafBack = leaf.querySelector('.verso');
  const counter = document.getElementById('book-count'), prev = document.getElementById('book-prev'), next = document.getElementById('book-next');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stacked = () => matchMedia('(max-width: 52rem)').matches;
  const slug = href => href.replace(/\/index\.html$/, '').replace(/\.html$/, '');
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const leftHTML = i => `<svg class="art" viewBox="0 0 ${W} ${H}" role="img" aria-label="Drawing of ${esc(items[i].title)}"><defs><linearGradient id="gutL" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient><linearGradient id="gutR" x1="1" x2="0"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs><g filter="url(#wobble)">${ART[items[i].href] ? ART[items[i].href]() : ''}</g></svg><span class="pno">${2 * i + 2}</span>`;
  const rightHTML = i => {
    const it = items[i];
    return `<div class="text"><p class="kicker">No. ${i + 1} of ${items.length}</p><h2 class="ztitle">${esc(it.title)}</h2><p class="desc">${it.desc}</p>` +
      `<ul class="facts">${it.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` +
      `<a class="go" href="${it.href}">${esc(it.go)} <span aria-hidden="true">→</span></a></div><span class="pno">${2 * i + 3}</span>`;
  };

  let cur = -1, want = 0, busy = false, token = 0;
  function show(i) {
    cur = i;
    left.innerHTML = leftHTML(i); right.innerHTML = rightHTML(i);
    items.forEach((it, k) => { if (k === i) it.link.setAttribute('aria-current', 'true'); else it.link.removeAttribute('aria-current'); });
    try { history.replaceState(null, '', '#' + slug(items[i].href)); } catch (e) { /* ignore */ }
  }
  function label() {
    counter.textContent = `${want + 1} / ${items.length}`;
  }

  // Ask for spread n. While a page is turning, the request is remembered (the latest one wins). Stepping with ← → turns
  // every page in between, faster the more are waiting, so each press is still seen; a jump from the contents list is
  // one turn straight to the page.
  let stepwise = true, forced = null;                          // forced: the direction of a turn that goes round the end of the list
  function go(n, step = true, round = null) {
    want = Math.max(0, Math.min(items.length - 1, n));
    stepwise = step; forced = round;
    label();
    if (busy || want === cur) return;
    next_();
  }
  // One step forward (+1) or back (-1). The list is circular: after the last zine comes the first, before the first comes the last,
  // in a single page turn in the direction that was asked for.
  function step(dir) {
    if (dragging) return;
    const n = want + dir;
    if (n >= 0 && n < items.length) { go(n); return; }
    go((n + items.length) % items.length, false, dir > 0);
  }
  function next_() {
    const to = stepwise ? cur + Math.sign(want - cur) : want, backlog = Math.abs(want - cur);
    turn(to, !stepwise || backlog === 1 ? 650 : backlog === 2 ? 300 : 170);
  }
  // ---------- page turning, for narrow screens ----------
  // Here the book is one card, hinged at its left edge. Going forward the card on show swings away like a page, uncovering the next
  // zine beneath it; going back, the zine before swings in over this one. A finger drags the page along (a sideways drag to the left
  // turns forward, to the right back), and letting go carries it on if it went far enough, or lets it fall back. The arrow buttons and
  // keys turn the page the same way, on their own.
  const spread = book.querySelector('.spread');
  let peek = null, dragging = false, slideBox = null;
  const neighbour = dir => (cur + dir + items.length) % items.length;
  function openPeek(n, dir) {
    closePeek();
    peek = document.createElement('div');
    peek.className = 'spread peek'; peek.setAttribute('aria-hidden', 'true'); peek.inert = true;
    peek.innerHTML = `<div class="page left">${leftHTML(n)}</div><div class="page right">${rightHTML(n)}</div>`;
    book.classList.add('flipping');
    spread.after(peek);
    const mover = dir > 0 ? spread : peek, under = dir > 0 ? peek : spread;
    mover.classList.add('mover'); under.classList.add('under');
    slideBox = { h0: spread.offsetHeight, h1: peek.offsetHeight, w: book.clientWidth, dir, mover };
  }
  function closePeek() {
    if (peek) peek.remove();
    peek = null; slideBox = null;
    spread.classList.remove('mover', 'under');
    spread.style.transform = spread.style.transition = '';
    book.style.height = book.style.transition = '';
    book.classList.remove('flipping');
  }
  // Where the page is when it has been turned through t (0 = lying on the zine, 1 = edge-on, gone).
  function angle(t) { return slideBox.dir > 0 ? -90 * t : -90 * (1 - t); }
  // Put the page where a drag of dx pixels has brought it.
  function place(dx) {
    const { w, h0, h1, mover } = slideBox, t = Math.min(1, Math.abs(dx) / w / .5);
    mover.style.transition = book.style.transition = 'none';
    mover.style.transform = `rotateY(${angle(t).toFixed(2)}deg)`;
    book.style.height = (h0 + (h1 - h0) * t) + 'px';
  }
  // Carry the page on to where it rests: into = the new zine is on show; otherwise the old one is.
  function settle(into, ms, done) {
    const { h0, h1, mover } = slideBox, e = 'cubic-bezier(.3,.7,.3,1)';
    void mover.offsetWidth;
    mover.style.transition = `transform ${ms}ms ${e}`; book.style.transition = `height ${ms}ms ${e}`;
    mover.style.transform = `rotateY(${angle(into ? 1 : 0)}deg)`;
    book.style.height = (into ? h1 : h0) + 'px';
    setTimeout(done, ms + 40);
  }
  function slide(n, dir, ms, done) {
    openPeek(n, dir);
    place(0);
    settle(true, reduced() ? 0 : ms, done);
  }

  function turn(n, ms) {
    if (cur < 0 || reduced()) { show(n); if (want !== cur) next_(); return; }
    busy = true;
    const mine = ++token, fwd = forced === null ? n > cur : forced;
    if (stacked()) {                                            // narrow screens: the page turns
      slide(n, fwd ? 1 : -1, Math.min(ms, 450), () => {
        if (mine !== token) return;
        show(n); closePeek(); busy = false;
        if (want !== cur) next_();
      });
      return;
    }
    if (fwd) { right.innerHTML = rightHTML(n); leafFront.innerHTML = rightHTML(cur); leafBack.innerHTML = leftHTML(n); }
    else { left.innerHTML = leftHTML(n); leafFront.innerHTML = leftHTML(cur); leafBack.innerHTML = rightHTML(n); }
    leaf.style.setProperty('--flip', ms + 'ms');
    leaf.className = 'leaf ' + (fwd ? 'fwd' : 'back-dir');
    leaf.hidden = false;
    void leaf.offsetWidth;
    leaf.classList.add('turning');
    const done = e => {
      if ((e && e.target !== leaf) || mine !== token || !busy) return;
      leaf.removeEventListener('transitionend', done);
      leaf.hidden = true; leaf.className = 'leaf';
      void leaf.offsetWidth;                                    // commit the reset, or a turn started right now would have nothing to animate from
      show(n); busy = false;
      if (want !== cur) next_();                                // something was asked for meanwhile
    };
    leaf.addEventListener('transitionend', done);
    setTimeout(() => done(), ms + 250);                         // safety net
  }

  items.forEach((it, k) => it.link.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); go(k, false);
    if (stacked()) book.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  }));
  // Double-clicking an entry in the list opens it straight away.
  items.forEach(it => {
    it.link.addEventListener('mousedown', e => { if (e.detail > 1) e.preventDefault(); });      // no word selected by the double click
    it.link.addEventListener('dblclick', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); location.href = it.href;
    });
  });
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  // Swiping sideways on the book turns to the next or previous zine. On narrow screens the zines follow the finger (below); on wider
  // touch screens a quick sideways flick turns the page. Mostly-vertical drags are left to the page scroll.
  let swipe = null;
  book.addEventListener('touchstart', e => { swipe = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
  book.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });
  book.addEventListener('touchend', e => {
    if (!swipe || !e.changedTouches.length || stacked()) return;
    const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y, fast = Date.now() - swipe.t < 800;
    swipe = null;
    if (fast && Math.abs(dx) >= 45 && Math.abs(dx) > 1.6 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }, { passive: true });

  // Narrow screens: the page turns with the finger.
  let drag = null, mute = false;
  book.addEventListener('pointerdown', e => {
    if (!stacked() || busy || dragging || e.pointerType === 'mouse' || !e.isPrimary || items.length < 2) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, locked: false, dir: 0, dx: 0, vx: 0, px: e.clientX, pt: Date.now() };
  });
  book.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.locked) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }          // a scroll
      if (Math.abs(dx) < 10 || Math.abs(dx) < 1.2 * Math.abs(dy)) return;
      drag.locked = true; dragging = true; busy = true; token++;                               // the finger has it
      try { book.setPointerCapture(e.pointerId); } catch (err) { /* the events still come */ }
    }
    const now = Date.now();
    if (now > drag.pt) drag.vx = .7 * drag.vx + .3 * (e.clientX - drag.px) / (now - drag.pt);
    drag.px = e.clientX; drag.pt = now; drag.dx = dx;
    const dir = dx < 0 ? 1 : -1;
    if (dir !== drag.dir) { drag.dir = dir; openPeek(neighbour(dir), dir); }
    place(dx);
  });
  function release(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.locked) return;                                                                    // a tap, not a drag: the click goes through
    mute = true; setTimeout(() => { mute = false; }, 400);                                    // the click that ends a drag is not a click
    const w = slideBox ? slideBox.w : book.clientWidth;
    const go_on = !cancelled && d.dir !== 0 && Math.sign(d.dx) === -d.dir && (Math.abs(d.dx) > w * .22 || (Math.abs(d.vx) > .45 && Math.abs(d.dx) > 30 && Math.sign(d.vx) === Math.sign(d.dx)));
    if (!slideBox) { dragging = false; busy = false; return; }
    const n = neighbour(d.dir);
    if (go_on) {
      want = n; label();
      settle(true, reduced() ? 0 : 260, () => { show(n); closePeek(); dragging = false; busy = false; });
    } else {
      settle(false, reduced() ? 0 : 220, () => { closePeek(); dragging = false; busy = false; if (want !== cur) next_(); });
    }
  }
  book.addEventListener('pointerup', e => release(e, false));
  book.addEventListener('pointercancel', e => release(e, true));
  book.addEventListener('click', e => { if (mute) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
  });
  // The two pages start and end on whole pixels. Otherwise everything on a page that has just been turned would shift by a fraction of
  // a pixel when the page itself takes the place of the turning leaf.
  function align() {
    spread.style.marginLeft = spread.style.width = '';
    if (stacked()) return;
    const { left: x, width } = spread.getBoundingClientRect(), off = Math.ceil(x - .01) - x;
    spread.style.marginLeft = off + 'px'; spread.style.width = 2 * Math.floor((width - off) / 2) + 'px';
  }
  align();
  addEventListener('resize', align);
  const hash = location.hash.slice(1), start = items.findIndex(it => slug(it.href) === hash);
  want = start < 0 ? 0 : start;
  show(want); label();
})();
