(function () {
  const DT = (window.DT = window.DT || {});
  const { G, Game, Sfx, Trophies, Unlocks, Reel, pick, rand, tr, trn, num, upper } = DT;
  const $ = (id) => document.getElementById(id);
  const SCREENS = ['screenTitle', 'screenIntro', 'screenFixed', 'screenStage', 'screenBroken', 'screenEnd', 'screenTrophies', 'screenPause', 'screenLevels', 'screenStyle', 'screenShare', 'screenBuilder', 'screenLang'];
  const FRY = ['😂', '👌', '💯', '🔥', '😳', '🅱️', '👀', '😤'];
  const jobNo = (L) => tr('JOB {no}', { no: DT.jobLabel(L) });

  // The language button only shows on the main menu (and its own screen).
  const show = (id) => {
    SCREENS.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    $('btnLang').classList.toggle('hidden', id !== 'screenTitle' && id !== 'screenLang');
    if (id === 'screenTitle') fitTitle();
  };
  const hud = (on) => $('hud').classList.toggle('hidden', !on);

  let toastTimer = 0;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  // ---------- reactions: a face peeking over the card + emoji raining behind it ----------
  function react(screenId, faceId, R, extra) {
    const screen = $(screenId), face = $(faceId);
    face.textContent = pick(R.faces);
    face.className = `reaction ${R.mood}`;
    screen.querySelectorAll('.rain-emoji').forEach((e) => e.remove());
    if (DT.REDUCED) return;
    const list = extra ? [...R.rain, extra] : R.rain;
    const up = R.mood === 'party' || R.mood === 'happy';
    for (let i = 0; i < R.count; i++) {
      const e = document.createElement('div');
      e.className = `rain-emoji ${up ? 'rise' : 'fall'}`;
      e.textContent = pick(list);
      e.style.left = rand(0, 94) + '%';
      e.style.fontSize = rand(26, 56) + 'px';
      e.style.animationDuration = rand(1.8, 3.2) + 's';
      e.style.animationDelay = rand(0, 1.4) + 's';
      e.style.setProperty('--r', rand(-50, 50) + 'deg');
      e.addEventListener('animationend', () => e.remove());
      screen.appendChild(e);
    }
  }

  // ---------- screens ----------
  let introTimer = 0;
  function showIntro(L, story) {
    show('screenIntro');
    hud(true);
    const S = DT.STAGES[L.stage], job = jobNo(L);
    if (S) {
      $('chapterEmoji').textContent = S.emoji;
      $('introStage').textContent = tr('STAGE {n}', { n: L.stage + 1 });
      $('introStage').style.background = S.color;
      $('chapterName').textContent = S.name;
      $('introStory').textContent = S.story;
    }
    $('introJob').textContent = `${S ? S.emoji : '🛠️'} ${job}` + (G.loop ? ` • ${tr('LOOP {n}', { n: G.loop + 1 })}` : '');
    $('introName').textContent = L.name;
    $('introText').textContent = L.intro;
    $('hudJob').textContent = job;
    $('hudName').textContent = L.name;
    // Job Builder jobs go back to the builder instead of the main menu.
    for (const id of ['btnMenuPause', 'btnMenuFixed', 'btnMenuBroken']) $(id).textContent = G.custom ? tr('🛠️ BUILDER') : tr('MAIN MENU 🏠');
    $('pauseNote').textContent = G.custom ? tr('Going back to the builder ends this try.') : tr('Main menu ends this run. Your best score is still saved.');
    introCard(story && !!S);
  }

  // A stage opens with its story on a card of its own, then the job's intro. Tapping skips ahead.
  function introCard(chapter) {
    $('screenIntro').classList.toggle('chapter', chapter);
    $('introChapter').classList.toggle('hidden', !chapter);
    $('introJobCard').classList.toggle('hidden', chapter);
    clearTimeout(introTimer);
    introTimer = chapter ? setTimeout(() => introCard(false), 3800) : setTimeout(beginPlay, 2600);
  }

  function introTap() {
    if ($('introChapter').classList.contains('hidden')) beginPlay();
    else introCard(false);
  }

  function beginPlay() {
    clearTimeout(introTimer);
    if (G.state !== 'intro') return;
    show(null);
    Game.beginPlay();
  }

  function showFixed(review, rows, stars, extra) {
    show('screenFixed');
    react('screenFixed', 'fixedFace', DT.REACTIONS.fixed[stars], G.L.fixedEmoji || G.L.emoji);
    $('fixedStamp').textContent = DT.STAGES[G.L.stage]?.heal ? tr('HEALED ✔') : tr('FIXED ✔');
    fit($('fixedStamp'));
    $('stars').innerHTML = `<span class="on">${'★'.repeat(stars)}</span><span class="off">${'★'.repeat(5 - stars)}</span>`;
    $('starNote').textContent = DT.STAR_NOTES[stars] + (extra ? ` ${trn(extra, '({n} extra strip)', '({n} extra strips)')}` : '');
    $('reviewText').textContent = review;
    $('tally').innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
    $('btnNext').textContent = G.custom ? tr('🔁 FIX IT AGAIN') : Game.isLastLevel() ? tr('CLAIM YOUR GLORY 👑') : Game.isStageEnd() ? tr('STAGE CLEAR! ➜') : tr('NEXT JOB ➜');
    $('btnShareFix').classList.toggle('hidden', !Reel.last());
  }

  // Between stages: the story's punchline, how it went, and which story is next.
  function showStageClear() {
    const s = G.L.stage, S = DT.STAGES[s], N = DT.STAGES[s + 1];
    show('screenStage');
    react('screenStage', 'stageFace', DT.REACTIONS.stage, S.emoji);
    Sfx.airhorn();
    $('stageName').textContent = `${S.emoji} ${upper(S.name)}`;
    $('stageOutro').textContent = S.outro;
    $('stageTally').innerHTML = [
      [tr('Stage stars'), `★ ${Unlocks.stageStars(s)} / ${S.jobs.length * 5}`],
      [tr('Score so far'), num(G.score)],
      [tr('Tape rolls'), tr('Back to 3 for the next stage 🧻')],
    ].map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
    $('btnNextStage').textContent = tr('NEXT: {stage} ➜', { stage: `${N.emoji} ${upper(N.name)}` });
  }

  // Some languages turn a shout into one long word (ЭМОЦИОНАЛЬНЫЙ) that can't wrap: shrink it until it fits the card.
  // Padding doesn't shrink with the text, so one step can fall a little short.
  function fit(el) {
    el.style.fontSize = '';
    for (let i = 0; i < 3 && el.scrollWidth > el.clientWidth; i++) {
      el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 0.97 * el.clientWidth / el.scrollWidth}px`;
    }
  }
  // Only measurable while the title screen shows, so show() and resizes call this too.
  function fitTitle() {
    fit(document.querySelector('.t1'));
  }

  function showBroken(sub) {
    show('screenBroken');
    react('screenBroken', 'brokenFace', G.lives <= 1 ? DT.REACTIONS.lastLife : DT.REACTIONS.broken, G.L.emoji);
    $('failTitle').textContent = pick(DT.CAPTIONS.fail);
    fit($('failTitle'));
    $('failSub').textContent = `${sub} ` + (G.custom ? tr('Unlimited tape in the Job Builder. 🧻') : trn(G.lives, '{n} tape roll left.', '{n} tape rolls left.'));
  }

  // Returns the best score from before this run. A run quit from the menu still counts.
  function saveBest() {
    const best = Number(DT.store.get('dt_best')) || 0;
    if (G.score > best) DT.store.set('dt_best', String(G.score));
    return best;
  }

  // PLAY AGAIN: a won run replays from where it started; running out of rolls restarts the stage.
  let againAt = 0;
  function showEnd(victory) {
    show('screenEnd');
    hud(false);
    react('screenEnd', 'endFace', victory ? DT.REACTIONS.win : DT.REACTIONS.lose);
    const s = G.stats, m = s.tape * 0.005;
    const best = saveBest();
    const isBest = G.score > best;
    $('endTitle').textContent = victory
      ? tr('YOU DUCT-TAPED THE ENTIRE PLANET 🌍')
      : pick([tr('YOU RAN OUT OF TAPE'), tr('WASTED'), tr("IT'S BROKEN. LIKE, FOREVER.")]);
    $('endRank').textContent = DT.rankFor(G.score);
    const rows = [
      [tr('Score'), num(G.score) + (isBest ? ` ${tr('🏆 NEW BEST!')}` : ` ${tr('(best: {n})', { n: best })}`)],
      [tr('Things fixed'), num(s.jobs)],
      [tr('Perfect jobs ★★★★★'), `${s.perfect} / ${s.jobs}`],
      [tr('Cracks taped'), num(s.fixed)],
      [tr('Tape used'), trn(Math.round(m / 0.18), '{m} m ≈ {n} banana for scale 🍌', '{m} m ≈ {n} bananas for scale 🍌', { m: num(m, 1) })],
      [tr('Best combo'), `x${s.bestCombo}`],
      [tr('Things destroyed'), num(s.broken)],
    ];
    $('endStats').innerHTML = rows.map(([k, v]) => `<li><b>${k}:</b> ${v}</li>`).join('');
    $('btnLoop').classList.toggle('hidden', !victory);
    againAt = victory ? G.startIndex : DT.STAGES[G.L.stage].start;
    $('btnAgain').textContent = victory ? tr('PLAY AGAIN') : tr('TRY {job} AGAIN', { job: jobNo(DT.LEVELS[againAt]) });
    $('btnShare').textContent = Reel.last() ? tr('📸 SHARE') : tr('COPY BRAG 📋');
  }

  function pauseGame() {
    if (!Game.pause()) return;
    $('pauseSub').textContent = pick(DT.CAPTIONS.paused);
    show('screenPause');
  }

  function resumeGame() {
    Game.resume();
    show(null);
  }

  function togglePause() {
    if (G.state === 'play') pauseGame();
    else if (G.state === 'paused') resumeGame();
  }

  // Job Builder jobs leave to the builder; their scores aren't runs, so they never count as a best score.
  function goToTitle() {
    const custom = G.custom;
    clearTimeout(introTimer);
    if (!custom) saveBest();
    Game.toTitle();
    combo(0);
    hud(false);
    G.menuStage = null;
    if (custom) return DT.Builder.open();
    updateTitle();
    show('screenTitle');
  }

  // START picks up at the first job that isn't passed yet.
  function updateTitle() {
    const i = Unlocks.continueAt(), L = DT.LEVELS[i];
    $('btnPlay').textContent = i ? tr('CONTINUE {job}', { job: `${DT.STAGES[L.stage].emoji} ${jobNo(L)}` }) : tr('START FIXING');
  }

  // ---------- HUD ----------
  let lastHud = '';
  function tick() {
    if (!G.L || $('hud').classList.contains('hidden')) return;
    const integ = Math.max(0, Math.round(G.integrity));
    const task = G.split
      ? tr('TAPE ACROSS THE GAP {done}/{need}', { done: G.split.binds, need: G.split.need })
      : tr('CRACKS FIXED {done}/{need}', { done: G.cracks.filter((c) => c.fixed).length, need: G.L.cracks });
    const playing = G.state === 'play', hot = playing && G.hot;
    const key = `${integ}|${task}|${G.score}|${G.lives}|${hot}|${playing}|${DT.i18n.lang}`;
    if (key === lastHud) return;
    lastHud = key;
    $('btnPause').classList.toggle('off', !playing);
    const fill = $('integrityFill');
    fill.style.width = integ + '%';
    fill.style.background = `hsl(${integ * 1.2}, 85%, 48%)`;
    fill.parentElement.classList.toggle('hot', hot);
    $('hudTask').textContent = task;
    $('hudScore').textContent = num(G.score);
    $('hudLives').innerHTML = [0, 1, 2].map((i) => `<span class="life${i < G.lives ? '' : ' lost'}"></span>`).join('');
  }

  // A streak stays on screen until it breaks; a broken streak of 2+ flashes "COMBO LOST".
  let comboTimer = 0;
  function combo(n, lost = 0) {
    const el = $('combo');
    clearTimeout(comboTimer);
    if (n < 2 && lost < 2) { el.classList.add('hidden'); return; }
    el.textContent = n >= 2 ? tr('x{n} COMBO', { n }) : tr('x{n} COMBO LOST', { n: lost });
    el.classList.toggle('lost', n < 2);
    el.classList.remove('hidden', 'anim');
    void el.offsetWidth;
    el.classList.add('anim');
    if (n < 2) comboTimer = setTimeout(() => el.classList.add('hidden'), 1300);
  }

  // ---------- deep fried meme mode ----------
  let fryTimer = 0;
  function flashFry() {
    const g = $('game');
    g.classList.add('flash-fry');
    clearTimeout(fryTimer);
    fryTimer = setTimeout(() => g.classList.remove('flash-fry'), 1100);
    for (let i = 0; i < 8; i++) {
      const e = document.createElement('div');
      e.className = 'fry-emoji';
      e.textContent = pick(FRY);
      e.style.left = rand(5, 88) + '%';
      e.style.top = rand(12, 78) + '%';
      e.style.fontSize = rand(36, 90) + 'px';
      e.style.setProperty('--r', rand(-30, 30) + 'deg');
      $('fryLayer').appendChild(e);
      setTimeout(() => e.remove(), 1400);
    }
  }

  // ---------- trophies ----------
  function trophyPop(t, done) {
    const el = $('trophyPop');
    $('tpIcon').textContent = t.icon;
    $('tpName').textContent = t.name;
    $('tpDesc').textContent = t.desc;
    const rewards = Unlocks.rewardsFor(t.id);
    $('tpReward').textContent = tr('🎨 Unlocked: {list}', { list: rewards.join(' + ') });
    $('tpReward').classList.toggle('hidden', !rewards.length);
    el.classList.remove('hidden', 'out');
    Sfx.trophy();
    updateTrophyButtons();
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { el.classList.add('hidden'); done(); }, 300);
    }, 2600);
  }

  let trophyFrom = 'screenTitle';
  function showTrophies(from) {
    trophyFrom = from;
    show('screenTrophies');
    $('trophyCount').textContent = tr('{n} / {total} unlocked', { n: Trophies.count(), total: Trophies.list.length });
    let group = '', html = '';
    for (const t of Trophies.list) {
      if (t.group !== group) {
        group = t.group;
        html += `<div class="trophy-group">${group}</div>`;
      }
      const got = Trophies.has(t.id), hide = t.secret && !got, prog = got ? '' : Trophies.progress(t.id);
      html += `<div class="trophy${got ? ' got' : ''}"><div class="t-icon">${hide ? '❓' : t.icon}</div>`
        + `<div class="t-text"><b>${hide ? '???' : t.name}</b><span>${hide ? tr('Secret. Do something weird.') : t.desc}</span>`
        + `${prog ? `<i>${prog}</i>` : ''}</div></div>`;
    }
    $('trophyGrid').innerHTML = html;
    $('trophyGrid').scrollTop = 0;
  }

  // ---------- stage map: all stages, then the jobs of one ----------
  let mapStage = null;
  function showLevels(stage = null) {
    mapStage = stage;
    G.menuStage = stage;
    show('screenLevels');
    const S = DT.STAGES[stage];
    $('levelsTitle').textContent = S ? `${S.emoji} ${upper(S.name)}` : tr('PICK A STAGE 🗺️');
    $('levelsSub').textContent = DT.TEST
      ? (S ? `${S.story}  ·  🧪 test mode` : '🧪 TEST MODE — pick any stage. Progress is not saved.')
      : (S ? S.story : tr('Every stage is a new story. Fix all its jobs to open the next one.'));
    $('btnLevelsBack').textContent = S ? tr('◀ ALL STAGES') : tr('BACK ➜');
    const grid = $('levelGrid');
    grid.classList.toggle('stages', !S);
    grid.innerHTML = S ? S.jobs.map((L, k) => jobTile(L, S.start + k)).join('') : DT.STAGES.map(stageTile).join('') + soonTile();
    grid.scrollTop = 0;
    if (!S) {
      const tile = grid.children[DT.LEVELS[Unlocks.continueAt()].stage];
      grid.scrollTop = tile.offsetTop - (grid.clientHeight - tile.offsetHeight) / 2;
    }
  }

  function soonTile() {
    const C = DT.COMING_SOON;
    return `<button class="level stage soon" data-soon="1"><span class="lv-emoji">${C.emoji}</span>`
      + `<span class="lv-no">${tr('STAGE {n}', { n: DT.STAGES.length + 1 })}</span><span class="lv-name">${C.name}</span><span class="lv-lock">${C.note}</span></button>`;
  }

  function stageTile(S, s) {
    const open = Unlocks.stageOpen(s), done = S.jobs.filter((_, k) => Unlocks.passed(S.start + k)).length;
    const foot = open ? `<span class="lv-prog">✔ ${done}/${S.jobs.length} · <b>★ ${Unlocks.stageStars(s)}/${S.jobs.length * 5}</b></span>`
      : `<span class="lv-lock">${tr('🔒 Clear {name} first', { name: DT.STAGES[s - 1].name })}</span>`;
    return `<button class="level stage${open ? '' : ' locked'}" data-s="${s}" style="--c:${S.color}"><span class="lv-emoji">${S.emoji}</span>`
      + `<span class="lv-no">${tr('STAGE {n}', { n: s + 1 })}</span><span class="lv-name">${S.name}</span>${foot}</button>`;
  }

  function jobTile(L, i) {
    const open = Unlocks.jobOpen(i), n = Unlocks.stars(i);
    const foot = !open ? `<span class="lv-lock">${tr('🔒 Fix {no} first', { no: DT.jobLabel(DT.LEVELS[i - 1]) })}</span>`
      : n ? `<span class="lv-stars">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span>`
      : Unlocks.passed(i) ? `<span class="lv-new">${tr('✔ FIXED')}</span>` // passed before stars were recorded
      : `<span class="lv-new">${tr('NEW!')}</span>`;
    return `<button class="level${open ? '' : ' locked'}" data-i="${i}"><span class="lv-emoji">${L.emoji}</span>`
      + `<span class="lv-no">${jobNo(L)}</span><span class="lv-name">${L.name}</span>${foot}</button>`;
  }

  function levelsBack() {
    if (mapStage !== null) return showLevels();
    G.menuStage = null;
    show('screenTitle');
  }

  $('levelGrid').addEventListener('click', (e) => {
    const tile = e.target.closest('.level');
    if (!tile) return;
    Sfx.init();
    Sfx.boing();
    if (tile.dataset.soon) return toast(DT.COMING_SOON.toast);
    if (tile.dataset.s) {
      const s = Number(tile.dataset.s);
      if (!Unlocks.stageOpen(s)) return toast(tr('🔒 CLEAR {NAME} FIRST', { NAME: upper(DT.STAGES[s - 1].name) }));
      return showLevels(s);
    }
    const i = Number(tile.dataset.i);
    if (!Unlocks.jobOpen(i)) return toast(tr('🔒 FIX {NAME} FIRST', { NAME: upper(DT.LEVELS[i - 1].name) }));
    Game.newGame(i);
  });

  // ---------- style picker ----------
  const previews = {};
  function preview(kind, item) {
    const key = `${kind}:${item.id}:${DT.i18n.lang}`;
    if (previews[key]) return previews[key];
    const W = 240, H = 140, c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (kind === 'bg') {
      const fy = H * 0.74;
      g.drawImage(DT.paintBackground(item, W, H, fy, 1, 0.45), 0, 0);
      g.save();
      if (item.animate) item.animate(g, W, H, fy, 1.3, 0.45);
      g.restore();
      if (item.decor.length) {
        g.font = `30px ${DT.EMOJI_FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(item.decor[0][0], 30, fy - 34);
        g.fillText(item.decor[3][0], W - 30, fy - 34);
      }
    } else {
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#e9dcb4');
      bg.addColorStop(1, '#c9b78a');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      DT.drawStrip(g, DT.makeStrip({ x: 20, y: 84 }, { x: 200, y: 60 }), 0.92, 1, item);
      DT.drawRoll(g, 202, 60, 24, 0.6, item);
    }
    return (previews[key] = c.toDataURL());
  }

  function renderStyle() {
    for (const kind of ['bg', 'tape']) {
      const now = Unlocks.current(kind).id;
      $(kind === 'bg' ? 'bgGrid' : 'tapeGrid').innerHTML = Unlocks.list(kind).map((it) => {
        const open = Unlocks.isOpen(it), on = it.id === now;
        const state = on ? tr('✔ IN USE') : open ? tr('TAP TO USE') : `🔒 ${Unlocks.needText(it)}`;
        return `<button class="style-item${on ? ' on' : ''}${open ? '' : ' locked'}" data-kind="${kind}" data-id="${it.id}">`
          + `<img src="${preview(kind, it)}" alt=""><span class="st-name">${it.name}</span><span class="st-state">${state}</span></button>`;
      }).join('');
    }
  }

  function showStyle() {
    show('screenStyle');
    renderStyle();
  }

  $('screenStyle').addEventListener('click', (e) => {
    const tile = e.target.closest('.style-item');
    if (!tile) return;
    const { kind, id } = tile.dataset, it = Unlocks.list(kind).find((x) => x.id === id);
    Sfx.init();
    Sfx.boing();
    if (!Unlocks.isOpen(it)) return toast(`🔒 ${Unlocks.needText(it)}`);
    Unlocks.choose(kind, id);
    renderStyle();
  });

  function updateTrophyButtons() {
    const label = tr('🏆 TROPHIES {n}/{total}', { n: Trophies.count(), total: Trophies.list.length });
    $('btnTrophies').textContent = label;
    $('btnTrophiesEnd').textContent = label;
  }

  function setFry(on) {
    $('game').classList.toggle('deepfried', on);
    $('btnFry').classList.toggle('on', on);
    DT.store.set('dt_fry', on ? '1' : '0');
    const layer = $('fryLayer');
    layer.querySelectorAll('.fry-static').forEach((e) => e.remove());
    if (!on) return;
    [['😂', '3%', '20%'], ['👌', '88%', '24%'], ['💯', '5%', '66%'], ['🔥', '86%', '64%']].forEach(([t, left, top]) => {
      const e = document.createElement('div');
      e.className = 'fry-static';
      e.textContent = t;
      e.style.left = left;
      e.style.top = top;
      layer.appendChild(e);
    });
  }

  // ---------- buttons ----------
  const updateSoundIcon = () => {
    const quiet = Sfx.isMuted() || (Sfx.sfxVol() < 0.01 && Sfx.musicVol() < 0.01);
    $('btnSound').textContent = quiet ? '🔇' : '🔊';
    $('btnMute').classList.toggle('on', Sfx.isMuted());
    $('btnMute').textContent = Sfx.isMuted() ? tr('UNMUTE (M)') : tr('MUTE ALL (M)');
  };
  const syncVolSliders = () => {
    $('volSfx').value = Math.round(Sfx.sfxVol() * 100);
    $('volMusic').value = Math.round(Sfx.musicVol() * 100);
  };
  function setVolPanel(open) {
    $('volPanel').classList.toggle('hidden', !open);
    $('btnSound').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) syncVolSliders();
  }
  function toggleMute() {
    Sfx.init();
    Sfx.setMuted(!Sfx.isMuted());
    updateSoundIcon();
    if (!Sfx.isMuted()) Sfx.boing();
    if (Sfx.isMuted()) Trophies.unlock('coward');
  }

  // ---------- sharing ----------
  // Share links can only carry text, so on computers the pic is copied (or saved) for pasting and the
  // reel is saved for uploading. Phones get the system share sheet, which hands the file to the app.
  const GAME_URL = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|\[::1\])/.test(location.hostname) ? location.href.split('#')[0] : '';
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const PASTE = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
  const TAGS = ' #DuctTapeFixesEverything #FixedIt' + (GAME_URL ? ' ' + GAME_URL : '');
  const SITES = {
    shareX: { kind: 'shot', name: 'X', url: (text) => `https://x.com/intent/tweet?text=${encodeURIComponent(text)}` },
    shareFb: { kind: 'shot', name: 'Facebook', url: () => 'https://www.facebook.com/' },
    shareTt: { kind: 'reel', name: 'TikTok', url: () => 'https://www.tiktok.com/upload' },
    shareYt: { kind: 'reel', name: 'YouTube', url: () => 'https://www.youtube.com/upload' },
  };
  let shareFrom = 'screenFixed', shareText = '';

  function fixCaption(m) {
    const line = pick(DT.CAPTIONS.share).replace('{it}', m.noun);
    const stars = '★'.repeat(m.stars) + '☆'.repeat(5 - m.stars);
    return `${upper(line.charAt(0)) + line.slice(1)} ${stars} ${tr('{n} pts in DUCT TAPE FIXES EVERYTHING™', { n: m.score })}${TAGS}`;
  }

  function runCaption() {
    const vars = { m: num(G.stats.tape * 0.005, 1), score: G.score, rank: DT.rankFor(G.score) };
    return trn(G.stats.jobs,
      'I fixed {n} thing with {m} m of duct tape and scored {score} in DUCT TAPE FIXES EVERYTHING™. Rank: {rank}',
      'I fixed {n} things with {m} m of duct tape and scored {score} in DUCT TAPE FIXES EVERYTHING™. Rank: {rank}', vars) + TAGS;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  async function copyPic(blob) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      return true;
    } catch {
      return false;
    }
  }

  function save(media) {
    const a = document.createElement('a');
    a.href = media.url;
    a.download = media.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const asFile = (media) => new File([media.blob], media.name, { type: media.blob.type });
  function canShareFile(media) {
    try { return !!(media && navigator.canShare && navigator.canShare({ files: [asFile(media)] })); } catch { return false; }
  }
  async function shareFile(media, text) {
    try {
      await navigator.share({ files: [asFile(media)], text });
      return true;
    } catch (err) {
      return err && err.name === 'AbortError'; // closing the share sheet isn't a failure
    }
  }

  function hint(msg, link) {
    const el = $('shareHint');
    el.textContent = msg;
    if (!link) return;
    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = tr('Open {site} ➜', { site: link.name });
    el.append(' ', a);
  }

  function openSite(site, msg) {
    const url = site.url(shareText), w = window.open(url, '_blank');
    if (w) { w.opener = null; hint(msg); } else hint(msg, { url, name: site.name }); // pop-up blocked: give a real link
  }

  async function shareTo(id) {
    const site = SITES[id], e = Reel.last(), media = e && e[site.kind];
    if (!media) return;
    Trophies.unlock('brag');
    if (PHONE && canShareFile(media)) {
      if (!(await shareFile(media, shareText))) hint(tr("Couldn't open the share menu. Use ⬇ SAVE, then post it from the {site} app.", { site: site.name }));
      return;
    }
    if (site.kind === 'shot') {
      if (await copyPic(media.blob)) return openSite(site, tr('Pic copied! Click into your {site} post and press {keys} to add it.', { site: site.name, keys: PASTE }));
      save(media);
      return openSite(site, tr('Pic saved to your Downloads. Add it to your {site} post from there.', { site: site.name }));
    }
    save(media);
    const copied = await copyText(shareText);
    openSite(site, copied
      ? tr('Reel saved to your Downloads and the caption is copied. Pick the video on the {site} upload page.', { site: site.name })
      : tr('Reel saved to your Downloads. Pick the video on the {site} upload page.', { site: site.name }));
  }

  function saveMedia(kind) {
    const e = Reel.last(), media = e && e[kind];
    if (!media) return;
    Trophies.unlock('brag');
    save(media);
    toast(kind === 'shot' ? tr('PIC SAVED! ⬇') : tr('REEL SAVED! ⬇'));
  }

  function setSrc(el, url) {
    if ((el.getAttribute('src') || '') === url) return false;
    if (url) el.src = url;
    else el.removeAttribute('src');
    return true;
  }

  function renderShare() {
    if ($('screenShare').classList.contains('hidden')) return;
    const e = Reel.last() || {}, vid = $('shareReel');
    setSrc($('shareShot'), e.shot ? e.shot.url : '');
    if (setSrc(vid, e.reel ? e.reel.url : '')) {
      vid.muted = true;
      if (e.reel) vid.play().catch(() => {});
      else vid.load();
    }
    $('reelWait').textContent = e.reel ? '' : e.reelPending ? tr('🎬 Making your reel…')
      : Reel.canRecord ? tr('😢 No reel this time.') : tr("😢 This browser can't record reels. Try Chrome or Edge.");
    $('reelSound').classList.toggle('hidden', !e.reel);
    $('reelSound').textContent = vid.muted ? tr('🔇 tap for sound') : tr('🔊 sound on');
    for (const id of ['shareX', 'shareFb', 'btnSaveShot']) $(id).disabled = !e.shot;
    for (const id of ['shareTt', 'shareYt', 'btnSaveReel']) $(id).disabled = !e.reel;
    $('shareMore').classList.toggle('hidden', !canShareFile(e.reel || e.shot));
  }
  Reel.onUpdate(renderShare);

  function showShare(from) {
    shareFrom = from;
    shareText = from === 'screenEnd' ? runCaption() : fixCaption(Reel.last().meta);
    $('shareCaption').textContent = shareText;
    hint('');
    show('screenShare');
    renderShare();
  }

  function closeShare() {
    $('shareReel').pause();
    show(shareFrom);
  }

  async function brag() {
    Trophies.unlock('brag');
    const text = runCaption();
    toast((await copyText(text)) ? tr('COPIED! GO BRAG. 📋') : text);
  }

  // ---------- language ----------
  function showLang() {
    show('screenLang');
    $('langGrid').innerHTML = DT.i18n.langs.map((L) => `<button class="lang-item${L.id === DT.i18n.lang ? ' on' : ''}" data-lang="${L.id}" lang="${L.locale}">`
      + `<span class="lang-name">${L.name}</span><span class="lang-code">${L.id.toUpperCase()}</span></button>`).join('');
  }

  $('langGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.lang-item');
    if (!b) return;
    Sfx.init();
    Sfx.boing();
    DT.i18n.set(b.dataset.lang);
    show('screenTitle');
  });

  const onClick = (id, fn, sound = true) => $(id).addEventListener('click', (e) => {
    e.currentTarget.blur();
    Sfx.init();
    if (sound) Sfx.boing();
    fn();
  });
  onClick('btnPlay', () => Game.newGame(Unlocks.continueAt()));
  onClick('btnNext', () => (G.custom ? Game.retry() : Game.isStageEnd() ? showStageClear() : Game.nextLevel()));
  onClick('btnNextStage', Game.nextLevel);
  onClick('btnStageMap', () => {
    const next = G.L.stage + 1;
    goToTitle();
    showLevels(next);
  });
  onClick('btnRetry', Game.retry);
  onClick('btnAgain', () => Game.newGame(againAt));
  onClick('btnLoop', Game.endless);
  onClick('btnShare', () => (Reel.last() ? showShare('screenEnd') : brag()));
  onClick('btnShareFix', () => showShare('screenFixed'));
  onClick('btnShareBack', closeShare);
  Object.keys(SITES).forEach((id) => onClick(id, () => shareTo(id)));
  onClick('btnSaveShot', () => saveMedia('shot'));
  onClick('btnSaveReel', () => saveMedia('reel'));
  onClick('shareCopy', async () => {
    Trophies.unlock('brag');
    toast((await copyText(shareText)) ? tr('CAPTION COPIED! 📋') : shareText);
  });
  onClick('shareMore', async () => {
    const e = Reel.last(), media = e && (e.reel || e.shot);
    if (!media) return;
    Trophies.unlock('brag');
    if (!(await shareFile(media, shareText))) hint(tr("Couldn't open the share menu here. Use the ⬇ SAVE buttons instead."));
  });
  $('shareReel').parentElement.addEventListener('click', () => {
    const vid = $('shareReel');
    if (!vid.getAttribute('src')) return;
    vid.muted = !vid.muted;
    if (vid.paused) vid.play().catch(() => {});
    renderShare();
  });
  onClick('btnTrophies', () => showTrophies('screenTitle'));
  onClick('btnTrophiesEnd', () => showTrophies('screenEnd'));
  onClick('btnTrophyBack', () => show(trophyFrom));
  onClick('btnLevels', showLevels);
  onClick('btnStyle', showStyle);
  onClick('btnBuilder', () => DT.Builder.open());
  onClick('btnLevelsBack', levelsBack);
  onClick('btnStyleBack', () => show('screenTitle'));
  onClick('btnLang', showLang);
  onClick('btnLangBack', () => show('screenTitle'));
  onClick('btnPause', pauseGame);
  onClick('btnResume', resumeGame);
  ['btnMenuPause', 'btnMenuFixed', 'btnMenuStage', 'btnMenuBroken', 'btnMenuEnd'].forEach((id) => onClick(id, goToTitle));
  onClick('btnSound', () => {
    Sfx.init();
    setVolPanel($('volPanel').classList.contains('hidden'));
  }, false);
  onClick('btnMute', toggleMute, false);
  const onVol = (el, set) => {
    const go = () => { Sfx.init(); set(Number(el.value) / 100); updateSoundIcon(); };
    el.addEventListener('input', go);
    el.addEventListener('change', go);
  };
  onVol($('volSfx'), Sfx.setSfxVol);
  onVol($('volMusic'), Sfx.setMusicVol);
  document.addEventListener('pointerdown', (e) => {
    if ($('volPanel').classList.contains('hidden')) return;
    if (e.target.closest('.vol-wrap')) return;
    setVolPanel(false);
  });
  onClick('btnFry', () => {
    const on = !$('game').classList.contains('deepfried');
    setFry(on);
    if (on) { Sfx.airhorn(); Trophies.unlock('fry'); }
    toast(on ? tr('DEEP FRIED 🔥🔥🔥') : tr('un-fried. boring.'));
  }, false);
  $('screenIntro').addEventListener('pointerdown', introTap);

  // ---------- input ----------
  const cv = $('canvas');
  cv.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    Sfx.init();
    try { cv.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    Game.pointerDown(e.clientX, e.clientY, e.pointerType);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => { if (e.isPrimary) Game.pointerMove(e.clientX, e.clientY, e.pointerType); });
  cv.addEventListener('pointerup', (e) => { if (e.isPrimary) Game.pointerUp(); });
  cv.addEventListener('pointercancel', () => Game.pointerCancel());
  cv.addEventListener('pointerleave', () => { G.pointer.inside = false; });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => Game.pointerCancel());

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.target.closest?.('input, textarea, select')) return; // typing a job name in the builder
    if (e.key === 'm' || e.key === 'M') toggleMute();
    const menu = ['screenTrophies', 'screenLevels', 'screenStyle', 'screenShare', 'screenBuilder', 'screenLang'].find((id) => !$(id).classList.contains('hidden'));
    if (e.key === 'Escape' && !$('volPanel').classList.contains('hidden')) { setVolPanel(false); return; }
    if (e.key === 'Escape' && menu === 'screenShare') closeShare();
    else if (e.key === 'Escape' && menu === 'screenLevels') levelsBack();
    else if (e.key === 'Escape' && menu === 'screenBuilder') DT.Builder.close();
    else if (e.key === 'Escape' && menu) show(menu === 'screenTrophies' ? trophyFrom : 'screenTitle');
    else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (G.state === 'intro') return introTap();
      const btn = document.querySelector('.screen:not(.hidden) .tape-btn:not(.alt):not(.hidden)');
      if (btn) btn.click();
    }
  });

  // ---------- boot ----------
  DT.UI = { show, preview, showIntro, showFixed, showBroken, showEnd, combo, flashFry, toast, trophyPop };
  window.addEventListener('resize', DT.Render.resize);
  window.addEventListener('resize', fitTitle);
  DT.Render.resize();
  DT.i18n.onChange(() => {
    updateTitle();
    updateTrophyButtons();
    fitTitle();
    updateSoundIcon();
    $('btnLang').title = `${tr('Language')} · ${DT.i18n.name}`;
  });
  DT.i18n.apply();
  show('screenTitle');
  hud(false);
  syncVolSliders();
  updateSoundIcon();
  setFry(DT.store.get('dt_fry') === '1');
  Sfx.music(null); // title bed (main-stream, or christmas in December) — starts on the first click

  function enterTest() {
    $('testBadge').classList.remove('hidden');
    document.title = `🧪 ${document.title}`;
    const go = DT.testStart();
    if (go?.kind === 'job') setTimeout(() => Game.newGame(go.i), 80);
    else if (go?.kind === 'stage') setTimeout(() => showLevels(go.s), 80);
    else setTimeout(() => toast('🧪 TEST MODE — all stages open'), 200);
  }
  function leaveTest() {
    // Drop ?test (and the stage/job jump) so a failed unlock lands on the normal game.
    const url = new URL(location.href);
    url.searchParams.delete('test');
    url.searchParams.delete('stage');
    url.searchParams.delete('job');
    location.replace(url.href);
  }
  async function gateTest() {
    if (!DT.TEST_ASK) return;
    if (await DT.unlockTest(null)) return enterTest();
    for (let tries = 0; tries < 3; tries++) {
      const pw = window.prompt(tries ? 'Wrong password. Try again:' : '🧪 Test mode password:');
      if (pw == null) return leaveTest();
      if (await DT.unlockTest(pw)) return enterTest();
    }
    leaveTest();
  }
  gateTest();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    Game.update(dt);
    DT.Render.draw();
    Reel.frame();
    tick();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  $('bootFail').remove();
})();
