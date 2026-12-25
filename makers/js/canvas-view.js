// Keep the print layout in its original coordinates. Only the editor view moves.
document.addEventListener('DOMContentLoaded', () => {
  const pieces = [...document.querySelectorAll('.dropzone, .not-a-dropzone, .flap')];
  if (!pieces.length) return;
  const panels = pieces.filter(el => el.classList.contains('dropzone'));
  const viewport = document.createElement('main');
  viewport.id = 'canvas-viewport';
  viewport.tabIndex = 0;
  viewport.setAttribute('aria-label', 'Zine layout. Drag or use arrow keys to pan. Pinch or use plus and minus to zoom. Press equals to fit the layout.');
  const layer = document.createElement('div');
  layer.id = 'canvas-layer';
  document.body.prepend(viewport);
  viewport.append(layer);
  layer.append(...pieces);

  // Coloris returns focus to its invisible launcher after every dismissal.
  const colourLauncher = document.getElementById('coloris-field');
  colourLauncher.tabIndex = -1;
  colourLauncher.addEventListener('close', () => {
    queueMicrotask(() => {
      if (document.activeElement === colourLauncher) viewport.focus({ preventScroll: true });
    });
  });

  // The clipped glue flaps occupy only the leading strip of their square elements.
  const outlines = pieces.map(piece => {
    if (!piece.classList.contains('flap')) return piece;
    const strip = document.createElement('span');
    strip.className = 'flap-extent';
    strip.setAttribute('aria-hidden', 'true');
    piece.append(strip);
    return strip;
  });

  const controls = document.getElementById('canvas-controls');
  const shell = document.getElementById('maker-menu');
  const toggle = document.getElementById('menu-toggle');
  const panel = document.getElementById('menu-panel');
  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (!open && panel.contains(document.activeElement)) toggle.focus();
  }
  toggle.addEventListener('click', () => {
    menu.hidden = true;
    setOpen(panel.hidden);
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !panel.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  }, true);
  shell.addEventListener('focusout', event => {
    if (!panel.hidden && event.relatedTarget && !shell.contains(event.relatedTarget)) setOpen(false);
  });
  panel.addEventListener('click', event => {
    if (!controls.contains(event.target) && event.target.closest('button, a')) setOpen(false);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      toggle.focus();
      event.preventDefault();
    }
  });
  shell.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (panel.hidden) setOpen(true);
    const items = [...panel.querySelectorAll('button:not(:disabled), a[href]')];
    const index = items.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown' ? index + 1 : (index < 0 ? items.length - 1 : index - 1);
    items[(next + items.length) % items.length].focus();
  });
  function control(label, shortcut, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-keyshortcuts', shortcut);
    const hint = document.createElement('kbd');
    hint.setAttribute('aria-hidden', 'true');
    hint.textContent = shortcut === '-' ? '−' : shortcut;
    button.append(hint);
    button.addEventListener('click', action);
    controls.append(button);
    return button;
  }
  const step = 1.25;
  const smaller = control('Zoom out', '-', () => zoom(scale / step));
  const larger = control('Zoom in', '+', () => zoom(scale * step));
  control('Fit layout', '=', fit);

  let scale = 1, x = 0, y = 0, minimum = 0.5, maximum = 12;
  let bounds, frame, panelRects, fitScale;
  let mode = 'initial';
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const menu = document.getElementById('page-menu');
  function measure() {
    layer.style.transform = 'translate(0, 0)';
    const rects = outlines.map(el => el.getBoundingClientRect());
    panelRects = panels.map(el => el.getBoundingClientRect());
    bounds = {
      left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)),
      top: Math.min(...rects.map(r => r.top)), bottom: Math.max(...rects.map(r => r.bottom))
    };
    const width = viewport.clientWidth, height = viewport.clientHeight;
    const barBottom = shell.getBoundingClientRect().bottom;
    frame = { left: 14, right: width - 14, top: barBottom + 14, bottom: height - 14 };
    const layoutWidth = Math.max(1, bounds.right - bounds.left);
    const layoutHeight = Math.max(1, bounds.bottom - bounds.top);
    fitScale = Math.min((frame.right - frame.left) / layoutWidth,
      Math.max(1, frame.bottom - frame.top) / layoutHeight);
    minimum = Math.min(0.5, fitScale);
    maximum = Math.max(12, fitScale * 2);
  }
  function render() {
    // Keep a reachable strip of the layout inside the unobstructed editing area.
    const reach = Math.min(44, (frame.right - frame.left) / 3, (frame.bottom - frame.top) / 3);
    x = clamp(x, frame.left + reach - bounds.right * scale, frame.right - reach - bounds.left * scale);
    y = clamp(y, frame.top + reach - bounds.bottom * scale, frame.bottom - reach - bounds.top * scale);
    layer.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    smaller.disabled = scale <= minimum;
    larger.disabled = scale >= maximum;
    menu.hidden = true;
  }
  function centerOn(cx, cy) {
    x = (frame.left + frame.right) / 2 - cx * scale;
    y = (frame.top + frame.bottom) / 2 - cy * scale;
    render();
  }
  function fit() {
    setOpen(false);
    mode = 'fit';
    scale = fitScale;
    centerOn((bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2);
  }
  function initialView() {
    const cx = (bounds.left + bounds.right) / 2, cy = (bounds.top + bounds.bottom) / 2;
    if (innerWidth > 700 && !(matchMedia('(pointer: coarse)').matches && innerHeight < 550)) {
      scale = Math.min(1, fitScale);
      centerOn(cx, cy);
      return;
    }
    // Small screens: the whole sheet, so nothing is cut off; pinch or the menu zoom in from there.
    scale = clamp(fitScale, minimum, maximum);
    centerOn(cx, cy);
  }
  function zoom(value, ax = (frame.left + frame.right) / 2, ay = (frame.top + frame.bottom) / 2) {
    mode = 'manual';
    const next = clamp(value, minimum, maximum);
    x = ax - (ax - x) * next / scale;
    y = ay - (ay - y) * next / scale;
    scale = next;
    render();
  }
  function pan(dx, dy) {
    mode = 'manual';
    x += dx;
    y += dy;
    render();
  }
  measure();
  initialView();

  // Preserve a nearby panel as the viewport and the underlying vw/vh layout resize.
  window.addEventListener('resize', () => {
    const cx = ((frame.left + frame.right) / 2 - x) / scale;
    const cy = ((frame.top + frame.bottom) / 2 - y) / scale;
    const distances = panelRects.map(r => Math.hypot(cx - r.left - r.width / 2, cy - r.top - r.height / 2));
    const index = distances.indexOf(Math.min(...distances));
    const old = panelRects[index];
    measure();
    const now = panelRects[index];
    if (mode === 'fit') fit();
    else if (mode === 'initial') initialView();
    else {
      scale = clamp(scale * old.width / Math.max(1, now.width), minimum, maximum);
      centerOn(now.left + (cx - old.left) * now.width / Math.max(1, old.width),
        now.top + (cy - old.top) * now.height / Math.max(1, old.height));
    }
  });

  const pointers = new Map();
  let dragged = false;
  function pair() {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  viewport.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    if (!pointers.size) dragged = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewport.focus({ preventScroll: true });
    // Capture on the original target to preserve native tap and double-click targeting.
    e.target.setPointerCapture(e.pointerId);
    if (pointers.size === 2) { dragged = true; menu.hidden = true; }
  });
  viewport.addEventListener('pointermove', e => {
    const previous = pointers.get(e.pointerId);
    if (!previous) return;
    const dx = e.clientX - previous.x, dy = e.clientY - previous.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    dragged = true;
    viewport.classList.add('panning');
    const before = pointers.size === 2 ? pair() : null;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (before) {
      const after = pair();
      x += after.x - before.x;
      y += after.y - before.y;
      zoom(scale * after.span / Math.max(1, before.span), after.x, after.y);
    } else pan(dx, dy);
  });
  function end(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) viewport.classList.remove('panning');
  }
  viewport.addEventListener('pointerup', end);
  viewport.addEventListener('pointercancel', end);
  viewport.addEventListener('lostpointercapture', end);
  for (const type of ['click', 'dblclick']) viewport.addEventListener(type, e => {
    if (dragged) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  viewport.addEventListener('dragstart', e => e.preventDefault());
  viewport.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoom(scale * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  }, { passive: false });
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || !menu.hidden ||
        (!viewport.contains(e.target) && !shell.contains(e.target) && e.target !== document.body) ||
        document.querySelector('#instructions-modal:not([hidden]), #working-modal:not([hidden]), #makazene-error-modal:not([hidden])') ||
        document.querySelector('.clr-picker.clr-open')) return;
    const moves = { ArrowLeft: [64, 0], ArrowRight: [-64, 0], ArrowUp: [0, 64], ArrowDown: [0, -64] };
    if (moves[e.key]) pan(...moves[e.key]);
    else if (e.key === '+') zoom(scale * step);
    else if (e.key === '=') fit();
    else if (e.key === '-') zoom(scale / step);
    else return;
    e.preventDefault();
  });
});
