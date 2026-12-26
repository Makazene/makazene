/* Image filters: gives one picture, or several at once, the same look. The pictures themselves (choosing, showing, saving) are handled by
   ../shared/batch-tool.js.

   A recipe is a set of values for the controls (the adjustments of light, colour and grain, and one print effect) with the few controls that
   matter to it. "Make your own" has all the controls. Every size (grain, dots,
   pixels) is a share of the picture's shorter side, so the small preview and the full-size file look the same. */
(function () {
  'use strict';
  const PLAIN = { brightness: 0, contrast: 0, colour: 100, warmth: 0, fade: 0, edges: 0, grain: 0, effect: 'none', size: 30, dark: '#1c1a17', light: '#ffffff' };
  // Name, starting values, controls in the order shown. A control may have its own label here: 'size:Dot size'.
  // 'darkness' is brightness the other way round; 'dark' and 'light' are the colours of the ink and the paper.
  const RECIPES = [
    ['Make your own', {}, []],                                                            // (has all the controls: see arrange)
    ['Black & white', { colour: 0, contrast: 8 }, ['brightness', 'contrast', 'grain']],
    ['Noir', { colour: 0, contrast: 45, brightness: -8, edges: 55, grain: 30 }, ['contrast', 'edges', 'grain']],
    ['Old photo', { colour: 60, warmth: 35, fade: 45, edges: 25, grain: 25 }, ['fade', 'warmth', 'edges', 'grain']],
    ['Two inks', { effect: 'duotone', contrast: 15, dark: '#1f2a5c', light: '#f6dfc4' }, ['dark', 'light', 'contrast']],
    ['Newsprint', { effect: 'dots', contrast: 20, brightness: 6, light: '#f1eadb' }, ['size:Dot size', 'brightness', 'contrast', 'light']],
    ['Comic', { effect: 'comic', colour: 150, contrast: 15, brightness: 8, size: 35 }, ['size:Dot size', 'colour', 'brightness']],
    ['Riso', { effect: 'dots', contrast: 25, grain: 30, size: 20, dark: '#d8352a', light: '#f7f1e3' }, ['dark', 'light', 'size:Dot size', 'grain']],
    ['Photocopy', { effect: 'copy', contrast: 20 }, ['darkness', 'contrast', 'dark', 'light']],
    ['Stamp', { effect: 'solid', contrast: 10, dark: '#b3241c', light: '#fbf7ee' }, ['dark', 'light', 'darkness', 'size:Smoothness']],
    ['Screen print', { effect: 'steps', contrast: 20, dark: '#14323a', light: '#f3c14b' }, ['dark', 'light', 'brightness', 'contrast']],
    ['Pixels', { effect: 'pixels', contrast: 15 }, ['size:Pixel size', 'brightness', 'contrast', 'dark', 'light']]
  ].map(([name, start, controls]) => ({ name, start: { ...PLAIN, ...start }, values: { ...PLAIN, ...start }, controls }));      // values: as changed by the person
  const OWN = RECIPES[0], ADJUST = ['brightness', 'contrast', 'colour', 'warmth', 'fade', 'edges', 'grain'];
  const INKS = ['duotone', 'dots', 'copy', 'solid', 'steps', 'pixels'];                   // the effects printed with the two inks
  const SIZED = { dots: 'Dot size', comic: 'Dot size', copy: 'Shadow size', solid: 'Smoothness', pixels: 'Pixel size' };      // what the size means to an effect; the others have none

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

  function* paint(ctx, source, w, h, s) {
    const short = Math.min(w, h), size = s.size / 100, { effect } = s, adjust = adjuster(s, w, h), dark = rgb(s.dark), light = rgb(s.light);
    ctx.imageSmoothingQuality = 'high';
    if (effect === 'dots' || effect === 'comic' || effect === 'solid') {                  // without the finest detail, which would break up the dots and shapes
      const soft = reduced(source, w, h, effect === 'solid' ? 700 - 600 * Math.sqrt(size) : 4 / (.006 + .03 * size));
      ctx.drawImage(source, 0, 0, w, h);                                                  // (keeps the see-through parts)
      ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(soft.canvas, 0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
    } else ctx.drawImage(source, 0, 0, w, h);
    if (Object.keys(PLAIN).every(k => k === 'size' || k === 'dark' || k === 'light' || s[k] === PLAIN[k])) return;      // nothing to do

    const cell = Math.max(2, short * (.006 + .03 * size)), sharp = cell / 2.2;            // sharp: how quickly ink turns to paper at the edge of a dot
    const angle = degrees => [Math.cos(degrees * Math.PI / 180) / cell, Math.sin(degrees * Math.PI / 180) / cell];
    const [ax, ay] = angle(45), [cx, cy] = angle(15), [mx, my] = angle(75), [yx, yy] = angle(0);
    const ink = (tone, threshold) => { const v = .5 + (threshold - tone) * sharp; return v < 0 ? 0 : v > 1 ? 1 : v; };

    let around = null, pixels = null;
    if (effect === 'copy') {                                                              // the lightness of the surroundings: a copier darkens edges and washes out large dark areas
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
          let k;                                                                          // how much of the dark ink: 0 paper, 1 ink
          if (effect === 'pixels') k = pixels.grid[Math.min(pixels.h - 1, Math.floor(y / h * pixels.h)) * pixels.w + Math.min(pixels.w - 1, Math.floor(x / w * pixels.w))];
          else {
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
              const n = grainAt(x / speck, y / speck), spot = grainAt(x / speck / 1.7 + 91, y / speck / 1.7 + 37);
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
  }

  function* draw(canvas, source, p, scale, settings) {
    canvas.width = Math.max(1, Math.round(p.w * scale)); canvas.height = Math.max(1, Math.round(p.h * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No canvas');
    yield* paint(ctx, source, canvas.width, canvas.height, settings);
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
  const effect = $('effect'), inks = ['dark', 'light'].map(name => ({ name, input: $(`ink-${name}`) }));
  const sliders = [...document.querySelectorAll('[data-setting]')].map(input => {
    const row = input.parentElement, label = row.querySelector('span');
    return { name: input.dataset.setting, input, row, label, usual: label.textContent, output: row.querySelector('output') };
  });

  // Puts the controls in a part of the page, in the order given. The two colours sit side by side, where the first of them comes.
  function place(box, controls) {
    for (const control of controls) {
      const [name, label] = control.split(':');
      if (name === 'dark' || name === 'light') {
        $(`ink-${name}`).closest('#inks > div').hidden = false;
        $('inks').hidden = false;
        box.append($('inks'));                                                            // ('light' always follows 'dark')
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
    $('inks').hidden = true;
    $('settings-label').textContent = own ? 'Adjust' : recipe.name;
    $('customise').hidden = own;
    $('reset').textContent = own ? 'Reset everything' : 'Reset';
    $('effect-group').hidden = !own;
    place($('settings'), own ? ADJUST : recipe.controls);
    if (own) place($('effect-settings'), [...(SIZED[kind] ? [`size:${SIZED[kind]}`] : []), ...(INKS.includes(kind) ? ['dark', 'light'] : [])]);
    $('swap-inks').hidden = inks.some(({ input }) => input.closest('#inks > div').hidden);
    for (const { item, button } of buttons) button.setAttribute('aria-pressed', String(item === recipe));
  }

  function update() {
    const { values } = recipe;
    for (const { name, input, output } of sliders) { const value = name === 'darkness' ? 0 - values.brightness : values[name]; input.value = value; output.textContent = value; }
    effect.value = values.effect;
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
