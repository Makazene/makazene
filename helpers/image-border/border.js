/* Image border: adds an equal border around a picture. The border goes outside the picture, so nothing is cropped. */
(function () {
  'use strict';
  // The width of the border is a percentage of the picture's shorter side, so that it looks the same whatever the resolution.
  // The buttons (data-width in the page) are starting points; the slider and the number box set any other width.
  const MIN = .1, MAX = 100;
  const PREVIEW = 1600;                                    // the longest side of the preview, in pixels
  const FORMATS = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };      // any other kind is saved as PNG

  const $ = id => document.getElementById(id);
  const dropzone = $('dropzone'), preview = $('preview'), label = $('dropzone-label'), fileInput = $('file-input');
  const colourInput = $('border-colour'), download = $('download'), note = $('size-note');
  const slider = $('width-slider'), number = $('width-number');
  const widthButtons = [...document.querySelectorAll('.set-width')];

  let picture = null;                                      // { image, w, h, name, type }
  let width = 5, colour = '#ffffff', latest = 0;

  const borderOf = p => Math.max(1, Math.round(Math.min(p.w, p.h) * width / 100));

  // Draws the picture and its border; scale 1 is the full size. Only the border is painted: see-through parts of a PNG stay see-through.
  function draw(canvas, scale) {
    const b = Math.max(1, Math.round(borderOf(picture) * scale));
    const w = Math.max(1, Math.round(picture.w * scale)), h = Math.max(1, Math.round(picture.h * scale));
    canvas.width = w + 2 * b; canvas.height = h + 2 * b;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.clearRect(b, b, w, h);
    ctx.drawImage(picture.image, b, b, w, h);
  }

  function update() {
    for (const button of widthButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.width) === width));
    slider.value = width;                                  // (stops at its end for a larger width typed in the box)
    if (document.activeElement !== number) number.value = width;
    download.disabled = !picture;
    if (!picture) return;
    draw(preview, Math.min(1, PREVIEW / Math.max(picture.w, picture.h)));
    const b = borderOf(picture);
    note.textContent = `${picture.w + 2 * b} × ${picture.h + 2 * b} pixels, with a border of ${b}`;
  }

  function load(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { window.showErrorModal('Please choose an image file (PNG, JPEG or WebP).'); return; }
    const turn = ++latest, url = URL.createObjectURL(file), image = new Image();
    const failed = () => window.showErrorModal('This image could not be opened. Please try a PNG, JPEG or WebP file.');
    image.onload = () => {
      if (turn !== latest) { URL.revokeObjectURL(url); return; }                          // another image was chosen meanwhile
      if (!image.naturalWidth || !image.naturalHeight) { URL.revokeObjectURL(url); failed(); return; }
      if (picture) URL.revokeObjectURL(picture.image.src);
      picture = { image, w: image.naturalWidth, h: image.naturalHeight, name: file.name.replace(/\.[^.]*$/, '') || 'image', type: FORMATS[file.type] ? file.type : 'image/png' };
      preview.hidden = false; label.hidden = true;
      update();
    };
    image.onerror = () => { URL.revokeObjectURL(url); if (turn === latest) failed(); };
    image.src = url;
  }

  async function save() {
    if (!picture) return;
    const { name, type } = picture;
    download.disabled = true;
    try {
      const canvas = document.createElement('canvas');
      draw(canvas, 1);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, type, .95));
      if (!blob) throw new Error('No image');
      const link = document.createElement('a'), url = URL.createObjectURL(blob);
      link.href = url;
      link.download = `${name}-border.${FORMATS[blob.type] || 'png'}`;                    // a browser that cannot write WebP gives a PNG
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) {
      console.error(error);
      window.showErrorModal('The image could not be saved. It may be too large for this browser.');
    } finally {
      download.disabled = false;
    }
  }

  // ---------- choosing or dropping an image ----------
  const choose = () => fileInput.click();
  $('choose-image').addEventListener('click', choose);
  dropzone.addEventListener('click', choose);
  dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
  fileInput.addEventListener('change', () => { load(fileInput.files[0]); fileInput.value = ''; });      // cleared, so that the same file can be chosen again
  document.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) dropzone.classList.remove('dragover'); });
  document.addEventListener('drop', e => { e.preventDefault(); dropzone.classList.remove('dragover'); load(e.dataTransfer.files[0]); });

  // ---------- the border ----------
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
  download.addEventListener('click', save);
  update();
})();
