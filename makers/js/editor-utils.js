/* Shared editor utilities, including non-destructive image positioning. */
(function () {
  'use strict';
  const urls = new WeakMap();
  const MAX_IMAGE_BYTES = 80 * 1024 * 1024;
  const MAX_PROJECT_BYTES = 350 * 1024 * 1024;
  const projectSizeMessage = 'This project exceeds the 350 MiB project limit. Use smaller image files.';
  const pendingImages = new WeakMap();
  let latestRestore = 0;
  const SUPPORTED = new Set(['image/jpeg', 'image/png', 'image/webp']);
  function message(error) {
    const text = error instanceof Error ? error.message : String(error);
    if (window.showErrorModal) window.showErrorModal(text); else console.error(text);
  }
  function releasePreview(page) {
    pendingImages.delete(page);
    delete page._crop;
    const previous = urls.get(page);
    if (previous) URL.revokeObjectURL(previous);
    urls.delete(page);
  }
  // Orientation lives in the first TIFF directory of a JPEG EXIF segment.
  function hasExifTransform(buffer) {
    const view = new DataView(buffer);
    let pos = 2;
    while (pos + 4 <= view.byteLength && view.getUint8(pos++) === 0xff) {
      while (pos < view.byteLength && view.getUint8(pos) === 0xff) pos++;
      if (pos + 3 > view.byteLength) break;
      const marker = view.getUint8(pos++);
      if (marker === 0xda || marker === 0xd9) break;
      const size = view.getUint16(pos);
      const end = pos + size;
      if (size < 2 || end > view.byteLength) break;
      if (marker === 0xe1 && size >= 16 && view.getUint32(pos + 2) === 0x45786966 &&
          view.getUint16(pos + 6) === 0) {
        const tiff = pos + 8;
        const order = view.getUint16(tiff);
        const little = order === 0x4949;
        if ((little || order === 0x4d4d) && view.getUint16(tiff + 2, little) === 42) {
          const directory = tiff + view.getUint32(tiff + 4, little);
          if (directory + 2 <= end) {
            const count = view.getUint16(directory, little);
            for (let i = 0, entry = directory + 2; i < count && entry + 12 <= end; i++, entry += 12) {
              if (view.getUint16(entry, little) === 274 && view.getUint16(entry + 2, little) === 3 &&
                  view.getUint32(entry + 4, little) === 1) {
                const orientation = view.getUint16(entry + 8, little);
                return orientation >= 2 && orientation <= 8;
              }
            }
          }
        }
      }
      pos = end;
    }
    return false;
  }
  async function decodePreview(blob) {
    const url = URL.createObjectURL(blob);
    const img = document.createElement('img');
    img.alt = 'Placed zine image';
    try {
      img.src = url;
      await img.decode();
      return { img, url };
    } catch {
      URL.revokeObjectURL(url);
      throw new Error('This image could not be decoded.');
    }
  }
  async function prepareImage(file) {
    if (!SUPPORTED.has(file.type)) throw new Error('Choose a PNG, JPEG or WebP image.');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('Image exceeds 80 MiB. Please resize it before importing.');
    let bytes = await file.arrayBuffer();
    let type = file.type;
    const header = new Uint8Array(bytes);
    const jpeg = header[0] === 255 && header[1] === 216;
    const png = [137,80,78,71,13,10,26,10].every((v, i) => header[i] === v);
    const webp = String.fromCharCode(...header.slice(0, 4), ...header.slice(8, 12)) === 'RIFFWEBP';
    if (!(type === 'image/jpeg' && jpeg || type === 'image/png' && png || type === 'image/webp' && webp))
      throw new Error('Image contents do not match the file format.');
    let preview = await decodePreview(new Blob([bytes], { type }));      // from the bytes in memory: a picture from a file that later goes away (a phone's photo library, a cloud folder) still shows
    if (type === 'image/webp' || (jpeg && hasExifTransform(bytes))) {
      // HTMLImageElement and drawImage both honour EXIF, including mirrored orientations.
      const canvas = document.createElement('canvas');
      try {
        canvas.width = preview.img.naturalWidth;
        canvas.height = preview.img.naturalHeight;
        canvas.getContext('2d').drawImage(preview.img, 0, 0);
        type = jpeg ? 'image/jpeg' : 'image/png';
        const blob = await new Promise((resolve, reject) => canvas.toBlob(
          value => value ? resolve(value) : reject(new Error('Image conversion failed.')), type, 0.98));
        if (blob.size > MAX_IMAGE_BYTES) throw new Error('Converted image exceeds 80 MiB. Please resize it before importing.');
        bytes = await blob.arrayBuffer();
        return { ...await decodePreview(blob), bytes, type };
      } finally {
        URL.revokeObjectURL(preview.url);
        canvas.width = canvas.height = 0;
      }
    }
    return { ...preview, bytes, type };
  }
  const defaultCrop = () => ({ x: 0, y: 0, zoom: 1, turns: 0 });
  function validateCrop(crop) {
    if (crop === undefined) return defaultCrop();
    if (!crop || !Number.isFinite(crop.x) || Math.abs(crop.x) > 1 ||
        !Number.isFinite(crop.y) || Math.abs(crop.y) > 1 ||
        !Number.isFinite(crop.zoom) || crop.zoom < 0.05 || crop.zoom > 5 ||
        !Number.isInteger(crop.turns) || crop.turns < 0 || crop.turns > 3)
      throw new Error('Invalid image adjustment.');
    return { x: crop.x, y: crop.y, zoom: crop.zoom, turns: crop.turns, ...(crop.free === true ? { free: true } : {}) };
  }
  function geometry(iw, ih, w, h, fit, crop) {
    const odd = crop.turns % 2;
    const rw = odd ? ih : iw, rh = odd ? iw : ih;
    const scale = (fit === 'contain' ? Math.min : Math.max)(w/rw, h/rh) * crop.zoom;
    // Legacy projects keep their original offset convention. Free positioning
    // allows movement almost to the point where the image leaves the panel.
    const travelX = crop.free ? (w+rw*scale)/2 - Math.min(w,rw*scale)*0.05 : Math.abs(w-rw*scale)/2;
    const travelY = crop.free ? (h+rh*scale)/2 - Math.min(h,rh*scale)*0.05 : Math.abs(h-rh*scale)/2;
    return { width: iw*scale, height: ih*scale, dx: crop.x*travelX,
      dy: crop.y*travelY, travelX, travelY };
  }
  // Snap the actual rotated image bounds, not the permitted travel limits.
  function alignmentTargets(panelSize, imageSize) {
    const p = panelSize/2, i = imageSize/2;
    return [
      {target:0, line:'center', color:'center'},
      {target:i-p, line:'start', color:'edge'},
      {target:p-i, line:'end', color:'edge'},
      {target:i, line:'center', color:'center'},
      {target:-i, line:'center', color:'center'}
    ];
  }
  function snapAxis(value, panelSize, imageSize, travel, tolerance) {
    let best = tolerance, result = value;
    for (const {target} of alignmentTargets(panelSize,imageSize)) {
      const distance = Math.abs(value-target);
      if (Math.abs(target) <= travel+1e-9 && distance <= best) {
        best = distance; result = target;
      }
    }
    return Math.max(-travel,Math.min(travel,result));
  }
  function frameRatio(page) {
    // Use physical print proportions, not the distorted on-screen perspective.
    const format = Number(location.pathname.match(/index(\d+)\.html$/)?.[1]);
    const style = getComputedStyle(document.documentElement);
    const w = parseInt(style.getPropertyValue('--pdf-width'));
    const h = parseInt(style.getPropertyValue('--pdf-height'));
    const m = parseInt(style.getPropertyValue('--pdf-margin'));
    const a = w-2*m, b = h-2*m, poster = page.id === 'page0';
    switch (format) {
      case 1: return poster ? (h-m)/(w-m) : a/(2*b);
      case 2: return poster ? 15/7 : 5/7;                          // 5:7 pages, 6 × 2; the poster has the shape of the 6 × 2 pages
      case 3: return a/(2*b);
      case 4: case 5: return 5/7;                                  // 5:7 pages, cut 4 × 4 (zine #2's poster has the same shape)
      case 6: case 7: case 8: case 9: case 10: case 12: return 1;
      case 11: return poster ? 14/5 : 7/5;                         // 7:5 pages, 4 × 2; the poster has the shape of the 4 × 2 pages
      case 15: return poster ? 20/7 : 5/7;                         // 5:7 pages, 8 × 2; the poster has the shape of the 8 × 2 pages
      case 18: return poster ? 3/2 : 1;                            // 1:1 pages, 6 × 4; the poster has the shape of the 6 × 4 pages (3:2)
      case 13: return ([1,6,7,12].includes(Number(page.id.slice(4))) ? 10 : 5)/7;      // 5:7 pages; the landscape pages are two of them wide, 10:7
      default: return page.clientWidth/page.clientHeight || 1;
    }
  }
  function paintCrop(img, ratio, crop, fit) {
    const g = geometry(img.naturalWidth, img.naturalHeight, ratio, 1, fit, crop);
    // CSS rotation occurs after sizing, so use a square-coordinate wrapper for
    // skewed panels via matrix coefficients in the physical frame dimensions.
    img.style.position = 'absolute';
    img.style.width = (100*g.width/ratio)+'%';
    img.style.height = (100*g.height)+'%';
    img.style.left = (50+100*g.dx/ratio)+'%';
    img.style.top = (50+100*g.dy)+'%';
    img.style.maxWidth = 'none';
    img.style.maxHeight = 'none';
    img.style.transform = `translate(-50%, -50%) rotate(${90*crop.turns}deg)`;
    img.style.objectFit = fit;
    // On a skewed square face, apply the quarter-turn in normalized square
    // coordinates, before the face's own CSS transform.
    if (crop.turns % 2 && img.parentElement) {
      const physical = img.parentElement.clientWidth / img.parentElement.clientHeight;
      const k = physical / ratio;
      if (Number.isFinite(k) && k > 0) img.style.transform =
        `translate(-50%, -50%) matrix(0,${crop.turns === 1 ? 1/k : -1/k},${crop.turns === 1 ? -k : k},0,0,0)`;
    }
    return g;
  }
  function refreshCrop(page) {
    const img = page.querySelector('img');
    if (img?.naturalWidth) paintCrop(img, frameRatio(page), page._crop || defaultCrop(), img.style.objectFit || 'cover');
  }
  function openCrop(page, options = {}) {
    if (!page) return;
    document.querySelectorAll('dialog.image-adjust-dialog:not([open])').forEach(d => d.remove());       // a dialog left over from a failed opening
    const original = page.querySelector('img');                      // none on a page that has only text
    const crop = { ...(page._crop || defaultCrop()) };
    let fit = original?.style.objectFit || 'cover';
    const initialFit = fit;
    const ratio = frameRatio(page);
    if (!crop.free && original?.naturalWidth) {
      const old = geometry(original.naturalWidth, original.naturalHeight, ratio, 1, fit, crop);
      crop.free = true;
      const next = geometry(original.naturalWidth, original.naturalHeight, ratio, 1, fit, crop);
      crop.x = old.dx / next.travelX; crop.y = old.dy / next.travelY;
    }
    crop.free = true;
    const dialog = document.createElement('dialog');
    dialog.className = 'image-adjust-dialog';
    dialog.setAttribute('aria-label', 'Adjust image and text');
    dialog.classList.toggle('no-image', !original);
    dialog.innerHTML = `<h2>Adjust image and text</h2><p class="adjust-help"><span class="help-image">Drag the photograph freely, pinch to resize, or use a fit preset. Red guides show alignment with the panel centre lines; green guides show alignment with the panel edges. To move text, drag it: the picture stays put.</span></p>
      <div class="adjust-body"><div class="adjust-main">
        <div class="crop-preview" tabindex="0" aria-label="Preview; arrow keys reposition the photograph"></div>
        <label class="crop-zoom image-only">Zoom <input type="range" min="0.05" max="5" step="0.01" aria-label="Image zoom"><span class="crop-zoom-value"><input type="number" min="5" max="500" step="1" inputmode="numeric" aria-label="Zoom in percent"> %</span></label>
      </div>${MakazeneText.html()}</div>
      <div class="crop-actions"><button type="button" class="image-only" data-contain>Fit to contain</button><button type="button" class="image-only" data-cover>Fit to cover</button><button type="button" class="image-only" data-rotate>Rotate 90°</button><button type="button" class="image-only" data-reset>Reset</button><span></span><button type="button" data-cancel>Cancel</button><button type="button" data-apply>Apply</button></div>`;
    const preview = dialog.querySelector('.crop-preview');
    preview.style.width = `min(100%, 760px, ${62*ratio}vh)`;
    preview.style.aspectRatio = String(ratio);
    preview.style.backgroundColor = getComputedStyle(page).backgroundColor;
    const img = document.createElement('img'); img.alt = ''; img.draggable = false;
    // The dialog's picture is made from the page's own bytes, so that it shows even if the address of the picture on the page is no longer good.
    const ownUrl = original && page._imgBytes && page._imgType ? URL.createObjectURL(new Blob([page._imgBytes], { type: page._imgType })) : null;
    if (original) { img.src = ownUrl || original.src; preview.append(img); }
    const slider = dialog.querySelector('.crop-zoom input[type=range]'), percent = dialog.querySelector('.crop-zoom input[type=number]');
    const texts = (page._texts || []).map(t => ({ ...t }));
    let textUI = null;
    let g, gesture;
    // Undo and redo inside the dialog: a step is remembered at the end of each drag, pinch, zoom, key press or button.
    const state = () => ({ fit, crop: { ...crop }, texts: JSON.stringify(texts) });
    let steps = [state()], at = 0, settle = 0;
    function commit() {
      clearTimeout(settle);
      const now = state();
      if (JSON.stringify(now) === JSON.stringify(steps[at])) return;
      steps.splice(at + 1); steps.push(now); at = steps.length - 1;
    }
    const commitSoon = () => { clearTimeout(settle); settle = setTimeout(commit, 350); };
    function travel(direction) {
      commit();
      const to = at + direction;
      if (to < 0 || to >= steps.length) return;
      at = to; fit = steps[to].fit;
      for (const key of Object.keys(crop)) delete crop[key];
      Object.assign(crop, steps[to].crop);
      texts.splice(0, texts.length, ...JSON.parse(steps[to].texts));
      textUI?.reset();
      render();
    }
    const dialogKeys = event => {
      if (undoKey(event) && !event.target.closest?.('textarea, input[type="text"], input[type="number"], [contenteditable]')) { event.preventDefault(); travel(event.shiftKey ? 1 : -1); }       // in the text box Undo undoes typing
    };
    document.addEventListener('keydown', dialogKeys);
    const pointers = new Map();
    const guides = Object.fromEntries(['vertical','horizontal','left','right','top','bottom'].map(name => {
      const line = document.createElement('div');
      line.className = 'crop-guide crop-guide-' + name;
      line.setAttribute('aria-hidden','true');
      preview.append(line);
      return [name, line];
    }));
    const clamp = n => Math.max(-1, Math.min(1, n));
    function bounds(g) {
      return crop.turns % 2 ? [g.height,g.width] : [g.width,g.height];
    }
    function showAlignments(axis, offset, panelSize, imageSize) {
      const names = axis === 'x' ? {center:'vertical',start:'left',end:'right'} : {center:'horizontal',start:'top',end:'bottom'};
      for (const {target,line,color} of alignmentTargets(panelSize,imageSize)) {
        if (Math.abs(offset-target) > 1e-7) continue;
        const guide = guides[names[line]];
        guide.classList.add('visible');
        if (color === 'edge') guide.classList.add('edge');
      }
    }
    function render() {
      if (img.naturalWidth) g = paintCrop(img, ratio, crop, fit);
      for (const line of Object.values(guides)) line.classList.remove('visible','edge');
      if (g) {
        const [w,h] = bounds(g);
        showAlignments('x',g.dx,ratio,w);
        showAlignments('y',g.dy,1,h);
      }
      slider.value = crop.zoom;
      if (document.activeElement !== percent) percent.value = Math.round(crop.zoom*100);       // (not while it is being typed in)
      textUI?.paint();
    }
    img.addEventListener('load', render);
    textUI = MakazeneText.attach(dialog, preview, ratio, texts, { changed: commitSoon, commit });
    slider.addEventListener('change', commit);
    function setZoom(zoom) {
      const previous = g;
      crop.zoom = zoom;
      if (previous && img.naturalWidth) {
        const next = geometry(img.naturalWidth,img.naturalHeight,ratio,1,fit,crop);
        crop.x = clamp(previous.dx / next.travelX); crop.y = clamp(previous.dy / next.travelY);
      }
      render();
    }
    slider.addEventListener('input', () => setZoom(Number(slider.value)));
    percent.addEventListener('input', () => { const v = Number(percent.value); if (percent.value !== '' && v >= 5 && v <= 500) setZoom(v / 100); });
    percent.addEventListener('change', () => { const v = Number(percent.value); if (percent.value !== '' && Number.isFinite(v)) setZoom(Math.max(.05, Math.min(5, v / 100))); percent.value = Math.round(crop.zoom * 100); commit(); });
    percent.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); percent.blur(); } });
    // All distances are expressed in panel-height units, independent of preview size.
    function point(e) {
      const r = preview.getBoundingClientRect();
      return {x:Number.isFinite(e.clientX) ? (e.clientX-r.left-r.width/2)/r.height : 0, y:Number.isFinite(e.clientY) ? (e.clientY-r.top-r.height/2)/r.height : 0};
    }
    function measure() {
      const [a,b] = pointers.values();
      return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)} : {...a,d:0};
    }
    function begin() {
      gesture = pointers.size && g ? {...measure(),dx:g.dx,dy:g.dy,zoom:crop.zoom} : null;
    }
    function position(dx,dy) {
      const next = geometry(img.naturalWidth,img.naturalHeight,ratio,1,fit,crop);
      const tolerance = 7 / preview.getBoundingClientRect().height;
      const [w,h] = bounds(next);
      crop.x = snapAxis(dx,ratio,w,next.travelX,tolerance)/next.travelX;
      crop.y = snapAxis(dy,1,h,next.travelY,tolerance)/next.travelY;
      render();
    }
    function resizeAt(base, current, zoom) {
      crop.zoom = Math.max(.05,Math.min(5,zoom));
      const scale = crop.zoom/base.zoom;
      position(current.x+(base.dx-base.x)*scale,current.y+(base.dy-base.y)*scale);
    }
    preview.addEventListener('pointerdown', e => {
      if (!g || e.button !== 0 || pointers.size >= 2) return;
      pointers.set(e.pointerId,point(e));
      preview.setPointerCapture(e.pointerId); begin(); e.preventDefault();
    });
    preview.addEventListener('pointermove', e => {
      if (!gesture || !pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId,point(e));
      const m = measure();
      if (pointers.size === 2 && gesture.d > 1e-6) resizeAt(gesture,m,gesture.zoom*m.d/gesture.d);
      else position(gesture.dx+m.x-gesture.x,gesture.dy+m.y-gesture.y);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) preview.addEventListener(type, e => {
      if (pointers.delete(e.pointerId)) { begin(); if (!pointers.size) commit(); }
    });
    // Chromium/Firefox trackpad pinch is exposed as a Ctrl+wheel event.
    preview.addEventListener('wheel', e => {
      if (!g || !e.ctrlKey || safariGesture) return;
      e.preventDefault();
      const p = point(e), delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      resizeAt({...p,dx:g.dx,dy:g.dy,zoom:crop.zoom},p,crop.zoom*Math.exp(-delta*.01)); commitSoon();
    }, {passive:false});
    // Safari desktop uses gesture events for trackpad pinches.
    let safariGesture;
    preview.addEventListener('gesturestart', e => {
      if (!g || pointers.size) return;
      e.preventDefault(); safariGesture = {...point(e),dx:g.dx,dy:g.dy,zoom:crop.zoom};
    });
    preview.addEventListener('gesturechange', e => {
      if (!safariGesture) return;
      e.preventDefault(); resizeAt(safariGesture,safariGesture,safariGesture.zoom*e.scale);
    });
    preview.addEventListener('gestureend', e => { if (safariGesture) {e.preventDefault(); safariGesture=null; commit();} });
    preview.addEventListener('keydown', e => {
      const delta = {ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05]}[e.key];
      if (!delta) return;
      e.preventDefault();
      if (!g) return;
      crop.x=clamp(crop.x+delta[0]); crop.y=clamp(crop.y+delta[1]); render(); commitSoon();
    });
    dialog.querySelector('[data-rotate]').onclick = () => { crop.turns = (crop.turns+1)%4; crop.x=0; crop.y=0; render(); commit(); };
    for (const mode of ['contain','cover']) {
      dialog.querySelector(`[data-${mode}]`).onclick = () => {
        fit = mode; Object.assign(crop, {x:0,y:0,zoom:1}); render(); commit();
      };
    }
    dialog.querySelector('[data-reset]').onclick = () => { fit = initialFit; Object.assign(crop, defaultCrop(), {free:true}); render(); commit(); };       // the picture only: the text stays
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('[data-apply]').onclick = () => {
      if ((page.querySelector('img') || null) === (original || null)) {
        page._crop = crop; if (original) original.style.objectFit = fit; refreshCrop(page);
        page._texts = texts.filter(t => t.text.trim()).map(t => ({ ...t })); MakazeneText.refresh(page);
        checkpoint();
      }
      dialog.close();
    };
    dialog.addEventListener('close', () => { if (ownUrl) URL.revokeObjectURL(ownUrl); textUI.dispose(); clearTimeout(settle); document.removeEventListener('keydown', dialogKeys); dialog.remove(); document.getElementById('menu-toggle')?.focus(); });
    document.body.append(dialog); dialog.showModal(); render();
    MakazeneText.ready();
    if (options.addText) textUI.add();
  }
  // The text of a panel as a transparent picture for the PDF (frame: its width and height in points); null if it has none.
  const textPictures = new WeakMap();
  async function textPicture(doc, panel, fw, fh) {
    if (!panel?._texts?.length) return null;
    let cache = textPictures.get(doc);
    if (!cache) textPictures.set(doc, cache = new Map());
    const key = panel.id + '|' + JSON.stringify(panel._texts) + '|' + fw.toFixed(1) + 'x' + fh.toFixed(1);
    if (!cache.has(key)) {
      const k = Math.min(4, 4096 / Math.max(fw, fh)), canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(fw * k)); canvas.height = Math.max(1, Math.round(fh * k));
      MakazeneText.draw(canvas.getContext('2d'), panel._texts, fw / fh, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      canvas.width = canvas.height = 0;
      cache.set(key, await doc.embedPng(new Uint8Array(await blob.arrayBuffer())));
    }
    return cache.get(key);
  }
  async function placeCroppedImage(doc, sheet, panel, degrees, x, y, w, h) {
    const img = panel?.querySelector('img');
    const hasImage = !!(panel?._imgBytes && panel._imgType && img);
    const odd = Math.abs(degrees/90)%2, fw = odd?h:w, fh = odd?w:h;          // the page's own width and height, before it is turned
    const words = await textPicture(doc, panel, fw, fh);
    if (!hasImage && !words) return;
    const {pushGraphicsState,popGraphicsState,rectangle,clip,endPath,translate,rotateDegrees} = PDFLib;
    sheet.pushOperators(pushGraphicsState(), rectangle(x,y,w,h), clip(), endPath(), translate(x+w/2,y+h/2), rotateDegrees(degrees));
    if (hasImage) {
      const fit = img.style.objectFit || 'cover';
      const crop = panel._crop || defaultCrop();
      const image = panel._imgType === 'image/png' ? await doc.embedPng(panel._imgBytes) : await doc.embedJpg(panel._imgBytes);
      const g = geometry(image.width, image.height, fw, fh, fit, crop);
      sheet.pushOperators(pushGraphicsState(), translate(g.dx,-g.dy), rotateDegrees(-90*crop.turns));
      sheet.drawImage(image,{x:-g.width/2,y:-g.height/2,width:g.width,height:g.height});
      sheet.pushOperators(popGraphicsState());
    }
    if (words) sheet.drawImage(words, { x: -fw/2, y: -fh/2, width: fw, height: fh });
    sheet.pushOperators(popGraphicsState());
  }
  function replaceImage(page, image, fit, crop = defaultCrop()) {
    releasePreview(page);
    page.querySelector('img')?.remove();
    page._crop = crop;
    page._imgBytes = image?.bytes || null;
    page._imgType = image?.type || null;
    if (image) {
      image.img.style.objectFit = fit;
      page.appendChild(image.img);
      urls.set(page, image.url);
      refreshCrop(page);
    }
  }
  async function loadImage(page, file) {
    if (!page || !file) return;
    const token = {};
    pendingImages.set(page, token);
    try {
      const image = await prepareImage(file);
      if (pendingImages.get(page) !== token) return URL.revokeObjectURL(image.url);
      replaceImage(page, image, page.querySelector('img')?.style.objectFit || 'cover');
      checkpoint();
    } catch (error) { if (pendingImages.get(page) === token) message(error); }
  }
  // ---- Swapping pictures: drag the handle that shows on a page with a picture and drop it on another page (an empty page simply receives the picture).
  // The picture travels with its fit and adjustment (the adjustment is kept when both pages have the same shape, and starts afresh otherwise);
  // each page keeps its own background.
  function swapImages(a, b) {
    if (!a || !b || a === b) return;
    const take = page => {
      const img = page.querySelector('img');
      return { img, url: urls.get(page), bytes: page._imgBytes || null, type: page._imgType || null, crop: page._crop, fit: img?.style.objectFit || 'cover' };
    };
    const held = new Map([[a, take(a)], [b, take(b)]]);
    const sameShape = Math.abs(frameRatio(a) / frameRatio(b) - 1) < .02;
    for (const page of [a, b]) { pendingImages.delete(page); urls.delete(page); delete page._crop; page.querySelector('img')?.remove(); }
    for (const [page, other] of [[a, held.get(b)], [b, held.get(a)]]) {
      page._imgBytes = other.bytes; page._imgType = other.type;
      if (!other.img) continue;
      other.img.style.objectFit = other.fit;
      page.appendChild(other.img);
      urls.set(page, other.url);
      page._crop = sameShape && other.crop ? { ...other.crop } : defaultCrop();
      refreshCrop(page);
    }
    checkpoint();
  }
  function addSwapHandle(page) {
    const handle = document.createElement('div');
    handle.className = 'swap-handle'; handle.setAttribute('role', 'presentation');
    handle.title = 'Drag onto another page to swap the pictures';
    handle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    handle.addEventListener('click', event => { event.stopPropagation(); event.preventDefault(); });
    handle.addEventListener('dblclick', event => { event.stopPropagation(); event.preventDefault(); });
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !page.querySelector('img')) return;
      event.stopPropagation(); event.preventDefault();                           // not a pan of the canvas
      document.querySelectorAll('.swap-ghost').forEach(el => el.remove());      // nothing is left over from an earlier drag
      document.querySelectorAll('.swap-target, .swapping').forEach(el => el.classList.remove('swap-target', 'swapping'));
      document.body.classList.remove('swap-dragging');
      const picture = page.querySelector('img'), width = Math.max(70, Math.min(150, page.getBoundingClientRect().width * .5));
      const ghost = document.createElement('img');
      ghost.src = picture.src; ghost.alt = ''; ghost.className = 'swap-ghost'; ghost.style.width = width + 'px';
      const id = event.pointerId;
      let target = null, over = false, done = false;
      const find = e => {
        const hit = document.elementsFromPoint(e.clientX, e.clientY).map(el => el.closest?.('.dropzone')).find(Boolean) || null;
        return hit === page ? null : hit;
      };
      // The drag ends in every way it can end: the button is released (here or outside the window), the pointer is cancelled or loses its capture, the window loses
      // focus, a menu opens, or Esc is pressed. The listeners are on the window, so a hidden handle cannot leave the drag stuck.
      const finish = apply => {
        if (done) return;
        done = true;
        window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', cancel, true);
        window.removeEventListener('blur', cancel); window.removeEventListener('contextmenu', cancel, true); window.removeEventListener('keydown', keys, true);
        document.removeEventListener('visibilitychange', cancel); handle.removeEventListener('lostpointercapture', cancel);
        try { handle.releasePointerCapture(id); } catch (e) { /* already released */ }
        ghost.remove(); target?.classList.remove('swap-target'); page.classList.remove('swapping'); document.body.classList.remove('swap-dragging');
        const landed = target; target = null;
        if (apply && landed) swapImages(page, landed);
      };
      const move = e => {
        if (e.pointerId !== id) return;
        if (e.pointerType !== 'touch' && e.buttons === 0) return finish(over);       // the button was released and we never heard of it
        ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
        if (!over && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 5) return;
        if (!over) { over = true; document.body.append(ghost); page.classList.add('swapping'); document.body.classList.add('swap-dragging'); document.getElementById('page-menu')?.setAttribute('hidden', ''); }
        const next = find(e);
        if (next !== target) { target?.classList.remove('swap-target'); target = next; target?.classList.add('swap-target'); }
      };
      const up = e => { if (e.pointerId === id) finish(over); };
      const cancel = e => { if (!e || e.type !== 'pointercancel' || e.pointerId === id) finish(false); };
      const keys = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); } };
      try { handle.setPointerCapture(id); } catch (e) { /* the window listeners are enough */ }
      window.addEventListener('pointermove', move, true); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', cancel, true);
      window.addEventListener('blur', cancel); window.addEventListener('contextmenu', cancel, true); window.addEventListener('keydown', keys, true);
      document.addEventListener('visibilitychange', cancel); handle.addEventListener('lostpointercapture', cancel);
    });
    page.append(handle);
  }
  // The "T" on a page: adds a text to it (in the same dialog as adjusting the picture).
  function addTextHandle(page) {
    const handle = document.createElement('button');
    handle.type = 'button'; handle.className = 'text-handle'; handle.textContent = 'T'; handle.title = 'Add text to this page'; handle.setAttribute('aria-label', 'Add text to this page');
    for (const type of ['click', 'dblclick', 'pointerdown']) handle.addEventListener(type, event => event.stopPropagation());
    handle.addEventListener('click', event => {
      event.preventDefault(); document.getElementById('page-menu')?.setAttribute('hidden', '');
      try { openCrop(page, { addText: true }); } catch (error) { console.error(error); message(new Error('The text could not be added to this page: ' + (error && error.message || error))); }       // never "nothing happens"
    });
    page.append(handle);
  }
  function showPageMenu(menu, x, y) {
    const upload = menu.querySelector('#page-menu-upload');
    if (upload) upload.textContent = document.getElementById(menu._pageid)?.querySelector('img') ? 'Replace image…' : 'Choose image…';
    const adjust = menu.querySelector('#page-menu-adjust');
    if (adjust) adjust.textContent = document.getElementById(menu._pageid)?.querySelector('img') ? 'Adjust image and text…' : 'Adjust text…';
    menu.hidden = false;
    const inset = 4;
    menu.style.left = Math.max(inset, Math.min(x, innerWidth - menu.offsetWidth - inset)) + 'px';
    menu.style.top = Math.max(inset, Math.min(y, innerHeight - menu.offsetHeight - inset)) + 'px';
  }
  function downloadBlob(blob, name) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }
  function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let result = '';
    for (let i = 0; i < bytes.length; i += 16384) {
      result += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(result);
  }
  function fromBase64(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function pages() { return [...document.querySelectorAll('.dropzone')]; }

  // ---- Undo and redo (⌘Z and ⌘⇧Z, Ctrl+Z and Ctrl+Shift+Z): the pictures, their adjustments and the background colours of all panels.
  // A snapshot keeps, for each panel, its background, and for a page its picture (the bytes, not the screen copy), fit and adjustment.
  const apple = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform);
  const undoKey = event => (apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) && !event.altKey && !event.isComposing && event.key.toLowerCase() === 'z';
  const HISTORY = 60;
  const history = { steps: [], at: -1, busy: Promise.resolve() };
  function panelsWithBackgrounds() { return [...document.querySelectorAll('.dropzone, .not-a-dropzone')]; }
  function snapshot() {
    return panelsWithBackgrounds().map(panel => {
      const entry = { panel, background: panel.style.backgroundColor };
      if (panel.classList.contains('dropzone')) {
        Object.assign(entry, { bytes: panel._imgBytes || null, type: panel._imgType || null,
          fit: panel.querySelector('img')?.style.objectFit || 'cover', crop: { ...(panel._crop || defaultCrop()) }, texts: JSON.stringify(panel._texts || []) });
      }
      return entry;
    });
  }
  const same = (a, b) => a.length === b.length && a.every((x, i) => x.panel === b[i].panel && x.background === b[i].background && x.bytes === b[i].bytes &&
    x.fit === b[i].fit && JSON.stringify(x.crop) === JSON.stringify(b[i].crop) && x.texts === b[i].texts);
  // Called after every change of the pictures or colours: remembers the new state (nothing happens if nothing has changed).
  function checkpoint() {
    const now = snapshot();
    if (history.at >= 0 && same(history.steps[history.at], now)) return;
    history.steps.splice(history.at + 1);
    history.steps.push(now);
    if (history.steps.length > HISTORY) history.steps.shift();
    history.at = history.steps.length - 1;
  }
  async function showSnapshot(steps) {
    for (const entry of steps) {
      const { panel } = entry;
      panel.style.backgroundColor = entry.background;
      if (!panel.classList.contains('dropzone')) continue;
      panel._texts = JSON.parse(entry.texts); MakazeneText.refresh(panel);
      if (entry.bytes === (panel._imgBytes || null)) {
        const img = panel.querySelector('img');
        if (img) img.style.objectFit = entry.fit;
        panel._crop = { ...entry.crop };
        refreshCrop(panel);
      } else if (!entry.bytes) {
        replaceImage(panel, null, 'cover', { ...entry.crop });
      } else {
        const token = {}; pendingImages.set(panel, token);
        try {
          const image = await prepareImage(new Blob([entry.bytes], { type: entry.type }));
          if (pendingImages.get(panel) !== token) { URL.revokeObjectURL(image.url); continue; }
          replaceImage(panel, image, entry.fit, { ...entry.crop });
          panel._imgBytes = entry.bytes; panel._imgType = entry.type;                 // the very same bytes, so that the next snapshot matches
        } catch (error) { message(error); }
      }
    }
  }
  function travelHistory(direction) {
    history.busy = history.busy.then(async () => {
      const to = history.at + direction;
      if (to < 0 || to >= history.steps.length) return;
      history.at = to;
      await showSnapshot(history.steps[to]);
    });
  }
  async function saveProject() {
    try {
      const state = { format: location.pathname.split('/').pop(), version: 1, pages: [] };
      const gluePanels = document.querySelectorAll('.not-a-dropzone');
      if (gluePanels.length) {
        state.panelBackgrounds = Object.fromEntries(Array.from(gluePanels, panel =>
          [panel.id, getComputedStyle(panel).backgroundColor]));
      }
      const panels = pages();
      // Account for JSON metadata and Base64 padding before allocating any encoded images.
      let encodedSize = 0;
      for (const page of panels) {
        encodedSize += 4 * Math.ceil((page._imgBytes?.byteLength || 0) / 3);
        state.pages.push({
          id: page.id, background: getComputedStyle(page).backgroundColor,
          fit: page.querySelector('img')?.style.objectFit || 'cover',
          crop: page._crop || defaultCrop(), texts: page._texts || [],
          imageType: page._imgType || null, image: page._imgBytes ? '' : null
        });
      }
      if (encodedSize + new Blob([JSON.stringify(state)]).size > MAX_PROJECT_BYTES)
        throw new Error(projectSizeMessage);
      const records = state.pages;
      delete state.pages;
      const parts = [JSON.stringify(state).slice(0, -1), ',"pages":['];
      records.forEach((record, i) => {
        if (panels[i]._imgBytes) record.image = toBase64(panels[i]._imgBytes);
        if (i) parts.push(',');
        parts.push(new Blob([JSON.stringify(record)]));
        record.image = null;
      });
      const blob = new Blob([...parts, ']}'], { type: 'application/json' });
      downloadBlob(blob, 'makazene-' + state.format.replace('.html','') + '-project.json');
    } catch (error) { message(error); }
  }
  async function restoreProject(file) {
    if (!file) return;
    const request = ++latestRestore;
    const staged = [];
    try {
      if (file.size > MAX_PROJECT_BYTES) throw new Error(projectSizeMessage);
      const state = JSON.parse(await file.text());
      if (!state || state.version !== 1 || !Array.isArray(state.pages)) throw new Error('Unrecognised project file');
      if (state.format !== location.pathname.split('/').pop()) throw new Error('This project belongs to a different zine format.');
      const panels = pages();
      if (state.pages.length !== panels.length || state.pages.some((p, i) => p?.id !== panels[i].id))
        throw new Error('Project pages do not match this editor.');
      const glue = Array.from(document.querySelectorAll('.not-a-dropzone'), panel => {
        const color = state.panelBackgrounds?.[panel.id];
        if (color != null && !CSS.supports('color', color)) throw new Error('Invalid glue panel colour.');
        return [panel, color || ''];
      });
      for (const [i, item] of state.pages.entries()) {
        if (request !== latestRestore) return;
        try {
          if (!CSS.supports('color', item.background) || !['contain', 'cover'].includes(item.fit))
            throw new Error('Invalid background colour or image fit.');
          item.crop = validateCrop(item.crop);
          item.texts = MakazeneText.validate(item.texts);
          let image = null;
          if (item.image !== null || item.imageType !== null) {
            if (typeof item.image !== 'string' || !item.image || !['image/jpeg', 'image/png'].includes(item.imageType))
              throw new Error('Invalid project image.');
            if (item.image.length > 4 * Math.ceil(MAX_IMAGE_BYTES / 3)) throw new Error('Project image too large.');
            image = await prepareImage(new Blob([fromBase64(item.image)], { type: item.imageType }));
          }
          staged.push({ page: panels[i], image, item });
        } catch (error) {
          const label = panels[i].querySelector('.overlay-info')?.innerText.replace(/\s+/g, ' ').replace(/ \d+:\d+$/, '').trim() || item.id;
          throw new Error(label + ' (' + item.id + '): ' + error.message);
        }
      }
      if (request !== latestRestore) return;
      for (const [panel, color] of glue) panel.style.backgroundColor = color;
      for (const entry of staged) {
        entry.page.style.backgroundColor = entry.item.background;
        replaceImage(entry.page, entry.image, entry.item.fit, entry.item.crop);
        entry.page._texts = entry.item.texts; MakazeneText.refresh(entry.page);
        entry.image = null; // The live page now owns this URL.
      }
      checkpoint();
    } catch (error) { if (request === latestRestore) message(error); }
    finally { for (const entry of staged) if (entry.image) URL.revokeObjectURL(entry.image.url); }
  }
  let exporting = false;
  async function exportPDF() {
    if (exporting) return;
    exporting = true;
    const button = document.querySelector('.to-pdf');
    if (button) button.disabled = true;
    try { await MakazeneText.ready(); await generatePDF(); }
    catch (error) { console.error('PDF export failed', error); message('PDF export failed: ' + (error.message || error)); }
    finally { exporting = false; if (button) button.disabled = false; document.getElementById('working-modal')?.setAttribute('hidden',''); }
  }
  function addButton(parent, name, handler, title) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = name; button.title = title || name;
    button.addEventListener('click', handler); parent.appendChild(button);
    return button;
  }
  function initialize() {
    const upload = document.createElement('input');
    upload.type = 'file'; upload.accept = 'image/png,image/jpeg,image/webp'; upload.hidden = true;
    const restore = document.createElement('input');
    restore.type = 'file'; restore.accept = '.json,application/json'; restore.hidden = true;
    document.body.append(upload, restore);
    let selectedPage = null;
    upload.addEventListener('change', async () => {
      if (selectedPage && upload.files?.[0]) await loadImage(selectedPage, upload.files[0]);
      upload.value = '';
    });
    restore.addEventListener('change', async () => { if (restore.files?.[0]) await restoreProject(restore.files[0]); restore.value = ''; });
    const toolbar = document.getElementById('makazene-tools');
    const saveButton = addButton(toolbar, 'Save project', saveProject, 'Download an editable project JSON including images');
    const openButton = addButton(toolbar, 'Open project', () => restore.click(), 'Restore a saved project of this zine format');

    const menu = document.getElementById('page-menu');
    if (menu) {
      const entry = document.createElement('button');
      entry.type = 'button'; entry.id = 'page-menu-upload'; entry.className = 'page-menu-item'; entry.textContent = 'Choose image…';
      entry.addEventListener('click', () => { selectedPage = document.getElementById(menu._pageid); menu.hidden = true; upload.click(); });
      menu.appendChild(entry);
      const adjust = addButton(menu, 'Adjust image and text…', () => {
        const page = document.getElementById(menu._pageid); menu.hidden = true; openCrop(page);
      });
      adjust.id = 'page-menu-adjust'; adjust.className = 'page-menu-item';
      const addText = addButton(menu, 'Add text…', () => {
        const page = document.getElementById(menu._pageid); menu.hidden = true; openCrop(page, { addText: true });
      });
      addText.id = 'page-menu-text'; addText.className = 'page-menu-item';
    }
    const resize = new ResizeObserver(entries => entries.forEach(entry => { refreshCrop(entry.target); MakazeneText.refresh(entry.target); }));
    pages().forEach(page => {
      resize.observe(page);
      page.addEventListener('click', () => { selectedPage = page; });
      page.addEventListener('dblclick', event => { event.preventDefault(); selectedPage = page; upload.click(); });
    });
    const pdfButton = document.querySelector('.to-pdf');
    if (pdfButton) pdfButton.onclick = exportPDF;
    const shortcuts = new Map([
      ['s', saveButton], ['o', openButton],
      ['b', document.getElementById('bg-button')], ['e', pdfButton], ['shift+e', document.getElementById('export-viewer-button')]       // Create shareable zine
    ]);
    for (const [key, button] of shortcuts) {
      if (!button) continue;
      const shift = key.startsWith('shift+'), letter = key.slice(-1).toUpperCase();
      const hint = document.createElement('kbd');
      hint.setAttribute('aria-hidden', 'true');
      hint.textContent = (apple ? (shift ? '⌘⇧' : '⌘') : (shift ? 'Ctrl+Shift+' : 'Ctrl+')) + letter;
      button.setAttribute('aria-keyshortcuts', (apple ? 'Meta+' : 'Control+') + (shift ? 'Shift+' : '') + letter);
      button.append(hint);
    }
    document.addEventListener('keydown', event => {
      const primaryModifier = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
      if (!primaryModifier || event.altKey || event.isComposing || event.defaultPrevented) return;
      const button = shortcuts.get((event.shiftKey ? 'shift+' : '') + event.key.toLowerCase());
      if (!button || event.target.isContentEditable || event.target.closest?.('input, textarea, select') ||
          document.querySelector('dialog[open], #instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open')) return;
      event.preventDefault();
      if (!event.repeat && !button.disabled) button.click();
    });
    pages().forEach(addSwapHandle);
    pages().forEach(addTextHandle);
    checkpoint();
    document.addEventListener('keydown', event => {
      if (!undoKey(event) || event.defaultPrevented) return;
      if (event.target.isContentEditable || event.target.closest?.('input[type="text"], input:not([type]), textarea, select') ||
          document.querySelector('dialog[open], #instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open') || exporting) return;
      event.preventDefault();
      travelHistory(event.shiftKey ? 1 : -1);
    });
    document.getElementById('instructions-text')?.setAttribute('tabindex','-1');
    document.querySelector('.instructions')?.addEventListener('click', () => document.getElementById('instructions-text')?.focus());
  }
  const quadrantImages = new WeakMap();
  async function placeImageQuadrantInPDF(doc, sheet, panel, quadrant, turns, x, y, w, h) {
    const { rgb, rectangle, clip, endPath, translate, rotateDegrees,
      pushGraphicsState, popGraphicsState } = PDFLib;
    const [red, green, blue] = getComputedStyle(panel).backgroundColor.match(/\d+/g).map(Number);
    sheet.drawRectangle({ x, y, width: w, height: h, color: rgb(red/255, green/255, blue/255) });
    const centerX = quadrant.endsWith('l') ? w/2 : -w/2;
    const centerY = quadrant.startsWith('b') ? h/2 : -h/2;
    const words = await textPicture(doc, panel, 2*w, 2*h);
    if (!panel._imgBytes) {
      if (words) {
        sheet.pushOperators(pushGraphicsState(), rectangle(x, y, w, h), clip(), endPath(), translate(x + w/2, y + h/2), rotateDegrees(90*turns), translate(centerX, centerY));
        sheet.drawImage(words, { x: -w, y: -h, width: 2*w, height: 2*h });
        sheet.pushOperators(popGraphicsState());
      }
      return;
    }

    let images = quadrantImages.get(doc);
    if (!images) quadrantImages.set(doc, images = new WeakMap());
    let image = images.get(panel._imgBytes);
    if (!image) {
      image = panel._imgType === 'image/png'
        ? await doc.embedPng(panel._imgBytes) : await doc.embedJpg(panel._imgBytes);
      images.set(panel._imgBytes, image);
    }
    // Fit the whole image across a two-by-two spread, then clip one tile.
    const crop = panel._crop || defaultCrop();
    const g = geometry(image.width,image.height,2*w,2*h,panel.querySelector('img').style.objectFit || 'cover',crop);
    sheet.pushOperators(pushGraphicsState(), rectangle(x, y, w, h), clip(), endPath(),
      translate(x + w/2, y + h/2), rotateDegrees(90*turns));
    sheet.pushOperators(pushGraphicsState(), translate(centerX+g.dx, centerY-g.dy), rotateDegrees(-90*crop.turns));
    sheet.drawImage(image, { x: -g.width/2, y: -g.height/2, width:g.width, height:g.height });
    sheet.pushOperators(popGraphicsState());
    if (words) {
      sheet.pushOperators(translate(centerX, centerY));
      sheet.drawImage(words, { x: -w, y: -h, width: 2*w, height: 2*h });
    }
    sheet.pushOperators(popGraphicsState());
  }
  // Draw a panel's image fitted to `frame` ({x, y, w, h}, in PDF points), showing only `region` (a sub-rectangle of it), the whole turned by
  // `degrees` about the region's centre. For a poster printed in pieces.
  async function placeImageRegionInPDF(doc, sheet, panel, frame, region, degrees = 0) {
    const { rgb, rectangle, clip, endPath, translate, rotateDegrees, pushGraphicsState, popGraphicsState } = PDFLib;
    const [red, green, blue] = getComputedStyle(panel).backgroundColor.match(/\d+/g).map(Number);
    sheet.drawRectangle({ x: region.x, y: region.y, width: region.w, height: region.h, color: rgb(red/255, green/255, blue/255) });
    const words = await textPicture(doc, panel, frame.w, frame.h);
    const aim = [translate(frame.x + frame.w/2 - (region.x + region.w/2), frame.y + frame.h/2 - (region.y + region.h/2))];
    if (!panel._imgBytes) {
      if (words) {
        sheet.pushOperators(pushGraphicsState(), rectangle(region.x, region.y, region.w, region.h), clip(), endPath(),
          translate(region.x + region.w/2, region.y + region.h/2), rotateDegrees(degrees), ...aim);
        sheet.drawImage(words, { x: -frame.w/2, y: -frame.h/2, width: frame.w, height: frame.h });
        sheet.pushOperators(popGraphicsState());
      }
      return;
    }
    let images = quadrantImages.get(doc);
    if (!images) quadrantImages.set(doc, images = new WeakMap());
    let image = images.get(panel._imgBytes);
    if (!image) {
      image = panel._imgType === 'image/png' ? await doc.embedPng(panel._imgBytes) : await doc.embedJpg(panel._imgBytes);
      images.set(panel._imgBytes, image);
    }
    const crop = panel._crop || defaultCrop();
    const g = geometry(image.width, image.height, frame.w, frame.h, panel.querySelector('img').style.objectFit || 'cover', crop);
    sheet.pushOperators(pushGraphicsState(), rectangle(region.x, region.y, region.w, region.h), clip(), endPath(),
      translate(region.x + region.w/2, region.y + region.h/2), rotateDegrees(degrees), ...aim,
      pushGraphicsState(), translate(g.dx, -g.dy), rotateDegrees(-90*crop.turns));
    sheet.drawImage(image, { x: -g.width/2, y: -g.height/2, width: g.width, height: g.height });
    sheet.pushOperators(popGraphicsState());
    if (words) sheet.drawImage(words, { x: -frame.w/2, y: -frame.h/2, width: frame.w, height: frame.h });
    sheet.pushOperators(popGraphicsState());
  }
  window.MakazeneEditor = { frameRatio, geometry, defaultCrop, refreshCrop, placeCroppedImage, placeImageQuadrantInPDF, placeImageRegionInPDF, loadImage, checkpoint, swapImages, releasePreview, showPageMenu, openCrop, saveProject, restoreProject, exportPDF };
  document.addEventListener('DOMContentLoaded', initialize);
})();
