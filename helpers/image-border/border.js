/* Image border: adds an equal border around one picture, or around several at once. The border goes outside the picture, so nothing is
   cropped. The pictures themselves (choosing, showing, saving) are handled by ../shared/batch-tool.js. */
(function () {
  'use strict';
  // The width of the border is a percentage of the picture's shorter side, so that it looks the same whatever the resolution.
  // The buttons (data-width in the page) are starting points; the slider and the number box set any other width.
  const MIN = .1, MAX = 100;

  const $ = id => document.getElementById(id);
  const slider = $('width-slider'), number = $('width-number'), widthButtons = [...document.querySelectorAll('.set-width')], colourInput = $('border-colour');
  let width = 5, colour = '#ffffff';

  const borderOf = (p, percent) => Math.max(1, Math.round(Math.min(p.w, p.h) * percent / 100));

  // Only the border is painted: see-through parts of a PNG stay see-through.
  function draw(canvas, source, p, scale, settings) {
    const b = Math.max(1, Math.round(borderOf(p, settings.width) * scale));
    const w = Math.max(1, Math.round(p.w * scale)), h = Math.max(1, Math.round(p.h * scale));
    canvas.width = w + 2 * b; canvas.height = h + 2 * b;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = settings.colour;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.clearRect(b, b, w, h);
    ctx.drawImage(source, b, b, w, h);
  }

  const tool = window.BatchTool({
    settings: () => ({ width, colour }),
    draw,
    size: (p, settings) => { const b = borderOf(p, settings.width); return `${p.w + 2 * b} × ${p.h + 2 * b} pixels, with a border of ${b}`; },
    shares: 'the same border',
    suffix: 'border'
  });

  function update() {
    for (const button of widthButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.width) === width));
    slider.value = width;                                  // (stops at its end for a larger width typed in the box)
    if (document.activeElement !== number) number.value = width;
    tool.update();
  }

  const setWidth = value => {
    const ok = value >= MIN && value <= MAX;               // (false for an empty box as well)
    number.setAttribute('aria-invalid', String(!ok));
    if (ok) { width = value; update(); }
  };
  for (const button of widthButtons) button.addEventListener('click', () => setWidth(Number(button.dataset.width)));
  slider.addEventListener('input', () => setWidth(slider.valueAsNumber));
  number.addEventListener('input', () => setWidth(number.valueAsNumber));
  number.addEventListener('change', () => { number.value = width; number.setAttribute('aria-invalid', 'false'); });      // back to the last good width
  window.Coloris({ el: '#border-colour', alpha: false, format: 'hex', closeButton: true, themeMode: 'light', swatches: ['#ffffff', '#f4efe6', '#000000', '#b3241c', '#e5bd5b'] });
  const setColour = () => { if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colourInput.value.trim())) { colour = colourInput.value.trim(); update(); } };
  colourInput.addEventListener('input', setColour);
  colourInput.addEventListener('change', () => { setColour(); colourInput.value = colour; });
  update();
})();
