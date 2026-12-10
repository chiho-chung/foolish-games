(function () {
  const DT = (window.DT = window.DT || {});
  const HOARD_M = 150, M_PER_PX = 0.005;

  const { tr } = DT;

  // secret: name + goal stay hidden ("???") in the trophy case until unlocked.
  // diy: can be won while playing a Job Builder job. Nothing else can, or a made-up easy job would farm unlocks.
  // Stage trophies and the hoarder get their desc in the language picked (see the bottom).
  DT.TROPHIES = [
    { group: 'MILESTONES', id: 'first_fix', icon: '🩹', name: 'First Time?', desc: 'Tape your first crack.' },
    { group: 'MILESTONES', id: 'five_star', icon: '⭐', name: 'Flawless', desc: 'Get ★★★★★ on any job.' },
    { group: 'MILESTONES', id: 'combo5', icon: '🔥', name: 'On Fire', desc: 'Hit a x5 combo.' },
    { group: 'MILESTONES', id: 'combo9', icon: '⚡', name: 'ULTRA COMBO', desc: 'Hit a x9 combo.' },
    { group: 'MILESTONES', id: 'perfect_run', icon: '💎', name: 'Perfectionist', desc: '★★★★★ on every job of a stage, in one go.' },
    { group: 'MILESTONES', id: 'deity', icon: '👑', name: 'Ascended', desc: 'Score 30,000 in one game.' },
    { group: 'MILESTONES', id: 'hoarder', icon: '🧻', name: 'Tape Hoarder' },
    { group: 'MILESTONES', id: 'endless', icon: '♾️', name: 'Touch Grass? Never.', desc: 'Start Endless Mode.' },

    ...DT.STAGES.map((S) => ({ group: 'STAGES', id: `stage_${S.id}`, icon: S.trophy[0], name: S.trophy[1], stage: S })),

    { group: 'JOBS', id: 'job0', icon: '📱', name: 'Screen Protector Who?', desc: 'Fix your phone.' },
    { group: 'JOBS', id: 'job1', icon: '🪑', name: 'Grandma Approved', desc: "Fix Grandma's chair." },
    { group: 'JOBS', id: 'job5', icon: '🚽', name: 'Royal Flush', desc: "Fix the toilet. Don't ask." },
    { group: 'JOBS', id: 'job7', icon: '💖', name: 'Healing Arc', desc: 'Fix a broken heart.' },
    { group: 'JOBS', id: 'job3', icon: '🚗', name: "Don't Tell Mom", desc: "Fix Dad's car while it drives." },
    { group: 'JOBS', id: 'job4', icon: '🚤', name: "That's A Lot Of Damage", desc: 'Tape the sawed boat back together.' },
    { group: 'JOBS', id: 'job2', icon: '☕', name: 'Monday Survivor', desc: 'Fix the office coffee mug.' },
    { group: 'JOBS', id: 'job6', icon: '💻', name: 'Ship It', desc: 'Fix production on a Friday.' },
    { group: 'JOBS', id: 'job9', icon: '🌐', name: 'Turn It Off And On', desc: 'Fix the internet.' },
    { group: 'JOBS', id: 'kittinger', icon: '🪂', name: 'Highest Step In The World', desc: "Seal Kittinger's pressure suit." },
    { group: 'JOBS', id: 'job8', icon: '🚀', name: 'Houston, We Have Tape', desc: 'Fix the rocket.' },
    { group: 'JOBS', id: 'job10', icon: '🌕', name: 'Cheese Containment', desc: 'Fix the moon.' },
    { group: 'JOBS', id: 'job11', icon: '🌍', name: 'Saved The World', desc: 'Duct-tape the entire planet.' },

    { group: 'SILLY STUFF', id: 'double', icon: '✌️', name: 'Two Birds, One Tape', desc: 'Fix 2 cracks with one strip.' },
    { group: 'SILLY STUFF', id: 'pretaped', icon: '🧠', name: 'Galaxy Brain', desc: 'Tape a spot before a crack even shows up.', secret: true },
    { group: 'SILLY STUFF', id: 'air', icon: '💨', name: 'Missed The Boat', desc: 'Tape pure air on a job that got cut in half.' },
    { group: 'SILLY STUFF', id: 'decor', icon: '🎀', name: 'Decorative Tape', desc: 'Slap 5 strips that touch no crack in one job.' },
    { group: 'SILLY STUFF', id: 'overkill', icon: '🤡', name: 'More Tape = More Fixed', desc: 'Use 3x the strips a job needs.' },
    { group: 'SILLY STUFF', id: 'rage', icon: '😤', name: 'Rage Taping', desc: 'Slap 8 strips in 3 seconds.' },
    { group: 'SILLY STUFF', id: 'maxstrip', icon: '📏', name: 'Go Big Or Go Home', desc: 'Rip the longest strip possible.' },
    { group: 'SILLY STUFF', id: 'afk', icon: '🥪', name: 'Sandwich Break', desc: 'Leave a crack open for 5 seconds.' },
    { group: 'SILLY STUFF', id: 'fine', icon: '🐶', name: 'This Is Fine', desc: 'Finish a job with under 5% integrity.' },
    { group: 'SILLY STUFF', id: 'skill', icon: '💥', name: 'Skill Issue', desc: 'Break something.' },
    { group: 'SILLY STUFF', id: 'howeven', icon: '📵', name: 'How Even?', desc: "Break your phone. It's job 1-1." },
    { group: 'SILLY STUFF', id: 'lava', icon: '🌋', name: 'Oops, All Lava', desc: 'Break Planet Earth.', secret: true },
    { group: 'SILLY STUFF', id: 'wah', icon: '🎺', name: 'Wah Wah Wah', desc: 'Lose all 3 tape rolls.' },
    { group: 'SILLY STUFF', id: 'fry', icon: '🍟', name: 'Deep Fried', desc: 'Turn on deep-fry mode.', diy: true },
    { group: 'SILLY STUFF', id: 'coward', icon: '🔇', name: 'Coward', desc: 'Mute the air horn.', diy: true },
    { group: 'SILLY STUFF', id: 'brag', icon: '📋', name: 'Clout Chaser', desc: 'Share or copy your brag.', diy: true },
    { group: 'SILLY STUFF', id: 'diy', icon: '🛠️', name: 'Mad Scientist', desc: 'Build your own job in the Job Builder and fix it.', diy: true },
    { group: 'SILLY STUFF', id: 'selfie', icon: '🤳', name: 'Fix Yourself', desc: 'Fix a job made from a picture you uploaded.', diy: true },
    { group: 'SILLY STUFF', id: 'night', icon: '🌙', name: 'Night Shift', desc: 'Fix something between midnight and 5 AM.', secret: true },
  ];

  // Saved as { got: { id: unlockTime }, life: { counter: total } } so trophies survive reloads.
  const KEY = 'dt_trophies';
  const byId = Object.fromEntries(DT.TROPHIES.map((t) => [t.id, t]));
  const save = load();
  const queue = [];
  let showing = false;

  function load() {
    try {
      const s = JSON.parse(DT.store.get(KEY)) || {};
      return { got: s.got || {}, life: s.life || {} };
    } catch {
      return { got: {}, life: {} };
    }
  }
  const persist = () => DT.store.set(KEY, JSON.stringify(save));

  function unlock(id) {
    if (save.got[id] || !byId[id] || (DT.G.custom && !byId[id].diy)) return;
    save.got[id] = Date.now();
    if (!DT.TEST) persist(); // test mode: in-memory only, so the campaign stays clean
    queue.push(byId[id]);
    if (!showing) next();
  }

  // one popup at a time; the UI calls next() back when a popup has finished
  function next() {
    const t = queue.shift();
    showing = !!t;
    if (t) DT.UI.trophyPop(t, next);
  }

  function addTape(px) {
    save.life.tape = (save.life.tape || 0) + px;
    if (!DT.TEST) persist();
    if (save.life.tape * M_PER_PX >= HOARD_M) unlock('hoarder');
  }

  // lifetime progress, shown under a trophy that is still locked
  const progress = (id) => (id === 'hoarder' ? tr('{n} / {max} m so far', { n: Math.floor((save.life.tape || 0) * M_PER_PX), max: HOARD_M }) : '');

  DT.i18n.track(DT.TROPHIES, ['group', 'name', 'desc'], 'trophy');
  DT.i18n.onChange(() => {
    for (const t of DT.TROPHIES) if (t.stage) t.desc = tr('Get ★★★★★ on every job in {stage}.', { stage: `${t.stage.emoji} ${t.stage.name}` });
    byId.hoarder.desc = tr('Use {n} m of tape. In total. Over your whole life.', { n: HOARD_M });
  });

  DT.Trophies = {
    list: DT.TROPHIES, unlock, addTape, progress,
    has: (id) => !!save.got[id],
    count: () => DT.TROPHIES.filter((t) => save.got[t.id]).length,
  };
})();
