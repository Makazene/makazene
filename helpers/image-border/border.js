/* Image border: adds an equal border around one picture, or around several at once. The border goes outside the picture, so nothing is
   cropped. One picture is shown large and saved by itself; several are shown as a grid, share the same border, and are
   saved in a ZIP; a click on one of them shows it large in front of the others. */
(function () {
  'use strict';
  // The width of the border is a percentage of the picture's shorter side, so that it looks the same whatever the resolution.
  // The buttons (data-width in the page) are starting points; the slider and the number box set any other width.
  const MIN = .1, MAX = 100;
  const LARGE = 1600, SMALL = 600;                         // the longest side, in pixels, of the preview of one picture and of each of several
  const FORMATS = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };      // any other kind is saved as PNG

  const $ = id => document.getElementById(id);
  const panel = $('image-panel'), dropzone = $('dropzone'), preview = $('preview'), label = $('dropzone-label'), batch = $('batch');
  const replaceInput = $('file-input'), addInput = $('add-input'), chooseButton = $('choose-image'), addButton = $('add-images');
  const zoomLayer = $('zoom'), zoomCanvas = $('zoom-canvas'), zoomClose = $('zoom-close');
  const slider = $('width-slider'), number = $('width-number'), widthButtons = [...document.querySelectorAll('.set-width')];
  const colourInput = $('border-colour'), download = $('download'), note = $('size-note');

  let pictures = [];                                       // { file, name, w, h, type, sample: a smaller copy for the preview, card, canvas }
  let zoomed = null;                                       // the picture shown large in front of the others: { p, sample }
  let width = 5, colour = '#ffffff', saving = false, queue = Promise.resolve(), drawing = 0;

  // ---------- the border ----------
  const borderOf = (p, percent) => Math.max(1, Math.round(Math.min(p.w, p.h) * percent / 100));

  // Draws `source` (the picture, or its smaller copy) with its border. Only the border is painted: see-through parts of a PNG stay see-through.
  function draw(canvas, source, p, scale, percent, fill) {
    const b = Math.max(1, Math.round(borderOf(p, percent) * scale));
    const w = Math.max(1, Math.round(p.w * scale)), h = Math.max(1, Math.round(p.h * scale));
    canvas.width = w + 2 * b; canvas.height = h + 2 * b;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.clearRect(b, b, w, h);
    ctx.drawImage(source, b, b, w, h);
  }

  // ---------- reading pictures ----------
  function open(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), image = new Image();
      image.onload = () => { if (image.naturalWidth && image.naturalHeight) resolve({ image, close: () => URL.revokeObjectURL(url) }); else { URL.revokeObjectURL(url); reject(new Error('No size')); } };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not readable')); };
      image.src = url;
    });
  }

  function sampleOf(image, longest) {
    const scale = Math.min(1, longest / Math.max(image.naturalWidth, image.naturalHeight)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  async function read(file, longest) {
    if (!file.type.startsWith('image/')) throw new Error('Not an image');
    const { image, close } = await open(file);
    try {
      return { file, name: file.name.replace(/\.[^.]*$/, '') || 'image', w: image.naturalWidth, h: image.naturalHeight, type: FORMATS[file.type] ? file.type : 'image/png', sample: sampleOf(image, longest) };
    } finally { close(); }
  }

  // Adds the files to the pictures, or puts them in place of the pictures that are there (which stay if none of the new ones can be opened).
  function load(list, replace) {
    const files = [...list];
    if (!files.length) return;
    queue = queue.then(async () => {
      const bad = [];
      let done = 0, first = replace;
      const longest = files.length + (replace ? 0 : pictures.length) > 1 ? SMALL : LARGE;
      for (const file of files) {
        if (files.length > 1) note.textContent = `Opening ${++done} of ${files.length}…`;
        try {
          const p = await read(file, longest);
          if (first) { pictures = []; first = false; }
          pictures.push(p);
          if (files.length === 1 || done % 5 === 0) show();
        } catch (error) { bad.push(file.name); }
      }
      show();
      if (bad.length === 1) window.showErrorModal(`“${bad[0]}” could not be opened. Please choose PNG, JPEG or WebP images.`);
      else if (bad.length) window.showErrorModal(`${bad.length} files could not be opened. Please choose PNG, JPEG or WebP images.\n\n${bad.slice(0, 8).join('\n')}${bad.length > 8 ? '\n…' : ''}`);
    }).catch(error => { console.error(error); window.showErrorModal('The images could not be opened.'); });
  }

  // ---------- showing them ----------
  function makeCard(p) {
    const card = document.createElement('li'), remove = document.createElement('button'), name = document.createElement('span'), frame = document.createElement('div');
    p.canvas = document.createElement('canvas');
    p.canvas.setAttribute('role', 'button'); p.canvas.setAttribute('aria-label', `Enlarge ${p.file.name}`); p.canvas.tabIndex = 0;
    p.canvas.addEventListener('click', () => enlarge(p));
    p.canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enlarge(p); } });
    remove.type = 'button'; remove.className = 'remove'; remove.textContent = '×'; remove.title = 'Remove'; remove.setAttribute('aria-label', `Remove ${p.file.name}`);
    remove.addEventListener('click', () => {
      const at = pictures.indexOf(p);
      pictures = pictures.filter(other => other !== p);
      show();
      const next = pictures[Math.min(at, pictures.length - 1)];
      (pictures.length > 1 ? next.card.querySelector('.remove') : dropzone).focus();
    });
    name.className = 'name'; name.textContent = p.file.name;
    frame.className = 'frame'; frame.append(p.canvas, remove);
    card.append(frame, name);
    p.card = card;
  }

  // The large preview of a picture that is left alone after being one of several was made small: make it again.
  function sharpen(p) {
    if (Math.max(p.sample.width, p.sample.height) >= Math.min(LARGE, Math.max(p.w, p.h)) || p.sharpening) return;
    p.sharpening = true;
    open(p.file).then(({ image, close }) => { p.sample = sampleOf(image, LARGE); close(); update(); }).catch(() => {});
  }

  // ---------- one of several, shown large ----------
  function enlarge(p) {
    const view = zoomed = { p, sample: p.sample };         // the small copy at once, a sharp one as soon as it is ready
    zoomCanvas.setAttribute('aria-label', p.file.name);
    zoomLayer.hidden = false; batch.inert = true;
    update();
    zoomClose.focus();
    open(p.file).then(({ image, close }) => { if (zoomed === view) { view.sample = sampleOf(image, LARGE); update(); } close(); }).catch(() => {});
  }

  function shrink() {
    if (!zoomed) return;
    const { p } = zoomed;
    zoomed = null; zoomLayer.hidden = true; batch.inert = false;
    zoomCanvas.width = zoomCanvas.height = 0;
    if (p.canvas.isConnected) p.canvas.focus();
  }

  function show() {
    if (zoomed && (pictures.length < 2 || !pictures.includes(zoomed.p))) shrink();
    const several = pictures.length > 1;
    dropzone.hidden = several; batch.hidden = !several;
    preview.hidden = pictures.length !== 1; label.hidden = pictures.length > 0;
    chooseButton.textContent = several ? 'Replace all images…' : pictures.length ? 'Replace image…' : 'Choose images…';
    addButton.hidden = !pictures.length;
    if (several) {
      for (const p of pictures) if (!p.card) makeCard(p);
      batch.replaceChildren(...pictures.map(p => p.card));
    } else {
      batch.replaceChildren();
      if (pictures.length) sharpen(pictures[0]);
    }
    update();
  }

  function update() {
    for (const button of widthButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.width) === width));
    slider.value = width;                                  // (stops at its end for a larger width typed in the box)
    if (document.activeElement !== number) number.value = width;
    if (!drawing) drawing = requestAnimationFrame(() => {  // once a frame at most, however fast the slider moves
      drawing = 0;
      for (const p of pictures) draw(pictures.length > 1 ? p.canvas : preview, p.sample, p, p.sample.width / p.w, width, colour);
      if (zoomed) draw(zoomCanvas, zoomed.sample, zoomed.p, zoomed.sample.width / zoomed.p.w, width, colour);
    });
    if (saving) return;
    download.disabled = !pictures.length;
    download.textContent = pictures.length > 1 ? `Download ${pictures.length} images (ZIP)` : 'Download image';
    if (pictures.length === 1) {
      const p = pictures[0], b = borderOf(p, width);
      note.textContent = `${p.w + 2 * b} × ${p.h + 2 * b} pixels, with a border of ${b}`;
    } else note.textContent = pictures.length ? `${pictures.length} images, all with the same border` : '';
  }

  // ---------- saving ----------
  async function render(p, percent, fill) {
    const { image, close } = await open(p.file);
    try {
      const canvas = document.createElement('canvas');
      draw(canvas, image, p, 1, percent, fill);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, p.type, .95));
      canvas.width = canvas.height = 0;                    // gives the memory back at once
      if (!blob) throw new Error('No image');
      return { blob, extension: FORMATS[blob.type] || 'png' };                            // a browser that cannot write WebP gives a PNG
    } finally { close(); }
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // A ZIP file without compression (pictures are compressed already). entries: [{ name, blob, crc }]
  function zip(entries) {
    const now = new Date(), parts = [], directory = [];
    const time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = Math.max(0, now.getFullYear() - 1980) << 9 | now.getMonth() + 1 << 5 | now.getDate();
    // fields: [size in bytes, value], little-endian
    const record = fields => {
      const view = new DataView(new ArrayBuffer(fields.reduce((sum, [size]) => sum + size, 0)));
      let at = 0;
      for (const [size, value] of fields) { if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true); at += size; }
      return view.buffer;
    };
    let offset = 0, directorySize = 0;
    for (const { name, blob, crc } of entries) {
      const text = new TextEncoder().encode(name);
      const common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, blob.size], [4, blob.size], [2, text.length], [2, 0]];      // 0x0800: the name is UTF-8
      parts.push(record([[4, 0x04034b50], ...common]), text, blob);
      directory.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), text);
      offset += 30 + text.length + blob.size; directorySize += 46 + text.length;
      if (offset + directorySize > 0xFFFFFFFF) throw new Error('Too large for a ZIP file');
    }
    const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, directorySize], [4, offset], [2, 0]]);
    return new Blob([...parts, ...directory, end], { type: 'application/zip' });
  }

  function give(blob, name) {
    const link = document.createElement('a'), url = URL.createObjectURL(blob);
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function save() {
    if (!pictures.length || saving) return;
    const list = [...pictures], percent = width, fill = colour;                           // as they are now, whatever is changed meanwhile
    let current = '';
    saving = true; download.disabled = true;
    try {
      if (list.length === 1) {
        const { blob, extension } = await render(list[0], percent, fill);
        give(blob, `${list[0].name}-border.${extension}`);
      } else {
        const entries = [], used = new Set();
        for (const p of list) {
          current = p.file.name;
          note.textContent = `Making ${entries.length + 1} of ${list.length}…`;
          const { blob, extension } = await render(p, percent, fill);
          let name = `${p.name}-border.${extension}`;
          for (let n = 2; used.has(name.toLowerCase()); n++) name = `${p.name}-border-${n}.${extension}`;      // two pictures with the same name
          used.add(name.toLowerCase());
          entries.push({ name, blob, crc: crc32(new Uint8Array(await blob.arrayBuffer())) });
        }
        current = '';
        give(zip(entries), 'images-border.zip');
      }
    } catch (error) {
      console.error(error);
      window.showErrorModal(current ? `“${current}” could not be saved, so nothing was downloaded. It may be too large for this browser. Remove it and try again.`
        : list.length > 1 ? 'The ZIP file could not be made. Please try with fewer images.' : 'The image could not be saved. It may be too large for this browser.');
    } finally {
      saving = false;
      update();
    }
  }

  // ---------- choosing or dropping images ----------
  const choose = () => replaceInput.click();
  chooseButton.addEventListener('click', choose);
  addButton.addEventListener('click', () => addInput.click());
  dropzone.addEventListener('click', choose);
  dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
  replaceInput.addEventListener('change', () => { load(replaceInput.files, true); replaceInput.value = ''; });      // cleared, so that the same file can be chosen again
  addInput.addEventListener('change', () => { load(addInput.files, false); addInput.value = ''; });
  document.addEventListener('dragover', e => { e.preventDefault(); panel.classList.add('dragover'); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) panel.classList.remove('dragover'); });
  document.addEventListener('drop', e => { e.preventDefault(); panel.classList.remove('dragover'); load(e.dataTransfer.files, false); });

  zoomClose.addEventListener('click', shrink);
  zoomLayer.addEventListener('click', e => { if (e.target === zoomLayer) shrink(); });      // a click beside the picture
  document.addEventListener('keydown', e => {              // Q (or Escape) closes the large picture, also while a colour or a width is being typed
    if (!zoomed || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('#makazene-error-modal')) return;
    const picker = document.getElementById('clr-picker');
    if (e.key.toLowerCase() === 'q' || e.key === 'Escape' && !(picker && picker.classList.contains('clr-open'))) { e.preventDefault(); shrink(); }
  }, true);                                                // (before the colour picker, which closes itself on Escape, hears of it)

  // ---------- the controls ----------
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
  show();
})();
