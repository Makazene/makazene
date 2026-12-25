/* Interactive 3D model for Menu → Preview of the foldable solids (CSS 3D transforms, no libraries).
   Rotate: drag (or arrow keys). Zoom: wheel, pinch, + / −. Move: right-drag, Shift-drag, middle-drag or two fingers
   (Shift + arrow keys). Reset: 0 or the Reset view button.

   A page declares its solid in one of three ways.
   1. A cube, by how each face folds:
        window.PREVIEW_CUBE = { faces: { page0: { normal: '-x', right: '+z', up: '+y' }, … } };
      with the axes of the folded cube seen from the front (x right, y up, z towards the viewer): `normal` points out of
      the face, `right` and `up` are where the image's right and up directions end up once folded.
   2. Any solid whose faces are squares folded 45° along every hinge of the printed net (the rhombicuboctahedra):
        window.PREVIEW_SOLID = { net: { page0: { at: [column, row], turned: false }, … } };
      `at` is the square's cell in the flat net (row grows downwards); squares in neighbouring cells are hinged.
      `turned` marks images printed rotated by 180° in the net. The folding is worked out by foldNet() below.
   3. Faces placed one by one (the carousel, see carousel-model.js):
        window.PREVIEW_FACES = { faces: { id: { center, right, up, normal, image?, quadrant? }, … } };
      vectors in space (y up) in units of a face's edge; `image` names the panel to show if it is not `id`, and `quadrant`
      ('tl', 'tr', 'bl', 'br') shows just that quarter of it, `clip` (corner points as fractions of the square) just a part of it.
      With `pose(t)` as well (window.PREVIEW_FACES = { faces, pose }) the solid can be folded, see create(). */
