(function () {
  const DT = (window.DT = window.DT || {});
  const { rand } = DT;
  const K = (DT.SPRITE_K = 2); // sprites are rendered at 2x for crispness
  const EMOJI_FONT = (DT.EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif');

  function distSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
  }
  DT.distSeg = distSeg;

  // ---------- emoji sprite + pixel mask (so cracks land on the actual object) ----------
  function analyze(data, W) {
    let minX = W, minY = W, maxX = -1, maxY = -1;
    for (let y = 0; y < W; y += 2) {
      for (let x = 0; x < W; x += 2) {
        if (data[(y * W + x) * 4 + 3] > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    const cx = ((minX + maxX) / 2 - W / 2) / K;
    const cy = ((minY + maxY) / 2 - W / 2) / K;
    const w = (maxX - minX) / K, h = (maxY - minY) / K;
    const solid = (lx, ly) => {
      const px = Math.round((lx + cx) * K + W / 2), py = Math.round((ly + cy) * K + W / 2);
      if (px < 0 || py < 0 || px >= W || py >= W) return false;
      return data[(py * W + px) * 4 + 3] > 140;
    };
    const interior = [];
    for (let y = -h / 2; y <= h / 2; y += 7) {
      for (let x = -w / 2; x <= w / 2; x += 7) {
        if (solid(x, y) && solid(x + 9, y) && solid(x - 9, y) && solid(x, y + 9) && solid(x, y - 9)) interior.push({ x, y });
      }
    }
    return { cx, cy, w, h, solid, interior };
  }

  // src: an emoji, or a picture (a canvas or loaded image) whose longest side becomes `size`.
  function buildSprite(src, size) {
    const D = Math.ceil(size * 1.5), W = D * K;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = W;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (typeof src === 'string') {
      g.font = `${size * K}px ${EMOJI_FONT}`;
      g.fillText(src, W / 2, W / 2);
    } else {
      const iw = src.naturalWidth || src.width, ih = src.naturalHeight || src.height, s = (size * K) / Math.max(iw, ih);
      g.drawImage(src, W / 2 - (iw * s) / 2, W / 2 - (ih * s) / 2, iw * s, ih * s);
    }
    let info = analyze(g.getImageData(0, 0, W, W).data, W);
    if (!info || info.interior.length < 30) {
      // No emoji font? Fix a cardboard box instead.
      g.clearRect(0, 0, W, W);
      const s = size * K * 0.8;
      g.fillStyle = '#c8a165';
      g.fillRect(W / 2 - s / 2, W / 2 - s / 2, s, s);
      g.strokeStyle = '#6b4a22';
      g.lineWidth = 8 * K;
      g.strokeRect(W / 2 - s / 2, W / 2 - s / 2, s, s);
      g.fillStyle = '#6b4a22';
      g.font = `bold ${size * K * 0.13}px sans-serif`;
      g.fillText(DT.tr('FRAGILE'), W / 2, W / 2, s * 0.9);
      info = analyze(g.getImageData(0, 0, W, W).data, W);
    }
    return { canvas, D, W, ...info };
  }
  DT.buildSprite = buildSprite;

  // ---------- cracks ----------
  function samplePolyline(pts, step) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
      for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  const covers = (st, p) => distSeg(p, st.a, st.b) <= st.hw - 2;

  function makeCrack(sp, strips, lenRange) {
    const [minL, maxL] = lenRange || [60, 110];
    if (!sp.interior.length) return null;
    for (let attempt = 0; attempt < 90; attempt++) {
      const s = sp.interior[Math.floor(Math.random() * sp.interior.length)];
      const L = rand(minL, maxL) * (attempt > 55 ? 0.6 : 1);
      const ang = rand(0, Math.PI * 2);
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const n = Math.max(4, Math.round(L / 15));
      const pts = [];
      let bad = false;
      for (let i = 0; i <= n && !bad; i++) {
        const t = i / n - 0.5;
        const off = i === 0 || i === n ? 0 : rand(-7, 7);
        const p = { x: s.x + dx * L * t - dy * off, y: s.y + dy * L * t + dx * off };
        if (!sp.solid(p.x, p.y)) bad = true;
        pts.push(p);
      }
      if (bad) continue;
      const samples = samplePolyline(pts, 6);
      const covered = samples.map((p) => strips.some((st) => covers(st, p)));
      const frac = covered.filter(Boolean).length / samples.length;
      if (attempt < 70 && frac > 0.25) continue; // prefer fresh, untaped spots

      const branches = [];
      const nb = Math.random() < 0.7 ? 1 + (Math.random() < 0.4 ? 1 : 0) : 0;
      for (let k = 0; k < nb; k++) {
        const bp = pts[1 + Math.floor(Math.random() * (n - 1))];
        const ba = ang + (Math.random() < 0.5 ? 1 : -1) * rand(0.5, 1.1);
        const bl = rand(8, 16);
        branches.push([bp, { x: bp.x + Math.cos(ba) * bl, y: bp.y + Math.sin(ba) * bl }]);
      }
      return { pts, branches, samples, covered, fixed: false, hits: 0, grow: 0, heat: 0, phase: rand(0, 6), bornAt: 0 };
    }
    return null;
  }
  DT.makeCrack = makeCrack;

  DT.coverFrac = (c) => c.covered.filter(Boolean).length / c.samples.length;

  // Slap a strip on: mark covered crack samples, count strips per crack (hits), return cracks that are now fully taped.
  DT.applyStrip = function (strip, cracks) {
    const fixed = [];
    let touched = false;
    for (const c of cracks) {
      if (c.fixed) continue;
      let count = 0, hit = false;
      for (let i = 0; i < c.samples.length; i++) {
        if (!c.covered[i] && covers(strip, c.samples[i])) { c.covered[i] = true; hit = true; }
        if (c.covered[i]) count++;
      }
      if (hit) { c.hits++; touched = true; }
      if (count / c.samples.length >= 0.88) { c.fixed = true; fixed.push(c); }
    }
    return { fixed, touched };
  };

  function crackPath(ctx, pts, grow) {
    const n = pts.length - 1, upto = grow * n;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= n; i++) {
      if (i <= upto) { ctx.lineTo(pts[i].x, pts[i].y); continue; }
      const f = upto - (i - 1);
      if (f > 0) ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f);
      break;
    }
  }

  DT.drawCrack = function (ctx, c, t) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    crackPath(ctx, c.pts, c.grow);
    ctx.strokeStyle = 'rgba(20,10,10,0.92)';
    ctx.lineWidth = 5;
    ctx.stroke();
    if (c.grow >= 1 && c.branches.length) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const [p, q] of c.branches) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
      ctx.stroke();
    }
    ctx.translate(1.5, 1.5);
    crackPath(ctx, c.pts, c.grow);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  // The still-untaped bits of an open crack. Drawn above the tape so you can see what's left.
  // Glows wider, faster and hotter the longer it has been left open (c.heat 0..1).
  DT.drawCrackRemaining = function (ctx, c) {
    if (c.fixed) return;
    const s = c.samples, last = Math.floor(c.grow * (s.length - 1));
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < last; i++) {
      if (c.covered[i] && c.covered[i + 1]) { pen = false; continue; }
      if (!pen) ctx.moveTo(s[i].x, s[i].y);
      ctx.lineTo(s[i + 1].x, s[i + 1].y);
      pen = true;
    }
    const pulse = 0.5 + 0.5 * Math.sin(c.phase);
    ctx.strokeStyle = `rgba(255,${Math.round(40 + 150 * c.heat * pulse)},40,${0.3 + 0.6 * pulse})`;
    ctx.lineWidth = 16 + 12 * c.heat;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,10,10,0.95)';
    ctx.lineWidth = 5 + 2 * c.heat;
    ctx.stroke();
    ctx.restore();
  };

  // ---------- tape strips ----------
  const jag = () => Array.from({ length: 7 }, (_, i) => (i % 2 ? 1 : -1) * rand(1.5, 6));

  DT.makeStrip = (a, b) => ({ a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, hw: 23, j1: jag(), j2: jag(), shade: rand(-12, 12), pop: 0 });

  function stripPath(ctx, len, s) {
    const n = s.j1.length, hw = s.hw;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const y = -hw + (2 * hw * i) / (n - 1);
      if (i) ctx.lineTo(s.j1[i], y);
      else ctx.moveTo(s.j1[i], y);
    }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(len + s.j2[i], -hw + (2 * hw * i) / (n - 1));
    ctx.closePath();
  }

  // ---------- tape types ----------
  // Pattern tiles are drawn once; patterns are made per context (the game canvas and the style-preview canvases).
  const tiles = {}, patterns = new WeakMap();
  function pat(ctx, id, size, draw) {
    let m = patterns.get(ctx);
    if (!m) patterns.set(ctx, (m = {}));
    if (!m[id]) {
      if (!tiles[id]) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        draw(c.getContext('2d'), size);
        tiles[id] = c;
      }
      m[id] = ctx.createPattern(tiles[id], 'repeat');
    }
    return m[id];
  }

  // Shading across the tape width (dark edge, highlight, body, shadow, dark edge), cached on the strip.
  function band(ctx, s, key, stops) {
    const f = (s.fills ||= {});
    if (!f[key]) {
      const g = ctx.createLinearGradient(0, -s.hw, 0, s.hw);
      stops.forEach((c, i) => g.addColorStop([0, 0.16, 0.5, 0.86, 1][i], c));
      f[key] = g;
    }
    return f[key];
  }
  const grey = (v, b = 0) => `rgb(${v | 0},${(v + 3 + b) | 0},${(v + 7 + b) | 0})`;
  const greyBand = (v) => [grey(v - 55), grey(v + 35), grey(v), grey(v - 18), grey(v - 60)];
  const SHADE = ['rgba(0,0,0,0.35)', 'rgba(255,255,255,0.22)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.12)', 'rgba(0,0,0,0.4)'];

  function fillWith(ctx, style) { ctx.fillStyle = style; ctx.fill(); }

  const weave = (ctx) => pat(ctx, 'weave', 8, (g) => {
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(30,30,30,0.28)';
    g.beginPath(); g.moveTo(0, 0.5); g.lineTo(8, 0.5); g.moveTo(0, 4.5); g.lineTo(8, 4.5); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.beginPath(); g.moveTo(2.5, 0); g.lineTo(2.5, 8); g.moveTo(6.5, 0); g.lineTo(6.5, 8); g.stroke();
  });

  function heart(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y + r);
    g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.4, x, y - r * 0.4);
    g.bezierCurveTo(x + r * 0.6, y - r * 1.4, x + r * 1.6, y - r * 0.2, x, y + r);
    g.fill();
  }

  // need: trophy id / job key / stage_<id>. stars: also need that many ★ on that job (best ever). No need = free.
  // fill(ctx, s, len) paints the strip body; the strip outline is the current path.
  DT.TAPES = [
    { id: 'gray', name: 'Classic Gray', roll: '#f3f5f7', edge: 'rgba(35,35,35,0.85)',
      fill(ctx, s) { fillWith(ctx, band(ctx, s, 'gray', greyBand(208 + s.shade))); fillWith(ctx, weave(ctx)); } },
    { id: 'black', name: 'Gaffer Black', roll: '#2b2b2e', edge: 'rgba(0,0,0,0.9)',
      fill(ctx, s) { fillWith(ctx, band(ctx, s, 'black', greyBand(70 + s.shade * 0.4))); fillWith(ctx, weave(ctx)); } },
    { id: 'caution', name: 'Caution Stripes', need: 'skill', roll: '#ffd400', edge: '#1a1a1a',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'caution', ['#b38f00', '#ffeb5c', '#ffd400', '#e6bd00', '#a88600']));
        fillWith(ctx, pat(ctx, 'caution', 28, (g, S) => {
          g.fillStyle = 'rgba(20,20,20,0.9)';
          g.beginPath(); g.moveTo(0, 0); g.lineTo(S / 2, 0); g.lineTo(0, S / 2); g.fill();
          g.beginPath(); g.moveTo(S, 0); g.lineTo(S, S / 2); g.lineTo(S / 2, S); g.lineTo(0, S); g.fill();
        }));
      } },
    { id: 'camo', name: 'Camo', need: 'tent', stars: 5, roll: '#5b6b33', edge: '#2c3318',
      fill(ctx, s) {
        fillWith(ctx, pat(ctx, 'camo', 72, (g, S) => {
          g.fillStyle = '#6b7a3c';
          g.fillRect(0, 0, S, S);
          for (let i = 0; i < 12; i++) {
            const x = rand(0, S), y = rand(0, S), rx = rand(6, 15), ry = rand(4, 10), a = rand(0, Math.PI);
            g.fillStyle = ['#46562a', '#8f8a52', '#3b3220'][i % 3];
            // drawn 9 times so blobs wrap around the tile edges seamlessly
            for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
              g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, Math.PI * 2); g.fill();
            }
          }
        }));
        fillWith(ctx, band(ctx, s, 'shade', SHADE));
      } },
    { id: 'tp', name: 'Toilet Paper', need: 'job5', roll: '#f4f1e8', edge: 'rgba(140,130,110,0.85)',
      fill(ctx, s, len) {
        fillWith(ctx, band(ctx, s, 'tp', ['#d6d0c2', '#ffffff', '#f7f4ec', '#ebe6d8', '#cfc8b8']));
        fillWith(ctx, pat(ctx, 'quilt', 10, (g) => { g.fillStyle = 'rgba(150,140,120,0.35)'; g.beginPath(); g.arc(5, 5, 1.3, 0, Math.PI * 2); g.fill(); }));
        const perf = new Path2D(); // separate path: the strip outline must survive for the edge stroke
        for (let x = 44; x < len - 10; x += 44) { perf.moveTo(x, -s.hw); perf.lineTo(x, s.hw); }
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(120,110,90,0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke(perf);
        ctx.restore();
      } },
    { id: 'hearts', name: 'Pink Hearts', need: 'job7', roll: '#ff7eb6', edge: '#8a1f4f',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'hearts', ['#c23f78', '#ffb8d6', '#ff7eb6', '#f0609f', '#b83570']));
        fillWith(ctx, pat(ctx, 'hearts', 30, (g) => { g.fillStyle = 'rgba(255,255,255,0.7)'; heart(g, 8, 9, 4.5); heart(g, 23, 23, 3.5); }));
      } },
    { id: 'rainbow', name: 'Rainbow', need: 'combo9', roll: '#ff5fa2', edge: 'rgba(60,20,90,0.8)',
      fill(ctx, s) {
        fillWith(ctx, pat(ctx, 'rainbow', 160, (g, S) => {
          const gr = g.createLinearGradient(0, 0, S, 0);
          ['#ff4d4d', '#ffa64d', '#ffe14d', '#5ce65c', '#4dc3ff', '#9d6bff', '#ff4d4d'].forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
          g.fillStyle = gr;
          g.fillRect(0, 0, S, S);
        }));
        fillWith(ctx, band(ctx, s, 'shade', SHADE));
        fillWith(ctx, weave(ctx));
      } },
    { id: 'gold', name: 'Solid Gold', need: 'deity', roll: '#e8b923', edge: '#5c4300',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'gold', ['#7a5a00', '#fff2a8', '#e8b923', '#c99a10', '#6e5000']));
        fillWith(ctx, pat(ctx, 'shine', 40, (g, S) => {
          g.strokeStyle = 'rgba(255,255,255,0.35)';
          g.lineWidth = 3;
          g.beginPath(); g.moveTo(0, S); g.lineTo(S, 0); g.stroke();
        }));
      } },
    { id: 'clear', name: 'Clear Tape', need: 'pretaped', roll: 'rgba(214,232,255,0.7)', edge: 'rgba(70,110,150,0.55)',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'clear', ['rgba(150,185,220,0.34)', 'rgba(255,255,255,0.5)', 'rgba(190,220,245,0.14)', 'rgba(255,255,255,0.32)', 'rgba(130,165,200,0.36)']));
      } },
    { id: 'fire', name: 'Fire', need: 'rage', roll: '#ff6a00', edge: '#6a1400',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'fire', ['#9a1c00', '#ffe07a', '#ff5a00', '#ff8a1a', '#7a1200']));
        fillWith(ctx, pat(ctx, 'fire', 36, (g, S) => {
          const tongue = (x, y, h) => {
            const gr = g.createLinearGradient(0, y, 0, y - h);
            gr.addColorStop(0, 'rgba(180,20,0,0.95)');
            gr.addColorStop(0.5, 'rgba(255,150,0,0.9)');
            gr.addColorStop(1, 'rgba(255,245,170,0.2)');
            g.fillStyle = gr;
            g.beginPath();
            g.moveTo(x - 8, y);
            g.quadraticCurveTo(x - 7, y - h * 0.55, x, y - h);
            g.quadraticCurveTo(x + 7, y - h * 0.55, x + 8, y);
            g.fill();
          };
          tongue(10, S + 4, 30);
          tongue(28, S * 0.7, 22);
        }));
      } },
    { id: 'foil', name: 'Aluminium Foil', need: 'afk', roll: '#d7dee6', edge: '#4a5158',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'foil', ['#8b939c', '#ffffff', '#c5ced6', '#9aa3ad', '#6e767e']));
        fillWith(ctx, pat(ctx, 'foil', 48, (g, S) => {
          for (let i = 0; i < 9; i++) {
            g.fillStyle = i % 2 ? 'rgba(255,255,255,0.5)' : 'rgba(40,50,60,0.3)';
            g.beginPath();
            const x = rand(0, S), y = rand(0, S);
            g.moveTo(x, y);
            for (let k = 0; k < 5; k++) g.lineTo(x + rand(-16, 16), y + rand(-12, 12));
            g.closePath();
            g.fill();
          }
        }));
      } },
    { id: 'ribbon', name: 'Ribbon', need: 'decor', roll: '#e23b5a', edge: '#6e1028',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'ribbon', ['#8e1634', '#ff9aaf', '#e23b5a', '#ff6d88', '#7a102c']));
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#ffd36b';
        ctx.fillRect(-8, -s.hw, 4000, 5);
        ctx.fillRect(-8, s.hw - 5, 4000, 5);
        ctx.restore();
      } },
    { id: 'cyber', name: 'Cyber', need: 'night', roll: '#101828', edge: '#39f3ff',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'cyber', ['#050810', '#1a3c58', '#0c1828', '#12263c', '#04060c']));
        fillWith(ctx, pat(ctx, 'cyber', 24, (g, S) => {
          g.strokeStyle = 'rgba(57,243,255,0.6)';
          g.lineWidth = 1;
          g.strokeRect(0.5, 0.5, S - 1, S - 1);
          g.strokeStyle = '#ff2d95';
          g.beginPath();
          g.moveTo(0, S * 0.35); g.lineTo(S * 0.4, S * 0.35); g.lineTo(S * 0.55, S * 0.7); g.lineTo(S, S * 0.7);
          g.stroke();
          g.fillStyle = '#39f3ff';
          g.fillRect(S * 0.4 - 1.5, S * 0.35 - 1.5, 3, 3);
        }));
      } },
    { id: 'space', name: 'Space', need: 'stage_space', roll: '#1a1038', edge: '#c9b6ff',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'space', ['#07041a', '#3a2a78', '#14102e', '#251a52', '#05030f']));
        fillWith(ctx, pat(ctx, 'space', 48, (g, S) => {
          for (let i = 0; i < 18; i++) {
            g.fillStyle = `rgba(255,255,255,${(0.35 + (i % 5) * 0.12).toFixed(2)})`;
            g.fillRect((i * 11) % S, (i * 17) % S, 1.4 + (i % 3) * 0.5, 1.4 + (i % 3) * 0.5);
          }
          g.fillStyle = '#7b3ff2';
          g.beginPath(); g.arc(14, 16, 4, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#39f3ff';
          g.beginPath(); g.arc(34, 32, 2.4, 0, Math.PI * 2); g.fill();
        }));
      } },
    { id: 'olympic', name: 'Olympic Rings', need: 'stage_olympics', roll: '#fff6c9', edge: '#111',
      fill(ctx, s, len) {
        fillWith(ctx, band(ctx, s, 'olympic', ['#d8d0b0', '#ffffff', '#fff6c9', '#ebe3bf', '#c7bf9a']));
        // Stamp the full five-ring logo along the strip. A tiling pattern only shows a slice of it.
        const r = Math.min(7.2, s.hw * 0.42), gap = r * 1.7, row = r * 1.05;
        const rings = [[-gap, -row * 0.35, '#0085c7'], [0, -row * 0.35, '#000'], [gap, -row * 0.35, '#e23b2d'],
          [-gap * 0.5, row * 0.65, '#f4c300'], [gap * 0.5, row * 0.65, '#009f3d']];
        const logoW = gap * 2 + r * 2 + 4;
        ctx.save();
        ctx.clip();
        ctx.lineWidth = Math.max(1.6, r * 0.28);
        for (let x = logoW * 0.55; x < len - 4; x += logoW + 10) {
          for (const [dx, dy, c] of rings) {
            ctx.strokeStyle = c;
            ctx.beginPath();
            ctx.arc(x + dx, dy, r, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      } },
    { id: 'deepsea', name: 'Deep Sea', need: 'stage_sea', roll: '#1a6fb5', edge: '#06243f',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'deepsea', ['#06243f', '#3ec7ff', '#1468a8', '#0d4d82', '#04182c']));
        fillWith(ctx, pat(ctx, 'deepsea', 40, (g, S) => {
          g.strokeStyle = 'rgba(120,230,255,0.45)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(0, 12); g.quadraticCurveTo(10, 4, 20, 14); g.quadraticCurveTo(30, 24, 40, 12);
          g.moveTo(0, 28); g.quadraticCurveTo(12, 20, 22, 30); g.quadraticCurveTo(32, 38, 40, 26);
          g.stroke();
          g.fillStyle = 'rgba(255,120,200,0.75)';
          g.beginPath(); g.arc(10, 18, 2.2, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(28, 8, 1.6, 0, Math.PI * 2); g.fill();
        }));
      } },
    { id: 'papyrus', name: 'Papyrus', need: 'stage_ruins', roll: '#e4c48a', edge: '#6b4a22',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'papyrus', ['#a67d45', '#f4e0b4', '#e4c48a', '#d2b06e', '#8f6434']));
        fillWith(ctx, pat(ctx, 'papyrus', 36, (g, S) => {
          g.strokeStyle = 'rgba(90,55,20,0.35)';
          g.lineWidth = 1;
          for (let y = 4; y < S; y += 6) {
            g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * 0.3, y - 2, S * 0.7, y + 2, S, y); g.stroke();
          }
          g.fillStyle = 'rgba(70,40,15,0.55)';
          // eye of Horus
          g.beginPath(); g.ellipse(11, 12, 6, 3.2, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(244,224,180,0.9)';
          g.beginPath(); g.arc(11, 12, 1.6, 0, Math.PI * 2); g.fill();
          // scarab
          g.fillStyle = 'rgba(70,40,15,0.55)';
          g.beginPath(); g.ellipse(26, 26, 5, 3.4, 0, 0, Math.PI * 2); g.fill();
          g.strokeStyle = 'rgba(70,40,15,0.55)';
          g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(21, 24); g.lineTo(18, 21); g.moveTo(31, 24); g.lineTo(34, 21);
          g.moveTo(21, 28); g.lineTo(18, 31); g.moveTo(31, 28); g.lineTo(34, 31); g.stroke();
        }));
      } },
    { id: 'leopard', name: 'Leopard', need: 'stage_safari', roll: '#e0a45a', edge: '#5a3010',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'leopard', ['#b07030', '#f0c57a', '#e0a45a', '#d09248', '#8a5a28']));
        fillWith(ctx, pat(ctx, 'leopard', 44, (g, S) => {
          g.fillStyle = '#e8b46a';
          g.fillRect(0, 0, S, S);
          const spots = [[8, 10, 5, 3.5], [24, 8, 4, 3], [36, 18, 5.5, 3.8], [12, 28, 4.5, 3.2], [30, 32, 5, 3.4], [6, 38, 3.5, 2.6]];
          for (const [x, y, rx, ry] of spots) {
            g.fillStyle = '#3a2210';
            g.beginPath(); g.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#6a3a14';
            g.beginPath(); g.ellipse(x - 0.6, y - 0.4, rx * 0.55, ry * 0.55, 0.3, 0, Math.PI * 2); g.fill();
          }
        }));
        fillWith(ctx, band(ctx, s, 'shade', SHADE));
      } },
    { id: 'shell', name: 'Seashell', need: 'mask', stars: 5, roll: '#e8c99a', edge: '#8a6238',
      fill(ctx, s) {
        // Beach sand body + stamped scallop shells.
        fillWith(ctx, band(ctx, s, 'shell', ['#a67d4a', '#f6e2c0', '#e8c99a', '#d4b078', '#8f6434']));
        fillWith(ctx, pat(ctx, 'seashell', 44, (g, S) => {
          g.fillStyle = '#ecd4a8';
          g.fillRect(0, 0, S, S);
          // Fine sand grain.
          for (let i = 0; i < 28; i++) {
            g.fillStyle = i % 2 ? 'rgba(255,245,220,0.45)' : 'rgba(140,100,55,0.2)';
            g.fillRect((i * 9) % S, (i * 13) % S, 1.4, 1.4);
          }
          const scallop = (x, y, r, rot, fill, stroke) => {
            g.save();
            g.translate(x, y); g.rotate(rot);
            g.fillStyle = fill;
            g.strokeStyle = stroke;
            g.lineWidth = Math.max(1, r * 0.1);
            g.beginPath();
            g.moveTo(0, r * 0.55);
            for (let i = 0; i <= 10; i++) {
              const t = i / 10, a = -Math.PI * 0.92 + Math.PI * 1.84 * t;
              const flap = 0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * 5));
              g.lineTo(Math.cos(a) * r * flap, Math.sin(a) * r * flap * 0.85);
            }
            g.closePath();
            g.fill(); g.stroke();
            // Ridge lines toward the hinge.
            g.beginPath();
            for (let i = 1; i < 5; i++) {
              const a = -Math.PI * 0.7 + (Math.PI * 1.4 * i) / 5;
              g.moveTo(0, r * 0.35);
              g.quadraticCurveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.25, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.72);
            }
            g.stroke();
            g.restore();
          };
          scallop(13, 15, 11, -0.35, 'rgba(255,236,205,0.95)', 'rgba(150,105,55,0.7)');
          scallop(32, 30, 9, 0.55, 'rgba(242,210,160,0.95)', 'rgba(130,85,40,0.65)');
          scallop(38, 10, 6.5, -1.1, 'rgba(255,248,230,0.9)', 'rgba(160,115,65,0.55)');
        }));
        fillWith(ctx, band(ctx, s, 'shade', SHADE));
      } },
    { id: 'cloud', name: 'Cloud Nine', need: 'chute', stars: 5, roll: '#9fd8ff', edge: '#3a6f9a',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'cloud', ['#5aa0d4', '#eaf7ff', '#9fd8ff', '#7ec0ee', '#4a88b8']));
        fillWith(ctx, pat(ctx, 'cloud', 48, (g, S) => {
          const sky = g.createLinearGradient(0, 0, 0, S);
          sky.addColorStop(0, '#7ec8f5');
          sky.addColorStop(1, '#c9ebff');
          g.fillStyle = sky;
          g.fillRect(0, 0, S, S);
          const puff = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
          g.fillStyle = 'rgba(255,255,255,0.92)';
          puff(14, 18, 7); puff(22, 16, 8); puff(30, 19, 6.5); puff(20, 22, 6);
          puff(36, 34, 5.5); puff(42, 32, 6.5); puff(48, 35, 5);
          g.fillStyle = 'rgba(255,255,255,0.35)';
          puff(8, 36, 4); puff(4, 10, 3.5);
        }));
      } },
    { id: 'grass', name: "Elephant's Gift", need: 'elephant', stars: 5, roll: '#5fbf4a', edge: '#1f5a18',
      fill(ctx, s) {
        fillWith(ctx, band(ctx, s, 'grass', ['#2f7a28', '#b6ef6a', '#5fbf4a', '#4aa338', '#245c1e']));
        fillWith(ctx, pat(ctx, 'grass', 36, (g, S) => {
          g.fillStyle = '#6dcc52';
          g.fillRect(0, 0, S, S);
          g.strokeStyle = 'rgba(30,90,25,0.75)';
          g.lineWidth = 1.6;
          g.lineCap = 'round';
          for (let i = 0; i < 10; i++) {
            const x = 3 + (i * 7) % S, h = 10 + (i % 4) * 3;
            g.beginPath();
            g.moveTo(x, S + 2);
            g.quadraticCurveTo(x - 3, S - h * 0.5, x + (i % 2 ? 2 : -2), S - h);
            g.stroke();
          }
          g.fillStyle = 'rgba(255,230,80,0.85)';
          g.beginPath(); g.arc(12, 10, 2.2, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(28, 16, 1.6, 0, Math.PI * 2); g.fill();
        }));
        fillWith(ctx, band(ctx, s, 'shade', SHADE));
      } },
  ];
  // Style picker order: free tapes, early job unlocks, stage / ★★★★★ job tapes in campaign order, then specials.
  const TAPE_ORDER = [
    'gray', 'black', 'caution', 'tp', 'hearts', 'camo',
    'grass', 'leopard', 'papyrus', 'shell', 'deepsea', 'cloud', 'olympic', 'space',
    'clear', 'fire', 'foil', 'ribbon', 'rainbow', 'gold', 'cyber',
  ];
  DT.TAPES.sort((a, b) => {
    const ia = TAPE_ORDER.indexOf(a.id), ib = TAPE_ORDER.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  DT.i18n.track(DT.TAPES, ['name'], 'tape');

  DT.drawStrip = function (ctx, s, alpha = 1, pop = 1, tape = DT.Unlocks.tape()) {
    const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, len = Math.hypot(dx, dy);
    if (len < 2) return;
    ctx.save();
    ctx.translate((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2);
    ctx.rotate(Math.atan2(dy, dx));
    if (pop !== 1) ctx.scale(pop, pop);
    ctx.translate(-len / 2, 0);
    ctx.globalAlpha = alpha;
    stripPath(ctx, len, s);
    tape.fill(ctx, s, len);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(6, -s.hw * 0.62, len - 12, s.hw * 0.2);
    ctx.strokeStyle = tape.edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  DT.drawRoll = function (ctx, x, y, r, rot, tape = DT.Unlocks.tape()) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = tape.roll;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    for (let k = 0.6; k < 1; k += 0.13) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#d6c08f';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(35,22,10,0.92)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-r * 0.15, -r * 0.92, r * 0.3, r * 0.2);
    ctx.restore();
  };
})();
