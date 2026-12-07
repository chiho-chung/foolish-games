(function () {
  const DT = (window.DT = window.DT || {});

  // localStorage can throw (blocked storage, some built-in browsers on file://); that must never break the game.
  DT.store = {
    get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* not saved, game goes on */ } },
  };

  DT.FLOOR = 200;      // world y of the workbench surface
  DT.OBJ_Y = -10;      // world y of the broken thing
  DT.MAX_LEN = 380;    // longest strip you can rip
  DT.TAPE_ALPHA = 0.55; // tape is see-through so the cracks underneath stay visible
  // An open crack drains `drain` x (start + perSec x seconds open), up to max. Left open `warnAfter` seconds, it screams.
  DT.RAMP = { start: 0.75, perSec: 1.0, max: 6, warnAfter: 1.6 };
  DT.REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  DT.rand = (a, b) => a + Math.random() * (b - a);
  DT.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // A stage is one story line: its own place (bg: background id, shown while "Stage Scenery" is picked) and five jobs
  // that build up to its boss. story: told before its first job. outro: on its STAGE CLEAR card (the last stage ends
  // with the victory screen instead). trophy: [icon, name] for fixing every job in it.
  //
  // Jobs: key: save id for the job's trophy and stars. Never change or reuse one: players' progress is stored under
  // it, and job0-job11 come from the original 12-job order, so they don't match positions anymore.
  // cracks: total cracks, every: seconds between cracks, maxOpen: open at once,
  // drain: integrity lost per second per open crack, len: crack length range, noun: how share captions say it
  // gas: leaks spray air of this color instead of liquid. fall: the job happens in free fall, from `from` ft down to
  // the chute opening at `chute` ft. sway: rocks side to side { amp: radians, speed }. bounce: hops { h: px, speed }.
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
    { id: 'world', name: 'Save The World', emoji: '🌍', color: '#e5322b', bg: 'fine', trophy: ['🦸', 'Main Character'],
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
  DT.LEVELS = DT.STAGES.flatMap((S, s) => S.jobs.map((L, k) => Object.assign(L, { stage: s, no: k + 1 })));
  DT.STAGES.forEach((S) => { S.start = DT.LEVELS.indexOf(S.jobs[0]); });
  DT.jobLabel = (L) => `${L.stage + 1}-${L.no}`;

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
  ];

  DT.rankFor = (score) => {
    let rank = DT.RANKS[0][1];
    for (const [min, name] of DT.RANKS) if (score >= min) rank = name;
    return rank;
  };
})();
