(function () {
  const DT = (window.DT = window.DT || {});
  const { Game, Sfx, Unlocks, rand, pick, tr, FLOOR, OBJ_Y } = DT;
  const $ = (id) => document.getElementById(id);
  const toast = (msg) => DT.UI.toast(msg);
  const TAU = Math.PI * 2;
  const SAVES = 'dt_diy', DRAFT = 'dt_diy_draft', MAX_JOBS = 12;
  const PIC_MAX = 480;     // uploads are shrunk to this many px on their longest side, so a dozen fit in localStorage
  const CUT_TOL = 52 * 52; // squared RGB distance from the background color that still counts as background

  // ---------- what you can pick ----------
  const EMOJI = ['📱', '💻', '🎮', '🎸', '📷', '⌚', '🔦', '🧸', '🚗', '🚲', '🛴', '✈️', '🚁', '⛵', '🚀', '🛸',
    '🏠', '🛋️', '🛏️', '🚽', '🪑', '🛁', '🎂', '🍕', '🍔', '🌮', '🍩', '🍉', '🥚', '🧀', '🐶', '🐱',
    '🐸', '🦆', '🦄', '🐉', '🦖', '🐙', '👟', '👑', '💎', '🎃', '☃️', '🗿', '🌍', '💩', '🤖', '👻'];

  // A motion sets the job fields the game moves things with (see levels.js); m is the speed pick.
  // off: motions that fight over the same thing (both set the tilt, or the height), so picking one drops the other.
  const HIGH = ['stratosphere', 'space', 'heaven']; // free fall from these starts above the clouds
  const MOTIONS = [
    { id: 'slide', icon: '↔️', name: 'Slide', off: ['fall'], set: (L, m) => { L.move = { amp: 120, speed: 1.4 * m }; } },
    { id: 'sway', icon: '🎐', name: 'Sway', off: ['spin', 'fall'], set: (L, m) => { L.sway = { amp: 0.16, speed: 1.8 * m }; } },
    { id: 'spin', icon: '🌀', name: 'Spin', off: ['sway', 'fall'], set: (L, m) => { L.spin = 0.7 * m; } },
    { id: 'hop', icon: '🦘', name: 'Hop', off: ['float', 'fall'], set: (L, m) => { L.bounce = { h: 40, speed: 3.4 * m }; } },
    { id: 'float', icon: '🎈', name: 'Float', off: ['hop', 'fall'], set: (L, m) => { L.float = { h: 16, speed: 1.4 * m }; } },
    { id: 'shake', icon: '📳', name: 'Shake', set: (L, m) => { L.shake = 2.5 * m; } },
    { id: 'pulse', icon: '💓', name: 'Pulse', set: (L) => { L.pulse = true; } },
    { id: 'fall', icon: '🪂', name: 'Free fall', off: ['slide', 'sway', 'spin', 'hop', 'float'],
      set: (L) => { L.fall = { from: 13000, chute: 2500, sky: HIGH.includes(L.bg) ? undefined : 'day' }; } },
  ];
  const SPEEDS = [{ icon: '🐢', name: 'Chill', m: 0.6 }, { icon: '🙂', name: 'Normal', m: 1 }, { icon: '🤪', name: 'Crazy', m: 1.6 }];
  const DAMAGE = [
    { id: 'cracks', icon: '💥', name: 'Cracks' },
    { id: 'leak', icon: '💧', name: 'Leak' },
    { id: 'air', icon: '💨', name: 'Air leak' },
    { id: 'bubbles', icon: '🤿', name: 'Bubbles' },
    { id: 'split', icon: '🪚', name: 'Cut in half' },
  ];
  const LIQUIDS = [['#4fb3ff', 'Water'], ['#f5c542', 'Juice'], ['#7dff4f', 'Slime'], ['#ff5a1f', 'Lava'], ['#6b3a1e', 'Chocolate'], ['#f4f1e8', 'Milk']];
  const GASES = [['#eef6ff', 'Air'], ['#ffd1e3', 'Bubblegum'], ['#9dff6a', 'Toxic'], ['#b98cff', 'Ghost'], ['#3a3a3a', 'Smoke']];
  const TOOLS = [
    { tool: '🪚', dust: '#e0c08a', line: 'I SAWED IT IN HALF!', done: "THAT'S A LOT OF DAMAGE!" },
    { tool: '🔪', dust: '#f2f2f2', line: 'IT CUTS THROUGH ANYTHING!', done: "BUT WAIT, THERE'S MORE!" },
    { tool: '⚡', dust: '#fff36b', line: 'KA-BOOM!', done: 'GOOD AS NEW!' },
    { tool: '✂️', dust: '#f2f2f2', line: 'SNIP SNIP!', done: 'UN-SNIPPED!' },
    { tool: '🐒', dust: '#f3e2b3', line: 'OOH OOH AAH AAH!', done: 'MONKEY BUSINESS: FIXED!' },
    { tool: '🦈', dust: '#4fb3ff', line: 'CHOMP!', done: 'SHARK REPELLENT: TAPE!' },
  ];
  // Easy plays like Home Sweet Home, Normal like The Office, Hard like the late stages; Nightmare is past the final boss.
  // split: how fast a cut-in-half job pulls apart.
  const DIFFS = [
    { icon: '😴', name: 'Easy', cracks: 4, every: 2, maxOpen: 2, drain: 4, len: [55, 100], split: 18 },
    { icon: '🙂', name: 'Normal', cracks: 5, every: 1.7, maxOpen: 3, drain: 4.1, len: [50, 95], split: 24 },
    { icon: '😤', name: 'Hard', cracks: 7, every: 1.45, maxOpen: 4, drain: 4.3, len: [50, 90], split: 30 },
    { icon: '💀', name: 'Nightmare', cracks: 9, every: 1.2, maxOpen: 5, drain: 4.8, len: [55, 100], split: 38 },
  ];
  const NAMES = ['The Thing', 'Mystery Object', 'Something Expensive', 'Exhibit A', 'Not My Fault', 'The Prototype', "Dad's Favorite", 'The Heirloom'];
  const INTROS = ['It broke. Obviously.', 'It was like this when I got here. I swear.', 'Someone sat on it. Hard.',
    'The warranty ran out 5 minutes ago.', 'Physics happened.', 'Nobody saw anything. Everybody knows it was you.',
    'It fell. Then it fell again. Then someone stepped on it.'];
  const REVIEWS = [['Good as new. Probably.', 'Me'], ["I can't even tell. Wait, yes I can.", 'The Owner'], ['Why is it sticky?', 'Everyone'],
    ['10/10 would tape again.', 'You'], ['Is that... duct tape?', 'The Insurance Guy'], ['Engineers HATE this.', 'An Engineer']];
  const { track, list } = DT.i18n;
  track([...MOTIONS, ...SPEEDS, ...DAMAGE, ...DIFFS], ['name'], 'diy');
  track([...LIQUIDS, ...GASES], [1], 'diy.color');
  track(TOOLS, ['line', 'done'], 'diy.tool');
  list(NAMES, 'diy.jobName');
  list(INTROS, 'diy.intro');
  track(REVIEWS, [0, 1], 'diy.review');

  // ---------- the job being built ----------
  // cfg is what gets saved; toLevel() turns it into a job the game can play.
  let cfg = null, pic = null, raw = null, picNo = 0;

  const bgOk = (id) => DT.BACKGROUNDS.some((b) => b.id === id && !b.auto && Unlocks.isOpen(b));
  function homeBg() {
    const b = Unlocks.background();
    return b.auto ? 'garage' : b.id;
  }

  function words() {
    const [quote, by] = pick(REVIEWS);
    return { name: pick(NAMES), intro: pick(INTROS), quote, by };
  }

  function fresh() {
    return {
      id: '', kind: 'emoji', emoji: pick(EMOJI), image: '', cutout: false, size: 300,
      motions: ['sway'], speed: 1, damage: 'cracks', liquid: LIQUIDS[0][0], gas: GASES[0][0], tool: 0,
      diff: 1, count: DIFFS[1].cracks, bg: homeBg(), ...words(),
    };
  }

  function toggled(list, id, addOnly = false) {
    if (list.includes(id)) return addOnly ? list : list.filter((x) => x !== id);
    const off = MOTIONS.find((m) => m.id === id).off || [];
    return [...list.filter((x) => !off.includes(x)), id];
  }

  function surprise() {
    const c = fresh(), loose = MOTIONS.filter((m) => m.id !== 'fall');
    c.motions = [];
    if (Math.random() < 0.15) c.motions = ['fall'];
    else for (let i = Math.floor(rand(1, 3)); i > 0; i--) c.motions = toggled(c.motions, pick(loose).id, true);
    Object.assign(c, {
      size: 260 + 10 * Math.floor(rand(0, 9)), speed: Math.floor(rand(0, 3)),
      damage: pick(DAMAGE).id, liquid: pick(LIQUIDS)[0], gas: pick(GASES)[0], tool: Math.floor(rand(0, TOOLS.length)),
      diff: Math.floor(rand(0, 3)), bg: pick(DT.BACKGROUNDS.filter((b) => bgOk(b.id))).id,
    });
    c.count = DIFFS[c.diff].cracks;
    return c;
  }

  // Saves can be from an older version or hand-edited: anything odd falls back to a default.
  function clean(c) {
    const d = fresh();
    const str = (v, max, def) => (typeof v === 'string' ? v.slice(0, max) : def);
    const int = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi ? v : def);
    const image = typeof c.image === 'string' && c.image.startsWith('data:image/') ? c.image : '';
    const out = {
      id: str(c.id, 40, ''), kind: c.kind === 'image' && image ? 'image' : 'emoji', emoji: str(c.emoji, 16, '') || d.emoji,
      image, cutout: c.cutout === true, size: int(c.size, 220, 360, d.size), motions: [],
      speed: int(c.speed, 0, SPEEDS.length - 1, d.speed), damage: DAMAGE.some((x) => x.id === c.damage) ? c.damage : d.damage,
      liquid: LIQUIDS.some(([v]) => v === c.liquid) ? c.liquid : d.liquid, gas: GASES.some(([v]) => v === c.gas) ? c.gas : d.gas,
      tool: int(c.tool, 0, TOOLS.length - 1, d.tool), diff: int(c.diff, 0, DIFFS.length - 1, d.diff),
      count: int(c.count, 3, 10, d.count), bg: bgOk(c.bg) ? c.bg : d.bg,
      name: str(c.name, 28, d.name), intro: str(c.intro, 90, d.intro), quote: str(c.quote, 70, d.quote), by: str(c.by, 24, d.by),
    };
    for (const id of Array.isArray(c.motions) ? c.motions : d.motions) {
      if (MOTIONS.some((m) => m.id === id)) out.motions = toggled(out.motions, id, true);
    }
    return out;
  }

  function toLevel(c) {
    const D = DIFFS[c.diff], leak = c.damage === 'leak' || c.damage === 'air' || c.damage === 'bubbles';
    const name = c.name.trim() || tr('Mystery Object'), photo = c.kind === 'image';
    const L = {
      key: 'diy', custom: true, name, noun: name, emoji: photo ? '🖼️' : c.emoji, image: photo ? pic : null, photo,
      size: c.size, bg: c.bg, intro: c.intro.trim() || tr('It broke. Obviously.'),
      review: tr('"{quote}" — {by}', { quote: c.quote.trim() || tr('No comment.'), by: c.by.trim() || tr('Somebody') }),
      // leaks drain 20% faster in the game, so they start a little gentler
      cracks: c.count, every: D.every, maxOpen: D.maxOpen, drain: leak ? D.drain * 0.9 : D.drain, len: D.len,
    };
    for (const id of c.motions) MOTIONS.find((m) => m.id === id).set(L, SPEEDS[c.speed].m);
    if (leak) L.type = 'leak';
    if (c.damage === 'leak') L.liquid = c.liquid;
    if (c.damage === 'air') L.gas = c.gas;
    if (c.damage === 'bubbles') Object.assign(L, { gas: '#d9f4ff', bubbles: true });
    if (c.damage === 'split') Object.assign(L, { type: 'split', binds: c.count, splitSpeed: D.split, maxGap: 170, cut: TOOLS[c.tool], tip: tr('TAPE ACROSS THE GAP!') });
    return L;
  }

  // What gets written to localStorage: a picture is only kept while the job uses it.
  const stored = (c) => JSON.stringify({ ...c, image: c.kind === 'image' ? c.image : '' });

  // Loads a job (saved, the draft or a new one) into the builder.
  function use(c) {
    cfg = clean(c && typeof c === 'object' ? c : {});
    pic = raw = null;
    picNo++;
    if (cfg.kind === 'image') {
      const img = new Image(), mine = cfg;
      img.onload = () => {
        if (cfg !== mine) return;
        raw = pic = shrink(img);
        picNo++;
        changed();
      };
      img.onerror = () => {
        if (cfg !== mine) return;
        Object.assign(cfg, { kind: 'emoji', image: '' });
        changed();
      };
      img.src = cfg.image;
    }
    changed();
  }

  // ---------- pictures ----------
  const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });

  function shrink(img) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, s = Math.min(1, PIC_MAX / Math.max(iw, ih));
    const c = canvasOf(Math.round(iw * s), Math.round(ih * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  // Makes the background see-through: a flood fill from the edges through everything close to the edges' color.
  // Returns null when that would eat (nearly) the whole picture, i.e. there was no plain background.
  function cutOut(src) {
    const w = src.width, h = src.height, c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, w, h), d = img.data, edge = [];
    for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
    let r = 0, gr = 0, b = 0, n = 0;
    for (const p of edge) {
      if (d[p * 4 + 3] < 200) continue;
      r += d[p * 4]; gr += d[p * 4 + 1]; b += d[p * 4 + 2]; n++;
    }
    if (n < edge.length * 0.3) return src; // the edges are see-through already
    r /= n; gr /= n; b /= n;
    const isBg = (p) => d[p * 4 + 3] < 40 || (d[p * 4] - r) ** 2 + (d[p * 4 + 1] - gr) ** 2 + (d[p * 4 + 2] - b) ** 2 < CUT_TOL;
    const gone = new Uint8Array(w * h), stack = [];
    const visit = (p) => { if (!gone[p] && isBg(p)) { gone[p] = 1; stack.push(p); } };
    edge.forEach(visit);
    let count = 0;
    while (stack.length) {
      const p = stack.pop(), x = p % w;
      count++;
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < w * (h - 1)) visit(p + w);
    }
    if (count > w * h * 0.94) return null;
    for (let p = 0; p < w * h; p++) {
      if (gone[p]) d[p * 4 + 3] = 0;
      else if (gone[p - 1] || gone[p + 1] || gone[p - w] || gone[p + w]) d[p * 4 + 3] >>= 1; // soften the cut
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Crops away see-through margins, so the thing itself fills the size picked.
  function trim(src) {
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] < 24) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return src;
    const c = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
    c.getContext('2d').drawImage(src, -x0, -y0);
    return c;
  }

  function encode(c) {
    const webp = c.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
  }

  // raw: the upload as it came (shrunk); pic: what the job uses (cut out, cropped).
  function processPicture() {
    if (raw) {
      let c = raw;
      if (cfg.cutout) {
        c = cutOut(raw);
        if (!c) {
          c = raw;
          cfg.cutout = false;
          toast(tr('NO PLAIN BACKGROUND TO CUT OUT 🤷'));
        }
      }
      pic = trim(c);
      cfg.image = encode(pic);
      picNo++;
    }
    changed();
  }

  function loadFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast(tr("THAT'S NOT A PICTURE 🤔"));
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (!img.naturalWidth || !img.naturalHeight) return toast(tr("COULDN'T OPEN THAT PICTURE 😵"));
      raw = shrink(img);
      cfg.kind = 'image';
      processPicture();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast(tr("COULDN'T OPEN THAT PICTURE 😵"));
    };
    img.src = url;
  }

  // ---------- live preview ----------
  const cv = $('bldCanvas'), ctx = cv.getContext('2d');
  const V = { w: 1, h: 1, dpr: 1, scale: 1, ox: 0, oy: 0 };
  let L = null, sprite = null, cracks = [], parts = [], obj = null, shapeKey = '', lookKey = '', moveKey = '';
  let t = 0, raf = 0, last = 0, bgCache = null;

  const isOpen = () => !$('screenBuilder').classList.contains('hidden');

  // After every edit: rebuild the job, and the preview's sprite, cracks and motion only when what they show changed.
  function changed() {
    L = toLevel(cfg);
    const shape = `${cfg.kind === 'image' ? `pic${picNo}` : cfg.emoji}|${cfg.size}`;
    if (shape !== shapeKey) {
      shapeKey = shape;
      sprite = DT.buildSprite(L.image || L.emoji, L.size);
    }
    const look = [shape, cfg.diff, cfg.damage, cfg.liquid, cfg.gas].join('|');
    if (look !== lookKey) {
      lookKey = look;
      cracks = [0, 1, 2].map(() => DT.makeCrack(sprite, [], L.len)).filter(Boolean);
      for (const c of cracks) Object.assign(c, { grow: 1, heat: 0.4 });
      parts = [];
    }
    const move = cfg.motions.join() + cfg.speed;
    if (move !== moveKey) {
      moveKey = move;
      obj = { x: 0, y: OBJ_Y, rot: 0, sq: 0, sx: 1, sy: 1, pulse: 1 };
    }
    sync();
  }

  function resize() {
    V.dpr = Math.min(window.devicePixelRatio || 1, 2);
    V.w = Math.max(1, cv.clientWidth);
    V.h = Math.max(1, cv.clientHeight);
    cv.width = Math.round(V.w * V.dpr);
    cv.height = Math.round(V.h * V.dpr);
    V.scale = Math.min(V.w / 680, V.h / 600);
    V.ox = V.w / 2;
    V.oy = V.h / 2;
  }

  function world(lx, ly) {
    const o = obj, c = Math.cos(o.rot), s = Math.sin(o.rot), x = lx * o.sx, y = ly * o.sy;
    return { x: o.x + x * c - y * s, y: o.y + x * s + y * c };
  }

  // Leaks spray out of the sample cracks like they do in the game.
  function leak(dt) {
    for (const c of cracks) {
      if (Math.random() > dt * 10) continue;
      const s = c.samples[Math.floor(Math.random() * c.samples.length)], w = world(s.x, s.y);
      const dx = w.x - obj.x, dy = w.y - obj.y, d = Math.hypot(dx, dy) || 1, sp = rand(120, 240), ux = dx / d, uy = dy / d;
      const p = { x: w.x, y: w.y, age: 0, size: rand(3, 6) };
      if (L.bubbles) Object.assign(p, { kind: 'bubble', vx: ux * sp * 0.6, vy: uy * sp * 0.6, g: -260, drag: 0.15, life: rand(0.9, 1.5), color: L.gas });
      else if (L.gas) Object.assign(p, { kind: 'puff', vx: ux * sp * 1.3, vy: uy * sp * 1.3, g: -30, drag: 0.03, life: rand(0.5, 0.9), color: L.gas });
      else Object.assign(p, { kind: 'drop', vx: ux * sp + rand(-30, 30), vy: uy * sp - rand(40, 120), g: 700, life: 3, color: L.liquid });
      parts.push(p);
    }
  }

  function stepParts(dt) {
    for (const p of parts) {
      p.age += dt;
      p.vy += p.g * dt;
      if (p.drag) {
        const k = Math.pow(p.drag, dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'drop' && p.y >= FLOOR && !L.fall) p.age = p.life;
    }
    parts = parts.filter((p) => p.age < p.life);
  }

  function drawParts() {
    for (const p of parts) {
      const life = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = p.kind === 'drop' ? 1 : p.kind === 'puff' ? life * 0.55 : life;
      ctx.beginPath();
      if (p.kind === 'bubble') {
        ctx.arc(p.x, p.y, p.size * (1 + p.age * 0.6), 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.arc(p.x, p.y, p.size * (p.kind === 'puff' ? 1 + p.age * 5 : 1), 0, TAU);
        ctx.fillStyle = p.color;
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawThing(gap) {
    const sp = sprite, o = obj, D = sp.D;
    const art = () => ctx.drawImage(sp.canvas, -D / 2 - sp.cx, -D / 2 - sp.cy, D, D);
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot);
    ctx.scale(o.sx, o.sy);
    if (L.type !== 'split') {
      art();
      for (const c of cracks) {
        DT.drawCrack(ctx, c, t);
        DT.drawCrackRemaining(ctx, c);
      }
    } else {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate((side * gap) / 2, 0);
        ctx.beginPath();
        ctx.rect(side < 0 ? -D : 0, -D, D, 2 * D);
        ctx.clip();
        art();
        ctx.restore();
      }
      ctx.translate(Math.sin(t * 9) * 6, -sp.h / 2 - 16);
      ctx.rotate(-0.6);
      ctx.font = `100px ${DT.EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000'; // emoji take the fill's alpha
      ctx.fillText(L.cut.tool, 0, 0);
    }
    ctx.restore();
  }

  function draw() {
    const fy = V.oy + FLOOR * V.scale, k = Math.min(1, Math.max(0.35, V.scale / 1.2));
    const bg = L.fall ? (L.fall.sky === 'day' ? DT.SKYFALL : DT.FREEFALL) : DT.BACKGROUNDS.find((b) => b.id === L.bg);
    ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    const key = `${bg.id}|${V.w}|${V.h}|${V.dpr}|${DT.i18n.lang}`;
    if (!bgCache || bgCache.key !== key) bgCache = { key, canvas: DT.paintBackground(bg, V.w, V.h, fy, V.dpr, k) };
    ctx.drawImage(bgCache.canvas, 0, 0, V.w, V.h);
    if (bg.animate) {
      ctx.save();
      bg.animate(ctx, V.w, V.h, fy, t, k);
      ctx.restore();
    }
    const s = V.dpr * V.scale, gap = L.type === 'split' ? 24 + (1 + Math.sin(t * 2.2)) * 18 : 0;
    ctx.setTransform(s, 0, 0, s, V.dpr * V.ox, V.dpr * V.oy);
    if (L.fall) DT.Render.wind(ctx, V, t);
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(obj.x, FLOOR + 4, sprite.w * 0.42 + gap / 2, 12, 0, 0, TAU);
      ctx.fill();
    }
    drawThing(gap);
    drawParts();
  }

  function frame(now) {
    if (!isOpen()) { raf = 0; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    Game.pose(L, obj, t, dt);
    for (const c of cracks) c.phase += dt * 10;
    if (L.type === 'leak') leak(dt);
    stepParts(dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  // ---------- the form ----------
  const mark = (id, on) => { for (const el of $(id).children) el.classList.toggle('on', on(el)); };
  // a field being typed in keeps its text (and caret)
  const setValue = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; };

  function sync() {
    const c = cfg, split = c.damage === 'split', colors = { leak: 'liquid', air: 'gas' }[c.damage];
    mark('bldKinds', (b) => b.dataset.kind === c.kind);
    $('bldEmojiBox').classList.toggle('hidden', c.kind !== 'emoji');
    $('bldPicBox').classList.toggle('hidden', c.kind !== 'image');
    setValue('bldEmoji', c.emoji);
    mark('bldEmojiGrid', (b) => b.textContent === c.emoji);
    $('bldUpload').textContent = c.image ? tr('📁 PICK ANOTHER') : tr('📁 PICK A PICTURE');
    $('bldCutout').checked = c.cutout;
    setValue('bldSize', c.size);
    mark('bldMotions', (b) => (b.dataset.id === 'still' ? !c.motions.length : c.motions.includes(b.dataset.id)));
    mark('bldSpeeds', (b) => Number(b.dataset.i) === c.speed);
    mark('bldDamage', (b) => b.dataset.id === c.damage);
    $('bldColors').classList.toggle('hidden', !colors);
    for (const s of $('bldColors').children) {
      s.classList.toggle('hidden', s.dataset.set !== colors);
      s.classList.toggle('on', s.dataset.c === c[s.dataset.set]);
    }
    $('bldTools').classList.toggle('hidden', !split);
    mark('bldTools', (b) => Number(b.dataset.i) === c.tool);
    mark('bldDiffs', (b) => Number(b.dataset.i) === c.diff);
    $('bldCountName').textContent = split ? tr('STRIPS NEEDED') : tr('CRACKS');
    setValue('bldCount', c.count);
    $('bldCountNo').textContent = c.count;
    $('bldPlaceNote').classList.toggle('hidden', !c.motions.includes('fall'));
    mark('bldBgs', (b) => b.dataset.id === c.bg);
    setValue('bldName', c.name);
    setValue('bldIntro', c.intro);
    setValue('bldQuote', c.quote);
    setValue('bldBy', c.by);
    $('bldTag').textContent = L.name;
    mark('bldMine', (tile) => tile.dataset.id === c.id);
  }

  function build() {
    const chip = (attrs, label) => `<button class="bld-chip" ${attrs}>${label}</button>`;
    $('bldEmojiGrid').innerHTML = EMOJI.map((e) => `<button>${e}</button>`).join('');
    $('bldMotions').innerHTML = chip('data-id="still"', tr('🗿 Still')) + MOTIONS.map((m) => chip(`data-id="${m.id}"`, `${m.icon} ${m.name}`)).join('');
    $('bldSpeeds').innerHTML = SPEEDS.map((s, i) => chip(`data-i="${i}"`, `${s.icon} ${s.name}`)).join('');
    $('bldDamage').innerHTML = DAMAGE.map((d) => chip(`data-id="${d.id}"`, `${d.icon} ${d.name}`)).join('');
    $('bldColors').innerHTML = [['liquid', LIQUIDS], ['gas', GASES]].map(([set, list]) => list.map(([c, name]) =>
      `<button class="bld-swatch" data-set="${set}" data-c="${c}" style="--c:${c}" title="${name}" aria-label="${name}"></button>`).join('')).join('');
    $('bldTools').innerHTML = TOOLS.map((x, i) => chip(`data-i="${i}" title="${x.line}"`, x.tool)).join('');
    $('bldDiffs').innerHTML = DIFFS.map((d, i) => chip(`data-i="${i}"`, `${d.icon} ${d.name}`)).join('');
  }

  // Locked places are shown too, so you can see what playing the stages unlocks.
  function renderBgs() {
    $('bldBgs').innerHTML = DT.BACKGROUNDS.filter((b) => !b.auto).map((b) => {
      const open = Unlocks.isOpen(b);
      return `<button class="bld-bg${open ? '' : ' locked'}" data-id="${b.id}" title="${open ? b.name : `🔒 ${Unlocks.needText(b)}`}">`
        + `<img src="${DT.UI.preview('bg', b)}" alt=""><span>${open ? '' : '🔒 '}${b.name}</span></button>`;
    }).join('');
  }

  // ---------- my jobs ----------
  function saved() {
    try {
      const list = JSON.parse(DT.store.get(SAVES));
      return Array.isArray(list) ? list.filter((j) => j && typeof j === 'object' && typeof j.id === 'string') : [];
    } catch {
      return [];
    }
  }

  // Built from DOM nodes, not HTML: names are whatever people typed.
  function renderMine() {
    const list = saved(), row = $('bldMine');
    $('bldMineBox').classList.toggle('hidden', !list.length);
    row.textContent = '';
    for (const j of list) {
      const tile = document.createElement('div'), load = document.createElement('button'), del = document.createElement('button');
      const face = document.createElement(j.kind === 'image' && j.image ? 'img' : 'span'), name = document.createElement('span');
      tile.className = 'bld-saved';
      tile.dataset.id = j.id;
      load.className = 'bj-load';
      load.title = tr('Load this job');
      face.className = 'bj-face';
      if (face.tagName === 'IMG') { face.src = j.image; face.alt = ''; } else face.textContent = j.emoji;
      name.className = 'bj-name';
      name.textContent = j.name || tr('Mystery Object');
      del.className = 'bj-del';
      del.title = tr('Delete this job');
      del.textContent = '✖';
      load.append(face, name);
      tile.append(load, del);
      row.append(tile);
    }
    if (cfg) mark('bldMine', (tile) => tile.dataset.id === cfg.id);
  }

  function save() {
    if (cfg.kind === 'image' && !pic) return toast(tr('PICK A PICTURE FIRST 🖼️'));
    const list = saved(), id = cfg.id || `j${Date.now().toString(36)}`, at = list.findIndex((j) => j.id === id);
    if (at < 0 && list.length >= MAX_JOBS) return toast(tr('{n} JOBS MAX. DELETE ONE FIRST 🗑️', { n: MAX_JOBS }));
    const job = JSON.parse(stored({ ...cfg, id }));
    if (at < 0) list.unshift(job);
    else list[at] = job;
    if (!DT.store.set(SAVES, JSON.stringify(list))) return toast(tr('NO ROOM LEFT. DELETE A JOB FIRST 🗑️'));
    cfg.id = id;
    toast(at < 0 ? tr('JOB SAVED! 💾') : tr('JOB UPDATED! 💾'));
    renderMine();
  }

  // Delete takes two taps: the first one asks.
  $('bldMine').addEventListener('click', (e) => {
    const b = e.target.closest('button'), tile = b && b.closest('.bld-saved');
    if (!tile) return;
    tap(b);
    const list = saved(), job = list.find((j) => j.id === tile.dataset.id);
    if (!job) return renderMine();
    if (b.classList.contains('bj-load')) return use(job);
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      b.textContent = tr('SURE?');
      setTimeout(() => { b.classList.remove('armed'); b.textContent = '✖'; }, 2500);
      return;
    }
    DT.store.set(SAVES, JSON.stringify(list.filter((j) => j !== job)));
    if (cfg.id === job.id) cfg.id = '';
    toast(tr('JOB DELETED 🗑️'));
    renderMine();
  });

  // ---------- open, close, play ----------
  const saveDraft = () => { if (cfg) DT.store.set(DRAFT, stored(cfg)); };

  function open() {
    build(); // every time: the language may have changed since
    renderBgs();
    renderMine();
    if (!cfg) {
      let draft = null;
      try { draft = JSON.parse(DT.store.get(DRAFT)); } catch { draft = null; }
      use(draft || fresh());
    }
    DT.UI.show('screenBuilder');
    resize();
    changed();
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function close() {
    saveDraft();
    DT.UI.show('screenTitle');
  }

  function play() {
    if (cfg.kind === 'image' && !pic) return toast(tr('PICK A PICTURE FIRST 🖼️'));
    saveDraft();
    Game.playCustom(toLevel(cfg));
  }

  // ---------- input ----------
  function tap(b) {
    b.blur();
    Sfx.init();
    Sfx.boing();
  }

  // Every pick in the form is a button in one of these rows.
  const ROWS = {
    bldKinds(b) {
      cfg.kind = b.dataset.kind;
      if (cfg.kind === 'image' && !pic) $('bldFile').click();
    },
    bldEmojiGrid(b) { cfg.emoji = b.textContent; },
    bldMotions(b) { cfg.motions = b.dataset.id === 'still' ? [] : toggled(cfg.motions, b.dataset.id); },
    bldSpeeds(b) { cfg.speed = Number(b.dataset.i); },
    bldDamage(b) { cfg.damage = b.dataset.id; },
    bldColors(b) { cfg[b.dataset.set] = b.dataset.c; },
    bldTools(b) { cfg.tool = Number(b.dataset.i); },
    bldDiffs(b) {
      cfg.diff = Number(b.dataset.i);
      cfg.count = DIFFS[cfg.diff].cracks;
    },
    bldBgs(b) {
      const bg = DT.BACKGROUNDS.find((x) => x.id === b.dataset.id);
      if (Unlocks.isOpen(bg)) cfg.bg = bg.id;
      else toast(`🔒 ${Unlocks.needText(bg)}`);
    },
  };
  for (const [id, pickIt] of Object.entries(ROWS)) {
    $(id).addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      tap(b);
      pickIt(b);
      changed();
    });
  }

  const onTap = (id, fn) => $(id).addEventListener('click', (e) => { tap(e.currentTarget); fn(); });
  onTap('bldUpload', () => $('bldFile').click());
  onTap('bldDice', () => { Object.assign(cfg, words()); changed(); });
  onTap('btnBuildPlay', play);
  // save comes back soon — the button is commented out in index.html
  // onTap('btnBuildSave', save);
  onTap('btnBuildRandom', () => use(surprise()));
  onTap('btnBuildBack', close);

  // The last thing typed or pasted wins, kept whole even when it's several code points (👍🏽, 👨‍🚀).
  const graphemes = window.Intl && Intl.Segmenter ? new Intl.Segmenter() : null;
  function lastGlyph(s) {
    const all = graphemes ? Array.from(graphemes.segment(s), (x) => x.segment) : Array.from(s);
    return all.filter((x) => x.trim()).pop() || '';
  }
  $('bldEmoji').addEventListener('focus', (e) => e.target.select());
  $('bldEmoji').addEventListener('input', (e) => {
    const glyph = lastGlyph(e.target.value);
    if (!glyph) return;
    cfg.emoji = glyph;
    changed();
  });
  $('bldEmoji').addEventListener('change', (e) => { e.target.value = cfg.emoji; });
  for (const [id, key] of [['bldName', 'name'], ['bldIntro', 'intro'], ['bldQuote', 'quote'], ['bldBy', 'by']]) {
    $(id).addEventListener('input', (e) => { cfg[key] = e.target.value; changed(); });
  }
  $('bldSize').addEventListener('input', (e) => { cfg.size = Number(e.target.value); changed(); });
  $('bldCount').addEventListener('input', (e) => { cfg.count = Number(e.target.value); changed(); });
  $('bldCutout').addEventListener('change', (e) => { cfg.cutout = e.target.checked; processPicture(); });
  $('bldFile').addEventListener('change', (e) => {
    loadFile(e.target.files[0]);
    e.target.value = ''; // so picking the same file again still counts
  });

  // Pictures can also be dropped anywhere on the builder, or pasted.
  const hasFiles = (e) => Array.from((e.dataTransfer && e.dataTransfer.types) || []).includes('Files');
  let dropTimer = 0;
  window.addEventListener('dragover', (e) => {
    if (!isOpen() || !hasFiles(e)) return;
    e.preventDefault();
    $('bldDrop').classList.remove('hidden');
    clearTimeout(dropTimer);
    dropTimer = setTimeout(() => $('bldDrop').classList.add('hidden'), 500); // dragover keeps firing while it's over us
  });
  window.addEventListener('drop', (e) => {
    if (!isOpen()) return;
    e.preventDefault();
    $('bldDrop').classList.add('hidden');
    loadFile(e.dataTransfer && e.dataTransfer.files[0]);
  });
  window.addEventListener('paste', (e) => {
    if (!isOpen()) return;
    const file = Array.from((e.clipboardData && e.clipboardData.files) || []).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    loadFile(file);
  });
  window.addEventListener('resize', () => { if (isOpen()) resize(); });
  window.addEventListener('pagehide', saveDraft);

  DT.Builder = { open, close };

  // builder.html sends people to index.html#builder: straight into the builder.
  if (location.hash === '#builder') open();
})();
