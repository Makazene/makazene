/* Text on the pages.
   A page keeps its text as page._texts, a list of { text, runs, x, y, size, rot, color, font, caps, back, backColor, align, valign, w, h }:
     text, runs  the words, and the same words in runs { s, b, i } of one style each (b: bold, i: italic), as typed in the dialog;
     x, y        the centre of the text, as a share of the page's width and height (0 to 1);
     size        the height of the letters, as a share of the page's shorter side;
     w, h, valign  the box (see below) and the vertical alignment in it;
     rot         degrees, clockwise;
     font        a key of FONTS; caps: capitals;
     back        what is behind the letters, a key of BACKS (none, outline, label, paper, fabric…); backColor: its colour.
   A text is a point text (w and h are null: the box fits the letters) until a corner of its box is dragged; then it is a paragraph text, as
   in Photoshop: w and h (shares of the page's width and height) are the box, the letters keep their size and wrap inside it, valign
   (top, middle, bottom) puts them in the box, and what does not fit is cut off.
   Texts are always drawn by draw(), here, into a canvas of the page's physical proportions, so the editor, the preview, the video,
   the shareable zine and the PDF all show the same thing. Layout is done at a fixed reference height (REF) and scaled, so that the words
   wrap in the same places whatever the resolution.
   The editing happens in the "Adjust image and text" dialog of editor-utils.js (attach() below builds that part of it).
   The fonts are in res/fonts, loaded from there when a text uses them (a latin and a latin-ext file each, in the regular and, where the family has one, the bold and the italic cut, so that the Maltese letters
   ġ ħ ċ ż are there; only Permanent Marker has no latin-ext): nothing comes from another site. */
