/* Page-flip viewer for the Fold-In-Pages Zine (maker 13).
   Leaves are [front, back] image URLs. A landscape leaf (twice as wide as a portrait page) is folded in half and
   tucked behind its inner half; when its page is on show it is opened out flat, and it is folded in again before
   any portrait leaf is turned over it. Window.MakazeneFoldIn.create(host, config) returns a function that tears it down.
   config: { leaves: [[frontUrl, backUrl], …], landscape: [leaf indexes], reduced: boolean } */
(function () {
  'use strict';
  const N = 64;                                   // strips per turning leaf
  const tilt = -.6;
  const TH = .3, LX = -.42, LZ = .78;

  function create(host, config) {
    const leaves = config.leaves, last = leaves.length, landscape = new Set(config.landscape);
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    host.innerHTML = `<div class="stage"><div class="book"><div class="stack left"></div><div class="stack right"></div>
      <div class="sheet left"><img alt="" draggable="false"></div><div class="sheet right"><img alt="" draggable="false"></div>
      <div class="pivot left"><div class="wing left" hidden><div class="wface"></div><div class="wface back"></div></div></div>
      <div class="pivot right"><div class="wing right" hidden><div class="wface"></div><div class="wface back"></div></div></div>
      <div class="cast left"></div><div class="cast right"></div><div class="curl"></div></div></div>`;
    const $ = s => host.querySelector(s);
    const stage = $('.stage'), book = $('.book'), curl = $('.curl'),
      left = $('.sheet.left'), right = $('.sheet.right'), sl = $('.stack.left'), sr = $('.stack.right'),
      wl = $('.wing.left'), wr = $('.wing.right'), pr = $('.pivot.right'), shL = $('.cast.left'), shR = $('.cast.right');
    let pos = 0, open = false, busy = false, disposed = false;

    const rotation = p => tilt + (p === 0 ? -.35 : p === last ? .35 : 0);
    const center = p => p === 0 ? -.5 : p === last ? .5 : 0;
    // Which side of the spread (if any) shows a landscape page at position p, and which leaf it belongs to.
    function landscapeAt(p) {
      if (p >= 1 && p <= last - 1 && landscape.has(p)) return { side: 'right', leaf: p };
      if (p >= 2 && p <= last && landscape.has(p - 1)) return { side: 'left', leaf: p - 1 };
      return null;
    }
    // Width, in page widths, of the left and right halves of the spread, with the landscape page `f` open (0–1).
    function extents(p, f) {
      const ls = landscapeAt(p);
      return {
        l: p >= 1 ? 1 + (ls?.side === 'left' ? f : 0) : 0,
        r: p <= last - 1 ? 1 + (ls?.side === 'right' ? f : 0) : 0
      };
    }
    const shift = (p, f) => { const e = extents(p, f); return (e.l - e.r) / 2; };   // in page widths
    function pose(p, f) {
      const w = stage.clientWidth / 2;
      book.style.transform = `translateX(${shift(p, f) * w}px) rotate(${rotation(p)}deg)`;
    }

    // Lighting for the resting pages, as in the portrait book.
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

    // A resting page: the face (0 front, 1 back) of a leaf. A landscape page rests folded, showing its half next to the spine.
    // A folded landscape page on the left has its flap laid over its face, so what shows is the other side's outer half.
    function page(el, leaf, face, folded) {
      el.hidden = leaf < 0 || leaf >= last;
      if (el.hidden) return;
      const img = el.firstElementChild, wide = landscape.has(leaf);
      img.src = leaves[leaf][wide && face === 1 && folded ? 0 : face];
      img.alt = '';
      img.style.width = wide ? '200%' : '100%';
      img.style.maxWidth = 'none';
      img.style.marginLeft = wide && face === 1 ? '-100%' : '0';
    }
    function showStatic(p, folded) {    // the two resting pages of position p
      page(left, p - 1, 1, folded); page(right, p, 0, folded);
      sl.hidden = left.hidden; sr.hidden = right.hidden;
    }
    // The outer half of a landscape page, hinged at the fold line: f = 0 folded away, 1 laid flat. On the right page the flap
    // tucks behind and the page's visible half is lifted by `lift` degrees about the spine while it works; on the left page
    // the flap folds over the face, so a folded page shows the outer half of the other side.
    function wing(f, p, lift = 0) {
      wl.hidden = wr.hidden = true;
      pr.style.transform = ''; right.style.transform = '';
      const ls = landscapeAt(p);
      if (!ls || f <= 0) return;
      const isRight = ls.side === 'right', el = isRight ? wr : wl, [front, back] = leaves[ls.leaf], theta = 180 * (1 - f);
      const faces = el.children;
      // right page: front shows the right half of its front image; left page: the left half of its back image
      faces[0].style.backgroundImage = `url('${isRight ? front : back}')`;
      faces[0].style.backgroundPosition = isRight ? '100% 0' : '0 0';
      faces[1].style.backgroundImage = `url('${isRight ? back : front}')`;
      faces[1].style.backgroundPosition = isRight ? '0 0' : '100% 0';
      el.hidden = false;
      const z = (isRight ? -.9 : .9) * (1 - f);
      el.style.transform = `translateZ(${z.toFixed(2)}px) rotateY(${theta}deg)`;
      if (isRight && lift) {
        right.style.transform = pr.style.transform = `rotateY(${-lift}deg)`;
      }
      const dark = Math.sin(Math.PI * (1 - f)) * .5 + (1 - f) * .15;
      el.style.setProperty('--dark', dark.toFixed(3));
    }
    function render() {
      showStatic(pos, !open); wing(open ? 1 : 0, pos); pose(pos, open ? 1 : 0);
      stage.classList.toggle('wide', open && !!landscapeAt(pos));
    }

    // ---- animation helpers ----
    const ease = t => (t * t * (3 - 2 * t) + .5 - .5 * Math.cos(Math.PI * t)) / 2;
    function animate(duration, step) {
      return new Promise(resolve => {
        if (reduced() || disposed) { step(1); resolve(); return; }
        const start = performance.now();
        (function frame(now) {
          if (disposed) { resolve(); return; }
          const t = Math.min(1, (now - start) / duration);
          step(t);
          if (t < 1) requestAnimationFrame(frame); else resolve();
        })(start);
      });
    }
    // Unfold (to = 1) or fold (to = 0) the landscape page on show. On the right the visible half is first lifted 45°,
    // the flap swings out or in, and the half is lowered again.
    function setOpen(to) {
      const ls = landscapeAt(pos);
      if (!ls || open === !!to) { open = !!to && !!ls; return Promise.resolve(); }
      showStatic(pos, false);
      const ramp = (t, a, b) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
      return animate(1100, t => {
        const e = ease(ramp(t, .15, .85)), lift = 45 * (ramp(t, 0, .2) - ramp(t, .8, 1)),
          flap = Math.max(.0001, to ? e : 1 - e);
        wing(flap, pos, lift); pose(pos, flap);
      }).then(() => { open = !!to; render(); });
    }

    // Turn one leaf. A landscape leaf that is open is carried over still open; otherwise the page is folded in first.
    function turnLeaf(dir) {
      const from = pos, to = pos + dir, leaf = dir > 0 ? from : to, wide = landscape.has(leaf), carried = wide && open;
      const Lw = (wide ? 2 : 1) * stage.clientWidth / 2;
      const w = stage.clientWidth / 2, h = stage.clientHeight, d = Lw / N, [front, back] = leaves[leaf];
      page(left, dir > 0 ? from - 1 : to - 1, 1, true); page(right, dir > 0 ? to : from, 0, true);
      sl.hidden = left.hidden; sr.hidden = right.hidden;
      wl.hidden = wr.hidden = true;
      const fFrom = carried ? 1 : 0, fTo = carried ? 1 : 0;
      const strips = [];
      for (let i = 0; i < N; i++) {
        const s = document.createElement('div');
        s.className = 'strip'; s.style.width = `${d + .45}px`;
        for (const [rev, url] of [[false, front], [true, back]]) {
          const f = document.createElement('div');
          f.className = 'surface' + (rev ? ' reverse' : '');
          f.style.backgroundImage = `url('${url}')`;
          f.style.backgroundSize = `${Lw + .45}px ${h}px`;
          f.style.backgroundPosition = `${-(rev ? (N - 1 - i) : i) * d}px 0`;
          s.append(f);
        }
        curl.append(s); strips.push(s);
      }
      const K = .54, Lx = -.42, Lz = .78, Hx = -.23, Hz = .97,
        gut = u => u < .22 ? .32 * Math.pow(1 - u / .22, 2.4) : 0;
      function cast(el, hidden, ext, z, side) {
        if (hidden || ext < 1) { el.style.display = 'none'; return; }
        el.style.display = 'block';
        const pen = 5 + .32 * z, al = .36 * (1 - .45 * Math.min(1, z / w));
        el.style.background = `linear-gradient(to ${side},rgba(18,12,6,${al.toFixed(3)}) ${Math.max(0, ext - pen).toFixed(1)}px,rgba(18,12,6,0) ${(ext + pen).toFixed(1)}px)`;
      }
      return animate(1150, t => {
        const e = ease(t), p = dir > 0 ? e : 1 - e;
        const sm = Math.min(1, Math.max(0, (e - .5) / .5)), drag = sm * sm * (3 - 2 * sm),
          bend = dir * Math.sin(Math.PI * e) * (1.95 - 3.6 * drag) * (wide ? .8 : 1);
        let x = 0, z = 0, maxS = 0, minS = 0, zMax = 0, zMin = 0;
        for (let i = 0; i < N; i++) {
          const u = (i + .5) / N, a = Math.PI * p + bend * (u - .5), sa = Math.sin(a), ca = Math.cos(a), s = strips[i];
          s.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${-a}rad)`;
          const sg = ca < 0 ? -1 : 1, nx = -sg * sa, nz = sg * ca,
            r = Math.max(0, nx * Lx + nz * Lz) / Lz, sh = .62 + .38 * r,
            sp = Math.max(0, Math.pow(Math.max(0, nx * Hx + nz * Hz), 48) - .23) * .14;
          const fw = Math.pow(Math.abs(ca), 3), g = gut(u / (wide ? 2 : 1)) * fw, cr = curv(ca >= 0, u / (wide ? 2 : 1)),
            dk = 1 - (1 - Math.max(0, 1 - sh)) * (1 - g) * (1 - cr.dk * fw),
            lt = Math.max(0, sh - 1) * 1.8 + sp + cr.lt * fw;
          s.style.setProperty('--dark', dk.toFixed(3)); s.style.setProperty('--light', lt.toFixed(3));
          x += d * ca; z += d * sa;
          const xs = x + z * K;
          if (xs > maxS) { maxS = xs; zMax = z; }
          if (xs < minS) { minS = xs; zMin = z; }
        }
        cast(shR, right.hidden, maxS, zMax, 'right'); cast(shL, left.hidden, -minS, zMin, 'left');
        const fe = fFrom + (fTo - fFrom) * e, sa0 = shift(from, fFrom), sb0 = shift(to, fTo);
        const cx = (sa0 + (sb0 - sa0) * e) * w, r0 = rotation(from), r1 = rotation(to);
        book.style.transform = `translateX(${cx}px) rotate(${r0 + (r1 - r0) * e}deg)`;
      }).then(() => {
        curl.replaceChildren(); shL.style.display = shR.style.display = 'none';
        pos = to; open = carried; render();
      });
    }

    // One step forward or back: fold in, turn, unfold.
    async function go(dir) {
      if (busy || pos + dir < 0 || pos + dir > last) return;
      busy = true;
      try {
        const leaf = dir > 0 ? pos : pos - 1;
        if (open && !landscape.has(leaf)) await setOpen(false);
        await turnLeaf(dir);
        if (!disposed && landscapeAt(pos) && !open) await setOpen(true);
      } finally { busy = false; }
    }

    // With config.onClick the page clicks (and keys) are handled by the caller, which drives the book through the returned go().
    left.onclick = wl.onclick = () => config.onClick ? config.onClick(-1) : go(-1);
    right.onclick = wr.onclick = () => config.onClick ? config.onClick(1) : go(1);
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    if (!config.onClick) document.addEventListener('keydown', keyboard);
    const observer = new ResizeObserver(() => { if (!busy) pose(pos, open ? 1 : 0); });
    observer.observe(stage);
    render();
    const dispose = () => { disposed = true; observer.disconnect(); document.removeEventListener('keydown', keyboard); };
    dispose.go = go;                                           // turn one step: resolves when finished
    dispose.jump = p => { if (!busy) { pos = p; open = false; render(); } };   // show position p at once
    dispose.refresh = () => { if (!busy) render(); };
    return dispose;
  }

  window.MakazeneFoldIn = { create };
})();
