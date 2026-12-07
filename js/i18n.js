(function () {
  const DT = (window.DT = window.DT || {});

  // localStorage can throw (blocked storage, full, some built-in browsers on file://); that must never break the game.
  // set() says whether it worked, for saves big enough to fill it up (Job Builder pictures).
  DT.store = {
    get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { window.localStorage.setItem(key, value); return true; } catch { return false; } },
  };

  // The game is written in English. Each js/lang/<id>.js maps that English to its language with DT.addLang,
  // and anything a language doesn't have yet shows in English.
  const LANGS = [
    { id: 'en', name: 'English', locale: 'en-US' },
    { id: 'es', name: 'Español', locale: 'es-ES' },
    { id: 'pt', name: 'Português', locale: 'pt-BR' },
    { id: 'fr', name: 'Français', locale: 'fr-FR' },
    { id: 'de', name: 'Deutsch', locale: 'de-DE' },
    { id: 'ru', name: 'Русский', locale: 'ru-RU' },
    { id: 'zh', name: '简体中文', locale: 'zh-CN' },
    { id: 'ja', name: '日本語', locale: 'ja-JP' },
  ];
  // Meme fonts have no Chinese or Japanese letters; these come right after them (style.css has the same lists).
  const CJK = {
    zh: '"Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC"',
    ja: '"Meiryo", "Yu Gothic", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP"',
  };

  const dicts = {};
  DT.addLang = (id, words) => { dicts[id] = Object.assign(dicts[id] || {}, words); };

  const FONT = (DT.FONT = {});
  const records = [], hooks = [], missing = new Set();
  let cur = LANGS[0], plurals = null, booted = false;

  // ?lang=xx, then the player's pick, then the browser's languages.
  function first() {
    const find = (code) => {
      const c = String(code || '').toLowerCase();
      return LANGS.find((l) => c === l.id || c.startsWith(l.id + '-'));
    };
    let asked = null;
    try { asked = new URLSearchParams(location.search).get('lang'); } catch { asked = null; }
    const browser = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    return find(asked) || find(DT.store.get('dt_lang')) || browser.map(find).find(Boolean) || LANGS[0];
  }

  function use(L) {
    cur = L;
    plurals = window.Intl && Intl.PluralRules ? new Intl.PluralRules(L.locale) : null;
    document.documentElement.lang = L.locale;
    const cjk = CJK[L.id] ? `${CJK[L.id]}, ` : '';
    FONT.impact = `Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", ${cjk}sans-serif`;
    FONT.comic = `"Comic Sans MS", "Comic Neue", "Chalkboard SE", ${cjk}cursive`;
  }
  use(first());

  // Only the language in use is loaded: the first one before the game's scripts run (they need it at once),
  // others when picked.
  const file = (L) => `js/lang/${L.id}.js`;
  if (cur.id !== 'en') document.write(`<script src="${file(cur)}"><\/script>`);

  // ---------- text ----------
  const num = (n, digits) => n.toLocaleString(cur.locale, digits == null ? undefined : { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? (typeof vars[k] === 'number' ? num(vars[k]) : String(vars[k])) : m));

  // tr('JOB {no}', { no: '1-1' }): this language's version of an English text, {names} filled in (numbers the local way).
  function tr(en, vars) {
    const d = dicts[cur.id];
    let s = d && d[en];
    if (s && typeof s === 'object') s = s.other;
    if (typeof s !== 'string') {
      if (cur.id !== 'en' && en) missing.add(en);
      s = en;
    }
    return vars ? fill(s, vars) : s;
  }

  // trn(n, '{n} tape roll left.', '{n} tape rolls left.'): languages with more plural forms map the English plural
  // to { one, few, many, other } (Intl.PluralRules names); the rest give one text.
  function trn(n, one, other, vars) {
    const v = { n, ...vars }, d = dicts[cur.id], s = d && d[other];
    if (typeof s === 'string') return fill(s, v);
    if (s && typeof s === 'object') return fill(s[plurals ? plurals.select(n) : 'other'] || s.other, v);
    if (cur.id !== 'en') missing.add(other);
    return fill(n === 1 ? one : other, v);
  }

  // ---------- game data ----------
  // Data written in English (job names, trophies, captions...) is translated in place. Records keep the English, so
  // every switch starts from it. Lists change in place, because some code holds on to them.
  function track(items, keys, what = 'data') {
    for (const obj of items) {
      if (!obj) continue;
      for (const key of keys) {
        const v = obj[key];
        if (!(typeof v === 'string' ? v : Array.isArray(v))) continue;
        const r = { obj, key, what, en: Array.isArray(v) ? v.slice() : v };
        records.push(r);
        if (booted) put(r);
      }
    }
  }
  const list = (arr, what) => track([{ list: arr }], ['list'], what);

  function put(r) {
    if (!Array.isArray(r.en)) { r.obj[r.key] = tr(r.en); return; }
    const arr = r.obj[r.key];
    arr.splice(0, arr.length, ...r.en.map((s) => (s ? tr(s) : s)));
  }

  // ---------- the page ----------
  // index.html marks its text with data-i18n (the text), data-i18n-html (markup, <b> and <br> kept) and
  // data-i18n-attr="title placeholder" (those attributes).
  const pageEn = new Map();
  const squash = (s) => s.replace(/\s+/g, ' ').trim();
  function page() {
    for (const el of document.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-attr]')) {
      if (!pageEn.has(el)) {
        pageEn.set(el, {
          text: el.hasAttribute('data-i18n') ? squash(el.textContent) : '',
          html: el.hasAttribute('data-i18n-html') ? squash(el.innerHTML) : '',
          attrs: (el.dataset.i18nAttr || '').split(' ').filter(Boolean).map((a) => [a, el.getAttribute(a) || '']),
        });
      }
      const en = pageEn.get(el);
      if (en.text) el.textContent = tr(en.text);
      if (en.html) el.innerHTML = tr(en.html);
      for (const [a, v] of en.attrs) if (v) el.setAttribute(a, tr(v));
    }
    document.title = tr('DUCT TAPE FIXES EVERYTHING™');
  }

  function apply() {
    booted = true;
    records.forEach(put);
    page();
    hooks.forEach((fn) => fn());
  }

  let wanted = null;
  function set(id) {
    const L = LANGS.find((l) => l.id === id);
    if (!L) return;
    DT.store.set('dt_lang', L.id);
    wanted = L;
    const go = () => { if (wanted === L) { use(L); apply(); } };
    if (L.id === 'en' || dicts[L.id]) return go();
    const s = document.createElement('script');
    s.src = file(L);
    s.onload = s.onerror = go; // a missing file just leaves everything in English
    document.head.appendChild(s);
  }

  // For the translation tools: the English of all tracked data and of the page, with where it's used.
  function sources() {
    const nameOf = (obj) => (records.find((r) => r.obj === obj && r.key === 'name') || {}).en || '';
    const out = records.flatMap((r) => [].concat(r.en).filter(Boolean).map((en) => ({ en, what: `${r.what}.${r.key}`, of: nameOf(r.obj) })));
    for (const [el, en] of pageEn) {
      const where = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${el.className}`;
      if (en.text) out.push({ en: en.text, what: 'page', of: where });
      if (en.html) out.push({ en: en.html, what: 'page.html', of: where });
      for (const [a, v] of en.attrs) if (v) out.push({ en: v, what: `page.${a}`, of: where });
    }
    return out;
  }

  DT.tr = tr;
  DT.trn = trn;
  DT.num = num;
  DT.upper = (s) => s.toLocaleUpperCase(cur.locale);
  DT.i18n = {
    langs: LANGS, set, track, list, onChange: (fn) => hooks.push(fn), apply, sources, missing,
    get lang() { return cur.id; },
    get locale() { return cur.locale; },
    get name() { return cur.name; },
  };
})();
