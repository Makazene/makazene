/* Preview of the 32-page zine (maker 5). One "next" step moves along this path (pages by number; F = front cover, B = back cover):
     F → 1|2 → 3|4 → … → 15|16 → B (alone, the zine turned over)
       → 18|19 → [close, flip up] 20/21 → [close, open] 22|23 → [close, flip down] 24/25
       → [close, open] 26|27 → [close, flip up, turn 180°] 28/29 → [turn back, close, open] 30|31 → [turn] F (and round again).
   p|q is p left of q, p/q is p above q. The side-by-side steps are page-flip books (see foldin-view.js with no landscape pages),
   all starting from the closed back cover; the flips up and down are a small 3D scene of rigid sheets hinged at the crease between
   the two cells, as in sixteen-view.js.
   MakazeneThirtyTwo.create(host, { urls: {page: imageUrl} }) returns a function that tears it down. */
(function () {
  'use strict';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => t * t * (3 - 2 * t);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const chevron = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  // A face that is never on show (the far side of a leaf nobody turns): plain paper.
  const BLANK = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#f4efe4"/></svg>');

  function create(host, cfg) {
    const U = cfg.urls, F = U.F, B = U.B;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Back">${chevron('M18 3 5 20l13 17')}</button>
      <div class="sx-layers"><div class="sx-layer a"></div><div class="sx-layer c1"></div><div class="sx-layer c1b"></div><div class="sx-layer c2"></div><div class="sx-layer c3"></div><div class="sx-layer v"><div class="stage"><div class="vroot"><div class="vscene"></div></div></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next">${chevron('M6 3l13 17L6 37')}</button></div>`;
    const layer = n => host.querySelector('.sx-layer.' + n), L = { a: layer('a'), c1: layer('c1'), c1b: layer('c1b'), c2: layer('c2'), c3: layer('c3'), v: layer('v') };
    const stage = L.v.querySelector('.stage'), scene = L.v.querySelector('.vscene');
    let busy = false, disposed = false, st = 0;
    const show = name => { for (const k in L) { L[k].style.visibility = k === name ? 'visible' : 'hidden'; L[k].style.pointerEvents = k === name ? '' : 'none'; } };

    // ---- the books ----
    const bookCfg = leaves => ({ leaves, landscape: [], onClick: dir => step(dir) });
    const books = {
      // the zine from its front cover to its back cover: leaves [F,1] [2,3] … [16,B]
      a: window.MakazeneFoldIn.create(L.a, bookCfg(Array.from({ length: 9 }, (_, i) => i === 0 ? [F, U[1]] : i === 8 ? [U[16], B] : [U[2 * i], U[2 * i + 1]]))),
      // the closed back cover opened to the side, four ways: 18|19, 22|23, 26|27 and 30|31 (then the front cover)
      c1: window.MakazeneFoldIn.create(L.c1, bookCfg([[B, U[18]], [U[19], BLANK]])),
      c1b: window.MakazeneFoldIn.create(L.c1b, bookCfg([[B, U[22]], [U[23], BLANK]])),
      c2: window.MakazeneFoldIn.create(L.c2, bookCfg([[B, U[26]], [U[27], BLANK]])),
      c3: window.MakazeneFoldIn.create(L.c3, bookCfg([[B, U[30]], [U[31], F]]))
    };
    show('a');

    // ---- the flips up and down: a stack of two cells ----
    // Scene origin = the crease between the top cell (above) and the bottom cell (below). Each sheet is one cell big.
    const dims = () => ({ w: stage.clientWidth / 2, h: stage.clientHeight });
    function sheet(front, back, o = {}) {      // o: cell 'top' | 'bottom', frontRot, backRot; turns about the crease like a page of a notepad
      const el = document.createElement('div');
      el.className = 'vpage ' + (o.cell === 'top' ? 'top' : 'bottom');
      const face = (url, rot, cls) => {
        const f = document.createElement('div'); f.className = 'vf ' + cls;
        const i = document.createElement('div'); i.className = 'vi'; i.style.backgroundImage = `url('${url}')`;
        if (rot) i.style.transform = 'rotate(180deg)';
        f.append(i); return f;
      };
      el.append(face(front, o.frontRot, 'front'));
      if (back) { const b = face(back, o.backRot, 'back'); b.style.transform = 'rotateX(180deg)'; el.append(b); }
      el.style.transformOrigin = o.cell === 'top' ? '50% 100%' : '50% 0';
      el.turn = (deg, lift = true) => {
        const a = Math.abs(deg);
        el.style.transform = `translateZ(${lift ? 1.2 : 0}px) rotateX(${deg}deg)`;
        el.style.setProperty('--dark', (.4 * Math.sin(a * Math.PI / 180)).toFixed(3));
        el.hidden = false;
      };
      scene.append(el); return el;
    }
    // u: 0 = the closed cover filling the stage (it sits in the cell `side`), 1 = the two cells shrunk to fit; rho: turn of the stack
    function pose(u, rho = 0, side = 'bottom') {
      const { h } = dims(), dy = (side === 'bottom' ? -1 : 1) * (1 - u) * h / 2;
      scene.style.transform = `scale(${1 - .5 * u}) translateY(${dy}px) rotate(${rho}deg)`;
    }
    // Each flip builds its sheets once and returns { K, update(T) } with T from 0 to K, one unit per movement.
    const flips = {
      // the cover (back cover) flips up onto the top cell, showing `under`, and reveals `revealed` below
      up(under, revealed, turned) {
        scene.replaceChildren();
        sheet(revealed, null, { cell: 'bottom', frontRot: turned });
        const cover = sheet(B, under, { cell: 'bottom', backRot: turned });
        return { K: turned ? 2 : 1, update(T) {
          const e1 = ease(clamp(T)), e2 = ease(clamp(T - 1));
          cover.turn(180 * e1);
          pose(e1, 180 * e2, 'bottom');
        } };
      },
      // the cover flips down onto the bottom cell, showing `under`, and reveals `revealed` above
      down(under, revealed) {
        scene.replaceChildren();
        sheet(revealed, null, { cell: 'top' });
        const cover = sheet(B, under, { cell: 'top' });
        return { K: 1, update(T) {
          const e = ease(clamp(T));
          cover.turn(-180 * e);
          pose(e, 0, 'top');
        } };
      }
    };
    const flipSpecs = {
      up20: () => flips.up(U[20], U[21], false),     // 20 above 21
      down24: () => flips.down(U[25], U[24]),        // 24 above 25
      up28: () => flips.up(U[29], U[28], true)       // 28 above 29, after turning the stack 180°
    };
    function animate(from, to, tr) {
      const dur = Math.abs(to - from) * 1000;
      return new Promise(resolve => {
        tr.update(from);
        if (reduced() || disposed) { tr.update(to); resolve(); return; }
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = clamp((now - start) / dur);
          tr.update(from + (to - from) * t);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      });
    }

    // ---- movements: each has a forward run and the inverse that undoes it ----
    // turn the page of book `name` from position `from` by `dir`
    const turn = (name, from, dir) => ({
      fwd: async () => { show(name); books[name].jump(from); await books[name].go(dir); },
      inv: async () => { show(name); books[name].jump(from + dir); await books[name].go(-dir); }
    });
    // flip: the stack scene `spec` moves from T0 to T1
    const flip = (spec, T0, T1) => ({
      fwd: async () => { const tr = flipSpecs[spec](); tr.update(T0 * tr.K); show('v'); await animate(T0 * tr.K, T1 * tr.K, tr); },
      inv: async () => { const tr = flipSpecs[spec](); tr.update(T1 * tr.K); show('v'); await animate(T1 * tr.K, T0 * tr.K, tr); }
    });
    // hand over, with no movement, from a resting position of one book to another (the same page is on show)
    const swap = (fromName, fromPos, toName, toPos) => ({
      fwd: async () => { books[toName].jump(toPos); show(toName); },
      inv: async () => { books[fromName].jump(fromPos); show(fromName); }
    });
    // steps[k] takes the zine from resting state k to k + 1
    const steps = [];
    for (let k = 0; k < 9; k++) steps[k] = [turn('a', k, 1)];                    // F, 1|2 … 15|16, B
    steps[9] = [swap('a', 9, 'c1', 0), turn('c1', 0, 1)];                          // → 18|19
    steps[10] = [turn('c1', 1, -1), flip('up20', 0, 1)];                           // close, flip up → 20/21
    steps[11] = [flip('up20', 1, 0), turn('c1b', 0, 1)];                           // close, open → 22|23
    steps[12] = [turn('c1b', 1, -1), flip('down24', 0, 1)];                        // close, flip down → 24/25
    steps[13] = [flip('down24', 1, 0), turn('c2', 0, 1)];                          // close, open → 26|27
    steps[14] = [turn('c2', 1, -1), flip('up28', 0, 1)];                           // close, flip up, turn 180° → 28/29
    steps[15] = [flip('up28', 1, 0), turn('c3', 0, 1)];                            // turn back, close, open → 30|31
    steps[16] = [turn('c3', 1, 1), swap('c3', 2, 'a', 0)];                         // turn → front cover, and round again

    const COUNT = steps.length;                                                    // 17 resting states, 0 to 16
    async function forward() {
      for (const m of steps[st]) await m.fwd();
      st = (st + 1) % COUNT;
    }
    async function backward() {
      const k = (st + COUNT - 1) % COUNT;
      for (const m of steps[k].slice().reverse()) await m.inv();
      st = k;
    }
    async function step(dir) {
      if (busy || disposed) return;
      busy = true;
      try { await (dir > 0 ? forward() : backward()); } finally { busy = false; }
    }

    host.querySelectorAll('.sx-nav').forEach(b => b.onclick = () => step(+b.dataset.dir));
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    const api = () => { disposed = true; document.removeEventListener('keydown', keyboard); Object.values(books).forEach(b => b()); };
    api.state = () => st;
    return api;
  }

  window.MakazeneThirtyTwo = { create };
})();
