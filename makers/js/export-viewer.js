/* Menu → Create shareable zine (every zine that has a Preview; shortcut ⌘⇧E, or Ctrl+Shift+E): downloads one self-contained makazene-<name>.html that shows the zine, to look at
   in any browser or put on a web page to share it.

   A book with a hidden poster (the 8-page wonders, the 12-page wonder, the 16-page zine #2) gets the viewer below: a book whose pages turn, with a
   "Hidden page" link for the poster. Every other zine (the other 16- and 32-page zines, the fold-in-pages zine, the doubling and spiral zines, the cube,
   the solids, the carousels) gets Menu → Preview itself: the page copies the scripts and stylesheet of its own preview (the text of those files is kept in
   viewer-sources.js, made by tools/viewer_sources.py, and loaded when it is needed) together with the pictures, and opens the preview as soon as it is loaded.

   The pictures are drawn as they will print (background, fit, adjustment, rotation, see preview.js) and optimised for the screen:
   pages at most 1000 × 1400 pixels, JPEG quality 80; the hidden poster at most 1500 × 2100, quality 85 (the same sizes that
   optimise_zines.py uses for a folder of zines; landscape pages the other way round). A picture is never enlarged. They travel inside the file as base64 text.

   The book viewer works for any even number of pages, whatever the shape of the pages.
   The page defines window.PREVIEW_PAGES = { order: [panel ids, front cover … back cover], poster: panel id } (see preview.js). */
