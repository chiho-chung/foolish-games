(function () {
  const DT = (window.DT = window.DT || {});

  // Test mode (?test): opens every stage/job/style; progress is not saved.
  // Locked behind a password. Only the SHA-256 of that password lives here — never the password itself.
  //   index.html?test
  //   index.html?test&stage=12          → open stage 12's job list (1-based)
  //   index.html?test&job=12-3          → jump into stage 12 job 3
  //   index.html?test&job=42            → jump into LEVELS[42]
  const qs = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();
  // SHA-256 hex of the test password (password is not stored in this repo).
  const TEST_HASH = 'cdb992d2dc552458510c2a5f1e9bb8f78c683ce18716727716023d17759801ab';
  const TEST_SESSION = 'dt_test_ok';
  const sessionFlag = (on) => {
    try {
      if (on) sessionStorage.setItem(TEST_SESSION, '1');
      else sessionStorage.removeItem(TEST_SESSION);
    } catch { /* private mode / blocked */ }
  };
  const sessionOk = () => { try { return sessionStorage.getItem(TEST_SESSION) === '1'; } catch { return false; } };
  DT.TEST_ASK = qs.has('test');
  DT.TEST = false; // set true only after the password hash matches (or this tab already unlocked)
  DT.TEST_QS = { stage: qs.get('stage'), job: qs.get('job') };

  // Pure SHA-256 so file:// works too (crypto.subtle needs a secure context: https or localhost).
  function sha256Pure(text) {
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    const bytes = unescape(encodeURIComponent(text));
    const words = [];
    for (let i = 0; i < bytes.length; i++) words[i >> 2] = (words[i >> 2] || 0) | (bytes.charCodeAt(i) << (24 - (i % 4) * 8));
    const bitLen = bytes.length * 8;
    words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
    words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;
    let H0 = 0x6a09e667, H1 = 0xbb67ae85, H2 = 0x3c6ef372, H3 = 0xa54ff53a;
    let H4 = 0x510e527f, H5 = 0x9b05688c, H6 = 0x1f83d9ab, H7 = 0x5be0cd19;
    const W = new Array(64);
    for (let i = 0; i < words.length; i += 16) {
      let a = H0, b = H1, c = H2, d = H3, e = H4, f = H5, g = H6, h = H7;
      for (let j = 0; j < 64; j++) {
        W[j] = j < 16 ? (words[i + j] | 0)
          : (W[j - 16] + (rotr(7, W[j - 15]) ^ rotr(18, W[j - 15]) ^ (W[j - 15] >>> 3))
            + W[j - 7] + (rotr(17, W[j - 2]) ^ rotr(19, W[j - 2]) ^ (W[j - 2] >>> 10))) | 0;
        const t1 = (h + (rotr(6, e) ^ rotr(11, e) ^ rotr(25, e)) + ((e & f) ^ (~e & g)) + K[j] + W[j]) | 0;
        const t2 = ((rotr(2, a) ^ rotr(13, a) ^ rotr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H0 = (H0 + a) | 0; H1 = (H1 + b) | 0; H2 = (H2 + c) | 0; H3 = (H3 + d) | 0;
      H4 = (H4 + e) | 0; H5 = (H5 + f) | 0; H6 = (H6 + g) | 0; H7 = (H7 + h) | 0;
    }
    return [H0, H1, H2, H3, H4, H5, H6, H7].map((n) => (n >>> 0).toString(16).padStart(8, '0')).join('');
  }
  async function sha256Hex(text) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Pure(text);
  }
  function sameHex(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    let x = 0;
    for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return x === 0;
  }
  // Hash the typed password and compare to TEST_HASH. Remembers success for this tab only.
  DT.unlockTest = async (password) => {
    if (!DT.TEST_ASK) return false;
    if (password == null && sessionOk()) { DT.TEST = true; return true; }
    if (password == null) return false;
    const ok = sameHex(await sha256Hex(String(password)), TEST_HASH);
    DT.TEST = ok;
    sessionFlag(ok);
    return ok;
  };

  DT.FLOOR = 200;      // world y of the workbench surface
  DT.OBJ_Y = -10;      // world y of the broken thing
  DT.MAX_LEN = 380;    // longest strip you can rip
  DT.TAPE_ALPHA = 0.55; // tape is see-through so the cracks underneath stay visible
  // An open crack drains `drain` x (start + perSec x seconds open), up to max. Left open `warnAfter` seconds, it screams.
  // perStage: each later stage multiplies start/perSec (and slightly raises max / shortens warnAfter).
  // motionPerStage: each later stage bumps shake, slide, sway, bounce, float and spin a little.
  DT.RAMP = { start: 0.75, perSec: 1.0, max: 6, warnAfter: 1.6, perStage: 0.03, motionPerStage: 0.03 };
  DT.rampFor = (stage = 0) => {
    const R = DT.RAMP, s = Math.max(0, stage), hard = 1 + s * R.perStage;
    return {
      start: R.start * hard,
      perSec: R.perSec * hard,
      max: R.max * (1 + s * R.perStage * 0.55),
      warnAfter: Math.max(0.85, R.warnAfter / (1 + s * R.perStage * 0.4)),
    };
  };
  DT.REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  DT.rand = (a, b) => a + Math.random() * (b - a);
  DT.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // A stage is one story line: its own place (bg: background id, shown while "Stage Scenery" is picked) and five jobs
  // that build up to its boss. story: told before its first job. outro: on its STAGE CLEAR card (the last stage ends
  // with the victory screen instead). trophy: [icon, name] for ★★★★★ on every job in it. heal: its jobs are patients
  // (HEALED! instead of FIXED!). captions: crack captions for its jobs that have none of their own.
  //
  // Jobs: key: save id for the job's trophy and stars. Never change or reuse one: players' progress is stored under
  // it, and job0-job11 come from the original 12-job order, so they don't match positions anymore.
  // cracks: total cracks, every: seconds between cracks, maxOpen: open at once,
  // drain: integrity lost per second per open crack, len: crack length range, noun: how share captions say it
  // gas: leaks spray air of this color instead of liquid (bubbles: as bubbles rising through water).
  // fall: the job happens in free fall, from `from` ft down to the chute opening at `chute` ft (sky: 'day' for a blue
  // sky instead of the stratosphere, canopy: false when the job itself is the chute, done: altimeter line once fixed).
  // sway: rocks side to side { amp: radians, speed }. bounce: hops { h: px, speed }. float: bobs in mid-air { h, speed }.
  // type 'split': cut in two by cut.tool (cut.line when it's cut, cut.done when it's whole again); binds strips across
  // the gap pull it back together.
  DT.STAGES = [
    { id: 'home', name: 'Home Sweet Home', emoji: '🏠', color: '#ff8a3d', bg: 'kitchen', trophy: ['🏡', 'Mom Suspects Nothing'],
      story: 'Mom gets home in 10 minutes. Everything in the house is broken. You found tape.',
      outro: 'Mom walked in, looked around and said nothing. You got away with it. For now.',
      jobs: [
        { key: 'job0', name: 'Your Phone', noun: 'my phone', emoji: '📱', size: 300, cracks: 2, every: 2.4, maxOpen: 2, drain: 4, len: [70, 115],
          intro: 'You dropped it. Face down. On concrete.',
          tip: 'DRAG ACROSS A CRACK, THEN LET GO',
          review: '"Screen protector? Never heard of her." — You' },
        { key: 'job1', name: "Grandma's Chair", noun: "Grandma's chair", emoji: '🪑', size: 320, cracks: 3, every: 2.0, maxOpen: 2, drain: 4, len: [55, 100],
          intro: 'Grandma sat down. The chair did not survive. Grandma is fine.',
          review: '"It wobbles, but in a fun way." — Grandma' },
        { key: 'vase', name: "Mom's Favorite Vase", noun: "Mom's favorite vase", emoji: '🏺', size: 300, sway: { amp: 0.14, speed: 2.2 }, cracks: 4, every: 1.9, maxOpen: 2, drain: 4, len: [45, 85],
          intro: 'You played ball in the house. Mom said not to. Mom was right.',
          captions: ['MOM WILL NEVER KNOW', 'GOOD AS NEW', 'ANTIQUE NOW', 'PRICELESS', 'VINTAGE'],
          review: '"Was it always this... shiny?" — Mom' },
        { key: 'job5', name: 'The Toilet', noun: 'the toilet', emoji: '🚽', size: 300, type: 'leak', liquid: '#4fb3ff', cracks: 5, every: 1.95, maxOpen: 2, drain: 3.9, len: [55, 95],
          intro: "Don't ask what happened. Just tape.",
          review: '"I can finally go in peace." — Your Roommate' },
        { key: 'house', name: 'The Whole House', noun: 'the whole house', emoji: '🏠', size: 330, type: 'leak', liquid: '#4fb3ff', shake: 1, cracks: 5, every: 1.8, maxOpen: 3, drain: 4, len: [55, 100],
          intro: "The pipes burst. The roof leaks. Mom's car just pulled into the driveway.",
          captions: ['HOME SWEET HOME', 'MOVE-IN READY', 'STRUCTURALLY SOUND', 'HOUSE PROUD'],
          review: '"Honey, did you redecorate?" — Mom' },
      ] },
    { id: 'school', name: 'School', emoji: '🏫', color: '#25a55f', bg: 'classroom', trophy: ['🎓', "School's Out"],
      story: 'First day of school. Your backpack exploded on the bus, and it only gets worse from there.',
      outro: 'Summer break! The principal handed you a diploma, mostly so you would leave.',
      jobs: [
        { key: 'backpack', name: 'Your Backpack', noun: 'my backpack', emoji: '🎒', size: 300, sway: { amp: 0.1, speed: 1.6 }, cracks: 4, every: 1.85, maxOpen: 3, drain: 4, len: [55, 95],
          intro: 'It exploded on the bus. Homework everywhere. A sandwich is missing.',
          review: '"The dog ate my homework, but not my backpack." — You' },
        { key: 'ball', name: 'The Gym Ball', noun: 'the gym ball', emoji: '🏀', size: 260, type: 'leak', gas: '#f4f4f4', bounce: { h: 70, speed: 3 }, cracks: 4, every: 1.8, maxOpen: 3, drain: 4, len: [45, 85],
          intro: "It's going flat. Gym class starts NOW. Coach is watching.",
          tip: 'IT BOUNCES. TAPE IT ANYWAY!',
          review: '"Bounces weird. Ten out of ten." — Coach' },
        { key: 'volcano', name: 'The Science Fair Volcano', noun: 'my science fair volcano', emoji: '🌋', size: 310, type: 'leak', liquid: '#ff6a1f', shake: 1.5, cracks: 5, every: 1.8, maxOpen: 3, drain: 3.9, len: [50, 90],
          intro: 'You used real lava for extra credit. The judges are coming.',
          captions: ['A+', 'EXTRA CREDIT', 'SCIENCE!', 'PEER REVIEWED', 'NOBEL PRIZE'],
          review: '"Blue ribbon. Please leave." — The Judges' },
        { key: 'bus', name: 'The School Bus', noun: 'the school bus', emoji: '🚌', size: 320, move: { amp: 120, speed: 1.2 }, cracks: 5, every: 1.7, maxOpen: 3, drain: 4.2, len: [55, 100],
          intro: 'The wheels on the bus go round and round. Most of them.',
          review: '"Best field trip ever." — Class 4B' },
        { key: 'job7', name: 'A Broken Heart', noun: 'a broken heart', emoji: '💔', fixedEmoji: '❤️‍🩹', size: 300, cracks: 6, every: 1.6, maxOpen: 3, drain: 4.3, pulse: true, len: [50, 90],
          intro: 'Your crush left you on read. For 3 school days.',
          captions: ['HEALING ARC', 'MOVING ON', 'SELF CARE', 'NEW ME', 'GLOW UP'],
          review: '"Healed. Mostly tape, but healed." — Your Therapist' },
      ] },
    { id: 'market', name: 'Supermarket', emoji: '🛒', color: '#ff4fa3', bg: 'market', trophy: ['🧾', 'Cleanup On Aisle 5'],
      story: 'Mom sent you to buy milk. Just milk. What could possibly go wrong in a supermarket?',
      outro: 'You came home with no milk, 40 rolls of tape and a lifetime ban. Mom is not even surprised.',
      jobs: [
        { key: 'egg', name: 'The Last Egg', noun: 'the last egg', emoji: '🥚', size: 290, cracks: 4, every: 1.8, maxOpen: 3, drain: 4.3, len: [50, 90],
          intro: 'You dropped the carton. One egg survived. Barely.',
          captions: ['EGG-CELLENT', 'SUNNY SIDE UP', 'NO YOLK', 'EGG-STRA STRONG', 'FREE RANGE'],
          review: '"A little crunchy. Five stars." — The Customer' },
        { key: 'juice', name: 'The Juice Box', noun: 'a juice box', emoji: '🧃', size: 290, type: 'leak', liquid: '#f5c542', cracks: 5, every: 1.8, maxOpen: 3, drain: 3.6, len: [50, 90],
          intro: 'A toddler squeezed it. Hard. Cleanup on aisle 3.',
          review: '"Juice." — The Toddler' },
        { key: 'melon', name: 'The Watermelon', noun: 'a watermelon', emoji: '🍉', size: 320, type: 'split', binds: 7, splitSpeed: 24, maxGap: 170,
          cut: { tool: '🔪', dust: '#ff5c7a', line: 'IT CUTS THROUGH ANYTHING!', done: "BUT WAIT, THERE'S MORE!" },
          intro: 'A guy selling magic knives wanted to show you a trick.',
          tip: 'TAPE ACROSS THE GAP!',
          review: '"Order now and get a second roll FREE!" — Knife Guy' },
        { key: 'cart', name: 'The Shopping Cart', noun: 'a shopping cart', emoji: '🛒', size: 320, move: { amp: 130, speed: 1.3 }, cracks: 5, every: 1.7, maxOpen: 3, drain: 4.4, len: [45, 85],
          intro: 'It has one wobbly wheel. Every cart has one wobbly wheel. And it is rolling away.',
          review: '"Steers left now. On purpose." — The Manager' },
        { key: 'tp', name: 'The Last Toilet Paper', noun: 'the last toilet paper in town', emoji: '🧻', size: 300, shake: 2, cracks: 6, every: 1.6, maxOpen: 3, drain: 4.2, len: [50, 95],
          intro: 'The last pack in town is ripping. An angry mob is watching.',
          captions: ['PANIC BUY', 'SOLD OUT', 'LIMIT ONE', 'RESTOCKED', 'SUPPLY CHAIN FIXED'],
          review: '"Worth more than gold now." — The Angry Mob' },
      ] },
    { id: 'workshop', name: 'Workshop', emoji: '🔧', color: '#e0a100', bg: 'garage', trophy: ['🛠️', 'Shop Class Hero'],
      story: "Dad's garage. Dad's tools. Dad's not home. What could possibly go wrong?",
      outro: 'Dad came home and found everything... taped. He shed a single proud tear.',
      jobs: [
        { key: 'toolbox', name: "Dad's Toolbox", noun: "Dad's toolbox", emoji: '🧰', size: 310, cracks: 5, every: 1.7, maxOpen: 3, drain: 4.2, len: [55, 95],
          intro: 'You borrowed one hammer. The whole toolbox exploded.',
          review: '"Where is my 10 mm socket?" — Dad' },
        { key: 'job3', name: "Dad's Car", noun: "Dad's car", emoji: '🚗', size: 320, move: { amp: 120, speed: 1.25 }, cracks: 5, every: 1.65, maxOpen: 3, drain: 4.2, len: [55, 100],
          intro: 'Dad refuses to pull over. Tape it while it drives.',
          review: '"Drives better than before. Do NOT tell Mom." — Dad' },
        { key: 'oil', name: 'The Oil Drum', noun: 'an oil drum', emoji: '🛢️', size: 310, type: 'leak', liquid: '#1d1610', cracks: 5, every: 1.65, maxOpen: 3, drain: 4.1, len: [50, 95],
          intro: "Slippery. Smelly. Leaking all over Dad's floor.",
          review: '"Leak-free for almost 4 minutes." — The Oil Company' },
        { key: 'job4', name: 'I SAWED THIS BOAT IN HALF!', noun: 'a boat someone sawed in half', emoji: '🚤', size: 330, type: 'split', binds: 6, splitSpeed: 20, maxGap: 170,
          cut: { tool: '🪚', dust: '#e0c08a', line: 'I SAWED THIS BOAT IN HALF!', done: "THAT'S A LOT OF DAMAGE!" },
          intro: 'Some guy on TV sawed it in half to prove a point.',
          tip: 'TAPE ACROSS THE GAP!',
          review: '"THAT\'S A LOT OF DAMAGE!" — TV Guy' },
        { key: 'robot', name: 'Your DIY Robot', noun: 'my DIY robot', emoji: '🤖', size: 300, shake: 2.5, bounce: { h: 22, speed: 5 }, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.4, len: [50, 90],
          intro: "You built a robot. It's doing the robot dance. And falling apart.",
          captions: ['BEEP BOOP', 'ALL SYSTEMS GO', 'SENTIENT', 'I AM ROBOT', 'UPGRADED'],
          review: '"BEEP BOOP. THANK YOU, HUMAN." — The Robot' },
      ] },
    { id: 'office', name: 'The Office', emoji: '🏢', color: '#3a7bf0', bg: 'office', trophy: ['💼', 'Employee Of The Month'],
      story: 'New job, day one. Your only qualification: you brought your own tape.',
      outro: 'Employee of the month! Your prize: more tape and zero raise.',
      jobs: [
        { key: 'job2', name: 'The Office Coffee Mug', noun: 'the office coffee mug', emoji: '☕', size: 300, type: 'leak', liquid: '#6b3e1f', cracks: 5, every: 1.7, maxOpen: 3, drain: 4.1, len: [55, 95],
          intro: "It's leaking. It's Monday. Do something.",
          review: '"The leak is a feature now." — Your Boss' },
        { key: 'printer', name: 'The Office Printer', noun: 'the office printer', emoji: '🖨️', size: 300, shake: 3, cracks: 6, every: 1.5, maxOpen: 3, drain: 4.4, len: [50, 95],
          intro: 'PC LOAD LETTER?! What does that even MEAN?!',
          captions: ['PAPER JAM CLEARED', 'PRINTS SOMETIMES', 'TONER LOW', 'PC LOAD LETTER'],
          review: '"It printed! Once, but it printed." — Accounting' },
        { key: 'job6', name: 'Your Code', noun: 'production code', emoji: '💻', size: 300, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.3, shake: 1.5, len: [50, 90],
          intro: 'Production is down. It is Friday, 4:59 PM.',
          captions: ['WORKS ON MY MACHINE', 'NOT A BUG, A FEATURE', 'SHIP IT', 'LGTM 👍', 'SKIP THE TESTS', 'DEPLOY ON FRIDAY'],
          review: '"Works on my machine." — Senior Developer' },
        { key: 'career', name: 'Your Career', noun: 'my career', emoji: '📉', fixedEmoji: '📈', size: 300, sway: { amp: 0.12, speed: 1.4 }, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.5, len: [55, 100],
          intro: "The quarterly report is in. It's a line. Going down.",
          captions: ['STONKS', 'LINE GOES UP', 'PROMOTED', 'CEO MINDSET', 'TO THE MOON'],
          review: '"Promoted to Senior Tape Officer." — HR' },
        { key: 'job9', name: 'The Internet', noun: 'the internet', emoji: '🌐', size: 310, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.5, spin: 0.35, len: [55, 95],
          intro: 'Someone unplugged the internet to charge their phone.',
          review: '"Ping: 9,999 ms. Still better than hotel Wi-Fi." — Everyone' },
      ] },
    { id: 'beach', name: 'Beach Vacation', emoji: '🏖️', color: '#12c2d6', bg: 'beach', trophy: ['🍹', 'Out Of Office'],
      story: 'You finally took a vacation. Sun, sand, sea... and everything you packed is already broken.',
      outro: 'Best vacation ever. You came home with a sunburn, sand everywhere and zero tape left.',
      jobs: [
        { key: 'umbrella', name: 'The Beach Umbrella', noun: 'the beach umbrella', emoji: '⛱️', size: 310, sway: { amp: 0.16, speed: 1.8 }, cracks: 6, every: 1.65, maxOpen: 3, drain: 4.2, len: [50, 95],
          intro: 'The wind flipped it inside out. Your sunburn is loading.',
          review: '"SPF 9000." — Your Skin' },
        { key: 'flamingo', name: 'The Flamingo Float', noun: 'my flamingo pool float', emoji: '🦩', size: 300, type: 'leak', gas: '#ffd1e3', float: { h: 14, speed: 1.6 }, cracks: 6, every: 1.6, maxOpen: 3, drain: 3.8, len: [40, 75],
          intro: "It has a hole. It's losing air. And its dignity.",
          captions: ['FLOAT ON', 'GOOD VIBES', 'POOL PARTY', 'FLAMIN-GO!', 'FULLY INFLATED'],
          review: '"Still fabulous." — The Flamingo' },
        { key: 'icecream', name: 'Your Ice Cream', noun: 'my ice cream', emoji: '🍦', size: 300, type: 'leak', liquid: '#fff1f6', cracks: 6, every: 1.55, maxOpen: 3, drain: 4, len: [45, 85],
          intro: 'It is melting faster than you can lick it. A seagull is watching.',
          captions: ['BRAIN FREEZE', 'COOL', 'CHILL', 'SPRINKLES ON TOP', 'ICE ICE BABY'],
          review: '"Mine now." — The Seagull' },
        { key: 'trunks', name: "Dad's Swim Trunks", noun: "Dad's swim trunks", emoji: '🩳', size: 300, move: { amp: 110, speed: 1.5 }, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.6, len: [50, 95],
          intro: 'Dad did a cannonball. His trunks did not survive. He is running to the car.',
          review: '"Nobody saw anything. RIGHT?" — Dad' },
        { key: 'cruise', name: 'The Cruise Ship', noun: 'the cruise ship', emoji: '🚢', size: 340, type: 'leak', liquid: '#4fb3ff', sway: { amp: 0.07, speed: 1.1 }, cracks: 7, every: 1.45, maxOpen: 4, drain: 3.5, len: [55, 100],
          intro: 'Your cruise ship is taking on water. The band keeps playing.',
          captions: ['UNSINKABLE', 'FULL STEAM AHEAD', 'ALL ABOARD', 'SMOOTH SAILING', 'KING OF THE WORLD'],
          review: '"Five stars. Would sink again." — The Passengers' },
      ] },
    { id: 'restaurant', name: 'Restaurant', emoji: '🍽️', color: '#e85d4c', bg: 'restaurant', trophy: ['👨‍🍳', 'Five-Star Kitchen'],
      story: 'Your cousin opened a restaurant. Opening night. The health inspector is already in the parking lot.',
      outro: 'Five stars! The review says the food was great and the furniture was "mostly tape."',
      jobs: [
        { key: 'menu', name: 'The Menu', noun: 'the menu', emoji: '📋', size: 300, type: 'split', binds: 7, splitSpeed: 26, maxGap: 170,
          cut: { tool: '✂️', dust: '#f3e2b3', line: 'TODAY\'S SPECIAL: TAPE', done: 'ORDER UP!' },
          intro: 'The waiter ripped the menu in half handing it over. The specials are on the floor.',
          tip: 'TAPE ACROSS THE GAP!',
          review: '"I\'ll have whatever is holding this together." — Table 4' },
        { key: 'soup', name: 'The Soup Of The Day', noun: 'the soup of the day', emoji: '🍲', size: 300, type: 'leak', liquid: '#e07a3d', cracks: 6, every: 1.45, maxOpen: 4, drain: 3.8, len: [45, 85],
          intro: 'The soup of the day is escaping the bowl. Today\'s soup is "everywhere."',
          review: '"A little crunchy. Five stars." — A Food Critic' },
        { key: 'pizza', name: 'The House Pizza', noun: 'the house pizza', emoji: '🍕', size: 320, spin: 0.4, cracks: 6, every: 1.4, maxOpen: 4, drain: 4.3, len: [45, 85],
          intro: 'The pizza is spinning off the peel and cracking mid-air. Guests are filming.',
          captions: ['EXTRA CHEESE', 'THIN CRUST', 'DELIVERY', 'PIPING HOT', 'MAMA MIA'],
          review: '"Best pizza in town. 40% tape, 60% cheese." — The Chef' },
        { key: 'chef', name: "The Chef's Hat", noun: "the chef's hat", emoji: '👨‍🍳', size: 300, bounce: { h: 28, speed: 3.2 }, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.4, len: [50, 90],
          intro: 'The chef is yelling, jumping, and losing his hat. Dinner service does not stop.',
          review: '"YES CHEF." — The Kitchen' },
        { key: 'diner', name: 'The Whole Restaurant', noun: 'the whole restaurant', emoji: '🍽️', size: 340, shake: 2, type: 'leak', liquid: '#e07a3d', cracks: 7, every: 1.35, maxOpen: 4, drain: 4.2, len: [55, 100],
          intro: 'The pipes burst during the dinner rush. Every table wants their check. And a mop.',
          captions: ['TABLE FOR TWO', 'ORDER UP', 'KITCHEN\'S OPEN', 'BON APPÉTIT', 'NO RESERVATIONS'],
          review: '"We\'ll be back. Bring more tape." — The Health Inspector' },
      ] },
    { id: 'hospital', name: 'Hospital', emoji: '🏥', color: '#3cb4c9', bg: 'hospital', trophy: ['🩺', 'On Call'], heal: true,
      story: 'The hospital ran out of bandages during a full moon. They paged the only person with a roll of tape.',
      outro: 'Every patient is taped back together. The doctors are taking notes. In crayon.',
      captions: ['HEALED', 'VITALS STABLE', 'DISCHARGED', 'TAKE TWO STRIPS', 'DOCTOR\'S ORDERS', 'ALL BETTER'],
      jobs: [
        { key: 'bandage', name: 'The Last Bandage', noun: 'the last bandage', emoji: '🩹', size: 300, sway: { amp: 0.12, speed: 1.6 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.2, len: [45, 85],
          intro: 'The supply closet is empty. This bandage is ripping. A waiting room is staring at you.',
          review: '"Better than the real ones." — A Nurse' },
        { key: 'iv', name: 'The IV Bag', noun: 'an IV bag', emoji: '💧', size: 290, type: 'leak', liquid: '#d7f4ff', float: { h: 16, speed: 1.4 }, cracks: 6, every: 1.4, maxOpen: 4, drain: 3.7, len: [40, 80],
          intro: 'The drip became a leak. The floor is getting the medicine now.',
          review: '"Hydrated. From the outside." — The Patient' },
        { key: 'wheelchair', name: 'The Wheelchair', noun: 'a wheelchair', emoji: '🦽', size: 320, move: { amp: 130, speed: 1.5 }, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.4, len: [50, 95],
          intro: 'It has one good wheel and a mind of its own. It is heading for the elevator.',
          review: '"Fastest discharge in hospital history." — Admissions' },
        { key: 'xray', name: 'The X-Ray', noun: 'an X-ray', emoji: '🦴', size: 310, shake: 2, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.5, len: [50, 90],
          intro: 'The X-ray shows a crack. Then the X-ray cracks. The doctor faints.',
          captions: ['CLEAR', 'NO FRACTURE', 'SECOND OPINION', 'LOOKS FINE', 'TAPE VISIBLE'],
          review: '"I can see the tape from here." — Radiology' },
        { key: 'er', name: 'The Emergency Room', noun: 'the emergency room', emoji: '🏥', size: 340, shake: 3, type: 'leak', liquid: '#ff5a6a', cracks: 8, every: 1.3, maxOpen: 4, drain: 4.4, len: [55, 100],
          intro: 'Code tape. Every machine is beeping and every wall is splitting. You are the specialist.',
          captions: ['CODE TAPE', 'STAT', 'STABLE', 'CLEARED FOR DISCHARGE', 'MIRACLE'],
          review: '"Bill: one roll of tape. Insurance: denied." — Billing' },
      ] },
    { id: 'safari', name: 'Safari', emoji: '🦁', color: '#d9822b', bg: 'safari', trophy: ['🩺', 'Animal Doctor'], heal: true,
      story: 'The animal hospital ran out of bandages. They heard you have tape. A LOT of tape.',
      outro: 'Every animal is healed and back in the wild. The lion even let you pet him. Once.',
      captions: ['HEALED', 'GET WELL SOON', 'ALL BETTER', 'NO MORE BOO-BOO', 'DOCTOR APPROVED', 'NATURE IS HEALING'],
      jobs: [
        { key: 'tortoise', name: 'The Old Tortoise', noun: 'a 150-year-old tortoise', emoji: '🐢', size: 300, move: { amp: 60, speed: 0.4 }, cracks: 6, every: 1.6, maxOpen: 3, drain: 4.2, len: [45, 85],
          intro: "He's 150 years old and his shell just cracked. He's in no hurry. You are.",
          review: '"Thank you, young one. Now get off my lawn." — The Tortoise' },
        { key: 'giraffe', name: 'The Giraffe', noun: 'a giraffe', emoji: '🦒', size: 310, sway: { amp: 0.12, speed: 1.5 }, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.6, len: [40, 75],
          intro: 'She tried to do the limbo. Long neck. Long story.',
          review: '"I can see my house from here." — The Giraffe' },
        { key: 'tree', name: 'The Oldest Tree', noun: 'the oldest tree in the savanna', emoji: '🌳', size: 320, type: 'split', binds: 7, splitSpeed: 28, maxGap: 170, sway: { amp: 0.05, speed: 1.3 },
          cut: { tool: '⚡', dust: '#fff36b', line: 'KA-BOOM!', done: 'NATURE IS HEALING' },
          intro: 'Lightning split the oldest tree in the savanna. The monkeys want their home back.',
          tip: 'TAPE ACROSS THE GAP!',
          review: '"🐒🐒🐒👍" — The Monkeys' },
        { key: 'elephant', name: 'The Elephant', noun: 'an elephant', emoji: '🐘', size: 320, type: 'leak', liquid: '#7fd0ff', shake: 1, cracks: 6, every: 1.5, maxOpen: 4, drain: 3.6, len: [50, 95],
          intro: 'Her trunk sprang a leak. Now she is a sprinkler.',
          review: '"An elephant never forgets. You are on the good list." — The Elephant' },
        { key: 'lion', name: 'The Grumpy Lion', noun: 'the king of the savanna', emoji: '🦁', size: 320, shake: 2.5, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.2, len: [50, 95],
          intro: 'The king got a thorn in his paw and lost it. Heal him. Gently. VERY gently.',
          captions: ['KING OF THE SAVANNA', 'ROAR-SOME', 'MANE EVENT', 'PURR-FECT', 'ALL BETTER'],
          review: '"I will not eat you. Today." — The Lion' },
      ] },
    { id: 'ruins', name: 'Ancient Ruins', emoji: '🏛️', color: '#8f7a5a', bg: 'ruins', trophy: ['🗝️', 'Belongs In A Museum'],
      story: 'You found a treasure map. X marks the spot. The spot is 3,000 years old and falling apart.',
      outro: 'The ruins are saved! Historians now call this period the Duct Tape Age.',
      jobs: [
        { key: 'map', name: 'The Treasure Map', noun: 'a treasure map', emoji: '🗺️', size: 320, type: 'split', binds: 7, splitSpeed: 30, maxGap: 170,
          cut: { tool: '🐒', dust: '#f3e2b3', line: 'OOH OOH AAH AAH!', done: 'X MARKS THE SPOT!' },
          intro: 'A monkey grabbed your treasure map and ripped it in half.',
          tip: 'TAPE ACROSS THE GAP!',
          review: '"X marks the tape." — The Map' },
        { key: 'scroll', name: 'The Ancient Scroll', noun: 'an ancient scroll', emoji: '📜', size: 300, sway: { amp: 0.1, speed: 1.3 }, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.3, len: [50, 95],
          intro: '3,000 years old. Priceless. You sneezed on it.',
          review: '"Translation: thanks for the tape." — An Archaeologist' },
        { key: 'urn', name: 'The Cursed Urn', noun: 'a cursed urn', emoji: '⚱️', size: 300, type: 'leak', gas: '#b98cff', shake: 1.5, cracks: 6, every: 1.45, maxOpen: 4, drain: 3.7, len: [50, 95],
          intro: 'It says DO NOT OPEN. It is opening by itself.',
          captions: ['CURSE LIFTED', 'UN-CURSED', 'SPOOKY', 'HEX-CELLENT', 'GHOST-PROOF'],
          review: '"Wooo... I mean, thank you." — The Ghost' },
        { key: 'shield', name: 'The Gladiator Shield', noun: 'a gladiator shield', emoji: '🛡️', size: 300, move: { amp: 120, speed: 1.4 }, sway: { amp: 0.15, speed: 2 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.4, len: [50, 95],
          intro: 'A gladiator is still using it. In the arena. Right now.',
          review: '"Are you not entertained?!" — The Gladiator' },
        { key: 'temple', name: 'The Lost Temple', noun: 'a lost temple', emoji: '🏛️', size: 340, shake: 3.5, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.2, len: [55, 100],
          intro: 'You grabbed the golden idol. The whole temple started collapsing. Classic.',
          captions: ['ANCIENT', 'BOOBY TRAP DISARMED', 'TREASURE!', 'HISTORIC', 'MUSEUM QUALITY'],
          review: '"It belongs in a museum. With the tape." — The Museum' },
      ] },
    { id: 'army', name: 'Military Base', emoji: '🎖️', color: '#5e7030', bg: 'army', trophy: ['🌟', 'Five-Star General'],
      story: 'You joined the army by accident. You thought the sign said FREE TAPE.',
      outro: 'Boot camp complete! The Drill Sergeant smiled for the first time in 20 years. It was terrifying.',
      jobs: [
        { key: 'boots', name: 'Your Combat Boots', noun: 'my combat boots', emoji: '🥾', size: 310, cracks: 6, every: 1.5, maxOpen: 4, drain: 4.1, len: [50, 95],
          intro: 'Day one. 20-mile march. Your boots gave up at mile 2.',
          review: '"LEFT, RIGHT, LEFT, TAPE!" — The Drill Sergeant' },
        { key: 'radio', name: 'The Field Radio', noun: 'the field radio', emoji: '📻', size: 300, shake: 3, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.4, len: [50, 95],
          intro: 'Base can only hear static. And you screaming.',
          captions: ['OVER AND OUT', 'COPY THAT', 'ROGER ROGER', 'LOUD AND CLEAR', 'TEN-FOUR'],
          review: '"Loud and clear. TOO clear." — Base' },
        { key: 'tent', name: 'The Army Tent', noun: 'the army tent', emoji: '⛺', size: 320, type: 'leak', liquid: '#4fb3ff', sway: { amp: 0.08, speed: 1.8 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4, len: [50, 95],
          intro: 'A storm hit the camp. Your tent is now a shower.',
          review: '"Best sleep since boot camp started." — Your Bunkmate' },
        { key: 'chute', name: 'Your Parachute', noun: 'my parachute', emoji: '🪂', size: 280, type: 'leak', gas: '#eef6ff',
          fall: { from: 13000, chute: 2500, sky: 'day', canopy: false, done: 'CHUTE HOLDS!' }, cracks: 7, every: 1.45, maxOpen: 3, drain: 4.1, len: [40, 80],
          intro: 'First jump. 13,000 ft. Your parachute has holes in it. Tape. FAST.',
          tip: 'PATCH THE HOLES!',
          captions: ['GERONIMO!', 'SOFT LANDING', 'HOLD TIGHT', 'SKY DIVER', 'NAILED THE LANDING'],
          review: '"Textbook landing. The textbook was taped too." — The Instructor' },
        { key: 'heli', name: 'The Helicopter', noun: 'a helicopter', emoji: '🚁', size: 320, shake: 3, move: { amp: 90, speed: 1 }, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.8, len: [45, 85],
          intro: 'The chopper is falling apart mid-air. The pilot says: just tape it, rookie.',
          captions: ['GET TO THE CHOPPER!', 'AIRBORNE', 'MISSION READY', 'TOP TAPE', 'WHIRLYBIRD'],
          review: '"Best landing ever. Only landing ever." — The Pilot' },
      ] },
    { id: 'sea', name: 'Deep Sea Dive', emoji: '🤿', color: '#1d3f99', bg: 'deepsea', trophy: ['🔱', 'King Of The Seven Seas'],
      story: 'The Navy needed a volunteer for a deep sea mission. You only raised your hand to scratch your nose.',
      outro: 'Back on the surface! The fish threw you a parade. A small, wet parade.',
      jobs: [
        { key: 'mask', name: 'Your Diving Mask', noun: 'my diving mask', emoji: '🤿', size: 300, type: 'leak', gas: '#d9f4ff', bubbles: true, float: { h: 12, speed: 1.3 }, cracks: 6, every: 1.5, maxOpen: 3, drain: 4.4, len: [40, 75],
          intro: 'Your mask is leaking. 300 ft down. The fish are laughing at you.',
          review: '"Blub blub." — A Fish' },
        { key: 'puffer', name: 'The Pufferfish', noun: 'a pufferfish', emoji: '🐡', size: 300, pulse: true, float: { h: 16, speed: 1.5 }, cracks: 7, every: 1.45, maxOpen: 4, drain: 4, len: [50, 90],
          intro: 'He puffed up too hard. Now he is cracking. Like a spiky balloon.',
          captions: ['PUFFED', 'DEFLATED', 'BLOWN AWAY', 'FULLY INFLATED', 'SPIKY BOI'],
          review: '"I am not fat. I am fluffy." — The Pufferfish' },
        { key: 'squid', name: 'The Giant Squid', noun: 'a giant squid', emoji: '🦑', size: 310, type: 'leak', gas: '#2a1640', sway: { amp: 0.16, speed: 1.6 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.2, len: [45, 85],
          intro: 'It got scared and inked everywhere. Then it cracked.',
          review: '"Sorry about the ink." — The Squid' },
        { key: 'shark', name: 'The Shark', noun: 'a shark', emoji: '🦈', size: 320, move: { amp: 150, speed: 1.7 }, float: { h: 14, speed: 1.2 }, cracks: 7, every: 1.4, maxOpen: 4, drain: 4, len: [50, 95],
          intro: 'He tried to bite the submarine. The submarine won.',
          review: '"I just wanted a hug." — The Shark' },
        { key: 'kraken', name: 'The Kraken', noun: 'the Kraken', emoji: '🐙', size: 340, shake: 2.5, float: { h: 18, speed: 1 }, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.1, len: [55, 100],
          intro: 'Someone released the Kraken. It is falling apart. And it is ANGRY.',
          captions: ['RELEASED', 'CALAMARI SAVED', 'SEA MONSTER', 'EIGHT ARMS', 'TENTACOOL'],
          review: '"Eight thumbs up." — The Kraken' },
      ] },
    { id: 'olympics', name: 'The Olympics', emoji: '🏅', color: '#e8b500', bg: 'stadium', trophy: ['🥇', 'Gold Medal Taper'],
      story: 'Duct taping is now an Olympic sport. Your whole country is counting on you. No pressure.',
      outro: 'GOLD! Your country made it a national holiday: Tape Day.',
      jobs: [
        { key: 'shoe', name: 'The Running Shoe', noun: 'my running shoe', emoji: '👟', size: 300, move: { amp: 150, speed: 2 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.1, len: [45, 85],
          intro: '100 m final. The gun went off. Your shoe exploded.',
          review: '"New world record! 60% tape." — The Commentator' },
        { key: 'skate', name: 'The Skateboard', noun: 'my skateboard', emoji: '🛹', size: 310, bounce: { h: 46, speed: 3.6 }, cracks: 6, every: 1.45, maxOpen: 4, drain: 4.4, len: [45, 85],
          intro: 'Skateboarding is an Olympic sport now. Your board did not get the memo.',
          captions: ['KICKFLIP', 'SICK TRICK', 'RAD', 'GNARLY', 'TUBULAR'],
          review: '"Ten out of ten. Gnarly." — The Judges' },
        { key: 'glove', name: 'The Boxing Glove', noun: 'my boxing glove', emoji: '🥊', size: 300, type: 'leak', gas: '#fff6dc', shake: 3, cracks: 6, every: 1.4, maxOpen: 4, drain: 3.9, len: [45, 85],
          intro: 'Round 12. The glove is falling apart. So is the boxer.',
          review: '"Float like a butterfly, tape like a bee." — The Coach' },
        { key: 'medal', name: 'Your Gold Medal', noun: 'my gold medal', emoji: '🥇', size: 300, sway: { amp: 0.3, speed: 2.4 }, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.1, len: [45, 85],
          intro: 'You bit it for the photo, like the pros do. It cracked.',
          captions: ['GOLD!', 'CHAMPION', 'WORLD RECORD', 'PODIUM', 'NUMBER ONE'],
          review: '"Still tastes like victory." — You' },
        { key: 'flame', name: 'The Olympic Flame', noun: 'the Olympic flame', emoji: '🔥', size: 320, pulse: true, shake: 1.5, cracks: 7, every: 1.35, maxOpen: 4, drain: 4.1, len: [50, 90],
          intro: "The Olympic flame is cracking. Don't ask how fire cracks. Just tape it.",
          captions: ['LIT', 'ON FIRE', 'BURNING BRIGHT', 'LET THE GAMES BEGIN', 'GOLD!'],
          review: '"Burns brighter than ever. Smells like tape." — The Announcer' },
      ] },
    { id: 'space', name: 'Space Travel', emoji: '🚀', color: '#7b3ff2', bg: 'space', trophy: ['🌠', 'Space Cadet'],
      story: 'NASA picked you for the mission. Not for your skills. You just had the most tape.',
      outro: "Mission accomplished. Houston says you're the most taped astronaut in history.",
      jobs: [
        { key: 'kittinger', name: "Kittinger's Pressure Suit", noun: "Joe Kittinger's pressure suit", emoji: '👨‍🚀', size: 260,
          type: 'leak', gas: '#eaf6ff', fall: { from: 102800, chute: 17500 }, cracks: 6, every: 1.5, maxOpen: 3, drain: 4, len: [45, 85],
          intro: '1960. 102,800 ft. Open gondola. One duct-taped pressure suit. JUMP.',
          tip: 'KEEP THE SUIT SEALED!',
          captions: ['AIRTIGHT', 'PRESSURIZED', 'SPACE DIVER', 'HOLD MY HELMET', 'SKY HIGH', "FREE FALLIN'"],
          review: '"Record stood for 52 years. So did the tape." — Mission Control' },
        { key: 'job8', name: 'The Rocket', noun: 'a rocket', emoji: '🚀', size: 320, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.5, shake: 5, len: [55, 100],
          intro: 'Houston, we have a problem. Houston, we have TAPE.',
          review: '"Astronauts actually did this in 1970. Look it up." — NASA' },
        { key: 'satellite', name: 'The GPS Satellite', noun: 'a GPS satellite', emoji: '🛰️', size: 310, spin: 0.45, cracks: 7, every: 1.4, maxOpen: 4, drain: 4.4, len: [45, 85],
          intro: 'GPS is down. A billion phones just said "recalculating".',
          review: '"Recalculating... Recalculated." — Your GPS' },
        { key: 'ufo', name: 'A Crashed UFO', noun: 'a crashed UFO', emoji: '🛸', size: 310, type: 'leak', gas: '#9dff6a', move: { amp: 130, speed: 1.4 }, cracks: 6, every: 1.4, maxOpen: 4, drain: 4.2, len: [50, 90],
          intro: "Aliens crashed into the space station. They don't have tape on their planet.",
          captions: ['FIRST CONTACT', 'ALIEN APPROVED', 'INTERGALACTIC', 'TAKE ME TO YOUR TAPE'],
          review: '"👽👍" — The Alien' },
        { key: 'job10', name: 'The Moon', noun: 'the Moon', emoji: '🌕', size: 320, type: 'leak', liquid: '#ffd84a', cracks: 7, every: 1.3, maxOpen: 4, drain: 4.3, spin: -0.25, len: [55, 100],
          intro: 'The Moon is leaking cheese. Scientists are baffled.',
          review: '"One small strip for man..." — Neil' },
      ] },
    { id: 'world', name: 'Save The World', emoji: '🌍', color: '#e5322b', bg: 'fine', trophy: ['🦸', 'Superhero'],
      story: 'Breaking news: the whole world is falling apart. Scientists recommend... tape.',
      jobs: [
        { key: 'iceberg', name: 'The Last Iceberg', noun: 'the last iceberg', emoji: '🧊', size: 300, type: 'leak', liquid: '#9fe6ff', cracks: 6, every: 1.35, maxOpen: 4, drain: 4.2, len: [55, 100],
          intro: "It's melting. The polar bears are counting on you.",
          review: '"Thank you." — A Polar Bear 🐻‍❄️' },
        { key: 'moai', name: 'An Ancient Statue', noun: 'an ancient statue', emoji: '🗿', size: 310, shake: 3.5, cracks: 7, every: 1.3, maxOpen: 4, drain: 4.4, len: [55, 100],
          intro: 'It stood for 800 years. Then a tourist leaned on it for a selfie.',
          captions: ['ANCIENT', 'HISTORIC', 'MUSEUM QUALITY', 'UNESCO APPROVED'],
          review: '"🗿" — The Statue' },
        { key: 'hourglass', name: 'Time Itself', noun: 'time itself', emoji: '⏳', size: 300, type: 'leak', liquid: '#e9c46a', sway: { amp: 0.2, speed: 1.2 }, cracks: 7, every: 1.3, maxOpen: 4, drain: 4.3, len: [50, 90],
          intro: 'Time is leaking out. We are running out of it. Literally.',
          review: '"Took you long enough." — Father Time' },
        { key: 'trex', name: 'A Real T-Rex', noun: 'a real T-Rex', emoji: '🦖', size: 300, move: { amp: 140, speed: 1.5 }, bounce: { h: 18, speed: 7 }, cracks: 7, every: 1.3, maxOpen: 4, drain: 4.6, len: [50, 90],
          intro: 'Scientists brought back dinosaurs. This one is falling apart. And running.',
          review: '"RAWR." — The T-Rex (it means thank you)' },
        { key: 'job11', name: 'PLANET EARTH', noun: 'PLANET EARTH', emoji: '🌍', size: 340, type: 'leak', liquid: '#ff5a1f', cracks: 9, every: 1.25, maxOpen: 4, drain: 4.6, spin: 0.3, shake: 2, len: [60, 105],
          intro: 'Final boss. The whole planet is cracking. No pressure.',
          review: '"Humanity saved. By tape." — Literally Everyone' },
      ] },
  ];

  // One run goes through every stage in order; each job knows its stage and its number in it (JOB 2-3).
  DT.LEVELS = DT.STAGES.flatMap((S, s) => S.jobs.map((L, k) => Object.assign(L, { stage: s, no: k + 1, captions: L.captions || S.captions })));
  DT.STAGES.forEach((S) => { S.start = DT.LEVELS.indexOf(S.jobs[0]); });
  // Jobs made in the Job Builder (custom: true) belong to no stage.
  DT.jobLabel = (L) => (L.custom ? DT.tr('DIY') : `${L.stage + 1}-${L.no}`);

  // Resolve ?job= / ?stage= once LEVELS exist. Returns { kind:'job', i } or { kind:'stage', s } or null.
  DT.testStart = () => {
    if (!DT.TEST) return null;
    const { job, stage } = DT.TEST_QS;
    if (job != null && job !== '') {
      const m = String(job).match(/^(\d+)(?:-(\d+))?$/);
      if (!m) return null;
      if (m[2] != null) {
        const s = Number(m[1]) - 1, no = Number(m[2]);
        const S = DT.STAGES[s];
        if (!S || no < 1 || no > S.jobs.length) return null;
        return { kind: 'job', i: S.start + no - 1 };
      }
      const i = Number(m[1]);
      return i >= 0 && i < DT.LEVELS.length ? { kind: 'job', i } : null;
    }
    if (stage != null && stage !== '') {
      const s = Number(stage) - 1;
      return s >= 0 && s < DT.STAGES.length ? { kind: 'stage', s } : null;
    }
    return null;
  };

  // The stage map's last tile, after every real stage: a teaser for the next one.
  DT.COMING_SOON = { emoji: '🚧', name: 'Coming Soon', note: 'More tape on the way!', toast: '🚧 COMING SOON! THE TAPE IS STILL DRYING.' };

  DT.CAPTIONS = {
    fix: ['FIXED IT', 'NAILED IT', 'PROFESSIONAL', 'TRUST ME BRO', 'ENGINEERING', 'PERFECTION', 'STRONK', 'EZ', 'NO NOTES',
      'HANDYMAN', 'BIG BRAIN', 'STICKY!', "THAT'LL HOLD", 'CERTIFIED', 'ABSOLUTE UNIT', 'GOOD AS NEW (NOT)', 'STONKS'],
    multi: ['', '', 'DOUBLE TAPE!', 'TRIPLE TAPE!!', 'TAPE-TACULAR!!!', 'UNSTOPPABLE!!!!', 'GODLIKE TAPING'],
    partial: ['NEEDS MORE TAPE', 'KEEP GOING', 'ALMOST...', 'MORE!'],
    sloppy: ['FINALLY', 'EVENTUALLY', 'GOT THERE', 'GOOD ENOUGH', 'TOOK A WHILE', 'TWO-STRIP SPECIAL'],
    waste: ['preventive maintenance', 'just in case', 'sure, why not', 'more tape = more fixed', "that'll buff right out",
      'decorative tape', 'for luck', 'tape is love', 'it builds character'],
    speed: ['SPEEDRUN!', 'FAST HANDS', 'ZOOM', 'NYOOM'],
    pretaped: ['PRE-TAPED 🧠', 'GALAXY BRAIN 🧠', 'SAW IT COMING 🧠'],
    danger: ['THIS IS FINE 🔥', 'UH OH', "IT'S SO OVER", 'HURRY!!!'],
    spreading: ["IT'S SPREADING!", 'TICK TOCK ⏰', 'FIX IT BRO 😤', "IT'S GETTING WORSE", 'LEAKING FASTER!', 'BRO??'],
    fail: ['SKILL ISSUE', 'BRUH', 'EMOTIONAL DAMAGE', 'F IN THE CHAT', "IT'S SO OVER", 'NOT ENOUGH TAPE', 'MISSION FAILED'],
    failSub: ['Should have used more tape.', 'The tape was RIGHT THERE.', 'Have you tried... taping it?', 'Your warranty is void.',
      'Pro tip: the tape goes ON the crack.', 'Even Grandma could have fixed that.'],
    paused: ['The cracks will wait. Probably.', 'Tape break. Union rules. 🧻', 'Even duct tape needs a breather.',
      'Time is frozen. The leaks are not impressed.', 'Go hydrate. The tape will be here.'],
    doge: ['wow', 'such tape', 'very fix', 'much sticky', 'so repair', 'amaze', 'very engineer', 'many strip'],
    bind: ['HOLDING!', 'STRAPPED!', 'TOGETHER AGAIN', 'BONDED', 'TIGHT!'],
    air: ['you taped the air', "that's air, bro", 'missed the boat. literally.'],
    sameSide: ['ACROSS THE GAP!', 'OTHER SIDE TOO!'],
    share: ['Just fixed {it} with duct tape. Engineers HATE this one trick.', 'Fixed {it} with nothing but duct tape and confidence.',
      '{it}: fixed. Warranty: void. 🧻', 'They said {it} was beyond repair. They never met duct tape.',
      'Duct tape 1, {it} 0.', '{it} is now 90% duct tape and 100% fixed.'],
  };

  DT.STAR_NOTES = [
    '',
    'Technically fixed. Legally questionable.',
    'Held together by hopes and prayers.',
    "It works. Don't touch it.",
    'Solid work. Barely wobbles.',
    'FLAWLESS. Absolute legend.',
  ];

  // Result-card reactions: a sticker face peeking over the card + emoji raining behind it. fixed[] is indexed by stars.
  // Party/happy rain floats up, sad/cry rain falls down.
  DT.REACTIONS = {
    fixed: [
      null,
      { mood: 'sad', count: 8, faces: ['🥴', '😰', '🤡', '🤦'], rain: ['💦', '🤡', '🧻', '😰'] },
      { mood: 'sad', count: 8, faces: ['😬', '😕', '🙈', '😓'], rain: ['😬', '💦', '🩹', '🙈'] },
      { mood: 'happy', count: 8, faces: ['🙂', '😅', '👍', '🙃'], rain: ['👍', '🩹', '🙂', '✨'] },
      { mood: 'happy', count: 12, faces: ['😁', '😄', '🙌', '😏'], rain: ['✨', '👍', '😁', '💪', '🎉'] },
      { mood: 'party', count: 20, faces: ['🤩', '🥳', '😎', '🤯', '😍'], rain: ['🎉', '✨', '💯', '🔥', '🥳', '👑', '🎊'] },
    ],
    broken: { mood: 'cry', count: 12, faces: ['😱', '😵', '😨', '🙀', '😧'], rain: ['😭', '💔', '💀', '💧', '🧻'] },
    lastLife: { mood: 'cry', count: 14, faces: ['😭', '😩', '😫', '🥺', '😰'], rain: ['😭', '💔', '💀', '💧', '🧻'] },
    stage: { mood: 'party', count: 22, faces: ['🥳', '😎', '🤩', '🙌'], rain: ['🎉', '✨', '🎊', '⭐', '🧻'] },
    win: { mood: 'party', count: 26, faces: ['👑', '🥳', '🏆', '😎'], rain: ['🎉', '🏆', '👑', '🌍', '✨', '🎊'] },
    lose: { mood: 'cry', count: 16, faces: ['💀', '😭', '🤡', '😵'], rain: ['💀', '😭', '⚰️', '🧻', '💔'] },
  };

  DT.RANKS = [
    [0, 'Unpaid Intern 🧃'],
    [3500, 'Garage Wizard 🔧'],
    [10000, 'Certified Duct Tape Technician 🛠️'],
    [20000, 'NASA Engineer (Apollo 13 tier) 🚀'],
    [30000, 'Duct Tape Deity 👑'],
    [60000, 'Galactic Tape Overlord 🌌'],
    [120000, 'Multiverse Tape Legend 🌀'],
    [200000, 'Literally Made Of Tape 🧻'],
  ];

  DT.rankFor = (score) => {
    let rank = DT.RANKS[0][1];
    for (const [min, name] of DT.RANKS) if (score >= min) rank = name;
    return rank;
  };

  const { track } = DT.i18n;
  track(DT.STAGES, ['name', 'story', 'outro', 'captions'], 'stage');
  track(DT.LEVELS, ['name', 'noun', 'intro', 'tip', 'review', 'captions'], 'job');
  track(DT.LEVELS.map((L) => L.cut), ['line', 'done'], 'job.cut');
  track(DT.LEVELS.map((L) => L.fall), ['done'], 'job.fall');
  track([DT.COMING_SOON], ['name', 'note', 'toast'], 'comingSoon');
  track([DT.CAPTIONS], Object.keys(DT.CAPTIONS), 'captions');
  track([DT], ['STAR_NOTES'], 'starNote');
  track(DT.RANKS, [1], 'rank');
})();
