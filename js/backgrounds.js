(function () {
  const DT = (window.DT = window.DT || {});
  const { rand, tr, FONT } = DT;
  const TAU = Math.PI * 2;
  // stable 0..1 noise per index, for animated bits that must not jump around between frames
  const hash = (DT.hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); });

  function tile(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(4, Math.round(size));
    draw(c.getContext('2d'), c.width);
    return c;
  }

  function fillPattern(g, c, x, y, w, h) {
    g.fillStyle = g.createPattern(c, 'repeat');
    g.fillRect(x, y, w, h);
  }

  function glow(g, x, y, r, color) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // drawn at half strength: the game should feel sunny, not moody
  function vignette(g, w, h, fy, light, dark) {
    const vg = g.createRadialGradient(w / 2, fy * 0.55, 40, w / 2, fy * 0.55, Math.max(w, h) * 0.75);
    vg.addColorStop(0, light);
    vg.addColorStop(1, dark);
    g.save();
    g.globalAlpha = 0.5;
    g.fillStyle = vg;
    g.fillRect(0, 0, w, fy);
    g.restore();
  }

  function woodFloor(g, w, h, fy, [top, mid, bottom, edge]) {
    const bg = g.createLinearGradient(0, fy, 0, h);
    bg.addColorStop(0, top);
    bg.addColorStop(0.08, mid);
    bg.addColorStop(1, bottom);
    g.fillStyle = bg;
    g.fillRect(0, fy, w, h - fy);
    g.fillStyle = edge;
    g.fillRect(0, fy, w, 6);
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const y = fy + 10 + (i * (h - fy)) / 6;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y - 6, w * 0.6, y + 6, w, y - 2);
      g.stroke();
    }
  }

  function flower(g, x, y, r, color) {
    g.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5;
      g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, TAU); g.fill();
    }
    g.fillStyle = '#ffd36b';
    g.beginPath(); g.arc(x, y, r * 0.6, 0, TAU); g.fill();
  }

  function cloud(g, x, y, r, color) {
    g.fillStyle = color;
    for (const [dx, dy, s] of [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.25, 0.75], [-0.4, -0.35, 0.7], [0.45, -0.3, 0.65]]) {
      g.beginPath(); g.arc(x + dx * r, y + dy * r, r * s, 0, TAU); g.fill();
    }
  }

  function flame(g, x, y, w, h) {
    const gr = g.createLinearGradient(0, y, 0, y - h);
    gr.addColorStop(0, 'rgba(255,80,0,0.95)');
    gr.addColorStop(0.55, 'rgba(255,165,0,0.8)');
    gr.addColorStop(1, 'rgba(255,240,140,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.quadraticCurveTo(x - w * 0.45, y - h * 0.55, x, y - h);
    g.quadraticCurveTo(x + w * 0.45, y - h * 0.55, x + w / 2, y);
    g.closePath();
    g.fill();
  }

  // dir: 1 leans right, -1 leans left
  function palm(g, x, y, hgt, dir = 1) {
    const tx = x + dir * hgt * 0.2, ty = y - hgt;
    g.strokeStyle = '#8b5a2b';
    g.lineWidth = Math.max(4, hgt * 0.06);
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - dir * hgt * 0.06, y - hgt * 0.6, tx, ty); g.stroke();
    g.fillStyle = '#2f9e44';
    for (let i = 0; i < 7; i++) {
      g.save();
      g.translate(tx, ty);
      g.rotate(Math.PI + (i * Math.PI) / 6);
      g.beginPath(); g.ellipse(hgt * 0.17, hgt * 0.03, hgt * 0.18, hgt * 0.04, 0.35, 0, TAU); g.fill();
      g.restore();
    }
    g.fillStyle = '#6b3f1d';
    for (const [dx, dy] of [[-0.03, 0.03], [0.03, 0.04], [0, 0.07]]) { g.beginPath(); g.arc(tx + dx * hgt, ty + dy * hgt, hgt * 0.028, 0, TAU); g.fill(); }
  }

  // flat-topped savanna tree, as a sunset silhouette
  function acacia(g, x, y, hgt) {
    g.fillStyle = g.strokeStyle = '#3d2614';
    g.lineCap = 'round';
    g.lineWidth = Math.max(2, hgt * 0.05);
    g.beginPath();
    g.moveTo(x, y); g.lineTo(x + hgt * 0.03, y - hgt * 0.62); g.lineTo(x - hgt * 0.24, y - hgt * 0.8);
    g.moveTo(x + hgt * 0.03, y - hgt * 0.62); g.lineTo(x + hgt * 0.28, y - hgt * 0.82);
    g.stroke();
    for (const [dx, dy, rx, ry] of [[0, -0.88, 0.5, 0.09], [-0.32, -0.83, 0.24, 0.07], [0.34, -0.85, 0.24, 0.07]]) {
      g.beginPath(); g.ellipse(x + dx * hgt, y + dy * hgt, rx * hgt, ry * hgt, 0, 0, TAU); g.fill();
    }
  }

  // a strand of seaweed waving in the current, rooted at (x, y)
  function kelp(g, x, y, hgt, t, k) {
    const at = (f) => x + Math.sin(t * 1.3 + f * 3) * 14 * k * f;
    g.strokeStyle = 'rgba(38,140,80,0.9)';
    g.lineWidth = 6 * k;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x, y);
    for (let i = 1; i <= 8; i++) g.lineTo(at(i / 8), y - (hgt * i) / 8);
    g.stroke();
    g.fillStyle = 'rgba(60,170,90,0.85)';
    for (let i = 1; i < 8; i++) {
      g.beginPath(); g.ellipse(at(i / 8) + (i % 2 ? 7 : -7) * k, y - (hgt * i) / 8, 9 * k, 3.5 * k, i % 2 ? -0.5 : 0.5, 0, TAU); g.fill();
    }
  }

  function star(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.4 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }

  // Seen from ~13,000 ft on a sunny day: blue sky down to a hazy horizon at hy, patchwork fields and clouds below.
  function daySky(g, w, h, hy, k) {
    const s = Math.max(k, 0.4);
    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#2a74d0');
    sky.addColorStop(1, '#c4e6ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, hy);
    glow(g, w * 0.84, hy * 0.16, Math.max(w, hy) * 0.35, 'rgba(255,250,215,0.6)');
    g.fillStyle = '#4f8a3c'; // shows between the fields as hedges
    g.fillRect(0, hy, w, h - hy);
    const fields = ['#7fb35a', '#cbb560', '#5e9a48', '#a7c06a', '#8f7d4c', '#6fa850'];
    for (let y = hy; y < h;) {
      const d = (y - hy) / (h - hy), rh = (3 + d * 30) * s;
      for (let x = -rand(0, 80) * s; x < w;) {
        const fw = (24 + d * 140) * rand(0.6, 1.4) * s;
        g.fillStyle = fields[Math.floor(rand(0, fields.length))];
        g.fillRect(x, y, fw - Math.max(1, d * 3), rh - Math.max(0.5, d * 2));
        x += fw;
      }
      y += rh;
    }
    const haze = g.createLinearGradient(0, hy, 0, hy + (h - hy) * 0.5);
    haze.addColorStop(0, 'rgba(215,235,255,0.95)');
    haze.addColorStop(1, 'rgba(215,235,255,0)');
    g.fillStyle = haze;
    g.fillRect(0, hy, w, (h - hy) * 0.5);
    for (let i = 0; i < 9; i++) cloud(g, rand(0, w), rand(hy * 0.35, h), rand(16, 40) * s, 'rgba(255,255,255,0.78)');
  }

  // Seen from ~100,000 ft: black sky turning blue down to the glowing, curved edge of the Earth at hy, clouds below.
  function stratosphere(g, w, h, hy, k) {
    const s = Math.max(k, 0.4);
    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#010208');
    sky.addColorStop(0.55, '#081c4e');
    sky.addColorStop(0.88, '#2b6fc2');
    sky.addColorStop(1, '#a8e0ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * hy) / 2200; i++) {
      const y = Math.random() * hy * 0.5;
      g.fillStyle = `rgba(255,255,255,${((0.3 + Math.random() * 0.6) * (1 - y / (hy * 0.5))).toFixed(2)})`;
      g.fillRect(Math.random() * w, y, 1.6 * s, 1.6 * s);
    }
    const R = w * 2.6, cx = w / 2, cy = hy + R;
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    const earth = g.createLinearGradient(0, hy, 0, h);
    earth.addColorStop(0, '#d8f1ff');
    earth.addColorStop(0.06, '#6aa6dd');
    earth.addColorStop(1, '#173f73');
    g.fillStyle = earth;
    g.fillRect(0, hy, w, h - hy);
    for (let i = 0; i < w / 14; i++) {
      const d = Math.pow(Math.random(), 1.5), f = 0.25 + d; // clouds shrink and flatten toward the horizon
      g.fillStyle = `rgba(255,255,255,${(0.3 + Math.random() * 0.45).toFixed(2)})`;
      g.beginPath(); g.ellipse(Math.random() * w, hy + 4 * s + d * (h - hy), rand(18, 60) * f * s, rand(3, 8) * f * s, 0, 0, TAU); g.fill();
    }
    g.restore();
    g.save();
    g.shadowColor = 'rgba(150,215,255,0.95)';
    g.shadowBlur = 16 * s;
    g.strokeStyle = 'rgba(190,232,255,0.7)';
    g.lineWidth = 4 * s;
    g.beginPath(); g.arc(cx, cy, R, Math.PI * 1.25, Math.PI * 1.75); g.stroke();
    g.restore();
  }

  const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎ0123456789ﾃｰﾌﾟ';
  const glyphSize = (k) => Math.max(7, Math.round(18 * k));

  // paint(g, w, h, fy, k): the still part (wall + floor), drawn once per screen size; k shrinks patterns for previews.
  // animate(g, w, h, fy, t, k): optional, drawn on top every frame.
  // decor: emoji hung beside the job on wide screens (3 left, 3 right). rolls: tape rolls lying on the bench.
  // need: trophy id that unlocks it (a job's key = pass that job, stage_<id> = ★★★★★ every job in that stage). No need = free.
  DT.BACKGROUNDS = [
    // The default. Only its picker preview is drawn from this: in a job the game shows that job's stage background.
    { id: 'auto', name: 'Stage Scenery', auto: true, decor: [],
      paint(g, w, h, fy, k) {
        // slices of six stage backgrounds, spread over the whole campaign
        const all = [...new Set(DT.STAGES.map((S) => S.bg))], n = Math.min(6, all.length), lean = w * 0.05;
        const ids = Array.from({ length: n }, (_, i) => all[Math.round((i * (all.length - 1)) / Math.max(1, n - 1))]);
        ids.forEach((id, i) => {
          const a = i ? (w * i) / n : -w, b = i < n - 1 ? (w * (i + 1)) / n : 2 * w;
          g.save();
          g.beginPath();
          g.moveTo(a + lean, 0); g.lineTo(b + lean, 0); g.lineTo(b - lean, h); g.lineTo(a - lean, h);
          g.closePath();
          g.clip();
          DT.BACKGROUNDS.find((bg) => bg.id === id).paint(g, w, h, fy, k);
          g.restore();
        });
        g.strokeStyle = 'rgba(0,0,0,0.65)';
        g.lineWidth = 2;
        for (let i = 1; i < n; i++) {
          const x = (w * i) / n;
          g.beginPath(); g.moveTo(x + lean, 0); g.lineTo(x - lean, h); g.stroke();
        }
      } },

    { id: 'garage', name: 'Garage', need: 'stage_workshop', rolls: true,
      decor: [['🔨', -0.4], ['🪛', 0.5], ['✂️', -0.2], ['🔧', 0.4], ['🪚', -0.3], ['📏', 0.2]],
      paint(g, w, h, fy, k) {
        fillPattern(g, tile(30 * k, (t, s) => {
          t.fillStyle = '#efc27c';
          t.fillRect(0, 0, s, s);
          t.fillStyle = 'rgba(255,255,255,0.3)';
          t.beginPath(); t.arc(s / 2 + 0.8 * k, s / 2 + k, 3.4 * k, 0, TAU); t.fill();
          t.fillStyle = '#7a5428';
          t.beginPath(); t.arc(s / 2, s / 2, 3.2 * k, 0, TAU); t.fill();
        }), 0, 0, w, fy);
        vignette(g, w, h, fy, 'rgba(255,245,210,0.25)', 'rgba(120,60,0,0.4)');
        woodFloor(g, w, h, fy, ['#c98d4e', '#ad7440', '#7a4f2a', '#e3ad6c']);
      } },

    { id: 'kitchen', name: 'Kitchen', rolls: true,
      decor: [['🍳', -0.3], ['🥄', 0.6], ['🧂', 0], ['🍞', 0.2], ['🧀', -0.2], ['🥫', 0.1]],
      paint(g, w, h, fy, k) {
        const s = Math.round(44 * k);
        fillPattern(g, tile(s, (t, S) => {
          t.fillStyle = '#b5c4c9';
          t.fillRect(0, 0, S, S);
          const gr = t.createLinearGradient(0, 0, S, S);
          gr.addColorStop(0, '#ffffff');
          gr.addColorStop(1, '#dce6e9');
          t.fillStyle = gr;
          t.fillRect(1.5, 1.5, S - 3, S - 3);
        }), 0, 0, w, fy);
        g.fillStyle = 'rgba(32,160,150,0.55)';
        g.fillRect(0, Math.round((fy * 0.62) / s) * s + 1.5, w, s - 3);
        vignette(g, w, h, fy, 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0.35)');
        const top = g.createLinearGradient(0, fy, 0, h);
        top.addColorStop(0, '#a3abb0');
        top.addColorStop(0.07, '#737c81');
        top.addColorStop(1, '#2c3134');
        g.fillStyle = top;
        g.fillRect(0, fy, w, h - fy);
        for (let i = 0; i < (w * (h - fy)) / 260; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.25)';
          g.fillRect(rand(0, w), rand(fy + 6, h), 2, 2);
        }
        g.fillStyle = '#d3dadd';
        g.fillRect(0, fy, w, 6);
      } },

    { id: 'grandma', name: "Grandma's House", need: 'job1',
      decor: [['🖼️', 0], ['🕰️', 0.1], ['🧶', -0.2], ['📺', 0], ['🍪', 0.3], ['🐈', 0]],
      paint(g, w, h, fy, k) {
        fillPattern(g, tile(56 * k, (t, S) => {
          t.fillStyle = '#f3dfe3';
          t.fillRect(0, 0, S, S);
          t.fillStyle = 'rgba(205,140,165,0.3)';
          t.fillRect(0, 0, S * 0.1, S);
          t.fillStyle = '#7fae6e';
          t.beginPath(); t.ellipse(S * 0.42, S * 0.52, S * 0.07, S * 0.03, -0.6, 0, TAU); t.fill();
          flower(t, S * 0.58, S * 0.3, S * 0.11, '#e58fb0');
          flower(t, S * 0.28, S * 0.76, S * 0.085, '#b48ad6');
        }), 0, 0, w, fy);
        const rail = fy * 0.8;
        g.fillStyle = '#b98a6a';
        g.fillRect(0, rail, w, fy - rail);
        g.fillStyle = 'rgba(0,0,0,0.12)';
        for (let x = 0; x < w; x += 70 * k) g.fillRect(x, rail + 8 * k, 2, fy - rail - 8 * k);
        g.fillStyle = '#7a4b2e';
        g.fillRect(0, rail - 6 * k, w, 8 * k);
        vignette(g, w, h, fy, 'rgba(255,235,210,0.15)', 'rgba(70,25,35,0.45)');
        woodFloor(g, w, h, fy, ['#9c6b3f', '#7a4f2a', '#3b2412', '#c08a55']);
        const ry = fy + 12 * k, rh = (h - fy) * 0.6;
        g.fillStyle = '#7e2333';
        g.fillRect(w * 0.14, ry, w * 0.72, rh);
        g.strokeStyle = '#e0b255';
        g.lineWidth = 3 * k;
        g.strokeRect(w * 0.14 + 6 * k, ry + 5 * k, w * 0.72 - 12 * k, rh - 10 * k);
      } },

    { id: 'classroom', name: 'Classroom', need: 'stage_school', rolls: true,
      decor: [['📚', -0.2], ['✏️', 0.6], ['🍎', 0], ['📐', -0.3], ['🔔', 0.2], ['🖍️', 0.4]],
      paint(g, w, h, fy, k) {
        const wall = g.createLinearGradient(0, 0, 0, fy);
        wall.addColorStop(0, '#f3e7c4');
        wall.addColorStop(1, '#d6c28a');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, fy);
        const bx = w * 0.15, by = fy * 0.13, bw = w * 0.7, bh = fy * 0.58, fr = Math.max(4, 12 * k);
        g.fillStyle = '#8a5a2b';
        g.fillRect(bx - fr, by - fr, bw + fr * 2, bh + fr * 2);
        g.fillStyle = '#2e4d3c';
        g.fillRect(bx, by, bw, bh);
        g.save();
        g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
        g.fillStyle = 'rgba(255,255,255,0.045)';
        for (let i = 0; i < 24; i++) {
          g.beginPath(); g.ellipse(bx + rand(0, bw), by + rand(0, bh), rand(30, 90) * k, rand(8, 22) * k, rand(-0.3, 0.3), 0, TAU); g.fill();
        }
        // chalk notes hug the board's corners: the job covers its middle
        const fs = Math.max(7, Math.min(bw * 0.055, bh * 0.12));
        g.fillStyle = 'rgba(240,240,232,0.85)';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.font = `bold ${fs}px ${FONT.comic}`;
        g.fillText(tr('DUCT TAPE 101'), bx + bw * 0.04, by + bh * 0.07, bw * 0.92);
        g.font = `${fs * 0.62}px ${FONT.comic}`;
        g.fillText(tr('1 crack + 1 strip = ★★★★★'), bx + bw * 0.04, by + bh * 0.07 + fs * 1.35, bw * 0.92);
        g.textAlign = 'right';
        g.textBaseline = 'bottom';
        g.fillText(tr('HOMEWORK: fix everything'), bx + bw * 0.96, by + bh * 0.94, bw * 0.92);
        g.restore();
        g.fillStyle = '#6e4520';
        g.fillRect(bx - fr * 1.5, by + bh + fr, bw + fr * 3, fr * 0.8);
        g.fillStyle = '#f4f4f0';
        g.fillRect(bx + bw * 0.72, by + bh + fr - 4 * k, 26 * k, 4 * k + 1);
        g.fillStyle = '#ffc6dd';
        g.fillRect(bx + bw * 0.8, by + bh + fr - 4 * k, 18 * k, 4 * k + 1);
        const cr = Math.min(w * 0.04, fy * 0.07), cx = w * 0.075, cy = fy * 0.2;
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#333333';
        g.lineWidth = Math.max(1.5, cr * 0.16);
        g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill(); g.stroke();
        g.lineCap = 'round';
        g.lineWidth = Math.max(1, cr * 0.1);
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - cr * 0.72); g.moveTo(cx, cy); g.lineTo(cx + cr * 0.5, cy + cr * 0.12); g.stroke();
        vignette(g, w, h, fy, 'rgba(255,250,220,0.1)', 'rgba(60,40,10,0.35)');
        woodFloor(g, w, h, fy, ['#d9a45f', '#b07a43', '#5e3a1a', '#e8bb7a']);
      } },

    { id: 'market', name: 'Supermarket', need: 'stage_market', rolls: true,
      decor: [['🥫', -0.2], ['🍞', 0.3], ['🏷️', -0.3], ['🥕', 0.4], ['🧀', -0.1], ['🍌', 0.2]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4), top = fy * 0.15, rowH = (fy - top) / 4;
        g.fillStyle = '#e4e8eb';
        g.fillRect(0, 0, w, top);
        g.fillStyle = '#b9c1c8';
        g.fillRect(0, top, w, fy - top);
        const goods = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#ff70a6', '#8ac926', '#f1faee', '#6a4c93'];
        for (let r = 0; r < 4; r++) {
          const base = top + rowH * (r + 1) - 7 * s;
          for (let x = 2 * s; x < w;) {
            const pw = rand(14, 30) * s, ph = rand(0.5, 0.82) * (rowH - 9 * s);
            g.fillStyle = goods[Math.floor(rand(0, goods.length))];
            g.fillRect(x, base - ph, pw, ph);
            g.fillStyle = 'rgba(255,255,255,0.55)';
            g.fillRect(x + pw * 0.12, base - ph * 0.68, pw * 0.76, ph * 0.22);
            g.fillStyle = 'rgba(0,0,0,0.14)';
            g.fillRect(x + pw * 0.78, base - ph, pw * 0.22, ph);
            x += pw + rand(1, 4) * s;
          }
          g.fillStyle = '#6f7a84';
          g.fillRect(0, base, w, 7 * s);
          g.fillStyle = '#ffe14d'; // price tags
          for (let x = rand(8, 40) * s; x < w; x += rand(55, 95) * s) g.fillRect(x, base + 1.5 * s, 13 * s, 4.5 * s);
        }
        for (let x = w * 0.06; x < w; x += w * 0.24) {
          glow(g, x + w * 0.05, top, 110 * s, 'rgba(255,255,235,0.5)');
          g.fillStyle = '#ffffff';
          g.fillRect(x, top - 9 * s, w * 0.1, 7 * s);
        }
        const sw = Math.min(w * 0.2, 190 * s), sh = sw * 0.42, sx = w * 0.06, sy = top + 6 * s;
        g.strokeStyle = '#555555';
        g.lineWidth = 1.5 * s;
        g.beginPath(); g.moveTo(sx + sw * 0.2, 0); g.lineTo(sx + sw * 0.2, sy); g.moveTo(sx + sw * 0.8, 0); g.lineTo(sx + sw * 0.8, sy); g.stroke();
        g.fillStyle = '#1d5fc2';
        g.fillRect(sx, sy, sw, sh);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2 * s;
        g.strokeRect(sx + 3 * s, sy + 3 * s, sw - 6 * s, sh - 6 * s);
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${sh * 0.42}px ${FONT.impact}`;
        g.fillText(tr('AISLE 5'), sx + sw / 2, sy + sh * 0.38, sw * 0.9);
        g.font = `bold ${sh * 0.2}px ${FONT.comic}`;
        g.fillText(tr('TAPE & MORE TAPE'), sx + sw / 2, sy + sh * 0.74, sw * 0.9);
        vignette(g, w, h, fy, 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.35)');
        g.fillStyle = '#eceff1';
        g.fillRect(0, fy, w, h - fy);
        const t = 44 * s, th = t * 0.45;
        g.fillStyle = '#c3cbd1';
        for (let y = fy, row = 0; y < h; y += th, row++) {
          for (let x = (row % 2) * t; x < w; x += t * 2) g.fillRect(x, y, t, th);
        }
        const shine = g.createLinearGradient(0, fy, 0, h);
        shine.addColorStop(0, 'rgba(255,255,255,0.35)');
        shine.addColorStop(1, 'rgba(0,0,0,0.25)');
        g.fillStyle = shine;
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = '#ffffff';
        g.fillRect(0, fy, w, 6);
      } },

    { id: 'office', name: 'The Office', need: 'stage_office', rolls: true,
      decor: [['📎', 0.3], ['☕', 0], ['📊', 0.1], ['🗂️', -0.1], ['🖇️', -0.2], ['🪴', 0]],
      paint(g, w, h, fy, k) {
        const top = fy * 0.4, s = Math.max(k, 0.4);
        const sky = g.createLinearGradient(0, 0, 0, top);
        sky.addColorStop(0, '#7cc4ff');
        sky.addColorStop(1, '#dff2ff');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, top);
        for (let x = -10 * s; x < w;) {
          const bw = rand(34, 80) * s, bh = rand(0.35, 0.85) * top;
          g.fillStyle = ['#5d6f8a', '#71839e', '#4c5c75'][Math.floor(rand(0, 3))];
          g.fillRect(x, top - bh, bw - 3 * s, bh);
          g.fillStyle = 'rgba(255,240,180,0.55)';
          for (let wy = top - bh + 6 * s; wy < top - 6 * s; wy += 12 * s) {
            for (let wx = x + 5 * s; wx < x + bw - 10 * s; wx += 10 * s) if (Math.random() < 0.5) g.fillRect(wx, wy, 4 * s, 5 * s);
          }
          x += bw;
        }
        g.fillStyle = '#e9edf1';
        for (let i = 0; i <= 5; i++) g.fillRect((w * i) / 5 - 3 * s, 0, 6 * s, top);
        fillPattern(g, tile(8 * Math.max(k, 0.5), (t, S) => {
          t.fillStyle = '#8492a6';
          t.fillRect(0, 0, S, S);
          t.fillStyle = 'rgba(255,255,255,0.07)';
          t.fillRect(0, 0, S / 2, S / 2);
          t.fillRect(S / 2, S / 2, S / 2, S / 2);
        }), 0, top, w, fy - top);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(0, top + 8 * s, w, 3 * s);
        g.fillStyle = '#cfd5dc';
        g.fillRect(0, top - 4 * s, w, 12 * s);
        const note = Math.min(w * 0.05, (fy - top) * 0.16);
        for (let i = 0; i < 5; i++) {
          g.save();
          g.translate(w * 0.06 + (i % 3) * note * 1.25, top + (fy - top) * 0.2 + Math.floor(i / 3) * note * 1.3);
          g.rotate(rand(-0.15, 0.15));
          g.fillStyle = ['#fff275', '#ffb3d1', '#9ff0b5'][i % 3];
          g.fillRect(0, 0, note, note);
          g.strokeStyle = 'rgba(0,0,0,0.35)';
          g.lineWidth = 1;
          for (let l = 1; l <= 3; l++) {
            g.beginPath(); g.moveTo(note * 0.15, note * (0.22 * l + 0.05)); g.lineTo(note * rand(0.55, 0.85), note * (0.22 * l + 0.05)); g.stroke();
          }
          g.restore();
        }
        const pw = Math.min(w * 0.15, (fy - top) * 0.5), ph = pw * 1.25;
        g.save();
        g.translate(w * 0.8, top + (fy - top) * 0.16);
        g.rotate(0.04);
        g.fillStyle = '#fffaf0';
        g.fillRect(-pw / 2, 0, pw, ph);
        g.fillStyle = '#a9dcff';
        g.fillRect(-pw * 0.42, pw * 0.08, pw * 0.84, ph * 0.6);
        g.strokeStyle = '#6b4423';
        g.lineWidth = Math.max(2, pw * 0.04);
        g.beginPath(); g.moveTo(-pw * 0.42, ph * 0.15); g.lineTo(pw * 0.42, ph * 0.11); g.stroke();
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.font = `${Math.round(pw * 0.42)}px ${DT.EMOJI_FONT}`;
        g.fillText('🙀', 0, ph * 0.16);
        g.fillStyle = '#222222';
        g.font = `${Math.max(6, Math.round(pw * 0.13))}px ${FONT.impact}`;
        g.fillText(tr('HANG IN THERE'), 0, ph * 0.75, pw * 0.9);
        g.fillStyle = '#e8261f';
        g.beginPath(); g.arc(0, pw * 0.035, Math.max(2, pw * 0.04), 0, TAU); g.fill();
        g.restore();
        vignette(g, w, h, fy, 'rgba(255,255,255,0.08)', 'rgba(20,30,50,0.35)');
        const desk = g.createLinearGradient(0, fy, 0, h);
        desk.addColorStop(0, '#e6e9ec');
        desk.addColorStop(0.08, '#c3c9cf');
        desk.addColorStop(1, '#7d858d');
        g.fillStyle = desk;
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = '#f7f9fa';
        g.fillRect(0, fy, w, 6);
      } },

    { id: 'beach', name: 'The Beach', need: 'stage_beach',
      decor: [['🐚', 0.2], ['🦀', -0.1], ['🌺', 0.3], ['🍹', 0.1], ['🏄', 0], ['🕶️', -0.2]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4), hz = fy * 0.5, shore = fy * 0.8;
        const sky = g.createLinearGradient(0, 0, 0, hz);
        sky.addColorStop(0, '#2fb0f2');
        sky.addColorStop(1, '#d4f2ff');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, hz);
        glow(g, w * 0.82, hz * 0.32, Math.max(w, fy) * 0.3, 'rgba(255,245,180,0.75)');
        g.fillStyle = '#fff4b0';
        g.beginPath(); g.arc(w * 0.82, hz * 0.32, Math.min(w, fy) * 0.06, 0, TAU); g.fill();
        for (let i = 0; i < 4; i++) cloud(g, rand(0, w * 0.7), rand(hz * 0.15, hz * 0.6), rand(14, 26) * s, 'rgba(255,255,255,0.9)');
        const sea = g.createLinearGradient(0, hz, 0, shore);
        sea.addColorStop(0, '#0b86b8');
        sea.addColorStop(1, '#3fd8e2');
        g.fillStyle = sea;
        g.fillRect(0, hz, w, shore - hz);
        g.strokeStyle = 'rgba(255,255,255,0.4)';
        g.lineWidth = 1.5 * s;
        for (let i = 0; i < w / 40; i++) {
          const y = rand(hz + 5, shore - 8), x = rand(0, w), l = (8 + (22 * (y - hz)) / (shore - hz)) * s;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3 * s, x + l, y); g.stroke();
        }
        const sand = g.createLinearGradient(0, shore, 0, fy);
        sand.addColorStop(0, '#f8e3a8');
        sand.addColorStop(1, '#eccb80');
        g.fillStyle = sand;
        g.fillRect(0, shore, w, fy - shore);
        palm(g, w * 0.05, fy + 4 * s, fy * 0.72);
        palm(g, w * 0.97, fy + 4 * s, fy * 0.5, -1);
        vignette(g, w, h, fy, 'rgba(255,255,240,0.05)', 'rgba(0,60,90,0.25)');
        const fl = g.createLinearGradient(0, fy, 0, h);
        fl.addColorStop(0, '#f2d38c');
        fl.addColorStop(1, '#c4974f');
        g.fillStyle = fl;
        g.fillRect(0, fy, w, h - fy);
        for (let i = 0; i < (w * (h - fy)) / 320; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(110,70,20,0.25)';
          g.fillRect(rand(0, w), rand(fy + 4, h), 2, 2);
        }
        const stripes = ['#ff5d73', '#ffffff', '#3ec1d3', '#ffffff', '#ffd23f', '#ffffff', '#ff5d73'];
        const tw = w * 0.36, tx = (w - tw) / 2, ty = fy + 10 * s, th = (h - fy) * 0.5, sw = tw / stripes.length;
        stripes.forEach((c, i) => { g.fillStyle = c; g.fillRect(tx + sw * i, ty, sw + 0.5, th); });
      },
      animate(g, w, h, fy, t, k) {
        const hz = fy * 0.5, shore = fy * 0.8, surf = shore + Math.sin(t * 0.9) * 4 * k;
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath();
        g.moveTo(0, shore - 3 * k);
        for (let x = 0; x <= w + 20 * k; x += 20 * k) g.lineTo(x, surf + Math.sin(x / (34 * k) + t * 1.6) * 3 * k);
        g.lineTo(w, shore - 3 * k);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 2 * k;
        for (let i = 1; i <= 2; i++) {
          const y = shore - i * (shore - hz) * 0.22 + Math.sin(t * 1.1 + i) * 2 * k;
          g.beginPath();
          for (let x = 0; x <= w; x += 18 * k) g.lineTo(x, y + Math.sin(x / (46 * k) + t * 1.4 + i * 2) * 2.5 * k);
          g.stroke();
        }
      } },

    { id: 'safari', name: 'Savanna', need: 'stage_safari',
      decor: [['🦓', 0], ['🐒', 0.2], ['🦜', -0.1], ['🌿', 0.3], ['🐾', -0.2], ['🩺', 0.2]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4), hz = fy * 0.66, sr = Math.min(w, fy) * 0.17;
        const sky = g.createLinearGradient(0, 0, 0, hz);
        sky.addColorStop(0, '#f2784b');
        sky.addColorStop(0.55, '#ffb35c');
        sky.addColorStop(1, '#ffe2a0');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, hz);
        glow(g, w * 0.5, hz - sr * 0.3, sr * 3.2, 'rgba(255,240,170,0.55)');
        g.fillStyle = '#fff0b5';
        g.beginPath(); g.arc(w * 0.5, hz - sr * 0.3, sr, 0, TAU); g.fill();
        g.fillStyle = 'rgba(150,70,40,0.45)';
        g.beginPath();
        g.moveTo(0, hz);
        for (let x = 0; x <= w + 30 * s; x += 30 * s) g.lineTo(x, hz - (16 + 12 * Math.sin(x / (95 * s)) + 7 * Math.sin(x / (33 * s))) * s);
        g.lineTo(w, hz);
        g.closePath();
        g.fill();
        const grass = g.createLinearGradient(0, hz, 0, fy);
        grass.addColorStop(0, '#d9a441');
        grass.addColorStop(1, '#a8711f');
        g.fillStyle = grass;
        g.fillRect(0, hz, w, fy - hz);
        acacia(g, w * 0.7, hz + s, fy * 0.15);
        acacia(g, w * 0.12, hz + 6 * s, fy * 0.44);
        acacia(g, w * 0.88, hz + 4 * s, fy * 0.36);
        g.strokeStyle = 'rgba(95,55,10,0.45)';
        g.lineWidth = 1.4 * s;
        for (let i = 0; i < w / 5; i++) {
          const y = rand(hz + 4, fy), f = 0.4 + (y - hz) / (fy - hz), x = rand(0, w);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-3, 3) * s, y - rand(5, 12) * s * f); g.stroke();
        }
        vignette(g, w, h, fy, 'rgba(255,230,170,0.06)', 'rgba(90,35,10,0.4)');
        const fl = g.createLinearGradient(0, fy, 0, h);
        fl.addColorStop(0, '#b8763c');
        fl.addColorStop(0.1, '#9a5d2b');
        fl.addColorStop(1, '#4a2a12');
        g.fillStyle = fl;
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = 'rgba(60,30,10,0.35)';
        for (let i = 0; i < w / 22; i++) {
          g.beginPath(); g.ellipse(rand(0, w), rand(fy + 8, h), rand(2, 5) * s, rand(1, 2.5) * s, 0, 0, TAU); g.fill();
        }
        g.fillStyle = '#d39a5a';
        g.fillRect(0, fy, w, 5);
      } },

    { id: 'ruins', name: 'Ancient Ruins', need: 'stage_ruins', rolls: true,
      decor: [['🏺', 0], ['🕸️', 0.2], ['🐍', -0.2], ['🗿', 0], ['💀', 0.15], ['💎', -0.1]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4), bh = 40 * s, bw = 84 * s;
        g.fillStyle = '#4e4333';
        g.fillRect(0, 0, w, fy);
        for (let row = 0, y = 0; y < fy; row++, y += bh) {
          for (let x = row % 2 ? -bw / 2 : 0; x < w; x += bw) {
            const v = rand(-14, 14);
            g.fillStyle = `rgb(${186 + v}, ${164 + v}, ${124 + v})`;
            g.fillRect(x + 2 * s, y + 2 * s, bw - 4 * s, bh - 4 * s);
            if (Math.random() < 0.22) {
              g.fillStyle = 'rgba(85,130,55,0.5)';
              g.beginPath(); g.ellipse(x + rand(0.2, 0.8) * bw, y + bh - 5 * s, rand(10, 24) * s, rand(3, 7) * s, 0, 0, TAU); g.fill();
            }
            if (Math.random() < 0.1) {
              g.strokeStyle = 'rgba(40,30,20,0.55)';
              g.lineWidth = 1.2 * s;
              g.beginPath();
              let cx = x + rand(0.2, 0.8) * bw, cy = y + 3 * s;
              g.moveTo(cx, cy);
              while (cy < y + bh - 4 * s) { cx += rand(-6, 6) * s; cy += rand(5, 10) * s; g.lineTo(cx, cy); }
              g.stroke();
            }
          }
        }
        // a row of carved glyphs
        const gy = bh * 3, gs = 9 * s;
        g.strokeStyle = 'rgba(60,45,25,0.6)';
        g.fillStyle = 'rgba(60,45,25,0.6)';
        g.lineWidth = 2 * s;
        for (let i = 0, x = gs * 2; x < w; i++, x += gs * 3.2) {
          g.beginPath();
          if (i % 4 === 0) g.arc(x, gy, gs * 0.8, 0, TAU);
          else if (i % 4 === 1) { g.moveTo(x - gs, gy + gs * 0.8); g.lineTo(x, gy - gs * 0.8); g.lineTo(x + gs, gy + gs * 0.8); g.closePath(); }
          else if (i % 4 === 2) { g.moveTo(x - gs, gy); for (let j = 1; j <= 4; j++) g.lineTo(x - gs + (j * gs) / 2, gy + (j % 2 ? -gs : gs) * 0.6); }
          else { g.ellipse(x, gy, gs, gs * 0.5, 0, 0, TAU); g.moveTo(x + gs * 0.3, gy); g.arc(x, gy, gs * 0.3, 0, TAU); }
          g.stroke();
        }
        const column = (cx, cw, top, broken) => {
          const cg = g.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
          cg.addColorStop(0, '#a8977a');
          cg.addColorStop(0.4, '#e6d8b8');
          cg.addColorStop(1, '#8c7c60');
          g.fillStyle = cg;
          g.beginPath();
          g.moveTo(cx - cw / 2, fy);
          g.lineTo(cx - cw / 2, top + 8 * s);
          if (broken) { g.lineTo(cx - cw * 0.2, top - 6 * s); g.lineTo(cx, top + 10 * s); g.lineTo(cx + cw * 0.25, top); }
          g.lineTo(cx + cw / 2, top + (broken ? 14 : 8) * s);
          g.lineTo(cx + cw / 2, fy);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(60,45,25,0.35)';
          g.lineWidth = 1.5 * s;
          for (let i = 1; i < 4; i++) {
            const lx = cx - cw / 2 + (cw * i) / 4;
            g.beginPath(); g.moveTo(lx, top + 16 * s); g.lineTo(lx, fy - 12 * s); g.stroke();
          }
          g.fillStyle = '#cdbf9e';
          g.fillRect(cx - cw * 0.65, fy - 12 * s, cw * 1.3, 12 * s);
          if (!broken) g.fillRect(cx - cw * 0.65, top - 4 * s, cw * 1.3, 12 * s);
        };
        column(w * 0.035, Math.max(w * 0.05, 22 * s), fy * 0.06, false);
        column(w * 0.965, Math.max(w * 0.05, 22 * s), fy * 0.34, true);
        g.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const vx = rand(0.1, 0.9) * w, len = rand(0.12, 0.4) * fy, ph = rand(0, TAU), at = (y) => vx + Math.sin(y / (30 * s) + ph) * 6 * s;
          g.strokeStyle = '#3f7d2a';
          g.lineWidth = 3 * s;
          g.beginPath();
          for (let y = 0; y <= len; y += 6 * s) g.lineTo(at(y), y);
          g.stroke();
          g.fillStyle = '#4f9a35';
          for (let y = 10 * s, j = 0; y < len; y += 13 * s, j++) {
            g.beginPath(); g.ellipse(at(y) + (j % 2 ? 5 : -5) * s, y, 6 * s, 3 * s, j % 2 ? 0.5 : -0.5, 0, TAU); g.fill();
          }
        }
        for (const tx of [w * 0.15, w * 0.85]) {
          const ty = fy * 0.4;
          g.fillStyle = '#4a3420';
          g.fillRect(tx - 3 * s, ty, 6 * s, 34 * s);
          g.fillStyle = '#6b4c2e';
          g.beginPath(); g.moveTo(tx - 11 * s, ty - 2 * s); g.lineTo(tx + 11 * s, ty - 2 * s); g.lineTo(tx + 6 * s, ty + 9 * s); g.lineTo(tx - 6 * s, ty + 9 * s); g.closePath(); g.fill();
        }
        vignette(g, w, h, fy, 'rgba(255,220,160,0.05)', 'rgba(25,15,5,0.55)');
        const fl = g.createLinearGradient(0, fy, 0, h);
        fl.addColorStop(0, '#a99878');
        fl.addColorStop(1, '#3e372b');
        g.fillStyle = fl;
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(0,0,0,0.28)';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let i = 1; i < 4; i++) { const y = fy + (h - fy) * (i / 4) ** 1.3; g.moveTo(0, y); g.lineTo(w, y); }
        for (let x = rand(0, 90) * s; x < w; x += rand(90, 160) * s) { g.moveTo(x, fy); g.lineTo(x + (x - w / 2) * 0.25, h); }
        g.stroke();
        g.fillStyle = '#cbbb98';
        g.fillRect(0, fy, w, 6);
      },
      animate(g, w, h, fy, t, k) {
        for (const tx of [w * 0.15, w * 0.85]) {
          const ty = fy * 0.4 - 2 * k;
          glow(g, tx, ty - 20 * k, 90 * k * (1 + 0.08 * Math.sin(t * 9 + tx)), 'rgba(255,170,60,0.35)');
          flame(g, tx, ty, 22 * k, (42 + 8 * Math.sin(t * 11 + tx) + 5 * Math.sin(t * 17)) * k);
        }
      } },

    { id: 'army', name: 'Army Base', need: 'stage_army', rolls: true,
      decor: [['🎖️', 0], ['📻', 0.15], ['🧭', -0.2], ['🔦', 0.4], ['🥾', -0.1], ['⛑️', 0.1]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4);
        g.fillStyle = '#6b7a3c';
        g.fillRect(0, 0, w, fy);
        const camo = ['#4b5a2a', '#8e8a55', '#3a3b24', '#7c8a46'];
        for (let i = 0; i < (w * fy) / (1100 * s * s); i++) {
          g.fillStyle = camo[i % camo.length];
          const x = rand(-30, w + 30), y = rand(-30, fy + 30), r = rand(16, 34) * s;
          for (let j = 0; j < 3; j++) {
            g.beginPath(); g.ellipse(x + rand(-r, r) * 0.8, y + rand(-r, r) * 0.5, r * rand(0.6, 1.1), r * rand(0.35, 0.65), rand(0, Math.PI), 0, TAU); g.fill();
          }
        }
        g.strokeStyle = 'rgba(25,25,12,0.16)';
        g.lineWidth = 1;
        g.beginPath();
        for (let x = -fy; x < w + fy; x += 16 * s) { g.moveTo(x, 0); g.lineTo(x + fy, fy); g.moveTo(x + fy, 0); g.lineTo(x, fy); }
        g.stroke();
        const bw = Math.min(w * 0.26, 250 * s), bh = bw * 0.38, bx = w * 0.05, by = fy * 0.12;
        g.fillStyle = '#7d5f37';
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = 'rgba(0,0,0,0.25)';
        g.lineWidth = 1.5 * s;
        for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(bx, by + (bh * i) / 3); g.lineTo(bx + bw, by + (bh * i) / 3); g.stroke(); }
        g.fillStyle = '#2b2b22';
        for (const [nx, ny] of [[0.04, 0.15], [0.96, 0.15], [0.04, 0.85], [0.96, 0.85]]) { g.beginPath(); g.arc(bx + nx * bw, by + ny * bh, 2 * s, 0, TAU); g.fill(); }
        g.fillStyle = '#f0e9d2';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${bh * 0.4}px ${FONT.impact}`;
        g.fillText(tr('DUCT TAPE CORPS'), bx + bw / 2, by + bh * 0.38, bw * 0.9);
        g.font = `${bh * 0.22}px ${FONT.impact}`;
        g.fillText(tr('EST. 1942'), bx + bw / 2, by + bh * 0.76, bw * 0.9);
        const er = Math.min(w, fy) * 0.075, ex = w * 0.87, ey = fy * 0.24;
        g.fillStyle = '#f0e9d2';
        g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill();
        star(g, ex, ey, er * 0.82, '#4b5a2a');
        vignette(g, w, h, fy, 'rgba(255,255,220,0.05)', 'rgba(15,20,5,0.5)');
        g.strokeStyle = 'rgba(60,50,25,0.45)';
        g.lineWidth = 1.2 * s;
        for (let row = 0; row < 2; row++) {
          const y = fy - 9 * s - row * 15 * s;
          g.fillStyle = row ? '#bfae7c' : '#b09e6c';
          for (let x = row % 2 ? -22 * s : 0; x < w + 44 * s; x += 44 * s) {
            g.beginPath(); g.ellipse(x, y, 23 * s, 9.5 * s, 0, 0, TAU); g.fill(); g.stroke();
          }
        }
        const fl = g.createLinearGradient(0, fy, 0, h);
        fl.addColorStop(0, '#8e7b54');
        fl.addColorStop(1, '#3f3420');
        g.fillStyle = fl;
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(40,30,15,0.35)'; // tire tracks
        g.lineWidth = 2 * s;
        g.beginPath();
        for (const off of [-0.18, 0.18]) {
          for (let y = fy + 10 * s; y < h; y += 10 * s) {
            const x = w * (0.5 + off) + (y - fy) * off * 1.2;
            g.moveTo(x - 9 * s, y); g.lineTo(x + 9 * s, y + 4 * s);
          }
        }
        g.stroke();
        g.fillStyle = '#a89468';
        g.fillRect(0, fy, w, 5);
      } },

    { id: 'deepsea', name: 'Deep Sea', need: 'stage_sea',
      decor: [['🐠', 0], ['🐚', 0.3], ['🐟', 0.1], ['🦐', -0.2], ['🐬', -0.2], ['⚓', 0.2]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4);
        const water = g.createLinearGradient(0, 0, 0, fy);
        water.addColorStop(0, '#1c7cc2');
        water.addColorStop(0.5, '#0b4a86');
        water.addColorStop(1, '#05264d');
        g.fillStyle = water;
        g.fillRect(0, 0, w, fy);
        g.fillStyle = 'rgba(2,22,48,0.6)';
        g.beginPath();
        g.moveTo(0, fy);
        for (let x = 0; x <= w + 24 * s; x += 24 * s) g.lineTo(x, fy - (38 + 26 * Math.sin(x / (80 * s)) + 16 * Math.sin(x / (27 * s))) * s);
        g.lineTo(w, fy);
        g.closePath();
        g.fill();
        const coral = (cx, cy, r) => {
          for (let i = 0; i < 7; i++) {
            g.fillStyle = ['#ff6f91', '#ff9671', '#ffc75f', '#c34a8a'][i % 4];
            g.beginPath(); g.ellipse(cx + rand(-r, r), cy - rand(0, r * 1.2), r * rand(0.25, 0.45), r * rand(0.4, 0.8), rand(-0.4, 0.4), 0, TAU); g.fill();
          }
        };
        coral(w * 0.1, fy, 34 * s);
        coral(w * 0.9, fy, 30 * s);
        coral(w * 0.25, fy, 18 * s);
        const fl = g.createLinearGradient(0, fy, 0, h);
        fl.addColorStop(0, '#b9ab7c');
        fl.addColorStop(1, '#3d3a2c');
        g.fillStyle = fl;
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(0,0,0,0.13)';
        g.lineWidth = 1.5 * s;
        for (let i = 1; i < 7; i++) {
          const y = fy + (h - fy) * (i / 7);
          g.beginPath();
          for (let x = 0; x <= w; x += 20 * s) g.lineTo(x, y + Math.sin(x / (26 * s) + i) * 3 * s);
          g.stroke();
        }
        g.fillStyle = 'rgba(10,60,120,0.3)';
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = '#d7c99a';
        g.fillRect(0, fy, w, 4);
      },
      animate(g, w, h, fy, t, k) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const ray = g.createLinearGradient(0, 0, 0, fy);
        ray.addColorStop(0, 'rgba(150,215,255,0.16)');
        ray.addColorStop(1, 'rgba(150,215,255,0)');
        g.fillStyle = ray;
        for (let i = 0; i < 5; i++) {
          const x = w * (0.08 + i * 0.21) + Math.sin(t * 0.35 + i * 1.7) * 30 * k, sp = (30 + hash(i) * 40) * k;
          g.beginPath(); g.moveTo(x - sp * 0.4, 0); g.lineTo(x + sp * 0.4, 0); g.lineTo(x + sp * 1.8 + 50 * k, fy); g.lineTo(x - sp * 0.6 + 50 * k, fy); g.closePath(); g.fill();
        }
        g.restore();
        for (let i = 0; i < 6; i++) {
          const x = i < 3 ? w * (0.02 + i * 0.05) : w * (0.88 + (i - 3) * 0.05);
          kelp(g, x, fy + 2, fy * (0.3 + hash(i + 11) * 0.3), t + i * 1.3, k);
        }
        g.strokeStyle = 'rgba(215,240,255,0.55)';
        g.lineWidth = 1.2 * k;
        for (let i = 0; i < 20; i++) {
          const sp = 30 + hash(i + 5) * 45, y = fy - ((t * sp * k + hash(i + 9) * fy) % fy), x = hash(i) * w + Math.sin(t * 2 + i) * 5 * k;
          g.beginPath(); g.arc(x, y, (2 + hash(i + 3) * 4) * k, 0, TAU); g.stroke();
        }
      } },

    { id: 'restaurant', name: 'Restaurant', need: 'stage_restaurant', rolls: true,
      decor: [['🍴', -0.2], ['🍷', 0.3], ['🧂', 0], ['🥖', -0.3], ['🕯️', 0.2], ['🍝', 0.1]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4);
        const wall = g.createLinearGradient(0, 0, 0, fy);
        wall.addColorStop(0, '#7a2430');
        wall.addColorStop(1, '#c45a4a');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, fy);
        const rail = fy * 0.72;
        g.fillStyle = '#5c1c24';
        g.fillRect(0, rail, w, fy - rail);
        g.fillStyle = '#f2d7a2';
        g.fillRect(0, rail - 8 * s, w, 10 * s);
        for (let x = w * 0.18; x < w; x += w * 0.32) {
          glow(g, x, fy * 0.16, 90 * s, 'rgba(255,210,120,0.55)');
          g.fillStyle = '#2a1810';
          g.fillRect(x - 2 * s, 0, 4 * s, fy * 0.1);
          g.fillStyle = '#f6e27a';
          g.beginPath(); g.arc(x, fy * 0.14, 10 * s, 0, TAU); g.fill();
        }
        const bw = Math.min(w * 0.34, 220 * s), bh = fy * 0.28, bx = w * 0.62, by = fy * 0.18;
        g.fillStyle = '#1a120e';
        g.fillRect(bx - 6 * s, by - 6 * s, bw + 12 * s, bh + 12 * s);
        g.fillStyle = '#f7f1e1';
        g.fillRect(bx, by, bw, bh);
        g.fillStyle = '#7a2430';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.font = `bold ${bh * 0.22}px ${FONT.impact}`;
        g.fillText(tr('TONIGHT'), bx + bw / 2, by + bh * 0.08, bw * 0.9);
        g.font = `${bh * 0.16}px ${FONT.comic}`;
        g.fillText(tr('SOUP  ·  PIZZA  ·  TAPE'), bx + bw / 2, by + bh * 0.42, bw * 0.9);
        g.fillText(tr('NO SUBSTITUTIONS'), bx + bw / 2, by + bh * 0.68, bw * 0.9);
        vignette(g, w, h, fy, 'rgba(255,220,160,0.12)', 'rgba(40,0,0,0.4)');
        const tileW = 48 * s;
        g.fillStyle = '#6b3a28';
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = '#c9844a';
        for (let y = fy, row = 0; y < h; y += tileW, row++) {
          for (let x = (row % 2) * tileW; x < w; x += tileW * 2) g.fillRect(x, y, tileW, tileW);
        }
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(0, fy, w, 5 * s);
      } },

    { id: 'hospital', name: 'Hospital', need: 'stage_hospital', rolls: true,
      decor: [['🩺', 0], ['💊', -0.3], ['💉', 0.4], ['🌡️', -0.1], ['🧴', 0.2], ['🩹', 0.1]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4);
        const wall = g.createLinearGradient(0, 0, 0, fy);
        wall.addColorStop(0, '#e7f6f4');
        wall.addColorStop(1, '#b7ddd8');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, fy);
        const stripe = fy * 0.62;
        g.fillStyle = '#2f9aa8';
        g.fillRect(0, stripe, w, 16 * s);
        const cx = w * 0.14, cy = fy * 0.28, cr = Math.min(w, fy) * 0.09;
        g.fillStyle = '#e23b3b';
        g.fillRect(cx - cr, cy - cr * 0.28, cr * 2, cr * 0.56);
        g.fillRect(cx - cr * 0.28, cy - cr, cr * 0.56, cr * 2);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3 * s;
        g.strokeRect(cx - cr - 4 * s, cy - cr - 4 * s, cr * 2 + 8 * s, cr * 2 + 8 * s);
        const ww = w * 0.22, wh = fy * 0.32, wx = w * 0.68, wy = fy * 0.16;
        g.fillStyle = '#d7f1ff';
        g.fillRect(wx, wy, ww, wh);
        g.strokeStyle = '#8aa8b5';
        g.lineWidth = 4 * s;
        g.strokeRect(wx, wy, ww, wh);
        g.beginPath();
        g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh);
        g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2);
        g.stroke();
        vignette(g, w, h, fy, 'rgba(255,255,255,0.2)', 'rgba(0,40,50,0.28)');
        g.fillStyle = '#e8eef0';
        g.fillRect(0, fy, w, h - fy);
        const t = 36 * s;
        g.strokeStyle = 'rgba(140,160,168,0.7)';
        g.lineWidth = 1.5 * s;
        for (let x = 0; x <= w; x += t) { g.beginPath(); g.moveTo(x, fy); g.lineTo(x, h); g.stroke(); }
        for (let y = fy; y <= h; y += t) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.fillStyle = '#ffffff';
        g.fillRect(0, fy, w, 6 * s);
      } },

    { id: 'stadium', name: 'Stadium', need: 'stage_olympics',
      decor: [['🏅', 0], ['📣', -0.2], ['🥇', 0.15], ['🏆', 0], ['🎉', 0.2], ['📸', -0.15]],
      paint(g, w, h, fy, k) {
        const s = Math.max(k, 0.4), top = fy * 0.24, boards = fy * 0.84;
        const sky = g.createLinearGradient(0, 0, 0, top);
        sky.addColorStop(0, '#0b1d4d');
        sky.addColorStop(1, '#30549a');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, top);
        const st = g.createLinearGradient(0, top, 0, boards);
        st.addColorStop(0, '#363c55');
        st.addColorStop(1, '#22263a');
        g.fillStyle = st;
        g.fillRect(0, top, w, boards - top);
        const crowd = ['#ffcc80', '#8d5524', '#f1c27d', '#c68642', '#e0ac69', '#ff5d73', '#3ec1d3', '#ffd23f', '#ffffff', '#7bd389'];
        for (let y = top + 7 * s; y < boards - 5 * s; y += 11 * s) {
          for (let x = rand(0, 8) * s; x < w; x += rand(8, 12) * s) {
            g.fillStyle = crowd[Math.floor(rand(0, crowd.length))];
            g.beginPath(); g.arc(x, y + rand(-1.5, 1.5) * s, 3.4 * s, 0, TAU); g.fill();
          }
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.fillRect(0, y + 4.5 * s, w, 2 * s);
        }
        for (const x of [w * 0.1, w * 0.9]) {
          g.fillStyle = '#1b2033';
          g.fillRect(x - 3 * s, top * 0.25, 6 * s, top * 0.75 + 4 * s);
          glow(g, x, top * 0.22, 130 * s, 'rgba(255,255,225,0.5)');
          g.fillStyle = '#fffbe0';
          for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(x - 15 * s + i * 10.5 * s, top * 0.1 + j * 9 * s, 8 * s, 7 * s);
        }
        vignette(g, w, h, fy, 'rgba(255,255,255,0.04)', 'rgba(5,10,30,0.45)');
        const ads = [[tr('DUCT TAPE™'), '#e5322b'], [tr('FIXES EVERYTHING'), '#1d3f99'], [tr('OFFICIAL TAPE'), '#e8b500'], [tr('GO TEAM TAPE!'), '#17a03a']];
        const aw = w / ads.length;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${(fy - boards) * 0.42}px ${FONT.impact}`;
        ads.forEach(([txt, c], i) => {
          g.fillStyle = c;
          g.fillRect(i * aw, boards, aw, fy - boards);
          g.fillStyle = '#ffffff';
          g.fillText(txt, i * aw + aw / 2, (boards + fy) / 2, aw * 0.86);
        });
        g.fillStyle = 'rgba(0,0,0,0.3)';
        for (let i = 1; i < ads.length; i++) g.fillRect(i * aw - 1, boards, 2, fy - boards);
        const track = g.createLinearGradient(0, fy, 0, h);
        track.addColorStop(0, '#d65a3c');
        track.addColorStop(1, '#8a2c1b');
        g.fillStyle = track;
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = 2 * s;
        g.beginPath();
        for (let i = 1; i < 5; i++) {
          const y = fy + (h - fy) * Math.pow(i / 5, 1.25);
          g.moveTo(0, y); g.lineTo(w, y);
        }
        g.stroke();
        g.fillStyle = '#ffffff';
        g.fillRect(0, fy, w, 4);
      },
      animate(g, w, h, fy, t, k) {
        const top = fy * 0.24, boards = fy * 0.84;
        for (let i = 0; i < 14; i++) {
          const cyc = t * (0.5 + hash(i) * 0.8) + hash(i + 20), p = cyc % 1;
          if (p > 0.1) continue;
          const n = Math.floor(cyc), x = hash(i * 31 + n) * w, y = top + hash(i * 17 + n + 5) * (boards - top);
          glow(g, x, y, 16 * k, `rgba(255,255,255,${(1 - p / 0.1).toFixed(2)})`);
        }
      } },

    { id: 'matrix', name: 'The Matrix', need: 'job6', decor: [],
      paint(g, w, h, fy, k) {
        g.fillStyle = '#020a04';
        g.fillRect(0, 0, w, h);
        const cs = glyphSize(k);
        g.font = `${cs}px monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        for (let x = 0; x < w; x += cs) {
          for (let y = 0; y < fy - cs; y += cs) {
            if (Math.random() < 0.5) continue;
            g.fillStyle = `rgba(0,255,90,${(0.05 + Math.random() * 0.14).toFixed(2)})`;
            g.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], x + cs / 2, y);
          }
        }
        g.fillStyle = '#021006';
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(0,255,90,0.3)';
        g.lineWidth = 1;
        g.beginPath();
        for (let i = 1; i <= 8; i++) { const y = fy + (h - fy) * Math.pow(i / 8, 1.8); g.moveTo(0, y); g.lineTo(w, y); }
        for (let i = -16; i <= 16; i++) { g.moveTo(w / 2 + i * w * 0.03, fy); g.lineTo(w / 2 + i * w * 0.14, h); }
        g.stroke();
        g.fillStyle = 'rgba(0,255,90,0.7)';
        g.fillRect(0, fy, w, 2);
      },
      animate(g, w, h, fy, t, k) {
        const cs = glyphSize(k), cols = Math.max(1, Math.floor(w / cs));
        g.font = `${cs}px monospace`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        for (let i = 0, n = Math.min(22, Math.ceil(cols / 3)); i < n; i++) {
          const col = Math.floor(hash(i) * cols), len = 6 + Math.floor(hash(i + 50) * 9);
          const span = fy + len * cs, head = Math.floor(((t * (80 + hash(i + 99) * 140) * k + hash(i + 7) * span) % span) / cs);
          for (let j = 0; j < len; j++) {
            const y = (head - j) * cs;
            if (y < 0 || y > fy - cs) continue;
            g.fillStyle = j ? `rgba(0,255,90,${(0.85 * (1 - j / len)).toFixed(2)})` : 'rgba(220,255,225,0.95)';
            g.fillText(GLYPHS[Math.floor(hash(col * 131 + head - j) * GLYPHS.length)], col * cs + cs / 2, y);
          }
        }
      } },

    { id: 'stratosphere', name: 'Stratosphere', need: 'kittinger', rolls: true,
      decor: [['🎈', -0.1], ['📻', 0.1], ['🛰️', -0.3], ['🪂', 0.2], ['☁️', 0], ['🎈', 0.15]],
      paint(g, w, h, fy, k) {
        stratosphere(g, w, h, fy * 0.86, k);
        const step = g.createLinearGradient(0, fy, 0, h);
        step.addColorStop(0, '#c9ced4');
        step.addColorStop(0.1, '#8d949c');
        step.addColorStop(1, '#3b4047');
        g.fillStyle = step;
        g.fillRect(0, fy, w, h - fy);
        g.fillStyle = '#eef1f4';
        g.fillRect(0, fy, w, 4);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        for (let x = 14 * k; x < w; x += 48 * k) { g.beginPath(); g.arc(x, fy + 12 * k, 2.4 * Math.max(k, 0.5), 0, TAU); g.fill(); }
        g.font = `${Math.min((h - fy) * 0.25, w * 0.042)}px ${FONT.impact}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(20,22,28,0.75)';
        g.fillText(tr('THIS IS THE HIGHEST STEP IN THE WORLD'), w / 2, fy + (h - fy) * 0.55, w * 0.94);
      } },

    { id: 'space', name: 'Outer Space', need: 'job8',
      decor: [['🪐', 0.2], ['🛸', -0.2], ['🌠', 0], ['🛰️', 0.3], ['👽', 0], ['☄️', -0.5]],
      paint(g, w, h, fy, k) {
        const sky = g.createLinearGradient(0, 0, 0, fy);
        sky.addColorStop(0, '#04031a');
        sky.addColorStop(1, '#1d1042');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, fy);
        glow(g, w * 0.22, fy * 0.35, Math.max(w, fy) * 0.38, 'rgba(170,60,210,0.28)');
        glow(g, w * 0.8, fy * 0.62, Math.max(w, fy) * 0.32, 'rgba(40,120,230,0.25)');
        for (let i = 0; i < (w * fy) / 700; i++) {
          g.fillStyle = `rgba(255,255,255,${(0.25 + Math.random() * 0.75).toFixed(2)})`;
          g.beginPath(); g.arc(Math.random() * w, Math.random() * fy, (Math.random() < 0.92 ? 0.8 : 1.7) * Math.max(0.6, k), 0, TAU); g.fill();
        }
        const pr = Math.min(w, fy) * 0.1;
        g.save();
        g.translate(w * 0.85, fy * 0.22);
        g.rotate(-0.35);
        g.strokeStyle = 'rgba(255,214,150,0.75)';
        g.lineWidth = pr * 0.14;
        g.beginPath(); g.ellipse(0, 0, pr * 1.9, pr * 0.5, 0, Math.PI, TAU); g.stroke();
        const pg = g.createLinearGradient(-pr, -pr, pr, pr);
        pg.addColorStop(0, '#ffb36b');
        pg.addColorStop(1, '#a8452b');
        g.fillStyle = pg;
        g.beginPath(); g.arc(0, 0, pr, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(0, 0, pr * 1.9, pr * 0.5, 0, 0, Math.PI); g.stroke();
        g.restore();
        const dust = g.createLinearGradient(0, fy, 0, h);
        dust.addColorStop(0, '#b4b4be');
        dust.addColorStop(0.1, '#80808c');
        dust.addColorStop(1, '#2b2b34');
        g.fillStyle = dust;
        g.fillRect(0, fy, w, h - fy);
        for (let i = 0; i < w / 90; i++) {
          const cx = rand(0, w), cy = rand(fy + 14, h - 10), rx = rand(14, 40) * Math.max(k, 0.4);
          g.fillStyle = 'rgba(0,0,0,0.22)';
          g.beginPath(); g.ellipse(cx, cy, rx, rx * 0.3, 0, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(255,255,255,0.18)';
          g.lineWidth = 1.5;
          g.beginPath(); g.ellipse(cx, cy + 1.5, rx, rx * 0.3, 0, 0, Math.PI); g.stroke();
        }
        g.fillStyle = '#d0d0da';
        g.fillRect(0, fy, w, 3);
      },
      animate(g, w, h, fy, t, k) {
        for (let i = 0; i < 24; i++) {
          const a = 0.5 + 0.5 * Math.sin(t * (1.5 + hash(i + 3) * 3) + i);
          g.fillStyle = `rgba(255,255,240,${(a * 0.9).toFixed(2)})`;
          g.beginPath(); g.arc(hash(i) * w, hash(i + 40) * fy * 0.9, (1 + a * 1.4) * Math.max(0.6, k), 0, TAU); g.fill();
        }
        const p = (t % 7) / 1.1; // a shooting star every 7 seconds
        if (p < 1) {
          const sx = w * (0.15 + p * 0.5), sy = fy * (0.1 + p * 0.25), tx = sx - 120 * k, ty = sy - 50 * k;
          const gr = g.createLinearGradient(sx, sy, tx, ty);
          gr.addColorStop(0, 'rgba(255,255,255,0.9)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          g.strokeStyle = gr;
          g.lineWidth = 2.5 * Math.max(k, 0.5);
          g.beginPath(); g.moveTo(sx, sy); g.lineTo(tx, ty); g.stroke();
        }
      } },

    { id: 'vapor', name: 'Vaporwave', need: 'combo5',
      decor: [['🌴', 0], ['🗿', 0], ['🐬', -0.3], ['🌴', 0], ['📼', 0.2], ['💾', -0.2]],
      paint(g, w, h, fy) {
        const sky = g.createLinearGradient(0, 0, 0, fy);
        sky.addColorStop(0, '#1a0b3d');
        sky.addColorStop(0.55, '#7b2a8c');
        sky.addColorStop(0.85, '#ff4f9a');
        sky.addColorStop(1, '#ff9a5a');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, fy);
        const r = Math.min(w * 0.3, fy * 0.42), cx = w / 2, cy = fy - r * 0.35;
        const sun = g.createLinearGradient(0, cy - r, 0, cy + r);
        sun.addColorStop(0, '#fff36b');
        sun.addColorStop(0.6, '#ff8a3d');
        sun.addColorStop(1, '#ff3d8b');
        g.save();
        g.beginPath(); g.rect(0, 0, w, fy); g.clip();
        g.fillStyle = sun;
        g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
        g.fillStyle = sky; // the sun's stripes are cut out with the sky itself
        for (let i = 0; i < 6; i++) g.fillRect(cx - r, cy + r * (0.02 + i * 0.17), r * 2, r * (0.02 + i * 0.022));
        g.restore();
        g.fillStyle = '#14002e';
        g.fillRect(0, fy, w, h - fy);
        g.strokeStyle = 'rgba(255,60,220,0.75)';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let i = -18; i <= 18; i++) { g.moveTo(w / 2 + i * w * 0.025, fy); g.lineTo(w / 2 + i * w * 0.16, h); }
        g.stroke();
      },
      animate(g, w, h, fy, t) {
        g.strokeStyle = 'rgba(255,60,220,0.75)';
        g.lineWidth = 1.5;
        g.beginPath();
        const f = (t * 0.6) % 1;
        for (let i = 0; i < 10; i++) { const y = fy + (h - fy) * Math.pow((i + f) / 10, 2); g.moveTo(0, y); g.lineTo(w, y); }
        g.stroke();
        g.fillStyle = '#ff3cdc';
        g.fillRect(0, fy, w, 2);
      } },

    { id: 'fine', name: 'This Is Fine', need: 'fine',
      decor: [['🐶', 0], ['☕', 0], ['🔥', 0], ['🔥', 0.2], ['🎩', -0.2], ['🔥', -0.1]],
      paint(g, w, h, fy) {
        const wall = g.createLinearGradient(0, 0, 0, fy);
        wall.addColorStop(0, '#2e1408');
        wall.addColorStop(0.4, '#a65a1c');
        wall.addColorStop(1, '#f0b040');
        g.fillStyle = wall;
        g.fillRect(0, 0, w, fy);
        const smoke = g.createLinearGradient(0, 0, 0, fy * 0.5);
        smoke.addColorStop(0, 'rgba(15,8,4,0.9)');
        smoke.addColorStop(1, 'rgba(15,8,4,0)');
        g.fillStyle = smoke;
        g.fillRect(0, 0, w, fy * 0.5);
        woodFloor(g, w, h, fy, ['#7a4a22', '#5e3818', '#2a160a', '#a8703a']);
      },
      animate(g, w, h, fy, t, k) {
        const n = Math.ceil(w / (48 * k)) + 1, step = w / (n - 1);
        for (let i = 0; i < n; i++) {
          flame(g, i * step, fy + 2, step * 0.9, (60 + 35 * Math.sin(t * 6 + i * 1.7) + 20 * Math.sin(t * 11 + i * 0.6)) * k);
        }
      } },

    { id: 'heaven', name: 'Tape Heaven', need: 'job11',
      decor: [['👼', 0], ['🎺', -0.3], ['🕊️', 0], ['🌈', 0], ['⭐', 0.2], ['✨', 0]],
      paint(g, w, h, fy, k) {
        const sky = g.createLinearGradient(0, 0, 0, fy);
        sky.addColorStop(0, '#5bb8f5');
        sky.addColorStop(1, '#e9f7ff');
        g.fillStyle = sky;
        g.fillRect(0, 0, w, fy);
        glow(g, w / 2, 0, Math.max(w, fy) * 0.6, 'rgba(255,240,170,0.55)');
        for (let i = 0; i < 9; i++) cloud(g, rand(0, w), rand(fy * 0.12, fy * 0.75), rand(26, 52) * Math.max(k, 0.4), 'rgba(255,255,255,0.8)');
        g.fillStyle = '#fdfdff';
        g.fillRect(0, fy + 14 * k, w, h - fy);
        for (let x = 0; x < w + 50 * k; x += 44 * k) {
          g.fillStyle = '#e4ecf5';
          g.beginPath(); g.arc(x, fy + 20 * k, 30 * k, 0, TAU); g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath(); g.arc(x - 4 * k, fy + 14 * k, 28 * k, 0, TAU); g.fill();
        }
        const shade = g.createLinearGradient(0, fy, 0, h);
        shade.addColorStop(0, 'rgba(180,200,230,0)');
        shade.addColorStop(1, 'rgba(150,175,215,0.6)');
        g.fillStyle = shade;
        g.fillRect(0, fy + 20 * k, w, h - fy);
      },
      animate(g, w, h, fy, t) {
        const R = Math.max(w, h) * 1.3;
        g.translate(w / 2, -20);
        g.rotate(t * 0.04);
        g.fillStyle = 'rgba(255,230,140,0.16)';
        for (let i = 0; i < 14; i++) {
          g.rotate(TAU / 14);
          g.beginPath(); g.moveTo(0, 0); g.lineTo(-R * 0.06, R); g.lineTo(R * 0.06, R); g.closePath(); g.fill();
        }
      } },
  ];
  // Style picker order: free beds, then stage scenery in campaign order, then special unlocks.
  const BG_ORDER = [
    'auto', 'kitchen', 'grandma',
    'classroom', 'market', 'garage', 'office', 'beach', 'restaurant', 'hospital',
    'safari', 'ruins', 'army', 'deepsea', 'stadium', 'stratosphere', 'space',
    'matrix', 'vapor', 'fine', 'heaven',
  ];
  DT.BACKGROUNDS.sort((a, b) => {
    const ia = BG_ORDER.indexOf(a.id), ib = BG_ORDER.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  DT.i18n.track(DT.BACKGROUNDS, ['name'], 'background');

  // Free-fall jobs use this instead of the picked background: nothing to stand on, the Earth far below.
  DT.FREEFALL = { id: 'freefall', paint: (g, w, h, fy, k) => stratosphere(g, w, h, h * 0.74, k) };
  // ...or this, for a jump from a plane on a sunny day.
  DT.SKYFALL = { id: 'skyfall', paint: (g, w, h, fy, k) => daySky(g, w, h, h * 0.62, k) };

  // The still layer of a background as its own canvas, so the game only blits it each frame.
  DT.paintBackground = function (bg, w, h, fy, dpr, k = 1) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg.paint(g, w, h, fy, k);
    return c;
  };
})();
