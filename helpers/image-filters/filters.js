/* Image filters: gives one picture, or several at once, the same look. The pictures themselves (choosing, showing, saving) are handled by
   ../shared/batch-tool.js.

   A recipe is a set of values for the controls (the adjustments of light, colour and grain, and one print effect) with the few controls that
   matter to it. "Make your own" has all the controls. Every size (grain, dots,
   pixels) is a share of the picture's shorter side, so the small preview and the full-size file look the same. */
(function () {
  'use strict';
  // ---------- the text of "Ghost text" ----------
  // Some sentences that sound as if they came out of somebody's notebook; always the same for the same seed.
  function someText(seed) {
    const random = randomiser(seed * 104729), pick = list => list[Math.floor(random() * list.length)];
    const thing = ['window', 'staircase', 'harbour', 'letter', 'kitchen', 'radio', 'photograph', 'corridor', 'garden', 'last bus', 'telephone', 'empty chair', 'street lamp', 'suitcase', 'swimming pool', 'cinema', 'rooftop', 'shop sign', 'playground', 'map'];
    const did = ['was still warm', 'had been painted over twice', 'smelled of rain', 'belonged to nobody', 'kept its own time', 'leaned a little to the left', 'was closed on Mondays', 'looked smaller than before', 'hummed all night', 'had lost its colour', 'was where we left it', 'would not open'];
    const who = ['she', 'he', 'my neighbour', 'the photographer', 'someone', 'your brother', 'the caretaker', 'a stranger'], act = ['counted the steps', 'wrote the number down', 'waited for the light to change', 'folded the paper again', 'said nothing about it', 'walked home the long way', 'forgot the name of the street', 'took the same picture twice', 'left the door open', 'drew a line under the date'];
    const when = ['That summer', 'By the end of the week', 'Early in the morning', 'After the storm', 'Years later', 'Just before closing', 'On the second day', 'Every evening at six'];
    const make = [
      () => `The ${pick(thing)} ${pick(did)}, and ${pick(who)} ${pick(act)}.`,
      () => `${pick(when)} ${pick(who)} ${pick(act)}.`,
      () => `${pick(when)} the ${pick(thing)} ${pick(did)}.`,
      () => `Nobody asked about the ${pick(thing)}.`,
      () => `Between the ${pick(thing)} and the ${pick(thing)} there was only the sound of the sea.`,
      () => `I remember the ${pick(thing)} because it ${pick(did)}.`,
      () => `If ${pick(who)} ${pick(act)}, it was not on purpose.`
    ];
    const lines = [];
    let last = -1;
    while (lines.length < 12) { const n = Math.floor(random() * make.length); if (n !== last) lines.push(make[last = n]()); }
    return lines.join(' ');
  }

  // The fonts are the site's own; each is fetched when it is first chosen.
  const FONTS = {
    serif: ['Libre Baskerville', 'libre-baskerville', 'serif'], fine: ['Cormorant Garamond', 'cormorant-garamond', 'serif'], sans: ['Work Sans', 'work-sans', 'sans-serif'],
    narrow: ['Oswald', 'oswald', 'sans-serif'], headline: ['Anton', 'anton', 'sans-serif'], typewriter: ['Courier Prime', 'courier-prime', 'monospace'],
    worn: ['Special Elite', 'special-elite', 'monospace'], hand: ['Caveat', 'caveat', 'cursive']
  };
  const asked = new Set();
  function fetchFont(key, ready) {
    if (asked.has(key) || !window.FontFace) return;
    asked.add(key);
    const [name, file] = FONTS[key], LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122', MORE = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1EFF';
    Promise.allSettled([['latin', LATIN], ['latin-ext', MORE]].map(([part, unicodeRange]) => {
      const face = new FontFace(name, `url("../../res/fonts/${file}-${part}-400-normal.woff2")`, { unicodeRange });
      document.fonts.add(face);
      return face.load();
    })).then(ready);
  }

  const PLAIN = { brightness: 0, contrast: 0, colour: 100, warmth: 0, fade: 0, edges: 0, grain: 0, effect: 'none', size: 30, wear: 50, slip: 40, passes: 1, seed: 1, leading: 130, angle: 0, font: 'serif', text: someText(1), dark: '#1c1a17', second: '#f0503c', light: '#ffffff' };
  // Name, starting values, controls in the order shown. A control may have its own label here: 'size:Dot size'.
  // 'darkness' is brightness the other way round; 'dark', 'second' and 'light' are the colours of the ink, the second ink and the paper;
  // 'seed' is the button that makes new random marks.
  const RECIPES = [
    ['Make your own', {}, []],                                                            // (has all the controls: see arrange)
    ['Black & white', { colour: 0, contrast: 8 }, ['brightness', 'contrast', 'grain']],
    ['Noir', { colour: 0, contrast: 45, brightness: -8, edges: 55, grain: 30 }, ['contrast', 'edges', 'grain']],
    ['Old photo', { colour: 60, warmth: 35, fade: 45, edges: 25, grain: 25 }, ['fade', 'warmth', 'edges', 'grain']],
    ['Vignette', { edges: 65 }, ['edges:Strength', 'brightness', 'contrast']],
    ['Two inks', { effect: 'duotone', contrast: 15, dark: '#1f2a5c', light: '#f6dfc4' }, ['dark', 'light', 'contrast']],
    ['Newsprint', { effect: 'dots', contrast: 20, brightness: 6, light: '#f1eadb' }, ['size:Dot size', 'brightness', 'contrast', 'light']],
    ['Comic', { effect: 'comic', colour: 150, contrast: 15, brightness: 8, size: 35 }, ['size:Dot size', 'colour', 'brightness']],
    ['Riso', { effect: 'dots', contrast: 25, grain: 30, size: 20, dark: '#d8352a', light: '#f7f1e3' }, ['dark', 'light', 'size:Dot size', 'grain']],
    ['Screen print', { effect: 'steps', contrast: 20, dark: '#14323a', light: '#f3c14b' }, ['dark', 'light', 'brightness', 'contrast']],
    ['Stamp', { effect: 'solid', contrast: 10, dark: '#b3241c', light: '#fbf7ee' }, ['dark', 'light', 'darkness', 'size:Smoothness']],
    ['Pixels', { effect: 'pixels', contrast: 15 }, ['size:Pixel size', 'brightness', 'contrast', 'dark', 'light']],
    ['Photocopy', { effect: 'copy', contrast: 20 }, ['passes', 'darkness', 'contrast', 'dark', 'light', 'seed']],
    ['Worn riso', { effect: 'rough', contrast: 25, size: 20, dark: '#14655a', light: '#f7f1e3' }, ['dark', 'light', 'size:Dot size', 'wear', 'seed']],
    ['Letterpress', { effect: 'press', contrast: 10, brightness: 10, size: 20, dark: '#24211d', light: '#f2ead8' }, ['dark', 'light', 'darkness', 'wear', 'size:Smoothness', 'seed']],
    ['Misprint', { effect: 'misprint', contrast: 20, brightness: 8, colour: 130, size: 15, dark: '#1d5fa8', light: '#f7f1e3' }, ['dark', 'second', 'light', 'slip:Misalignment', 'size:Dot size', 'wear:Patchy ink', 'seed']],
    ['Carbon copy', { effect: 'carbon', contrast: 15, dark: '#37389a', light: '#f3efe2' }, ['dark', 'light', 'darkness', 'wear:Smudges', 'size:Softness', 'seed']],
    ['Fax', { effect: 'fax', contrast: 20, brightness: 8, size: 20, dark: '#2b2a33', light: '#e9e6dc' }, ['wear:Bad line', 'size:Coarseness', 'darkness', 'contrast', 'seed']],
    ['Saved too often', { effect: 'jpeg', contrast: 20, colour: 140, size: 40, wear: 70 }, ['wear:Times saved', 'size:Block size', 'colour', 'contrast']],
    ['Scratched negative', { effect: 'scratched', contrast: 8, fade: 15, grain: 25, wear: 65, slip: 55 }, ['wear:Scratches', 'slip:Dust and hairs', 'fade', 'grain', 'seed']],
    ['Bad VCR', { effect: 'tape', contrast: 5, colour: 125 }, ['wear:Tracking errors', 'slip:Colour bleeding', 'colour', 'brightness', 'seed']],
    ['Old screen', { effect: 'screen', contrast: 10, colour: 125, brightness: 8 }, ['size:Line size', 'wear:Glow', 'slip:Curve', 'colour', 'brightness']],
    ['Ghost text', { effect: 'text', contrast: 5, size: 18, wear: 60, slip: 45, light: '#fff3dc' }, ['text', 'font', 'size:Text size', 'leading', 'angle', 'wear:Visibility', 'slip:Blur', 'light:Text colour']]
  ].map(([name, start, controls]) => ({ name, start: { ...PLAIN, ...start }, values: { ...PLAIN, ...start }, controls }));      // values: as changed by the person
  const OWN = RECIPES[0], ADJUST = ['brightness', 'contrast', 'colour', 'warmth', 'fade', 'edges', 'grain'];
  const TWO = ['dark', 'light'], INKS = { duotone: TWO, dots: TWO, copy: TWO, solid: TWO, steps: TWO, pixels: TWO, rough: TWO, carbon: TWO, fax: TWO,
    press: TWO, text: ['light:Text colour'],
    misprint: ['dark', 'second', 'light'] };                             // the colours that each effect is printed with
  const SIZED = { dots: 'Dot size', comic: 'Dot size', copy: 'Shadow size', solid: 'Smoothness', pixels: 'Pixel size',
    rough: 'Dot size', misprint: 'Dot size', carbon: 'Softness', fax: 'Coarseness', jpeg: 'Block size', press: 'Smoothness', screen: 'Line size', text: 'Text size' };      // what the size means to an effect; the others have none
  const WORN_BY = { rough: 'Wear', misprint: 'Patchy ink', carbon: 'Smudges', fax: 'Bad line', jpeg: 'Times saved', tape: 'Tracking errors', press: 'Wear', scratched: 'Scratches', screen: 'Glow', text: 'Visibility' };
  const SLIPS = { misprint: 'Misalignment', tape: 'Colour bleeding', scratched: 'Dust and hairs', screen: 'Curve', text: 'Blur' }, COPIES = { copy: 'Generations' };                   // the same for the wear and the slip

  const $ = id => document.getElementById(id);
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
  const rgb = hex => { const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };

  // ---------- the filter ----------
  const NOISE = 256, noise = new Float32Array(NOISE * NOISE);                             // film grain: a tile of random values around 0, always the same
  { let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < noise.length; i++) noise[i] = random() + random() + random() - 1.5; }
  function grainAt(x, y) {                                                                // smooth between the values of the tile
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, m = NOISE - 1;
    const a = (yi & m) * NOISE, b = (yi + 1 & m) * NOISE, l = xi & m, r = xi + 1 & m;
    return (noise[a + l] * (1 - fx) + noise[a + r] * fx) * (1 - fy) + (noise[b + l] * (1 - fx) + noise[b + r] * fx) * fy;
  }

  const WAVE = Float32Array.from({ length: 1024 }, (_, i) => Math.cos(i / 1024 * 2 * Math.PI) / 4);
  // How dark a tone must be for ink at this point of a screen of dots (0 to 1); ax, ay: the direction of the rows, in dots per pixel.
  const screenAt = (x, y, ax, ay) => WAVE[(x * ax + y * ay) * 1024 & 1023] + WAVE[(y * ax - x * ay) * 1024 & 1023] + .5;

  // The adjustments: returns a function that changes the pixel in `out` (red, green, blue).
  function adjuster(s, w, h) {
    const f = s.contrast >= 0 ? 1 + s.contrast / 50 : 1 + s.contrast / 125, tone = Float32Array.from({ length: 256 }, (_, v) => (v + s.brightness * .8 - 128) * f + 128);
    const colour = s.colour / 100, warm = s.warmth * .35, fade = s.fade / 100, edges = s.edges / 100, grain = s.grain * .75, cell = Math.max(1, Math.min(w, h) / 650);
    return (out, x, y) => {
      let r = clamp(tone[out[0]]), g = clamp(tone[out[1]]), b = clamp(tone[out[2]]);
      const l = .299 * r + .587 * g + .114 * b;
      r = l + (r - l) * colour + warm; g = l + (g - l) * colour + warm * .25; b = l + (b - l) * colour - warm;
      if (fade) { const k = 1 - fade * .4, up = fade * 80; r = r * k + up; g = g * k + up * .95; b = b * k + up * .9; }
      if (edges) {
        const dx = x / w * 2 - 1, dy = y / h * 2 - 1, d = Math.max(0, (dx * dx + dy * dy - .35) / 1.65), k = 1 - edges * d * (1.6 - .6 * d);
        r *= k; g *= k; b *= k;
      }
      if (grain) { const n = grainAt(x / cell, y / cell) * grain; r += n; g += n; b += n; }
      out[0] = clamp(r); out[1] = clamp(g); out[2] = clamp(b);
    };
  }

  // A small copy of the picture as numbers, `across` pixels on its shorter side.
  function reduced(source, w, h, across) {
    const k = Math.min(1, across / Math.min(w, h)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k)); canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);              // see-through parts count as white here
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { canvas, w: canvas.width, h: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  function tones(small, adjust, w, h) {                                                   // the adjusted lightness of a small copy
    const out = [0, 0, 0], result = new Float32Array(small.w * small.h);
    for (let i = 0; i < result.length; i++) {
      out[0] = small.data[4 * i]; out[1] = small.data[4 * i + 1]; out[2] = small.data[4 * i + 2];
      adjust(out, (i % small.w + .5) / small.w * w, (Math.floor(i / small.w) + .5) / small.h * h);
      result[i] = .299 * out[0] + .587 * out[1] + .114 * out[2];
    }
    return result;
  }

  function between(grid, gw, gh, u, v) {                                                  // a value of a small grid, smooth between its points
    u = Math.min(gw - 1, Math.max(0, u)); v = Math.min(gh - 1, Math.max(0, v));
    const x = Math.floor(u), y = Math.floor(v), x2 = Math.min(gw - 1, x + 1), y2 = Math.min(gh - 1, y + 1), fx = u - x, fy = v - y;
    return (grid[y * gw + x] * (1 - fx) + grid[y * gw + x2] * fx) * (1 - fy) + (grid[y2 * gw + x] * (1 - fx) + grid[y2 * gw + x2] * fx) * fy;
  }

  // ---------- worn-out prints and bad copies ----------
  // Always the same random numbers for the same seed, so that the preview and the file have the same marks.
  function randomiser(seed) {
    let a = seed | 0;
    return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  // Each picture has marks of its own: its file is part of the seed.
  function seedOf(p, s) {
    let n = s.seed * 7919;
    for (const c of p.file ? p.file.name + p.file.size : '') n = Math.imul(n ^ c.charCodeAt(0), 16777619);
    return n;
  }
  const unit = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const rise = (v, from, to) => { v = unit((v - from) / (to - from)); return v * v * (3 - 2 * v); };                     // 0 below `from`, 1 above `to`

  function adjusted(small, adjust, w, h) {                                                // the adjusted colours of a small copy: [red, green, blue]
    const out = [0, 0, 0], n = small.w * small.h, planes = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) out[c] = small.data[4 * i + c];
      adjust(out, (i % small.w + .5) / small.w * w, (Math.floor(i / small.w) + .5) / small.h * h);
      for (let c = 0; c < 3; c++) planes[c][i] = out[c];
    }
    return planes;
  }

  function toCanvas(small, value) {                                                       // value(i, channel): the colours of the small copy, 0 to 255
    const ctx = small.canvas.getContext('2d'), image = ctx.createImageData(small.w, small.h), d = image.data;
    for (let i = 0; i < small.w * small.h; i++) { for (let c = 0; c < 3; c++) d[4 * i + c] = value(i, c); d[4 * i + 3] = 255; }
    ctx.putImageData(image, 0, 0);
    return small.canvas;
  }

  // Loses detail as JPEG does: the plane is cut in blocks of 8 × 8 and each is rounded to a few waves.
  const DCT = Float32Array.from({ length: 64 }, (_, i) => (i < 8 ? Math.SQRT1_2 : 1) / 2 * Math.cos((2 * (i & 7) + 1) * (i >> 3) * Math.PI / 16));
  function squash(plane, w, h, coarse, ox, oy) {
    const a = new Float32Array(64), b = new Float32Array(64);
    for (let top = -oy; top < h; top += 8) for (let left = -ox; left < w; left += 8) {
      for (let i = 0; i < 64; i++) a[i] = plane[Math.min(h - 1, Math.max(0, top + (i >> 3))) * w + Math.min(w - 1, Math.max(0, left + (i & 7)))];
      for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let t = 0; for (let x = 0; x < 8; x++) t += a[y * 8 + x] * DCT[u * 8 + x]; b[y * 8 + u] = t; }
      for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let t = 0; for (let y = 0; y < 8; y++) t += b[y * 8 + u] * DCT[v * 8 + y]; const q = (4 + 3 * (u + v)) * coarse; a[v * 8 + u] = Math.round(t / q) * q; }
      for (let v = 0; v < 8; v++) for (let x = 0; x < 8; x++) { let t = 0; for (let u = 0; u < 8; u++) t += a[v * 8 + u] * DCT[u * 8 + x]; b[v * 8 + x] = t; }
      for (let y = Math.max(0, -top); y < 8 && top + y < h; y++) for (let x = Math.max(0, -left); x < 8 && left + x < w; x++) { let t = 0; for (let v = 0; v < 8; v++) t += b[v * 8 + x] * DCT[v * 8 + y]; plane[(top + y) * w + left + x] = t; }
    }
  }

  // A copy of a copy of a copy: every pass copies the page that came out of the one before, a little askew and enlarged, through a lens that
  // is not quite sharp, to toner that is either there or not. Returns the lightness of the last page, on a grid of fixed size.
  let latest = {};                                                                        // the last result, as new colours of ink and paper do not change it
  function copies({ s, source, w, h, adjust, random, seed }) {
    const key = [w, h, seed, s.passes, ...ADJUST.map(k => s[k])].join();
    if (latest.source === source && latest.key === key) return latest.result;
    const small = reduced(source, w, h, 640), { w: gw, h: gh } = small, side = Math.min(gw, gh), BLOCK = Math.max(4, Math.round(side / 28)), bw = Math.ceil(gw / BLOCK), bh = Math.ceil(gh / BLOCK);
    let page = tones(small, adjust, w, h), next = new Float32Array(gw * gh);
    const lean = (random() < .5 ? -1 : 1) * (.0015 + .003 * random()), driftX = (random() - .5) * .006 * side, driftY = (random() - .5) * .006 * side;       // this machine always pulls the same way
    for (let pass = 0; pass < s.passes; pass++) {
      const near = new Float32Array(bw * bh), count = new Float32Array(bw * bh);
      for (let y = 0; y < gh; y++) for (let x = 0, b = Math.floor(y / BLOCK) * bw; x < gw; x++) { const i = b + Math.floor(x / BLOCK); near[i] += page[y * gw + x]; count[i]++; }
      for (let i = 0; i < near.length; i++) near[i] /= count[i];
      const turn = pass ? lean + (random() - .5) * .003 : 0, grow = pass ? 1 / 1.006 : 1, dx = pass ? driftX + (random() - .5) * .004 * side : 0, dy = pass ? driftY + (random() - .5) * .004 * side : 0;
      const exposure = pass ? 122 + (random() - .5) * 34 : 112, ox = random() * 256, oy = random() * 256, fine = 960 / side, worn = pass / 9;
      const shade = near.map((l, i) => {                                                  // what changes slowly over the page: patches, and large dark areas that come out thin and spotted
        const u = (i % bw) * BLOCK * fine, v = Math.floor(i / bw) * BLOCK * fine;
        return grainAt(u * .012 + oy, v * .012 + ox) * (12 + 34 * worn) + Math.max(0, 110 - l) * (.22 + .3 * worn);
      }), oxi = ox | 0, oyi = oy | 0;
      const from = page, to = next, slow = pass ? shade : near, line = new Float32Array(bw), blot = new Float32Array(gw + 3), step = fine * .17 * 3;
      for (let y = 0; y < gh; y++) {
        const by = Math.min(bh - 1, Math.max(0, (y + .5) / BLOCK - .5)), b0 = Math.floor(by), b1 = Math.min(bh - 1, b0 + 1), bf = by - b0, noiseRow = (y + oyi & 255) * NOISE, cy = (y - gh / 2) * grow;
        for (let i = 0; i < bw; i++) line[i] = slow[b0 * bw + i] * (1 - bf) + slow[b1 * bw + i] * bf;
        if (pass) for (let i = 0; i < gw / 3 + 1; i++) blot[i] = grainAt(i * step + oy, y * fine * .17 + ox);       // (every third pixel is enough for the larger blots)
        for (let x = 0; x < gw; x++) {
          const bx = Math.min(bw - 1, Math.max(0, (x + .5) / BLOCK - .5)), a0 = bx | 0, a1 = a0 + 1 < bw ? a0 + 1 : a0, around = line[a0] + (line[a1] - line[a0]) * (bx - a0);
          const toner = noise[noiseRow + (x + oxi & 255)] * .67;
          let t;
          if (pass) {
            const cx = (x - gw / 2) * grow, u = cx - cy * turn + dx + gw / 2, v = cy + cx * turn + dy + gh / 2, x0 = Math.floor(u), y0 = Math.floor(v);
            let l = 255;
            if (x0 >= 1 && y0 >= 1 && x0 < gw - 2 && y0 < gh - 2) {
              const i = y0 * gw + x0, a = i - gw, b = i + gw, c = b + gw, fx = u - x0, fy = v - y0;                        // smooth between the pixels, and a little blurred
              const w0 = 1 - fx, w1 = 2 - fx, w2 = 1 + fx, r0 = (1 - fy) / 16, r1 = (2 - fy) / 16, r2 = (1 + fy) / 16, r3 = fy / 16;
              l = (from[a - 1] * w0 + from[a] * w1 + from[a + 1] * w2 + from[a + 2] * fx) * r0 + (from[i - 1] * w0 + from[i] * w1 + from[i + 1] * w2 + from[i + 2] * fx) * r1
                + (from[b - 1] * w0 + from[b] * w1 + from[b + 1] * w2 + from[b + 2] * fx) * r2 + (from[c - 1] * w0 + from[c] * w1 + from[c + 1] * w2 + from[c + 2] * fx) * r3;
              l *= .86;                                                                   // the paper gets a little greyer, so it catches toner too
            } else if (u > -2 && v > -2 && u < gw + 1 && v < gh + 1) l = 90;              // the shadow at the edge of the page
            const third = x / 3 | 0;
            t = (l + around + toner * (50 + 75 * worn) + (blot[third] + (blot[third + 1] - blot[third]) * (x / 3 - third)) * (22 + 55 * worn) - exposure) * 3.2 + 128;
          } else {
            const l = from[y * gw + x];
            t = (l + (l - around) * 1.1 + (around < 70 ? (70 - around) * .45 : 0) - exposure) * 3.4 + 128 + toner * 95;
          }
          to[y * gw + x] = t < 0 ? 0 : t > 255 ? 255 : t;
        }
      }
      for (let n = pass ? Math.round((25 + 110 * worn) * Math.max(gw, gh) / side) : 0; n > 0; n--) {       // specks of dust, and of missing toner
        const cx = random() * gw, cy = random() * gh, size = side * (.0008 + .0035 * random() ** 3), value = random() < .5 ? 0 : 255;
        for (let y = Math.max(0, Math.ceil(cy - size)); y <= Math.min(gh - 1, cy + size); y++) {
          for (let x = Math.max(0, Math.ceil(cx - size)); x <= Math.min(gw - 1, cx + size); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= size * size) to[y * gw + x] = value;
        }
      }
      [page, next] = [next, page];
    }
    const result = { grid: page, w: gw, h: gh };
    latest = { source, key, result };
    return result;
  }

  // Each of these gets the job (see paint) and returns either a function that changes the pixel in `out`, or a small canvas to be enlarged.
  // The function may have an `over`, which draws on top of the result.
  const WORN = {
    // Riso: uneven ink, pale lines across, the tracks of a roller, dust and specks.
    rough({ s, h, short, adjust, dots, dark, light, random }) {
      const wear = s.wear / 100, ox = random() * 256, oy = random() * 256, lines = new Float32Array(701), track = [random(), random()].map(v => v * .9 + .05);
      for (let n = Math.round(wear * 16); n > 0; n--) { const at = Math.floor(random() * 700), deep = .3 + random() * .7; for (let i = 0; i < 1 + random() * 4; i++) lines[Math.min(700, at + i)] = deep; }
      return (out, x, y) => {
        adjust(out, x, y);
        const u = x / short, v = y / short, l = .299 * out[0] + .587 * out[1] + .114 * out[2];
        let k = dots(l / 255, x, y);
        const patch = grainAt(u * 5 + ox, v * 5 + oy) + .5 * grainAt(u * 16 + oy, v * 11 + ox), fine = grainAt(u * 330 + ox, v * 330 + oy);
        const at = y / h * 700, line = lines[at | 0] * (.5 + grainAt(u * 9 + ox, v * 90));
        let bare = wear * (rise(patch, 0, 1.3) * .75 + Math.max(0, line)) + wear * .55 * rise(fine + patch * .4, .25, .9);
        for (const t of track) { const d = Math.abs(u - t); if (d < .016) bare += wear * .8 * rise(grainAt(u * 60, v * 45 + t * 99), .1, .5) * (1 - d / .016); }
        k *= 1 - unit(bare);
        const dust = grainAt(u * 85 + oy, v * 85 + ox);
        if (dust > 1.12 - wear * .2) k = 0; else if (dust < -1.2 + wear * .15) k = Math.max(k, .85);
        for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * k;
      };
    },

    // Two inks, each printed from its own plate; the second plate has slipped and turned a little.
    misprint({ s, source, w, h, short, cell, screen, ink, adjust, dark, second, light, random }) {
      const small = reduced(source, w, h, 3 * short / cell), planes = adjusted(small, adjust, w, h), n = small.w * small.h, wear = s.wear / 100;
      const one = new Float32Array(n), two = new Float32Array(n), [r, g, b] = planes;
      for (let i = 0; i < n; i++) { one[i] = (.65 * r[i] + .3 * g[i] + .05 * b[i]) / 255; two[i] = (.1 * r[i] + .4 * g[i] + .5 * b[i]) / 255; }
      const way = random() * 2 * Math.PI, far = s.slip / 100 * .06 * short, turn = (random() - .5) * s.slip / 100 * .05, dx = Math.cos(way) * far, dy = Math.sin(way) * far;
      const ox = random() * 256, oy = random() * 256, [a1, b1] = screen(15), [a2, b2] = screen(75);
      const plate = (grid, x, y, ax, ay, off) => {
        if (x < 0 || y < 0 || x >= w || y >= h) return 0;                                 // outside the plate: only paper
        const patch = grainAt(x / short * 6 + ox + off, y / short * 6 + oy) + .5 * grainAt(x / short * 40 + oy, y / short * 40 + ox + off);
        const fine = grainAt(x / short * 300 + off, y / short * 300);
        return ink(between(grid, small.w, small.h, x / w * small.w - .5, y / h * small.h - .5), screenAt(x, y, ax, ay)) * (1 - wear * (.85 * rise(patch, .1, 1) + .3 * rise(fine, 0, .8)));
      };
      return (out, x, y) => {
        const cx = x - w / 2, cy = y - h / 2, k1 = plate(one, x, y, a1, b1, 0), k2 = plate(two, x - cy * turn - dx, y + cx * turn - dy, a2, b2, 50);
        for (let c = 0; c < 3; c++) out[c] = light[c] * (1 - k1 * (1 - dark[c] / 255)) * (1 - k2 * (1 - second[c] / 255));
      };
    },

    // Soft and a little doubled, with smudges, a film of colour all over and a few creases.
    carbon({ s, source, w, h, short, size, adjust, dark, light, random }) {
      const small = reduced(source, w, h, 520 - 400 * Math.sqrt(size)), grid = tones(small, adjust, w, h), wear = s.wear / 100, ox = random() * 256, oy = random() * 256;
      const creases = Array.from({ length: Math.round(wear * 4) }, () => { const a = random() * Math.PI; return [Math.cos(a), Math.sin(a), Math.cos(a) * random() * w + Math.sin(a) * random() * h]; });
      const at = (x, y) => 1 - between(grid, small.w, small.h, x / w * small.w - .5, y / h * small.h - .5) / 255, shift = short * (.004 + .012 * wear);
      return (out, x, y) => {
        const u = x / short, v = y / short, press = grainAt(u * 4 + ox, v * 4 + oy), fibre = grainAt(u * 240 + ox, v * 240 + oy) + .6 * grainAt(u * 60, v * 380);
        const smear = rise(grainAt(u * 5 + v * 2 + oy, v * 26 - u * 9 + ox) + .5 * press, .15, 1.3);
        let k = Math.max(at(x, y), (.25 + .35 * wear) * at(x - shift, y - shift * .6));
        k = Math.pow(k, 1.25) * (.88 + .14 * press) * (1 - .22 * Math.max(0, fibre)) + wear * (.07 + .34 * smear) + .03 * fibre;
        for (const [cx, cy, c] of creases) { const d = Math.abs(x * cx + y * cy - c + short * .006 * grainAt(u * 12, v * 12)) / short; if (d < .004) k += .35 * (1 - d / .004) * (.6 + press); }
        k = .92 * unit(k);
        for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * k;
      };
    },

    // Black or white dots, twice as tall as they are wide; rows that are lost, repeated or out of place; paper that has faded.
    fax({ s, source, w, h, short, size, adjust, dark, light, random }) {
      const small = reduced(source, w, h, 1 / (.0028 + .012 * size)), tone = tones(small, adjust, w, h), gw = small.w, gh = Math.ceil(small.h / 2), grid = new Float32Array(gw * gh), wear = s.wear / 100;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) grid[y * gw + x] = ((tone[2 * y * gw + x] + tone[Math.min(small.h - 1, 2 * y + 1) * gw + x]) / 2 - 128) * 1.25 + 128;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const i = y * gw + x, on = grid[i] > 127, error = grid[i] - (on ? 255 : 0);
        grid[i] = on ? 0 : 1;
        if (x + 1 < gw) grid[i + 1] += error * .44;
        if (y + 1 < gh) { if (x) grid[i + gw - 1] += error * .18; grid[i + gw] += error * .3; }
      }
      for (let y = 1; y < gh; y++) {
        if (random() > wear * .11) continue;
        const kind = random(), rows = 1 + Math.floor(random() * random() * 7), slide = Math.round((random() - .5) * gw * .5), from = Math.floor(random() * gw * .6), before = grid.slice((y - 1) * gw, y * gw);
        for (let j = y; j < Math.min(gh, y + rows); j++) {
          const row = grid.slice(j * gw, (j + 1) * gw);
          for (let x = 0; x < gw; x++) if (kind < .35) grid[j * gw + x] = before[x]; else if (kind < .65) grid[j * gw + x] = row[(x + slide + gw) % gw]; else if (kind < .85) { if (x > from) grid[j * gw + x] = 0; } else if (x > from && x < from + gw * .4) grid[j * gw + x] = random() < .6 ? 1 : 0;
        }
        y += rows;
      }
      for (let n = Math.floor(wear * 3 + random() * .9); n > 0 && wear; n--) { const x = Math.floor(random() * gw); for (let y = 0; y < gh; y++) if (random() < .85) grid[y * gw + x] = 1; }     // dirt on the glass
      const ox = random() * 256, oy = random() * 256;
      return (out, x, y) => {
        const u = x / short, v = y / short, faded = wear * .75 * rise(grainAt(u * 1.5 + ox, v * 4 + oy) + .3 * grainAt(u * 2, v * 45 + oy), -.1, 1);
        const k = grid[Math.min(gh - 1, Math.floor(y / h * gh)) * gw + Math.min(gw - 1, Math.floor(x / w * gw))] * (1 - faded) + .05 * wear * (1 + grainAt(u * 3 + oy, v * 3 + ox));
        for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * unit(k);
      };
    },

    // Letterpress from worn wood or metal: solid ink where it is dark, breaking up where it is lighter, with a rim of ink squeezed out at the edges.
    press({ s, source, w, h, short, size, adjust, dark, light, random }) {
      const small = reduced(source, w, h, 800 - 620 * Math.sqrt(size)), grid = tones(small, adjust, w, h), wide = reduced(source, w, h, 70), around = tones(wide, adjust, w, h);
      const wear = s.wear / 100, ox = random() * 256, oy = random() * 256, tilt = (random() - .5) * .5;
      return (out, x, y) => {
        const l = Math.pow(between(grid, small.w, small.h, x / w * small.w - .5, y / h * small.h - .5) / 255, .62), near = Math.pow(between(around, wide.w, wide.h, x / w * wide.w - .5, y / h * wide.h - .5) / 255, .62);
        const u = x / short, v = y / short, press = grainAt(u * 3 + ox, v * 3 + oy) + .5 * grainAt(u * 9 + oy, v * 9 + ox) + tilt * (u - .5);
        const wood = grainAt(u * 130 + ox + 2.5 * grainAt(u * 4, v * 1.5), v * 5 + oy), pit = grainAt(u * 260 + oy, v * 260 + ox) + .7 * grainAt(u * 90 + ox, v * 90 + oy);
        const cover = 1.12 - l * 1.75 + (near - l) * 1.1;                                 // how much ink there is, against how rough the block is
        const k = rise(cover - (pit * .34 + wood * .42) * (.35 + 1.1 * wear) - wear * (.12 + .3 * press), 0, .12);
        const film = k * (.97 - .05 * wear * unit(pit));
        for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * unit(film);
      };
    },

    // A negative that has been dragged around: scratches along the film, dust and hairs. They are drawn as lines, so they are sharp at any size.
    scratched({ s, w, h, short, adjust, random }) {
      const wear = s.wear / 100, dirt = s.slip / 100, seeds = [random(), random(), random()].map(v => v * 1e9);
      const pixel = (out, x, y) => adjust(out, x, y);
      pixel.over = ctx => {
        const along = h >= w, long = along ? h : w, wide = along ? w : h, at = (a, b) => along ? [b, a] : [a, b];           // the film runs along the longer side
        ctx.lineCap = ctx.lineJoin = 'round';
        let next = randomiser(seeds[0]);
        for (let i = 0; i < 110; i++) {                                                   // every mark is made up, also those not shown, so that the others stay where they are
          const x = next() * wide, tone = next(), full = next() < .25, from = full ? -.05 : next() * .9, length = full ? 1.2 : .03 + .4 * next() ** 2, thick = short * (.0005 + .0016 * next() ** 4), lean = (next() - .5) * .02 * wide, alpha = .25 + .65 * next(), bend = next() * 99;
          if (i >= wear * 110) continue;
          ctx.strokeStyle = tone < .62 ? '#fffdf4' : tone < .78 ? '#141210' : tone < .9 ? '#8fe0d0' : '#f4d873'; ctx.lineWidth = Math.max(.5, thick);
          for (let n = 0; n < 24; n++) {                                                  // in pieces, some of them missing or faint
            const a = from + length * n / 24, piece = grainAt(bend + n * .37, bend);
            if (piece < -.35) continue;
            const place = t => at((from + length * t) * long, x + lean * t + short * .0025 * grainAt(bend + t * 5, bend * 2));
            ctx.globalAlpha = unit(alpha * (.75 + .5 * piece));
            ctx.beginPath(); ctx.moveTo(...place(n / 24)); ctx.lineTo(...place((n + .5) / 24)); ctx.lineTo(...place((n + 1) / 24)); ctx.stroke();
          }
        }
        next = randomiser(seeds[1]);
        for (let i = 0; i < 700; i++) {
          const x = next() * w, y = next() * h, size = short * (.0006 + .0042 * next() ** 6), tone = next(), alpha = .45 + .5 * next(), turn = next() * 6, flat = .4 + .6 * next();
          if (i >= dirt * 700) continue;
          ctx.globalAlpha = alpha; ctx.fillStyle = tone < .8 ? '#fffdf6' : '#171513';
          ctx.beginPath(); ctx.ellipse(x, y, Math.max(.4, size), Math.max(.4, size * flat), turn, 0, 7); ctx.fill();
        }
        next = randomiser(seeds[2]);
        for (let i = 0; i < 26; i++) {
          let x = next() * w, y = next() * h, way = next() * 6.3, curl = (next() - .5) * .5;
          const step = short * (.002 + .006 * next()), thick = short * (.0009 + .0012 * next()), tone = next();
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let n = 0; n < 22; n++) { curl += (next() - .5) * .22; curl *= .93; way += curl; x += Math.cos(way) * step; y += Math.sin(way) * step; ctx.lineTo(x, y); }
          if (i >= dirt * 26) continue;
          ctx.globalAlpha = .85; ctx.strokeStyle = tone < .7 ? '#fffdf6' : '#171513'; ctx.lineWidth = Math.max(.5, thick); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      };
      return pixel;
    },

    // A photo of an old television: lines of red, green and blue dots that glow, behind curved glass.
    screen({ s, source, w, h, short, size, adjust }) {
      const pitch = short * (.0032 + .011 * size), small = reduced(source, w, h, short / pitch * 1.5), planes = adjusted(small, adjust, w, h), glowing = reduced(source, w, h, 46), glows = adjusted(glowing, adjust, w, h);
      const glow = s.wear / 100, curve = s.slip / 100 * .16, clear = unit((pitch - 1.8) / 2.5), long = Math.max(w, h);
      return (out, x, y) => {
        const cx = (x - w / 2) / long * 2, cy = (y - h / 2) / long * 2, bulge = 1 + curve * (cx * cx + cy * cy - .35 * (1 - .35 * curve)), px = cx * bulge * long / 2 + w / 2, py = cy * bulge * long / 2 + h / 2;
        const ex = Math.min(px, w - px) / short, ey = Math.min(py, h - py) / short, round = .06 * Math.min(1, s.slip / 30);
        const corner = ex < round && ey < round ? round - Math.hypot(round - ex, round - ey) : Math.min(ex, ey), lit = s.slip ? rise(corner, 0, .012) : 1;
        const line = py / pitch, across = px / pitch + (Math.floor(line) & 1) * .5;
        const scan = 1 - clear * .62 * (.5 + .5 * Math.cos(line * 2 * Math.PI));
        for (let c = 0; c < 3; c++) {
          const own = between(planes[c], small.w, small.h, px / w * small.w - .5, (Math.floor(line) + .5) * pitch / h * small.h - .5), soft = between(glows[c], glowing.w, glowing.h, px / w * glowing.w - .5, py / h * glowing.h - .5);
          const stripe = 1 - clear * .55 * (.5 - .5 * Math.cos((across - (c + .5) / 3) * 2 * Math.PI));
          out[c] = clamp(((own * 1.55 + 12) * scan * stripe + soft * glow * .75) * lit + 7);
        }
      };
    },

    // A page of text on the same piece of film as the picture: it shows most where the picture is not of its own tone.
    text({ s, w, h, short, size, adjust, light, random }) {
      const blur = s.slip / 100, k = Math.min(1, (1300 - 1130 * Math.pow(blur, .55)) / short), canvas = document.createElement('canvas'), gw = canvas.width = Math.max(1, Math.round(w * k)), gh = canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d', { willReadFrequently: true }), UNIT = 1000, turn = s.angle * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn), across = w / short * UNIT, down = h / short * UNIT;
      const wide = across * Math.abs(cos) + down * Math.abs(sin), high = across * Math.abs(sin) + down * Math.abs(cos), letter = UNIT * (.011 + .1 * size), step = letter * s.leading / 100, margin = UNIT * .03, room = wide - 2 * margin;
      const [name, , kind] = FONTS[s.font], away = Math.min(1, blur * 1.6), ox = random() * 256, oy = random() * 256;
      // Laid out on a page of which the shorter side is always 1000, so that the lines break at the same words at every size.
      ctx.font = `${letter}px "${name}", ${kind}`; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
      const widths = new Map(), widthOf = word => { if (!widths.has(word)) widths.set(word, ctx.measureText(word).width); return widths.get(word); }, space = widthOf(' ') || letter * .25;
      const words = s.text.trim() ? s.text.trim().split(/\r?\n/).flatMap(line => [...line.split(/\s+/).filter(Boolean), '\n']) : [];
      if (words.filter(word => word === '\n').length === 1) words.pop();                   // one paragraph runs on into its own beginning
      const pen = gw / across;                                                            // the page is turned around the middle of the picture, and is large enough to reach its corners
      ctx.setTransform(pen * cos, pen * sin, -pen * sin, pen * cos, gw / 2 - pen * (cos * wide - sin * high) / 2, gh / 2 - pen * (sin * wide + cos * high) / 2);
      let y = margin + letter * .8, at = 0;
      while (words.length && y < high + letter) {                                         // over and over, until the page is full
        const line = [];
        let used = 0, ended = false;
        while (true) {
          const word = words[at % words.length];
          if (word === '\n') { at++; ended = true; break; }
          const more = widthOf(word) + (line.length ? space : 0);
          if (line.length && used + more > room) break;
          line.push(word); used += more; at++;
        }
        const gap = space + (!ended && line.length > 1 ? (room - used) / (line.length - 1) : 0);
        let x = margin;
        for (const word of line) {
          for (const [dx, dy, strong] of [[0, 0, 1], [letter * .3 * away, letter * -.24 * away, .85 * away]]) { ctx.globalAlpha = strong; ctx.fillText(word, x + dx, y + dy); }      // and once more, faintly: the camera has moved
          x += widthOf(word) + gap;
        }
        y += step;
      }
      const d = ctx.getImageData(0, 0, gw, gh).data;
      let mask = new Float32Array(gw * gh), next = new Float32Array(gw * gh);
      for (let i = 0; i < mask.length; i++) mask[i] = d[4 * i + 3] / 255;
      for (let pass = 0; pass < (blur ? 2 : 0); pass++) {
        for (let v = 0; v < gh; v++) for (let u = 0; u < gw; u++) next[v * gw + u] = (mask[v * gw + (u ? u - 1 : 0)] + mask[v * gw + u] + mask[v * gw + (u < gw - 1 ? u + 1 : u)]) / 3;
        for (let v = 0; v < gh; v++) for (let u = 0, a = (v ? v - 1 : 0) * gw, b = v * gw, c = (v < gh - 1 ? v + 1 : v) * gw; u < gw; u++) mask[b + u] = (next[a + u] + next[b + u] + next[c + u]) / 3;
      }
      // The surroundings of the letters: the same page, blurred by about half a letter.
      const around = Float32Array.from(mask), reach = Math.max(1, Math.round(letter * pen * .3));
      for (let pass = 0; pass < 2; pass++) for (const [lines, length, line, along] of [[gh, gw, gw, 1], [gw, gh, 1, gw]]) {
        const row = new Float32Array(length);
        for (let n = 0; n < lines; n++) {
          const start = n * line;
          let sum = 0;
          for (let i = 0; i < length; i++) row[i] = around[start + i * along];
          for (let i = -reach; i <= reach; i++) sum += row[Math.max(0, Math.min(length - 1, i))];
          for (let i = 0; i < length; i++) {
            around[start + i * along] = sum / (2 * reach + 1);
            sum += row[Math.min(length - 1, i + reach + 1)] - row[Math.max(0, i - reach)];
          }
        }
      }
      const strong = s.wear / 100, own = .299 * light[0] + .587 * light[1] + .114 * light[2];
      return (out, x, y) => {
        adjust(out, x, y);
        const uneven = unit(.72 + .75 * grainAt(x / short * 2.6 + ox, y / short * 2.6 + oy) + .3 * grainAt(x / short * 7 + oy, y / short * 7 + ox));       // the light was not the same all over
        const u = (x + .5) / w * gw - .5, v = (y + .5) / h * gh - .5, much = strong * (1 - .8 * away * (1 - uneven)), ink = between(mask, gw, gh, u, v), t = much * ink, near = much * Math.min(1, 2.2 * between(around, gw, gh, u, v));
        if (near < .002 && t < .002) return;
        // The letters take the colour of the text and nothing else. Where the picture is about as dark (or as light) as they are, it is the picture
        // around them that gives way, so that black text stays black in the shadows and can still be made out.
        const l = .299 * out[0] + .587 * out[1] + .114 * out[2], lift = .7 * near * (1 - Math.min(1, 1.7 * ink)) * (1 - rise(Math.abs(l - own), 20, 125)), far = own > 127 ? 0 : 255;
        for (let c = 0; c < 3; c++) { const p = out[c] + (far - out[c]) * lift; out[c] = p + (light[c] - p) * t; }
      };
    },

    // Saved as a JPEG again and again, each time cut in blocks at a slightly different place.
    jpeg({ s, source, w, h, size, adjust }) {
      const small = reduced(source, w, h, Math.min(640, 8 / (.01 + .05 * size))), [r, g, b] = adjusted(small, adjust, w, h), { w: gw, h: gh } = small, n = gw * gh;
      const hw = Math.ceil(gw / 2), hh = Math.ceil(gh / 2), y = new Float32Array(n), cb = new Float32Array(hw * hh), cr = new Float32Array(hw * hh), coarse = .4 + 16 * (s.wear / 100) ** 1.6;
      for (let i = 0; i < n; i++) y[i] = .299 * r[i] + .587 * g[i] + .114 * b[i] - 128;
      for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) { const at = Math.min(gh - 1, 2 * j) * gw + Math.min(gw - 1, 2 * i); cb[j * hw + i] = b[at] - y[at] - 128; cr[j * hw + i] = r[at] - y[at] - 128; }
      for (const [ox, oy] of [[3, 5], [0, 0]]) { squash(y, gw, gh, coarse, ox, oy); squash(cb, hw, hh, coarse * 2.2, ox, oy); squash(cr, hw, hh, coarse * 2.2, ox, oy); }
      return toCanvas(small, (i, c) => {
        const x = i % gw, half = (Math.floor(i / gw) >> 1) * hw + (x >> 1), l = y[i] + 128;
        return c === 0 ? l + cr[half] : c === 2 ? l + cb[half] : l - .509 * cr[half] - .194 * cb[half];
      });
    },

    // Video tape: smeared colour, trembling lines, bands where the picture tears, and white flecks.
    tape({ s, source, w, h, adjust, random }) {
      const small = reduced(source, w, h, 380), [r, g, b] = adjusted(small, adjust, w, h), { w: gw, h: gh } = small, wear = s.wear / 100, slip = s.slip / 100, n = gw * gh;
      const luma = new Float32Array(n), red = new Float32Array(n), blue = new Float32Array(n), snow = new Float32Array(n), reach = Math.round(gw * (.004 + .07 * slip)), late = Math.round(gw * .035 * slip);
      for (let i = 0; i < n; i++) { luma[i] = .299 * r[i] + .587 * g[i] + .114 * b[i]; r[i] -= luma[i]; b[i] -= luma[i]; }
      const bands = Array.from({ length: wear ? 1 + Math.round(wear * 3) : 0 }, () => ({ at: random() * gh, half: gh * (.012 + .05 * random() * wear), pull: (random() - .4) * gw * .3 * wear }));
      let sway = 0;
      for (let y = 0; y < gh; y++) {
        const row = y * gw, end = gh - 1 - y;
        sway = sway * .9 + (random() - .5) * wear * gw * .004;
        let move = sway + (random() - .5) * wear * gw * .005, noisy = 0;
        for (const { at, half, pull } of bands) { const d = Math.abs(y - at) / half; if (d < 1) { move += pull * (1 - d) ** 2; noisy = Math.max(noisy, 1 - d); } }
        if (end < gh * .022 * wear) { move += gw * .12 * (1 - end / (gh * .022)); noisy = Math.max(noisy, .7); }          // the torn edge at the bottom
        const from = x => row + Math.min(gw - 1, Math.max(0, Math.round(x - move)));
        const line = new Float32Array(gw);
        for (let x = 0; x < gw; x++) line[x] = .25 * luma[from(x - 1)] + .5 * luma[from(x)] + .25 * luma[from(x + 1)] + .35 * (luma[from(x)] - luma[from(x - 3)]);
        let sumR = 0, sumB = 0;
        for (let x = -reach; x <= reach; x++) { sumR += r[from(x - late)]; sumB += b[from(x - late)]; }
        for (let x = 0; x < gw; x++) {
          red[row + x] = sumR / (2 * reach + 1); blue[row + x] = sumB / (2 * reach + 1);
          sumR += r[from(x + reach + 1 - late)] - r[from(x - reach - late)]; sumB += b[from(x + reach + 1 - late)] - b[from(x - reach - late)];
        }
        luma.set(line, row);
        for (let x = 0; x < gw; x++) snow[row + x] = (random() - .5) * (8 + 26 * wear);
        for (let k = Math.floor(noisy * wear * 9 * random() + (random() < wear * .05 ? 1 : 0)); k > 0; k--) {
          const start = Math.floor(random() * gw), length = gw * (.01 + .1 * random() * random()), bright = 90 + 150 * random();
          for (let x = 0; x < length && start + x < gw; x++) snow[row + start + x] += bright * (1 - x / length);
        }
      }
      return toCanvas(small, (i, c) => {
        const l = (luma[i] * .9 + 16 + snow[i]) * (Math.floor(i / gw) & 1 ? .86 : 1.04), cr = red[i] * 1.1, cb = blue[i] * 1.1;
        return c === 0 ? l + cr : c === 2 ? l + cb : l - .509 * cr - .194 * cb;
      });
    }
  };

  function* paint(ctx, source, w, h, s, seed) {
    const short = Math.min(w, h), size = s.size / 100, { effect } = s, adjust = adjuster(s, w, h), dark = rgb(s.dark), light = rgb(s.light);
    ctx.imageSmoothingQuality = 'high';
    if (['dots', 'comic', 'solid', 'rough'].includes(effect)) {                  // without the finest detail, which would break up the dots and shapes
      const soft = reduced(source, w, h, effect === 'solid' ? 700 - 600 * Math.sqrt(size) : 4 / (.006 + .03 * size));
      ctx.drawImage(source, 0, 0, w, h);                                                  // (keeps the see-through parts)
      ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(soft.canvas, 0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
    } else ctx.drawImage(source, 0, 0, w, h);
    if (effect === 'none' && ADJUST.every(k => s[k] === PLAIN[k])) return;                // nothing to do

    const cell = Math.max(2, short * (.006 + .03 * size)), sharp = cell / 2.2;            // sharp: how quickly ink turns to paper at the edge of a dot
    const angle = degrees => [Math.cos(degrees * Math.PI / 180) / cell, Math.sin(degrees * Math.PI / 180) / cell];
    const [ax, ay] = angle(45), [cx, cy] = angle(15), [mx, my] = angle(75), [yx, yy] = angle(0);
    const ink = (tone, threshold) => { const v = .5 + (threshold - tone) * sharp; return v < 0 ? 0 : v > 1 ? 1 : v; };

    const job = { s, source, w, h, short, size, cell, adjust, ink, screen: angle, dots: (tone, x, y) => ink(tone, screenAt(x, y, ax, ay)),
      dark, second: rgb(s.second), light, random: randomiser(seed), seed }, special = WORN[effect] && WORN[effect](job);
    if (special instanceof HTMLCanvasElement) {
      ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(special, 0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
      return;
    }

    let around = null, pixels = null;
    const last = effect === 'copy' && s.passes > 1 ? copies(job) : null, dustX = job.random() * 256, dustY = job.random() * 256;
    if (effect === 'copy' && !last) {                                                              // the lightness of the surroundings: a copier darkens edges and washes out large dark areas
      const small = reduced(source, w, h, 60 - 45 * size);
      around = { grid: tones(small, adjust, w, h), w: small.w, h: small.h };
    }
    if (effect === 'pixels') {                                                            // Atkinson dithering: each square is ink or paper, and passes its error on to its neighbours
      const small = reduced(source, w, h, 1 / (.0035 + .015 * size)), grid = tones(small, adjust, w, h), { w: gw, h: gh } = small;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const i = y * gw + x, on = grid[i] > 127, error = (grid[i] - (on ? 255 : 0)) / 8;
        grid[i] = on ? 0 : 1;
        for (const [dx, dy] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) if (x + dx >= 0 && x + dx < gw && y + dy < gh) grid[i + dy * gw + dx] += error;
      }
      pixels = { grid, w: gw, h: gh };
    }

    const out = [0, 0, 0], BAND = Math.max(16, Math.floor(1e6 / w)), speck = short / 420;
    for (let top = 0; top < h; top += BAND) {
      const rows = Math.min(BAND, h - top), image = ctx.getImageData(0, top, w, rows), d = image.data;
      for (let row = 0, i = 0; row < rows; row++) {
        const y = top + row;
        for (let x = 0; x < w; x++, i += 4) {
          if (!d[i + 3]) continue;
          out[0] = d[i]; out[1] = d[i + 1]; out[2] = d[i + 2];
          if (special) { special(out, x, y); d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; continue; }
          let k;                                                                          // how much of the dark ink: 0 paper, 1 ink
          if (effect === 'pixels') k = pixels.grid[Math.min(pixels.h - 1, Math.floor(y / h * pixels.h)) * pixels.w + Math.min(pixels.w - 1, Math.floor(x / w * pixels.w))];
          else if (last) {
            const v = (between(last.grid, last.w, last.h, (x + .5) / w * last.w - .5, (y + .5) / h * last.h - .5) - 128) * 2.6 + 128;
            k = 1 - clamp(v) / 255;
          } else {
            adjust(out, x, y);
            if (effect === 'none') { d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; continue; }
            if (effect === 'comic') {
              let c = 1 - out[0] / 255, m = 1 - out[1] / 255, e = 1 - out[2] / 255;
              const black = Math.min(c, m, e), under = black * black; c -= under * .6; m -= under * .6; e -= under * .6;
              const C = ink(1 - c, screenAt(x, y, cx, cy)), M = ink(1 - m, screenAt(x, y, mx, my)), Y = ink(1 - e, screenAt(x, y, yx, yy)), K = 1 - .88 * ink(1 - under, screenAt(x, y, ax, ay));
              d[i] = 255 * (1 - C) * (1 - .1 * M) * K; d[i + 1] = 252 * (1 - .36 * C) * (1 - .95 * M) * (1 - .1 * Y) * K; d[i + 2] = 244 * (1 - .08 * C) * (1 - .45 * M) * (1 - .95 * Y) * K;
              continue;
            }
            const l = .299 * out[0] + .587 * out[1] + .114 * out[2];
            if (effect === 'duotone') k = 1 - l / 255;
            else if (effect === 'dots') k = ink(l / 255, screenAt(x, y, ax, ay));
            else if (effect === 'solid') { const v = .5 + (128 - l) / 14; k = v < 0 ? 0 : v > 1 ? 1 : v; }
            else if (effect === 'steps') k = 1 - Math.min(3, Math.floor(l / 64)) / 3;
            else {                                                                        // photocopy
              const near = between(around.grid, around.w, around.h, (x + .5) / w * around.w - .5, (y + .5) / h * around.h - .5);
              const n = grainAt(x / speck + dustY, y / speck + dustX), spot = grainAt(x / speck / 1.7 + dustX, y / speck / 1.7 + dustY);
              const v = (l + (l - near) * 1.1 + (near < 70 ? (70 - near) * .45 : 0) - 112) * 3.4 + 128 + n * 95;
              k = 1 - clamp(v) / 255;
              if (spot > 1.02) k = k > .5 ? k * .35 : Math.min(1, k + .75);               // specks of dust and of missing toner
            }
          }
          d[i] = light[0] + (dark[0] - light[0]) * k; d[i + 1] = light[1] + (dark[1] - light[1]) * k; d[i + 2] = light[2] + (dark[2] - light[2]) * k;
        }
      }
      ctx.putImageData(image, 0, top);
      yield;
    }
    if (special && special.over) { ctx.globalCompositeOperation = 'source-atop'; special.over(ctx); ctx.globalCompositeOperation = 'source-over'; }
  }

  function* draw(canvas, source, p, scale, settings) {
    canvas.width = Math.max(1, Math.round(p.w * scale)); canvas.height = Math.max(1, Math.round(p.h * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No canvas');
    yield* paint(ctx, source, canvas.width, canvas.height, settings, seedOf(p, settings));
  }

  // ---------- the recipes, each shown on a small piece of the first picture ----------
  const THUMB = 108;
  let recipe = OWN, comparing = false, shown = null, thumbs = 0;

  function sampleScene() {                                                                // until there is a picture: a sky, the sun, hills and the sea
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    canvas.width = canvas.height = THUMB;
    const sky = c.createLinearGradient(0, 0, 0, 74); sky.addColorStop(0, '#2f6fb0'); sky.addColorStop(1, '#f6cf9a');
    c.fillStyle = sky; c.fillRect(0, 0, THUMB, THUMB);
    c.fillStyle = '#fff3c9'; c.beginPath(); c.arc(74, 34, 14, 0, 7); c.fill();
    c.fillStyle = '#7c9a5a'; c.beginPath(); c.moveTo(0, 62); c.lineTo(30, 36); c.lineTo(58, 66); c.lineTo(82, 50); c.lineTo(108, 68); c.lineTo(108, 80); c.lineTo(0, 80); c.fill();
    c.fillStyle = '#3d5138'; c.beginPath(); c.moveTo(30, 36); c.lineTo(58, 66); c.lineTo(40, 72); c.fill();
    const sea = c.createLinearGradient(0, 72, 0, 108); sea.addColorStop(0, '#d98a5a'); sea.addColorStop(1, '#1d3c55');
    c.fillStyle = sea; c.fillRect(0, 74, THUMB, 34);
    return canvas;
  }

  const buttons = RECIPES.map(item => {
    const button = document.createElement('button'), canvas = document.createElement('canvas'), name = document.createElement('span');
    button.type = 'button'; button.className = 'look'; canvas.setAttribute('aria-hidden', 'true'); name.textContent = item.name;
    button.append(canvas, name);
    button.addEventListener('click', () => choose(item));
    $('looks').append(button);
    return { item, button, canvas };
  });

  function drawThumbs(source) {
    const turn = ++thumbs, square = document.createElement('canvas'), side = Math.min(source.width, source.height);
    square.width = square.height = THUMB;
    square.getContext('2d').drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, THUMB, THUMB);
    let i = 0;
    (function next() {                                                                    // one at a time, so that nothing has to wait for them
      if (turn !== thumbs || i >= buttons.length) return;
      const { item, canvas } = buttons[i++], coarse = { ...item.start, size: Math.min(100, item.start.size * 2.2) };       // (larger dots, to be seen at this size)
      for (const step of draw(canvas, square, { w: THUMB, h: THUMB }, 1, coarse)) void step;
      requestAnimationFrame(next);
    })();
  }

  const tool = window.BatchTool({
    settings: () => comparing ? { ...PLAIN } : { ...recipe.values },
    draw,
    size: p => `${p.w} × ${p.h} pixels`,
    shares: 'the same filter',
    suffix: 'filter',
    changed: pictures => {
      $('compare').disabled = !pictures.length;
      const first = pictures.length ? pictures[0].file : null;
      if (first === shown) return;
      shown = first;
      drawThumbs(first ? pictures[0].sample : sampleScene());
    }
  });

  // ---------- the controls ----------
  const effect = $('effect'), inks = ['dark', 'second', 'light'].map(name => ({ name, input: $(`ink-${name}`), usual: document.querySelector(`label[for=ink-${name}]`).textContent }));
  const sliders = [...document.querySelectorAll('[data-setting]')].map(input => {
    const row = input.parentElement, label = row.querySelector('span');
    return { name: input.dataset.setting, input, row, label, usual: label.textContent, output: row.querySelector('output') };
  });

  // Puts the controls in a part of the page, in the order given. The colours sit side by side, where the first of them comes.
  function place(box, controls) {
    for (const control of controls) {
      const [name, label] = control.split(':');
      if (name === 'seed') {
        $('shuffle').hidden = false;
        box.append($('shuffle'));
      } else if (name === 'text' || name === 'font') {
        $(`${name}-row`).hidden = false;
        box.append($(`${name}-row`));
      } else if (inks.some(i => i.name === name)) {
        const part = $(`ink-${name}`).closest('#inks > div');
        part.hidden = false; part.querySelector('label').textContent = label || inks.find(i => i.name === name).usual;
        $('inks').hidden = false;
        box.append($('inks'));                                                            // (they always follow each other)
      } else {
        const slider = sliders.find(s => s.name === name);
        slider.label.textContent = label || slider.usual;
        slider.row.hidden = false;
        box.append(slider.row);
      }
    }
  }

  // Shows the controls of the chosen recipe, or all of them, with those of the chosen effect.
  function arrange() {
    const own = recipe === OWN, { effect: kind } = recipe.values;
    for (const { row } of sliders) row.hidden = true;
    for (const { input } of inks) input.closest('#inks > div').hidden = true;
    $('inks').hidden = $('shuffle').hidden = $('text-row').hidden = $('font-row').hidden = true;
    if (recipe.values.effect === 'text') fetchFont(recipe.values.font, () => tool.update());
    $('customise').hidden = own;
    $('reset').textContent = own ? 'Reset everything' : 'Reset';
    $('effect-group').hidden = !own;
    place($('settings'), own ? ADJUST : recipe.controls);
    if (own) place($('effect-settings'), [...[['size', SIZED], ['wear', WORN_BY], ['slip', SLIPS], ['passes', COPIES], ['leading', { text: 'Line spacing' }], ['angle', { text: 'Angle' }]].filter(([, labels]) => labels[kind]).map(([name, labels]) => `${name}:${labels[kind]}`),
      ...(kind === 'text' ? ['font', 'text'] : []), ...(INKS[kind] || []), ...(kind === 'copy' || WORN_BY[kind] && !['jpeg', 'screen', 'text'].includes(kind) ? ['seed'] : [])]);
    $('swap-inks').hidden = inks.some(({ name, input }) => input.closest('#inks > div').hidden !== (name === 'second'));      // only for one ink and paper
    for (const { item, button } of buttons) button.setAttribute('aria-pressed', String(item === recipe));
  }

  function update() {
    const { values } = recipe;
    for (const { name, input, output } of sliders) { const value = name === 'darkness' ? 0 - values.brightness : values[name]; input.value = value; output.textContent = value; }
    effect.value = values.effect;
    $('font').value = values.font;
    if ($('text').value !== values.text) $('text').value = values.text;
    $('reset').disabled = Object.keys(PLAIN).every(k => values[k] === recipe.start[k]);
    for (const { name, input } of inks) if (document.activeElement !== input && input.value !== values[name]) {
      input.value = values[name];
      if (input.parentElement.classList.contains('clr-field')) input.parentElement.style.color = values[name];          // the colour patch beside it
    }
    tool.update();
  }

  // Each recipe keeps the changes made to it, so that one can try another and come back.
  function choose(item) { recipe = item; arrange(); update(); }

  for (const { name, input } of sliders) input.addEventListener('input', () => {
    if (name === 'darkness') recipe.values.brightness = 0 - input.valueAsNumber; else recipe.values[name] = input.valueAsNumber;
    update();
  });
  effect.addEventListener('change', () => { recipe.values.effect = effect.value; arrange(); update(); });
  $('swap-inks').addEventListener('click', () => { const { values } = recipe; [values.dark, values.light] = [values.light, values.dark]; update(); });
  $('font').addEventListener('change', () => { recipe.values.font = $('font').value; arrange(); update(); });
  $('text').addEventListener('input', () => { recipe.values.text = $('text').value; update(); });
  $('new-text').addEventListener('click', () => { recipe.values.text = someText(2 + Math.floor(Math.random() * 1e6)); update(); });
  $('shuffle').addEventListener('click', () => { recipe.values.seed++; update(); });
  $('reset').addEventListener('click', () => { recipe.values = { ...recipe.start }; arrange(); update(); });
  $('customise').addEventListener('click', () => { OWN.values = { ...recipe.values }; choose(OWN); $('settings-label').focus(); });
  window.Coloris({ el: '.ink', alpha: false, format: 'hex', closeButton: true, themeMode: 'light', swatches: ['#ffffff', '#f1eadb', '#1c1a17', '#b3241c', '#e5bd5b', '#1f2a5c', '#14655a', '#e0559a'] });
  for (const { name, input } of inks) {
    const set = () => { if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(input.value.trim())) { recipe.values[name] = input.value.trim().toLowerCase(); update(); } };
    input.addEventListener('input', set);
    input.addEventListener('change', () => { set(); input.value = recipe.values[name]; });
  }

  const compare = $('compare'), hold = on => { if (comparing !== on) { comparing = on; compare.setAttribute('aria-pressed', String(on)); tool.update(); } };
  compare.addEventListener('pointerdown', () => hold(true));
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => hold(false));
  compare.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
  compare.addEventListener('keyup', () => hold(false));
  compare.addEventListener('blur', () => hold(false));
  compare.addEventListener('contextmenu', e => e.preventDefault());                       // a long press on a phone

  drawThumbs(sampleScene());
  choose(OWN);
})();
