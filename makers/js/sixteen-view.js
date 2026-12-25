/* Preview of the 16-page zine (maker 3). One "next" step moves along this path (pages by number):
     1 → 2|3 → 4|5 → 6|7 → 8|9 → 10 → [turn over: 1, flip up] 11/12 → [flip up, turn 180°] 13/14
       → [flip 13 down: 10, turn like a book] 15|16 → [turn: 1] (and round again).
   p|q is p left of q, p/q is p above q. The book steps are two page-flip books (see foldin-view.js with no landscape
   pages); the two-page stack is a small 3D scene of rigid sheets hinged at the crease between its two pages.
   MakazeneSixteen.create(host, { urls: {pageNumber: imageUrl} }) returns a function that tears it down. */
(function () {
  'use strict';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => t * t * (3 - 2 * t);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const chevron = d => `<svg viewBox="0 0 24 40" width="22" height="36" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function create(host, cfg) {
    const U = cfg.urls;
    host.innerHTML = `<div class="sx"><button type="button" class="sx-nav" data-dir="-1" aria-label="Back">${chevron('M18 3 5 20l13 17')}</button>
      <div class="sx-layers"><div class="sx-layer a"></div><div class="sx-layer b"></div><div class="sx-layer v"><div class="stage"><div class="vroot"><div class="vscene"></div></div></div></div></div>
      <button type="button" class="sx-nav" data-dir="1" aria-label="Next">${chevron('M6 3l13 17L6 37')}</button></div>`;
    const layer = n => host.querySelector('.sx-layer.' + n), L = { a: layer('a'), b: layer('b'), v: layer('v') };
    const stage = L.v.querySelector('.stage'), scene = L.v.querySelector('.vscene');
    let busy = false, disposed = false, st = 0;
    const show = name => { for (const k in L) { L[k].style.visibility = k === name ? 'visible' : 'hidden'; L[k].style.pointerEvents = k === name ? '' : 'none'; } };

    const bookCfg = leaves => ({ leaves, landscape: [], onClick: dir => step(dir) });
    const A = window.MakazeneFoldIn.create(L.a, bookCfg([[U[1], U[2]], [U[3], U[4]], [U[5], U[6]], [U[7], U[8]], [U[9], U[10]]]));
    const B = window.MakazeneFoldIn.create(L.b, bookCfg([[U[10], U[15]], [U[16], U[1]]]));
    show('a');

    // ---- the two-page stack ----
    // Scene origin = the crease between the top cell (above) and the bottom cell (below). Each sheet is one cell big.
    const dims = () => ({ w: stage.clientWidth / 2, h: stage.clientHeight });
    function sheet(front, back, o = {}) {      // o: kind 'x' | 'y' (how it turns), cell 'top' | 'bottom', frontRot, backRot
      const el = document.createElement('div');
      el.className = 'vpage ' + (o.cell === 'top' ? 'top' : 'bottom');
      const face = (url, rot, cls) => {
        const f = document.createElement('div'); f.className = 'vf ' + cls;
        const i = document.createElement('div'); i.className = 'vi'; i.style.backgroundImage = `url('${url}')`;
        if (rot) i.style.transform = 'rotate(180deg)';
        f.append(i); return f;
      };
      el.append(face(front, o.frontRot, 'front'));
      if (back) { const b = face(back, o.backRot, 'back'); b.style.transform = o.kind === 'y' ? 'rotateY(180deg)' : 'rotateX(180deg)'; el.append(b); }
      el.style.transformOrigin = o.kind === 'y' ? '50% 50%' : o.cell === 'top' ? '50% 100%' : '50% 0';
      el.turn = (deg, lift = true) => {         // deg: angle of the turn; the sheet is lifted a hair above the pages it lands on
        const a = Math.abs(deg), axis = o.kind === 'y' ? 'rotateY' : 'rotateX';
        el.style.transform = `translateZ(${lift ? 1.2 : 0}px) ${axis}(${deg}deg)`;
        el.style.setProperty('--dark', (.4 * Math.sin(a * Math.PI / 180)).toFixed(3));
        el.hidden = false;
      };
      scene.append(el); return el;
    }
    function pose(u, rho = 0) {                // u: 0 = a single page filling the stage, 1 = the stack shrunk to fit
      const { h } = dims();
      scene.style.transform = `scale(${1 - .5 * u}) translateY(${-(1 - u) * h / 2}px) rotate(${rho}deg)`;
    }
    // Each transition builds its sheets once and returns { K, update(T) } with T from 0 to K, one unit per movement.
    const transitions = {
      // 5↔6: p10 turns over to p1, which flips up to p11/p12
      over() {
        scene.replaceChildren();
        const under = sheet(U[12], null, { cell: 'bottom' });
        const turn = sheet(U[10], U[1], { kind: 'y', cell: 'bottom' });
        const up = sheet(U[1], U[11], { kind: 'x', cell: 'bottom' });
        return { K: 2, update(T) {
          const e1 = ease(clamp(T)), e2 = ease(clamp(T - 1));
          under.hidden = T <= 1; turn.hidden = T >= 1; up.hidden = T < 1;
          if (T < 1) turn.turn(180 * e1); else up.turn(180 * e2);
          pose(T < 1 ? 0 : e2);
        } };
      },
      // 6↔7: p12 flips up onto p11 showing p14, revealing p13 (both upside down); the stack turns 180° to read right
      stack() {
        scene.replaceChildren();
        sheet(U[11], null, { cell: 'top' });
        const under = sheet(U[13], null, { cell: 'bottom', frontRot: true });
        const up = sheet(U[12], U[14], { kind: 'x', cell: 'bottom', backRot: true });
        return { K: 2, update(T) {
          const e1 = ease(clamp(T)), e2 = ease(clamp(T - 1));
          under.hidden = T <= 0;
          up.turn(180 * e1);
          pose(1, 180 * e2);
        } };
      },
      // 7→(10): p13 flips down onto p14 showing p10, and the single page fills the stage again
      down() {
        scene.replaceChildren();
        sheet(U[14], null, { cell: 'bottom' });
        const dn = sheet(U[13], U[10], { kind: 'x', cell: 'top' });
        return { K: 1, update(T) {
          const e = ease(clamp(T));
          dn.turn(-180 * e);
          pose(1 - ease(clamp((e - .45) / .55)));
        } };
      }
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
    // Show the stack scene frozen at T of a transition (the handoff from or to a book).
    const enter = (name, T) => { const tr = transitions[name](); tr.update(T); show('v'); return tr; };

    async function forward() {
      if (st <= 4) { await A.go(1); st++; return; }
      if (st === 5) { const tr = enter('over', 0); await animate(0, tr.K, tr); st = 6; return; }
      if (st === 6) { const tr = enter('stack', 0); await animate(0, tr.K, tr); st = 7; return; }
      if (st === 7) {
        const tr = enter('down', 0); await animate(0, tr.K, tr);
        B.jump(0); show('b'); await B.go(1); st = 8; return;
      }
      await B.go(1); A.jump(0); show('a'); st = 0;
    }
    async function backward() {
      if (st >= 1 && st <= 5) { await A.go(-1); st--; return; }
      if (st === 0) { B.jump(2); show('b'); await B.go(-1); st = 8; return; }
      if (st === 8) {
        await B.go(-1);
        const tr = enter('down', 1); await animate(1, 0, tr); st = 7; return;
      }
      if (st === 7) { const tr = enter('stack', 2); await animate(2, 0, tr); st = 6; return; }
      const tr = enter('over', 2); await animate(2, 0, tr);
      A.jump(5); show('a'); st = 5;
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
    return () => { disposed = true; document.removeEventListener('keydown', keyboard); A(); B(); };
  }

  window.MakazeneSixteen = { create };
})();
