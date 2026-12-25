/* Preview of the doubling zine (maker 16). One A4 sheet unfolds, step by step, into ever larger pictures:
   front cover → (the cover opens) poster 1 → (its top half flips up, its bottom half down) poster 2 →
   (its left half flips left, its right half right) poster 3 → and back in again → (page turn) back cover.
   Every piece is a leaf with a face and a reverse, hinged on one edge; each unfolding swings the pieces of the picture on
   show outwards so that their reverses, with what lay beneath them, make up the next, larger picture.
   Window.MakazeneDoubling.create(host, { urls: { front, back, p1, p2, p3 } }) returns a function that tears it down;
   its .go(dir) takes one step (resolves when finished). Sizes are in millimetres of the printed sheet. */
(function () {
  'use strict';
  const DARK = .28;                                   // how much a leaf darkens when it stands edge-on to the viewer
  // Camera at rest in each of the seven states: centre and the area to fit, in mm.
  const VIEWS = [
    { cx: 35, cy: 0, w: 70, h: 100 },                 // 0 front cover (closed, on the right)
    { cx: 0, cy: 0, w: 140, h: 100 },                 // 1 poster 1
    { cx: 0, cy: 0, w: 140, h: 200 },                 // 2 poster 2
    { cx: 0, cy: 0, w: 280, h: 200 },                 // 3 poster 3
    { cx: 0, cy: 0, w: 140, h: 200 },                 // 4 poster 2 again (folded back in)
    { cx: 0, cy: 0, w: 140, h: 100 },                 // 5 poster 1 again
    { cx: -35, cy: 0, w: 70, h: 100 }                 // 6 back cover (the page turned, on the left)
  ];
  const NAMES = ['Front cover', 'Poster 1', 'Poster 2', 'Poster 3', 'Poster 2', 'Poster 1', 'Back cover'];
  // Step k goes from state k to k + 1: [scene, t at the start, t at the end]. Going back plays a step in reverse.
  const STEPS = [['open', 0, 1], ['strips', 0, 1], ['doors', 0, 1], ['doors', 1, 0], ['strips', 1, 0], ['turn', 0, 1]];
  const MS = [1500, 1400, 1600, 1600, 1400, 1500];
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function create(host, config) {
    const U = config.urls;
    host.innerHTML = '<div class="dstage" tabindex="-1"><div class="dworld"></div></div><p class="dcap" aria-live="polite"></p>';
    const stage = host.querySelector('.dstage'), world = host.querySelector('.dworld'), cap = host.querySelector('.dcap');
    let disposed = false, frame = 0;

    // A picture, or part of one: u0–u1 across, v0–v1 down (fractions of the whole picture).
    const crop = (url, [u0, u1] = [0, 1], [v0, v1] = [0, 1]) => {
      const fw = u1 - u0, fh = v1 - v0;
      return `background-image:url(${url});background-size:${100 / fw}% ${100 / fh}%;background-position:${fw === 1 ? 0 : u0 / (1 - fw) * 100}% ${fh === 1 ? 0 : v0 / (1 - fh) * 100}%`;
    };
    // A leaf: rectangle (mm, y downwards from the middle), hinge edge, axis it turns about, front and reverse pictures.
    // The leaves are laid out at their true size on the screen (not drawn small and magnified), so the pictures stay sharp while they turn.
    const leaves = {};
    const leaf = (name, rect, origin, axis, front, back) => {
      const el = document.createElement('div');
      el.className = 'dleaf';
      el.style.transformOrigin = origin;
      el.innerHTML = `<div class="dface" style="${front}"></div>` + (back ? `<div class="dface rev ${axis}" style="${back}"></div>` : '');
      world.append(el);
      leaves[name] = { el, rect, axis };
    };
    leaf('P', [0, -50, 70, 100], '0 50%', 'Y', crop(U.p1, [.5, 1]), crop(U.back));
    leaf('C', [0, -50, 70, 100], '0 50%', 'Y', crop(U.front), crop(U.p1, [0, .5]));
    leaf('CL', [-70, -50, 70, 100], '0 50%', 'Y', crop(U.p1, [0, .5]));
    leaf('U2', [-70, -50, 140, 100], '50% 50%', 'X', crop(U.p2, [0, 1], [.25, .75]));
    leaf('T', [-70, -50, 140, 50], '50% 0', 'X', crop(U.p1, [0, 1], [0, .5]), crop(U.p2, [0, 1], [0, .25]));
    leaf('B', [-70, 0, 140, 50], '50% 100%', 'X', crop(U.p1, [0, 1], [.5, 1]), crop(U.p2, [0, 1], [.75, 1]));
    leaf('U3', [-70, -100, 140, 200], '50% 50%', 'X', crop(U.p3, [.25, .75]));
    leaf('L', [-70, -100, 70, 200], '0 50%', 'Y', crop(U.p2, [0, .5]), crop(U.p3, [0, .25]));
    leaf('R', [0, -100, 70, 200], '100% 50%', 'Y', crop(U.p2, [.5, 1]), crop(U.p3, [.75, 1]));

    // Put leaves on show: spec = { name: [angle in degrees (about the hinge), height above the plane in mm] }, the rest are hidden.
    function setLeaves(spec, sc) {
      for (const [name, l] of Object.entries(leaves)) {
        const s = spec[name];
        l.el.style.display = s ? '' : 'none';
        if (!s) continue;
        const [a, z] = s, [x, y, w, h] = l.rect;
        Object.assign(l.el.style, { left: x * sc + 'px', top: y * sc + 'px', width: w * sc + 'px', height: h * sc + 'px', transform: `rotate${l.axis}(${a}deg) translateZ(${z * sc}px)` });
        l.el.style.setProperty('--dark', (DARK * Math.sin(Math.abs(a) * Math.PI / 180)).toFixed(3));
      }
    }
    const SCENES = {
      // What lies beneath a piece that has not begun to move stays out of sight, so its edge cannot show round the piece on top.
      open: t => ({ P: t > 0 && [0, 0], C: [-180 * t, .6] }),
      strips: t => ({ U2: t > 0 && [0, 0], T: [180 * t, .6], B: [-180 * t, .6] }),
      doors: t => ({ U3: t > 0 && [0, 0], L: [-180 * t, .6], R: [180 * t, .6] }),
      turn: t => ({ CL: [0, 0], P: [-180 * t, -.6] })
    };

    const mix = (a, b, k) => ({ cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
    // Show the zine at progress P: a number from 0 (front cover) to 6 (back cover); step k lies between k and k + 1.
    function render(P) {
      P = Math.max(0, Math.min(STEPS.length, P));
      const step = Math.min(Math.floor(P + 1e-9), STEPS.length - 1), e = ease(Math.min(1, Math.max(0, P - step)));
      const [scene, t0, t1] = STEPS[step];
      const c = mix(VIEWS[step], VIEWS[step + 1], e);
      const W = stage.clientWidth, H = stage.clientHeight, sc = Math.min(W / (c.w * 1.1), H / (c.h * 1.1));
      world.style.transform = `translate(${W / 2 - c.cx * sc}px,${H / 2 - c.cy * sc}px)`;
      setLeaves(SCENES[scene](t0 + (t1 - t0) * e), sc);
      cap.textContent = NAMES[Math.round(P)];
    }

    // Every press moves the target one state on (or back); the zine glides towards it, faster the further it has to go,
    // and turns round in mid-movement if the target changes direction.
    let P = 0, target = 0, last = 0, waiting = [];
    function tick(now) {
      frame = 0;
      if (disposed) return;
      const dt = Math.max(0, Math.min(64, now - last)); last = now;   // (a frame's timestamp can be a little earlier than the moment the press was handled)
      const d = target - P;
      const st = Math.max(0, Math.min(STEPS.length - 1, d > 0 ? Math.floor(P + 1e-9) : Math.ceil(P - 1e-9) - 1));   // the step being crossed
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const speed = reduced ? 1e3 : Math.min(3, Math.max(1, Math.abs(d))) / MS[st];
      const move = Math.min(Math.abs(d), speed * dt);
      P = Math.abs(d) - move < 1e-6 ? target : P + Math.sign(d) * move;
      render(P);
      if (P !== target) frame = requestAnimationFrame(tick);
      else { const done = waiting; waiting = []; done.forEach(f => f()); }
    }
    function go(dir) {
      if (disposed) return Promise.resolve();
      target = Math.max(0, Math.min(VIEWS.length - 1, Math.round(target) + dir));
      if (!frame && P !== target) { last = performance.now(); frame = requestAnimationFrame(tick); }
      return P === target ? Promise.resolve() : new Promise(r => waiting.push(r));
    }

    stage.onclick = e => {
      const r = stage.getBoundingClientRect();
      go(e.clientX < r.left + r.width / 2 ? -1 : 1);
    };
    function keyboard(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1);
    }
    document.addEventListener('keydown', keyboard);
    const observer = new ResizeObserver(() => render(P));
    observer.observe(stage);
    render(0);
    const dispose = () => { disposed = true; cancelAnimationFrame(frame); waiting.forEach(f => f()); observer.disconnect(); document.removeEventListener('keydown', keyboard); };
    dispose.go = go;
    dispose.state = () => Math.round(P);
    return dispose;
  }

  window.MakazeneDoubling = { create };
})();
