(function () {
  const DT = (window.DT = window.DT || {});
  const { rand, pick, tr, num, Sfx, CAPTIONS: C, Trophies: T, Unlocks: U, Reel: R } = DT;
  const { FLOOR, OBJ_Y, MAX_LEN } = DT;
  const SAW_TIME = 1.6;
  const slapTimes = [];

  const freshStats = () => ({ tape: 0, fixed: 0, jobs: 0, bestCombo: 0, broken: 0, strips: 0, perfect: 0 });

  const G = (DT.G = {
    state: 'title', levelIndex: 0, loop: 0, score: 0, lives: 3, time: 0,
    L: null, custom: null, sprite: null, spriteFixed: null, healed: false, hideObject: false,
    cracks: [], strips: [], particles: [], popups: [], frags: [],
    preview: null, split: null, puddle: null,
    pointer: { sx: 0, sy: 0, type: 'mouse', inside: false },
    obj: { x: 0, y: OBJ_Y, rot: 0, sq: 0, sx: 1, sy: 1 },
    integrity: 100, shake: 0, combo: 0, levelCombo: 0,
    stats: freshStats(),
  });

  const UI = () => DT.UI;

  function popup(text, x, y, o = {}) {
    G.popups.push({
      text, x, y, age: 0,
      size: o.size || 32, color: o.color || '#fff', comic: !!o.comic, life: o.life || 1.4,
      rot: o.rot ?? rand(-0.12, 0.12), vy: o.vy ?? -40,
    });
  }

  function addScore(n, x, y) {
    G.score += n;
    if (x !== undefined) popup(`+${num(n)}`, x, y, { size: 24, color: '#9dff6a', life: 1, rot: 0 });
  }

  function emojiBurst(x, y, list = ['😂', '💯', '👌', '🔥', '😎']) {
    for (let i = 0; i < 12; i++) {
      G.particles.push({ kind: 'emoji', text: pick(list), x, y, vx: rand(-320, 320), vy: rand(-520, -160), g: 800, life: 1.6, age: 0, size: rand(28, 52), rot: rand(-0.5, 0.5), vr: rand(-4, 4) });
    }
  }

  // ---------- coordinate helpers (tape + cracks live in the object's local space) ----------
  function localToWorld(lx, ly) {
    const o = G.obj, c = Math.cos(o.rot), s = Math.sin(o.rot), x = lx * o.sx, y = ly * o.sy;
    return { x: o.x + x * c - y * s, y: o.y + x * s + y * c };
  }
  function worldToLocal(wx, wy) {
    const o = G.obj, c = Math.cos(o.rot), s = Math.sin(o.rot), dx = wx - o.x, dy = wy - o.y;
    return { x: (dx * c + dy * s) / o.sx, y: (-dx * s + dy * c) / o.sy };
  }
  function screenToLocal(sx, sy) {
    const V = DT.View;
    return worldToLocal((sx - V.ox) / V.scale, (sy - V.oy) / V.scale);
  }

  // ---------- level flow ----------
  // Bump shake / slide / sway / hop / float / spin for later stages (and endless loops).
  function scaleMotion(L, m) {
    if (m === 1) return;
    if (L.shake) L.shake *= m;
    if (L.spin) L.spin *= m;
    if (L.move) L.move = { amp: L.move.amp * m, speed: L.move.speed * m };
    if (L.sway) L.sway = { amp: L.sway.amp * m, speed: L.sway.speed * m };
    if (L.bounce) L.bounce = { h: L.bounce.h * m, speed: L.bounce.speed * m };
    if (L.float) L.float = { h: L.float.h * m, speed: L.float.speed * m };
  }

  function levelDef() {
    const src = G.custom || DT.LEVELS[G.levelIndex];
    const L = { ...src }, stage = src.stage || 0;
    const loop = 1 + G.loop * 0.35;
    const stageMotion = 1 + stage * (DT.RAMP.motionPerStage || 0);
    if (L.cracks) {
      L.cracks += G.loop * 2;
      L.every /= loop * (1 + stage * (DT.RAMP.perStage || 0) * 0.35);
      L.drain *= loop;
      L.maxOpen += G.loop;
    }
    if (L.binds) {
      L.binds += G.loop * 2;
      L.splitSpeed = (L.splitSpeed || 0) * loop * stageMotion;
    }
    scaleMotion(L, loop * stageMotion);
    return L;
  }

  // story: open with the stage's story (a run or a new stage starts here), not just the job's own intro.
  function startLevel(story = false) {
    const L = (G.L = levelDef());
    G.sprite = DT.buildSprite(L.image || L.emoji, L.size);
    G.spriteFixed = L.fixedEmoji ? DT.buildSprite(L.fixedEmoji, L.size) : null;
    Object.assign(G, {
      cracks: [], strips: [], frags: [], particles: [], popups: [], preview: null,
      healed: false, hideObject: false, integrity: 100, levelTime: 0, spawned: 0, nextSpawn: 0.6,
      levelTape: 0, levelStrips: 0, levelWaste: 0, dangerSaid: false, combo: 0, levelCombo: 0, hot: false, lastWarn: -9,
      chute: 0, wind: 0, alt: L.fall ? L.fall.from : 0,
      obj: { x: 0, y: OBJ_Y, rot: 0, sq: 0, sx: 1, sy: 1, pulse: 1 },
      puddle: { h: 0, color: L.liquid || '#4fb3ff' },
      split: L.type === 'split' ? { gap: 0, target: 0, binds: 0, need: L.binds, saw: SAW_TIME, sawMax: SAW_TIME, done: false } : null,
      state: 'intro',
    });
    Sfx.ripStop();
    Sfx.music(G.custom ? null : DT.STAGES[L.stage]?.id);
    UI().combo(0);
    UI().showIntro(L, story);
    Sfx.whoosh();
  }

  function beginPlay() {
    if (G.state !== 'intro') return;
    G.state = 'play';
    R.start({ jobNo: DT.jobLabel(G.L), name: G.L.name, noun: G.L.noun || G.L.name, review: G.L.review, word: fixedWord(G.L) });
    if (G.L.tip) popup(G.L.tip, 0, 172, { size: 28, color: '#ffe14d', life: 3.6, vy: 0, rot: 0 });
  }

  const fixedWord = (L) => (DT.STAGES[L.stage]?.heal ? tr('HEALED!') : tr('FIXED!'));

  function newGame(start = 0) {
    Object.assign(G, { custom: null, score: 0, lives: 3, levelIndex: start, startIndex: start, loop: 0, stageFlawless: false, stats: freshStats() });
    R.clear();
    startLevel(true);
  }

  // A job from the Job Builder: played on its own, saves no stars, and every try starts fresh with tape to spare.
  function playCustom(L) {
    Object.assign(G, { custom: L, score: 0, lives: 3, levelIndex: -1, startIndex: -1, loop: 0, stageFlawless: false, stats: freshStats() });
    R.clear();
    startLevel();
  }

  function retry() {
    if (G.custom) playCustom(G.custom);
    else startLevel();
  }

  function nextLevel() {
    if (G.levelIndex + 1 >= DT.LEVELS.length) {
      G.state = 'end';
      Sfx.airhorn();
      UI().showEnd(true);
      return;
    }
    G.levelIndex++;
    const newStage = DT.LEVELS[G.levelIndex].no === 1;
    if (newStage) G.lives = 3;
    startLevel(newStage);
  }

  function endless() {
    G.loop++;
    G.levelIndex = 0;
    G.lives = 3;
    T.unlock('endless');
    startLevel(true);
  }

  function gameOver() {
    G.state = 'end';
    Sfx.trombone();
    T.unlock('wah');
    UI().showEnd(false);
  }

  function levelComplete() {
    if (G.state !== 'play') return;
    G.state = 'fixed';
    G.preview = null;
    Sfx.ripStop();
    UI().combo(0);
    G.stats.jobs++;
    G.healed = !!G.spriteFixed;
    const L = G.L;
    // Par is one strip per crack (per gap strip on the boat). Every extra strip costs a star; big jobs get a little slack.
    const par = L.type === 'split' ? L.binds : L.cracks;
    const extra = Math.max(0, G.levelStrips - par);
    const stars = Math.max(1, 5 - Math.ceil(extra / Math.max(1, Math.round(par / 4))));
    const tapeBonus = 100 * Math.max(0, par - extra);
    const integrityBonus = Math.round(G.integrity) * 5;
    G.score += tapeBonus + integrityBonus;
    if (!extra) G.stats.perfect++;
    R.success({ stars, gained: tapeBonus + integrityBonus, score: G.score, rank: DT.rankFor(G.score) });
    if (G.custom) {
      T.unlock('diy');
      if (L.photo) T.unlock('selfie');
    } else {
      const beforeStars = U.stars(G.levelIndex);
      U.recordStars(G.levelIndex, stars);
      T.unlock(L.key);
      // Stage trophy (and its tape/background rewards): best-ever ★★★★★ on every job in the stage.
      if (U.stagePerfect(L.stage)) T.unlock(`stage_${DT.STAGES[L.stage].id}`);
      // Replayed a job for ★★★★★: announce ★-gated tapes/backgrounds (first clear is covered by the trophy pop).
      if (beforeStars > 0) {
        const gained = U.cosmeticsBetween(L.key, beforeStars, stars);
        if (gained.length) setTimeout(() => UI().toast(tr('🎨 Unlocked: {list}', { list: gained.join(' + ') })), 1400);
      }
      // Perfectionist: ★★★★★ on every job of a stage, played in one run from its first job.
      G.stageFlawless = (L.no === 1 || G.stageFlawless) && !extra;
      if (G.stageFlawless && L.no === DT.STAGES[L.stage].jobs.length) T.unlock('perfect_run');
    }
    if (!extra) T.unlock('five_star');
    if (G.integrity < 5) T.unlock('fine');
    if (G.levelStrips >= par * 3) T.unlock('overkill');
    if (G.score >= 30000) T.unlock('deity');
    if (new Date().getHours() < 5) T.unlock('night');
    Sfx.win();
    if (L.fall) {
      Sfx.whoosh();
      for (const p of G.popups) if (p.y < -120) p.age = Math.max(p.age, p.life * 0.72); // fade out of the chute's way
    }
    G.obj.sq = 0.12;
    popup(fixedWord(L), 0, L.fall ? 150 : -190, { size: 72, color: '#9dff6a', life: 1.6 });
    if (DT.STAGES[L.stage]?.heal) emojiBurst(G.obj.x, G.obj.y - 30, ['💚', '💖', '❤️', '🩹', '✨']);
    const colors = ['#ff3df2', '#3dff6e', '#3dd5ff', '#fff23d', '#ff8a3d'];
    [...C.doge].sort(() => Math.random() - 0.5).slice(0, 4).forEach((t, i) => {
      popup(t, (i % 2 ? 1 : -1) * rand(150, 290), rand(-170, 110), { size: rand(26, 38), color: pick(colors), comic: true, life: 2.4, vy: -8 });
    });
    setTimeout(() => {
      if (G.state !== 'fixed') return;
      UI().showFixed(L.review, [
        [tr('Strips used / needed'), `${G.levelStrips} / ${par}${extra ? '' : ` ${tr('PERFECT!')}`}  (+${num(tapeBonus)})`],
        [tr('Best combo'), G.levelCombo ? `x${G.levelCombo}` : tr('none 💀')],
        [tr('Integrity left'), `${Math.round(G.integrity)}%  (+${num(integrityBonus)})`],
        [tr('Total score'), num(G.score)],
      ], stars, extra);
    }, 1300);
  }

  function breakObject() {
    if (G.state !== 'play') return;
    G.state = 'broken';
    G.preview = null;
    Sfx.ripStop();
    if (!G.custom) G.lives--;
    G.stats.broken++;
    G.combo = 0;
    UI().combo(0);
    T.unlock('skill');
    if (G.levelIndex === 0) T.unlock('howeven');
    if (G.levelIndex === DT.LEVELS.length - 1) T.unlock('lava');
    Sfx.boom();
    G.shake = 26;
    const sp = G.sprite, fw = sp.w / 3, fh = sp.h / 3;
    G.frags = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const lx = -sp.w / 2 + fw * (i + 0.5), ly = -sp.h / 2 + fh * (j + 0.5), w = localToWorld(lx, ly);
        G.frags.push({ lx, ly, fw, fh, x: w.x, y: w.y, rot: G.obj.rot, vx: lx * 2.5 + rand(-120, 120), vy: ly * 1.5 - rand(250, 450), vr: rand(-7, 7) });
      }
    }
    G.hideObject = true;
    popup(pick(C.fail), 0, -160, { size: 66, color: '#ff4d4d', life: 2 });
    emojiBurst(G.obj.x, G.obj.y, ['💥', '💨', '🔩', '⚙️', '🧻']);
    setTimeout(() => {
      if (G.state !== 'broken') return;
      if (G.lives <= 0) gameOver();
      else UI().showBroken(pick(C.failSub));
    }, 1500);
  }

  // ---------- per-frame update ----------
  function animateObject(dt) {
    if (G.L.fall) freeFall(dt);
    const shake = G.state === 'play' && G.integrity < 35 ? (35 - G.integrity) / 7 : 0;
    pose(G.L, G.obj, G.time, dt, { chute: G.chute, healed: G.healed, shake });
  }

  // Where a job's motion puts its object at time t (the Job Builder's preview moves with this too).
  // chute: how far the free-fall chute is open, 0..1. shake: jitter on top of the job's own.
  function pose(L, o, t, dt, { chute = 0, healed = false, shake = 0 } = {}) {
    if (L.fall) {
      // sways like a skydiver until the chute opens
      const calm = 1 - chute;
      o.x = Math.sin(t * 0.8) * 34 * calm;
      o.y = OBJ_Y - 12 - 10 * chute + Math.sin(t * 2.3) * 8 * calm;
      o.rot = Math.sin(t * 1.4) * 0.2 * calm + Math.sin(t * 1.1) * 0.04 * chute;
    } else {
      o.x = L.move ? Math.sin(t * L.move.speed) * L.move.amp : 0;
      o.y = OBJ_Y + Math.sin(t * 2) * 4;
      if (L.spin) o.rot += L.spin * dt;
      if (L.sway) o.rot = Math.sin(t * L.sway.speed) * L.sway.amp;
      if (L.bounce) hop(o, t, L.bounce);
      if (L.float) {
        o.y = OBJ_Y - 12 + Math.sin(t * L.float.speed) * L.float.h;
        if (!L.sway && !L.spin) o.rot = Math.sin(t * L.float.speed * 0.6) * 0.07;
      }
    }
    shake += L.shake || 0;
    if (shake) { o.x += rand(-shake, shake); o.y += rand(-shake, shake); }
    o.sq *= Math.pow(0.0005, dt);
    o.pulse = L.pulse && !healed ? 1 + Math.max(0, Math.sin(t * 7)) * 0.04 : 1;
    o.sx = o.pulse * (1 + o.sq);
    o.sy = o.pulse * (1 - o.sq);
  }

  // Hops along the bench and squashes on every landing.
  function hop(o, t, B) {
    const ph = (t * B.speed) % Math.PI;
    if (ph < o.hop) o.sq = Math.max(o.sq, 0.14);
    o.hop = ph;
    o.y = OBJ_Y - Math.sin(ph) * B.h;
  }

  // The altimeter winds down with every sealed crack (or strip across the gap).
  // Once fixed, the chute opens and the air streaks slow to a drift.
  function freeFall(dt) {
    const F = G.L.fall;
    if (G.state === 'fixed') G.chute = Math.min(1, G.chute + dt * 2.2);
    const total = G.split ? G.split.need : G.L.cracks;
    const sealed = G.split ? G.split.binds : Math.min(total, G.cracks.filter((c) => c.fixed).length);
    const goal = G.state === 'fixed' ? F.chute : F.from - ((F.from - F.chute) * sealed) / total;
    G.alt += (goal - G.alt) * Math.min(1, dt * 2.5);
    G.wind += dt * (1 - 0.85 * G.chute);
  }

  function spawnCrack() {
    G.spawned++;
    const c = DT.makeCrack(G.sprite, G.strips, G.L.len);
    if (!c) return false;
    c.bornAt = G.levelTime;
    G.cracks.push(c);
    const mid = c.pts[Math.floor(c.pts.length / 2)], w = localToWorld(mid.x, mid.y);
    if (DT.coverFrac(c) >= 0.88) {
      c.fixed = true;
      c.grow = 1;
      G.stats.fixed++;
      popup(pick(C.pretaped), w.x, w.y - 30, { size: 34, color: '#ff9cf5' });
      addScore(150, w.x, w.y + 10);
      Sfx.ding(4);
      T.unlock('pretaped');
      return false;
    }
    Sfx.crack();
    G.shake = Math.max(G.shake, 7);
    G.obj.sq = 0.05;
    for (let i = 0; i < 7; i++) {
      G.particles.push({ kind: 'chip', x: w.x, y: w.y, vx: rand(-170, 170), vy: rand(-280, -60), g: 900, life: 1.3, age: 0, size: rand(3, 7), color: pick(['#222', '#333', '#555']), rot: rand(0, 6), vr: rand(-10, 10) });
    }
    return true;
  }

  function leak(c, dt, rate) {
    if (Math.random() > dt * 24 * rate) return;
    let i = -1;
    for (let k = 0; k < 5 && i < 0; k++) {
      const j = Math.floor(Math.random() * c.samples.length);
      if (!c.covered[j]) i = j;
    }
    if (i < 0) return;
    const p = c.samples[i], w = localToWorld(p.x, p.y);
    const a = c.pts[0], b = c.pts[c.pts.length - 1], len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
    const cr = Math.cos(G.obj.rot), sr = Math.sin(G.obj.rot);
    let wx = nx * cr - ny * sr, wy = nx * sr + ny * cr;
    if (wx * (w.x - G.obj.x) + wy * (w.y - G.obj.y) < 0) { wx = -wx; wy = -wy; }
    const sp = rand(120, 240);
    if (G.L.bubbles) {
      G.particles.push({ kind: 'bubble', x: w.x, y: w.y, vx: wx * sp * 0.6, vy: wy * sp * 0.6, g: -260, drag: 0.15, life: rand(0.9, 1.5), age: 0, size: rand(3, 6), color: G.L.gas });
      return;
    }
    if (G.L.gas) {
      G.particles.push({ kind: 'puff', x: w.x, y: w.y, vx: wx * sp * 1.3, vy: wy * sp * 1.3, g: -30, drag: 0.03, life: rand(0.5, 0.9), age: 0, size: rand(3, 6), color: G.L.gas });
      return;
    }
    G.particles.push({ kind: 'drop', x: w.x, y: w.y, vx: wx * sp + rand(-30, 30), vy: wy * sp - rand(40, 120), g: 700, life: 3, age: 0, size: rand(3, 6), color: G.L.liquid });
  }

  function warnSpreading(c) {
    if (G.levelTime - G.lastWarn < 0.8) return;
    G.lastWarn = G.levelTime;
    const m = c.pts[Math.floor(c.pts.length / 2)], w = localToWorld(m.x, m.y);
    popup(pick(C.spreading), w.x, w.y - 40, { size: 30, color: '#ff8a3d' });
    Sfx.alarm();
    G.shake = Math.max(G.shake, 6);
  }

  function updateCracks(dt) {
    const L = G.L, R = DT.rampFor(L.stage);
    let open = 0, drain = 0, oldest = 0;
    for (const c of G.cracks) {
      if (c.grow < 1) c.grow = Math.min(1, c.grow + dt * 4);
      if (c.fixed) continue;
      open++;
      const age = G.levelTime - c.bornAt, rate = Math.min(R.max, R.start + R.perSec * age);
      drain += rate;
      oldest = Math.max(oldest, age);
      if (age >= 5) T.unlock('afk');
      c.heat = Math.max(0, Math.min(1, (rate - 1) / 3));
      c.phase += dt * (8 + 14 * c.heat);
      if (!c.warned && age >= R.warnAfter) { c.warned = true; warnSpreading(c); }
      if (L.type === 'leak' && c.grow >= 1) leak(c, dt, Math.min(rate, 3));
    }
    G.hot = oldest >= R.warnAfter;
    if (G.spawned < L.cracks) {
      if (open === 0) G.nextSpawn = Math.min(G.nextSpawn, G.levelTime + 0.45);
      if (G.levelTime >= G.nextSpawn && open < L.maxOpen) {
        if (spawnCrack()) open++;
        G.nextSpawn = G.levelTime + L.every * rand(0.75, 1.25);
      }
    }
    if (open) {
      G.integrity -= L.drain * drain * dt * (L.type === 'leak' ? 1.2 : 1);
      if (G.integrity < 35 && !G.dangerSaid) {
        G.dangerSaid = true;
        popup(pick(C.danger), 0, -190, { size: 44, color: '#ff4d4d' });
      }
      if (G.integrity <= 0) { G.integrity = 0; breakObject(); }
    } else {
      G.integrity = Math.min(100, G.integrity + dt * 4);
      if (G.spawned >= L.cracks) levelComplete();
    }
  }

  function updateSplit(dt) {
    const S = G.split, L = G.L;
    if (S.saw > 0) {
      S.saw -= dt;
      if (Math.random() < dt * 25) {
        const w = localToWorld(rand(-6, 6), -G.sprite.h / 2 + (1 - Math.max(0, S.saw) / S.sawMax) * G.sprite.h);
        G.particles.push({ kind: 'dust', x: w.x, y: w.y, vx: rand(-90, 90), vy: rand(-90, 10), g: 300, life: 0.8, age: 0, size: rand(2, 4), color: L.cut.dust });
      }
      if (S.saw <= 0) {
        S.saw = 0;
        S.gap = S.target = 16;
        popup(L.cut.line, 0, -205, { size: 40, life: 2 });
        Sfx.boom();
        G.shake = 16;
      }
      return;
    }
    if (S.binds >= S.need) {
      S.gap = Math.max(0, S.gap - dt * 260);
      if (S.gap === 0 && !S.done) { S.done = true; levelComplete(); }
      return;
    }
    S.target += L.splitSpeed * (1 - (S.binds / S.need) * 0.7) * dt;
    S.gap += (S.target - S.gap) * Math.min(1, dt * 6);
    G.integrity = Math.max(0, 100 * (1 - S.gap / L.maxGap));
    if (G.integrity < 35 && !G.dangerSaid) {
      G.dangerSaid = true;
      popup(pick(C.danger), 0, -190, { size: 44, color: '#ff4d4d' });
    }
    if (S.gap >= L.maxGap) breakObject();
  }

  function updateFx(dt) {
    const midair = !!(G.L && G.L.fall); // nothing to land on: debris just falls away
    for (const p of G.particles) {
      p.age += dt;
      p.vy += (p.g || 0) * dt;
      if (p.drag) {
        const k = Math.pow(p.drag, dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.vr) p.rot += p.vr * dt;
      if (p.y >= FLOOR && !midair) {
        if (p.kind === 'drop') {
          p.age = p.life;
          if (G.puddle) G.puddle.h = Math.min(24, G.puddle.h + 0.05);
        } else if (p.kind === 'chip' || p.kind === 'emoji') {
          p.y = FLOOR;
          p.vy *= -0.35;
          p.vx *= 0.6;
        }
      }
    }
    G.particles = G.particles.filter((p) => p.age < p.life);
    if (G.particles.length > 500) G.particles.splice(0, G.particles.length - 500);
    for (const p of G.popups) { p.age += dt; p.y += p.vy * dt; }
    G.popups = G.popups.filter((p) => p.age < p.life);
    for (const f of G.frags) {
      f.vy += 1000 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.y > FLOOR - 15 && !midair) { f.y = FLOOR - 15; f.vy *= -0.35; f.vx *= 0.7; f.vr *= 0.6; }
    }
    for (const s of G.strips) if (s.pop < 1) s.pop = Math.min(1, s.pop + dt * 7);
  }

  function previewEnd(p) {
    const a = p.strip.a;
    const b = screenToLocal(G.pointer.sx, G.pointer.sy);
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    return d > MAX_LEN ? { x: a.x + (dx / d) * MAX_LEN, y: a.y + (dy / d) * MAX_LEN } : b;
  }

  function update(dt) {
    if (G.state === 'paused') return; // the clock stops too, or moving jobs would jump on resume
    G.time += dt;
    G.shake = Math.max(0, G.shake - dt * 40);
    updateFx(dt);
    if (G.state === 'intro' || G.state === 'play' || G.state === 'fixed') animateObject(dt);
    if (G.state !== 'play') return;
    G.levelTime += dt;
    if (G.preview) {
      G.preview.strip.b = previewEnd(G.preview);
      G.preview.speed *= Math.pow(0.02, dt);
      Sfx.ripUpdate(G.preview.speed);
    }
    if (G.split) updateSplit(dt);
    else updateCracks(dt);
  }

  // ---------- tape placement ----------
  // Combo = cracks fixed with ONE strip each, in a row. A strip that fixes nothing resets it.
  function bumpCombo() {
    G.combo++;
    G.levelCombo = Math.max(G.levelCombo, G.combo);
    G.stats.bestCombo = Math.max(G.stats.bestCombo, G.combo);
    if (G.combo >= 5) T.unlock('combo5');
    if (G.combo >= 9) T.unlock('combo9');
  }

  function breakCombo() {
    if (G.combo) UI().combo(0, G.combo);
    G.combo = 0;
  }

  function onFixed(fixed, mid) {
    const L = G.L;
    let clean = 0;
    T.unlock('first_fix');
    if (fixed.length >= 2) T.unlock('double');
    fixed.forEach((c, i) => {
      const oneStrip = c.hits === 1;
      if (oneStrip) { bumpCombo(); clean++; }
      G.stats.fixed++;
      const fast = G.levelTime - c.bornAt < 1.6;
      const m = c.pts[Math.floor(c.pts.length / 2)], w = localToWorld(m.x, m.y);
      addScore((oneStrip ? 100 * G.combo : 50) + (fast ? 50 : 0), w.x, w.y + 26);
      if (i === 0) {
        const caption = !oneStrip ? pick(C.sloppy) : L.captions && Math.random() < 0.6 ? pick(L.captions) : pick(C.fix);
        popup(caption, w.x, w.y - 30, { size: 40 });
        if (fast) popup(pick(C.speed), w.x + rand(-50, 50), w.y - 78, { size: 26, color: '#7cf7ff' });
      }
    });
    Sfx.ding(clean ? G.combo : 1);
    if (fixed.length >= 2) {
      addScore(150 * (fixed.length - 1));
      popup(C.multi[Math.min(fixed.length, C.multi.length - 1)], mid.x, mid.y - 100, { size: 54, color: '#ffe14d', life: 1.8 });
      Sfx.airhorn();
      UI().flashFry();
    } else if (clean && G.combo >= 5 && G.combo % 5 === 0) {
      popup(tr('{n}x COMBO!!!', { n: G.combo }), 0, -200, { size: 56, color: '#ff7af0', life: 1.8 });
      Sfx.airhorn();
      UI().flashFry();
      emojiBurst(mid.x, mid.y);
    }
    if (clean) UI().combo(G.combo);
  }

  function splitStrip(s, mid) {
    const S = G.split, half = S.gap / 2;
    const sa = s.a.x < 0 ? -1 : 1, sb = s.b.x < 0 ? -1 : 1;
    s.ha = { x: s.a.x - sa * half, y: s.a.y, side: sa };
    s.hb = { x: s.b.x - sb * half, y: s.b.y, side: sb };
    if (S.binds >= S.need) return;
    const onBoat = (h) => [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].some(([ox, oy]) => h.side * (h.x + ox) >= -2 && G.sprite.solid(h.x + ox, h.y + oy));
    if (sa === sb) { breakCombo(); return popup(pick(C.sameSide), mid.x, mid.y - 34, { size: 30, color: '#ffe14d' }); }
    if (!onBoat(s.ha) || !onBoat(s.hb)) {
      breakCombo();
      T.unlock('air');
      return popup(pick(C.air), mid.x, mid.y - 34, { size: 24, color: '#f2f2f2', comic: true });
    }
    S.binds++;
    S.target = Math.max(0, S.target - (22 + S.target * 0.3));
    bumpCombo();
    addScore(100 * G.combo, mid.x, mid.y + 30);
    popup(pick(C.bind), mid.x, mid.y - 34, { size: 38 });
    Sfx.ding(G.combo);
    UI().combo(G.combo);
    if (S.binds >= S.need) {
      popup(G.L.cut.done, 0, -205, { size: 42, color: '#ffe14d', life: 2.2 });
      Sfx.airhorn();
      UI().flashFry();
      emojiBurst(0, -40, [G.L.emoji, '💯', '🔥', '😂']);
    }
  }

  function placeStrip(a, b) {
    const s = DT.makeStrip(a, b), len = Math.hypot(b.x - a.x, b.y - a.y);
    G.strips.push(s);
    G.stats.tape += len;
    G.levelTape += len;
    G.stats.strips++;
    G.levelStrips++;
    T.addTape(len);
    if (len >= MAX_LEN - 1) T.unlock('maxstrip');
    slapTimes.push(G.time);
    while (G.time - slapTimes[0] > 3) slapTimes.shift();
    if (slapTimes.length >= 8) T.unlock('rage');
    Sfx.slap();
    G.shake = Math.max(G.shake, 5);
    G.obj.sq = -0.06;
    for (let i = 0; i < 6; i++) {
      const t = Math.random(), w = localToWorld(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      G.particles.push({ kind: 'dust', x: w.x, y: w.y, vx: rand(-40, 40), vy: rand(-60, -10), g: 0, life: 0.5, age: 0, size: rand(2, 4), color: 'rgba(255,255,255,0.6)' });
    }
    const mid = localToWorld((a.x + b.x) / 2, (a.y + b.y) / 2);
    if (G.split) return splitStrip(s, mid);
    const { fixed, touched } = DT.applyStrip(s, G.cracks);
    if (fixed.length) return onFixed(fixed, mid);
    breakCombo();
    if (touched) return popup(pick(C.partial), mid.x, mid.y - 34, { size: 28, color: '#ffe14d' });
    if (++G.levelWaste >= 5) T.unlock('decor');
    if (Math.random() < 0.5) popup(pick(C.waste), mid.x, mid.y - 30, { size: 24, color: '#f2f2f2', comic: true });
  }

  function pointerDown(sx, sy, type) {
    Object.assign(G.pointer, { sx, sy, type, inside: true });
    if (G.state !== 'play' || G.preview) return;
    if (G.split && (G.split.saw > 0 || G.split.binds >= G.split.need)) return;
    const a = screenToLocal(sx, sy);
    G.preview = { strip: DT.makeStrip(a, a), speed: 0.3, lsx: sx, lsy: sy, lt: performance.now() };
    Sfx.ripStart();
  }

  function pointerMove(sx, sy, type) {
    Object.assign(G.pointer, { sx, sy, type, inside: true });
    const p = G.preview;
    if (!p) return;
    const now = performance.now();
    const v = Math.hypot(sx - p.lsx, sy - p.lsy) / Math.max(1, now - p.lt);
    p.speed = Math.max(p.speed, Math.min(1, v / 1.2));
    p.lsx = sx;
    p.lsy = sy;
    p.lt = now;
  }

  function pointerUp() {
    const p = G.preview;
    G.preview = null;
    Sfx.ripStop();
    if (!p || G.state !== 'play') return;
    let a = p.strip.a, b = previewEnd(p);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 16) return;
    if (len < 44) {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
      a = { x: mx - ux * 22, y: my - uy * 22 };
      b = { x: mx + ux * 22, y: my + uy * 22 };
    }
    placeStrip(a, b);
  }

  function pointerCancel() {
    G.preview = null;
    Sfx.ripStop();
  }

  function pause() {
    if (G.state !== 'play') return false;
    pointerCancel();
    G.state = 'paused';
    return true;
  }

  function resume() {
    if (G.state === 'paused') G.state = 'play';
  }

  function toTitle() {
    pointerCancel();
    Object.assign(G, { state: 'title', custom: null, particles: [], popups: [], frags: [], combo: 0, shake: 0, hot: false });
    Sfx.music(null);
  }

  DT.Game = {
    update, newGame, playCustom, nextLevel, retry, endless, beginPlay, pause, resume, toTitle, pose,
    pointerDown, pointerMove, pointerUp, pointerCancel,
    isLastLevel: () => G.levelIndex + 1 >= DT.LEVELS.length,
    isStageEnd: () => DT.LEVELS[G.levelIndex + 1]?.no === 1,
  };
})();
