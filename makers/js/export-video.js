/* Menu → Create video (the book zines: the 8-page wonders, the 12-page wonder and the 16-page zine #2).
   Makes a silent landscape video of the zine, to send or post: the cover, the pages turning one by one, the back cover, then the hidden poster
   (if it has a picture or a colour). Everything happens on this device and nothing is uploaded.

   The pages are drawn as they will print (preview.js, MakazenePanelCanvas), so the video shows the current pictures, adjustments and backgrounds.
   The animation is drawn frame by frame on a canvas (a page turn is a leaf cut into narrow strips, bent and lit) and encoded:
   - as MP4 (H.264) with WebCodecs and the small muxer below, where the browser can encode H.264 (current Chrome, Edge, Safari);
   - otherwise as WebM, by recording the canvas while it plays (Firefox), which takes as long as the video lasts.

   The page defines window.PREVIEW_PAGES = { order: [panel ids, front cover … back cover (an even number)], poster: panel id } (see preview.js). */
(function () {
  'use strict';
  const SIZES = {
    hd: { W: 1280, H: 720, bitrate: 2.5e6, label: 'Landscape 1280 × 720' },
    full: { W: 1920, H: 1080, bitrate: 4e6, label: 'Landscape 1920 × 1080 (Full HD)' }
  };
  const DEPTH = 4;                                        // how much larger the turning leaf grows as it comes toward the viewer (the larger, the less); kept small so the leaf hardly leaves the frame
  const FPS = 30, PADDING = .05, MARGIN = .035;           // the margin left round the hidden poster (share of the short side), and above and below the turning leaf (share of the height)
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);
  const pause = () => new Promise(resolve => setTimeout(resolve, 0));

  // ---- the timeline: the cover, then for each spread a turn and a rest, then the hidden poster
  function timeline(count, s, poster) {
    const last = count / 2, segments = [];
    let t = 0;
    const add = (d, x) => { segments.push({ ...x, start: t, end: t + d }); t += d; };
    add(s.cover, { kind: 'rest', pos: 0 });
    for (let p = 0; p < last; p++) { add(s.turn, { kind: 'turn', pos: p }); add(p === last - 1 ? s.cover : s.hold, { kind: 'rest', pos: p + 1 }); }
    if (poster) { add(s.reveal, { kind: 'reveal', pos: last }); add(s.hidden, { kind: 'hidden', pos: last }); }
    return { segments, total: t, last };
  }
  function at(t, tl) {
    const x = tl.segments.find(x => t < x.end) || tl.segments[tl.segments.length - 1];
    return { ...x, u: clamp((t - x.start) / (x.end - x.start), 0, 1) };
  }

  // ---- drawing
  // scene: { W, H, pages: [canvases: front cover … back cover], poster: canvas or null, w, h: a page's size on screen, pad, last }
  function crop(im, w, h) {
    const r = w / h, ir = im.width / im.height;
    return ir > r ? [(im.width - im.height * r) / 2, 0, im.height * r, im.height] : [0, (im.height - im.width / r) / 2, im.width, im.width / r];
  }
  const SIGMA = 11, SHADOW_A = .333, SHADOW_DY = 12;                       // (a canvas shadow of blur 22 is a gaussian of sigma 11)
  function erf(x) { const t = 1 / (1 + .3275911 * Math.abs(x)), r = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -r : r; }
  const erfc = x => 1 - erf(x);
  function drawPage(ctx, im, x, y, w, h, side) {
    if (!im) return;
    ctx.save();
    ctx.shadowColor = '#332b2555'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#f4efe4'; ctx.fillRect(x, y, w, h);
    ctx.shadowColor = 'transparent';
    ctx.drawImage(im, ...crop(im, w, h), x, y, w, h);
    const g = ctx.createLinearGradient(side === 'left' ? x + w : x, y, side === 'left' ? x + w - w * .23 : x + w * .23, y);      // the shade of the gutter
    g.addColorStop(0, '#120c0644'); g.addColorStop(1, '#120c0600');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawFrame(ctx, S, state) {
    const { W, H, w, h, pad, last, pages } = S;
    const bg = ctx.createRadialGradient(W * .42, H * .25, 0, W * .5, H * .5, Math.max(W, H) * .8);
    bg.addColorStop(0, '#efede5'); bg.addColorStop(1, '#d1cdc2');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const p = state.pos || 0, e = state.kind === 'turn' ? smooth(state.u) : 0;
    const shift = q => q === 0 ? -.5 : q === last ? .5 : 0;          // the cover and the back cover sit alone, in the middle
    const c = W / 2 + w * (shift(p) * (1 - e) + shift(Math.min(last, p + 1)) * e), y = (H - h) / 2;
    ctx.save();
    ctx.translate(c, H / 2); ctx.rotate(-.006); ctx.translate(-c, -H / 2);
    if (state.kind === 'turn') {
      drawPage(ctx, pages[2 * p - 1], c - w, y, w, h, 'left');
      drawPage(ctx, pages[2 * p + 2], c, y, w, h, 'right');
      const spill = !!pages[2 * p + 2];
      // the turning leaf: narrow strips, bent more at the middle of the turn, drawn from the back to the front
      const N = 72, d = w / N, ang = Math.PI * e;
      const bend = Math.sin(Math.PI * e) * 1.75 * (1 - 1.6 * smooth(clamp((e - .5) * 2, 0, 1)));
      let x = c, z = 0;
      const strips = [];
      for (let j = 0; j < N; j++) {
        const a = ang + bend * ((j + .5) / N - .5), nx = x + d * Math.cos(a), nz = z + d * Math.sin(a);
        strips.push({ j, x, z, nx, nz, a }); x = nx; z = nz;
      }
      strips.sort((a, b) => (a.z + a.nz) - (b.z + b.nz));
      for (const q of strips) {
        const back = Math.cos(q.a) < 0, im = pages[2 * p + (back ? 1 : 0)];
        if (!im) continue;
        const [sx, sy, sw, sh] = crop(im, w, h), j = back ? N - 1 - q.j : q.j;
        const scale1 = 1 + q.z / (W * DEPTH), scale2 = 1 + q.nz / (W * DEPTH);
        const x1 = c + (q.x - c) * scale1, x2 = c + (q.nx - c) * scale2;
        const top = ((H / 2 - h * scale1 / 2) + (H / 2 - h * scale2 / 2)) / 2, hh = H - 2 * top;
        const a = Math.min(x1, x2), b = Math.max(x1, x2);
        ctx.drawImage(im, sx + j * sw / N, sy, sw / N, sh, a, top, Math.max(1, b - a + .8), hh);
        const spine = .267 * Math.max(0, 1 - ((q.j + .5) / N) / .23);       // the shade of the gutter stays on the leaf (it is the same shade as on the page it lies on, so nothing jumps when the turn starts or ends)
        ctx.fillStyle = `rgba(18,12,6,${.25 * Math.abs(Math.sin(q.a)) + spine})`;
        ctx.fillRect(a, top, Math.max(1, b - a + .8), hh);
        // At rest the shadow of the right page falls on the left page next to the spine; the leaf takes it as it comes down on the left.
        const xm = (a + b) / 2, zm = (q.z + q.nz) / 2, lie = clamp(1 - zm / (w * .08), 0, 1);
        if (spill && xm < c && lie > 0) {
          const hx = .5 * erfc((c - xm) / (SIGMA * Math.SQRT2)) * lie;
          if (hx > .003) {
            const g = ctx.createLinearGradient(0, top, 0, top + hh);
            for (let k = 0; k <= 8; k++) { const yy = top + hh * k / 8; g.addColorStop(k / 8, `rgba(51,43,37,${(SHADOW_A * hx * .5 * (erf((yy - (y + SHADOW_DY)) / (SIGMA * Math.SQRT2)) - erf((yy - (y + h + SHADOW_DY)) / (SIGMA * Math.SQRT2)))).toFixed(4)})`); }
            ctx.fillStyle = g; ctx.fillRect(a, top, Math.max(1, b - a + .8), hh);
          }
        }
      }
    } else {
      drawPage(ctx, pages[2 * p - 1], c - w, y, w, h, 'left');
      drawPage(ctx, pages[2 * p], c, y, w, h, 'right');
    }
    ctx.restore();
    if ((state.kind === 'reveal' || state.kind === 'hidden') && S.poster) {        // the hidden poster rises over the book
      const u = state.kind === 'hidden' ? 1 : smooth(state.u), im = S.poster;
      const r = Math.min((W - 2 * pad) / im.width, (H - 2 * pad) / im.height);
      ctx.fillStyle = `rgba(22,22,22,${.8 * u})`; ctx.fillRect(0, 0, W, H);
      const scale = .07 + .93 * u, iw = im.width * r * scale, ih = im.height * r * scale;
      ctx.save();
      ctx.translate(W / 2, H / 2 + (1 - u) * h * .65); ctx.rotate(-.12 * (1 - u));
      ctx.shadowColor = '#0008'; ctx.shadowBlur = 30; ctx.globalAlpha = Math.min(1, u * 3);
      ctx.drawImage(im, -iw / 2, -ih / 2, iw, ih);
      ctx.restore();
    }
  }

  // ---- a minimal MP4 writer for the H.264 samples of WebCodecs (no libraries)
  const ascii = s => Uint8Array.from(s, c => c.charCodeAt(0)), u8 = (...a) => Uint8Array.from(a), u16 = n => u8(n >>> 8, n), u24 = n => u8(n >>> 16, n >>> 8, n),
    u32 = n => u8(n >>> 24, n >>> 16, n >>> 8, n), zeros = n => new Uint8Array(n);
  const cat = (...a) => { const b = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { b.set(x, p); p += x.length; } return b; };
  const box = (t, ...a) => cat(u32(8 + a.reduce((n, x) => n + x.length, 0)), ascii(t), ...a);
  const full = (t, v, f, ...a) => box(t, u8(v), u24(f), ...a);
  const matrix = cat(u32(65536), u32(0), u32(0), u32(0), u32(65536), u32(0), u32(0), u32(0), u32(0x40000000));
  function mux(samples, desc, W, H, fps) {
    const scale = 90000, delta = scale / fps, duration = samples.length * delta, ftyp = box('ftyp', ascii('isom'), u32(512), ascii('isomiso2avc1mp41'));
    const mdatHeader = cat(u32(8 + samples.reduce((n, s) => n + s.data.length, 0)), ascii('mdat'));
    const mvhd = full('mvhd', 0, 0, zeros(8), u32(scale), u32(duration), u32(65536), u16(256), zeros(10), matrix, zeros(24), u32(2));
    const tkhd = full('tkhd', 0, 7, zeros(8), u32(1), u32(0), u32(duration), zeros(8), u16(0), u16(0), u16(0), u16(0), matrix, u32(W * 65536), u32(H * 65536));
    const mdhd = full('mdhd', 0, 0, zeros(8), u32(scale), u32(duration), u16(0x55c4), u16(0));
    const hdlr = full('hdlr', 0, 0, u32(0), ascii('vide'), zeros(12), ascii('VideoHandler\0'));
    const vmhd = full('vmhd', 0, 1, zeros(8));
    const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)));
    const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(24), u16(0xffff), box('avcC', desc));
    const stsd = full('stsd', 0, 0, u32(1), avc1), stts = full('stts', 0, 0, u32(1), u32(samples.length), u32(delta)), stsc = full('stsc', 0, 0, u32(1), u32(1), u32(samples.length), u32(1));
    const stsz = full('stsz', 0, 0, u32(0), u32(samples.length), cat(...samples.map(s => u32(s.data.length))));
    const keys = samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean), stss = full('stss', 0, 0, u32(keys.length), cat(...keys.map(u32)));
    const makeMoov = offset => box('moov', mvhd, box('trak', tkhd, box('mdia', mdhd, hdlr, box('minf', vmhd, dinf, box('stbl', stsd, stts, stsc, stsz, full('stco', 0, 0, u32(1), u32(offset)), stss)))));
    const moov = makeMoov(ftyp.length + makeMoov(0).length + 8);
    return new Blob([ftyp, moov, mdatHeader, ...samples.map(s => s.data)], { type: 'video/mp4' });
  }
  async function h264Config(size) {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    for (const codec of ['avc1.420033', 'avc1.42002a', 'avc1.4d0033', 'avc1.640033']) {
      const config = { codec, width: size.W, height: size.H, bitrate: size.bitrate, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch (e) { /* try the next */ }
    }
    return null;
  }

  // ---- encoding
  async function encodeMp4(canvas, ctx, S, tl, config, job) {
    const frames = Math.ceil(tl.total * FPS), samples = [];
    let description = null, failure = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description) description = new Uint8Array(meta.decoderConfig.description).slice();
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
        samples.push({ data, key: chunk.type === 'key', ts: chunk.timestamp });
      },
      error: e => { failure = e; }
    });
    try {
      encoder.configure(config);
      let last = '';
      for (let i = 0; i < frames; i++) {
        if (job.aborted) throw new Error('Cancelled.');
        if (failure) throw failure;
        const state = at(i / FPS, tl), still = state.kind === 'rest' || state.kind === 'hidden', key = state.kind + state.pos;
        if (!still || key !== last) drawFrame(ctx, S, state);        // a resting page is drawn once
        last = key;
        const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round((i + 1) * 1e6 / FPS) - Math.round(i * 1e6 / FPS) });
        try { encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); } finally { frame.close(); }
        while (encoder.encodeQueueSize > 8) {
          if (job.aborted || failure) throw failure || new Error('Cancelled.');
          await new Promise(r => setTimeout(r, 5));
        }
        if (i % 10 === 0) { job.progress(i / frames); await pause(); }
      }
      await encoder.flush();
      if (failure) throw failure;
      if (job.aborted) throw new Error('Cancelled.');
      if (!description || samples.length !== frames) throw new Error('The encoder did not return a complete video.');
      if (samples.some((x, i) => i && x.ts < samples[i - 1].ts)) throw new Error('The encoder returned frames out of order; try another browser.');
      return { blob: mux(samples, description, S.W, S.H, FPS), type: 'video/mp4', extension: 'mp4' };
    } finally { if (encoder.state !== 'closed') encoder.close(); }
  }
  // Where the browser cannot encode H.264: record the canvas as it is drawn, in real time.
  async function recordWebm(canvas, ctx, S, tl, job) {
    if (!canvas.captureStream || !window.MediaRecorder) throw new Error('This browser cannot make videos. Try current Chrome, Edge, Safari or Firefox.');
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
    if (!type) throw new Error('This browser cannot make videos. Try current Chrome, Edge, Safari or Firefox.');
    const stream = canvas.captureStream(FPS), recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2.5e6 }), parts = [];
    recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    drawFrame(ctx, S, at(0, tl));
    recorder.start(500);
    const begin = performance.now();
    await new Promise((resolve, reject) => {
      const tick = now => {
        if (job.aborted) return reject(new Error('Cancelled.'));
        const t = (now - begin) / 1000;
        drawFrame(ctx, S, at(Math.min(t, tl.total - 1e-3), tl));
        job.progress(Math.min(1, t / tl.total));
        if (t < tl.total) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    }).catch(error => { if (recorder.state !== 'inactive') recorder.stop(); stream.getTracks().forEach(t => t.stop()); throw error; });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(t => t.stop());
    return { blob: new Blob(parts, { type: 'video/webm' }), type: 'video/webm', extension: 'webm' };
  }

  // ---- the dialog
  const STYLE = `.zv-dialog { width: min(520px, calc(100% - 24px)); } .zv-dialog label { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 10px; font-size: 15px; }
    .zv-dialog input, .zv-dialog select { font: inherit; padding: 5px 8px; border: 1px solid #b4ada1; border-radius: 4px; background: #fff; color: inherit; width: 220px; max-width: 55%; box-sizing: border-box; }
    .zv-dialog progress { width: 100%; height: 12px; accent-color: #963737; } .zv-dialog video { width: 100%; max-height: 60vh; background: #222; display: block; margin: 0 0 12px; }
    .zv-dialog .zv-note { font-size: 13px; color: #555; } .zv-dialog a.zv-download { text-decoration: none; }`;
  let open = false;
  function createVideo() {
    if (open) return;
    const config = window.PREVIEW_PAGES;
    if (!config || !config.order || config.order.length < 2 || config.order.length % 2) return;
    open = true;
    if (!document.getElementById('zv-style')) { const style = document.createElement('style'); style.id = 'zv-style'; style.textContent = STYLE; document.head.append(style); }
    const poster = document.getElementById(config.poster);
    const hasPoster = !!(poster && ((poster.querySelector('img') && poster._imgBytes) || poster.style.backgroundColor || poster._texts?.length));
    const dialog = document.createElement('dialog');
    dialog.className = 'image-adjust-dialog zv-dialog';
    dialog.setAttribute('aria-labelledby', 'zv-title');
    const job = { aborted: false, progress() {} };
    let url = null, file = null, working = false;
    const close = () => { job.aborted = true; if (url) URL.revokeObjectURL(url); dialog.close(); };
    dialog.addEventListener('close', () => { job.aborted = true; if (url) URL.revokeObjectURL(url); dialog.remove(); open = false; document.getElementById('menu-toggle')?.focus(); });

    function settingsView() {
      const many = config.order.length > 8;
      dialog.innerHTML = `<h2 id="zv-title">Create video</h2>
        <p>A silent video of your zine: the cover, the pages turning one by one, the back cover${hasPoster ? ' and then the hidden poster' : ''}. It is made on this device; nothing is uploaded.</p>
        <label>Size <select data-size>${Object.entries(SIZES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <label>Seconds on each spread <input data-hold type="number" min="1" max="30" step="0.5" value="${many ? 3 : 3.5}"></label>
        <label>Seconds on the covers <input data-cover type="number" min="1" max="30" step="0.5" value="2.5"></label>
        ${hasPoster ? '<label>Seconds on the hidden poster <input data-hidden type="number" min="1" max="30" step="0.5" value="5"></label>' : ''}
        <div class="crop-actions"><span></span><button type="button" data-cancel>Cancel</button><button type="button" data-apply>Create video</button></div>`;
      dialog.querySelector('[data-cancel]').onclick = close;
      dialog.querySelector('[data-apply]').onclick = () => start({
        size: SIZES[dialog.querySelector('[data-size]').value],
        hold: clamp(+dialog.querySelector('[data-hold]').value || 3.5, 1, 30), cover: clamp(+dialog.querySelector('[data-cover]').value || 2.5, 1, 30),
        hidden: clamp(+(dialog.querySelector('[data-hidden]') || {}).value || 5, 1, 30), turn: 1.15, reveal: 1.1
      });
    }
    function workingView(text) {
      dialog.innerHTML = `<h2 id="zv-title">Creating video</h2><p data-text role="status"></p><progress max="1" value="0"></progress>
        <div class="crop-actions"><span></span><button type="button" data-cancel>Cancel</button></div>`;
      dialog.querySelector('[data-text]').textContent = text;
      dialog.querySelector('[data-cancel]').onclick = () => { job.aborted = true; dialog.querySelector('[data-text]').textContent = 'Cancelling…'; };
      const bar = dialog.querySelector('progress');
      job.progress = v => { bar.value = v; };
    }
    function message(title, text) {
      dialog.innerHTML = `<h2 id="zv-title"></h2><p data-text></p><div class="crop-actions"><span></span><button type="button" data-cancel>Close</button></div>`;
      dialog.querySelector('#zv-title').textContent = title; dialog.querySelector('[data-text]').textContent = text;
      dialog.querySelector('[data-cancel]').onclick = close;
    }
    function resultView(result, seconds) {
      const name = (window.MakazeneFileName ? window.MakazeneFileName(result.extension) : 'makazene-zine.' + result.extension);
      url = URL.createObjectURL(result.blob);
      file = new File([result.blob], name, { type: result.type });
      dialog.innerHTML = `<h2 id="zv-title">Your video</h2><video controls playsinline></video>
        <p class="zv-note" data-note></p>
        <div class="crop-actions"><span></span><button type="button" data-cancel>Close</button><button type="button" data-share hidden>Share</button><a class="zv-download" download><button type="button" data-apply>Download</button></a></div>`;
      dialog.querySelector('video').src = url;
      const link = dialog.querySelector('a'); link.href = url; link.download = name;
      dialog.querySelector('[data-note]').textContent = `${seconds.toFixed(0)} seconds · ${(result.blob.size / 1048576).toFixed(1)} MB · ${result.extension.toUpperCase()}` +
        (result.extension === 'webm' ? '. This browser made a WebM video; most phones and apps prefer MP4, which Chrome, Edge and Safari can make.' : '');
      dialog.querySelector('[data-cancel]').onclick = close;
      const share = dialog.querySelector('[data-share]');
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        share.hidden = false;
        share.onclick = async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') message('Could not share', 'Download the video instead.'); } };
      }
    }

    async function start(s) {
      if (working) return;
      working = true; job.aborted = false;
      workingView('Drawing the pages…');
      const size = s.size, canvas = document.createElement('canvas');
      canvas.width = size.W; canvas.height = size.H;
      const ctx = canvas.getContext('2d', { alpha: false });
      try {
        const pad = PADDING * Math.min(size.W, size.H), ratio = MakazeneEditor.frameRatio(document.getElementById(config.order[0]));
        // The pages stay inside the frame all the time: the turning leaf grows by w / (W * DEPTH) as it comes toward the viewer, so a page's height h must satisfy
        // h * (1 + h * ratio / (W * DEPTH)) <= the height left by the margins (solved for h), and a spread must fit the width.
        const room = size.H * (1 - 2 * MARGIN), k = ratio / (size.W * DEPTH);
        const h = Math.min((Math.sqrt(1 + 4 * k * room) - 1) / (2 * k), (size.W - 2 * pad) / (2 * ratio)), w = h * ratio;
        const pages = [];
        await window.MakazeneText?.ready();                // the fonts of the texts
        for (const id of config.order) { await pause(); if (job.aborted) throw new Error('Cancelled.'); pages.push(window.MakazenePanelCanvas(document.getElementById(id), Math.ceil(Math.max(w, h)))); }
        let poster = null;
        if (hasPoster) { await pause(); poster = window.MakazenePanelCanvas(document.getElementById(config.poster), Math.max(size.W, size.H)); }
        const S = { W: size.W, H: size.H, w, h, pad, last: pages.length / 2, pages, poster };
        const tl = timeline(pages.length, s, !!poster);
        const mp4 = await h264Config(size);
        workingView(mp4 ? 'Encoding the video…' : 'Recording the video: keep this tab open until it is done…');
        const result = mp4 ? await encodeMp4(canvas, ctx, S, tl, mp4, job) : await recordWebm(canvas, ctx, S, tl, job);
        for (const page of pages) page.width = page.height = 0;
        if (poster) poster.width = poster.height = 0;
        resultView(result, tl.total);
      } catch (error) {
        if (error && error.message === 'Cancelled.') { close(); return; }
        console.error('Create video failed', error);
        message('Could not create the video', (error && error.message) || String(error));
      } finally { working = false; }
    }
    document.body.append(dialog);
    settingsView();
    dialog.showModal();
  }
  window.createVideo = createVideo;
  window.MakazeneVideo = { timeline, at, drawFrame, mux };            // for tests
})();