(function () {
  'use strict';
  const REF = 1000;
  const base = (() => { try { return new URL('../../res/fonts/', document.currentScript.src).href; } catch (e) { return '../../res/fonts/'; } })();
  const RANGES = {
    'latin': 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF,U+A790-A7FF'
  };
  // id: the file name in res/fonts (id-latin-400-normal.woff2); weights: 400 and, where there is one, 700; generic: the fallback
  const FONTS = {
    playfair:  { name: 'Playfair Display',  group: 'Serif', id: 'playfair-display',   weights: [400, 700], italic: true, generic: 'serif' },
    lora:      { name: 'Lora',              group: 'Serif', id: 'lora',               weights: [400, 700], italic: true, generic: 'serif' },
    baskerville: { name: 'Libre Baskerville', group: 'Serif', id: 'libre-baskerville', weights: [400, 700], italic: true, generic: 'serif' },
    cormorant: { name: 'Cormorant Garamond', group: 'Serif', id: 'cormorant-garamond', weights: [400, 700], italic: true, generic: 'serif' },
    abril:     { name: 'Abril Fatface',     group: 'Serif', id: 'abril-fatface',      weights: [400], generic: 'serif' },
    grotesk:   { name: 'Space Grotesk',     group: 'Sans serif', id: 'space-grotesk', weights: [400, 700], generic: 'sans-serif' },
    montserrat: { name: 'Montserrat',       group: 'Sans serif', id: 'montserrat',    weights: [400, 700], italic: true, generic: 'sans-serif' },
    opensans:  { name: 'Open Sans',         group: 'Sans serif', id: 'open-sans',     weights: [400, 700], italic: true, generic: 'sans-serif' },
    roboto:    { name: 'Roboto',            group: 'Sans serif', id: 'roboto',        weights: [400, 700], italic: true, generic: 'sans-serif' },
    worksans:  { name: 'Work Sans',         group: 'Sans serif', id: 'work-sans',     weights: [400, 700], italic: true, generic: 'sans-serif' },
    nunito:    { name: 'Nunito',            group: 'Sans serif', id: 'nunito',        weights: [400, 700], italic: true, generic: 'sans-serif' },
    oswald:    { name: 'Oswald (narrow)',   group: 'Sans serif', id: 'oswald',        weights: [400, 700], generic: 'sans-serif' },
    anton:     { name: 'Anton (headline)',  group: 'Sans serif', id: 'anton',         weights: [400], generic: 'sans-serif' },
    special:   { name: 'Special Elite (typewriter)', group: 'Other', id: 'special-elite', weights: [400], generic: 'monospace' },
    courier:   { name: 'Courier Prime (typewriter)', group: 'Other', id: 'courier-prime', weights: [400, 700], italic: true, generic: 'monospace' },
    caveat:    { name: 'Caveat (handwriting)', group: 'Other', id: 'caveat',          weights: [400, 700], generic: 'cursive' },
    marker:    { name: 'Permanent Marker (no ġħċż)', group: 'Other', id: 'permanent-marker', weights: [400], generic: 'cursive', subsets: ['latin'] },
    ransom:    { name: 'Ransom letters',    group: 'Other', mixed: true }
  };
  const FIRST = 'grotesk';
  // The letters of the ransom note: [font, bold]; all of them have the Maltese letters.
  const MIXED = [['special', false], ['anton', false], ['playfair', true], ['grotesk', true], ['courier', true], ['lora', false], ['oswald', true], ['abril', false]];
  // What can be behind the letters. color: the colour it starts with; pad: [across, down] in letter heights.
  const BACKS = {
    none:      { label: 'None',               color: null,      pad: [.1, .1] },
    outline:   { label: 'Outline',            color: '#1c1a17', pad: [.1, .1] },
    label:     { label: 'Label (tape)',       color: '#efe4bf', pad: [.45, .25] },
    strip:     { label: 'Strip',              color: '#fffdf6', pad: [.5, .35] },
    paper:     { label: 'Torn paper',         color: '#f6f0de', pad: [.6, .4] },
    kraft:     { label: 'Kraft paper',        color: '#c9a46c', pad: [.6, .4] },
    fabric:    { label: 'Fabric',             color: '#3f5f8a', pad: [.6, .4] },
    highlight: { label: 'Highlighter',        color: '#f6e84a', pad: [.25, .1] },
    black:     { label: 'Black label',        color: '#1c1a17', pad: [.5, .3] }
  };
  const TILES = [['#fffdf6', '#1c1a17'], ['#efe4bf', '#1c1a17'], ['#1c1a17', '#fffdf6'], ['#b3261e', '#fffdf6'], ['#f2c230', '#1c1a17'], ['#cfe3d4', '#1c1a17'], ['#2a4d7a', '#fffdf6']];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const luminance = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  // ---- fonts: each is loaded when a text first uses it; when it has arrived the pages draw their texts again
  const loaded = new Map();                            // 'key:weight' -> promise
  const weightOf = (key, bold) => bold && FONTS[key].weights.includes(700) ? 700 : 400;
  // italic: the family's italic file where it has one (it comes in the regular weight only; a bold italic is that, made bolder by the browser);
  // a family without one, or without a bold cut, is slanted or made bolder by the browser too.
  function want(key, bold, italic) {
    const f = FONTS[key];
    if (!f || f.mixed) return Promise.resolve();
    const slant = !!(italic && f.italic), weight = slant ? 400 : weightOf(key, bold), id = key + ':' + weight + (slant ? 'i' : '');
    if (!loaded.has(id)) {
      loaded.set(id, Promise.all((f.subsets || ['latin', 'latin-ext']).map(sub => {
        const face = new FontFace('Mkz ' + f.name.replace(/ \(.*/, ''), `url("${base}${f.id}-${sub}-${weight}-${slant ? 'italic' : 'normal'}.woff2")`, { weight: String(weight), style: slant ? 'italic' : 'normal', unicodeRange: RANGES[sub] });
        return face.load().then(ok => { document.fonts.add(ok); }).catch(() => { /* the letters fall back to a system font */ });
      })).then(() => { refreshAll(); document.dispatchEvent(new Event('makazene-fonts')); }));
    }
    return loaded.get(id);
  }
  const familyOf = key => 'Mkz ' + FONTS[key].name.replace(/ \(.*/, '');
  const fontOf = (key, px, bold, italic) => { want(key, bold, italic); return `${italic ? 'italic ' : ''}${bold ? 700 : 400} ${px}px "${familyOf(key)}", ${FONTS[key].generic}`; };
  // Resolves when the fonts of every text on the pages are there (the PDF, the preview and the video wait for it).
  function ready() {
    const jobs = [];
    for (const page of document.querySelectorAll('.dropzone')) for (const t of page._texts || []) {
      if (FONTS[t.font]?.mixed) for (const [k, b] of MIXED) jobs.push(want(k, b)); else for (const r of runsOf(t)) jobs.push(want(t.font, r.b, r.i));
    }
    return Promise.all(jobs);
  }

  // ---- layout
  let measuring = null;
  const ruler = () => measuring || (measuring = document.createElement('canvas').getContext('2d'));
  // The words of a text as runs of one style each; texts made before the runs existed had one bold flag for all of them.
  const runsOf = t => t.runs && t.runs.length ? t.runs : [{ s: String(t.text), b: !!t.bold, i: false }];
  const plain = runs => runs.map(r => r.s).join('');
  function mergeRuns(runs) {
    const out = [];
    for (const r of runs) { if (!r.s) continue; const last = out.at(-1); if (last && last.b === r.b && last.i === r.i) last.s += r.s; else out.push({ s: r.s, b: r.b, i: r.i }); }
    return out;
  }
  // The lines of a styled text broken to fit maxW: [{ segs: [{ s, b, i, w }], w }]. A word longer than the line is broken.
  function breakLines(ctx, t, px, maxW, caps) {
    const lines = [{ segs: [], w: 0 }];
    let wrapped = false;
    const measure = (s, b, i) => { ctx.font = fontOf(t.font, px, b, i); return ctx.measureText(s).width; };
    const trim = line => { while (line.segs.length && line.segs.at(-1).space) line.w -= line.segs.pop().w; };
    const next = () => { trim(lines.at(-1)); lines.push({ segs: [], w: 0 }); };
    for (const r of runsOf(t)) {
      for (const part of (caps ? r.s.toUpperCase() : r.s).split(/(\n| +)/)) {
        if (part === '') continue;
        if (part === '\n') { next(); wrapped = false; continue; }
        const space = part[0] === ' ';
        let seg = { s: part, b: r.b, i: r.i, space, w: measure(part, r.b, r.i) }, line = lines.at(-1);
        if (space) { if (!(wrapped && !line.segs.length)) { line.segs.push(seg); line.w += seg.w; } continue; }
        if (line.w + seg.w > maxW && line.segs.some(g => !g.space)) { next(); wrapped = true; line = lines.at(-1); }
        while (seg.w > maxW && seg.s.length > 1) {
          let n = seg.s.length - 1; while (n > 1 && measure(seg.s.slice(0, n), r.b, r.i) > maxW) n--;
          const head = { ...seg, s: seg.s.slice(0, n), w: measure(seg.s.slice(0, n), r.b, r.i) };
          line.segs.push(head); line.w += head.w; next(); wrapped = true; line = lines.at(-1);
          seg = { ...seg, s: seg.s.slice(n), w: measure(seg.s.slice(n), r.b, r.i) };
        }
        line.segs.push(seg); line.w += seg.w;
      }
    }
    trim(lines.at(-1));
    return lines;
  }
  const hash = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return (n ^ (n >>> 16)) >>> 0; };
  function layout(t, W, H) {
    const px = Math.max(4, t.size * Math.min(W, H)), ctx = ruler(), string = t.caps ? String(t.text).toUpperCase() : String(t.text);       // (string: for the ransom letters)
    if (FONTS[t.font]?.mixed) {
      // Letters cut from different places: each has its own font, size, tile and tilt, fixed by its place in the text.
      const fixed = Number.isFinite(t.w) && Number.isFinite(t.h), maxW = fixed ? Math.max(px, t.w * W - .3 * px) : W * .92, lines = [[]], gap = px * .4, widths = [0];
      let width = 0, index = 0;
      for (const ch of string) {
        index++;
        if (ch === '\n') { lines.push([]); widths.push(0); width = 0; continue; }
        if (ch === ' ') { if (width) { lines.at(-1).push({ gap }); widths[lines.length - 1] += gap; width += gap; } continue; }
        const h = hash(index * 31 + ch.charCodeAt(0)), [font, bold] = MIXED[h % MIXED.length], size = px * (.8 + (h >>> 8) % 36 / 100);
        ctx.font = fontOf(font, size, bold, false);
        const tile = { ch, font, bold, size, w: ctx.measureText(ch).width + px * .3, h: size * 1.2, colors: TILES[(h >>> 14) % TILES.length], rot: ((h >>> 4) % 9 - 4), dy: ((h >>> 18) % 11 - 5) / 100 * px };
        if (width + tile.w > maxW && width) { lines.push([]); widths.push(0); width = 0; }
        lines.at(-1).push(tile); widths[lines.length - 1] += tile.w; width += tile.w;
      }
      const out = lines.map((tiles, i) => ({ tiles, w: widths[i] })), lh = px * 1.55;
      return { px, tiles: true, fixed, textH: out.length * lh, lines: out, lh, padX: px * .15, padY: px * .2,
        bw: fixed ? t.w * W : Math.max(px, ...out.map(l => l.w)) + px * .3, bh: fixed ? t.h * H : out.length * lh + px * .4 };
    }
    const pad = (BACKS[t.back] || BACKS.none).pad, padX = pad[0] * px, padY = pad[1] * px;
    const fixed = Number.isFinite(t.w) && Number.isFinite(t.h);
    const rows = breakLines(ctx, t, px, Math.max(px * .5, fixed ? t.w * W - 2 * padX : W * .92 - 2 * padX), t.caps);
    const lh = px * (t.font === 'anton' || t.font === 'oswald' ? 1.15 : 1.28);
    return { px, fixed, textH: rows.length * lh, lines: rows, lh, padX, padY,
      bw: fixed ? t.w * W : Math.max(px * .5, ...rows.map(r => r.w)) + 2 * padX, bh: fixed ? t.h * H : rows.length * lh + 2 * padY };
  }
  // The shape behind the letters, centred on the origin, w by h, drawn with the colour c.
  function edge(from, to, count, jag, seed) {                // points along an edge, jittered, for torn and frayed edges
    const out = [];
    for (let i = 0; i < count; i++) { const u = i / count, k = hash(seed + i * 7); out.push([from[0] + (to[0] - from[0]) * u + ((k % 100) / 100 - .5) * jag, from[1] + (to[1] - from[1]) * u + (((k >>> 8) % 100) / 100 - .5) * jag]); }
    return out;
  }
  function backing(ctx, kind, c, w, h, px, seed) {
    const x = -w / 2, y = -h / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(28,26,23,.32)'; ctx.shadowBlur = px * .12; ctx.shadowOffsetY = px * .06;
    ctx.fillStyle = c;
    if (kind === 'strip' || kind === 'black') ctx.fillRect(x, y, w, h);
    else if (kind === 'highlight') {
      ctx.shadowColor = 'transparent'; ctx.globalAlpha = .82;
      ctx.beginPath(); ctx.moveTo(x - px * .05, y + h * .08); ctx.lineTo(x + w, y); ctx.lineTo(x + w + px * .06, y + h * .95); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    } else if (kind === 'label') {                          // masking tape: zigzag ends
      const n = Math.max(3, Math.round(h / (px * .22))), step = h / n;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      for (let i = 0; i < n; i++) ctx.lineTo(x + w + (i % 2 ? 0 : px * .1) - px * .05, y + (i + 1) * step);
      ctx.lineTo(x, y + h);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(x + (i % 2 ? px * .1 : 0) - px * .05, y + i * step);
      ctx.closePath(); ctx.globalAlpha = .96; ctx.fill();
    } else {                                                // paper, kraft, fabric: rough edges
      const jag = kind === 'fabric' ? px * .05 : px * .09, step = px * (kind === 'fabric' ? .12 : .2);
      const pts = [...edge([x, y], [x + w, y], Math.ceil(w / step), jag, seed), ...edge([x + w, y], [x + w, y + h], Math.ceil(h / step), jag, seed + 1),
        ...edge([x + w, y + h], [x, y + h], Math.ceil(w / step), jag, seed + 2), ...edge([x, y + h], [x, y], Math.ceil(h / step), jag, seed + 3)];
      ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save(); ctx.clip();
      if (kind === 'fabric') {                              // the weave, and a stitched border
        const gap = px * .07;
        ctx.lineWidth = px * .018;
        for (let a = x; a < x + w; a += gap) { ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(a, y + h); ctx.stroke(); }
        for (let b = y; b < y + h; b += gap) { ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.moveTo(x, b); ctx.lineTo(x + w, b); ctx.stroke(); }
        ctx.setLineDash([px * .12, px * .08]); ctx.lineWidth = px * .035; ctx.strokeStyle = luminance(c) > .4 ? 'rgba(28,26,23,.6)' : 'rgba(250,240,210,.85)';
        ctx.strokeRect(x + px * .16, y + px * .16, w - px * .32, h - px * .32);
      } else {                                              // fibres
        ctx.lineWidth = px * .012; ctx.strokeStyle = kind === 'kraft' ? 'rgba(90,60,25,.28)' : 'rgba(120,100,60,.13)';
        const n = Math.round(w * h / (px * px) * 10);
        for (let i = 0; i < n; i++) { const k = hash(seed + 99 + i), fx = x + (k % 1000) / 1000 * w, fy = y + ((k >>> 10) % 1000) / 1000 * h, len = px * (.08 + ((k >>> 20) % 10) / 60), a = ((k >>> 4) % 628) / 100; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(a) * len, fy + Math.sin(a) * len); ctx.stroke(); }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function drawOne(ctx, t, W, H, index) {
    if (!String(t.text).trim()) return;
    const m = layout(t, W, H);
    ctx.save();
    ctx.translate(t.x * W, t.y * H); ctx.rotate(t.rot * Math.PI / 180);
    ctx.textBaseline = 'middle';
    const align = t.align || 'center', left = -m.bw / 2 + m.padX, right = m.bw / 2 - m.padX, valign = t.valign || 'top';
    const y0 = (valign === 'bottom' ? m.bh / 2 - m.padY - m.textH : valign === 'middle' ? -m.textH / 2 : -m.bh / 2 + m.padY) + m.lh / 2;
    const clipToBox = () => { if (m.fixed) { ctx.beginPath(); ctx.rect(-m.bw / 2, -m.bh / 2, m.bw, m.bh); ctx.clip(); } };       // what does not fit the box is cut off
    if (m.tiles) {
      ctx.save(); clipToBox();
      m.lines.forEach((line, i) => {
        let x = align === 'left' ? left : align === 'right' ? right - line.w : -line.w / 2;
        const y = y0 + i * m.lh;
        for (const tile of line.tiles) {
          if (tile.gap) { x += tile.gap; continue; }
          ctx.save();
          ctx.translate(x + tile.w / 2, y + tile.dy); ctx.rotate(tile.rot * Math.PI / 180);
          ctx.shadowColor = 'rgba(28,26,23,.35)'; ctx.shadowBlur = m.px * .06; ctx.shadowOffsetY = m.px * .04;
          ctx.fillStyle = tile.colors[0]; ctx.fillRect(-tile.w / 2, -tile.h / 2, tile.w, tile.h);
          ctx.shadowColor = 'transparent';
          ctx.font = fontOf(tile.font, tile.size, tile.bold, false); ctx.fillStyle = tile.colors[1]; ctx.textAlign = 'center';
          ctx.fillText(tile.ch, 0, tile.size * .04);
          ctx.restore();
          x += tile.w;
        }
      });
      ctx.restore(); ctx.restore();
      return;
    }
    const back = BACKS[t.back] ? t.back : 'none';
    if (back !== 'none' && back !== 'outline') backing(ctx, back, t.backColor || BACKS[back].color, m.bw, m.bh, m.px, index * 101 + t.text.length);
    ctx.save(); clipToBox();
    ctx.textAlign = 'left'; ctx.fillStyle = t.color;
    m.lines.forEach((line, i) => {
      const y = y0 + i * m.lh;
      let x = align === 'left' ? left : align === 'right' ? right - line.w : -line.w / 2;
      for (const seg of line.segs) {
        ctx.font = fontOf(t.font, m.px, seg.b, seg.i);
        if (back === 'outline') { ctx.lineJoin = 'round'; ctx.lineWidth = m.px * .16; ctx.strokeStyle = t.backColor || BACKS.outline.color; ctx.strokeText(seg.s, x, y); }
        ctx.fillText(seg.s, x, y);
        x += seg.w;
      }
    });
    ctx.restore(); ctx.restore();
  }
  // Draw the texts on a canvas of the page's proportions (ratio = width / height) and of height hpx pixels.
  function draw(ctx, texts, ratio, hpx) {
    if (!texts || !texts.length) return;
    ctx.save();
    ctx.scale(hpx / REF, hpx / REF);
    texts.forEach((t, i) => drawOne(ctx, t, ratio * REF, REF, i));
    ctx.restore();
  }
  // The box of a text in units of the page's height (the page is `ratio` wide), centre first.
  function bounds(t, ratio) {
    const m = layout(t, ratio * REF, REF);
    return { cx: t.x * ratio, cy: t.y, hw: m.bw / 2 / REF, hh: m.bh / 2 / REF, rot: t.rot };
  }
  // The index of the topmost text at (x, y), in the same units; -1 for none.
  function hit(texts, ratio, x, y) {
    for (let i = texts.length - 1; i >= 0; i--) {
      if (!String(texts[i].text).trim()) continue;
      const b = bounds(texts[i], ratio), a = -b.rot * Math.PI / 180, dx = x - b.cx, dy = y - b.cy;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), slack = .012;
      if (Math.abs(lx) <= b.hw + slack && Math.abs(ly) <= b.hh + slack) return i;
    }
    return -1;
  }
  // A new text: no background, in the first font.
  function newText(n = 0) {
    return { text: 'Your text', runs: [{ s: 'Your text', b: false, i: false }], x: .5, y: [.5, .25, .75, .38, .62][n % 5], size: .07, rot: 0, color: '#1c1a17', font: FIRST, caps: false, back: 'none', backColor: '', align: 'center', valign: 'top', w: null, h: null };
  }
  // The first version had named styles instead of fonts and backgrounds; projects saved then still open.
  const LEGACY = { type: { font: 'special', back: 'label' }, ransom: { font: 'ransom', back: 'none' }, marker: { font: 'marker', back: 'none' }, caption: { font: 'grotesk', bold: true, caps: true, back: 'strip' },
    headline: { font: 'anton', caps: true, back: 'outline', backColor: '#1c1a17' }, serif: { font: 'playfair', bold: true, back: 'none' } };
  function validate(list) {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list) || list.length > 24) throw new Error('Invalid text.');
    return list.map(t => {
      if (t && !t.font && LEGACY[t.style]) t = { bold: false, caps: false, backColor: '', ...t, ...LEGACY[t.style] };
      if (t) t = { valign: 'top', w: null, h: null, ...t };                   // texts made before the box existed
      if (t && typeof t.text === 'string' && !Array.isArray(t.runs)) t = { ...t, runs: [{ s: t.text, b: t.bold === true, i: false }] };       // and before the runs: one bold flag for all
      if (!t || typeof t.text !== 'string' || t.text.length > 400 || !FONTS[t.font] || !BACKS[t.back] || !/^#[0-9a-f]{6}$/i.test(t.color) ||
          (t.backColor !== '' && !/^#[0-9a-f]{6}$/i.test(t.backColor)) || typeof t.caps !== 'boolean' ||
          !t.runs.every(r => r && typeof r.s === 'string' && typeof r.b === 'boolean' && typeof r.i === 'boolean') || plain(t.runs) !== t.text ||
          !['left', 'center', 'right'].includes(t.align) || !['top', 'middle', 'bottom'].includes(t.valign) ||
          (t.w === null) !== (t.h === null) || (t.w !== null && !(Number.isFinite(t.w) && Number.isFinite(t.h) && t.w > 0 && t.w <= 3 && t.h > 0 && t.h <= 3)) || ![t.x, t.y, t.size, t.rot].every(Number.isFinite) ||
          t.x < -.5 || t.x > 1.5 || t.y < -.5 || t.y > 1.5 || t.size < .005 || t.size > 1 || Math.abs(t.rot) > 360) throw new Error('Invalid text.');
      return { text: t.text, runs: mergeRuns(t.runs), x: t.x, y: t.y, size: t.size, rot: t.rot, color: t.color, font: t.font, caps: t.caps, back: t.back, backColor: t.backColor, align: t.align, valign: t.valign, w: t.w, h: t.h };
    });
  }

  // ---- the texts on a page of the editor: a canvas laid over the picture
  function refresh(page) {
    let canvas = page.querySelector(':scope > canvas.text-layer');
    const texts = page._texts;
    if (!texts || !texts.length) { canvas?.remove(); return; }
    if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'text-layer'; canvas.setAttribute('aria-hidden', 'true'); page.append(canvas); }
    const ratio = window.MakazeneEditor.frameRatio(page), h = clamp(Math.round(page.clientHeight * Math.min(2, devicePixelRatio || 1)), 120, 1400);
    canvas.height = h; canvas.width = Math.max(1, Math.round(h * ratio));
    draw(canvas.getContext('2d'), texts, ratio, h);
  }
  function refreshAll() { document.querySelectorAll('.dropzone').forEach(page => { if (page._texts?.length) refresh(page); }); }

  // ---- the editing controls of the dialog
  const html = () => `<fieldset class="text-tools"><legend>Text</legend>
    <div class="text-bar"><button type="button" data-text-add>Add text</button><select data-text-pick aria-label="Choose a text"></select><button type="button" data-text-delete>Delete text</button></div>
    <div class="text-edit">
      <div class="text-format"><button type="button" data-text-b title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button><button type="button" data-text-i title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button><label><input type="checkbox" data-text-caps> Capitals</label><button type="button" data-text-fit title="Make the box fit the letters again">Fit box to text</button></div>
      <div class="text-input" data-text-input contenteditable="true" role="textbox" aria-multiline="true" aria-label="Text" spellcheck="false"></div>
      <div class="text-grid">
        <label class="wide">Font <select data-text-font>${['Serif', 'Sans serif', 'Other'].map(g => `<optgroup label="${g}">${Object.entries(FONTS).filter(([, f]) => f.group === g).map(([k, f]) => `<option value="${k}">${f.name}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <span class="pair"><label>Align <select data-text-align><option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option></select></label>
          <label>Vertical <select data-text-valign title="Where the letters sit in the box (shows once a corner has been dragged to make the box taller)"><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label></span>
        <label data-text-colour-label>Colour <input type="color" data-text-colour></label>
        <label data-text-back-label>Background <select data-text-back>${Object.entries(BACKS).map(([k, b]) => `<option value="${k}">${b.label}</option>`).join('')}</select></label>
        <label data-text-backcolour-label>Background colour <input type="color" data-text-backcolour></label>
        <label>Size <input type="range" data-text-size min=".015" max=".4" step=".005"></label>
        <label>Turn <input type="range" data-text-turn min="-45" max="45" step="1"></label>
      </div>
    </div></fieldset>`;

  // Things that are not wanted are made invisible, not removed: the dialog must not change size as texts and pictures come and go.
  const vis = (el, on) => { el.style.visibility = on ? '' : 'hidden'; };

  // dialog: the dialog; preview: the .crop-preview in it; texts: the working list (changed in place);
  // hooks: { changed() after any change, commit() after a complete one (a step to undo) }.
  function attach(dialog, preview, ratio, texts, hooks) {
    const q = s => dialog.querySelector(s);
    const add = q('[data-text-add]'), pick = q('[data-text-pick]'), del = q('[data-text-delete]'), edit = q('.text-edit'), input = q('[data-text-input]'),
      fontSel = q('[data-text-font]'), btnB = q('[data-text-b]'), btnI = q('[data-text-i]'), caps = q('[data-text-caps]'), backSel = q('[data-text-back]'), backColour = q('[data-text-backcolour]'),
      valignSel = q('[data-text-valign]'), fit = q('[data-text-fit]'), backLabel = q('[data-text-back-label]'), backColourLabel = q('[data-text-backcolour-label]'), alignSel = q('[data-text-align]'), colour = q('[data-text-colour]'), colourLabel = q('[data-text-colour-label]'),
      size = q('[data-text-size]'), turn = q('[data-text-turn]');
    const canvas = document.createElement('canvas'); canvas.className = 'text-layer'; canvas.setAttribute('aria-hidden', 'true');
    const box = document.createElement('div'); box.className = 'text-sel'; box.hidden = true;
    for (const place of ['nw', 'ne', 'se', 'sw']) { const corner = document.createElement('span'); corner.className = 'text-scale ' + place; box.append(corner); }       // any corner resizes: the box grows or shrinks about its centre, so all four move
    const guideV = document.createElement('div'), guideH = document.createElement('div');
    guideV.className = 'text-guide v'; guideH.className = 'text-guide h';
    preview.append(canvas, box, guideV, guideH);
    let sel = -1, shown = -2;                                            // shown: the text whose words the editor holds

    // The words in the editor: bold and italic are <b> and <i> in it; a new line is a <br>.
    function writeEditor(t) {
      const nodes = [];
      for (const r of runsOf(t)) {
        const parts = r.s.split('\n'), inner = [];
        parts.forEach((part, k) => { if (k) inner.push(document.createElement('br')); if (part) inner.push(document.createTextNode(part)); });
        let node = inner;
        if (r.b) { const b = document.createElement('b'); b.append(...node); node = [b]; }
        if (r.i) { const i = document.createElement('i'); i.append(...node); node = [i]; }
        nodes.push(...node);
      }
      if (t.text.endsWith('\n')) nodes.push(document.createElement('br'));            // the caret needs a line to stand on
      input.replaceChildren(...nodes);
    }
    function readEditor() {
      const runs = [], push = (s, b, i) => { for (const part of s.split(/(\n)/)) if (part) runs.push(part === '\n' ? { s: part, b: false, i: false } : { s: part, b, i }); };   // (a new line has no style of its own)
      const walk = (node, b, i) => {
        for (const ch of node.childNodes) {
          if (ch.nodeType === 3) push(ch.nodeValue.replace(/\u00a0/g, ' '), b, i);
          else if (ch.nodeName === 'BR') push('\n', false, false);                 // (a new line has no style of its own)
          else if (ch.nodeType === 1) {
            const tag = ch.nodeName, block = tag === 'DIV' || tag === 'P';
            if (block && runs.length && !runs.at(-1).s.endsWith('\n')) push('\n', false, false);
            walk(ch, b || tag === 'B' || tag === 'STRONG' || /^(bold|[6-9]00)$/.test(ch.style.fontWeight), i || tag === 'I' || tag === 'EM' || ch.style.fontStyle === 'italic');
          }
        }
      };
      walk(input, false, false);
      if (input.lastChild?.nodeName === 'BR' && runs.length) { const last = runs.at(-1); last.s = last.s.slice(0, -1); if (!last.s) runs.pop(); }       // the placeholder
      return mergeRuns(runs);
    }
    function fromEditor() {
      let runs = readEditor(), total = plain(runs).length;
      if (total > 400) { runs = mergeRuns(runs.map((r, k) => ({ ...r, s: r.s.slice(0, Math.max(0, r.s.length - (total - 400))) }))); }
      const t = now(); t.runs = runs; t.text = plain(runs);
      if (total > 400) writeEditor(t);
      labels(); changed();
    }
    const showStyle = () => {
      const on = document.activeElement === input;
      btnB.classList.toggle('on', on && document.queryCommandState('bold')); btnI.classList.toggle('on', on && document.queryCommandState('italic'));
    };
    document.addEventListener('selectionchange', showStyle);
    const focusEditor = () => { input.focus(); document.execCommand('selectAll'); };

    function paint() {
      const w = preview.clientWidth, h = preview.clientHeight;
      if (!h) return;
      const k = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
      draw(canvas.getContext('2d'), texts, ratio, canvas.height);
      if (sel < 0 || !texts[sel]) { box.hidden = true; return; }
      const b = bounds(texts[sel], ratio);
      box.hidden = false;
      Object.assign(box.style, { left: b.cx / ratio * 100 + '%', top: b.cy * 100 + '%', width: 2 * b.hw / ratio * 100 + '%', height: 2 * b.hh * 100 + '%', transform: `translate(-50%,-50%) rotate(${b.rot}deg)` });
    }
    function labels() {
      pick.replaceChildren(...texts.map((t, i) => Object.assign(document.createElement('option'), { value: i, textContent: `${i + 1}. ${t.text.trim().slice(0, 24) || '(empty)'}` })));
      vis(pick, texts.length > 1); vis(del, sel >= 0);
      if (sel >= 0) pick.value = String(sel);
    }
    function sync() {
      labels();
      const has = sel >= 0 && !!texts[sel];
      vis(edit, has);
      dialog.classList.toggle('text-selected', has);                   // the picture's controls give way to the text's
      if (!has) return;
      const t = texts[sel];
      if (shown !== sel || document.activeElement !== input) { writeEditor(t); shown = sel; }
      const f = FONTS[t.font], mixed = !!f.mixed;
      valignSel.value = t.valign || 'top'; fit.disabled = !Number.isFinite(t.w);                  // (a point text's box fits its letters, so aligning shows once the box is taller)
      fontSel.value = t.font; alignSel.value = t.align; colour.value = t.color; size.value = t.size; turn.value = clamp(Math.round(t.rot), -45, 45);
      btnB.disabled = btnI.disabled = caps.disabled = mixed; caps.checked = t.caps;                 // (the ransom letters have styles of their own)
      backSel.value = t.back; backColour.value = t.backColor || BACKS[t.back].color || '#ffffff';
      vis(colourLabel, !mixed); vis(backLabel, !mixed); vis(backColourLabel, !mixed && t.back !== 'none');
      backColourLabel.firstChild.textContent = t.back === 'outline' ? 'Outline colour ' : 'Background colour ';
    }
    function select(i) { sel = i; sync(); paint(); }
    const changed = () => { paint(); hooks.changed(); };
    const now = () => texts[sel];

    add.onclick = () => {
      texts.push(newText(texts.length)); select(texts.length - 1); paint(); hooks.commit();
      focusEditor();
    };
    del.onclick = () => { if (sel < 0) return; texts.splice(sel, 1); select(Math.min(sel, texts.length - 1)); hooks.commit(); };
    pick.onchange = () => select(Number(pick.value));
    input.addEventListener('input', fromEditor);
    input.addEventListener('blur', () => hooks.commit());
    input.addEventListener('beforeinput', e => { if (e.inputType === 'insertParagraph') { e.preventDefault(); document.execCommand('insertLineBreak'); } });       // a new line is a <br>, not a <div>
    input.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain')); });     // only the words come in
    input.addEventListener('drop', e => e.preventDefault());
    for (const [button, command] of [[btnB, 'bold'], [btnI, 'italic']]) {
      button.addEventListener('mousedown', e => e.preventDefault());                       // the selection in the editor stays
      button.onclick = () => { if (document.activeElement !== input) input.focus(); document.execCommand(command); fromEditor(); showStyle(); };
    }
    fontSel.onchange = () => { now().font = fontSel.value; sync(); paint(); hooks.commit(); };
    caps.onchange = () => { now().caps = caps.checked; paint(); hooks.commit(); };
    backSel.onchange = () => {
      const t = now(); t.back = backSel.value; t.backColor = t.back === 'outline' ? (luminance(t.color) > .5 ? '#1c1a17' : '#fffdf6') : '';       // an outline in the opposite shade
      const behind = t.back === 'none' || t.back === 'outline' ? null : BACKS[t.back].color;               // letters that would vanish into their background change colour
      if (behind && contrast(t.color, behind) < 3) t.color = contrast('#1c1a17', behind) >= contrast('#fffdf6', behind) ? '#1c1a17' : '#fffdf6';
      sync(); paint(); hooks.commit();
    };
    backColour.oninput = () => { now().backColor = backColour.value; changed(); };
    backColour.onchange = () => hooks.commit();
    document.addEventListener('makazene-fonts', paint);
    alignSel.onchange = () => { now().align = alignSel.value; paint(); hooks.commit(); };
    valignSel.onchange = () => { now().valign = valignSel.value; paint(); hooks.commit(); };
    fit.onclick = () => { Object.assign(now(), { w: null, h: null }); sync(); paint(); hooks.commit(); };
    colour.oninput = () => { now().color = colour.value; changed(); };
    colour.onchange = () => hooks.commit();
    size.oninput = () => { now().size = Number(size.value); changed(); };
    size.onchange = () => hooks.commit();
    turn.oninput = () => { now().rot = Number(turn.value); changed(); };
    turn.onchange = () => hooks.commit();
    dialog.addEventListener('keydown', e => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel >= 0 && !e.target.closest('input, textarea, select, button, [contenteditable]')) { e.preventDefault(); del.onclick(); }
    });

    // Dragging in the preview: a text is moved (or, by its corner, resized); two fingers resize and turn it; anything else is left to the picture.
    const pos = e => { const r = preview.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.height, y: (e.clientY - r.top) / r.height }; };
    const stop = e => { e.stopImmediatePropagation(); };
    const points = new Map();
    let drag = null, pinch = null;
    function snap(t, x, y) {
      const b = bounds(t, ratio), a = b.rot * Math.PI / 180, ex = Math.abs(Math.cos(a)) * b.hw + Math.abs(Math.sin(a)) * b.hh, ey = Math.abs(Math.sin(a)) * b.hw + Math.abs(Math.cos(a)) * b.hh;
      const tol = 7 / preview.clientHeight, margin = .03;
      const pickOne = (v, options) => { let best = null; for (const o of options) if (Math.abs(v - o.at) <= tol && (!best || Math.abs(v - o.at) < Math.abs(v - best.at))) best = o; return best; };
      const sx = pickOne(x, [{ at: ratio / 2, line: ratio / 2, edge: false }, { at: margin + ex, line: margin, edge: true }, { at: ratio - margin - ex, line: ratio - margin, edge: true }]);
      const sy = pickOne(y, [{ at: .5, line: .5, edge: false }, { at: margin + ey, line: margin, edge: true }, { at: 1 - margin - ey, line: 1 - margin, edge: true }]);
      guideV.className = 'text-guide v' + (sx ? ' on' + (sx.edge ? ' edge' : '') : ''); if (sx) guideV.style.left = sx.line / ratio * 100 + '%';
      guideH.className = 'text-guide h' + (sy ? ' on' + (sy.edge ? ' edge' : '') : ''); if (sy) guideH.style.top = sy.line * 100 + '%';
      return { x: sx ? sx.at : x, y: sy ? sy.at : y };
    }
    const beginPinch = () => {
      const [a, b] = [...points.values()], t = now();
      pinch = { d0: Math.max(.01, Math.hypot(a.x - b.x, a.y - b.y)), a0: Math.atan2(b.y - a.y, b.x - a.x), size: t.size, rot: t.rot };
    };
    preview.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const p = pos(e);
      if (drag) {                                                  // a second finger on a text being dragged
        if (points.size === 1 && !pinch) { points.set(e.pointerId, p); try { preview.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } beginPinch(); }
        return stop(e);
      }
      const corner = sel >= 0 ? e.target.closest?.('.text-scale') : null;
      const i = corner ? sel : hit(texts, ratio, p.x, p.y);
      if (i < 0) { if (sel >= 0) select(-1); return; }
      stop(e); e.preventDefault();
      if (i !== sel) select(i);
      try { preview.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      points.set(e.pointerId, p);
      const t = now();
      if (corner) {
        // Like a Photoshop text box: the opposite corner stays where it is. Work in the text's own (turned) frame.
        const b = bounds(t, ratio), a = b.rot * Math.PI / 180, sx = corner.classList.contains('ne') || corner.classList.contains('se') ? 1 : -1, sy = corner.classList.contains('sw') || corner.classList.contains('se') ? 1 : -1;
        const fixedAt = { x: b.cx + Math.cos(a) * (-sx * b.hw) - Math.sin(a) * (-sy * b.hh), y: b.cy + Math.sin(a) * (-sx * b.hw) + Math.cos(a) * (-sy * b.hh) };
        drag = { mode: 'box', id: e.pointerId, start: { ...t }, sx, sy, a, fixedAt, min: t.size * Math.min(ratio, 1) };
      } else drag = { mode: 'move', id: e.pointerId, start: { ...t }, p0: p };
    }, true);
    preview.addEventListener('pointermove', e => {
      if (!drag || !points.has(e.pointerId)) return;
      points.set(e.pointerId, pos(e));
      const t = now();
      if (pinch && points.size === 2) {
        const [a, b] = [...points.values()];
        t.size = clamp(pinch.size * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d0, .015, .5);
        let rot = pinch.rot + (Math.atan2(b.y - a.y, b.x - a.x) - pinch.a0) * 180 / Math.PI;
        t.rot = Math.round(((rot + 540) % 360 - 180) * 10) / 10;
      } else if (e.pointerId === drag.id) {
        const p = points.get(e.pointerId);
        if (drag.mode === 'box') {
          const dx = p.x - drag.fixedAt.x, dy = p.y - drag.fixedAt.y, c = Math.cos(drag.a), s = Math.sin(drag.a);
          const lx = dx * c + dy * s, ly = -dx * s + dy * c;                                      // the pointer in the box's own frame, from the fixed corner
          let w = Math.max(drag.min, drag.sx * lx), h = Math.max(drag.min * .8, drag.sy * ly);
          const centre = () => ({ x: drag.fixedAt.x + (c * drag.sx * w / 2 - s * drag.sy * h / 2), y: drag.fixedAt.y + (s * drag.sx * w / 2 + c * drag.sy * h / 2) });
          let at = centre();
          // The page's centre lines light up when the box is centred on them, and the corner snaps there (when the box is turned square on).
          const tol = 7 / preview.clientHeight, square = Math.abs(Math.abs(c) - 1) < .02 || Math.abs(Math.abs(s) - 1) < .02;
          if (square) {
            if (Math.abs(at.x - ratio / 2) < tol) { if (Math.abs(c) > .5) w = Math.max(drag.min, w + (ratio / 2 - at.x) * 2 / (c * drag.sx)); else h = Math.max(drag.min * .8, h - (ratio / 2 - at.x) * 2 / (s * drag.sy)); at = centre(); }
            if (Math.abs(at.y - .5) < tol) { if (Math.abs(c) > .5) h = Math.max(drag.min * .8, h + (.5 - at.y) * 2 / (c * drag.sy)); else w = Math.max(drag.min, w + (.5 - at.y) * 2 / (s * drag.sx)); at = centre(); }
          }
          const near = square ? .002 : tol * .6, onX = Math.abs(at.x - ratio / 2) <= near, onY = Math.abs(at.y - .5) <= near;
          guideV.className = 'text-guide v' + (onX ? ' on' : ''); if (onX) guideV.style.left = '50%';
          guideH.className = 'text-guide h' + (onY ? ' on' : ''); if (onY) guideH.style.top = '50%';
          Object.assign(t, { w: w / ratio, h, x: at.x / ratio, y: at.y });
        } else {
          const at = snap(t, clamp(drag.start.x * ratio + p.x - drag.p0.x, 0, ratio), clamp(drag.start.y + p.y - drag.p0.y, 0, 1));
          t.x = at.x / ratio; t.y = at.y;
        }
      }
      sync(); changed();
    });
    const lift = e => {
      if (!points.delete(e.pointerId)) return;
      if (pinch && points.size === 1) {                           // one finger is left: carry on moving
        const [[id, p]] = [...points]; pinch = null;
        drag = { mode: 'move', id, start: { ...now() }, p0: p };
        return;
      }
      if (!points.size) { drag = null; pinch = null; guideV.classList.remove('on'); guideH.classList.remove('on'); hooks.commit(); }
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) preview.addEventListener(type, lift);
    preview.addEventListener('dblclick', e => { if (sel >= 0 && hit(texts, ratio, pos(e).x, pos(e).y) === sel) { focusEditor(); } });
    new ResizeObserver(paint).observe(preview);
    sync();
    return { paint, sync, select, dispose() { document.removeEventListener('makazene-fonts', paint); document.removeEventListener('selectionchange', showStyle); }, reset() { drag = pinch = null; shown = -2; points.clear(); sel = Math.min(sel, texts.length - 1); sync(); paint(); }, add: () => add.click() };
  }

  window.MakazeneText = { FONTS, BACKS, ready, draw, bounds, hit, newText, validate, refresh, refreshAll, html, attach, want };
})();
