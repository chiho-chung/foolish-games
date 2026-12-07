(function () {
  const DT = (window.DT = window.DT || {});
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const V = (DT.View = { w: 0, h: 0, dpr: 1, scale: 1, ox: 0, oy: 0, hud: 76 });
  const { FLOOR, FONT, tr } = DT;
  let bgCache = null;

  function resize() {
    V.dpr = Math.min(window.devicePixelRatio || 1, 2);
    V.w = window.innerWidth;
    V.h = window.innerHeight;
    canvas.width = Math.round(V.w * V.dpr);
    canvas.height = Math.round(V.h * V.dpr);
    V.hud = V.w < 600 ? 100 : 76;
    V.scale = Math.min(V.w / 680, (V.h - V.hud) / 600);
    V.ox = V.w / 2;
    V.oy = V.hud + (V.h - V.hud) / 2;
  }

  // The title and end screens keep the last job's data around, so check the state too.
  const inJob = (G) => G.sprite && G.state !== 'title' && G.state !== 'end';

  // With Stage Scenery picked, every stage shows its own place: the one being played, or the one open on the stage
  // map (G.menuStage). Other menus fall back to the garage. Job Builder jobs bring their own (bg).
  function scene(G) {
    const job = inJob(G);
    if (job && G.L.fall) return G.L.fall.sky === 'day' ? DT.SKYFALL : DT.FREEFALL;
    if (job && G.L.bg) return DT.BACKGROUNDS.find((b) => b.id === G.L.bg);
    const bg = DT.Unlocks.background();
    if (!bg.auto) return bg;
    const s = job ? G.L.stage : G.menuStage, id = s == null ? 'garage' : DT.STAGES[s].bg;
    return DT.BACKGROUNDS.find((b) => b.id === id);
  }

  function drawBackground() {
    const G = DT.G, { w, h } = V, fy = V.oy + FLOOR * V.scale;
    const bg = scene(G);
    const key = `${bg.id}|${w}|${h}|${V.dpr}|${DT.i18n.lang}`; // some backgrounds have words painted on
    if (!bgCache || bgCache.key !== key) bgCache = { key, canvas: DT.paintBackground(bg, w, h, fy, V.dpr) };
    ctx.drawImage(bgCache.canvas, 0, 0, w, h);
    if (!bg.animate) return;
    ctx.save();
    bg.animate(ctx, w, h, fy, G.time, 1);
    ctx.restore();
  }

  // Free fall: air streaks rushing up past the job, slowing to a drift once the chute is open.
  // g is in world units around view (also the Job Builder's preview); wind: how far the air has rushed by.
  function drawWind(g, view, wind) {
    const half = view.w / 2 / view.scale + 40, top = -view.oy / view.scale - 120, span = view.h / view.scale + 240;
    g.save();
    g.strokeStyle = 'rgba(225,240,255,0.3)';
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      const x = (DT.hash(i) * 2 - 1) * half, len = 50 + DT.hash(i + 30) * 110;
      const y = top + span - ((wind * (600 + DT.hash(i + 60) * 700) + DT.hash(i + 90) * span) % span);
      g.moveTo(x, y);
      g.lineTo(x, y + len);
    }
    g.stroke();
    g.restore();
  }

  function drawAltitude(G) {
    const ft = tr('{n} FT', { n: Math.round(G.alt / 100) * 100 });
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.font = `16px ${FONT.impact}`;
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(tr('ALTITUDE'), -328, -290);
    ctx.font = `36px ${FONT.impact}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#000';
    ctx.strokeText(ft, -328, -272);
    ctx.fillStyle = '#fff';
    ctx.fillText(ft, -328, -272);
    if (G.state === 'fixed') {
      const done = G.L.fall.done || tr('CHUTE OPEN!');
      ctx.font = `22px ${FONT.impact}`;
      ctx.strokeText(done, -328, -230);
      ctx.fillStyle = '#9dff6a';
      ctx.fillText(done, -328, -230);
    }
    ctx.restore();
  }

  // Pops open over the suit when a free-fall job is fixed (p: 0 → 1), drawn behind it so the lines meet at the shoulders.
  function drawChute(sp, p) {
    const s = Math.sin((p * Math.PI) / 2) + Math.sin(p * Math.PI) * 0.2, top = -sp.h / 2;
    const cy = top - 70, cw = 135 * s, ch = 60 * s, gores = 8;
    ctx.strokeStyle = 'rgba(240,240,235,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const x = -cw + (cw / 2) * i;
      ctx.moveTo(x, cy);
      ctx.lineTo(Math.sign(x) * sp.w * 0.3, top + sp.h * 0.55);
    }
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, cy, cw, ch, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    for (let i = 0; i < gores; i++) {
      ctx.fillStyle = i % 2 ? '#fff4e6' : '#ff5a3c';
      ctx.fillRect(-cw + ((2 * cw) / gores) * i, cy - ch, (2 * cw) / gores + 1, ch);
    }
    ctx.restore();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#2a1a10';
    ctx.beginPath();
    ctx.ellipse(0, cy, cw, ch, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.stroke();
  }

  function drawDecor() {
    const half = V.w / 2 / V.scale;
    if (half < 470) return;
    const bg = scene(DT.G), x = half - 75;
    ctx.save();
    ctx.font = `60px ${DT.EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000'; // emoji take the fill's alpha
    bg.decor.forEach(([e, r], i) => {
      ctx.save(); ctx.translate(i < 3 ? -x : x, [-150, -40, 70][i % 3]); ctx.rotate(r); ctx.fillText(e, 0, 0); ctx.restore();
    });
    ctx.restore();
    if (!bg.rolls) return;
    DT.drawRoll(ctx, -x + 10, FLOOR - 34, 36, 0.3);
    DT.drawRoll(ctx, x - 20, FLOOR - 28, 30, -0.6);
  }

  function spriteDraw(sp) {
    ctx.drawImage(sp.canvas, -sp.D / 2 - sp.cx, -sp.D / 2 - sp.cy, sp.D, sp.D);
  }

  function drawSplit(G, sp) {
    const g = G.split.gap / 2, D = sp.D;
    ctx.save(); ctx.translate(-g, 0); ctx.beginPath(); ctx.rect(-D, -D, D, 2 * D); ctx.clip(); spriteDraw(sp); ctx.restore();
    ctx.save(); ctx.translate(g, 0); ctx.beginPath(); ctx.rect(0, -D, D, 2 * D); ctx.clip(); spriteDraw(sp); ctx.restore();
  }

  function drawSaw(G, sp) {
    const S = G.split, y = -sp.h / 2 + (1 - S.saw / S.sawMax) * sp.h;
    ctx.save();
    ctx.strokeStyle = 'rgba(30,15,5,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(0, -sp.h / 2); ctx.lineTo(0, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.translate(Math.sin(G.time * 40) * 14, y);
    ctx.rotate(-0.6);
    ctx.font = `120px ${DT.EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(G.L.cut.tool, 0, 0);
    ctx.restore();
  }

  // Level 1 only: a dashed line + pointing hand showing how to drag across the crack.
  function drawHint(G) {
    if (G.levelIndex !== 0 || G.loop !== 0 || G.stats.strips > 0 || G.state !== 'play') return;
    const c = G.cracks.find((k) => !k.fixed && k.grow >= 1);
    if (!c) return;
    const a = c.pts[0], b = c.pts[c.pts.length - 1];
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    const ax = a.x - (dx / L) * 25, ay = a.y - (dy / L) * 25, bx = b.x + (dx / L) * 25, by = b.y + (dy / L) * 25;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -G.time * 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.setLineDash([]);
    const f = (G.time * 0.8) % 1;
    ctx.font = `54px ${DT.EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#000';
    ctx.fillText('👆', ax + (bx - ax) * f, ay + (by - ay) * f);
    ctx.restore();
  }

  function drawObject(G) {
    if (G.hideObject) return;
    const o = G.obj, sp = G.healed && G.spriteFixed ? G.spriteFixed : G.sprite;
    if (!G.L.fall) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(o.x, FLOOR + 4, sp.w * 0.42 + (G.split ? G.split.gap / 2 : 0), 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot);
    ctx.scale(o.sx, o.sy);
    if (G.chute && G.L.fall.canopy !== false) drawChute(sp, G.chute);
    if (G.split) drawSplit(G, sp);
    else spriteDraw(sp);
    for (const c of G.cracks) DT.drawCrack(ctx, c, G.time);
    if (G.split && G.split.saw > 0) drawSaw(G, sp);
    for (const s of G.strips) {
      if (s.ha) {
        const h = G.split.gap / 2;
        s.a.x = s.ha.x + s.ha.side * h;
        s.b.x = s.hb.x + s.hb.side * h;
      }
      DT.drawStrip(ctx, s, DT.TAPE_ALPHA * Math.min(1, 0.5 + s.pop), 1 + (1 - s.pop) * 0.3);
    }
    const st = G.preview && G.preview.strip;
    if (st) DT.drawStrip(ctx, st, DT.TAPE_ALPHA * 0.8, 1);
    for (const c of G.cracks) DT.drawCrackRemaining(ctx, c);
    drawHint(G);
    if (st) DT.drawRoll(ctx, st.b.x, st.b.y, 24, Math.hypot(st.b.x - st.a.x, st.b.y - st.a.y) / 24);
    ctx.restore();
  }

  function drawFrags(G) {
    if (!G.frags.length) return;
    const sp = G.sprite, K = DT.SPRITE_K;
    for (const f of G.frags) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      const sx = (f.lx - f.fw / 2 + sp.cx) * K + sp.W / 2, sy = (f.ly - f.fh / 2 + sp.cy) * K + sp.W / 2;
      ctx.drawImage(sp.canvas, sx, sy, f.fw * K, f.fh * K, -f.fw / 2, -f.fh / 2, f.fw, f.fh);
      ctx.restore();
    }
  }

  function drawPuddle(G) {
    const h = G.puddle ? G.puddle.h : 0;
    if (h < 0.5) return;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = G.puddle.color;
    ctx.beginPath(); ctx.ellipse(0, FLOOR + 8, 80 + h * 12, 5 + h * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-25, FLOOR + 5, 25 + h * 3, 1.5 + h * 0.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParticles(G) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of G.particles) {
      const life = 1 - p.age / p.life;
      ctx.globalAlpha = p.kind === 'drop' ? 1 : Math.max(0, life) * (p.kind === 'puff' ? 0.55 : 1);
      if (p.kind === 'emoji') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.font = `${p.size}px ${DT.EMOJI_FONT}`;
        ctx.fillStyle = '#000';
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      } else if (p.kind === 'bubble') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + p.age * 0.6), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (p.kind === 'chip') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        const grow = p.kind === 'dust' ? 1 + p.age * 2 : p.kind === 'puff' ? 1 + p.age * 5 : 1;
        ctx.arc(p.x, p.y, p.size * grow, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Words wider than the world box (long translations) shrink to fit it.
  function drawPopups(G) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of G.popups) {
      const t = p.age / p.life;
      const s = t < 0.12 ? 0.4 + (t / 0.12) * 0.8 : t < 0.22 ? 1.2 - ((t - 0.12) / 0.1) * 0.2 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.font = p.comic ? `bold ${p.size}px ${FONT.comic}` : `${p.size}px ${FONT.impact}`;
      const fit = Math.min(1, 640 / ctx.measureText(p.text).width);
      ctx.scale(s * fit, s * fit);
      ctx.globalAlpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      if (p.comic) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillText(p.text, 2, 2);
      } else {
        ctx.lineWidth = p.size * 0.16;
        ctx.strokeStyle = '#000';
        ctx.strokeText(p.text, 0, 0);
      }
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  function drawVignette(G) {
    if (G.state !== 'play' || G.integrity >= 35) return;
    const a = ((35 - G.integrity) / 35) * (0.35 + 0.2 * Math.sin(G.time * 10));
    const { w, h } = V;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,0,0,${Math.max(0, a).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function draw() {
    const G = DT.G;
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    drawBackground();
    const sh = G.shake * (DT.REDUCED ? 0.2 : 1);
    const sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
    const k = V.dpr * V.scale;
    ctx.setTransform(k, 0, 0, k, V.dpr * (V.ox + sx), V.dpr * (V.oy + sy));
    const job = inJob(G), fall = job && G.L.fall;
    if (fall) drawWind(ctx, V, G.wind);
    else drawDecor();
    if (job) {
      drawPuddle(G);
      drawObject(G);
      drawFrags(G);
      if (fall) drawAltitude(G);
    }
    drawParticles(G);
    drawPopups(G);
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    drawVignette(G);
    if (G.state === 'play' && !G.preview && G.pointer.type === 'mouse' && G.pointer.inside) {
      DT.drawRoll(ctx, G.pointer.sx + 18, G.pointer.sy + 18, 12, G.time * 2);
    }
  }

  DT.Render = { resize, draw, wind: drawWind };
})();
