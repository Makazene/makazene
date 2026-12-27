/* The part that the helper tools for one or more pictures share (image border, image filters): choosing and dropping pictures, the large
   preview of one picture or the grid of several, enlarging one of the grid, and saving one picture by itself or several in a ZIP.

   A tool calls BatchTool({ ... }) with
     settings(preview)                         a copy of its settings as they are now; preview: for the screen, not for a file. With `draft: true` in
                                              them, a preview is finished even when the settings have changed in the meantime
     draw(canvas, source, p, scale, settings)  sizes the canvas and draws the result; source is the picture or a smaller copy of it, scale how
                                               much smaller. It may be a generator that yields now and then, so that a long job does not freeze the page.
     size(p, settings)                         the text under the button for one picture
     shares                                    what several pictures have in common, e.g. 'the same border'
     suffix                                    added to the names of the files
     changed(pictures)                         (optional) called when pictures are added or removed
   and gets { update } back, to call after its settings have changed. The page has the elements named below. */
window.BatchTool = function (tool) {
  'use strict';
  const LARGE = 1600, SMALL = 600;                         // the longest side, in pixels, of the preview of one picture and of each of several
  const FORMATS = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };      // any other kind is saved as PNG

  const $ = id => document.getElementById(id);
  const panel = $('image-panel'), dropzone = $('dropzone'), preview = $('preview'), label = $('dropzone-label'), batch = $('batch');
  const zoomLayer = $('zoom'), zoomCanvas = $('zoom-canvas'), zoomClose = $('zoom-close');
  const replaceInput = $('file-input'), addInput = $('add-input'), chooseButton = $('choose-image'), addButton = $('add-images');
  const download = $('download'), note = $('size-note');

  let pictures = [];                                       // { file, name, w, h, type, sample: a smaller copy for the preview, card, canvas }
  let zoomed = null;                                       // the picture shown large in front of the others: { p, sample }
  let saving = false, queue = Promise.resolve(), drawing = 0, waiting = [];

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
    if (tool.drawn) tool.drawn();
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
    if (tool.changed) tool.changed(pictures);
    update();
  }

  // Draws the previews again: the large one first, then the others, as far as there is time in each frame, so the controls stay quick.
  // A picture is drawn out of sight and shown when it is finished, each on a new canvas: one that is used again kept its old picture on some phones.
  let current = null;                                                                     // the picture being drawn
  function drop() {                                                                       // gives the memory back at once
    if (current.job && current.job.return) current.job.return();
    current.canvas.width = current.canvas.height = 0;
    current = null;
  }

  function redraw() {
    drawing = 0;
    const start = performance.now();
    do {
      if (!current) {
        const next = waiting.shift();
        if (!next) return;
        const settings = tool.settings(true);
        const canvas = document.createElement('canvas');
        current = { next, canvas, draft: settings.draft, job: tool.draw(canvas, next.sample, next.p, next.sample.width / next.p.w, settings) };
      }
      if (current.job && current.job.next && !current.job.next().done) continue;
      const { canvas } = current.next, done = current.canvas;
      canvas.width = done.width; canvas.height = done.height;
      canvas.getContext('2d').drawImage(done, 0, 0);
      drop();
    } while (performance.now() - start < 40);
    if (tool.drawn) tool.drawn();
    if (waiting.length || current) drawing = requestAnimationFrame(redraw);
  }

  function update() {
    waiting = pictures.map(p => ({ canvas: pictures.length > 1 ? p.canvas : preview, sample: p.sample, p }));
    if (current && !(current.draft && pictures.includes(current.next.p))) drop();      // out of date; a draft is finished, so that there is something to see while a slider moves
    if (zoomed) waiting.unshift({ canvas: zoomCanvas, sample: zoomed.sample, p: zoomed.p });
    if (!drawing) drawing = requestAnimationFrame(redraw);
    if (saving) return;
    download.disabled = !pictures.length;
    download.textContent = pictures.length > 1 ? `Download ${pictures.length} images (ZIP)` : 'Download image';
    note.textContent = pictures.length > 1 ? `${pictures.length} images, all with ${tool.shares}` : pictures.length ? tool.size(pictures[0], tool.settings()) : '';
  }

  // ---------- saving ----------
  async function render(p, settings) {
    const { image, close } = await open(p.file);
    try {
      const canvas = document.createElement('canvas');
      const job = tool.draw(canvas, image, p, 1, settings);
      if (job && job.next) while (!job.next().done) await new Promise(resolve => setTimeout(resolve));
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
    const list = [...pictures], settings = tool.settings();                           // as they are now, whatever is changed meanwhile
    let current = '';
    saving = true; download.disabled = true;
    if (list.length === 1) note.textContent = 'Making the image…';
    try {
      if (list.length === 1) {
        const { blob, extension } = await render(list[0], settings);
        give(blob, `${list[0].name}-${tool.suffix}.${extension}`);
      } else {
        const entries = [], used = new Set();
        for (const p of list) {
          current = p.file.name;
          note.textContent = `Making ${entries.length + 1} of ${list.length}…`;
          const { blob, extension } = await render(p, settings);
          let name = `${p.name}-${tool.suffix}.${extension}`;
          for (let n = 2; used.has(name.toLowerCase()); n++) name = `${p.name}-${tool.suffix}-${n}.${extension}`;      // two pictures with the same name
          used.add(name.toLowerCase());
          entries.push({ name, blob, crc: crc32(new Uint8Array(await blob.arrayBuffer())) });
        }
        current = '';
        give(zip(entries), `images-${tool.suffix}.zip`);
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
    if (e.key.toLowerCase() === 'q' && e.target.tagName !== 'TEXTAREA' || e.key === 'Escape' && !(picker && picker.classList.contains('clr-open'))) { e.preventDefault(); shrink(); }
  }, true);                                                // (before the colour picker, which closes itself on Escape, hears of it)
  download.addEventListener('click', save);
  show();
  return {
    update,
    get shown() {                                          // the picture that is shown large, if there is one: { p, canvas }
      return zoomed ? { p: zoomed.p, canvas: zoomCanvas } : pictures.length === 1 ? { p: pictures[0], canvas: preview } : null;
    }
  };
};
