# DUCT TAPE FIXES EVERYTHING™

A silly browser game where you slap duct tape over cracks before things explode. Meme fonts, trophy unlocks, stage stories, shareable screenshots/reels, and a Job Builder for custom missions.

## Play

Open `index.html` in Chrome, Edge, or Firefox.

- Double-click the file, or
- Serve the folder locally, e.g. `python -m http.server`

No build step and no install. Progress (stars, trophies, style picks) is stored in `localStorage`.

## How to play

1. Drag to rip a strip of tape, then release to slap it on a crack.
2. Prefer **one strip per crack** for combos and five-star scores.
3. Fix everything before integrity hits zero.

Menus on the title screen:

- **Stages** — campaign stories and jobs
- **Style** — backgrounds and tape skins (many unlock with trophies)
- **Trophies** — milestones and silly goals
- **Job Builder** — make a custom job from an emoji or a picture

## Languages

The game auto-detects the browser language and falls back to English. Pick another from the 🌐 button on the title screen.

Supported: English, Español, Português (Brazil), Français, Deutsch, Русский, 简体中文, 日本語.

Override once with `?lang=es` (or `pt`, `fr`, `de`, `ru`, `zh`, `ja`) without changing the saved choice.

## Project layout

```
index.html          main game
builder.html        Job Builder entry shortcut
style.css           UI
js/
  i18n.js           translations + storage helpers
  levels.js         stages, jobs, difficulty ramp, test gate
  game.js           gameplay
  ui.js             menus and screens
  tape.js           tape skins
  backgrounds.js    stage scenery
  trophies.js       achievements
  unlocks.js        stars / style unlocks
  render.js         canvas draw
  reel.js           screenshot + share reel
  audio.js          sounds
  builder.js        Job Builder
  lang/             per-language dictionaries
```

## Difficulty

Per-job timing lives on each job in `js/levels.js` (`every`, `cracks`, `drain`, …).

Stage pressure scales from `DT.RAMP` in the same file (`perStage`, `motionPerStage`). Later stages get a stronger leak ramp and a bit more shake / move / speed.

## Test mode

For trying any stage without campaign progress:

```
index.html?test
index.html?test&stage=12
index.html?test&job=12-3
```

Test mode is password-gated. The repo only stores a SHA-256 of the password, not the password itself. A wrong or cancelled password redirects to the normal URL (no `?test`). Stars and trophies from test runs are not written to your save.

## License

All rights reserved unless otherwise noted.
