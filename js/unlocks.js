(function () {
  const DT = (window.DT = window.DT || {});
  const T = DT.Trophies, LV = DT.LEVELS, { tr } = DT;
  const KINDS = {
    // Not 'dt_bg': picks saved there are from before Stage Scenery existed, and everyone starts on that once.
    bg: { list: DT.BACKGROUNDS, key: 'dt_scene', reward: (name) => tr('{name} background', { name }) },
    tape: { list: DT.TAPES, key: 'dt_tape', reward: (name) => tr('{name} tape', { name }) },
  };
  const chosen = { bg: DT.store.get(KINDS.bg.key), tape: DT.store.get(KINDS.tape.key) };
  let stars = {};
  try { stars = JSON.parse(DT.store.get('dt_stars')) || {}; } catch { stars = {}; }
  // Older saves keyed stars by job position 0-11, which is what job keys job0-job11 stand for.
  const byPosition = Object.keys(stars).filter((k) => /^\d+$/.test(k));
  for (const k of byPosition) {
    stars['job' + k] = Math.max(stars['job' + k] || 0, stars[k]);
    delete stars[k];
  }
  if (byPosition.length) DT.store.set('dt_stars', JSON.stringify(stars));

  const isOpen = (item) => DT.TEST || !item.need || T.has(item.need);

  // A choice that is locked again (e.g. saved trophies were wiped) falls back to the free default.
  function current(kind) {
    const { list } = KINDS[kind], item = list.find((i) => i.id === chosen[kind]);
    return item && isOpen(item) ? item : list[0];
  }

  function choose(kind, id) {
    chosen[kind] = id;
    DT.store.set(KINDS[kind].key, id);
  }

  function needText(item) {
    const job = LV.findIndex((L) => L.key === item.need);
    if (job >= 0) return tr('Pass job {no}: {name}', { no: DT.jobLabel(LV[job]), name: LV[job].name });
    const s = DT.STAGES.findIndex((S) => `stage_${S.id}` === item.need);
    if (s >= 0) return tr('Clear stage {n}: {name}', { n: s + 1, name: DT.STAGES[s].name });
    const t = T.list.find((x) => x.id === item.need);
    return tr('Trophy: {trophy}', { trophy: `${t.icon} ${t.name}` });
  }

  // what a trophy unlocks, for the line under its popup
  const rewardsFor = (id) => Object.values(KINDS).flatMap(({ list, reward }) => list.filter((i) => i.need === id).map((i) => reward(i.name)));

  // Passing saves stars; jobs passed before stars were saved only have their trophy (and most jobs have no trophy).
  const passed = (i) => (stars[LV[i].key] || 0) > 0 || T.has(LV[i].key);
  // The first job is always open; passing a job opens the next one, also across stages. Test mode opens everything.
  const jobOpen = (i) => DT.TEST || i === 0 || passed(i - 1) || passed(i);
  const stageJobs = (s) => DT.STAGES[s].jobs.map((_, k) => DT.STAGES[s].start + k);
  const stageOpen = (s) => DT.TEST || stageJobs(s).some(jobOpen);
  const stageCleared = (s) => stageJobs(s).every(passed);
  const stageStars = (s) => stageJobs(s).reduce((n, i) => n + (stars[LV[i].key] || 0), 0);
  // Where START picks up: the first open job not passed yet, or the very beginning once everything is passed.
  const continueAt = () => Math.max(0, LV.findIndex((L, i) => jobOpen(i) && !passed(i)));

  function recordStars(i, n) {
    if (DT.TEST) return; // test mode must not rewrite campaign progress
    const key = LV[i].key;
    if (n <= (stars[key] || 0)) return;
    stars[key] = n;
    DT.store.set('dt_stars', JSON.stringify(stars));
  }

  DT.Unlocks = {
    list: (kind) => KINDS[kind].list, isOpen, needText, rewardsFor, current, choose,
    background: () => current('bg'), tape: () => current('tape'),
    passed, jobOpen, stageOpen, stageCleared, stageStars, continueAt, stars: (i) => stars[LV[i].key] || 0, recordStars,
  };
})();
