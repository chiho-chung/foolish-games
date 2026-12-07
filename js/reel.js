(function () {
  const DT = (window.DT = window.DT || {});
  const TAU = Math.PI * 2;
  const { FONT, tr, upper } = DT;
  const TITLE = () => tr('DUCT TAPE FIXES EVERYTHING™');
  const FRY = 'saturate(4) contrast(1.8) brightness(1.08) hue-rotate(-12deg)'; // same as the deep-fried canvas filter in style.css
  const RW = 720, RH = 1280;  // the reel: 9:16 for TikTok, Shorts and Reels
  const CW = 1080, CH = 1350; // the screenshot: 4:5 for X and Facebook feeds
  const FRAME = { x: 20, y: 262, w: 680, h: 600 }; // where the job sits in the reel (the world box is 680 x 600)
  const OUTRO = 2400;  // ms the reel keeps rolling after the fix, for the stamp and stars
  const SHOT_AT = 650; // ms after the fix the screenshot is taken, once the FIXED! popup and doge words are up
  const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];

  const game = document.getElementById('canvas'), gameBox = document.getElementById('game');
  const reel = document.createElement('canvas');
  reel.width = RW;
  reel.height = RH;
  const rc = reel.getContext('2d');
  const canRecord = typeof MediaRecorder === 'function' && typeof reel.captureStream === 'function';
  const MIME = canRecord ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || '' : '';
  const headStrip = DT.makeStrip({ x: -210, y: 0 }, { x: 210, y: 0 }); // made once, or its torn ends would flicker
  const listeners = [];
  let job = null, entry = null, last = null, rec = null, track = null, reelBack = null;
  let phase = 'idle', outroAt = 0, shotDue = 0, drawnAt = 0, comboSeen = 0, comboAt = 0;

  // ---------- drawing helpers ----------
  const font = (size, o) => `${o.italic ? 'italic ' : ''}${o.bold ? 'bold ' : ''}${size}px ${o.face || FONT.impact}`;

  // Centered text with the meme outline (or a drop shadow), shrunk to fit maxW. Emoji break both, so keep them out.
  function text(g, str, x, y, size, color, o = {}) {
    g.font = font(size, o);
    const w = g.measureText(str).width;
    if (o.maxW && w > o.maxW) { size *= o.maxW / w; g.font = font(size, o); }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (o.shadow) {
      g.fillStyle = 'rgba(0,0,0,0.75)';
      g.fillText(str, x + size * 0.07, y + size * 0.07);
    }
    if (o.stroke !== false) {
      g.lineJoin = 'round';
      g.lineWidth = size * 0.17;
      g.strokeStyle = '#000';
      g.strokeText(str, x, y);
    }
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  // Breaks at spaces, and between any two Chinese or Japanese characters (those languages use no spaces),
  // keeping closing punctuation with the character before it.
  const PIECES = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef][、。，．！？：；」』）〕】…]*|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+|\s+/g;
  function wrap(g, str, maxW) {
    const lines = [];
    let line = '';
    for (const piece of str.match(PIECES) || []) {
      if (line.trim() && piece.trim() && g.measureText(line + piece).width > maxW) {
        lines.push(line.trim());
        line = piece;
      } else line += piece;
    }
    if (line.trim()) lines.push(line.trim());
    return lines;
  }

  function backdrop(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#4a2f16');
    bg.addColorStop(1, '#170d05');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (let y = 20; y < h; y += 40) {
      for (let x = 20; x < w; x += 40) { g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); }
    }
    return c;
  }

  function tapeLabel(g, strip, str, x, y, k, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(k, k);
    DT.drawStrip(g, strip, 1, 1, DT.TAPES[0]);
    text(g, str, 0, 2, 26, '#111', { stroke: false, maxW: 380 });
    g.restore();
  }

  function tag(g, str, x, y, size) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.035);
    g.font = font(size, {});
    const w = g.measureText(str).width + size, h = size * 1.4;
    g.fillStyle = '#000';
    g.fillRect(-w / 2 + 4, -h / 2 + 4, w, h);
    g.fillStyle = '#e8261f';
    g.fillRect(-w / 2, -h / 2, w, h);
    g.lineWidth = 3;
    g.strokeStyle = '#000';
    g.strokeRect(-w / 2, -h / 2, w, h);
    text(g, str, 0, 2, size, '#fff', { stroke: false });
    g.restore();
  }

  function stamp(g, word, x, y, size, rot, k = 1) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.scale(k, k);
    g.font = font(size, {});
    const w = g.measureText(word).width + size * 0.8, h = size * 1.3;
    g.beginPath();
    if (g.roundRect) g.roundRect(-w / 2, -h / 2, w, h, size * 0.18);
    else g.rect(-w / 2, -h / 2, w, h);
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.fill();
    g.lineWidth = size * 0.1;
    g.strokeStyle = '#17a03a';
    g.stroke();
    text(g, word, 0, size * 0.05, size, '#17a03a', { stroke: false });
    g.restore();
  }

  // t = seconds since the stars started; they land one by one
  function stars(g, n, x, y, size, t = 9) {
    for (let i = 0; i < 5; i++) {
      const p = Math.min(1, (t - i * 0.12) / 0.16);
      if (p <= 0) continue;
      g.save();
      g.translate(x + (i - 2) * size * 1.08, y);
      g.scale(1.6 - p * 0.6, 1.6 - p * 0.6);
      g.globalAlpha = p;
      text(g, '★', 0, 0, size, i < n ? '#f5b301' : '#5e5444');
      g.restore();
    }
  }

  // the world box around the job, cut out of the live game canvas
  function drawJob(g, x, y, w, h) {
    const V = DT.View, k = V.dpr, s = V.scale * k;
    g.save();
    if (gameBox.matches('.deepfried, .flash-fry')) g.filter = FRY;
    g.drawImage(game, (V.ox - 340 * V.scale) * k, (V.oy - 300 * V.scale) * k, 680 * s, 600 * s, x, y, w, h);
    g.restore();
  }

  function photo(g, x, y, w, h, pad) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(x - pad + 12, y - pad + 14, w + pad * 2, h + pad * 2);
    g.fillStyle = '#fffbe8';
    g.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
    drawJob(g, x, y, w, h);
  }

  // ---------- one reel frame ----------
  function paint(now) {
    const G = DT.G, g = rc;
    g.drawImage((reelBack ||= backdrop(RW, RH)), 0, 0);
    tapeLabel(g, headStrip, TITLE(), RW / 2, 66, 1.35, -0.03);
    tag(g, tr('JOB {no}', { no: job.jobNo }), RW / 2, 142, 30);
    text(g, upper(job.name), RW / 2, 210, 60, '#fff', { maxW: RW - 60 });
    photo(g, FRAME.x, FRAME.y, FRAME.w, FRAME.h, 8);
    if (phase === 'play') {
      hud(g, G, now);
      intro(g, G);
    } else outro(g, (now - outroAt) / 1000);
    text(g, '#DuctTapeFixesEverything', RW / 2, 1240, 30, '#ffe14d');
  }

  function hud(g, G, now) {
    const integ = Math.max(0, Math.round(G.integrity)), bw = 460, bh = 38, bx = (RW - bw) / 2, by = 898;
    g.fillStyle = '#000';
    g.fillRect(bx + 4, by + 4, bw, bh);
    g.fillStyle = '#222';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = `hsl(${integ * 1.2}, 85%, 48%)`;
    g.fillRect(bx, by, (bw * integ) / 100, bh);
    g.lineWidth = 4;
    g.strokeStyle = G.hot ? '#e8261f' : '#000';
    g.strokeRect(bx, by, bw, bh);
    text(g, tr('INTEGRITY'), RW / 2, by + bh / 2 + 1, 20, '#fff', { maxW: bw - 20 });
    const task = G.split ? tr('TAPE ACROSS THE GAP {done}/{need}', { done: G.split.binds, need: G.split.need })
      : tr('CRACKS FIXED {done}/{need}', { done: G.cracks.filter((c) => c.fixed).length, need: G.L.cracks });
    text(g, task, RW / 2, 984, 34, '#fff', { maxW: RW - 60 });
    text(g, tr('{n} PTS', { n: G.score }), RW / 2, 1036, 40, '#ffe14d', { maxW: RW - 60 });
    if (G.combo !== comboSeen) { comboSeen = G.combo; comboAt = now; }
    if (G.combo < 2) return text(g, tr('CAN YOU FIX IT?'), RW / 2, 1140, 34, '#ffeec2', { face: FONT.comic, bold: true, stroke: false, shadow: true, maxW: RW - 60 });
    const t = (now - comboAt) / 1000, k = t < 0.25 ? 1.45 - t * 1.8 : 1;
    g.save();
    g.translate(RW / 2, 1130);
    g.rotate(-0.06);
    g.scale(k, k);
    text(g, tr('x{n} COMBO', { n: G.combo }), 0, 0, 68, '#ffe14d', { maxW: RW - 80 });
    g.restore();
  }

  // the hook for the first second, across the top of the photo so the first strip stays visible
  function intro(g, G) {
    const t = G.levelTime;
    if (t > 1.4) return;
    g.save();
    g.globalAlpha = t < 1 ? 1 : (1.4 - t) / 0.4;
    g.fillStyle = 'rgba(0,0,0,0.65)';
    g.fillRect(FRAME.x, FRAME.y + 16, FRAME.w, 100);
    text(g, tr('CAN DUCT TAPE FIX THIS?'), RW / 2, FRAME.y + 66, 52, '#ffe14d', { maxW: FRAME.w - 40 });
    g.restore();
  }

  function outro(g, t) {
    const m = entry.meta;
    stamp(g, m.word, RW - 170, FRAME.y + FRAME.h - 96, 72, -0.16, t < 0.2 ? 2.4 - t * 7 : 1);
    stars(g, m.stars, RW / 2, 950, 78, t - 0.35);
    if (t > 0.95) text(g, tr('+{n} BONUS', { n: m.gained }), RW / 2, 1040, 46, '#9dff6a', { maxW: RW - 60 });
    if (t < 1.25) return;
    const o = { face: FONT.comic, italic: true, bold: true, stroke: false, shadow: true };
    g.font = font(28, o);
    wrap(g, m.review, RW - 100).slice(0, 3).forEach((line, i) => text(g, line, RW / 2, 1108 + i * 38, 28, '#ffeec2', o));
  }

  // ---------- the screenshot card ----------
  function card(m) {
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    const g = c.getContext('2d');
    g.drawImage(backdrop(CW, CH), 0, 0);
    tapeLabel(g, DT.makeStrip({ x: -210, y: 0 }, { x: 210, y: 0 }), TITLE(), CW / 2, 84, 1.9, -0.025);
    tag(g, tr('JOB {no}', { no: m.jobNo }), CW / 2, 180, 36);
    text(g, upper(m.name), CW / 2, 254, 76, '#fff', { maxW: CW - 90 });
    const pw = 920, ph = 812, tape = DT.Unlocks.tape();
    g.save();
    g.translate(CW / 2, 318 + ph / 2);
    g.rotate(-0.018);
    photo(g, -pw / 2, -ph / 2, pw, ph, 20);
    for (const [x, r] of [[-pw / 2 + 24, -0.65], [pw / 2 - 24, 0.65]]) {
      g.save();
      g.translate(x, -ph / 2 - 8);
      g.rotate(r);
      g.scale(1.35, 1.35);
      DT.drawStrip(g, DT.makeStrip({ x: -60, y: 0 }, { x: 60, y: 0 }), 0.9, 1, tape);
      g.restore();
    }
    stamp(g, m.word, pw / 2 - 160, ph / 2 - 100, 104, -0.17);
    g.restore();
    stars(g, m.stars, CW / 2, 1222, 92);
    text(g, `${tr('{n} PTS', { n: m.score })} · ${m.rank}`, CW / 2, 1306, 38, '#ffeec2', { face: FONT.comic, bold: true, stroke: false, maxW: CW - 80 });
    return c;
  }

  // ---------- results ----------
  const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

  function changed() { for (const fn of listeners) fn(last); }

  function setLast(e) {
    if (last) for (const m of [last.shot, last.reel]) if (m) URL.revokeObjectURL(m.url);
    last = e;
    changed();
  }

  // A finished pic or reel joins its success, unless a newer success replaced it meanwhile.
  function attach(e, kind, blob, ext) {
    if (e !== last) return;
    e[kind] = { blob, url: URL.createObjectURL(blob), name: `duct-tape-job${e.meta.jobNo}-${slug(e.meta.name)}${kind === 'reel' ? '-reel' : ''}.${ext}` };
    changed();
  }

  function snapshot() {
    const e = entry;
    card(e.meta).toBlob((blob) => { if (blob) attach(e, 'shot', blob, 'png'); }, 'image/png');
  }

  // ---------- recording ----------
  function start(meta) {
    finish();
    job = meta;
    entry = null;
    phase = 'play';
    comboSeen = 0;
    drawnAt = 0;
    if (!canRecord) return;
    try {
      track ||= reel.captureStream(30).getVideoTracks()[0];
      const audio = DT.Sfx.stream();
      const stream = new MediaStream(audio ? [track, ...audio.getAudioTracks()] : [track]);
      const r = new MediaRecorder(stream, { mimeType: MIME, videoBitsPerSecond: 3e6, audioBitsPerSecond: 128e3 });
      const parts = [];
      r.ondataavailable = (ev) => { if (ev.data.size) parts.push(ev.data); };
      paint(performance.now());
      r.start(1000);
      rec = { r, parts };
    } catch {
      rec = null;
    }
  }

  function success(info) {
    if (phase !== 'play') return;
    entry = { meta: { ...job, ...info }, shot: null, reel: null, reelPending: !!rec };
    setLast(entry);
    phase = 'outro';
    outroAt = performance.now();
    shotDue = outroAt + SHOT_AT;
  }

  // Ends the current job's recording. The reel is kept only if the job got fixed.
  function finish() {
    if (phase === 'idle') return;
    const keep = phase === 'outro' ? entry : null, cur = rec;
    phase = 'idle';
    shotDue = 0;
    rec = null;
    if (!cur) return;
    cur.r.onstop = () => {
      if (!keep) return;
      keep.reelPending = false;
      const type = (cur.r.mimeType || 'video/webm').split(';')[0];
      if (cur.parts.length) attach(keep, 'reel', new Blob(cur.parts, { type }), type.endsWith('mp4') ? 'mp4' : 'webm');
      else if (keep === last) changed();
    };
    try { cur.r.stop(); } catch { cur.r.onstop(); }
  }

  function hold(on) {
    if (!rec) return;
    const r = rec.r;
    if (on && r.state === 'recording') r.pause();
    else if (!on && r.state === 'paused') r.resume();
  }

  // Called every animation frame, after the game is drawn.
  function frame() {
    if (phase === 'idle') return;
    const G = DT.G, now = performance.now();
    if (phase === 'play') {
      if (G.state === 'paused') return hold(true);
      if (G.state !== 'play') return finish(); // broke, quit or retried: nothing worth keeping
    } else {
      if (G.state !== 'fixed' || now - outroAt >= OUTRO) return finish();
      if (shotDue && now >= shotDue) { shotDue = 0; snapshot(); }
    }
    hold(false);
    if (!rec || now - drawnAt < 30) return;
    drawnAt = now;
    paint(now);
  }

  // A hidden tab stops the game loop; without this the reel would get a long frozen stretch.
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(true); });

  DT.Reel = {
    canRecord, start, success, frame,
    clear() { finish(); setLast(null); },
    last: () => last,
    onUpdate: (fn) => listeners.push(fn),
  };
})();
