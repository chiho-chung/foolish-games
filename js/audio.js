(function () {
  const DT = (window.DT = window.DT || {});
  // Separate buses: SFX (boops/rips) and music (stage BGM). Saved 0..1; muted zeros the master.
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  const loadVol = (key, fallback) => {
    const v = parseFloat(DT.store.get(key));
    return Number.isFinite(v) ? clamp01(v) : fallback;
  };
  let sfxVol = loadVol('dt_sfx', 0.7);
  let musicVol = loadVol('dt_music', 0.45);
  let ctx = null, master = null, sfxBus = null, musicBus = null, comp = null, tap = null, noiseBuf = null, rip = null;
  let muted = DT.store.get('dt_muted') === '1';
  let musicEl = null, musicSrc = null, musicWanted = null, musicKey = null, musicAsked = false;
  let musicViaElement = false; // true when MediaElementSource failed and we drive <audio>.volume

  // Stage ids that have their own loop. Everyone else (and the title screen) gets main-stream.
  // Filenames with spaces stay as-is; encodeURI handles them when loading.
  const STAGE_MUSIC = {
    home: 'assets/home.mp3',
    school: 'assets/school.mp3',
    market: 'assets/supermarket.mp3',
    restaurant: 'assets/restaurant.mp3',
    safari: 'assets/safari.mp3',
    army: 'assets/military.mp3',
    space: 'assets/space travel.mp3',
    world: 'assets/final stage.mp3',
  };
  const MAIN_MUSIC = 'assets/main-stream.mp3';
  const XMAS_MUSIC = 'assets/christmas.mp3';

  // Festive takeover: all of December, plus New Year's Day.
  function isChristmas(d = new Date()) {
    const m = d.getMonth(), day = d.getDate();
    return m === 11 || (m === 0 && day === 1);
  }

  function trackFor(stageId) {
    if (isChristmas()) return { key: 'christmas', url: XMAS_MUSIC };
    if (stageId && STAGE_MUSIC[stageId]) return { key: stageId, url: STAGE_MUSIC[stageId] };
    return { key: 'main', url: MAIN_MUSIC };
  }

  function applyVolumes() {
    if (ctx) {
      const t = ctx.currentTime;
      master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.02);
      sfxBus.gain.setTargetAtTime(sfxVol, t, 0.02);
      musicBus.gain.setTargetAtTime(musicVol, t, 0.02);
    }
    if (musicEl && musicViaElement) musicEl.volume = muted ? 0 : musicVol;
    if (muted || musicVol < 0.01) {
      if (musicEl) musicEl.pause();
    } else {
      resumeMusic();
    }
  }

  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      applyVolumes();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch { ctx = null; return; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = sfxVol;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = musicVol;
    musicBus.connect(master);
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVolumes();
  }

  // The final mix as a MediaStream, so play reels get the same sound as the speakers.
  function stream() {
    if (!ctx || !ctx.createMediaStreamDestination) return null;
    if (!tap) { tap = ctx.createMediaStreamDestination(); comp.connect(tap); }
    return tap.stream;
  }

  function setMuted(m) {
    muted = m;
    DT.store.set('dt_muted', m ? '1' : '0');
    if (m) ripStop();
    applyVolumes();
  }

  function setSfxVol(v) {
    sfxVol = clamp01(v);
    DT.store.set('dt_sfx', String(sfxVol));
    applyVolumes();
  }

  function setMusicVol(v) {
    musicVol = clamp01(v);
    DT.store.set('dt_music', String(musicVol));
    applyVolumes();
  }

  // stageId: a DT.STAGES[].id, or null/undefined for the title screen / Job Builder / default bed.
  function music(stageId) {
    musicAsked = true;
    musicWanted = stageId == null ? null : stageId;
    const next = trackFor(musicWanted);
    if (!ctx) return; // wait for the first user gesture → init() → resumeMusic()
    if (musicKey === next.key && musicEl && !musicEl.paused) return;
    ensureMusicEl();
    if (musicKey !== next.key || musicEl.getAttribute('src') !== encodeURI(next.url)) {
      musicKey = next.key;
      musicEl.src = encodeURI(next.url);
      musicEl.load();
    }
    resumeMusic();
  }

  function ensureMusicEl() {
    if (musicEl || !ctx) return;
    musicEl = new Audio();
    musicEl.loop = true;
    musicEl.preload = 'auto';
    musicEl.crossOrigin = 'anonymous';
    try {
      musicSrc = ctx.createMediaElementSource(musicEl);
      musicSrc.connect(musicBus);
      musicViaElement = false;
    } catch {
      // Some browsers only allow one MediaElementSource; fall back to element volume.
      musicViaElement = true;
      musicEl.volume = muted ? 0 : musicVol;
    }
  }

  function resumeMusic() {
    if (!ctx || !musicAsked || muted || musicVol < 0.01 || document.hidden) return;
    ensureMusicEl();
    if (!musicEl) return;
    if (!musicKey) {
      const next = trackFor(musicWanted);
      musicKey = next.key;
      musicEl.src = encodeURI(next.url);
      musicEl.load();
    }
    const p = musicEl.play();
    if (p && p.catch) p.catch(() => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (!musicEl) return;
    if (document.hidden) musicEl.pause();
    else resumeMusic();
  });

  const ok = () => ctx && !muted && sfxVol >= 0.01;

  function env(g, t, peak, dur, attack = 0.004) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function noise(dur, o = {}) {
    const t = ctx.currentTime + (o.at || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.value = o.freq || 1000;
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    env(g, t, o.gain || 0.4, dur, o.attack || 0.002);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t, Math.random() * 1.4);
    src.stop(t + dur + 0.05);
    return f;
  }

  function tone(freq, dur, o = {}) {
    const t = ctx.currentTime + (o.at || 0);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur);
    const g = ctx.createGain();
    env(g, t, o.gain || 0.3, dur, o.attack || 0.005);
    osc.connect(g); g.connect(sfxBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  // Continuous "rrrrrip" while the player drags out a strip.
  function ripStart() {
    if (!ok() || rip) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.9;
    const am = ctx.createGain();
    am.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.type = 'sawtooth'; lfo.frequency.value = 40;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.5;
    lfo.connect(lfoAmt); lfoAmt.connect(am.gain);
    const vol = ctx.createGain();
    vol.gain.value = 0.0001;
    src.connect(bp); bp.connect(am); am.connect(vol); vol.connect(sfxBus);
    src.start(); lfo.start();
    rip = { src, lfo, vol, bp };
  }

  function ripUpdate(speed) {
    if (!rip) return;
    const t = ctx.currentTime, s = Math.max(0, Math.min(1, speed));
    rip.vol.gain.setTargetAtTime(0.02 + s * 0.4, t, 0.03);
    rip.lfo.frequency.setTargetAtTime(22 + s * 75, t, 0.03);
    rip.bp.frequency.setTargetAtTime(1000 + s * 2000, t, 0.05);
  }

  function ripStop() {
    if (!rip) return;
    const t = ctx.currentTime;
    rip.vol.gain.setTargetAtTime(0.0001, t, 0.02);
    rip.src.stop(t + 0.12);
    rip.lfo.stop(t + 0.12);
    rip = null;
  }

  function slap() {
    if (!ok()) return;
    noise(0.12, { type: 'lowpass', freq: 900, q: 0.7, gain: 0.7 });
    noise(0.04, { type: 'highpass', freq: 3000, gain: 0.25 });
    tone(150, 0.14, { gain: 0.6, slideTo: 55 });
  }

  function crack() {
    if (!ok()) return;
    for (let i = 0; i < 4; i++) {
      noise(0.03 + Math.random() * 0.03, { type: 'highpass', freq: 1800 + Math.random() * 2500, gain: 0.35, at: i * 0.025 + Math.random() * 0.01 });
    }
    tone(95, 0.12, { type: 'triangle', gain: 0.25, slideTo: 50 });
  }

  function ding(combo = 1) {
    if (!ok()) return;
    const f = 660 * Math.pow(2, Math.min(combo - 1, 12) / 12);
    tone(f, 0.18, { type: 'triangle', gain: 0.28 });
    tone(f * 1.5, 0.22, { gain: 0.18, at: 0.06 });
  }

  function win() {
    if (!ok()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, { type: 'square', gain: 0.1, at: i * 0.1 }));
    tone(1046.5, 0.7, { type: 'triangle', gain: 0.2, at: 0.4 });
  }

  // wah wah wah waaaah
  function trombone() {
    if (!ok()) return;
    const notes = [[233.1, 0.42], [220, 0.42], [207.7, 0.42], [196, 1.4]];
    let at = 0;
    notes.forEach(([f, d], i) => {
      const t = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.03, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 3;
      lp.frequency.setValueAtTime(400, t);
      lp.frequency.exponentialRampToValueAtTime(1600, t + 0.15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.05);
      g.gain.setValueAtTime(0.3, t + d * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      if (i === notes.length - 1) {
        const vib = ctx.createOscillator();
        vib.frequency.value = 5.5;
        const va = ctx.createGain();
        va.gain.value = 7;
        vib.connect(va); va.connect(osc.frequency);
        vib.start(t); vib.stop(t + d);
      }
      osc.connect(lp); lp.connect(g); g.connect(sfxBus);
      osc.start(t); osc.stop(t + d + 0.05);
      at += d + 0.05;
    });
  }

  // MLG air horn: BWAMP BWAMP BWAMP BWAAAAAMP
  function airhorn() {
    if (!ok()) return;
    [[0, 0.11], [0.15, 0.11], [0.3, 0.11], [0.45, 0.6]].forEach(([at, d]) => {
      const t = ctx.currentTime + at;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
      g.gain.setValueAtTime(0.11, t + d - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const pk = ctx.createBiquadFilter();
      pk.type = 'peaking'; pk.frequency.value = 1800; pk.gain.value = 9;
      pk.connect(g); g.connect(sfxBus);
      [0, 9, -11, 1200].forEach((cents) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.detune.value = cents;
        osc.frequency.setValueAtTime(430, t);
        osc.frequency.exponentialRampToValueAtTime(466, t + 0.05);
        osc.connect(pk);
        osc.start(t); osc.stop(t + d + 0.02);
      });
    });
  }

  // vine boom
  function boom() {
    if (!ok()) return;
    tone(72, 1.0, { gain: 0.9, slideTo: 36, attack: 0.004 });
    tone(144, 0.35, { type: 'triangle', gain: 0.3, slideTo: 60 });
    noise(0.4, { type: 'lowpass', freq: 380, gain: 0.5 });
  }

  function boing() { if (ok()) tone(280, 0.25, { gain: 0.25, slideTo: 900 }); }

  // achievement bling
  function trophy() {
    if (!ok()) return;
    [783.99, 987.77, 1318.5].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.22, at: i * 0.07 }));
    tone(1975.5, 0.55, { gain: 0.12, at: 0.21 });
  }

  // beep-beep: a crack has been left open too long
  function alarm() {
    if (!ok()) return;
    tone(988, 0.09, { type: 'square', gain: 0.08 });
    tone(988, 0.09, { type: 'square', gain: 0.08, at: 0.13 });
  }

  function whoosh() {
    if (!ok()) return;
    const f = noise(0.55, { type: 'bandpass', freq: 400, q: 1.2, gain: 0.22, attack: 0.18 });
    f.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.5);
  }

  DT.Sfx = {
    init, setMuted, isMuted: () => muted, stream, music, isChristmas,
    setSfxVol, setMusicVol, sfxVol: () => sfxVol, musicVol: () => musicVol,
    ripStart, ripUpdate, ripStop,
    slap, crack, ding, win, trombone, airhorn, boom, boing, whoosh, alarm, trophy,
  };
})();
