/* Page-flip preview: Menu → Preview, or press P.
   Renders every panel exactly as it will print (background, fit, adjustment and rotation),
   then shows the zine as a book whose pages can be turned.

   A maker page enables it by defining, before the user can open it:
     window.PREVIEW_PAGES = { order: [panel ids in reading order: front cover, page 1…n, back cover],
                              extra: [optional: two panel ids shown as a spread after the back cover, before returning to the front],
                              poster: 'id of the hidden-poster panel' };
   (a book), window.PREVIEW_SIXTEEN / PREVIEW_THIRTYTWO = { pages: { page number: panel id } } (the 16-page zine #1, see sixteen-view.js, and the 32-page zine, see thirtytwo-view.js; the 32-page one also names 'F' and 'B', the covers), window.PREVIEW_DOUBLING = { front, back, p1, p2, p3: panel ids, showNames } (the doubling zine, see doubling-view.js), window.PREVIEW_SPIRAL = { pages: { key: panel id }, turned: [keys of pages printed upside down], showNames } (the 40-page spiral zine, see spiral-view.js), window.PREVIEW_FOLDIN = { portrait: 'id of a portrait panel', leaves: [[front id, back id] …], landscape: [leaf indexes] }
   (the fold-in-pages book, see foldin-view.js), or window.PREVIEW_CUBE / PREVIEW_SOLID / PREVIEW_FACES (a 3D model, see cube-view.js),
   and adding a button with id="preview-button" and onclick="openPreview()" to its menu. */
