(function () {
  const DT = (window.DT = window.DT || {});
  const { rand } = DT;
  const TAU = Math.PI * 2;
  const COMIC = '"Comic Sans MS", "Comic Neue", "Chalkboard SE", cursive';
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

  function vignette(g, w, h, fy, light, dark) {
    const vg = g.createRadialGradient(w / 2, fy * 0.55, 40, w / 2, fy * 0.55, Math.max(w, h) * 0.75);
    vg.addColorStop(0, light);
    vg.addColorStop(1, dark);
    g.fillStyle = vg;
    g.fillRect(0, 0, w, fy);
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
  // need: trophy id that unlocks it (a job's key = pass that job, stage_<id> = clear that stage). No need = free.
  DT.BACKGROUNDS = [
    // The default. Only its picker preview is drawn from this: in a job the game shows that job's stage background.
    { id: 'auto', name: 'Stage Scenery', auto: true, decor: [],
      paint(g, w, h, fy, k) {
        const ids = DT.STAGES.map((S) => S.bg), n = ids.length, lean = w * 0.05;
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

    { id: 'garage', name: 'Garage', rolls: true,
      decor: [['🔨', -0.4], ['🪛', 0.5], ['✂️', -0.2], ['🔧', 0.4], ['🪚', -0.3], ['📏', 0.2]],
      paint(g, w, h, fy, k) {
        fillPattern(g, tile(30 * k, (t, s) => {
          t.fillStyle = '#c99a5b';
          t.fillRect(0, 0, s, s);
          t.fillStyle = 'rgba(255,255,255,0.18)';
          t.beginPath(); t.arc(s / 2 + 0.8 * k, s / 2 + k, 3.4 * k, 0, TAU); t.fill();
          t.fillStyle = '#4e3418';
          t.beginPath(); t.arc(s / 2, s / 2, 3.2 * k, 0, TAU); t.fill();
        }), 0, 0, w, fy);
        vignette(g, w, h, fy, 'rgba(255,240,200,0.18)', 'rgba(0,0,0,0.5)');
        woodFloor(g, w, h, fy, ['#8a5a2b', '#6e4520', '#3a2410', '#b07a43']);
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
        g.font = `bold ${fs}px ${COMIC}`;
        g.fillText('DUCT TAPE 101', bx + bw * 0.04, by + bh * 0.07);
        g.font = `${fs * 0.62}px ${COMIC}`;
        g.fillText('1 crack + 1 strip = ★★★★★', bx + bw * 0.04, by + bh * 0.07 + fs * 1.35);
        g.textAlign = 'right';
        g.textBaseline = 'bottom';
        g.fillText('HOMEWORK: fix everything', bx + bw * 0.96, by + bh * 0.94);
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
        g.font = `${Math.max(6, Math.round(pw * 0.13))}px Impact, "Arial Black", sans-serif`;
        g.fillText('HANG IN THERE', 0, ph * 0.75);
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
        g.font = `${Math.min((h - fy) * 0.25, w * 0.042)}px Impact, "Arial Black", sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(20,22,28,0.75)';
        g.fillText('THIS IS THE HIGHEST STEP IN THE WORLD', w / 2, fy + (h - fy) * 0.55);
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

  // Free-fall jobs use this instead of the picked background: nothing to stand on, the Earth far below.
  DT.FREEFALL = { id: 'freefall', paint: (g, w, h, fy, k) => stratosphere(g, w, h, h * 0.74, k) };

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
