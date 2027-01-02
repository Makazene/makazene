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

  const PLAIN = { brightness: 0, contrast: 0, colour: 100, warmth: 0, fade: 0, edges: 0, grain: 0, effect: 'none', size: 30, wear: 50, slip: 40, passes: 1, seed: 1, lens: 'none', shape: 'circle', full: false, apart: false, spots: null, side: 'outside', motion: 'pull', shift: 0, turn: 0, frame: true, border: 5, leading: 130, angle: 0, font: 'serif', text: someText(1), dark: '#1c1a17', second: '#f0503c', light: '#ffffff' };
  // ---------- films ----------
  // In the style of well-known films: set by eye, from descriptions of them and next to other people's versions. contrast: 0 is as it was. black and white: the darkest and the lightest
  // tone. bright: how much the middle tones are lifted. colour: 1 is as it was. hues: [which hue in degrees, how wide, turned by, stronger, lighter].
  // shadows and lights: colour added to them. mix (black and white film): how strongly it sees red, green and blue. grain, cell: how much, how large.
  const FILMS = {
    portra: { name: 'Portra 400', contrast: .24, black: .025, white: .98, bright: .4, colour: 1, hues: [[25, 30, 0, 1.12, 1.03], [215, 45, -4, .84, 1.05], [120, 45, -6, .86, 1.02]], shadows: [.004, .004, .006], lights: [.014, .005, -.014], grain: .032, cell: 1.4 },
    gold: { name: 'Kodak Gold 200', contrast: .4, black: .02, white: .98, bright: .36, colour: 1.12, hues: [[42, 38, 0, 1.2, 1.04], [215, 45, -6, .74, 1.04], [120, 45, -12, 1.14, 1.03]], shadows: [.014, .005, -.012], lights: [.03, .012, -.06], grain: .04, cell: 1.5 },
    ektar: { name: 'Ektar 100', contrast: .42, black: .004, white: .99, bright: .16, colour: 1.2, hues: [[0, 32, 0, 1.12, .97], [215, 45, -6, 1.02, .98], [40, 30, -2, .95, 1.02]], shadows: [-.008, .001, .012], lights: [0, .001, .006], grain: .01, cell: 1 },
    superia: { name: 'Superia X-TRA 400', contrast: .4, black: .02, white: .97, bright: .28, colour: 1.02, hues: [[120, 48, 9, 1.18, 1], [215, 45, -5, .94, 1.02], [18, 32, 3, 1.14, 1]], shadows: [-.02, .024, .008], lights: [-.004, .008, -.004], grain: .055, cell: 1.6 },
    velvia: { name: 'Velvia 50', contrast: .52, black: 0, white: .99, bright: 0, colour: 1.26, hues: [[120, 50, 4, 1.18, .97], [225, 45, -3, 1.04, .93], [22, 26, -7, .84, .97]], shadows: [-.002, -.002, .006], lights: [.004, 0, .002], grain: .012, cell: 1 },
    ultra: { name: 'Agfa Ultra 50', contrast: .46, black: .012, white: .975, bright: .12, colour: 1.6, hues: [[15, 45, 6, 1.35, 1.06], [50, 28, -4, 1.35, 1.06], [215, 40, -10, 1.1, 1], [120, 40, -14, .92, 1]], shadows: [.02, .004, -.012], lights: [.035, .012, -.045], grain: .03, cell: 1.3 },
    sx70: { name: 'Polaroid SX-70', contrast: .1, black: .11, white: .92, bright: .43, colour: .72, hues: [[215, 55, -26, .75, 1.1], [120, 50, -18, .7, 1.02], [8, 32, 8, 1.12, 1.02]], shadows: [-.014, .026, .004], lights: [.045, .022, -.095], grain: .014, cell: 2, edges: .2 },
    hp5: { name: 'HP5 Plus 400', mix: [.21, .5, .29], contrast: .58, black: .018, white: .985, bright: .04, grain: .048, cell: 1.7 },
    trix: { name: 'Tri-X 400', mix: [.22, .47, .31], contrast: .7, black: .012, white: .99, bright: .34, grain: .062, cell: 1.6 },
    tmax: { name: 'T-Max 100', mix: [.23, .56, .21], contrast: .2, black: .004, white: .995, bright: .12, grain: .006, cell: 1 },
    p3200: { name: 'T-Max P3200', mix: [.25, .5, .25], contrast: .55, black: .035, white: .97, bright: .36, grain: .115, cell: 2.3 }
  };
  // The coloured glass that one screws in front of a lens: the colours that it lets through.
  const GLASS = { 'Pale amber': '#ffe2bd', Amber: '#ffb25e', Yellow: '#ffe11f', Orange: '#ff8410', Red: '#ee1c1c', Sepia: '#b9804a', Magenta: '#e62fa6', Violet: '#8546dc', 'Deep blue': '#2347d2', Blue: '#6a9dff', 'Pale blue': '#cbe0ff', Turquoise: '#1fc3d6', Green: '#1fae4e', 'Yellow-green': '#b9dc45' };
  const GRADS = { 'Neutral grey': '#808080', Tobacco: '#a5551e', ...GLASS };                     // for the graduated one
  const LENSES = { none: [1, 1, 1], yellow: [1, .95, .45], orange: [1, .7, .2], red: [1, .28, .06], green: [.55, 1, .45] };      // how much red, green and blue a coloured lens lets through
  const BORDER = { side: .06, top: .075, bottom: .25, colour: '#f4f1e8' };                 // around an instant photo, as shares of its shorter side

  // Name, starting values, controls in the order shown. A control may have its own label here: 'size:Dot size'.
  // 'darkness' is brightness the other way round; 'dark', 'second' and 'light' are the colours of the ink, the second ink and the paper;
  // 'seed' is the button that makes new random marks.
  const RECIPES = [
    ['Make your own', {}, []],                                                            // (has all the controls: see arrange)
    ['Black & white', { colour: 0, contrast: 8 }, ['brightness', 'contrast', 'grain']],
    ['Noir', { colour: 0, contrast: 45, brightness: -8, edges: 55, grain: 30 }, ['contrast', 'edges', 'grain']],
    ['Noir spot', { effect: 'noir', colour: 0, wear: 60, slip: 45, size: 35 }, ['side', 'size:Circle size', 'wear:Noir', 'slip:Gradual', 'mark', 'brightness', 'contrast', 'grain']],
    ['Camera shake', { effect: 'moving', colour: 0, wear: 60, slip: 20, angle: 62 }, ['motion', 'wear:Amount', 'angle:Direction', 'slip:Keep sharp', 'brightness', 'contrast']],
    ['Colour shake', { effect: 'swept', colour: 120, wear: 60, slip: 20, angle: 62 }, ['motion', 'wear:Amount', 'angle:Direction', 'slip:Keep sharp', 'colour:Saturation', 'shift', 'brightness', 'contrast']],
    ['Photo filter', { effect: 'glass', wear: 70, light: GLASS.Orange }, ['glass', 'wear:Strength', 'brightness', 'contrast', 'light:Your own colour']],
    ['Graduated filter', { effect: 'grad', wear: 50, slip: 45, light: GRADS['Neutral grey'] }, ['glass', 'wear:Strength', 'slip:Gradual', 'turn', 'mark', 'brightness', 'contrast', 'light:Your own colour']],
    ['Old photo', { colour: 60, warmth: 35, fade: 45, edges: 25, grain: 25 }, ['fade', 'warmth', 'edges', 'grain']],
    ['Vignette', { effect: 'vignette', size: 40, wear: 70, slip: 60 }, ['size:Circle size', 'wear:Strength', 'slip:Gradual', 'mark', 'brightness', 'contrast']],
    ['Focus point', { effect: 'focus' }, ['size:Circle size', 'wear:Blur', 'slip:Gradual', 'mark', 'brightness', 'contrast']],
    ['Frame', { effect: 'border' }, ['border', 'light:Frame colour']],
    ...Object.entries(FILMS).map(([effect, film]) => [film.name, { effect, wear: 100, slip: 50 }, film.mix ? ['lens', 'brightness', 'contrast', 'slip:Grain'] : ['wear:Strength', 'brightness', 'contrast', 'slip:Grain', ...(effect === 'sx70' ? ['frame'] : [])]]),
    ['Two inks', { effect: 'duotone', contrast: 15, dark: '#1f2a5c', light: '#f6dfc4' }, ['dark', 'light', 'contrast']],
    ['Newsprint', { effect: 'dots', contrast: 20, brightness: 6, light: '#f1eadb' }, ['size:Dot size', 'brightness', 'contrast', 'light']],
    ['Comic', { effect: 'comic', colour: 150, contrast: 15, brightness: 8, size: 35 }, ['size:Dot size', 'colour', 'brightness']],
    ['Halftone', { effect: 'shapes', contrast: 20, brightness: 8, colour: 140, shape: 'hexagon', apart: true, light: '#f6efe0' }, ['shape', 'size:Shape size', 'angle', 'apart', 'full', 'brightness', 'contrast', 'dark', 'light']],
    ['Photo mosaic', { effect: 'mosaic', contrast: 25, brightness: 5, size: 40, wear: 75, colour: 130, dark: '#1b2a63', light: '#ffffff' }, ['full', 'dark', 'light', 'size:Photo size', 'wear:Visibility', 'brightness', 'contrast']],
    ['Riso', { effect: 'dots', contrast: 25, grain: 30, size: 20, dark: '#d8352a', light: '#f7f1e3' }, ['dark', 'light', 'size:Dot size', 'grain']],
    ['Screen print', { effect: 'steps', contrast: 20, dark: '#14323a', light: '#f3c14b' }, ['dark', 'light', 'brightness', 'contrast']],
    ['Stamp', { effect: 'solid', contrast: 10, dark: '#b3241c', light: '#fbf7ee' }, ['dark', 'light', 'darkness', 'size:Smoothness']],
    ['Pixellated', { effect: 'pixels', contrast: 15 }, ['size:Pixel size', 'brightness', 'contrast', 'dark', 'light']],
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
    ['Ghost text', { effect: 'text', contrast: 5, size: 18, wear: 60, slip: 45, light: '#fff3dc' }, ['text', 'font', 'size:Text size', 'leading', 'angle', 'wear:Visibility', 'slip:Blur', 'light:Text colour']],
    ['Emulsion lift', { effect: 'lifted', size: 30, wear: 50, slip: 40, light: '#f7f4ec' }, ['wear:Wrinkles', 'slip:Wavy edges', 'size:Margin', 'colour', 'brightness', 'light:Paper', 'seed']],
    ['Tarnished', { effect: 'tarnished', contrast: 10, size: 30, wear: 50, slip: 40 }, ['wear:Stains', 'slip:Drips', 'size:Stain size', 'brightness', 'contrast', 'seed']],
    ['Chemigram', { effect: 'chemical', contrast: 15, size: 30, wear: 50, slip: 40, dark: '#2c2622', light: '#e2cfb2' }, ['wear:Eaten away', 'size:Blot size', 'slip:Distortion', 'darkness', 'dark', 'light', 'seed']],
    ['Gum print', { effect: 'gum', contrast: 5, colour: 130, size: 30, wear: 50, slip: 35, light: '#f4eee0' }, ['wear:Rough edges', 'slip:Misalignment', 'size:Softness', 'colour', 'brightness', 'light:Paper', 'seed']],
    ['Lith print', { effect: 'lith', contrast: 10, size: 25, wear: 50, slip: 45, dark: '#141214', light: '#f4dfc2' }, ['wear:Grit', 'slip:Glow', 'darkness', 'size:Border', 'dark', 'light']],
    ['Wet plate', { effect: 'plate', contrast: 10, size: 30, wear: 50, slip: 40 }, ['wear:Broken edges', 'slip:Streaks and dust', 'size:Blurred sides', 'darkness', 'contrast', 'seed']],
    ['Engraving', { effect: 'engraved', contrast: 15, brightness: 8, size: 14, wear: 60, slip: 50, angle: 20, dark: '#1d2a2b', light: '#f3ecda' }, ['size:Line spacing', 'slip:Waviness', 'wear:Cross-hatching', 'angle:Line angle', 'darkness', 'dark', 'light']],
    ['Sinclair Spectrum', { effect: 'bright', colour: 140, contrast: 15, brightness: 5, size: 25, wear: 70 }, ['size:Pixel size', 'wear:Dots', 'colour', 'brightness', 'contrast']],
    ['Commodore 64', { effect: 'muted', colour: 130, contrast: 10, brightness: 5, size: 25, wear: 60 }, ['size:Pixel size', 'wear:Dots', 'colour', 'brightness', 'contrast']],
    ['Game Boy Camera', { effect: 'pocket', size: 40, wear: 100, slip: 50, dark: '#101010', light: '#f8f8f8' }, ['size:Pixel size', 'slip:Edge strength', 'wear:Dots', 'darkness', 'contrast', 'dark', 'light']],
    ['Old PC', { effect: 'pc', colour: 150, contrast: 15, size: 25, wear: 100 }, ['size:Pixel size', 'wear:Dots', 'colour', 'brightness', 'contrast']],
    ['Teletext', { effect: 'teletext', colour: 160, contrast: 20, size: 25 }, ['size:Block size', 'colour', 'brightness', 'contrast']],
    ['Text characters', { effect: 'letters', contrast: 5, size: 32, text: '', dark: '#061008', light: '#5aff82' }, ['size:Letter size', 'brightness', 'contrast', 'light:Letters', 'dark:Background', 'text']]
  ].map(([name, start, controls]) => ({ name, start: { ...PLAIN, ...start }, values: { ...PLAIN, ...start }, controls }));      // values: as changed by the person
  const OWN = RECIPES[0], ADJUST = ['brightness', 'contrast', 'colour', 'warmth', 'fade', 'edges', 'grain'];
  const TWO = ['dark', 'light'], INKS = { duotone: TWO, dots: TWO, shapes: TWO, mosaic: TWO, copy: TWO, solid: TWO, steps: TWO, pixels: TWO, rough: TWO, carbon: TWO, fax: TWO,
    press: TWO, text: ['light:Text colour'], lifted: ['light:Paper'], chemical: TWO, gum: ['light:Paper'], lith: TWO, engraved: TWO, pocket: TWO, letters: ['light:Letters', 'dark:Background'], border: ['light:Frame colour'], glass: ['light:Your own colour'], grad: ['light:Your own colour'],
    misprint: ['dark', 'second', 'light'] };                             // the colours that each effect is printed with
  const SIZED = { dots: 'Dot size', shapes: 'Shape size', mosaic: 'Photo size', focus: 'Circle size', vignette: 'Circle size', noir: 'Circle size', comic: 'Dot size', copy: 'Shadow size', solid: 'Smoothness', pixels: 'Pixel size',
    rough: 'Dot size', misprint: 'Dot size', carbon: 'Softness', fax: 'Coarseness', jpeg: 'Block size', press: 'Smoothness', screen: 'Line size', text: 'Text size',
    lifted: 'Margin', tarnished: 'Stain size', chemical: 'Blot size', gum: 'Softness', lith: 'Border', plate: 'Blurred sides', engraved: 'Line spacing',
    bright: 'Pixel size', muted: 'Pixel size', pocket: 'Pixel size', pc: 'Pixel size', teletext: 'Block size', letters: 'Letter size' };      // what the size means to an effect; the others have none
  const WORN_BY = { rough: 'Wear', misprint: 'Patchy ink', carbon: 'Smudges', fax: 'Bad line', jpeg: 'Times saved', tape: 'Tracking errors', press: 'Wear', scratched: 'Scratches', screen: 'Glow', text: 'Visibility', mosaic: 'Visibility', focus: 'Blur', vignette: 'Strength', noir: 'Noir', moving: 'Amount', swept: 'Amount', glass: 'Strength', grad: 'Strength',
    lifted: 'Wrinkles', tarnished: 'Stains', chemical: 'Eaten away', gum: 'Rough edges', lith: 'Grit', plate: 'Broken edges', engraved: 'Cross-hatching', bright: 'Dots', muted: 'Dots', pocket: 'Dots', pc: 'Dots' };
  const SLIPS = { focus: 'Gradual', vignette: 'Gradual', noir: 'Gradual', grad: 'Gradual', moving: 'Keep sharp', swept: 'Keep sharp', misprint: 'Misalignment', tape: 'Colour bleeding', scratched: 'Dust and hairs', screen: 'Curve', text: 'Blur',
    lifted: 'Wavy edges', tarnished: 'Drips', chemical: 'Distortion', gum: 'Misalignment', lith: 'Glow', plate: 'Streaks and dust', engraved: 'Waviness', pocket: 'Edge strength' }, COPIES = { copy: 'Generations' };                   // the same for the wear and the slip

  for (const [effect, film] of Object.entries(FILMS)) { SLIPS[effect] = 'Grain'; if (!film.mix) WORN_BY[effect] = 'Strength'; }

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

  // The same for a very small copy, evenly averaged: a browser does that roughly, and not the same for the preview as for the file.
  function averaged(source, w, h, across) {
    const from = reduced(source, w, h, across * Math.max(2, Math.min(8, 900 / across))), k = Math.min(1, across / Math.min(from.w, from.h)), gw = Math.max(1, Math.round(from.w * k)), gh = Math.max(1, Math.round(from.h * k));
    const sums = new Float32Array(4 * gw * gh), data = new Uint8ClampedArray(4 * gw * gh);
    for (let y = 0, i = 0; y < from.h; y++) {
      const row = Math.floor((y + .5) / from.h * gh) * gw;
      for (let x = 0; x < from.w; x++, i += 4) { const at = 4 * (row + Math.floor((x + .5) / from.w * gw)); for (let c = 0; c < 3; c++) sums[at + c] += from.data[i + c]; sums[at + 3]++; }
    }
    for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : sums[i] / sums[i | 3];
    return { w: gw, h: gh, data };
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
    const canvas = document.createElement('canvas');                                      // (a new one: see paint)
    canvas.width = small.w; canvas.height = small.h;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(small.w, small.h), d = image.data;
    for (let i = 0; i < small.w * small.h; i++) { for (let c = 0; c < 3; c++) d[4 * i + c] = value(i, c); d[4 * i + 3] = 255; }
    ctx.putImageData(image, 0, 0);
    return canvas;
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

  // ---------- pages that have been taken apart ----------
  // What the effects below share. They measure in units of 1/800 of the picture's shorter side, whatever its size.
  const UNITS = 800, PAGE = 1800;                                                         // PAGE: the most pixels on the shorter side; a larger file gets an enlargement, and so does the preview while a slider moves
  const smoothAt = (x, y) => {                                                            // as grainAt, but without creases between the values of the tile
    const xi = Math.floor(x), yi = Math.floor(y), m = NOISE - 1, a = (yi & m) * NOISE, b = (yi + 1 & m) * NOISE, l = xi & m, r = xi + 1 & m;
    let fx = x - xi, fy = y - yi;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const top = noise[a + l] + (noise[a + r] - noise[a + l]) * fx, low = noise[b + l] + (noise[b + r] - noise[b + l]) * fx;
    return top + (low - top) * fy;
  };
  // Clouds of about the given size, mostly between -.5 and .5; the number k gives each use clouds of its own, `at` gives each picture its own.
  const cloudsOf = random => {
    const ox = random() * 256, oy = random() * 256;
    const one = (x, y, wide, high, k) => smoothAt(x / wide + ox + k * 37.3, y / high + oy + k * 71.7) * .62;
    return { one, clouds: (x, y, size, k) => one(x, y, size, size, k) + .5 * one(x, y, size / 2, size / 2, k + .37) + .25 * one(x, y, size / 4, size / 4, k + .71) };
  };
  const ridge = (v, width) => Math.exp(-v * v / (width * width));                         // a line wherever v goes through 0
  const mixed = (a, b, k) => a.map((v, c) => v + (b[c] - v) * k);
  const blend = (out, colour, k) => { for (let c = 0; c < 3; c++) out[c] += (colour[c] - out[c]) * k; };
  const lightness = out => (.299 * out[0] + .587 * out[1] + .114 * out[2]) / 255;
  const ramp = stops => {                                                                 // a scale of colours: [[place from 0 to 1, colour], ...]
    const table = new Float32Array(257 * 3);
    for (let i = 0, n = 0; i < 257; i++) {
      while (n < stops.length - 2 && i / 256 > stops[n + 1][0]) n++;
      const [from, a] = stops[n], [to, b] = stops[n + 1], k = unit((i / 256 - from) / (to - from));
      for (let c = 0; c < 3; c++) table[3 * i + c] = a[c] + (b[c] - a[c]) * k;
    }
    return (out, v) => { const i = 3 * Math.round(unit(v) * 256); out[0] = table[i]; out[1] = table[i + 1]; out[2] = table[i + 2]; };
  };

  // Averaged over its neighbours three times, along the rows and along the columns, which comes to a smooth (Gaussian) blur.
  function blurred(grid, gw, gh, spread) {
    const reach = (Math.sqrt(1 + 4 * spread * spread) - 1) / 2, whole = Math.floor(reach), part = reach - whole;
    if (reach > .05) for (const [lines, length, line, along] of [[gh, gw, gw, 1], [gw, gh, 1, gw]]) {
      const row = new Float32Array(length), end = length - 1;
      for (let n = 0; n < lines; n++) for (let pass = 0; pass < 3; pass++) {
        const start = n * line;
        let sum = 0;
        for (let i = 0; i < length; i++) row[i] = grid[start + i * along];
        for (let i = -whole; i <= whole; i++) sum += row[Math.max(0, Math.min(end, i))];
        for (let i = 0; i < length; i++) {
          const after = row[Math.min(end, i + whole + 1)];
          grid[start + i * along] = (sum + part * (row[Math.max(0, i - whole - 1)] + after)) / (2 * reach + 1);
          sum += after - row[Math.max(0, i - whole)];
        }
      }
    }
    return grid;
  }

  // Something that changes slowly over the page, worked out for a coarse grid and smooth in between: returns a function of the place.
  function* field({ w, h, short, limit }, across, value, spread = 0) {
    const k = Math.min(across, limit, short) / short, gw = Math.max(1, Math.round(w * k)), gh = Math.max(1, Math.round(h * k)), sx = w / short * UNITS / gw, sy = h / short * UNITS / gh, grid = new Float32Array(gw * gh);
    for (let y = 0, i = 0; y < gh; y++) { for (let x = 0; x < gw; x++, i++) grid[i] = value((x + .5) * sx, (y + .5) * sy); if (y % 200 === 199) yield; }
    if (spread) blurred(grid, gw, gh, spread / sx);
    yield;
    return (x, y) => between(grid, gw, gh, x / sx - .5, y / sy - .5);
  }

  // The lightness of the adjusted picture (0 to 1), without its detail.
  function softened({ source, w, h, short, adjust }, across) {
    const small = reduced(source, w, h, across), grid = tones(small, adjust, w, h), sx = small.w / (w / short * UNITS), sy = small.h / (h / short * UNITS);
    return (x, y) => between(grid, small.w, small.h, x * sx - .5, y * sy - .5) / 255;
  }

  // Makes the page: make(look) returns a function that gives the pixel in `out` its colour; look(out, x, y) takes the adjusted picture at any place.
  function* page({ source, w, h, short, adjust, limit }, make, finish) {
    const small = reduced(source, w, h, limit), { canvas, data, w: gw, h: gh } = small, sx = w / short * UNITS / gw, sy = h / short * UNITS / gh, ctx = canvas.getContext('2d');
    const look = (out, x, y) => {
      const u = Math.min(gw - 1, Math.max(0, x / sx - .5)), v = Math.min(gh - 1, Math.max(0, y / sy - .5)), x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0;
      const a = 4 * (y0 * gw + x0), b = fx ? a + 4 : a, c = fy ? a + 4 * gw : a, d = c + b - a;
      for (let n = 0; n < 3; n++) out[n] = Math.round((data[a + n] * (1 - fx) + data[b + n] * fx) * (1 - fy) + (data[c + n] * (1 - fx) + data[d + n] * fx) * fy);
      adjust(out, (u + .5) / gw * w, (v + .5) / gh * h);
    };
    const pixel = make(look), out = [0, 0, 0], BAND = Math.max(8, Math.floor(15e4 / gw));
    for (let top = 0; top < gh; top += BAND) {
      const rows = Math.min(BAND, gh - top), image = ctx.createImageData(gw, rows), d = image.data;
      for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < gw; x++, i += 4) {
        pixel(out, (x + .5) * sx, (top + y + .5) * sy);
        d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = 255;
      }
      ctx.putImageData(image, 0, top);
      yield;
    }
    if (finish) { ctx.save(); ctx.scale(1 / sx, 1 / sy); finish(ctx); ctx.restore(); }
    return canvas;
  }

  // ---------- old computers: few colours, and only some of them in each small block ----------
  const hexes = text => text.split(' ').map(h => rgb('#' + h));
  const BRIGHT = [hexes('000000 0000d7 d70000 d700d7 00d700 00d7d7 d7d700 d7d7d7'), hexes('000000 0000ff ff0000 ff00ff 00ff00 00ffff ffff00 ffffff')];          // a block is either bright or not
  const MUTED = [hexes('000000 ffffff 68372b 70a4b2 6f3d86 588d43 352879 b8c76f 6f4f25 433900 9a6759 444444 6c6c6c 9ad284 6c5eb5 959595')];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);                 // the order in which the pixels of a dotted area are filled
  const squares = size => 384 * 2 ** (-size * 4);                                         // how many pixels fit on the shorter side
  const enlarged = (grid, gw, gh, w, h) => (out, x, y) => {
    const i = 3 * (Math.min(gh - 1, Math.floor((y + .5) / h * gh)) * gw + Math.min(gw - 1, Math.floor((x + .5) / w * gw)));
    out[0] = grid[i]; out[1] = grid[i + 1]; out[2] = grid[i + 2];
  };

  // Every block of pixels gets the few colours that suit it best; `wide`: the pixels are twice as wide as they are high.
  function* blocks({ s, source, w, h, size, adjust }, palettes, colours, wide) {
    const small = reduced(source, w, h, squares(size)), planes = adjusted(small, adjust, w, h), gw = Math.ceil(small.w / wide), gh = small.h, across = 8 / wide, dots = s.wear / 100, strict = 1 - .88 * dots, grid = new Uint8ClampedArray(3 * gw * gh);
    const weight = [.3, .5, .2], pairs = palettes.map(palette => {
      const list = [];
      for (let a = 0; a < palette.length; a++) for (let b = a; b < palette.length; b++) {
        const step = palette[b].map((v, c) => v - palette[a][c]), far = step.reduce((sum, v, c) => sum + weight[c] * v * v, 0);
        list.push({ a, b, from: palette[a], step, far, cost: new Float32Array(8 * across) });
      }
      return list;
    });
    const share = (pair, p, i) => pair.far ? unit((weight[0] * (p[i] - pair.from[0]) * pair.step[0] + weight[1] * (p[i + 1] - pair.from[1]) * pair.step[1] + weight[2] * (p[i + 2] - pair.from[2]) * pair.step[2]) / pair.far) : 0;
    const wrong = (pair, p, i) => {                                                       // how badly a mixture of dots in these two colours matches the pixel; far apart colours make coarse dots
      const k = share(pair, p, i), t = dots ? k : Math.round(k), r = pair.from[0] + pair.step[0] * t - p[i], g = pair.from[1] + pair.step[1] * t - p[i + 1], b = pair.from[2] + pair.step[2] * t - p[i + 2];
      return weight[0] * r * r + weight[1] * g * g + weight[2] * b * b + strict * t * (1 - t) * pair.far;
    };
    const place = new Float32Array(3 * across * 8), COUNT = across * 8;
    for (let top = 0; top < gh; top += 8) {
      for (let left = 0; left < gw; left += across) {
        for (let n = 0; n < COUNT; n++) {
          const x = Math.min(gw - 1, left + n % across), y = Math.min(gh - 1, top + Math.floor(n / across)), one = y * small.w + x * wide, two = y * small.w + Math.min(small.w - 1, x * wide + wide - 1);
          for (let c = 0; c < 3; c++) place[3 * n + c] = 255 * Math.pow((clamp(planes[c][one]) + clamp(planes[c][two])) / 510, .72);          // (lighter shadows: these colours have few dark shades)
        }
        let best = null, least = Infinity;
        for (const list of pairs) {
          const costs = [];
          let chosen = [], now = null, sum = Infinity;
          for (const pair of list) {
            const cost = pair.cost, enough = colours > 2 ? Infinity : Math.min(sum, least);              // (with two colours, a pair that is already worse needs no more work)
            let t = 0;
            for (let n = 0; n < COUNT && t < enough; n++) t += cost[n] = wrong(pair, place, 3 * n);
            costs.push(cost);
            if (t < sum) { sum = t; chosen = [pair.a, pair.b]; now = cost; }
          }
          while (chosen.length < colours) {                                               // one more colour, the one that helps most
            let next = -1, better = null, lower = sum;
            for (let colour = 0; colour < palettes[0].length; colour++) {
              if (chosen.includes(colour)) continue;
              const cost = now.slice();
              list.forEach((pair, k) => { if (pair.a === colour && chosen.includes(pair.b) || pair.b === colour && chosen.includes(pair.a)) for (let n = 0; n < COUNT; n++) if (costs[k][n] < cost[n]) cost[n] = costs[k][n]; });
              let t = 0; for (const v of cost) t += v;
              if (t < lower) { lower = t; next = colour; better = cost; }
            }
            if (next < 0) break;
            chosen.push(next); now = better; sum = lower;
          }
          if (sum < least) { least = sum; best = list.filter(pair => chosen.includes(pair.a) && chosen.includes(pair.b)); }
        }
        for (let n = 0; n < COUNT; n++) {
          const x = left + n % across, y = top + Math.floor(n / across);
          if (x >= gw || y >= gh) continue;
          let pair = best[0], low = Infinity;
          for (const each of best) { const v = wrong(each, place, 3 * n); if (v < low) { low = v; pair = each; } }
          const on = share(pair, place, 3 * n) > .5 + (BAYER[y % 4 * 4 + x % 4] - .5) * dots ? 1 : 0;
          for (let c = 0; c < 3; c++) grid[3 * (y * gw + x) + c] = pair.from[c] + pair.step[c] * on;
        }
      }
      yield;
    }
    return enlarged(grid, gw, gh, w, h);
  }

  const PC = hexes('000000 55ffff ff55ff ffffff'), TV = hexes('ff0000 00ff00 ffff00 0000ff ff00ff 00ffff ffffff');
  const apart = (a, r, g, b) => .3 * (a[0] - r) ** 2 + .5 * (a[1] - g) ** 2 + .2 * (a[2] - b) ** 2;             // how different two colours look
  const closest = (palette, r, g, b) => { let best = palette[0], low = Infinity; for (const each of palette) { const v = apart(each, r, g, b); if (v < low) { low = v; best = each; } } return best; };

  // The adjusted picture with `count` squares on its shorter side and with lighter shadows: { grid: [red, green, blue, red...], w, h }.
  function coarse({ source, w, h, adjust }, count, power) {
    const small = reduced(source, w, h, count), planes = adjusted(small, adjust, w, h), grid = new Float32Array(3 * small.w * small.h);
    for (let i = 0; i < grid.length; i++) grid[i] = 255 * Math.pow(clamp(planes[i % 3][Math.floor(i / 3)]) / 255, power);
    return { grid, w: small.w, h: small.h };
  }

  // Each of these gets the job (see paint) and returns either a function that changes the pixel in `out`, or a canvas to be enlarged.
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

    // Emulsion lift: the thin skin of an instant photo, floated off and laid on paper, with wrinkles and wavy edges.
    * lifted(job) {
      const { s, w, h, short, size, light, random } = job, { one, clouds } = cloudsOf(random), wide = w / short * UNITS, high = h / short * UNITS, wrinkled = s.wear / 100, wave = s.slip / 40, scale = .96 - .53 * size;
      const bendX = yield* field(job, 240, (x, y) => wave * (34 * clouds(x, y, 230, 1) + 10 * clouds(x, y, 60, 2))), bendY = yield* field(job, 240, (x, y) => wave * (34 * clouds(x, y, 230, 3) + 10 * clouds(x, y, 60, 4)));
      const placeX = (x, y) => (x - wide / 2) / scale + wide / 2 + bendX(x, y), placeY = (x, y) => (y - high / 2) / scale + high / 2 + bendY(x, y);
      const rough = yield* field(job, 400, (x, y) => 9 * Math.min(1, wave) * clouds(x, y, 40, 5)), inside = (x, y) => { const u = placeX(x, y), v = placeY(x, y); return Math.min(u, wide - u, v, high - v) + rough(x, y); };
      const a = yield* field(job, 300, (x, y) => clouds(x, y, 130, 6)), b = yield* field(job, 200, (x, y) => clouds(x, y, 200, 7)), c1 = yield* field(job, 400, (x, y) => clouds(x, y, 60, 8)), d1 = yield* field(job, 200, (x, y) => clouds(x, y, 170, 9));
      const e = yield* field(job, 200, (x, y) => clouds(x, y, 120, 10)), more = .24 - .48 * wrinkled;
      const height = yield* field(job, 800, (x, y) => wrinkled ? unit(ridge(a(x, y), .035) * rise(b(x, y), more - .1, more + .3) + .7 * ridge(c1(x, y), .03) * rise(d1(x, y), more, more + .35) + .8 * ridge(inside(x, y) - 26 - 14 * e(x, y), 2.2) * rise(b(x, y), more - .1, more + .2)) : 0, 1.3);
      const double = yield* field(job, 200, (x, y) => 22 * unit(clouds(x, y, 90, 11) + .3)), cover = (x, y) => rise(inside(x, y), 0, 2.5), shade = yield* field(job, 260, cover, 5);
      return yield* page(job, look => (out, x, y) => {
        const tooth = one(x, y, 2.4, 2.4, 20) * .6 + one(x, y, 5, 5, 21) * .5, there = cover(x, y), dim = (1 + tooth * .06) * (1 - .3 * unit(shade(x - 4, y - 4) - there));
        if (!there) { for (let c = 0; c < 3; c++) out[c] = light[c] * dim; return; }
        const up = height(x, y), dx = height(x + 1, y) - up, dy = height(x, y + 1) - up, bright = Math.max(-1, Math.min(1, (dx + dy) * 3)), edge = inside(x, y), folded = double(x, y) + 8;
        look(out, placeX(x, y) + 80 * dx, placeY(x, y) + 80 * dy);
        const l = lightness(out) * 255, dimmed = (1 - .38 * up) * (1 - .34 * (1 - rise(edge, folded, folded + 4)) * Math.min(1, wave + wrinkled)) * (1 + tooth * .08), add = bright > 0 ? bright * 64 : bright * 51;
        for (let c = 0; c < 3; c++) { const v = out[c] + (l - out[c]) * .15, skin = ((255 * Math.pow(v / 255, .88)) * .88 + 24) * (c ? .95 : 1) * dimmed + add; out[c] = light[c] * dim * (1 - there * .96) + skin * there * .96; }
      });
    },

    // Chromoskedasic: black and white paper that has turned to gold, rust and blue, with chemicals running down.
    * tarnished(job) {
      const { s, w, h, short, size, random } = job, { one, clouds } = cloudsOf(random), stained = s.wear / 100, q = .4 + 2 * size, wide = w / short * UNITS, high = h / short * UNITS;
      const bendX = yield* field(job, 400, (x, y) => 9 * clouds(x, y, 50, 1)), bendY = yield* field(job, 400, (x, y) => 9 * clouds(x, y, 50, 2)), stain = yield* field(job, 260, (x, y) => clouds(x, y, 240 * q, 3) + .5 * clouds(x, y, 60 * q, 4)), blot = yield* field(job, 400, (x, y) => clouds(x, y, 90 * q, 5) + .7 * clouds(x, y, 22 * q, 6));
      const gold = ramp([[0, [12, 15, 11]], [.3, [38, 46, 36]], [.5, [98, 104, 84]], [.68, [172, 132, 62]], [.84, [232, 184, 96]], [1, [250, 226, 168]]]);
      const rust = ramp([[0, [18, 14, 12]], [.3, [62, 48, 40]], [.5, [120, 84, 66]], [.68, [206, 104, 36]], [.84, [240, 146, 58]], [1, [250, 214, 150]]]), blue = ramp([[0, [12, 18, 22]], [.4, [58, 78, 84]], [.75, [150, 164, 156]], [1, [226, 226, 206]]]);
      const soft = softened(job, 120), next = randomiser(random() * 1e9), other = [0, 0, 0];
      return yield* page(job, look => (out, x, y) => {
        look(out, x + bendX(x, y), y + bendY(x, y));
        const v = Math.pow(lightness(out), .72) * 1.12 + blot(x, y) * .1 + blot(x, y) * .44 * stained, at = stain(x, y), tooth = (one(x, y, 2.4, 2.4, 20) + one(x, y, 5, 5, 21)) * 6, warm = rise(at, .32 - .56 * stained, .62 - .56 * stained), cold = .85 * rise(-at, .39 - .56 * stained, .67 - .56 * stained);
        gold(out, v);
        if (warm) { rust(other, v); blend(out, other, warm); }
        if (cold) { blue(other, v); blend(out, other, cold); }
        const line = 1 - .45 * unit(1 - Math.abs(v - .6) / .025) * Math.min(1, 2 * stained);
        for (let c = 0; c < 3; c++) out[c] = out[c] * line + tooth;
      }, ctx => {                                                                         // the drips start where the picture is light
        for (let i = 0; i < 44; i++) {
          let x = 0, y = 0, found = false;
          for (let n = 0; n < 6; n++) { const u = next() * wide, v = next() * high * .85; if (!found && soft(u, v) > .5) { x = u; y = v; found = true; } }
          const length = 60 + 330 * next() ** 1.5, thick = 3 + 7 * next() ** 2, sway = next() * 6;
          if (!found || i >= s.slip / 100 * 44) continue;
          const point = t => x + 6 * Math.sin(y / 60 + t * length / 60 + sway) - 6 * Math.sin(y / 60 + sway), half = t => thick * (1 - .55 * t);
          ctx.beginPath(); ctx.moveTo(x - half(0), y);
          for (let t = 0; t <= 1.001; t += .1) ctx.lineTo(point(t) - half(t), y + t * length);
          ctx.arc(point(1), y + length, half(1) * 1.5, Math.PI, 0, true);
          for (let t = 1; t >= -.001; t -= .1) ctx.lineTo(point(t) + half(t), y + t * length);
          const fill = ctx.createLinearGradient(0, y, 0, y + length); fill.addColorStop(0, 'rgba(206, 164, 88, 0)'); fill.addColorStop(.25, 'rgba(206, 164, 88, .5)'); fill.addColorStop(1, 'rgba(150, 112, 56, .72)');
          ctx.fillStyle = fill; ctx.fill(); const line = ctx.createLinearGradient(0, y, 0, y + length); line.addColorStop(.1, 'rgba(60, 40, 16, 0)'); line.addColorStop(1, 'rgba(60, 40, 16, .5)'); ctx.strokeStyle = line; ctx.lineWidth = .8; ctx.stroke();
        }
      });
    },

    // Chemigram: varnish and chemicals have eaten into the picture until only stains and shapes are left.
    * chemical(job) {
      const { s, size, dark, light, random } = job, { one, clouds } = cloudsOf(random), q = .4 + 2 * size, eaten = s.wear / 100, bend = s.slip / 40 * 16;
      const bendX = yield* field(job, 400, (x, y) => bend * clouds(x, y, 70, 1)), bendY = yield* field(job, 400, (x, y) => bend * clouds(x, y, 70, 2)), blot = yield* field(job, 400, (x, y) => clouds(x, y, 110 * q, 3)), fine = yield* field(job, 800, (x, y) => clouds(x, y, 16 * q, 4)), cloud = yield* field(job, 200, (x, y) => clouds(x, y, 180, 5));
      const scale = ramp([[0, light], [.35, mixed(light, dark, .30)], [.7, mixed(light, dark, .70)], [1, dark]]);
      return yield* page(job, look => (out, x, y) => {
        look(out, x + bendX(x, y), y + bendY(x, y));
        const f = Math.pow(lightness(out), .72) + blot(x, y) * .8 * eaten + fine(x, y) * .32 * eaten, stay = 1 - rise(f, .32, .64);
        let k = stay * (.8 + .34 * cloud(x, y)) + .3 * ridge(f - .33, .022) + .2 * ridge(f - .55, .016) - .12 * ridge(f - .66, .03);
        k *= 1 - .75 * rise(.75 * one(.8 * x + .6 * y, .8 * y - .6 * x, 5, 5, 6) + .6 * one(x, y, 2.6, 2.6, 9) + .7 * blot(x, y) + .5 * fine(x, y), .62 - .3 * eaten, .76 - .3 * eaten);
        scale(out, k + (one(x, y, 2.4, 2.4, 7) + one(x, y, 5, 5, 8)) * .02);
      });
    },

    // Gum print: layers of blue, red and yellow pigment, each brushed on by hand and not quite in line.
    * gum(job) {
      const { s, source, w, h, short, size, adjust, light, random } = job, { one, clouds } = cloudsOf(random), wide = w / short * UNITS, high = h / short * UNITS, rough = .15 + 1.7 * s.wear / 100, far = s.slip / 100 * 11, seed = random() * 1e9;
      const small = reduced(source, w, h, 640 - 560 * Math.sqrt(size)), planes = adjusted(small, adjust, w, h), sx = small.w / wide, sy = small.h / high;
      const PIGMENTS = [[58, 98, 134], [176, 84, 70], [222, 176, 84]], layers = [];
      for (let n = 0; n < 3; n++) {
        const next = randomiser(seed + n * 101), way = next() * 6.3, sides = [high, high, wide, wide].map(length => {                // how far the brush went at each edge, and which of its hairs were dry
          const wave = step => { const points = Array.from({ length: Math.ceil(Math.max(length, UNITS) / step) + 2 }, () => next() - .5); return t => { const i = Math.max(0, t / step), a = Math.floor(i); return points[a] + (points[a + 1] - points[a]) * (i - a); }; };
          const slow = wave(120), middle = wave(26), quick = wave(7), dry = wave(4), wider = wave(9), reach = new Float32Array(Math.ceil(length) + 1), hairs = new Float32Array(reach.length);
          for (let i = 0; i < reach.length; i++) { reach[i] = 16 + (30 - 6 * n + 34 * slow(i) + 20 * middle(i) + 9 * quick(i)) * rough; hairs[i] = .9 * dry(i) + .6 * wider(i); }
          return { reach, hairs };
        });
        const speckle = yield* field(job, 400, (x, y) => one(x, y, 8, 8, 10 + n)), brushed = (x, y) => {
          let k = 1;
          const edge = ({ reach, hairs }, away, along) => { const d = away - reach[Math.floor(along)]; if (d < 46 * rough) k *= rise(d, 0, 3) * (1 - (1 - rise(d, 4, 46 * rough)) * rise(hairs[Math.floor(along)] + .4 * speckle(x, y), .12, .3) * .85); };
          edge(sides[0], x, y); edge(sides[1], wide - x, y); edge(sides[2], y, x); edge(sides[3], high - y, x);
          return k;
        };
        const patch = yield* field(job, 200, (x, y) => .09 + .1 * clouds(x, y, 130, 20 + n)), streak = yield* field(job, 400, (x, y) => 1 + .16 * one(x, y, 140, 5, 30 + n));
        layers.push({ plane: planes[n], pigment: PIGMENTS[n].map(v => 1 - v / 255), dx: Math.cos(way) * far, dy: Math.sin(way) * far, brushed, patch, streak });
      }
      return yield* page(job, () => (out, x, y) => {
        const grain = one(x, y, 2.2, 2.2, 1) * .8 + one(x, y, 5, 5, 2) * .8;
        for (let c = 0; c < 3; c++) out[c] = light[c] * (1 + grain * .08);
        for (const { plane, pigment, dx, dy, brushed, patch, streak } of layers) {
          const cover = brushed(x, y);
          if (!cover) continue;
          const v = unit(1 - 1.05 * Math.pow(between(plane, small.w, small.h, (x + dx) * sx - .5, (y + dy) * sy - .5) / 255, .7)), step = (Math.round(v * 5) / 5 * .3 + v * .7) * .9 + patch(x, y), k = unit(step * (1 + grain * .55)) * cover * streak(x, y);
          for (let c = 0; c < 3; c++) out[c] *= 1 - pigment[c] * Math.min(1, k);
        }
      });
    },

    // Lith print: shadows that turned black all at once, in rough grain, under creamy lights; printed with a black line around it.
    * lith(job) {
      const { s, w, h, short, size, dark, light, random } = job, { one, clouds } = cloudsOf(random), grit = s.wear / 100, glow = s.slip / 100, wide = w / short * UNITS, high = h / short * UNITS, border = 190 * size, soft = softened(job, 90);
      const cloud = yield* field(job, 200, (x, y) => .05 * clouds(x, y, 200, 1)), warm = k => mixed(light, dark, k).map((v, c) => v + [6, -7, -16][c]), sheet = mixed(light, [255, 255, 255], .7);
      const scale = ramp([[0, mixed(light, [255, 255, 255], .25)], [.2, warm(.1)], [.45, warm(.32)], [.68, warm(.6)], [.86, mixed(light, dark, .93)], [1, dark]]);
      return yield* page(job, look => (out, x, y) => {
        const edge = Math.min(x, wide - x, y, high - y);
        if (border > 3 && edge < border) { const k = rise(edge, border - 4.5, border - 3.5), tooth = 1 + .03 * one(x, y, 3, 3, 4); for (let c = 0; c < 3; c++) out[c] = (sheet[c] + (dark[c] - sheet[c]) * k) * tooth; return; }
        look(out, x, y);
        const l = Math.pow(lightness(out), .72), d = 1 - Math.max(l, Math.pow(soft(x, y), .72) * (.4 + 1.1 * glow)), pepper = one(x, y, 1.7, 1.7, 2) * 1.1 + one(x, y, 3.4, 3.4, 3) * .8;
        const black = rise(d + pepper * .6 * grit * (1 - Math.abs(2 * d - 1)), .5, .74 - .1 * grit), grey = unit(d * .85) * .62 + cloud(x, y) + pepper * .1 * grit;
        scale(out, Math.max(grey, black * .97));
      });
    },

    // Engraving: curved lines, thicker where the picture is darker, with other lines across them in the shadows.
    * engraved(job) {
      const { s, w, h, short, size, dark, light, random } = job, { one, clouds } = cloudsOf(random), gap = 4 + 14 * size, hatch = s.wear / 100, wave = s.slip / 100, form = softened(job, 60), near = softened(job, 160), tone = softened(job, 420);
      const bend = yield* field(job, 160, (x, y) => wave * (70 * clouds(x, y, 420, 1) + 75 * form(x, y)), 14);                  // the lines run over the shapes in the picture as if these were raised
      const turn = s.angle * Math.PI / 180, sets = [turn, turn + .95, turn - .75].map(a => [Math.sin(a), Math.cos(a)]);
      const line = ([sin, cos], x, y, here, right, below, shift, cover) => {               // how much of the pixel is ink, for a set of lines that cover this part of the paper
        if (cover <= .02) return 0;
        const at = (y * cos - x * sin + here) / gap + shift, off = Math.abs(at - Math.floor(at) - .5), steep = Math.hypot(right - here - sin, below - here + cos) / gap;
        return unit((cover / 2 - off) / (steep * pixel) + .5);
      };
      const pixel = UNITS / Math.min(short, job.limit);
      return yield* page(job, look => (out, x, y) => {
        look(out, x, y);
        const l = .25 * lightness(out) + .75 * tone(x, y), d = 1 - Math.pow(unit(l + .6 * (l - near(x, y))), .68),           // (the finest detail would only make the lines ragged)
          here = bend(x, y), right = bend(x + 1, y), below = bend(x, y + 1), hand = 1 + .16 * one(x, y, 9, 9, 3);
        const main = line(sets[0], x, y, here, right, below, 0, d < .05 ? 0 : (.05 + .78 * d) * hand * rise(d, .04, .12));
        const second = line(sets[1], x, y, here, right, below, .3, hatch * 1.1 * rise(d, .42, .95) * .62 * hand), third = line(sets[2], x, y, here, right, below, .6, (hatch - .35) * 1.2 * rise(d, .66, 1) * .5 * hand);
        const k = Math.max(main, second, third, rise(d, .9, .97));
        for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * k;
      });
    },

    // Two home computers of the 1980s: two bright colours in each block of 8 by 8 pixels, or four muted ones in a block of 4 by 8 wide pixels.
    bright: job => blocks(job, BRIGHT, 2, 1),
    muted: job => blocks(job, MUTED, 4, 2),

    // An old PC, which could show black, cyan, magenta and white.
    pc(job) {
      const { grid, w: gw, h: gh } = coarse(job, squares(job.size), .6), dots = 150 * job.s.wear / 100;
      for (let y = 0, i = 0; y < gh; y++) for (let x = 0; x < gw; x++, i += 3) {
        const more = (BAYER[y % 4 * 4 + x % 4] - .5) * dots;
        grid.set(closest(PC, grid[i] + more, grid[i + 1] + more, grid[i + 2] + more), i);
      }
      return enlarged(grid, gw, gh, job.w, job.h);
    },

    // Teletext: blocks of 2 by 3 squares, each with one colour on black.
    teletext(job) {
      const { grid, w: gw, h: gh } = coarse(job, 200 * 2 ** (-job.size * 4), .6), result = new Uint8ClampedArray(grid.length), black = [0, 0, 0];
      for (let top = 0; top < gh; top += 3) for (let left = 0; left < gw; left += 2) {
        const place = [];
        for (let y = top; y < Math.min(gh, top + 3); y++) for (let x = left; x < Math.min(gw, left + 2); x++) place.push(3 * (y * gw + x));
        let best = TV[0], least = Infinity;
        const dark = place.map(i => 1.15 * apart(black, grid[i], grid[i + 1], grid[i + 2]));
        for (const colour of TV) {
          let sum = 0;
          place.forEach((i, n) => { sum += Math.min(dark[n], apart(colour, grid[i], grid[i + 1], grid[i + 2])); });
          if (sum < least) { least = sum; best = colour; }
        }
        place.forEach((i, n) => { if (apart(best, grid[i], grid[i + 1], grid[i + 2]) < dark[n]) result.set(best, i); });
      }
      return enlarged(result, gw, gh, job.w, job.h);
    },

    // Made of characters: symbols that are lighter or heavier, or the words of the person, printed lighter or darker.
    * letters({ s, source, w, h, short, size, adjust, dark, light }) {
      const across = Math.max(4, Math.round(w / short * 200 * 2 ** (-size * 4))), wide = w / across, high = wide * 1.65, down = Math.ceil(h / high);
      const canvas = document.createElement('canvas'), much = Math.min(1, 2600 / short);
      const few = document.createElement('canvas'), fine = few.getContext('2d', { willReadFrequently: true });          // one pixel for each character
      few.width = across; few.height = down; fine.imageSmoothingQuality = 'high'; fine.fillStyle = '#fff'; fine.fillRect(0, 0, across, down); fine.drawImage(source, 0, 0, across, h / high);
      const data = fine.getImageData(0, 0, across, down).data, out = [0, 0, 0];
      canvas.width = Math.max(1, Math.round(w * much)); canvas.height = Math.max(1, Math.round(h * much));
      const ctx = canvas.getContext('2d'), font = px => `bold ${px}px "Courier New", Courier, "Liberation Mono", monospace`, words = s.text.trim().replace(/\s+/g, ' '), SIGNS = [...' .\'`,:;-~=+*icxoahkbd#MW&8%B@'];
      const glowing = lightness(light) >= lightness(dark), weights = [];                   // light letters on a dark page, or the other way round
      if (!words) {                                                                       // how heavy is each sign, in the font of this computer?
        const test = document.createElement('canvas'), t = test.getContext('2d', { willReadFrequently: true });
        test.width = 24; test.height = 40; t.font = font(38); t.textAlign = 'center'; t.textBaseline = 'middle';
        for (const sign of SIGNS) { t.clearRect(0, 0, 24, 40); t.fillText(sign, 12, 21); const d = t.getImageData(0, 0, 24, 40).data; let sum = 0; for (let i = 3; i < d.length; i += 4) sum += d[i]; weights.push({ sign, sum }); }
        weights.sort((a, b) => a.sum - b.sum);
        const most = weights[weights.length - 1].sum || 1;
        for (const each of weights) each.sum /= most;
      }
      ctx.scale(much, much); ctx.fillStyle = `rgb(${dark})`; ctx.fillRect(0, 0, w, h);
      ctx.font = font(wide * 1.62); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let y = 0; y < down; y++) {
        for (let x = 0; x < across; x++) {
          const i = 4 * (y * across + x);
          for (let c = 0; c < 3; c++) out[c] = data[i + c];
          adjust(out, (x + .5) * wide, Math.min(h - 1, (y + .5) * high));
          const l = unit(Math.pow(unit(lightness(out)), .56) * 1.12 - .06), k = glowing ? l : 1 - l;
          let sign, strong;
          if (words) { sign = words[(y * across + x) % (words.length + 1)] || ' '; strong = .14 + .86 * k; }
          else { let low = Infinity; for (const each of weights) { const v = Math.abs(each.sum - k); if (v < low) { low = v; sign = each.sign; } } strong = .7 + .3 * k; }
          if (sign === ' ') continue;
          ctx.fillStyle = `rgb(${mixed(dark, light, strong).map(Math.round)})`;
          ctx.fillText(sign, (x + .5) * wide, (y + .54) * high);
        }
        if (y % 12 === 11) yield;
      }
      return canvas;
    },

    // The camera of a pocket game console: four shades, in a pattern of dots, with stronger edges.
    pocket({ s, source, w, h, size, adjust, dark, light }) {
      const small = reduced(source, w, h, squares(size)), tone = tones(small, adjust, w, h), { w: gw, h: gh } = small, dots = s.wear / 100, edge = s.slip / 100 * 1.6, grid = new Uint8ClampedArray(3 * gw * gh), shades = [0, 1, 2, 3].map(k => mixed(dark, light, k / 3));
      const sorted = tone.slice().sort(), low = sorted[Math.floor(sorted.length * .02)], range = Math.max(60, sorted[Math.floor(sorted.length * .98)] - low), at = (x, y) => tone[Math.max(0, Math.min(gh - 1, y)) * gw + Math.max(0, Math.min(gw - 1, x))];
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const v = at(x, y), sharp = v + edge * (v - (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 4), k = Math.pow(unit((sharp - low) / range), .85) * 3;          // (it sets the exposure itself)
        const shade = shades[Math.max(0, Math.min(3, Math.floor(k + .5 + (.5 - BAYER[y % 4 * 4 + x % 4]) * dots)))];
        for (let c = 0; c < 3; c++) grid[3 * (y * gw + x) + c] = shade[c];
      }
      return enlarged(grid, gw, gh, w, h);
    },

    // Wet plate: glass coated by hand. It hardly sees red, is only sharp in the middle, and the coating is coming off at the edges.
    * plate(job) {
      const { s, w, h, short, size, random } = job, { one, clouds } = cloudsOf(random), wide = w / short * UNITS, high = h / short * UNITS, broken = s.wear / 50, dirty = s.slip / 100, blur = Math.sqrt(size / .3), soft = softened(job, 170 / (.3 + .7 * blur)), next = randomiser(random() * 1e9);
      const lean = (next() - .5) * .9 + (next() < .5 ? 0 : Math.PI / 2), leanX = Math.cos(lean), leanY = Math.sin(lean);          // the way the coating ran off the glass
      const swirl = yield* field(job, 200, (x, y) => clouds(x, y, 260, 1)), flow = yield* field(job, 400, (x, y) => { const u = x * leanX + y * leanY + 14 * swirl(x, y), v = y * leanX - x * leanY; return .55 * one(u, v, 44, 900, 2) + .4 * one(u, v, 17, 620, 3) + .25 * one(u, v, 6, 380, 11); }), rough = yield* field(job, 400, (x, y) => broken * (34 * clouds(x, y, 150, 4) + 12 * clouds(x, y, 26, 5))), milk = yield* field(job, 200, (x, y) => clouds(x, y, 120, 6)), chips = yield* field(job, 400, (x, y) => broken * (70 * clouds(x, y, 90, 7) + 24 * clouds(x, y, 22, 8)));
      const turned = next() * 4 | 0, corner = n => [n === 0 || n === 3 ? 0 : wide, n < 2 ? 0 : high], corners = [[...corner(turned), 130 * broken + 50 * next() * broken], [...corner(turned + 2 & 3), 60 * broken * next() + 20 * broken]];
      const silver = ramp([[0, [17, 14, 13]], [.3, [62, 55, 50]], [.65, [150, 140, 128]], [1, [232, 224, 208]]]), amber = ramp([[0, [30, 20, 12]], [1, [214, 190, 150]]]), GLASS = [9, 8, 8], other = [0, 0, 0];
      const bare = (x, y) => {                                                            // where the coating is gone
        if (!broken) return 0;
        let glass = 1 - rise(Math.min(x, y, wide - x, high - y) + rough(x, y), 16, 20);
        for (const [cx, cy, far] of corners) glass = Math.max(glass, 1 - rise(Math.hypot(x - cx, (y - cy) * .9) + chips(x, y), far, far + 4));
        return glass;
      };
      return yield* page(job, look => (out, x, y) => {
        look(out, x, y);
        const r = Math.hypot((x / wide - .5), (y / high - .48)), away = rise(r, .22, .62) * Math.min(1, blur), sw = swirl(x, y), d = Math.min(x, y, wide - x, high - y) + rough(x, y);
        let g = (.06 * out[0] + .34 * out[1] + .6 * out[2]) / 255;
        g += (soft(x, y) - g) * away;
        g = unit(Math.pow(g, .72) * 1.12 - .04) * (1 - .45 * rise(r, .35, .75));
        const run = dirty * flow(x, y);                                                   // seen in the lights as well as in the shadows
        g = g * (1 + .95 * run) + .16 * Math.max(0, run) + .07 * dirty * rise(sw, -.05, .5);
        if (broken) {
          g = g * (1 - .5 * ridge(d - 20, 10)) + .65 * ridge(d - 32, 7) * rise(milk(x, y), -.05, .3);
          for (const [cx, cy, far] of corners) g += .55 * ridge(Math.hypot(x - cx, (y - cy) * .9) + chips(x, y) - far - 8, 5);
        }
        silver(out, g); amber(other, g); blend(out, other, .5 * rise(sw, .1, .5)); blend(out, GLASS, bare(x, y));
      }, ctx => {                                                                         // dust that fell on the wet coating; a few grains have left a faint trail, like a comet
        const SPECKS = 1100, down = leanX * leanX > leanY * leanY ? [-leanY, leanX] : [leanY, -leanX];
        ctx.lineCap = 'round';
        for (let i = 0; i < SPECKS; i++) {                                                // every grain is made up, also those not shown, so that the others stay where they are
          const x = next() * wide, y = next() * high, size = .4 + .7 * next() + 2.4 * next() ** 8, tone = next(), strong = .25 + .6 * next(), turn = next() * 6.3, flat = .5 + .5 * next(), tail = next(), far = 14 + 60 * next();
          if (i >= dirty * SPECKS || bare(x, y) > .2) continue;
          const colour = tone < .8 ? '236, 228, 210' : '14, 11, 10';
          if (tail < .014) {
            const [tx, ty] = [x + down[0] * far, y + down[1] * far], trail = ctx.createLinearGradient(x, y, tx, ty), wing = size * .7;
            trail.addColorStop(0, `rgba(${colour}, ${strong * .32})`); trail.addColorStop(1, `rgba(${colour}, 0)`);
            ctx.fillStyle = trail; ctx.beginPath(); ctx.moveTo(x - down[1] * wing, y + down[0] * wing); ctx.lineTo(tx, ty); ctx.lineTo(x + down[1] * wing, y - down[0] * wing); ctx.fill();
          }
          ctx.fillStyle = `rgba(${colour}, ${strong})`; ctx.beginPath(); ctx.ellipse(x, y, size, size * flat, turn, 0, 7); ctx.fill();
        }
      });
    },

    // A page of text on the same piece of film as the picture: bright text only ever lightens the picture, and dark text only darkens it.
    text({ s, w, h, short, size, adjust, light, random }) {
      const UNIT = 1000, blur = s.slip / 100, letter = UNIT * (.011 + .1 * size), soft = letter * .3 * Math.pow(blur, 1.8);      // (how far the blur spreads)
      const k = Math.min(1, Math.min(1300, 2500 / soft) / short), canvas = document.createElement('canvas'), gw = canvas.width = Math.max(1, Math.round(w * k)), gh = canvas.height = Math.max(1, Math.round(h * k));      // a blurred page needs fewer pixels
      const ctx = canvas.getContext('2d', { willReadFrequently: true }), turn = s.angle * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn), across = w / short * UNIT, down = h / short * UNIT;
      const wide = across * Math.abs(cos) + down * Math.abs(sin), high = across * Math.abs(sin) + down * Math.abs(cos), step = letter * s.leading / 100, over = letter * .6, room = wide + 2 * over;      // over: how far the lines run off the picture, on both sides
      const [name, , kind] = FONTS[s.font], away = Math.min(1, blur * 1.6), ox = random() * 256, oy = random() * 256;
      // Laid out on a page of which the shorter side is always 1000, so that the lines break at the same words at every size.
      ctx.font = `${letter}px "${name}", ${kind}`; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
      const widths = new Map(), widthOf = word => { if (!widths.has(word)) widths.set(word, ctx.measureText(word).width); return widths.get(word); }, space = widthOf(' ') || letter * .25;
      const words = s.text.trim() ? s.text.trim().split(/\r?\n/).flatMap(line => [...line.split(/\s+/).filter(Boolean), '\n']) : [];
      if (words.filter(word => word === '\n').length === 1) words.pop();                   // one paragraph runs on into its own beginning
      const pen = gw / across;                                                            // the page is turned around the middle of the picture, and is large enough to reach its corners
      ctx.setTransform(pen * cos, pen * sin, -pen * sin, pen * cos, gw / 2 - pen * (cos * wide - sin * high) / 2, gh / 2 - pen * (sin * wide + cos * high) / 2);
      let y = letter * .4, at = 0;                                                       // (the top of the first line is cut off as well)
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
        let x = -over;
        for (const word of line) {
          ctx.fillText(word, x, y);
          x += widthOf(word) + gap;
        }
        y += step;
      }
      const d = ctx.getImageData(0, 0, gw, gh).data;
      const mask = new Float32Array(gw * gh);
      for (let i = 0; i < mask.length; i++) mask[i] = d[4 * i + 3] / 255;
      blurred(mask, gw, gh, soft * pen);
      const gain = 1 + 1.3 * blur;                                                        // blurring thins the text out: this makes up for it
      if (blur) for (let i = 0; i < mask.length; i++) mask[i] = Math.min(1, mask[i] * gain);
      const strong = s.wear / 100, own = .299 * light[0] + .587 * light[1] + .114 * light[2];
      return (out, x, y) => {
        adjust(out, x, y);
        const uneven = unit(.72 + .75 * grainAt(x / short * 2.6 + ox, y / short * 2.6 + oy) + .3 * grainAt(x / short * 7 + oy, y / short * 7 + ox));       // the light was not the same all over
        const t = strong * (1 - .8 * away * (1 - uneven)) * between(mask, gw, gh, (x + .5) / w * gw - .5, (y + .5) / h * gh - .5);
        // Like a layer set to Darken if the colour of the text is a dark one, and to Lighten if it is a bright one.
        for (let c = 0; c < 3; c++) out[c] += ((own > 127 ? Math.max : Math.min)(out[c], light[c]) - out[c]) * t;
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

  // What a colour film makes of every colour: a table of SIDE × SIDE × SIDE colours, made when the film is first used.
  const SIDE = 33, tables = {};
  function toneOf(film) {
    return v => { v = unit(v); v += film.bright * v * (1 - v); v += (v * v * (3 - 2 * v) - v) * film.contrast * 1.25; return film.black + (film.white - film.black) * unit(v); };
  }
  function tableOf(effect) {
    if (tables[effect]) return tables[effect];
    const film = FILMS[effect], tone = toneOf(film), table = tables[effect] = new Float32Array(SIDE ** 3 * 3);
    for (let i = 0; i < SIDE ** 3; i++) {
      let r = Math.floor(i / SIDE / SIDE) / (SIDE - 1), g = Math.floor(i / SIDE) % SIDE / (SIDE - 1), b = i % SIDE / (SIDE - 1);
      const most = Math.max(r, g, b), range = most - Math.min(r, g, b), l = .3 * r + .59 * g + .11 * b, strong = rise(range, .04, .2);
      const hue = !range ? 0 : 60 * (most === r ? ((g - b) / range + 6) % 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4);
      let turn = 0, colour = film.colour, lighter = 1;
      for (const [at, wide, by, stronger, light] of film.hues) {
        const away = Math.abs((hue - at + 540) % 360 - 180) / (wide * .6), k = Math.exp(-away * away / 2) * strong;
        turn += by * k; colour *= 1 + (stronger - 1) * k; lighter *= 1 + (light - 1) * k;
      }
      const cos = Math.cos(turn * Math.PI / 180), sin = Math.sin(turn * Math.PI / 180) / Math.sqrt(3), k = (1 - cos) / 3;             // turned around the greys
      [r, g, b] = [r * (cos + k) + g * (k - sin) + b * (k + sin), r * (k + sin) + g * (cos + k) + b * (k - sin), r * (k - sin) + g * (k + sin) + b * (cos + k)];
      if (colour > 1) colour = 1 + (colour - 1) * (1 - .55 * range);                      // colours that are strong already gain less
      const c = [r, g, b].map(v => tone((l + (v - l) * colour) * lighter)), after = .3 * c[0] + .59 * c[1] + .11 * c[2], low = 1 - rise(after, 0, .6), high = rise(after, .35, 1);
      for (let n = 0; n < 3; n++) table[3 * i + n] = 255 * unit(c[n] + film.shadows[n] * low + film.lights[n] * high);
    }
    return table;
  }

  function filmed({ s, w, h, short, adjust, seed }) {
    const film = FILMS[s.effect], raw = film.cell * short / 1000, cell = Math.max(1, raw), much = film.grain * s.slip / 50 * 255 * .8 * Math.min(1, Math.max(.35, raw));      // grain too fine to be seen in a small preview is weaker there
    const random = randomiser(seed), ox = random() * 256, oy = random() * 256, a = .8 / cell, b = .6 / cell;
    const grain = (x, y) => grainAt(x / cell + ox, y / cell + oy) + grainAt(x * a + y * b + oy, y * a - x * b + ox);                                    // (two layers, one of them turned, so that no pattern shows)
    const weight = l => much * (.3 + 2.8 * l * (1 - l));                                  // most in the middle tones
    if (film.mix) {
      const tone = toneOf(film), through = film.mix.map((v, i) => v * LENSES[s.lens][i]), sum = through[0] + through[1] + through[2];
      const linear = Float32Array.from({ length: 1021 }, (_, i) => (i / 1020) ** 2.2), result = Float32Array.from({ length: 2001 }, (_, i) => 255 * tone((i / 2000) ** (2 / 2.2)));      // (evenly spaced in the root, for the dark tones)
      return (out, x, y) => {
        adjust(out, x, y);
        const light = (linear[Math.round(out[0] * 4)] * through[0] + linear[Math.round(out[1] * 4)] * through[1] + linear[Math.round(out[2] * 4)] * through[2]) / sum;
        let v = result[Math.round(Math.sqrt(light) * 2000)];
        if (much) v += grain(x, y) * weight(v / 255);
        out[0] = out[1] = out[2] = clamp(v);
      };
    }
    const table = tableOf(s.effect), k = s.wear / 100, top = SIDE - 1.001, corner = [0, 0, 0];
    return (out, x, y) => {
      adjust(out, x, y);
      const r = out[0] / 255 * top, g = out[1] / 255 * top, bl = out[2] / 255 * top, ri = r | 0, gi = g | 0, bi = bl | 0, fr = r - ri, fg = g - gi, fb = bl - bi, at = ((ri * SIDE + gi) * SIDE + bi) * 3;
      const R = SIDE * SIDE * 3, G = SIDE * 3;
      for (let c = 0; c < 3; c++) {
        const i = at + c;
        const near = (table[i] * (1 - fb) + table[i + 3] * fb) * (1 - fg) + (table[i + G] * (1 - fb) + table[i + G + 3] * fb) * fg;
        const far = (table[i + R] * (1 - fb) + table[i + R + 3] * fb) * (1 - fg) + (table[i + R + G] * (1 - fb) + table[i + R + G + 3] * fb) * fg;
        corner[c] = out[c] + (near + (far - near) * fr - out[c]) * k;
      }
      let dim = 1;
      if (film.edges) { const dx = x / w - .5, dy = y / h - .5; dim = 1 - film.edges * k * rise(dx * dx + dy * dy, .15, .55); }
      const speck = much ? weight((.3 * corner[0] + .59 * corner[1] + .11 * corner[2]) / 255) : 0, all = speck ? grain(x, y) * .75 * speck : 0, own = s.draft ? 0 : speck * .7;      // (partly the same for the three colours; entirely in a draft, which is quicker)
      out[0] = clamp(corner[0] * dim + all + (own && own * grainAt(x / cell + oy, y / cell + 71)));
      out[1] = clamp(corner[1] * dim + all + (own && own * grainAt(x / cell + 113, y / cell + ox)));
      out[2] = clamp(corner[2] * dim + all + (own && own * grainAt(x / cell + 37, y / cell + 191 + oy)));
    };
  }
  for (const effect of Object.keys(FILMS)) WORN[effect] = filmed;

  // ---------- halftone in shapes ----------
  // Each shape is a function of a place on the pattern (the shapes are about 1 apart). It finds the middle of the shape there, and how large
  // that shape must be to reach the place; `per` is how far its outline moves when it grows by 1.
  let midU = 0, midV = 0, reach = 0, per = 1;
  const placed = (shape, wide, high, u, v, off, measure) => Object.assign(shape, { wide, high, u, v, off, measure });     // where the middles are: (column + u, and off more in every other row) * wide, (row + v) * high
  const inSquares = measure => placed((u, v) => { midU = Math.floor(u) + .5; midV = Math.floor(v) + .5; measure(u - midU, v - midV); }, 1, 1, .5, .5, 0, measure);
  const inRows = (wide, high, measure) => placed((u, v) => {                                     // every other row half a shape further
    const row = Math.floor(v / high), off = row & 1 ? .5 : 0;
    midU = (Math.floor(u / wide + off) + .5 - off) * wide; midV = (row + .5) * high;
    measure(u - midU, v - midV);
  }, wide, high, .5, .5, .5, measure);
  const outline = radius => {                                                             // any outline, as its distance from the middle in each direction
    const table = Float32Array.from({ length: 2049 }, (_, i) => radius(i / 2048 * 2 * Math.PI));
    return (x, y) => { per = table[Math.round((Math.atan2(y, x) / (2 * Math.PI) + 1) * 2048) & 2047]; reach = Math.sqrt(x * x + y * y) / per; };
  };
  const starry = notch => outline(angle => {                                             // a star with five points; notch: how far the inner corners are from the middle
    const tip = Math.PI / 5, p = Math.abs(((angle + Math.PI / 2) / (2 * tip) + .5) % 1 - .5) * 2 * tip, ex = notch * Math.cos(tip) - 1, ey = notch * Math.sin(tip);
    return ey / (Math.cos(p) * ey - Math.sin(p) * ex);
  });
  const crossed = (x, y) => {
    const a = Math.abs(x), b = Math.abs(y), long = Math.max(a, b), thick = 3 * Math.min(a, b);
    if (thick > long) { reach = thick; per = 1 / 3; } else { reach = long; per = 1; }
  };
  // Packed as tightly as they go, with their middles at any sum of the two steps (ax, ay) and (bx, by).
  const packed = (ax, ay, bx, by, far, measure) => (u, v) => {
    const area = ax * by - ay * bx, i = Math.round((u * by - v * bx) / area), j = Math.round((v * ax - u * ay) / area);
    let best = 9, bestPer = 1;
    for (let m = i - 1; m <= i + 1; m++) for (let n = j - 1; n <= j + 1; n++) {
      const x = u - m * ax - n * bx, y = v - m * ay - n * by;
      if (x * x + y * y > far * far) continue;
      measure(x, y);
      if (reach < best) { best = reach; bestPer = per; midU = u - x; midV = v - y; }
    }
    reach = best; per = bestPer;
  };
  const TALL = Math.sqrt(3) / 2, ARM = 1 / Math.sqrt(5), POINT = .69;
  const inHexagons = measure => placed((u, v) => {
    let best = 9, x = 0, y = 0;
    for (let row = Math.floor(v / TALL), n = 0; n < 2; n++, row++) {                      // the nearest middle is in the row above or below
      const off = row & 1 ? .5 : 0, mid = Math.round(u - off) + off, dx = u - mid, dy = v - row * TALL, far = dx * dx + dy * dy;
      if (far < best) { best = far; x = dx; y = dy; midU = mid; midV = row * TALL; }
    }
    measure(x, y);
  }, 1, TALL, 0, 0, .5, measure);
  const SHAPES = {
    circle: inSquares((x, y) => { reach = Math.sqrt(x * x + y * y); }),
    square: inSquares((x, y) => { reach = Math.max(Math.abs(x), Math.abs(y)); }),
    diamond: inSquares((x, y) => { reach = Math.abs(x) + Math.abs(y); per = Math.SQRT1_2; }),
    ring: inSquares((x, y) => { reach = Math.abs(Math.sqrt(x * x + y * y) - .3); }),
    cross: inSquares(crossed),
    crosses: packed(2 * ARM, ARM, -ARM, 2 * ARM, .75, crossed),
    lines: (u, v) => { midU = u; midV = Math.floor(v) + .5; reach = Math.abs(v - midV); },
    hexagon: inHexagons((x, y) => { x = Math.abs(x); reach = Math.max(x, x / 2 + Math.abs(y) * TALL); }),
    dense: inHexagons((x, y) => { reach = Math.sqrt(x * x + y * y); }),                   // circles, each with six others around it
    triangle: (u, v) => {                                                                 // point up and point down by turns
      const side = 1.45, high = side * TALL, row = Math.floor(v / high), down = v / high - row, off = row & 1 ? .5 : 0, at = u / side + off, n = Math.floor(at), up = Math.abs(at - n - .5) <= down / 2;
      const mid = up ? n + .5 : at - n < .5 ? n : n + 1, level = up ? 2 / 3 : 1 / 3, y = (down - level) * (up ? high : -high);
      reach = Math.max(y, Math.abs(at - mid) * side * TALL - y / 2);
      midU = (mid - off) * side; midV = (row + level) * high;
    },
    star: inRows(1.08, 1, starry(.43)),
    stars: packed(1.427 * POINT, .464 * POINT, .259 * POINT, 1.635 * POINT, POINT, starry(.5)),
    heart: inRows(1.2, 1.1, outline(angle => {
      let from = 0, to = 2;
      for (let n = 0; n < 24; n++) { const r = (from + to) / 2, x = r * Math.cos(angle), y = .12 - r * Math.sin(angle); if ((x * x + y * y - 1) ** 3 < x * x * y ** 3) from = r; else to = r; }
      return from;
    }))
  };
  const APART = { cross: 'crosses', star: 'stars', diamond: 'square' };                   // other patterns that leave less paper when the shapes are kept apart (diamonds are squares, turned)
  const HEXAGONAL = ['hexagon', 'dense', 'triangle', 'star', 'heart'];                             // (their patterns look the same again after 60 degrees, those of the others after 90)

  // How large a shape must be to cover a given part of the paper, from 0 to 256. With a `space` between them the shapes stop growing before they
  // touch, and all the tones are made with the sizes up to there; `most` is how much of the paper the largest ones cover.
  const TOUCH = { ring: .2, triangle: 1.45 * TALL / 3, heart: .49, crosses: 1.5 * ARM, stars: POINT }, SLIM = { crosses: 1.1, stars: 1.1 }, reaches = {};       // (the others touch at .5)
  function sizes(name, space) {
    const all = reaches[name] = reaches[name] || Float32Array.from({ length: 30000 }, (_, i) => { SHAPES[name](i * .7548776662 % 1 * 87, i * .5698402910 % 1 * 190.5); return reach; }).sort();
    const largest = space ? (TOUCH[name] || .5) - space * (SLIM[name] || .5) : 9, most = space ? all.filter(v => v < largest).length / all.length : 1;
    return { most, fit: Float32Array.from({ length: 257 }, (_, i) => i < 3 ? -9 : i > 252 ? largest : all[Math.floor(i / 256 * most * all.length)]) };      // (no specks in white, no pinholes in solid ink)
  }

  // Shapes that may overlap: each is drawn whole, also where it is over its neighbours. (Those that are not here fill the paper just as they touch.)
  // How far each one goes from its middle, at a given size:
  const WHOLE = { circle: r => r, dense: r => r, diamond: r => r, ring: r => r + .3, cross: r => r * 1.06, star: r => r, heart: r => r * 1.34 };
  const CORE = { circle: 1, dense: 1, diamond: .7, ring: 0, cross: .33, star: .42, heart: .85 };                          // and the round part in its middle that is always covered
  function visit({ wide, high, u: startU, v: startV, off }, u, v, far, each) {             // all the shapes whose middle is at most `far` away
    for (let row = Math.ceil((v - far) / high - startV), last = Math.floor((v + far) / high - startV); row <= last; row++) {
      const y = v - (row + startV) * high, half = Math.sqrt(Math.max(0, far * far - y * y)), start = startU + (row & 1 ? off : 0);
      for (let column = Math.ceil((u - half) / wide - start), end = Math.floor((u + half) / wide - start); column <= end; column++) each(u - (column + start) * wide, y, column, row);
    }
  }
  function overlapping(name) {                                                            // the sizes again, as neighbours cover some of the paper too
    if (reaches[name + '+']) return reaches[name + '+'];
    const shape = SHAPES[name], all = Float32Array.from({ length: 12000 }, (_, i) => {
      let least = 9;
      visit(shape, i * .7548776662 % 1 * 87, i * .5698402910 % 1 * 190.5, 2.2, (x, y) => { shape.measure(x, y); least = Math.min(least, reach); });
      return least;
    }).sort(), largest = all[all.length - 1] * 1.03;
    return reaches[name + '+'] = { largest, fit: Float32Array.from({ length: 257 }, (_, i) => i < 3 ? -9 : i > 252 ? largest : all[Math.floor(i / 256 * all.length)]) };
  }

  // Circles in random places (a Monte Carlo method): each is thrown at a random spot, and stays there only if it has room beside those that are
  // there already. The first ones are all large; then smaller ones may fill what is left. They only ever get smaller than this, so that
  // they never overlap. The pattern repeats itself after TILE.
  const TILE = 48, PLACES = 40;                                                           // (squares of 1.2: no circle can be too close to one that is two squares away)
  let thrown = {};                                                                        // the last pattern, as most controls do not change it
  function scattered(seed, space) {
    const key = `${seed} ${space.toFixed(4)}`;
    if (thrown.key === key) return thrown;
    const random = randomiser(seed), circles = [], near = Array.from({ length: PLACES * PLACES }, () => []), wrap = n => (n + PLACES) % PLACES;
    const apart = (a, b) => { const d = Math.abs(a - b); return Math.min(d, TILE - d); };
    let covered = 0;
    for (const [least, throws] of [[.46, 26], [.36, 12], [.27, 14], [.2, 18], [.15, 18]]) for (let n = throws * TILE * TILE; n > 0; n--) {
      const u = random() * TILE, v = random() * TILE, column = Math.floor(u / TILE * PLACES), row = Math.floor(v / TILE * PLACES);
      let room = .46;
      for (let y = row - 1; y <= row + 1 && room >= least; y++) for (let x = column - 1; x <= column + 1; x++) for (const other of near[wrap(y) * PLACES + wrap(x)]) {
        const du = apart(u, other.u), dv = apart(v, other.v);
        room = Math.min(room, Math.sqrt(du * du + dv * dv) - other.r - space);
      }
      if (room < least) continue;
      const circle = { u, v, r: room };
      circles.push(circle); near[row * PLACES + column].push(circle);
      covered += Math.PI * room * room;
    }
    const FINE = 2, side = TILE * FINE, at = Array.from({ length: side * side }, () => []);                       // which circles are in each small square
    for (const { u, v, r } of circles) for (let y = Math.floor((v - r) * FINE); y <= (v + r) * FINE; y++) for (let x = Math.floor((u - r) * FINE); x <= (u + r) * FINE; x++) {
      const du = x < 0 ? -TILE : x >= side ? TILE : 0, dv = y < 0 ? -TILE : y >= side ? TILE : 0;
      at[(y + side) % side * side + (x + side) % side].push(u - du, v - dv, r);
    }
    const shape = (u, v) => {
      const left = Math.floor(u / TILE) * TILE, top = Math.floor(v / TILE) * TILE, x = u - left, y = v - top, here = at[Math.floor(y * FINE) * side + Math.floor(x * FINE)];
      reach = 9;
      for (let i = 0; i < here.length; i += 3) {
        const dx = x - here[i], dy = y - here[i + 1], far = Math.sqrt(dx * dx + dy * dy), r = here[i + 2];
        if (far < r + .1 && far / r < reach) { reach = far / r; per = r; midU = left + here[i]; midV = top + here[i + 1]; }
      }
    };
    return thrown = { key, shape, most: covered / TILE / TILE, fit: Float32Array.from({ length: 257 }, (_, i) => i < 3 ? -9 : Math.sqrt(i / 256)) };
  }

  // Each picture has another part of the pattern.
  function elsewhere(pattern, random) {
    const du = random() * TILE, dv = random() * TILE;
    return { ...pattern, shape: (u, v) => { pattern.shape(u + du, v + dv); if (reach < 9) { midU -= du; midV -= dv; } } };
  }

  // Every shape has the size that suits the tone in its middle. With full colour there are four patterns, turned so that they do not clash.
  WORN.shapes = ({ s, source, w, h, short, size, adjust, dark, light, random }) => {
    const gap = Math.max(2, short * (.006 + .07 * size)), scatter = s.shape === 'random', apart = s.apart || scatter, space = Math.max(.1, .0018 * short / gap), name = apart && APART[s.shape] || s.shape, { shape, fit, most, largest } = scatter ? elsewhere(scattered(s.seed, space), random) : { shape: SHAPES[name], ...(!apart && WHOLE[name] ? overlapping(name) : sizes(name, apart && space)) }, small = averaged(source, w, h, Math.max(2, short / gap * 1.3)), { w: gw, h: gh } = small, six = HEXAGONAL.includes(s.shape);
    const lift = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** (apart ? .8 : s.full ? .55 : .6));           // (lighter, or the shapes would run together in most of a picture)
    // While a slider moves, the distance to the edge of the shapes is only worked out for some of the pixels, and is smooth in between. The edges
    // stay sharp that way: soft ones make the whole picture look darker for a moment, as a screen gives less light for them.
    const scale = s.draft ? Math.min(1, Math.max((s.full && !apart ? 380 : 560) / short, 9 / gap)) : 1, deep = 2 / scale;
    const quick = (edge, tinted) => {
      if (scale === 1) return edge;
      const across = Math.max(2, Math.ceil(w * scale) + 1), down = Math.max(2, Math.ceil(h * scale) + 1), grid = new Float32Array(across * down), colours = tinted && new Uint8ClampedArray(3 * across * down);
      for (let y = 0, i = 0; y < down; y++) for (let x = 0; x < across; x++, i++) {
        grid[i] = Math.max(-deep, Math.min(deep, edge(x / scale, y / scale)));
        if (tinted) for (let c = 0; c < 3; c++) colours[3 * i + c] = tint[c];
      }
      return (x, y) => {
        x *= scale; y *= scale;
        const left = x | 0, top = y | 0, i = top * across + left, fx = x - left, fy = y - top, a = grid[i], b = grid[i + across];
        if (tinted) { let from = i, best = grid[i]; for (const n of [i + 1, i + across, i + across + 1]) if (grid[n] > best) { best = grid[n]; from = n; } tint[0] = colours[3 * from]; tint[1] = colours[3 * from + 1]; tint[2] = colours[3 * from + 2]; }
        return a + (grid[i + 1] - a) * fx + (b + (grid[i + across + 1] - b) * fx - a - (grid[i + 1] - a) * fx) * fy;
      };
    };
    const upright = s.shape === 'circle' || s.shape === 'ring' || name !== s.shape && name === 'square' ? 45 : 0, tint = [0, 0, 0];
    const pattern = (grid, degrees, tints) => {                                                  // grid: how much ink, 0 to 1
      const turn = (degrees + (scatter ? 0 : s.angle)) * Math.PI / 180, cos = Math.cos(turn) / gap, sin = Math.sin(turn) / gap, back = gap * gap;
      let lastU = NaN, lastV = NaN, large = 0;
      const amount = (midU, midV) => fit[Math.round(unit(between(grid, gw, gh, ((midU * cos - midV * sin) * back / w + .5) * gw - .5, ((midU * sin + midV * cos) * back / h + .5) * gh - .5)) * 256)];
      // With shapes that overlap: which neighbours come over the part of the paper that belongs to one shape. Mostly none, or it would take long.
      const { wide, high, u: startU, v: startV, off, measure } = shape, margin = (scale === 1 ? 1 : 1.5 * deep) / gap, enough = scale === 1 ? .5 : deep, around = new Map();
      const neighbours = () => {
        const row = Math.round(midV / high - startV), column = Math.round(midU / wide - startU - (row & 1 ? off : 0)), key = row * 65536 + column, known = around.get(key);
        if (known) return known;
        const list = [], tall = off && !startU ? high * 2 / 3 : high / 2;                 // (hexagons are taller than their rows)
        visit(shape, midU, midV, WHOLE[name](largest) + margin + Math.hypot(wide / 2, tall), (x, y, c, r) => {
          if (c === column && r === row) return;
          const size = amount(midU - x, midV - y), far = WHOLE[name](size) + margin;
          if (size > 0 && Math.hypot(Math.max(0, Math.abs(x) - wide / 2), Math.max(0, Math.abs(y) - tall)) < far) list.push(x, y, size, far * far, Math.max(0, CORE[name] * size - enough / gap) ** 2);
        });
        around.set(key, list);
        return list;
      };
      let others = [];
      const edge = quick((x, y) => {                                                      // how far this place is inside a shape, in pixels
        x += .5 - w / 2; y += .5 - h / 2;
        per = 1;
        const placeU = x * cos + y * sin, placeV = y * cos - x * sin;
        shape(placeU, placeV);
        if (midU !== lastU || midV !== lastV) {
          lastU = midU; lastV = midV;
          large = amount(midU, midV);
          if (largest) others = neighbours();
          const u = ((midU * cos - midV * sin) * back / w + .5) * gw - .5, v = ((midU * sin + midV * cos) * back / h + .5) * gh - .5;
          if (tints) for (let c = 0; c < 3; c++) tint[c] = between(tints[c], gw, gh, u, v);
        }
        let best = (large - reach) * per * gap;
        for (let i = 0; i < others.length && best < enough; i += 5) {
          const dx = placeU - midU + others[i], dy = placeV - midV + others[i + 1];
          const away = dx * dx + dy * dy;
          if (away > others[i + 3]) continue;
          if (away < others[i + 4]) return enough;                                      // (quicker than measuring)
          per = 1; measure(dx, dy);
          best = Math.max(best, (others[i + 2] - reach) * per * gap);
        }
        return best;
      }, tints);
      return (x, y) => { const k = edge(x, y) + .5; return k < 0 ? 0 : k > 1 ? 1 : k; };
    };
    if (!s.full) {
      const print = pattern(tones(small, adjust, w, h).map(l => 1 - lift[Math.round(l)]), upright);
      return (out, x, y) => { const k = print(x, y); for (let c = 0; c < 3; c++) out[c] = light[c] + (dark[c] - light[c]) * k; };
    }
    if (apart) {                                                                        // four inks would lie on top of each other: here each shape has a colour of its own, darker than the picture as there is paper around it
      const planes = adjusted(small, adjust, w, h), amount = planes[0].map((_, i) => Math.sqrt(unit(Math.max(...planes.map((plane, c) => 1 - plane[i] / Math.max(1, light[c]))))));
      const print = pattern(amount, upright, planes.map((plane, c) => plane.map((v, i) => clamp(v + (light[c] - (light[c] - v) / Math.max(.05, amount[i] * most) - v) * .4))));
      return (out, x, y) => { const k = print(x, y); for (let c = 0; c < 3; c++) out[c] = light[c] + (tint[c] - light[c]) * k; };
    }
    const planes = adjusted(small, adjust, w, h).map(plane => plane.map(v => 1 - lift[Math.round(v)])), under = planes[0].map((c, i) => Math.min(c, planes[1][i], planes[2][i]) ** 2);
    const [cyan, magenta, yellow] = planes.map((plane, n) => pattern(plane.map((v, i) => v - under[i] * .6), (six ? [15, -15, 0] : [15, 75, 0])[n])), black = pattern(under, six ? 30 : 45);
    return (out, x, y) => {
      const c = cyan(x, y), m = magenta(x, y), e = yellow(x, y), k = 1 - .88 * black(x, y);
      out[0] = light[0] * (1 - c) * (1 - .1 * m) * k; out[1] = light[1] * (1 - .36 * c) * (1 - .95 * m) * (1 - .1 * e) * k; out[2] = light[2] * (1 - .08 * c) * (1 - .45 * m) * (1 - .95 * e) * k;
    };
  };

  // The picture made of small copies of itself. Each copy takes the place of one large pixel: it is made darker or lighter as a whole until it is
  // as light as that part of the picture, on average, and coloured from the dark colour to the light one; or in the colour of that part and the light one.
  WORN.mosaic = ({ s, source, w, h, short, size, adjust, dark, light }) => {
    const across = Math.round(110 * (8 / 110) ** size), wide = w / across, high = h / across, STEPS = 24;
    const large = averaged(source, w, h, 4 * across), tone = tones(large, adjust, w, h), cells = new Float32Array(across * across), count = new Float32Array(across * across);
    const cellOf = i => Math.floor((Math.floor(i / large.w) + .5) / large.h * across) * across + Math.floor((i % large.w + .5) / large.w * across);
    for (let i = 0; i < tone.length; i++) { const cell = cellOf(i); cells[cell] += tone[i]; count[cell]++; }
    // One small copy, with its tones stretched from black to white so that there is something to see in it.
    const copy = averaged(source, w, h, Math.max(2, short / across)), tile = tones(copy, adjust, w, h), order = tile.slice().sort(), low = order[Math.floor(order.length * .02)], span = Math.max(1, order[Math.floor(order.length * .98)] - low);
    for (let i = 0; i < tile.length; i++) tile[i] = unit((tile[i] - low) / span);
    const mean = Math.min(.95, Math.max(.05, tile.reduce((sum, v) => sum + v, 0) / tile.length)), strength = s.wear / 100;
    const place = (x, y) => {                                                             // which copy a pixel is in, and what it shows there
      const u = (x + .5) / wide, v = (y + .5) / high, column = Math.min(across - 1, Math.floor(u)), row = Math.min(across - 1, Math.floor(v));
      at = row * across + column;
      return between(tile, copy.w, copy.h, (u - column) * copy.w - .5, (v - row) * copy.h - .5);
    };
    let at = 0;
    if (s.full) {                                                                         // each copy has an ink of its own on the paper: a stronger version of the colour that it stands for
      const share = new Float32Array(STEPS + 1), sums = new Float32Array(3 * across * across), inks = new Float32Array(3 * across * across), curve = new Uint8Array(across * across);
      const curves = Array.from({ length: STEPS + 1 }, (_, n) => {                        // from much paper to little: the same copy, printed darker and darker
        const line = Float32Array.from({ length: 257 }, (_, k) => (k / 256) ** (2 ** (n / STEPS * 4 - 1.5)));
        for (const v of tile) share[n] += line[Math.round(v * 256)] / tile.length;
        return line;
      });
      adjusted(large, adjust, w, h).forEach((plane, c) => plane.forEach((v, i) => { sums[3 * cellOf(i) + c] += v; }));
      for (let i = 0; i < across * across; i++) {
        const colour = [0, 1, 2].map(c => Math.min(1, sums[3 * i + c] / Math.max(1, count[i]) / Math.max(1, light[c]))), pale = Math.min(1, .88 / Math.max(.01, Math.min(...colour)));
        for (let c = 0; c < 3; c++) colour[c] *= pale;                                    // (a little ink in white too, or nothing could be seen in it)
        const most = Math.min(.6, Math.max(.2, Math.min(...colour)));      // how much paper may be seen
        let n = 0;
        while (n < STEPS && share[n] > most) n++;
        curve[i] = n;
        for (let c = 0; c < 3; c++) inks[3 * i + c] = light[c] * Math.max(0, 1 - (1 - colour[c]) / Math.max(.05, 1 - share[n]));
        for (let c = 0; c < 3; c++) sums[3 * i + c] = light[c] * colour[c];
      }
      return (out, x, y) => {
        const v = place(x, y), k = curves[curve[at]][Math.round(v * 256)];
        for (let c = 0; c < 3; c++) { const ink = inks[3 * at + c], plain = sums[3 * at + c]; out[c] = plain + (ink + (light[c] - ink) * k - plain) * strength; }
      };
    }
    const wanted = cells.map((sum, i) => .1 + .8 * sum / Math.max(1, count[i]) / 255);      // (never quite black or white, as nothing could be seen in it)
    return (out, x, y) => {
      const k = place(x, y), l = wanted[at];
      const mix = l + ((l < mean ? k * l / mean : 1 - (1 - k) * (1 - l) / (1 - mean)) - l) * strength;
      for (let c = 0; c < 3; c++) out[c] = dark[c] + (light[c] - dark[c]) * mix;
    };
  };

  // A part in focus, and the rest more and more out of focus, as with a lens: every point of light becomes a disc. The picture is blurred a few
  // times, each time with larger discs, and every pixel is taken from the two copies nearest to the blur that it needs.
  const FOCUS = { circle: .8, blur: .05, away: slip => .03 + 1.3 * (slip / 100) ** 1.3 };       // at 100, as shares of the shorter side; away: how far from the circle it is at its strongest
  const SPOTTED = ['focus', 'vignette', 'noir', 'grad'];                                                  // the effects around a point
  let blurs = [];                                                                         // the last few blurred copies: they stay the same while the point moves
  // across: the most pixels on the shorter side of a copy; disc: the most pixels in the radius of a disc.
  function* blurred(source, w, h, radius, across, radii, disc) {
    const known = blurs.find(b => b.source === source && b.w === w && b.h === h && b.radius === radius && b.across >= across);
    if (known) return known.copies;
    const linear = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2), back = Float32Array.from({ length: 2049 }, (_, i) => 65280 * (i / 2048) ** (2 / 2.2)), most = Math.min(1, across / Math.min(w, h)), copies = [];
    for (const r of radii) {
      const k = Math.min(most, disc / r), canvas = document.createElement('canvas'), cw = canvas.width = Math.max(1, Math.round(w * k)), ch = canvas.height = Math.max(1, Math.round(h * k)), c = canvas.getContext('2d', { willReadFrequently: true });
      c.imageSmoothingQuality = 'high'; c.drawImage(source, 0, 0, cw, ch);
      const d = c.getImageData(0, 0, cw, ch).data, size = r * k, reach = Math.floor(size), sums = new Float32Array(4 * cw * ch), line = new Float64Array(4 * (cw + 1));
      canvas.width = canvas.height = 0;
      const runs = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.sqrt(size * size - (i - reach) ** 2));                    // half the width of the disc, in each row
      for (let y = 0; y < ch; y++) {
        for (let x = 0, i = 4 * cw * y, j = 0; x < cw; x++, i += 4, j += 4) {             // the sum of all the pixels before each one
          const a = d[i + 3] / 255;
          line[j + 4] = line[j] + linear[d[i]] * a; line[j + 5] = line[j + 1] + linear[d[i + 1]] * a; line[j + 6] = line[j + 2] + linear[d[i + 2]] * a; line[j + 7] = line[j + 3] + a;
        }
        for (let n = 0; n < runs.length; n++) {
          const row = y + n - reach;
          if (row < 0 || row >= ch) continue;
          const half = Math.floor(runs[n]), part = runs[n] - half;
          const add = (x, from, to, left, right) => {
            const i = 4 * (cw * row + x), whole = 1 - part;
            for (let c = 0; c < 4; c++) sums[i + c] += (line[4 * to + c] - line[4 * from + c]) * whole + (line[4 * right + c] - line[4 * left + c]) * part;
          };
          const inner = cw - half - 1;
          for (let x = 0; x < cw; x++) if (x <= half || x >= inner) add(x, Math.max(0, x - half), Math.min(cw, x + half + 1), Math.max(0, x - half - 1), Math.min(cw, x + half + 2));
          const whole = 1 - part, A = 4 * (half + 1), B = 4 * half, C = 4 * (half + 2);
          for (let j = 4 * (half + 1), i = 4 * cw * row + j, end = 4 * inner; j < end; j++, i++) sums[i] += (line[j + A] - line[j - B]) * whole + (line[j + C] - line[j - A]) * part;      // (the same, away from the sides)
        }
        if (y % 200 === 199) yield;
      }
      const data = new Uint16Array(3 * cw * ch);
      for (let i = 0, j = 0; j < data.length; i += 4) { const all = sums[i + 3] || 1; for (let c = 0; c < 3; c++) data[j++] = back[Math.round(Math.sqrt(Math.min(1, sums[i + c] / all)) * 2048)]; }
      copies.push({ data, w: cw, h: ch });
      yield;
    }
    if (source instanceof HTMLCanvasElement) blurs = [{ source, w, h, radius, across, copies }, ...blurs].slice(0, 2);
    return copies;
  }
  WORN.focus = function* ({ s, source, w, h, short, size, adjust }) {
    const radius = short * FOCUS.blur * (s.wear / 100) ** 1.6, across = s.draft ? 450 : 1200, radii = [];
    for (let r = radius; r * Math.min(1, 1200 / short) > 1.2; r /= 1.7) radii.unshift(r);
    const copies = yield* blurred(source, w, h, radius, across, radii, s.draft ? 2.4 : 3.5), { x: spotX, y: spotY } = s.spot || { x: .5, y: .5 };
    const middleX = spotX * w - .5, middleY = spotY * h - .5, sharp = short * FOCUS.circle * size, long = short * FOCUS.away(s.slip), last = radii.length - 1;
    const plain = ADJUST.every(k => s[k] === PLAIN[k]);
    // Which copies a pixel needs, for each distance from the circle: of copy n - 1 (or the picture itself) and of copy n.
    const STEPS = 1024, which = new Uint8Array(STEPS + 1), much = new Float32Array(STEPS + 1);
    for (let i = 0; i <= STEPS && last >= 0; i++) {
      const t = i / STEPS, r = radius * t * t * (3 - 2 * t);
      let n = 0;
      while (n < last && radii[n] < r) n++;
      const before = n ? radii[n - 1] : 0;
      which[i] = n; much[i] = Math.min(1, (r - before) / (radii[n] - before));
    }
    // While a control moves, one of every four pixels is enough where the picture is soft anyway.
    const coarse = s.draft ? 3 : Infinity, ready = new Uint8ClampedArray(s.draft ? 3 * w : 0), rows = new Int32Array(s.draft ? w : 0).fill(-1);      // ready: the last ones, and of which row they are
    let red = 0, green = 0, blue = 0;
    const take = ({ data, w: cw, h: ch }, x, y, part) => {
      let u = (x + .5) / w * cw - .5, v = (y + .5) / h * ch - .5;
      u = u < 0 ? 0 : u > cw - 1 ? cw - 1 : u; v = v < 0 ? 0 : v > ch - 1 ? ch - 1 : v;
      const left = u | 0, top = v | 0, fx = u - left, fy = v - top, i = 3 * (top * cw + left), j = left + 1 < cw ? i + 3 : i, down = top + 1 < ch ? 3 * cw : 0, k = i + down, l = j + down;
      const low = fy * part / 256, high = part / 256 - low, a = (1 - fx) * high, b = fx * high, e = (1 - fx) * low, f = fx * low;
      red += data[i] * a + data[j] * b + data[k] * e + data[l] * f;
      green += data[i + 1] * a + data[j + 1] * b + data[k + 1] * e + data[l + 1] * f;
      blue += data[i + 2] * a + data[j + 2] * b + data[k + 2] * e + data[l + 2] * f;
    };
    return (out, x, y) => {
      const dx = x - middleX, dy = y - middleY, away = Math.sqrt(dx * dx + dy * dy) - sharp;
      if (away > 0 && last >= 0) {
        const at = away >= long ? STEPS : away / long * STEPS | 0, n = which[at], part = much[at], skip = n && radii[n - 1] >= coarse;
        if (skip && rows[x & -2] === (y & -2) && (x & 1 || y & 1)) {
          const from = 3 * (x & -2);
          out[0] = ready[from]; out[1] = ready[from + 1]; out[2] = ready[from + 2];
          if (!plain) adjust(out, x, y);
          return;
        }
        red = green = blue = 0;
        if (part > 0) take(copies[n], x, y, part);
        if (part < 1) { if (n) take(copies[n - 1], x, y, 1 - part); else { red += out[0] * (1 - part); green += out[1] * (1 - part); blue += out[2] * (1 - part); } }
        let even = x * .7548776662 + y * .5698402910; even -= even | 0;                   // (spreads the rounding, or a smooth sky would show steps)
        out[0] = Math.min(255, red + even | 0); out[1] = Math.min(255, green + even | 0); out[2] = Math.min(255, blue + even | 0);
        if (skip && !(x & 1 || y & 1)) { ready[3 * x] = out[0]; ready[3 * x + 1] = out[1]; ready[3 * x + 2] = out[2]; rows[x] = y; }
      }
      if (!plain) adjust(out, x, y);
    };
  };

  // The same circle, with the rest more and more in the dark.
  WORN.vignette = ({ s, w, h, short, size, adjust }) => {
    const { x: spotX, y: spotY } = s.spot || { x: .5, y: .5 }, middleX = spotX * w - .5, middleY = spotY * h - .5, bright = short * FOCUS.circle * size, long = short * FOCUS.away(s.slip), strength = s.wear / 100;
    return (out, x, y) => {
      adjust(out, x, y);
      const dx = x - middleX, dy = y - middleY, away = Math.sqrt(dx * dx + dy * dy) - bright;
      if (away <= 0) return;
      const t = Math.min(1, away / long), k = 1 - strength * t * t * (3 - 2 * t);
      let even = x * .7548776662 + y * .5698402910; even -= even | 0;                     // (spreads the rounding, or a smooth sky would show steps)
      for (let c = 0; c < 3; c++) out[c] = out[c] * k + even | 0;
    };
  };

  // Black and white, with more and more black, contrast and grain outside the circle; or most inside it, and less and less outside.
  WORN.noir = ({ s, w, h, short, size, adjust }) => {
    const { x: spotX, y: spotY } = s.spot || { x: .5, y: .5 }, middleX = spotX * w - .5, middleY = spotY * h - .5, near = short * FOCUS.circle * size, long = short * FOCUS.away(s.slip), much = s.wear / 100, inside = s.side === 'inside';
    const steep = 3 + 9 * much, bend = v => 1 / (1 + Math.exp(-steep * (v - .5 - .12 * much))), low = bend(0), high = bend(1), share = Math.min(1, much * 1.5);
    const deep = Float32Array.from({ length: 257 }, (_, i) => { const v = Math.min(1, i / 255); return 255 * (v * (1 - share) + share * (bend(v ** (1 + .8 * much)) - low) / (high - low)); });
    const cell = Math.max(1, short / 650), rough = 40 * much;
    return (out, x, y) => {
      const l = .299 * out[0] + .587 * out[1] + .114 * out[2], dx = x - middleX, dy = y - middleY, away = Math.sqrt(dx * dx + dy * dy);
      const t = unit((away - near) / long), k = inside ? 1 - t * t * (3 - 2 * t) : t * t * (3 - 2 * t);
      let v = l;
      if (k) {
        const i = l | 0, dark = deep[i] + (deep[i + 1] - deep[i]) * (l - i);
        v += (dark - l) * k + grainAt(x / cell + 91, y / cell + 37) * rough * k;
      }
      let even = x * .7548776662 + y * .5698402910; even -= even | 0;                     // (spreads the rounding, or a smooth sky would show steps)
      out[0] = out[1] = out[2] = clamp(v + even | 0);
      adjust(out, x, y);
    };
  };

  const MOVING = ['moving', 'swept'];                                                     // in black and white, and in colour
  // A hard black and white (or colour) photo, taken while the camera moved: pulled in one direction, or shaken. The light is added up along the way that the
  // camera went, as on a film, so that bright parts leave trails. The contrast comes after that, and the grain last, as sharp as ever.
  function wayOf(s, seed) {                                                               // points one after the other, as shares of the shorter side: [across, down, how long there]
    const much = (s.wear / 100) ** 1.4, way = [];
    if (s.motion === 'pull') {
      const long = .4 * much, turn = s.angle * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
      for (let i = 0; i <= 1500; i++) { const t = i / 1500, along = (t - .35) * long, bend = Math.sin(t * Math.PI) * long * .02; way.push([cos * along - sin * bend, -sin * along - cos * bend, 1 - .45 * t]); }
      return way;
    }
    const random = randomiser(seed), normal = () => (random() + random() + random() + random() - 2) * 1.7, waves = [0, 1].map(() => [1, 2, 3, 5].map(n => [2 * Math.PI * n * (.6 + random() * .5), random() * 6.3, normal() / n ** 1.1]));
    for (let i = 0; i <= 3000; i++) way.push(waves.map(all => all.reduce((sum, [quick, start, far]) => sum + Math.sin(i / 3000 * quick + start) * far, 0)));
    const middle = [0, 1].map(c => way.map(at => at[c]).sort((a, b) => a - b)[1500]), wide = Math.max(...[0, 1].map(c => Math.max(...way.map(at => at[c])) - Math.min(...way.map(at => at[c]))));
    const speeds = way.map((at, i) => { const next = way[i + 1] || way[i - 1]; return Math.hypot(next[0] - at[0], next[1] - at[1]); }), usual = speeds.reduce((a, b) => a + b) / speeds.length;
    return way.map((at, i) => [(at[0] - middle[0]) / wide * .2 * much, (at[1] - middle[1]) / wide * .2 * much, 1 / (speeds[i] + .35 * usual)]);
  }
  const LIGHT = Float32Array.from({ length: 256 }, (_, v) => (v / 255) ** 2.2), lightOf = (r, g, b) => .3 * LIGHT[r] + .52 * LIGHT[g] + .18 * LIGHT[b];
  function cellsOf(way, k) {                                                               // the same way in whole pixels: [across, down, share of the time]
    const cells = new Map(), all = way.reduce((sum, at) => sum + at[2], 0);
    for (const [x, y, long] of way) {
      const dx = Math.round(x * k), dy = Math.round(y * k), key = `${dx},${dy}`, cell = cells.get(key);
      if (cell) cell[2] += long / all; else cells.set(key, [dx, dy, long / all]);
    }
    return [...cells.values()];
  }
  // The light that reaches each point of a small copy: [all of it], or [the red, the green, the blue].
  function* moved({ w: cw, h: ch, data }, way, much, coloured) {
    const cells = cellsOf(way, Math.min(cw, ch)), boost = 2.2 * Math.min(1, much * 8), reach = Math.max(...cells.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));
    while (cells.length % 4) cells.push([0, 0, 0]);
    // The picture goes on as in a mirror outside its edges.
    const pw = cw + 2 * reach, ph = ch + 2 * reach, wide = new Float32Array(pw * ph), grids = [], mirror = (i, n) => { i = (i % (2 * n) + 2 * n) % (2 * n); return i < n ? i : 2 * n - 1 - i; };
    const columns = Int32Array.from({ length: pw }, (_, x) => 4 * mirror(x - reach, cw));
    const starts = Int32Array.from(cells, ([dx, dy]) => (reach - dy) * pw + reach - dx), shares = Float32Array.from(cells, cell => cell[2]);
    for (const channel of coloured ? [0, 1, 2] : [null]) {
      const sum = new Float32Array(cw * ch);
      for (let y = 0, i = 0; y < ph; y++) {
        const row = 4 * cw * mirror(y - reach, ch);
        for (let x = 0; x < pw; x++, i++) { const j = row + columns[x], l = lightOf(data[j], data[j + 1], data[j + 2]), v = coloured ? LIGHT[data[j + channel]] : l; wide[i] = l > .45 ? v * (1 + boost * (l - .45) ** 1.5 / l) : v; }
      }
      for (let y = 0, done = 0; y < ch; y++) {
        const from = y * pw, first = y * cw;
        for (let n = 0; n < shares.length; n += 4) {                                        // (four at a time is much faster)
          const a = from + starts[n], b = from + starts[n + 1], c = from + starts[n + 2], d = from + starts[n + 3], p = shares[n], q = shares[n + 1], r = shares[n + 2], t = shares[n + 3];
          for (let x = 0; x < cw; x++) sum[first + x] += wide[a + x] * p + wide[b + x] * q + wide[c + x] * r + wide[d + x] * t;
        }
        if ((done += cw * shares.length) > 3e7) { done = 0; yield; }
      }
      grids.push(sum);
    }
    return { grids, w: cw, h: ch };
  }
  let trails = [];                                                                        // the last few, for as long as only the other controls change
  WORN.moving = function* ({ s, source, w, h, short, seed }) {
    const coloured = s.effect === 'swept', much = (s.wear / 100) ** 1.4, key = [s.effect, s.motion, s.wear, s.motion === 'pull' ? s.angle : seed, w, h].join(), way = wayOf(s, seed);
    // A long way takes much longer to add up on a large copy, and leaves less detail to be seen: a smaller copy will do.
    const across = Math.min(short, s.draft ? 320 : Math.min(1500, Math.max(coloured ? 720 : 900, 1000 * Math.cbrt((coloured ? 1.2e8 : 9e8) / (cellsOf(way, 1000).length * 1e6 * Math.max(w, h) / short)))));
    let known = trails.find(each => each.source === source && each.key === key && each.across >= across);
    if (!known) {
      const small = averaged(source, w, h, 240);
      known = { source, key, across, soft: yield* moved(small, way, much), small, trail: yield* moved(reduced(source, w, h, across), way, much, coloured) };
      if (source instanceof HTMLCanvasElement) trails = [known, ...trails].slice(0, 2);
    }
    const { trail, soft, small } = known, keep = s.slip / 100, mixed = soft.grids[0].map((v, i) => (v * (1 - keep) + lightOf(small.data[4 * i], small.data[4 * i + 1], small.data[4 * i + 2]) * keep) ** (1 / 2.2)).sort();
    const at = share => mixed[Math.floor(share * (mixed.length - 1))], low = at(.03), range = Math.max(.05, at(.99) - low), middle = Math.min(.58, Math.max(.3, (at(.52) - low) / range)) + .03 - s.brightness / 100 * .4;
    const steep = (coloured ? 10 : 12) * 2 ** (s.contrast / 50), bend = v => 1 / (1 + Math.exp(-steep * (v - middle))), black = bend(0), white = bend(1), STEPS = 4096, MOST = 1.8;
    const tone = Float32Array.from({ length: STEPS + 1 }, (_, i) => unit((bend(Math.min(1.2, Math.max(0, ((i / STEPS * MOST) ** (2 / 2.2) - low) / range))) - black) / (white - black)));      // for the square root of the light
    const cell = Math.max(1, short / 530), others = ['warmth', 'fade', 'edges', 'grain'].some(name => s[name]), finish = adjuster({ ...s, brightness: 0, contrast: 0, colour: coloured ? 100 : s.colour }, w, h);
    if (coloured) {
      // Which part of the red, green and blue goes into each, for the strength of the colours and their turn around the grey: the lightness stays.
      const turn = s.shift * Math.PI / 180, cos = Math.cos(turn) * s.colour / 100, sin = Math.sin(turn) * s.colour / 100, L = [.299, .587, .114];
      const usual = Float32Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS * MOST) ** (2 / 2.2) / range);      // the same without the contrast, for the colours
      const M = [[-.299, -.587, .886], [.143, .14, -.283], [-.701, .587, .114]].map((skew, c) => skew.map((v, i) => L[i] + cos * ((i === c ? 1 : 0) - L[i]) + sin * v)), got = [0, 0, 0], [red, green, blue] = trail.grids, { w: tw, h: th } = trail;
      return (out, x, y) => {
        let u = (x + .5) / w * tw - .5, v = (y + .5) / h * th - .5;
        u = u < 0 ? 0 : u > tw - 1 ? tw - 1 : u; v = v < 0 ? 0 : v > th - 1 ? th - 1 : v;
        const left = u | 0, top = v | 0, fx = u - left, fy = v - top, i = top * tw + left, j = left + 1 < tw ? i + 1 : i, down = top + 1 < th ? tw : 0, a = (1 - fx) * (1 - fy) * (1 - keep), b = fx * (1 - fy) * (1 - keep), c = (1 - fx) * fy * (1 - keep), d = fx * fy * (1 - keep);
        got[0] = red[i] * a + red[j] * b + red[i + down] * c + red[j + down] * d; got[1] = green[i] * a + green[j] * b + green[i + down] * c + green[j + down] * d; got[2] = blue[i] * a + blue[j] * b + blue[i + down] * c + blue[j + down] * d;
        for (let n = 0; n < 3; n++) got[n] += LIGHT[out[n]] * keep;
        const l = tone[Math.min(STEPS, Math.sqrt(.3 * got[0] + .52 * got[1] + .18 * got[2]) / MOST * STEPS) | 0];
        for (let n = 0; n < 3; n++) got[n] = usual[Math.min(STEPS, Math.sqrt(got[n]) / MOST * STEPS) | 0];
        const grey = .299 * got[0] + .587 * got[1] + .114 * got[2], share = Math.min(1.4, l / (grey + .01));      // (no colour where it is black)
        for (let n = 0; n < 3; n++) got[n] = l + (got[n] - grey) * share;
        const rough = grainAt(x / cell + 53, y / cell + 11) * 40 * (.25 + 3 * l * (1 - l));
        for (let n = 0; n < 3; n++) out[n] = clamp(255 * (M[n][0] * got[0] + M[n][1] * got[1] + M[n][2] * got[2]) + rough) | 0;                             // (whole numbers: finish looks them up in a table)
        if (others) finish(out, x, y);
      };
    }
    return (out, x, y) => {
      const light = between(trail.grids[0], trail.w, trail.h, (x + .5) / w * trail.w - .5, (y + .5) / h * trail.h - .5) * (1 - keep) + lightOf(out[0], out[1], out[2]) * keep, v = tone[Math.min(STEPS, Math.sqrt(light) / MOST * STEPS) | 0];
      out[0] = out[1] = out[2] = clamp(255 * v + grainAt(x / cell + 53, y / cell + 11) * 46 * (.25 + 3 * v * (1 - v))) | 0;
      if (others) finish(out, x, y);
    };
  };
  WORN.swept = WORN.moving;

  // Coloured glass in front of the lens. It holds back a part of the red, the green and the blue light; the camera then gives it a longer
  // exposure, which makes up for some of that.
  WORN.glass = ({ s, light, adjust }) => {
    const through = light.map(v => Math.max(.02, LIGHT[v])), most = Math.max(...through), passes = through.map(v => (v / most) ** (s.wear / 100)), longer = Math.min(2, (.3 * passes[0] + .52 * passes[1] + .18 * passes[2]) ** -.5);
    const tables = passes.map(part => Float32Array.from({ length: 256 }, (_, v) => 255 * Math.min(1, LIGHT[v] * part * longer) ** (1 / 2.2)));
    return (out, x, y) => {
      let even = x * .7548776662 + y * .5698402910; even -= even | 0;                     // (spreads the rounding, or a smooth sky would show steps)
      for (let c = 0; c < 3; c++) out[c] = Math.min(255, tables[c][out[c]] + even | 0);
      adjust(out, x, y);
    };
  };

  // Glass that is clear on one side and dark or coloured on the other. turn: where the dark side is, in degrees from the top, clockwise. The spot is
  // halfway between the two; long is the width of the strip where the one becomes the other.
  const GRAD = { least: .004, most: 1.5, bend: 1.3, long: slip => GRAD.least + GRAD.most * (slip / 100) ** GRAD.bend, slip: long => 100 * (Math.max(0, long - GRAD.least) / GRAD.most) ** (1 / GRAD.bend) };      // long: as a share of the shorter side
  WORN.grad = ({ s, w, h, short, light, adjust }) => {
    const { x: spotX, y: spotY } = s.spot || { x: .5, y: .5 }, a = s.turn * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a), long = Math.max(1, short * GRAD.long(s.slip)), from = .5 - ((spotX * w - .5) * ux + (spotY * h - .5) * uy) / long;
    const parts = light.map(v => Math.log(Math.max(.02, LIGHT[v])) * s.wear / 50 / 2.2), STEPS = 1024;      // (every doubling of the strength holds the light back once more)
    const tables = parts.map(part => Float32Array.from({ length: STEPS + 1 }, (_, i) => { const t = i / STEPS; return Math.exp(part * t * t * (3 - 2 * t)); }));
    return (out, x, y) => {
      const t = from + (x * ux + y * uy) / long;
      if (t > 0) {
        const i = t >= 1 ? STEPS : t * STEPS | 0;
        let even = x * .7548776662 + y * .5698402910; even -= even | 0;                   // (spreads the rounding, or a smooth sky would show steps)
        for (let c = 0; c < 3; c++) out[c] = out[c] * tables[c][i] + even | 0;
      }
      adjust(out, x, y);
    };
  };

  // Reads the picture from one new canvas and puts the result on another, `ctx`. Chrome on some phones filtered its own result again, more
  // strongly each time, when one canvas was used for both, or for the next picture as well.
  function* paint(ctx, source, w, h, s, seed) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const from = canvas.getContext('2d', { willReadFrequently: true });
    if (!from) throw new Error('No canvas');
    try { yield* filter(from, ctx, source, w, h, s, seed); } finally { canvas.width = canvas.height = 0; }      // gives the memory back at once, also when it is not finished
  }

  function* filter(from, ctx, source, w, h, s, seed) {
    const short = Math.min(w, h), size = s.size / 100, { effect } = s, adjust = adjuster(s, w, h), dark = rgb(s.dark), light = rgb(s.light);
    ctx.imageSmoothingQuality = from.imageSmoothingQuality = 'high';
    if (effect === 'none' && ADJUST.every(k => s[k] === PLAIN[k])) { ctx.drawImage(source, 0, 0, w, h); return; }      // nothing to do
    if (['dots', 'comic', 'solid', 'rough', 'sx70'].includes(effect)) {                  // without the finest detail, which would break up the dots and shapes
      const soft = reduced(source, w, h, effect === 'sx70' ? 620 : effect === 'solid' ? 700 - 600 * Math.sqrt(size) : 4 / (.006 + .03 * size));
      from.drawImage(soft.canvas, 0, 0, w, h);
      from.globalCompositeOperation = 'destination-in'; from.drawImage(source, 0, 0, w, h); from.globalCompositeOperation = 'source-over';      // (keeps the see-through parts)
    } else from.drawImage(source, 0, 0, w, h);

    const cell = Math.max(2, short * (.006 + .03 * size)), sharp = cell / 2.2;            // sharp: how quickly ink turns to paper at the edge of a dot
    const angle = degrees => [Math.cos(degrees * Math.PI / 180) / cell, Math.sin(degrees * Math.PI / 180) / cell];
    const [ax, ay] = angle(45), [cx, cy] = angle(15), [mx, my] = angle(75), [yx, yy] = angle(0);
    const ink = (tone, threshold) => { const v = .5 + (threshold - tone) * sharp; return v < 0 ? 0 : v > 1 ? 1 : v; };

    const job = { s, source, w, h, short, size, cell, adjust, ink, screen: angle, dots: (tone, x, y) => ink(tone, screenAt(x, y, ax, ay)),
      dark, second: rgb(s.second), light, random: randomiser(seed), seed, limit: s.draft ? (effect === 'engraved' ? 520 : 260) : PAGE };
    let special = WORN[effect] && WORN[effect](job);
    if (special && special.next) special = yield* special;                                // (a long job, in steps)
    if (special instanceof HTMLCanvasElement) {
      ctx.drawImage(special, 0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(from.canvas, 0, 0); ctx.globalCompositeOperation = 'source-over';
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
      const rows = Math.min(BAND, h - top), image = from.getImageData(0, top, w, rows), d = image.data;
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

  // The size of the result, and where the picture is in it: a frame is equally wide all around, as a percentage of the shorter side (as in
  // ../image-border), and an instant photo has a border that is wider at the bottom.
  function layout(w, h, s) {
    if (s.effect === 'border') { const b = Math.max(1, Math.round(Math.min(w, h) * s.border / 100)); return { x: b, y: b, w: w + 2 * b, h: h + 2 * b }; }
    const short = s.effect === 'sx70' && s.frame ? Math.min(w, h) : 0, side = Math.round(short * BORDER.side), top = Math.round(short * BORDER.top);
    return { x: side, y: top, w: w + 2 * side, h: h + top + Math.round(short * BORDER.bottom) };
  }

  function* stage(canvas, source, w, h, settings, seed) {                                 // one filter
    const whole = layout(w, h, settings), inside = whole.x ? document.createElement('canvas') : canvas, frame = settings.effect === 'border';
    inside.width = w; inside.height = h;
    const ctx = inside.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    yield* paint(ctx, source, w, h, frame ? { ...settings, effect: 'none' } : settings, seed);
    if (inside === canvas) return;
    canvas.width = whole.w; canvas.height = whole.h;
    const page = canvas.getContext('2d'), line = Math.min(w, h) / 500;
    if (!page) throw new Error('No canvas');
    page.fillStyle = frame ? settings.light : BORDER.colour; page.fillRect(0, 0, whole.w, whole.h);
    if (frame) page.clearRect(whole.x, whole.y, w, h);                                     // (see-through parts stay see-through)
    else { page.fillStyle = 'rgba(70, 60, 45, 0.28)'; page.fillRect(whole.x - line, whole.y - line, w + 2 * line, h + 2 * line); }      // the edge of the opening
    page.drawImage(inside, whole.x, whole.y);
    inside.width = inside.height = 0;                                                     // gives the memory back at once
  }

  // The picture with the filters that have been applied to it so far, one on top of the other. For the previews the last result is kept, so
  // that only the filter being chosen has to be drawn again.
  let applied = [], finished = new WeakMap();                                             // applied: [{ recipe, values }], a new list at every change
  const seedAt = (p, s, at) => seedOf(p, s) + at * 7907;                                  // the same filter twice has its marks in other places
  function* under(source, p, scale, layers) {
    const keep = source instanceof HTMLCanvasElement, done = keep && finished.get(source), ready = done && done.layers.length <= layers.length && done.layers.every((layer, i) => layer === layers[i]);
    let result = ready && layers.length ? done.result : source;
    for (let i = ready ? done.layers.length : 0; i < layers.length; i++) {
      const canvas = document.createElement('canvas'), before = result, first = before === source;
      yield* stage(canvas, before, first ? Math.max(1, Math.round(p.w * scale)) : before.width, first ? Math.max(1, Math.round(p.h * scale)) : before.height, ownSpot(layers[i].values, p), seedAt(p, layers[i].values, i));
      result = canvas;
      if (keep) finished.set(source, { layers: layers.slice(0, i + 1), result }); else if (!first) before.width = before.height = 0;
    }
    return result;
  }

  // For the effects around a point, every picture has its own point. spots: a Map of the pictures to theirs, { x, y } as shares of the width and height.
  const spotOf = ({ spots }, p) => spots && spots.get(p) || { x: .5, y: .5 };
  const ownSpot = (s, p) => SPOTTED.includes(s.effect) ? { ...s, spot: spotOf(s, p) } : s;
  function* draw(canvas, source, p, scale, settings) {
    const { layers = [] } = settings, from = yield* under(source, p, scale, layers), first = from === source;
    yield* stage(canvas, from, first ? Math.max(1, Math.round(p.w * scale)) : from.width, first ? Math.max(1, Math.round(p.h * scale)) : from.height, ownSpot(settings, p), seedAt(p, settings, layers.length));
    if (!first && !(source instanceof HTMLCanvasElement)) from.width = from.height = 0;
  }

  // ---------- the recipes, each shown on a small piece of the first picture ----------
  const THUMB = 108;
  let recipe = OWN, comparing = false, shown = null, thumbs = 0, choice = [];             // choice: the pictures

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
    return { item, button, canvas };
  });

  // The recipes are shown one group at a time, in this order (each has to be in one of them); "Make your own" has a place of its own above them.
  const GROUPS = {
    'Photo effects': ['Black & white', 'Noir', 'Photo filter', 'Graduated filter', 'Noir spot', 'Camera shake', 'Colour shake', 'Old photo', 'Vignette', 'Focus point'],
    Film: Object.values(FILMS).map(film => film.name),
    Print: ['Two inks', 'Screen print', 'Riso', 'Newsprint', 'Comic', 'Halftone', 'Stamp', 'Letterpress', 'Engraving', 'Misprint'],
    Darkroom: ['Scratched negative', 'Lith print', 'Gum print', 'Wet plate', 'Emulsion lift', 'Chemigram'],
    Degradation: ['Photocopy', 'Fax', 'Carbon copy', 'Worn riso', 'Tarnished'],
    Screens: ['Pixellated', 'Game Boy Camera', 'Sinclair Spectrum', 'Commodore 64', 'Old PC', 'Teletext', 'Text characters', 'Old screen', 'Bad VCR', 'Saved too often'],
    'Special effects': ['Ghost text', 'Frame', 'Photo mosaic']
  };
  const groups = Object.entries(GROUPS).map(([name, names]) => {
    const tab = document.createElement('button');
    tab.type = 'button'; tab.className = 'group'; tab.textContent = tab.dataset.name = name;
    tab.addEventListener('click', () => showGroup(name));
    $('groups').append(tab);
    return { name, tab, looks: names.map(each => buttons.find(({ item }) => item.name === each)) };
  });
  groups[Math.ceil(groups.length / 2)].tab.before(Object.assign(document.createElement('span'), { className: 'new-line' }));               // on two lines
  $('own-look').append(buttons[0].button);
  for (const { looks } of groups) for (const { button } of looks) $('looks').append(button);
  function showGroup(name) {
    for (const group of groups) {
      group.tab.setAttribute('aria-pressed', String(group.name === name));
      for (const { button } of group.looks) button.hidden = group.name !== name;
    }
  }
  showGroup('Photo effects');

  function drawThumbs() {
    const turn = ++thumbs, square = document.createElement('canvas'), [p] = choice, base = p && under(p.sample, p, p.sample.width / p.w, applied);
    square.width = square.height = THUMB;
    let i = -1;
    (function next() {                                                                    // one at a time, so that nothing has to wait for them
      if (turn !== thumbs || i >= buttons.length) return;
      if (i < 0) {                                                                        // first the picture itself, with the filters applied so far
        const step = p ? base.next() : { done: true, value: sampleScene() };
        if (step.done) {
          const source = step.value, side = Math.min(source.width, source.height);
          square.getContext('2d').drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, THUMB, THUMB);
          i = 0;
        }
        requestAnimationFrame(next);
        return;
      }
      const { item, canvas } = buttons[i++], coarse = { ...item.start, size: ['lifted', 'lith'].includes(item.start.effect) ? item.start.size : Math.min(100, item.start.size * 2.2), ...(MOVING.includes(item.start.effect) ? { wear: 32 } : {}) };       // (larger dots and less movement, to be seen at this size)
      for (const step of draw(canvas, square, { w: THUMB, h: THUMB }, 1, coarse)) void step;
      requestAnimationFrame(next);
    })();
  }

  const tool = window.BatchTool({
    settings: showing => ({ ...(comparing ? PLAIN : recipe.values), layers: comparing ? [] : applied, draft: Boolean(showing) && !settled }),
    draw,
    size: (p, settings) => { const { w, h } = [...settings.layers.map(layer => layer.values), settings].reduce((at, s) => layout(at.w, at.h, s), p); return `${w} × ${h} pixels`; },
    get shares() { return applied.length ? 'the same filters' : 'the same filter'; },
    suffix: 'filter',
    drawn: () => showMark(),
    changed: pictures => {
      choice = pictures;
      $('compare').disabled = !pictures.length;
      listApplied();
      requestAnimationFrame(showMark);
      const first = pictures.length ? pictures[0].file : null;
      if (first === shown) return;
      shown = first;
      drawThumbs();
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
      } else if (['text', 'font', 'lens', 'shape', 'apart', 'full', 'mark', 'side', 'motion', 'glass', 'frame', 'border'].includes(name)) {
        $(`${name}-row`).hidden = false;
        box.append($(`${name}-row`));
        if (name === 'mark') box.append($('mark-note'));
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
    $('inks').hidden = $('shuffle').hidden = $('text-row').hidden = $('font-row').hidden = $('lens-row').hidden = $('shape-row').hidden = $('apart-row').hidden = $('full-row').hidden = $('mark-row').hidden = $('side-row').hidden = $('motion-row').hidden = $('glass-row').hidden = $('frame-row').hidden = $('border-row').hidden = true;
    if (recipe.values.effect === 'text') fetchFont(recipe.values.font, () => { finished = new WeakMap(); tool.update(); });
    $('text').placeholder = kind === 'letters' ? 'Type here to make the picture out of your own words. Leave it empty for symbols.' : '';
    const grad = kind === 'grad';
    $('mark-label').textContent = grad ? 'Show line' : 'Show circle';
    $('mark-note').textContent = grad ? 'Click a picture to place its line.' : 'Click a picture to choose its point.';
    for (const { button, only } of glasses) button.hidden = only && !grad;
    $('glasses').classList.toggle('more', grad);
    $('swap-inks').textContent = kind === 'letters' ? 'Swap colours' : 'Swap ink and paper';
    $('customise').hidden = own;
    $('reset').textContent = own ? 'Reset everything' : 'Reset';
    $('effect-group').hidden = !own;
    // (printed in full colour, there is no ink to choose, and the strength of the colours matters)
    const full = ['shapes', 'mosaic'].includes(kind) && recipe.values.full, random = kind === 'shapes' && recipe.values.shape === 'random', shaken = MOVING.includes(kind) && recipe.values.motion === 'shake';
    const fitting = controls => [...controls.filter(name => (!random || !['angle', 'apart'].includes(name)) && (!shaken || name !== 'angle:Direction')).map(name => full && name === 'dark' ? 'colour' : name), ...(random || shaken ? ['seed'] : [])];      // (random circles are always apart)
    $('shuffle').textContent = random ? 'Shuffle the circles' : shaken ? 'Another shake' : 'Shuffle the marks';
    place($('settings'), own ? ADJUST : fitting(recipe.controls));
    if (own) place($('effect-settings'), [...[['size', SIZED], ['wear', WORN_BY], ['slip', SLIPS], ['passes', COPIES], ['leading', { text: 'Line spacing' }], ['angle', { text: 'Angle', shapes: random ? '' : 'Angle', engraved: 'Line angle', moving: shaken ? '' : 'Direction', swept: shaken ? '' : 'Direction' }], ['shift', { swept: 'Colour shift' }], ['turn', { grad: 'Angle' }]].filter(([, labels]) => labels[kind]).map(([name, labels]) => `${name}:${labels[kind]}`),
      ...(FILMS[kind]?.mix ? ['lens'] : kind === 'sx70' ? ['frame'] : kind === 'border' ? ['border'] : kind === 'shapes' ? ['shape', ...(random ? [] : ['apart']), 'full'] : kind === 'mosaic' ? ['full'] : MOVING.includes(kind) ? ['motion'] : kind === 'glass' ? ['glass'] : kind === 'grad' ? ['glass', 'mark'] : SPOTTED.includes(kind) ? [...(kind === 'noir' ? ['side'] : []), 'mark'] : []), ...(kind === 'text' ? ['font', 'text'] : kind === 'letters' ? ['text'] : []), ...(full ? ['light'] : INKS[kind] || []), ...(random || shaken || kind === 'copy' || WORN_BY[kind] && !FILMS[kind] && !['jpeg', 'mosaic', 'focus', 'vignette', 'noir', 'moving', 'swept', 'glass', 'grad', 'screen', 'text', 'lith', 'engraved', 'bright', 'muted', 'pocket', 'pc'].includes(kind) ? ['seed'] : [])]);
    $('swap-inks').hidden = inks.some(({ name, input }) => input.closest('#inks > div').hidden !== (name === 'second'));      // only for one ink and paper
    for (const { item, button } of buttons) button.setAttribute('aria-pressed', String(item === recipe));
    for (const { tab, looks } of groups) tab.classList.toggle('in-use', looks.some(({ item }) => item === recipe));
  }

  const widths = [...document.querySelectorAll('.set-width')];
  const glasses = Object.entries(GRADS).map(([name, colour]) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'glass', title: name });
    button.setAttribute('aria-label', name); button.style.setProperty('--glass', colour);
    button.addEventListener('click', () => { recipe.values.light = colour; update(); });
    $('glasses').append(button);
    return { name, colour, button, only: !(name in GLASS) };
  });

  // The filters applied so far, with a button to take the last one back; and whether there is anything to apply.
  function listApplied() {
    const { values } = recipe, names = applied.map(({ recipe: item }) => item === OWN ? 'Your own' : item.name).join(' → ');
    $('applied').hidden = !applied.length;
    if ($('applied-names').textContent !== names) $('applied-names').textContent = names;
    $('apply').disabled = !choice.length || Object.keys(PLAIN).every(k => values[k] === PLAIN[k]);
  }

  // The chosen filter stays on the pictures, and the next one comes on top of it. It is a list of filters until a picture is saved: they are
  // then applied to the full-size picture one after the other.
  function apply() {
    applied = [...applied, { recipe, values: { ...recipe.values } }];
    recipe.values = { ...recipe.start }; OWN.values = { ...OWN.start };
    choose(OWN);
    drawThumbs();
    $('looks-label').focus({ preventScroll: true });
    $('looks-label').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function takeBack() {                                                                   // the last one is the chosen filter again, as it was
    const last = applied[applied.length - 1];
    applied = applied.slice(0, -1);
    last.recipe.values = last.values;
    const group = groups.find(({ looks }) => looks.some(({ item }) => item === last.recipe));
    if (group) showGroup(group.name);
    choose(last.recipe);
    drawThumbs();
    $(applied.length ? 'take-back' : 'looks-label').focus({ preventScroll: true });
  }

  const SLOW = ['shapes', 'focus', ...MOVING, 'lifted', 'tarnished', 'chemical', 'gum', 'lith', 'plate', 'engraved', ...Object.keys(FILMS).filter(effect => !FILMS[effect].mix)];
  let settled = true, settling = 0;                                                       // these are drawn roughly at first, and well as soon as the controls are left alone
  function update() {
    const { values } = recipe;
    settled = false;
    clearTimeout(settling);
    settling = setTimeout(() => { settled = true; if (SLOW.includes(recipe.values.effect)) tool.update(); }, 180);
    for (const { name, input, output } of sliders) { const value = name === 'darkness' ? 0 - values.brightness : values[name]; input.value = value; output.textContent = value; }
    effect.value = values.effect;
    $('font').value = values.font; $('lens').value = values.lens; $('side').value = values.side; $('motion').value = values.motion;
    for (const { button, colour } of glasses) button.setAttribute('aria-pressed', String(colour === values.light));
    $('glass-name').textContent = (glasses.find(({ colour }) => colour === values.light) || { name: 'Your own colour' }).name; $('shape').value = values.shape; $('full').checked = values.full; $('apart').checked = values.apart; $('frame').checked = values.frame;
    for (const button of widths) button.setAttribute('aria-pressed', String(Number(button.dataset.width) === values.border));
    $('border-slider').value = values.border;                                             // (stops at its end for a larger width typed in the box)
    if (document.activeElement !== $('border-number')) { $('border-number').value = values.border; $('border-number').setAttribute('aria-invalid', 'false'); }
    listApplied();
    if ($('text').value !== values.text) $('text').value = values.text;
    $('reset').disabled = Object.keys(PLAIN).every(k => values[k] === recipe.start[k]);
    for (const { name, input } of inks) if (document.activeElement !== input && input.value !== values[name]) {
      input.value = values[name];
      if (input.parentElement.classList.contains('clr-field')) input.parentElement.style.color = values[name];          // the colour patch beside it
    }
    showMark();
    tool.update();
  }

  // Each recipe keeps the changes made to it, so that one can try another and come back.
  function choose(item) { recipe = item; arrange(); update(); }

  for (const { name, input } of sliders) input.addEventListener('input', () => {
    if (name === 'darkness') recipe.values.brightness = 0 - input.valueAsNumber; else recipe.values[name] = input.valueAsNumber;
    update();
  });
  effect.addEventListener('change', () => { recipe.values.effect = effect.value; if (FILMS[effect.value]) Object.assign(recipe.values, { wear: 100, slip: 50 }); if (effect.value === 'glass' || effect.value === 'grad') recipe.values.light = effect.value === 'glass' ? GLASS.Orange : GRADS['Neutral grey']; arrange(); update(); });
  $('swap-inks').addEventListener('click', () => { const { values } = recipe; [values.dark, values.light] = [values.light, values.dark]; update(); });
  $('side').addEventListener('change', () => { recipe.values.side = $('side').value; update(); });
  $('motion').addEventListener('change', () => { recipe.values.motion = $('motion').value; arrange(); update(); });
  $('lens').addEventListener('change', () => { recipe.values.lens = $('lens').value; update(); });
  $('shape').addEventListener('change', () => { recipe.values.shape = $('shape').value; arrange(); update(); });
  $('apart').addEventListener('change', () => { recipe.values.apart = $('apart').checked; update(); });
  $('full').addEventListener('change', () => { recipe.values.full = $('full').checked; arrange(); update(); });
  $('frame').addEventListener('change', () => { recipe.values.frame = $('frame').checked; update(); });
  $('apply').addEventListener('click', apply);
  $('take-back').addEventListener('click', takeBack);
  const setBorder = value => {
    const ok = value >= .1 && value <= 100;                                               // (false for an empty box as well)
    if (ok) { recipe.values.border = value; update(); }
    $('border-number').setAttribute('aria-invalid', String(!ok));
  };
  for (const button of widths) button.addEventListener('click', () => setBorder(Number(button.dataset.width)));
  $('border-slider').addEventListener('input', () => setBorder($('border-slider').valueAsNumber));
  $('border-number').addEventListener('input', () => setBorder($('border-number').valueAsNumber));
  $('border-number').addEventListener('change', () => { $('border-number').value = recipe.values.border; $('border-number').setAttribute('aria-invalid', 'false'); });      // back to the last good width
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

  // ---------- the point of an effect around a point: a circle over the large preview ----------
  const mark = $('focus-mark'), ring = mark.querySelector('.ring'), dot = mark.querySelector('.dot'), knob = mark.querySelector('.knob'), band = mark.querySelector('.band'), turner = mark.querySelector('.turner'), grader = mark.querySelector('.grader');
  let lead = 1;                                                                           // the side of the point on which the line has the handle that turns it
  function showMark() {
    const { values } = recipe, view = tool.shown, on = SPOTTED.includes(values.effect) && !comparing;
    $('mark-note').hidden = !(on && choice.length > 1 && !view);
    mark.hidden = !(on && view && view.canvas.offsetWidth);
    if (mark.hidden) return;
    const { canvas, p } = view, box = canvas.parentElement === $('dropzone') ? $('image-panel') : canvas.parentElement;
    if (mark.parentElement !== box) box.insertBefore(mark, canvas.parentElement === box ? canvas.nextSibling : $('dropzone').nextSibling);
    const w = canvas.offsetWidth, h = canvas.offsetHeight, { x, y } = spotOf(values, p), r = values.size / 100 * FOCUS.circle * Math.min(w, h);
    const grad = values.effect === 'grad';
    ring.hidden = grad; band.hidden = turner.hidden = grader.hidden = !grad;
    dot.setAttribute('aria-label', grad ? 'The middle of the graduation. The arrow keys move it.' : 'The middle of the circle. The arrow keys move it.');
    Object.assign(mark.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${w}px`, height: `${h}px` });
    Object.assign(ring.style, { left: `${x * w - r}px`, top: `${y * h - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
    Object.assign(dot.style, { left: `${x * w}px`, top: `${y * h}px` });
    mark.classList.toggle('unseen', !$('mark').checked);
    if (grad) { knob.hidden = true; showLine(x * w, y * h, w, h); return; }
    // The knob is on the circle, in the first of these directions where it is inside the picture and clear of the point.
    const at = [45, 135, 225, 315, 90, 270, 0, 180].map(angle => ({ angle, u: x * w + r * Math.cos(angle * Math.PI / 180), v: y * h + r * Math.sin(angle * Math.PI / 180) })).find(({ u, v }) => u > 6 && v > 6 && u < w - 6 && v < h - 6);
    knob.hidden = !at || r < 24;
    if (at) { knob.style.left = `${at.u}px`; knob.style.top = `${at.v}px`; knob.classList.toggle('other', at.angle % 180 > 90); }
  }
  // The graduated filter: a line through the point, a dashed one where the graduation begins and another where it ends, a handle on the line
  // to turn it, and on the other side of the point one on a dashed line, to bring them closer together or further apart.
  const waysOf = () => { const a = recipe.values.turn * Math.PI / 180; return { ax: Math.cos(a), ay: Math.sin(a), ux: Math.sin(a), uy: -Math.cos(a) }; };      // along the line; and to the dark side
  function showLine(x, y, w, h) {
    const { ax, ay, ux, uy } = waysOf(), short = Math.min(w, h), half = GRAD.long(recipe.values.slip) * short / 2, far = 2 * (w + h), inside = (u, v) => u > 10 && v > 10 && u < w - 10 && v < h - 10;
    Object.assign(band.style, { left: `${x - far / 2}px`, top: `${y - half}px`, width: `${far}px`, height: `${2 * half}px`, transform: `rotate(${recipe.values.turn}deg)` });
    const reach = Math.max(52, short * .3), reaches = [reach, Math.max(46, reach * .7)];
    if (!dragged || !dragged.turn) lead = [lead, -lead].find(side => reaches.some(r => inside(x + ax * side * r, y + ay * side * r))) || lead;
    const r = reaches.find(r => inside(x + ax * lead * r, y + ay * lead * r)) || reaches[1];
    Object.assign(turner.style, { left: `${x + ax * lead * r}px`, top: `${y + ay * lead * r}px`, transform: `rotate(${recipe.values.turn}deg)` });
    // the other one: as far out as the picture goes, on the side with more room
    let best = { out: -9 };
    for (const along of [-lead * reach, -lead * reaches[1], lead * (r + 46), 0]) for (const side of [1, -1]) for (let out = half; out >= 0; out -= Math.max(1, half / 40)) {
      const u = x + ax * along + ux * side * out, v = y + ay * along + uy * side * out;
      if (inside(u, v) && (along || out > 46)) { if (out > best.out + 4) best = { out, u, v, side }; break; }
    }
    grader.hidden = best.out < 0;
    if (best.out >= 0) { Object.assign(grader.style, { left: `${best.u}px`, top: `${best.v}px`, transform: `rotate(${recipe.values.turn}deg)` }); grader.side = best.side; }
  }
  function putTurn(degrees) { recipe.values.turn = (Math.round(degrees) % 360 + 540) % 360 - 180; update(); }
  function putSlip(value) { recipe.values.slip = within(Math.round(value), 0, 100); update(); }
  const within = (v, least, most) => Math.min(most, Math.max(least, v));
  function putSpot(x, y) {
    const { p } = tool.shown;
    recipe.values.spots = new Map(recipe.values.spots || []).set(p, { x: within(x, 0, 1), y: within(y, 0, 1) });
    update();
  }
  function putSize(value) { recipe.values.size = within(Math.round(value), 1, 100); update(); }
  let dragged = null, tapped = false;                                                     // dragged: what follows the pointer
  const placeOf = e => { const box = mark.getBoundingClientRect(); return { u: e.clientX - box.left, v: e.clientY - box.top, w: box.width, h: box.height }; };
  const follow = e => {
    const { u, v, w, h } = placeOf(e);
    if (dragged.turn) {
      const { x, y } = spotOf(recipe.values, tool.shown.p), to = Math.atan2(v - y * h, u - x * w) * 180 / Math.PI + dragged.off, straight = Math.round(to / 90) * 90;
      if (Math.hypot(u - x * w, v - y * h) > 8) putTurn(Math.abs(to - straight) < 2 ? straight : to);      // (level and upright are easy to find)
    } else if (dragged.grade) {
      const { x, y } = spotOf(recipe.values, tool.shown.p), { ux, uy } = waysOf();
      putSlip(GRAD.slip(2 * (((u - x * w) * ux + (v - y * h) * uy) * dragged.grade + dragged.off) / Math.min(w, h)));
    } else if (dragged.size) { const { x, y } = spotOf(recipe.values, tool.shown.p); putSize((Math.hypot(u - x * w, v - y * h) + dragged.off) / Math.min(w, h) / FOCUS.circle * 100); }
    else putSpot((u - dragged.du) / w, (v - dragged.dv) / h);
  };
  mark.addEventListener('pointerdown', e => {
    if (e.button || dragged) return;
    if (recipe.values.effect === 'grad') { grip(e); return; }
    const { u, v, w, h } = placeOf(e), { x, y } = spotOf(recipe.values, tool.shown.p), r = recipe.values.size / 100 * FOCUS.circle * Math.min(w, h), away = Math.hypot(u - x * w, v - y * h), seen = $('mark').checked;
    const size = seen && (e.target === knob || e.pointerType === 'mouse' && e.target !== dot && Math.abs(away - r) < 7), point = seen && e.target === dot;
    tapped = !size && !point && e.pointerType !== 'mouse';                                 // a finger beside them may be about to scroll: wait for the click
    if (tapped) return;
    e.preventDefault();
    dragged = size ? { size, off: r - away } : { du: point ? u - x * w : 0, dv: point ? v - y * h : 0 };
    mark.setPointerCapture(e.pointerId);
    if (seen) (size ? knob : dot).focus({ preventScroll: true });
    if (!size && !point) follow(e);
  });
  function grip(e) {
    const { u, v, w, h } = placeOf(e), { x, y } = spotOf(recipe.values, tool.shown.p), du = u - x * w, dv = v - y * h, { ux, uy } = waysOf(), seen = $('mark').checked, half = GRAD.long(recipe.values.slip) * Math.min(w, h) / 2;
    const off = du * ux + dv * uy, mouse = e.pointerType === 'mouse', at = seen && [turner, grader, dot].find(b => b === e.target);      // off: how far from the line
    if (at === turner) dragged = { turn: true, off: recipe.values.turn - Math.atan2(dv, du) * 180 / Math.PI };
    else if (at === grader) dragged = { grade: grader.side, off: half - off * grader.side };
    else if (at === dot || seen && mouse && Math.abs(off) < 7) dragged = { du, dv };
    else if (seen && mouse && Math.abs(Math.abs(off) - half) < 7) dragged = { grade: Math.sign(off), off: half - Math.abs(off) };
    else if (mouse) dragged = { du: 0, dv: 0 };
    tapped = !dragged;                                                                    // (a finger beside them may be about to scroll)
    if (tapped) return;
    e.preventDefault();
    mark.setPointerCapture(e.pointerId);
    if (seen) (dragged.turn ? turner : dragged.grade ? grader : dot).focus({ preventScroll: true });
    if (dragged.du === 0) follow(e);
  }
  mark.addEventListener('pointermove', e => { if (dragged) follow(e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) mark.addEventListener(type, () => { dragged = null; });
  mark.addEventListener('click', e => { if (!tapped) return; tapped = false; const { u, v, w, h } = placeOf(e); putSpot(u / w, v / h); });
  mark.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const { x, y } = spotOf(recipe.values, tool.shown.p), far = e.shiftKey ? 5 : 1;
    if (e.target === turner) putTurn(recipe.values.turn + (step[0] + step[1]) * far); else if (e.target === grader) putSlip(recipe.values.slip + (step[0] - step[1]) * far);
    else if (e.target === knob) putSize(recipe.values.size + (step[0] - step[1]) * far); else putSpot(x + step[0] * far / 100, y + step[1] * far / 100);
  });
  $('mark').addEventListener('change', showMark);
  for (const canvas of [$('preview'), $('zoom-canvas')]) new ResizeObserver(showMark).observe(canvas);
  new ResizeObserver(showMark).observe($('image-panel'));

  const compare = $('compare'), hold = on => { if (comparing !== on) { comparing = on; compare.setAttribute('aria-pressed', String(on)); showMark(); tool.update(); } };
  compare.addEventListener('pointerdown', () => hold(true));
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => hold(false));
  compare.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
  compare.addEventListener('keyup', () => hold(false));
  compare.addEventListener('blur', () => hold(false));
  compare.addEventListener('contextmenu', e => e.preventDefault());                       // a long press on a phone

  drawThumbs();
  choose(OWN);
})();