(function () {
  'use strict';
  const BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');       // the folder of the scripts
  const PAGE = { long: 1400, short: 1000, quality: .8 }, POSTER = { long: 2100, short: 1500, quality: .85 };
  // The longest side a picture may have: at most long, and at most short on its shorter side.
  const longest = (panel, size) => { const r = MakazeneEditor.frameRatio(panel); return Math.min(size.long, Math.round(size.short * Math.max(r, 1 / r))); };

  // The viewer. It is written here as an ordinary function and sent to the file as its own source text, so it cannot use anything outside it.
  // data: { pages: [base64 JPEGs: front cover, the pages, back cover (an even number)], hidden: a base64 JPEG or null, ratio: a page's width / height }
  function zineViewer(data) {
    const gallery = document.querySelector('#gallery'), modal = document.querySelector('#modal'), modalImage = modal.querySelector('img');
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const toUrl = text => {
      const binary = atob(text), bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    };
    const images = data.pages.map(toUrl), last = images.length / 2, hiddenUrl = data.hidden ? toUrl(data.hidden) : null;
    const load = src => new Promise(resolve => {
      const img = new Image();
      img.onload = async () => { try { await img.decode(); } catch (e) { /* shown anyway */ } resolve(img); };
      img.onerror = () => resolve(null);
      img.src = src;
    });
    Promise.all([...images, hiddenUrl].filter(Boolean).map(load)).then(list => {
      if (list.some(img => !img)) { gallery.textContent = 'Could not load the images.'; return; }
      createZine();
    });

    let modalTrigger = null, closing = false;
    function createZine() {
      const item = document.createElement('section');
      item.className = 'zine'; item.setAttribute('aria-label', 'Zine');
      item.style.setProperty('--r', String(data.ratio)); item.style.setProperty('--cap', Math.round(390 * Math.max(1, data.ratio * 1.4)) + 'px');
      item.innerHTML = '<div class="stage"><div class="book"><div class="stack left"></div><div class="stack right"></div><div class="sheet left"><img alt="" draggable="false"></div><div class="sheet right"><img alt="" draggable="false"></div><div class="cast left"></div><div class="cast right"></div><div class="curl"></div></div></div>' +
        (hiddenUrl ? '<div class="viewer-links"><button type="button" class="hidden-page">Hidden page</button></div>' : '');
      gallery.append(item);
      const stage = item.querySelector('.stage'), book = item.querySelector('.book'), curl = item.querySelector('.curl'), left = item.querySelector('.sheet.left'), right = item.querySelector('.sheet.right');
      const sl = item.querySelector('.stack.left'), sr = item.querySelector('.stack.right'), shL = item.querySelector('.cast.left'), shR = item.querySelector('.cast.right');
      let pos = 0, busy = false;
      const N = 64, tilt = -.6;
      const rotation = p => tilt + (p === 0 ? -.35 : p === last ? .35 : 0);
      // Resting pages rise gently out of the gutter and flatten toward the outer edge. The tilt (TH radians at the spine,
      // falling off as (1-u)^2) is applied as lighting only, so the right page catches a little more light and the left a little less.
      const TH = .3, LX = -.42, LZ = .78;
      function curv(isRight, u) {
        const th = TH * Math.pow(1 - u, 2), s = Math.sin(th), c = Math.cos(th), sh = .62 + .38 * (((isRight ? -s : s) * LX + c * LZ) / LZ);
        return { dk: Math.max(0, 1 - sh), lt: Math.max(0, sh - 1) * 1.8 };
      }
      function curveCss(isRight) {
        const to = isRight ? 'right' : 'left', lt = [], dk = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12, c = curv(isRight, u), at = `${(u * 100).toFixed(1)}%`;
          lt.push(`rgba(255,255,255,${c.lt.toFixed(3)}) ${at}`); dk.push(`rgba(18,12,6,${c.dk.toFixed(3)}) ${at}`);
        }
        return `linear-gradient(to ${to},${dk.join(',')}),linear-gradient(to ${to},${lt.join(',')})`;
      }
      left.style.setProperty('--curve', curveCss(false)); right.style.setProperty('--curve', curveCss(true));

      function page(el, index) {
        el.hidden = index < 0 || index >= images.length;
        if (!el.hidden) { const img = el.firstElementChild; img.src = images[index]; img.alt = `Page ${index + 1}`; }
      }
      const center = p => p === 0 ? -.5 : p === last ? .5 : 0;
      function pose(p) { const w = stage.clientWidth / 2; book.style.transform = `translateX(${center(p) * w}px) rotate(${rotation(p)}deg)`; }
      function render() { page(left, pos * 2 - 1); page(right, pos * 2); sl.hidden = left.hidden; sr.hidden = right.hidden; pose(pos); }
      function turn(dir) {
        if (busy || pos + dir < 0 || pos + dir > last) return;
        const from = pos, to = pos + dir;
        if (reduced()) { pos = to; render(); return; }
        busy = true;
        const w = stage.clientWidth / 2, h = stage.clientHeight, d = w / N, leaf = dir > 0 ? from : to, front = images[2 * leaf], back = images[2 * leaf + 1];
        // The two stationary pages underneath the sheet being turned.
        page(left, dir > 0 ? from * 2 - 1 : to * 2 - 1); page(right, dir > 0 ? to * 2 : from * 2); sl.hidden = left.hidden; sr.hidden = right.hidden;
        const strips = [];
        for (let i = 0; i < N; i++) {
          const s = document.createElement('div'); s.className = 'strip'; s.style.width = `${d + .45}px`;
          for (const [rev, url] of [[false, front], [true, back]]) {
            const f = document.createElement('div'); f.className = 'surface' + (rev ? ' reverse' : '');
            f.style.backgroundImage = `url('${url}')`; f.style.backgroundSize = `${w + .45}px ${h}px`; f.style.backgroundPosition = `${-(rev ? (N - 1 - i) : i) * d}px 0`;
            s.append(f);
          }
          curl.append(s); strips.push(s);
        }
        // Integrate a smoothly changing tangent angle along the paper. Each strip begins at the preceding strip's endpoint, forming a continuous curved sheet.
        // Light comes from the upper left/front. K projects a point's height onto the page plane (shadow offset);
        // L is the light direction and H the half-vector (for a faint paper sheen), both in the x-z plane.
        const duration = 1150, start = performance.now(), K = .54, Lx = -.42, Lz = .78, Hx = -.23, Hz = .97, gut = u => u < .22 ? .32 * Math.pow(1 - u / .22, 2.4) : 0;
        // Soft shadow of the turning leaf on the page beneath: solid up to the leaf's projected edge, penumbra grows with height.
        function cast(el, hidden, ext, z, side) {
          if (hidden || ext < 1) { el.style.display = 'none'; return; }
          el.style.display = 'block';
          const pen = 5 + .32 * z, al = .36 * (1 - .45 * Math.min(1, z / w));
          el.style.background = `linear-gradient(to ${side},rgba(18,12,6,${al.toFixed(3)}) ${Math.max(0, ext - pen).toFixed(1)}px,rgba(18,12,6,0) ${(ext + pen).toFixed(1)}px)`;
        }
        function frame(now) {
          const t = Math.min(1, (now - start) / duration), e = (t * t * (3 - 2 * t) + .5 - .5 * Math.cos(Math.PI * t)) / 2, p = dir > 0 ? e : 1 - e;
          // Strong bend as before (free edge runs ahead of the spine side by up to ~1.65 rad mid-turn), but over the last half
          // of the turn air drag takes over: the bend eases off and the free edge trails slightly as the page settles.
          const sm = Math.min(1, Math.max(0, (e - .5) / .5)), drag = sm * sm * (3 - 2 * sm), bend = dir * Math.sin(Math.PI * e) * (1.95 - 3.6 * drag);
          let x = 0, z = 0, maxS = 0, minS = 0, zMax = 0, zMin = 0;
          for (let i = 0; i < N; i++) {
            const u = (i + .5) / N, a = Math.PI * p + bend * (u - .5), sa = Math.sin(a), ca = Math.cos(a), s = strips[i];
            s.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${-a}rad)`;
            // Shade each strip from its visible face normal (front face until it passes vertical, then the back).
            const sg = ca < 0 ? -1 : 1, nx = -sg * sa, nz = sg * ca, r = Math.max(0, nx * Lx + nz * Lz) / Lz, sh = .62 + .38 * r, sp = Math.max(0, Math.pow(Math.max(0, nx * Hx + nz * Hz), 48) - .23) * .14;
            const fw = Math.pow(Math.abs(ca), 3), g = gut(u) * fw, cr = curv(ca >= 0, u), dk = 1 - (1 - Math.max(0, 1 - sh)) * (1 - g) * (1 - cr.dk * fw), lt = Math.max(0, sh - 1) * 1.8 + sp + cr.lt * fw;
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
          else { curl.replaceChildren(); shL.style.display = shR.style.display = 'none'; pos = to; busy = false; render(); }
        }
        frame(start);
      }

      left.onclick = () => turn(-1);
      right.onclick = () => turn(1);
      const hiddenLink = item.querySelector('.hidden-page');
      if (hiddenLink) hiddenLink.onclick = () => openHidden(hiddenLink, hiddenUrl);
      document.addEventListener('keydown', e => {
        if (modal.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && hiddenLink) hiddenLink.click(); return; }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1);
      });
      // Swiping sideways on the book turns a page (touch screens); mostly-vertical drags are left to the page scroll.
      let swipe = null;
      stage.addEventListener('touchstart', e => { swipe = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
      stage.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });
      stage.addEventListener('touchend', e => {
        if (!swipe || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y, fast = Date.now() - swipe.t < 800;
        swipe = null;
        if (fast && Math.abs(dx) >= 45 && Math.abs(dx) > 1.6 * Math.abs(dy)) turn(dx < 0 ? 1 : -1);
      }, { passive: true });
      new ResizeObserver(() => { if (!busy) pose(pos); }).observe(stage);
      render();
    }

    // The hidden page flies out of the "Hidden page" link, settles with a tiny overshoot, and flies back on close.
    function fromTrigger() {
      const t = modalTrigger?.getBoundingClientRect(), i = modalImage.getBoundingClientRect();
      if (!t || !i.width) return { dx: 0, dy: 0 };
      return { dx: t.left + t.width / 2 - (i.left + i.width / 2), dy: t.top + t.height / 2 - (i.top + i.height / 2) };
    }
    function openHidden(trigger, src) {
      modalTrigger = trigger; modalImage.src = src; closing = false; modal.classList.remove('closing');
      if (!modal.open) modal.showModal();
      if (reduced()) return;
      const { dx, dy } = fromTrigger();
      modalImage.animate([
        { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(-9deg)`, opacity: 0, offset: 0 },
        { opacity: 1, offset: .2 },
        { transform: 'translate(0,0) scale(1.035) rotate(.7deg)', opacity: 1, offset: .78 },
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 1 }
      ], { duration: 680, easing: 'cubic-bezier(.22,.8,.25,1)' });
    }
    function closeHidden() {
      if (!modal.open || closing) return;
      if (reduced()) { modal.close(); return; }
      closing = true; modal.classList.add('closing');
      const { dx, dy } = fromTrigger();
      const a = modalImage.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) scale(.1) rotate(7deg)`, opacity: 0 }
      ], { duration: 420, easing: 'cubic-bezier(.5,0,.85,.4)', fill: 'forwards' });
      a.onfinish = () => { modal.close(); a.cancel(); };
    }
    modal.addEventListener('click', closeHidden);
    modal.addEventListener('cancel', e => { e.preventDefault(); closeHidden(); });
    modal.addEventListener('close', () => { closing = false; modal.classList.remove('closing'); modalTrigger?.focus(); });
  }

  const CSS = `*{box-sizing:border-box}body{margin:0;min-height:100dvh;background-color:#d8d5cc;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.72' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23766d5d' opacity='.13' filter='url(%23n)' d='M0 0h180v180H0z'/%3E%3C/svg%3E"),radial-gradient(ellipse at 42% 25%,#efede5,#d1cdc2 85%);color:#403d36;font:14px Georgia,serif}main{width:100%;padding:26px 12px 18px;text-align:center}.stage{--w:min(43vw,44vh,390px);--h:calc(var(--w)/var(--r,.7143));width:calc(var(--w)*2);height:var(--h);margin:30px auto 24px;position:relative;touch-action:pan-y}.book{position:absolute;inset:0;transform-style:preserve-3d;perspective:1600px;perspective-origin:50% 50%}.sheet{position:absolute;top:0;width:var(--w);height:var(--h);background:#f4efe4;cursor:pointer;box-shadow:none;overflow:hidden}.sheet img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none}.left{right:50%}.right{left:50%}.sheet[hidden]{display:none}.stack{position:absolute;top:0;height:100%;width:var(--w);background:transparent;box-shadow:0 8px 14px #332b2538,0 19px 32px #332b251c;pointer-events:none}.stack.left{right:50%}.stack.right{left:50%}.stack[hidden]{display:none}.curl{position:absolute;left:50%;top:0;width:0;height:100%;transform-style:preserve-3d;transform:translateZ(.6px);pointer-events:none}.strip{position:absolute;top:0;height:100%;transform-origin:0 50%;transform-style:preserve-3d}.surface{position:absolute;inset:0;backface-visibility:hidden;background-repeat:no-repeat;background-color:transparent;overflow:hidden}.surface.reverse{transform:rotateY(180deg)}.sheet.left{right:calc(50% - .6px);width:calc(var(--w) + .6px)}.sheet.right{left:calc(50% - .6px);width:calc(var(--w) + .6px)}.surface::before,.surface::after{content:'';position:absolute;inset:0;pointer-events:none}.surface::before{background:#120c06;opacity:var(--dark,0);z-index:1}.surface::after{background:#fff;opacity:var(--light,0);z-index:2}.sheet::after{content:'';position:absolute;inset:0;pointer-events:none}.sheet.left::after{background:var(--curve,linear-gradient(#0000,#0000)),linear-gradient(to left,rgba(18,12,6,.32) 0,rgba(18,12,6,.254) 2%,rgba(18,12,6,.173) 5%,rgba(18,12,6,.09) 9%,rgba(18,12,6,.028) 14%,rgba(18,12,6,0) 22%)}.sheet.right::after{background:var(--curve,linear-gradient(#0000,#0000)),linear-gradient(to right,rgba(18,12,6,.32) 0,rgba(18,12,6,.254) 2%,rgba(18,12,6,.173) 5%,rgba(18,12,6,.09) 9%,rgba(18,12,6,.028) 14%,rgba(18,12,6,0) 22%)}.cast{position:absolute;top:0;width:var(--w);height:100%;pointer-events:none;display:none;overflow:hidden;transform:translateZ(.25px)}button{font:inherit;color:inherit;background:transparent;border:0;padding:7px 15px;cursor:pointer}button:hover:not(:disabled){background:#6c615513}button:disabled{opacity:.28;cursor:default}button:focus-visible{outline:2px solid #555;outline-offset:4px}dialog{border:0;padding:0;background:transparent;max-width:94vw;max-height:94dvh;overflow:visible}dialog::backdrop{background:#161616d9;backdrop-filter:blur(5px)}dialog img{display:block;max-width:90vw;max-height:88dvh;object-fit:contain;box-shadow:0 8px 40px #0008}
main{min-height:100dvh;margin:auto;padding:30px 12px;display:grid;place-items:center}.zine{width:100%}
.zine{position:relative;min-width:0;display:grid;place-items:center;container-type:inline-size}
.stage{--w:min(calc((100cqw - 18px)/2),var(--cap,390px),calc(61.6vh*var(--r,.7143)));margin:0 auto;touch-action:pan-y;user-select:none}
@media(max-width:600px){main{padding:30px 12px;gap:48px}}
.hidden-page{margin-top:24px;font-style:italic;text-decoration:underline;text-underline-offset:5px;letter-spacing:.02em}
.viewer-links{display:flex;justify-content:center;gap:20px;margin-top:24px;flex-wrap:wrap}
.viewer-links button{margin:0;font-style:italic;text-decoration:underline;text-underline-offset:5px;letter-spacing:.02em}
.viewer-links button:focus,.viewer-links button:focus-visible{outline:none}
.viewer-links button:focus-visible{color:#211e18;text-decoration-thickness:2px}
dialog{cursor:zoom-out;outline:none}
dialog[open]::backdrop{animation:backdropIn .45s ease both}dialog.closing::backdrop{animation:backdropOut .4s ease both}
@keyframes backdropIn{from{opacity:0}}@keyframes backdropOut{to{opacity:0}}
@media(prefers-reduced-motion:reduce){dialog[open]::backdrop,dialog.closing::backdrop{animation:none}}`;

  // The whole file: the viewer's page, with the pictures inside it as text.
  function viewerHtml(data) {
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Zine</title>\n<style>\n' + CSS + '\n</style></head>\n' +
      '<body><main id="gallery" aria-label="Zine viewer"></main><dialog id="modal" aria-label="Hidden image"><img alt="Hidden image"></dialog>\n<script>\n(' + zineViewer.toString() + ')(' + JSON.stringify(data) + ');\n<\/script></body></html>\n';
  }

  // ---- every other zine: its own preview, with the pictures inside the file ----
  const VIEW_FILES = ['foldin-view.js', 'sixteen-view.js', 'thirtytwo-view.js', 'cube-view.js', 'carousel-model.js', 'doubling-view.js', 'spiral-view.js'];
  const CONFIGS = ['PREVIEW_PAGES', 'PREVIEW_SIXTEEN', 'PREVIEW_THIRTYTWO', 'PREVIEW_FOLDIN', 'PREVIEW_DOUBLING', 'PREVIEW_SPIRAL', 'PREVIEW_CUBE', 'PREVIEW_SOLID'];
  const MANY = { long: 1000, short: 714, quality: .8 };       // a zine with many small pages (the spiral zine's forty) gets smaller pictures
  const inScript = text => text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  // The text of the preview's scripts is fetched only now (it is a big file that most visits never need); a new time stops an old copy being used.
  function loadSources() {
    if (window.MakazeneViewerSources) return Promise.resolve(window.MakazeneViewerSources);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = BASE + 'viewer-sources.js?t=' + Date.now();
      script.onload = () => { script.remove(); window.MakazeneViewerSources ? resolve(window.MakazeneViewerSources) : reject(new Error('the files of the viewer are empty.')); };
      script.onerror = () => { script.remove(); reject(new Error('the files of the viewer could not be loaded.')); };
      document.head.append(script);
    });
  }
  // makazene-the-8-page-wonder.html: the name of the zine, from the heading of the page, so that several shared zines do not overwrite each other.
  function fileName(extension = 'html') {
    const heading = (document.querySelector('h1') || {}).textContent || document.title || '';
    const slug = heading.replace(/^\s*mak-?a-?zene\s*:?\s*/i, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return 'makazene' + (slug ? '-' + slug : '') + '.' + extension;
  }
  async function previewHtml() {
    const sources = await loadSources();
    await window.MakazeneText?.ready();                    // the fonts of the texts
    const needed = new Map();
    for (const item of await window.MakazenePreviewPanels()) needed.set(item.id, { ...item, maxSide: Math.max(item.maxSide, needed.get(item.id)?.maxSide || 0) });
    const book = window.PREVIEW_PAGES, model = window.PREVIEW_CUBE || window.PREVIEW_SOLID || window.PREVIEW_FACES;
    const images = {}, ratios = {};
    for (const { id, ratio, maxSide } of needed.values()) {
      await pause();
      const panel = document.getElementById(id);
      let side, quality = PAGE.quality;
      if (model) side = Math.min(maxSide, 1600);                                   // a face of a solid
      else if (book && id === book.poster) { side = longest(panel, POSTER); quality = POSTER.quality; }
      else { const size = needed.size > 12 ? MANY : PAGE; side = longest(panel, size); quality = size.quality; }
      ratios[id] = ratio;
      images[id] = window.MakazeneRenderPanel(panel, side, quality);
    }
    const config = {};
    for (const name of CONFIGS) if (window[name]) config[name] = window[name];
    const payload = JSON.stringify({ config, ratios, images }, (key, value) => {
      if (typeof value === 'function') throw new Error('this zine\'s preview cannot be exported.');
      return value;
    });
    const loaded = [...document.querySelectorAll('script[src]')].map(script => script.getAttribute('src').split('?')[0].split('/').pop());
    const scripts = ['preview.js', ...loaded.filter(name => VIEW_FILES.includes(name))];
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Zine</title>\n' +
      '<style>html,body{margin:0;background:#d8d5cc}</style>\n<style>\n' + sources['preview.css'] + '\n</style></head>\n<body>\n' +
      '<script>window.MAKAZENE_STANDALONE = ' + inScript(payload) + ';<\/script>\n' +
      scripts.map(name => '<script>\n' + inScript(sources[name]) + '\n<\/script>\n').join('') + '</body></html>\n';
  }

  // A panel with a picture, or a colour of its own, is worth showing; an untouched hidden poster is left out.
  const hasContent = panel => !!(panel.querySelector('img') && panel._imgBytes) || !!panel.style.backgroundColor || !!panel._texts?.length;
  const pause = () => new Promise(resolve => setTimeout(resolve, 0));
  let exporting = false;
  async function exportViewer() {
    if (exporting) return;
    exporting = true;
    const config = window.PREVIEW_PAGES;
    const bookViewer = config && !(config.extra && config.extra.length) && !['PREVIEW_SIXTEEN', 'PREVIEW_THIRTYTWO', 'PREVIEW_FOLDIN', 'PREVIEW_DOUBLING', 'PREVIEW_SPIRAL', 'PREVIEW_CUBE', 'PREVIEW_SOLID', 'PREVIEW_FACES'].some(name => window[name]);
    let notice = null;
    const timer = setTimeout(() => {
      notice = document.createElement('div'); notice.id = 'zp-working'; notice.setAttribute('role', 'status');
      notice.innerHTML = '<span>Creating shareable zine<span class="dots"></span></span>'; document.body.append(notice);
    }, 250);
    try {
      let html;
      if (bookViewer) {
        const pages = [];
        for (const id of config.order) { await pause(); const panel = document.getElementById(id); pages.push(window.MakazeneRenderPanel(panel, longest(panel, PAGE), PAGE.quality)); }
        const poster = document.getElementById(config.poster);
        await pause();
        const hidden = poster && hasContent(poster) ? window.MakazeneRenderPanel(poster, longest(poster, POSTER), POSTER.quality) : null;
        html = viewerHtml({ pages, hidden, ratio: MakazeneEditor.frameRatio(document.getElementById(config.order[0])) });
      } else html = await previewHtml();
      const blob = new Blob([html], { type: 'text/html' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob); link.download = fileName();
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch (error) {
      console.error('Create shareable zine failed', error);
      const text = 'Could not create the shareable zine: ' + (error && error.message || error);
      if (window.showErrorModal) window.showErrorModal(text);
    } finally { clearTimeout(timer); notice?.remove(); exporting = false; }
  }
  window.exportViewer = exportViewer;
  window.MakazeneFileName = fileName;                   // also names the video (export-video.js)
  window.MakazeneViewerHtml = viewerHtml;               // for tests
})();