(function () {
  'use strict';

  const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const axis = text => {
    const v = AXES[text.slice(1)].map(n => n * (text[0] === '-' ? -1 : 1));
    return v;
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Orientation of one face as vectors in cube space (y up).
  function basis(spec) {
    const normal = axis(spec.normal), right = axis(spec.right), up = axis(spec.up);
    // Seen from outside the face, right × up must point out of it, or the image would be mirrored.
    if (cross(right, up).some((n, i) => n !== normal[i])) throw new Error('Cube face is mirrored or misaligned.');
    return { normal, right, up };
  }
  // Where the image point (u, v), each from -1 to 1 (v upwards), lies on the unit cube's surface.
  const surfacePoint = (b, u, v) => b.normal.map((n, i) => n + u * b.right[i] + v * b.up[i]);

  // --- Folding a net of unit squares (every hinge folds 45° away from the viewer, so the printed side ends up outside) ---
  const add = (a, b) => a.map((n, i) => n + b[i]);
  const scale = (a, k) => a.map(n => n * k);
  const mean = list => scale(list.reduce(add, [0, 0, 0]), 1 / list.length);

  // Returns { faces, frames, hinges }. `frames` give every square's centre c and in-net axes u (right), v (up) and
  // outward normal n; `faces` are the same squares as the viewer needs them (image right / up taking `turned` into account).
  function foldNet(net, angle = Math.PI / 4) {
    const ids = Object.keys(net);
    const cells = new Map(ids.map(id => [net[id].at.join(), id]));
    const frames = { [ids[0]]: { c: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] } };
    const hinges = [], queue = [ids[0]];
    const cos = Math.cos(angle), sin = Math.sin(angle);
    // [column step, row step, which in-net axis, sign along it]; rows grow downwards in the editor.
    const steps = [[1, 0, 'u', 1], [-1, 0, 'u', -1], [0, -1, 'v', 1], [0, 1, 'v', -1]];
    while (queue.length) {
      const id = queue.shift(), f = frames[id];
      for (const [dc, dr, name, sign] of steps) {
        const next = cells.get([net[id].at[0] + dc, net[id].at[1] + dr].join());
        if (next === undefined || frames[next]) continue;
        const d = scale(f[name], sign);                              // towards the hinge, in the parent's plane
        const along = add(scale(d, cos), scale(f.n, -sin));          // child's direction away from the hinge
        const child = { c: add(add(f.c, scale(d, 0.5)), scale(along, 0.5)), u: f.u, v: f.v, n: add(scale(f.n, cos), scale(d, sin)) };
        child[name] = scale(along, sign);
        frames[next] = child; hinges.push([id, next]); queue.push(next);
      }
    }
    const missing = ids.filter(id => !frames[id]);
    if (missing.length) throw new Error('Net is not connected: ' + missing.join(', '));
    const centre = mean(ids.map(id => frames[id].c));
    const faces = {};
    for (const id of ids) {
      const f = frames[id]; f.c = add(f.c, scale(centre, -1));
      const turned = !!net[id].turned;
      faces[id] = { center: f.c, right: turned ? scale(f.u, -1) : f.u, up: turned ? scale(f.v, -1) : f.v, normal: f.n };
    }
    return { faces, frames, hinges };
  }

  // Faces of a unit cube from the PREVIEW_CUBE description.
  function cubeFaces(spec) {
    return Object.fromEntries(Object.entries(spec).map(([id, s]) => {
      const b = basis(s);
      return [id, { center: scale(b.normal, 0.5), right: b.right, up: b.up, normal: b.normal }];
    }));
  }

  // --- 3x3 rotation matrices (row-major arrays of 9), acting on CSS coordinates (y down) ---
  const identity = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const multiply = (a, b) => {
    const r = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
    return r;
  };
  function rotation(ax, ay, az, angle) {      // Rodrigues' formula, (ax, ay, az) a unit vector
    const c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
    return [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
            t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
            t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
  }
  const START = () => multiply(rotation(1, 0, 0, -0.5), rotation(0, 1, 0, -0.6));   // shows front, right and top

  // host: element to fill; urls: { pageId: imageUrl }; faces: PREVIEW_CUBE.faces; resetButton: optional button.
  // Returns a function that tears everything down.
  // options (optional): { pose(t) → { id: { center, right, up, normal } }, foldButton } for a solid that folds (t from 0, as
  // printed and assembled, to 1, folded flat); the button and the F key toggle it.
  function create(host, urls, faces, resetButton, options = {}) {
    const viewport = document.createElement('div');
    viewport.className = 'cube-viewport';
    viewport.tabIndex = 0;
    viewport.setAttribute('aria-label', '3D cube. Drag to rotate, scroll or pinch to zoom, right-drag or Shift-drag to move. Arrow keys rotate, plus and minus zoom, 0 resets.');
    const cube = document.createElement('div');
    cube.className = 'cube';
    viewport.append(cube);
    host.append(viewport);

    const SIZE = 200;                       // face edge in px before zooming; the solid is scaled to fit
    // Distance from the middle to the furthest corner, in face edges (a unit cube has 0.866).
    const radius = Math.max(...Object.values(faces).flatMap(f => [-1, 1].flatMap(a => [-1, 1].map(b =>
      Math.hypot(...add(f.center, add(scale(f.right, a / 2), scale(f.up, b / 2))))))));
    // Basis in CSS coordinates (y down): right, down (= -up), normal. A hair of overlap hides seams between faces.
    const toCss = v => [v[0], -v[1], v[2]];
    function place(entry, f) {
      const R = toCss(f.right).map(n => n * 1.003), D = toCss(f.up).map(n => -n * 1.003), N = toCss(f.normal), C = toCss(f.center);
      entry.face.style.transform = `matrix3d(${R[0]},${R[1]},${R[2]},0,${D[0]},${D[1]},${D[2]},0,${N[0]},${N[1]},${N[2]},0,${C[0] * SIZE},${C[1] * SIZE},${C[2] * SIZE},1)`;
      entry.normal = N;
    }
    const entries = Object.entries(faces).map(([id, f]) => {
      const face = document.createElement('div');
      face.className = 'cube-face';
      face.style.width = face.style.height = SIZE + 'px';
      face.style.margin = (-SIZE / 2) + 'px 0 0 ' + (-SIZE / 2) + 'px';
      // The picture goes on the face itself, or on a layer inside it when only part of the square is used (a clip-path would
      // flatten the face and lose the paper on its back).
      const art = f.clip ? document.createElement('div') : face;
      if (f.clip) {
        art.className = 'cube-art';
        face.classList.add('clipped');
        face.append(art);
      }
      art.style.backgroundImage = `url('${urls[f.image || id]}')`;
      if (f.quadrant) {          // a quarter of a larger image: 'tl', 'tr', 'bl' or 'br'
        art.style.backgroundSize = '200% 200%';
        art.style.backgroundPosition = (f.quadrant[1] === 'r' ? '100%' : '0') + ' ' + (f.quadrant[0] === 'b' ? '100%' : '0');
      }
      const polygon = f.clip ? `polygon(${f.clip.map(([x, y]) => `${(x * 100).toFixed(3)}% ${(y * 100).toFixed(3)}%`).join(',')})` : '';
      if (f.clip) art.style.clipPath = polygon;
      face.setAttribute('role', 'img');
      face.setAttribute('aria-label', 'Face ' + (f.image || id));
      // Plain paper on the inside, visible through the openings between the squares.
      const inside = document.createElement('div');
      inside.className = 'cube-inside';
      // (the paper is turned about its vertical axis, so its outline is mirrored left to right)
      if (f.clip) inside.style.clipPath = `polygon(${f.clip.map(([x, y]) => `${((1 - x) * 100).toFixed(3)}% ${(y * 100).toFixed(3)}%`).join(',')})`;
      face.append(inside);
      cube.append(face);
      const entry = { id, face };
      place(entry, f);
      return entry;
    });

    let rot = START(), zoom = 1, panX = 0, panY = 0, fit = 1;
    const MIN_ZOOM = 0.3, MAX_ZOOM = 6;
    const light = (() => { const v = [-0.4, -0.6, 0.7], l = Math.hypot(...v); return v.map(n => n / l); })();

    function render() {
      const m = rot;
      cube.style.transform = `translate(${panX}px,${panY}px) scale(${zoom * fit}) matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,0,0,0,1)`;
      for (const { face, normal } of entries) {
        const n = [0, 1, 2].map(i => m[i * 3] * normal[0] + m[i * 3 + 1] * normal[1] + m[i * 3 + 2] * normal[2]);
        face.style.setProperty('--shade', (0.42 * (1 - Math.max(0, dot(n, light)) ** 0.8) * 0.9).toFixed(3));
      }
    }

    // Folding: t = 0 is the model as assembled, 1 folded flat. Toggled by the button or the F key, animated.
    let fold = 0, foldTarget = 0, foldFrame = 0;
    function setFold(t) {
      fold = t;
      const poses = options.pose(t);
      for (const entry of entries) place(entry, poses[entry.id]);
      render();
    }
    function toggleFold() {
      if (!options.pose) return;
      foldTarget = foldTarget ? 0 : 1;
      if (options.foldButton) {
        options.foldButton.textContent = foldTarget ? 'Unfold' : 'Fold';
        options.foldButton.setAttribute('aria-pressed', foldTarget ? 'true' : 'false');
      }
      cancelAnimationFrame(foldFrame);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setFold(foldTarget); return; }
      const from = fold, start = performance.now(), duration = 1500 * Math.abs(foldTarget - from);
      const step = now => {
        const k = duration ? Math.min(1, (now - start) / duration) : 1, e = k * k * (3 - 2 * k);
        setFold(from + (foldTarget - from) * e);
        if (k < 1) foldFrame = requestAnimationFrame(step);
      };
      foldFrame = requestAnimationFrame(step);
    }
    options.foldButton?.addEventListener('click', toggleFold);
    function resize() {
      fit = Math.min(viewport.clientWidth, viewport.clientHeight) * 0.5 * 0.866 / (SIZE * radius);
      render();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);

    const rotate = (dx, dy) => {
      const length = Math.hypot(dx, dy);
      if (!length) return;
      // Dragging right swings the front face right; dragging down tips the top towards the viewer.
      rot = multiply(rotation(-dy / length, dx / length, 0, length * 0.0095), rot);
      render();
    };
    const zoomBy = factor => { zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor)); render(); };
    const move = (dx, dy) => { panX += dx; panY += dy; render(); };
    function reset() { rot = START(); zoom = 1; panX = panY = 0; render(); }
    resetButton?.addEventListener('click', reset);

    // Pointer gestures: one pointer rotates (or moves, with Shift / right / middle button); two pointers pinch and move.
    const pointers = new Map();
    let mode = 'rotate';
    const pair = () => { const [a, b] = pointers.values(); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    viewport.addEventListener('pointerdown', e => {
      if (pointers.size >= 2) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      mode = (e.button === 1 || e.button === 2 || e.shiftKey) ? 'move' : 'rotate';
      viewport.setPointerCapture(e.pointerId);
      viewport.focus({ preventScroll: true });
      viewport.classList.add('dragging');
      e.preventDefault();
    });
    viewport.addEventListener('pointermove', e => {
      const previous = pointers.get(e.pointerId);
      if (!previous) return;
      const before = pointers.size === 2 ? pair() : null;
      const dx = e.clientX - previous.x, dy = e.clientY - previous.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (before) {
        const after = pair();
        move(after.x - before.x, after.y - before.y);
        if (before.d > 1) zoomBy(after.d / before.d);
      } else if (mode === 'move') move(dx, dy);
      else rotate(dx, dy);
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (!pointers.size) viewport.classList.remove('dragging');
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(type, end);
    viewport.addEventListener('contextmenu', e => e.preventDefault());
    viewport.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomBy(Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015)));
    }, { passive: false });
    viewport.addEventListener('dblclick', reset);

    function keyboard(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') !== host.closest('dialog')) return;
      const step = e.shiftKey ? 40 : 14;
      const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (arrows[e.key]) { if (e.shiftKey) move(...arrows[e.key]); else rotate(...arrows[e.key]); }
      else if (e.key === '+' || e.key === '=') zoomBy(1.2);
      else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.2);
      else if (e.key === '0') reset();
      else if ((e.key === 'f' || e.key === 'F') && options.pose && !e.repeat) toggleFold();
      else return;
      e.preventDefault();
    }
    document.addEventListener('keydown', keyboard);
    resize();
    return () => { cancelAnimationFrame(foldFrame); observer.disconnect(); document.removeEventListener('keydown', keyboard); };
  }

  window.MakazeneCube = { create, basis, surfacePoint, cubeFaces, foldNet };
})();