(function () {
  'use strict';
  const MAX_SIDE = 1600;           // longest side, in pixels, of each rendered page
  const CUBE_SIDE = 1024;          // edge, in pixels, of each rendered cube face
  let dialog = null, hiddenDialog = null, opening = false;

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reportError = error => {
    const text = 'Preview failed: ' + (error && error.message || error);
    if (window.showErrorModal) window.showErrorModal(text); else console.error(text);
  };

  // --------------------------------------------
  // RENDERING THE PANELS
  // --------------------------------------------

  // Draw one panel upright at its physical proportions, mirroring the PDF export
  // (same geometry, fit, adjustment offsets and quarter-turns, but no imposition rotation).
  // noUpscale: never draw the picture larger than its own pixels (the page is made smaller instead).
  function paintPanel(panel, ratio, maxSide = MAX_SIDE, showName = false, noUpscale = false) {
    const { geometry, defaultCrop } = MakazeneEditor;
    let height = Math.round(maxSide / Math.max(1, ratio));
    const img = panel.querySelector('img');
    const shown = !!(img && img.naturalWidth && panel._imgBytes);
    const crop = panel._crop || defaultCrop();
    const g = shown ? geometry(img.naturalWidth, img.naturalHeight, ratio, 1, img.style.objectFit || 'cover', crop) : null;
    if (g && noUpscale && g.width * height > img.naturalWidth) height = Math.max(200, Math.round(img.naturalWidth / g.width));
    const width = Math.round(height * ratio);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = getComputedStyle(panel).backgroundColor;
    ctx.fillRect(0, 0, width, height);

    if (g) {
      ctx.save();
      ctx.translate(width / 2 + g.dx * height, height / 2 + g.dy * height);
      ctx.rotate(crop.turns * Math.PI / 2);
      ctx.drawImage(img, -g.width * height / 2, -g.height * height / 2, g.width * height, g.height * height);
      ctx.restore();
    }
    window.MakazeneText?.draw(ctx, panel._texts, ratio, height);
    if (showName) {                      // the page's name, as shown in the editor ("page 20", "Front cover"), in a label on the page
      const name = (panel.querySelector('.overlay-info')?.innerText || panel.id).replace(/\s+/g, ' ').replace(/ \d+:\d+$/, '').trim();       // without the aspect-ratio label
      let size = Math.round(height / 9);
      ctx.font = `bold ${size}px sans-serif`;
      const fit = (ctx.measureText(name).width + size * .9) / (width * .94);
      if (fit > 1) { size = Math.floor(size / fit); ctx.font = `bold ${size}px sans-serif`; }       // long names ("Back cover (page 25)") shrink to fit
      const tw = ctx.measureText(name).width, pad = size * .45;
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      ctx.fillRect(width / 2 - tw / 2 - pad, height / 2 - size * .8, tw + 2 * pad, size * 1.6);
      ctx.fillStyle = '#c00';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(name, width / 2, height / 2);
    }
    return canvas;
  }
  async function renderPanel(panel, ratio, maxSide = MAX_SIDE, showName = false) {
    const canvas = paintPanel(panel, ratio, maxSide, showName);
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Could not render a page.')), 'image/jpeg', 0.92));
    canvas.width = canvas.height = 0;
    const url = URL.createObjectURL(blob);
    const bitmap = new Image();
    bitmap.src = url;
    await bitmap.decode();
    return url;
  }

  // --------------------------------------------
  // THE BOOK
  // --------------------------------------------

  // images: URLs of the pages in reading order (even count); hiddenUrl: the hidden poster.
  // Returns a function that tears the book down.
  // extra (optional): [left url, right url] of a spread that follows the back cover. It is built as ordinary leaves of an extended book:
  // the back cover turns over to the left (14 on its reverse) to reveal 15, then page 15 turns over to show the front cover on its
  // reverse, and the closed front cover takes over. While a leaf of the extended part turns, the book is shown with its closed cover
  // on the right (like the front cover at the start), and at rest the back cover and the copy of the front cover stay on the left.
  function createBook(host, images, hiddenUrl, hiddenTrigger, extra) {
    const backPos = images.length / 2;       // position of the closed back cover
    let hiddenAtRest = -1;                   // index of the back-cover copy that is only seen while it turns
    if (extra) {
      hiddenAtRest = images.length;
      images = [...images, images[images.length - 1], extra[0], extra[1], images[0]];
    }
    const last = images.length / 2;          // number of positions after the closed front cover
    let swapped = false;                     // the back cover is being shown on the right page, about to turn (or just turned back)
    const closedRight = p => (p === backPos && !swapped) || p === last;
    host.innerHTML = `<div class="stage"><div class="book"><div class="stack left"></div><div class="stack right"></div><div class="sheet left"><img alt="" draggable="false"></div><div class="sheet right"><img alt="" draggable="false"></div><div class="cast left"></div><div class="cast right"></div><div class="curl"></div></div></div>`;
    const stage = host.querySelector('.stage'), book = host.querySelector('.book'), curl = host.querySelector('.curl'),
      left = host.querySelector('.sheet.left'), right = host.querySelector('.sheet.right'),
      sl = host.querySelector('.stack.left'), sr = host.querySelector('.stack.right'),
      shL = host.querySelector('.cast.left'), shR = host.querySelector('.cast.right');
    let pos = 0, busy = false, disposed = false;
    const N = 64;                            // strips per turning leaf
    const tilt = -.6;
    const rotation = p => tilt + (p === 0 || (p === backPos && swapped) ? -.35 : closedRight(p) ? .35 : 0);

    // Resting pages rise gently out of the gutter and flatten toward the outer edge. The tilt (TH radians at the spine,
    // falling off as (1-u)^2) is applied as lighting only, so the right page catches a little more light and the left a little less.
    const TH = .3, LX = -.42, LZ = .78;
    function curv(isRight, u) {
      const th = TH * Math.pow(1 - u, 2), s = Math.sin(th), c = Math.cos(th),
        sh = .62 + .38 * (((isRight ? -s : s) * LX + c * LZ) / LZ);
      return { dk: Math.max(0, 1 - sh), lt: Math.max(0, sh - 1) * 1.8 };
    }
    function curveCss(isRight) {
      const to = isRight ? 'right' : 'left', lt = [], dk = [];
      for (let k = 0; k <= 12; k++) {
        const u = k / 12, c = curv(isRight, u), at = `${(u * 100).toFixed(1)}%`;
        lt.push(`rgba(255,255,255,${c.lt.toFixed(3)}) ${at}`);
        dk.push(`rgba(18,12,6,${c.dk.toFixed(3)}) ${at}`);
      }
      return `linear-gradient(to ${to},${dk.join(',')}),linear-gradient(to ${to},${lt.join(',')})`;
    }
    left.style.setProperty('--curve', curveCss(false));
    right.style.setProperty('--curve', curveCss(true));

    function page(el, index) {
      el.hidden = index < 0 || index > images.length - 1 || index === hiddenAtRest;
      if (!el.hidden) { const img = el.firstElementChild; img.src = images[index]; img.alt = `Page ${index + 1}`; }
    }
    const center = p => p === 0 || (p === backPos && swapped) ? -.5 : closedRight(p) ? .5 : 0;
    function pose(p) {
      const w = stage.clientWidth / 2;
      book.style.transform = `translateX(${center(p) * w}px) rotate(${rotation(p)}deg)`;
    }
    function render() {
      page(left, pos * 2 - 1); page(right, pos * 2);
      sl.hidden = left.hidden; sr.hidden = right.hidden;
      pose(pos);
    }

    function turn(dir) {
      if (busy) return;
      if (extra) {
        if (pos === last && dir > 0) { pos = 0; render(); return; }
        if (pos === 0 && dir < 0) { pos = last; render(); }          // the closed front cover swaps sides without a visible change
      }
      if (pos + dir < 0 || pos + dir > last) return;
      const from = pos, to = pos + dir;
      // The back cover and its reverse, 14, are one leaf of the extended book, turning from the right to the left page.
      const backLeaf = extra && (dir > 0 ? from : to) === backPos;
      if (backLeaf) swapped = true;
      // Arrive at a position; the front-cover copy at the end of the extended book hands over to the real closed front cover.
      const arrive = () => { swapped = false; pos = to; if (extra && pos === last) pos = 0; render(); };
      if (reduced()) { arrive(); return; }
      busy = true;
      const w = stage.clientWidth / 2, h = stage.clientHeight, d = w / N,
        leaf = dir > 0 ? from : to, front = images[2 * leaf], back = images[2 * leaf + 1];
      // The two stationary pages underneath the sheet being turned.
      page(left, dir > 0 ? from * 2 - 1 : to * 2 - 1); page(right, dir > 0 ? to * 2 : from * 2);
      if (backLeaf) left.hidden = true;
      sl.hidden = left.hidden; sr.hidden = right.hidden;
      const strips = [];
      for (let i = 0; i < N; i++) {
        const s = document.createElement('div');
        s.className = 'strip'; s.style.width = `${d + .45}px`;
        for (const [rev, url] of [[false, front], [true, back]]) {
          const f = document.createElement('div');
          f.className = 'surface' + (rev ? ' reverse' : '');
          f.style.backgroundImage = `url('${url}')`;
          f.style.backgroundSize = `${w + .45}px ${h}px`;
          f.style.backgroundPosition = `${-(rev ? (N - 1 - i) : i) * d}px 0`;
          s.append(f);
        }
        curl.append(s); strips.push(s);
      }
      // Integrate a smoothly changing tangent angle along the paper. Each strip
      // begins at the preceding strip's endpoint, forming a continuous curved sheet.
      // Light comes from the upper left/front. K projects a point's height onto the page plane (shadow offset);
      // L is the light direction and H the half-vector (for a faint paper sheen), both in the x-z plane.
      const duration = 1150, start = performance.now(), K = .54, Lx = -.42, Lz = .78, Hx = -.23, Hz = .97,
        gut = u => u < .22 ? .32 * Math.pow(1 - u / .22, 2.4) : 0;
      // Soft shadow of the turning leaf on the page beneath: solid up to the leaf's projected edge, penumbra grows with height.
      function cast(el, hidden, ext, z, side) {
        if (hidden || ext < 1) { el.style.display = 'none'; return; }
        el.style.display = 'block';
        const pen = 5 + .32 * z, al = .36 * (1 - .45 * Math.min(1, z / w));
        el.style.background = `linear-gradient(to ${side},rgba(18,12,6,${al.toFixed(3)}) ${Math.max(0, ext - pen).toFixed(1)}px,rgba(18,12,6,0) ${(ext + pen).toFixed(1)}px)`;
      }
      function frame(now) {
        if (disposed) return;
        const t = Math.min(1, (now - start) / duration),
          e = (t * t * (3 - 2 * t) + .5 - .5 * Math.cos(Math.PI * t)) / 2, p = dir > 0 ? e : 1 - e;
        // Strong bend (free edge runs ahead of the spine side by up to ~1.65 rad mid-turn), but over the last half
        // of the turn air drag takes over: the bend eases off and the free edge trails slightly as the page settles.
        const sm = Math.min(1, Math.max(0, (e - .5) / .5)), drag = sm * sm * (3 - 2 * sm),
          bend = dir * Math.sin(Math.PI * e) * (1.95 - 3.6 * drag);
        let x = 0, z = 0, maxS = 0, minS = 0, zMax = 0, zMin = 0;
        for (let i = 0; i < N; i++) {
          const u = (i + .5) / N, a = Math.PI * p + bend * (u - .5), sa = Math.sin(a), ca = Math.cos(a), s = strips[i];
          s.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${-a}rad)`;
          // Shade each strip from its visible face normal (front face until it passes vertical, then the back).
          const sg = ca < 0 ? -1 : 1, nx = -sg * sa, nz = sg * ca,
            r = Math.max(0, nx * Lx + nz * Lz) / Lz, sh = .62 + .38 * r,
            sp = Math.max(0, Math.pow(Math.max(0, nx * Hx + nz * Hz), 48) - .23) * .14;
          const fw = Math.pow(Math.abs(ca), 3), g = gut(u) * fw, cr = curv(ca >= 0, u),
            dk = 1 - (1 - Math.max(0, 1 - sh)) * (1 - g) * (1 - cr.dk * fw),
            lt = Math.max(0, sh - 1) * 1.8 + sp + cr.lt * fw;
          s.style.setProperty('--dark', dk.toFixed(3)); s.style.setProperty('--light', lt.toFixed(3));
          x += d * ca; z += d * sa;
          const xs = x + z * K;
          if (xs > maxS) { maxS = xs; zMax = z; }
          if (xs < minS) { minS = xs; zMin = z; }
        }
        cast(shR, right.hidden, maxS, zMax, 'right'); cast(shL, left.hidden, -minS, zMin, 'left');
        const cx = (center(from) + (center(to) - center(from)) * e) * w, r0 = rotation(from), r1 = rotation(to);
        book.style.transform = `translateX(${cx}px) rotate(${r0 + (r1 - r0) * e}deg)`;
        if (t < 1) requestAnimationFrame(frame);
        else {
          curl.replaceChildren(); shL.style.display = shR.style.display = 'none'; busy = false; arrive();
        }
      }
      frame(start);
    }

    left.onclick = () => turn(-1);
    // With the extra spread the book is circular: an empty side of the stage also turns on or back.
    if (extra) stage.onclick = e => {
      if (e.target.closest('.sheet, .stack')) return;
      const toRight = e.clientX > stage.getBoundingClientRect().left + stage.clientWidth / 2;
      if (toRight ? right.hidden : left.hidden) turn(toRight ? 1 : -1);
    };
    right.onclick = () => turn(1);
    hiddenTrigger.onclick = () => openHidden(hiddenTrigger, hiddenUrl);
    function keyboard(e) {
      if (hiddenDialog.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) hiddenTrigger.click(); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    const observer = new ResizeObserver(() => { if (!busy) pose(pos); });
    observer.observe(stage);
    render();
    const dispose = () => { disposed = true; observer.disconnect(); document.removeEventListener('keydown', keyboard); };
    dispose.go = turn;
    return dispose;
  }

  // --------------------------------------------
  // THE HIDDEN POSTER
  // --------------------------------------------

  // The hidden page flies out of the "Hidden page" link, settles with a tiny overshoot, and flies back on close.
  let closing = false, trigger = null;
  const hiddenImage = () => hiddenDialog.querySelector('img');
  function fromTrigger() {
    const t = trigger?.getBoundingClientRect(), i = hiddenImage().getBoundingClientRect();
    if (!t || !i.width) return { dx: 0, dy: 0 };
    return { dx: t.left + t.width / 2 - (i.left + i.width / 2), dy: t.top + t.height / 2 - (i.top + i.height / 2) };
  }
  function openHidden(source, src) {
    trigger = source; hiddenImage().src = src; closing = false; hiddenDialog.classList.remove('closing');
    if (!hiddenDialog.open) hiddenDialog.showModal();
    if (reduced()) return;
    const { dx, dy } = fromTrigger();
    hiddenImage().animate([
      { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(-9deg)`, opacity: 0, offset: 0 },
      { opacity: 1, offset: .2 },
      { transform: 'translate(0,0) scale(1.035) rotate(.7deg)', opacity: 1, offset: .78 },
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 1 }
    ], { duration: 680, easing: 'cubic-bezier(.22,.8,.25,1)' });
  }
  function closeHidden() {
    if (!hiddenDialog.open || closing) return;
    if (reduced()) { hiddenDialog.close(); return; }
    closing = true; hiddenDialog.classList.add('closing');
    const { dx, dy } = fromTrigger();
    const a = hiddenImage().animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(7deg)`, opacity: 0 }
    ], { duration: 420, easing: 'cubic-bezier(.5,0,.85,.4)', fill: 'forwards' });
    a.onfinish = () => { hiddenDialog.close(); a.cancel(); };
  }

  // ⟨ ⟩ buttons either side of a page-flip book: they call go(-1) / go(1) on the book.
  function addNav(host, go) {
    const chevron = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const make = (dir, label, d) => Object.assign(document.createElement('button'), { type: 'button', className: 'sx-nav', ariaLabel: label, innerHTML: chevron(d), onclick: () => go(dir) });
    const row = document.createElement('div');
    row.className = 'sx';
    host.before(row);
    row.append(make(-1, 'Back', 'M18 3 5 20l13 17'), host, make(1, 'Next', 'M6 3l13 17L6 37'));
  }

  // --------------------------------------------
  // OPENING AND CLOSING
  // --------------------------------------------

  // The configuration of this page: which kind of view it has, and the panels it shows.
  function configs() {
    const thirtytwo = window.PREVIEW_THIRTYTWO, sixteen = window.PREVIEW_SIXTEEN || thirtytwo, foldin = window.PREVIEW_FOLDIN, doubling = window.PREVIEW_DOUBLING, spiral = window.PREVIEW_SPIRAL, book = window.PREVIEW_PAGES, cubeConfig = window.PREVIEW_CUBE, solidConfig = window.PREVIEW_SOLID, facesConfig = window.PREVIEW_FACES;
    return { thirtytwo, sixteen, foldin, doubling, spiral, book, cubeConfig, solidConfig, facesConfig, model: cubeConfig || solidConfig || facesConfig };    // model: a 3D model rather than a book
  }

  // Where the pictures come from. In the editor every panel is drawn as it prints; in an exported viewer (see export-viewer.js) they are
  // inside the page. ratio(id): a page's width / height. url(id, ratio, maxSide, showName): the picture of a panel.
  const editorSource = {
    ratio: id => MakazeneEditor.frameRatio(document.getElementById(id)),
    url: async (id, ratio, maxSide, showName) => { await window.MakazeneText?.ready(); return renderPanel(document.getElementById(id), ratio, maxSide, showName); }
  };

  // Ask source for every picture the view shows (their urls are also added to `urls`); returns what the view is built from.
  async function gather(source, urls) {
    const { thirtytwo, sixteen, foldin, doubling, spiral, book, cubeConfig, solidConfig, facesConfig, model } = configs();
    let ratio = 1, cubeUrls = null, modelFaces = null;
    const foldinLeaves = [], sixteenUrls = {}, doublingUrls = {}, spiralUrls = {};
    if (model) {
      modelFaces = cubeConfig ? MakazeneCube.cubeFaces(cubeConfig.faces) : solidConfig ? MakazeneCube.foldNet(solidConfig.net).faces : facesConfig.faces;
      cubeUrls = {};
      // One image per panel; a panel shown in quarters (the carousel's bottom image) is rendered larger.
      const shown = new Map();
      for (const [id, f] of Object.entries(modelFaces)) shown.set(f.image || id, shown.get(f.image || id) || !!f.quadrant);
      for (const [id, quarters] of shown) {
        const url = await source.url(id, 1, quarters ? 2 * CUBE_SIDE : CUBE_SIDE);
        cubeUrls[id] = url; urls.push(url);
      }
    } else if (sixteen) {
      ratio = source.ratio(sixteen.pages[1]);
      for (const [n, id] of Object.entries(sixteen.pages)) {
        const url = await source.url(id, source.ratio(id), MAX_SIDE, !!sixteen.showNames);
        urls.push(url); sixteenUrls[n] = url;
      }
    } else if (doubling) {
      for (const key of ['front', 'back', 'p1', 'p2', 'p3']) {
        const url = await source.url(doubling[key], source.ratio(doubling[key]), MAX_SIDE, !!doubling.showNames);
        urls.push(url); doublingUrls[key] = url;
      }
    } else if (spiral) {
      for (const [key, id] of Object.entries(spiral.pages)) {
        const url = await source.url(id, source.ratio(id), MAX_SIDE, !!spiral.showNames);
        urls.push(url); spiralUrls[key] = url;
      }
    } else if (foldin) {
      const portrait = source.ratio(foldin.portrait);
      ratio = portrait;
      for (const [front, back] of foldin.leaves) {
        const pair = [];
        for (const id of [front, back]) {
          const url = await source.url(id, source.ratio(id), MAX_SIDE);
          urls.push(url); pair.push(url);
        }
        foldinLeaves.push(pair);
      }
    } else {
      ratio = source.ratio(book.order[0]);
      for (const id of book.order) urls.push(await source.url(id, ratio, MAX_SIDE));
      for (const id of book.extra || []) urls.push(await source.url(id, ratio, MAX_SIDE));
      urls.push(await source.url(book.poster, source.ratio(book.poster), MAX_SIDE));
    }
    return { ratio, cubeUrls, modelFaces, foldinLeaves, sixteenUrls, doublingUrls, spiralUrls };
  }

  // source: where the pictures come from; standalone: the preview of an exported viewer, which has no Close button and never goes away.
  async function openPreview(source = editorSource, standalone = false) {
    const { thirtytwo, sixteen, foldin, doubling, spiral, book, cubeConfig, solidConfig, facesConfig, model } = configs();
    if (!(book || foldin || doubling || spiral || sixteen || model) || opening || dialog) return;
    opening = true;
    // Rendering the pages can take a moment: say so, unless it is quick.
    let notice = null;
    const noticeTimer = setTimeout(() => {
      notice = document.createElement('div');
      notice.id = 'zp-working';
      notice.setAttribute('role', 'status');
      notice.innerHTML = '<span>Generating preview<span class="dots"></span></span>';
      document.body.append(notice);
    }, 250);
    const urls = [];
    try {
      const { ratio, cubeUrls, modelFaces, foldinLeaves, sixteenUrls, doublingUrls, spiralUrls } = await gather(source, urls);

      // 2. Dialog with the view and its buttons
      const previousFocus = document.activeElement;
      dialog = document.createElement('dialog');
      dialog.id = 'zine-preview';
      dialog.classList.toggle('cube-preview', !!model);
      dialog.classList.toggle('foldin', !!foldin);
      dialog.classList.toggle('sixteen', !!sixteen);
      dialog.classList.toggle('nav', !!(foldin || book));
      dialog.setAttribute('aria-label', model ? '3D preview' : 'Zine preview. Click a page or use the arrow keys to turn pages.');
      dialog.innerHTML = '<div class="zp-main"><section class="zine" aria-label="Preview"></section></div>';
      const zine = dialog.querySelector('.zine');
      const host = document.createElement('div');
      host.className = 'zp-host';
      zine.append(host);
      const links = document.createElement('div');
      links.className = 'viewer-links';
      const button = text => Object.assign(document.createElement('button'), { type: 'button', textContent: text });
      const closeButton = standalone ? null : button('Close preview');
      let dispose;
      document.body.append(dialog);
      if (model) {
        const resetButton = button('Reset view');
        const foldButton = facesConfig?.pose ? button('Fold') : null;
        if (foldButton) foldButton.setAttribute('aria-pressed', 'false');
        links.append(...[foldButton, resetButton, closeButton].filter(Boolean));
        const hint = document.createElement('p');
        hint.className = 'zp-hint';
        hint.textContent = 'Drag to rotate · scroll or pinch to zoom · right-drag, Shift-drag or two fingers to move' + (foldButton ? ' · F folds and unfolds' : '');
        zine.append(links, hint);
        dialog.showModal();
        dispose = window.MakazeneCube.create(host, cubeUrls, modelFaces, resetButton, facesConfig?.pose ? { pose: facesConfig.pose, foldButton } : {});
      } else if (sixteen) {
        zine.style.setProperty('--r', String(ratio));
        zine.style.setProperty('--cap', Math.round(390 * Math.max(1, ratio * 1.4)) + 'px');
        if (closeButton) links.append(closeButton);
        const hint = document.createElement('p');
        hint.className = 'zp-hint';
        hint.textContent = 'Click ⟨ ⟩ or use the arrow keys to move along the zine and back.';
        zine.append(links, hint);
        dialog.showModal();
        dispose = (thirtytwo ? window.MakazeneThirtyTwo : window.MakazeneSixteen).create(host, { urls: sixteenUrls });
      } else if (doubling) {
        if (closeButton) links.append(closeButton);
        zine.append(links);
        dialog.showModal();
        dispose = window.MakazeneDoubling.create(host, { urls: doublingUrls });
        addNav(host, dispose.go);
      } else if (spiral) {
        if (closeButton) links.append(closeButton);
        zine.append(links);
        dialog.showModal();
        dispose = window.MakazeneSpiral.create(host, { urls: spiralUrls, turned: spiral.turned });
        addNav(host, dispose.go);
      } else if (foldin) {
        zine.style.setProperty('--r', String(ratio));
        zine.style.setProperty('--cap', Math.round(390 * Math.max(1, ratio * 1.4)) + 'px');
        if (closeButton) links.append(closeButton);
        const hint = document.createElement('p');
        hint.className = 'zp-hint';
        hint.textContent = 'Click a page, ⟨ ⟩ or use the arrow keys to turn pages. Landscape pages fold in and open out as you go.';
        zine.append(links, hint);
        dialog.showModal();
        dispose = window.MakazeneFoldIn.create(host, { leaves: foldinLeaves, landscape: foldin.landscape });
        addNav(host, dispose.go);
      } else {
        zine.style.setProperty('--r', String(ratio));
        zine.style.setProperty('--cap', Math.round(390 * Math.max(1, ratio * 1.4)) + 'px');
        const hiddenButton = button('Hidden page');
        links.append(...[hiddenButton, closeButton].filter(Boolean));
        zine.append(links);
        hiddenDialog = document.createElement('dialog');
        hiddenDialog.id = 'zp-hidden';
        hiddenDialog.setAttribute('aria-label', 'Hidden page');
        hiddenDialog.innerHTML = '<img alt="Hidden page">';
        hiddenDialog.addEventListener('click', closeHidden);
        hiddenDialog.addEventListener('cancel', e => { e.preventDefault(); closeHidden(); });
        hiddenDialog.addEventListener('close', () => { closing = false; hiddenDialog.classList.remove('closing'); trigger?.focus(); });
        document.body.append(hiddenDialog);
        dialog.showModal();
        const nExtra = book?.extra?.length || 0;
        dispose = createBook(host, urls.slice(0, urls.length - 1 - nExtra), urls[urls.length - 1], hiddenButton, nExtra ? urls.slice(urls.length - 1 - nExtra, -1) : null);
        addNav(host, dispose.go);
      }

      // 3. Tear down on close
      if (closeButton) closeButton.onclick = () => dialog.close();
      if (standalone) dialog.addEventListener('cancel', event => event.preventDefault());       // Escape does not close an exported viewer
      dialog.addEventListener('close', () => {
        dispose();
        if (hiddenDialog?.open) hiddenDialog.close();
        dialog.remove(); hiddenDialog?.remove();
        dialog = hiddenDialog = null;
        urls.forEach(url => URL.revokeObjectURL(url));
        const target = previousFocus && document.contains(previousFocus) ? previousFocus : document.getElementById('menu-toggle');
        target?.focus({ preventScroll: true });
      });
    } catch (error) {
      urls.forEach(url => URL.revokeObjectURL(url));
      dialog?.remove(); hiddenDialog?.remove(); dialog = hiddenDialog = null;
      reportError(error);
    } finally { opening = false; clearTimeout(noticeTimer); notice?.remove(); }
  }
  window.openPreview = () => openPreview();

  // An exported viewer (export-viewer.js) holds its pictures as base64 text in window.MAKAZENE_STANDALONE = { ratios: { panel id: width / height }, images: { panel id: base64 JPEG } }
  // and the page's own PREVIEW_* configuration; it opens this preview as soon as the page has loaded.
  function standaloneSource(payload) {
    const blobUrl = text => {
      const binary = atob(text), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    };
    const cache = {};
    return {
      ratio: id => payload.ratios[id],
      url: async id => {
        if (!cache[id]) {
          cache[id] = blobUrl(payload.images[id]);
          const picture = new Image();
          picture.src = cache[id];
          await picture.decode();
        }
        return cache[id];
      }
    };
  }
  if (window.MAKAZENE_STANDALONE) {
    const payload = window.MAKAZENE_STANDALONE;
    for (const [name, value] of Object.entries(payload.config || {})) window[name] = value;
    addEventListener('DOMContentLoaded', () => openPreview(standaloneSource(payload), true));
  }

  // For "Create shareable zine" (export-viewer.js): the pictures this page's preview shows, as [{ id, ratio, maxSide, quarters }] (nothing is drawn).
  window.MakazenePreviewPanels = async () => {
    const list = [];
    await gather({ ratio: editorSource.ratio, url: async (id, ratio, maxSide) => { list.push({ id, ratio, maxSide }); return ''; } }, []);
    return list;
  };

  // For "Create video" (export-video.js): a panel drawn as it will print, as a canvas at most maxSide pixels on its longest side (a picture is never enlarged).
  window.MakazenePanelCanvas = (panel, maxSide) => paintPanel(panel, MakazeneEditor.frameRatio(panel), maxSide, false, true);

  // For "Create shareable zine" (export-viewer.js): a panel as a JPEG, base64 encoded, at most maxSide pixels on its longest side (and never enlarging its picture).
  window.MakazeneRenderPanel = (panel, maxSide, quality) => {
    const canvas = paintPanel(panel, MakazeneEditor.frameRatio(panel), maxSide, false, true);
    const data = canvas.toDataURL('image/jpeg', quality);
    canvas.width = canvas.height = 0;
    return data.slice(data.indexOf(',') + 1);
  };

  // For the "Instructions how to make" guides: a page that has an image or a background colour is drawn on the sheet as it will print,
  // instead of showing the page's name. render(pages, panelId) resolves, once every page is drawn, to
  // { fill(root) puts the drawings into the .mk-label[data-page] elements of root, free() releases them }.
  window.MakazeneGuideImages = {
    async render(pages, panelId) {
      const urls = {};
      let notice = null;
      const timer = setTimeout(() => {
        notice = document.createElement('div'); notice.id = 'zp-working'; notice.setAttribute('role', 'status');
        notice.innerHTML = '<span>Generating preview<span class="dots"></span></span>'; document.body.append(notice);
      }, 250);
      try { await draw(); } finally { clearTimeout(timer); notice?.remove(); }
      async function draw() {
      for (const page of pages) {
        const panel = document.getElementById(panelId(page));
        if (!panel) continue;
        const img = panel.querySelector('img');
        if (!(img && img.naturalWidth && panel._imgBytes) && !panel.style.backgroundColor && !panel._texts?.length) continue;
        try { urls[page] = await renderPanel(panel, MakazeneEditor.frameRatio(panel), 700); } catch (error) { console.error(error); }
      }
      }
      return {
        fill(root) {
          for (const l of root.querySelectorAll('.mk-label[data-page]')) {
            const url = urls[l.dataset.page];
            if (url) { l.classList.add('has-img'); l.innerHTML = `<img alt="" src="${url}">`; }
          }
        },
        urls,                                          // page → picture URL, for guides that show part of a page
        free() { Object.values(urls).forEach(u => URL.revokeObjectURL(u)); }
      };
    }
  };

  // Key P opens the preview from the editor and closes it again.
  document.addEventListener('keydown', event => {
    if (window.MAKAZENE_STANDALONE || event.key.toLowerCase() !== 'p' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (dialog) {
      if (!hiddenDialog?.open && !event.repeat) { event.preventDefault(); dialog.close(); }
      return;
    }
    if (!(window.PREVIEW_PAGES || window.PREVIEW_FOLDIN || window.PREVIEW_DOUBLING || window.PREVIEW_SPIRAL || window.PREVIEW_SIXTEEN || window.PREVIEW_THIRTYTWO || window.PREVIEW_CUBE || window.PREVIEW_SOLID || window.PREVIEW_FACES) || event.repeat || event.target.isContentEditable || event.target.closest?.('input, textarea, select') ||
        document.querySelector('dialog[open], #instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden]), .clr-picker.clr-open')) return;
    event.preventDefault();
    const panel = document.getElementById('menu-panel');
    if (panel && !panel.hidden) {
      panel.hidden = true;
      document.getElementById('menu-toggle')?.setAttribute('aria-expanded', 'false');
    }
    openPreview();
  });

  // Show the shortcut in the menu, like the other commands.
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('preview-button');
    if (!button) return;
    const hint = document.createElement('kbd');
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = 'P';
    button.setAttribute('aria-keyshortcuts', 'p');
    button.append(hint);
  });
})();
