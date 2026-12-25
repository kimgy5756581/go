# Seasons Out of Order

[한국어 안내](README.ko.md)

> When someone refused to let spring end, every season lost its way.

A 2D top-down shooter where Sua, the season manager, purifies four broken
seasons — spring, summer, autumn, winter — and follows the letters her
teacher left behind. A fresh implementation using the LAST SIGNAL prototype
as a reference.

It is made for players who enjoy short top-down action games, and for
classmates and instructors reviewing how the team built a complete game
through issues, branches, reviews, and tests.

**▶ Play in your browser (no install): https://kimgy5756581.github.io/go/**

## Trailer

[![Sua trailer: spring forest, Where the Wild Blooms Grow](assets/trailer/sua-trailer-poster.jpg)](assets/trailer/sua-trailer.mp4)

Sua walks the spring forest to *Where the Wild Blooms Grow*, the spring room track. Click the poster to watch the trailer (26 seconds, sound on).

## How to run

Pick whichever is easiest — you only need one of the three:

1. **Browser link (no install):** open
   https://kimgy5756581.github.io/go/ and click **Start**. The opening
   trailer plays first; the **Skip opening** button jumps straight in.
2. **Windows double-click:** install Node.js 20 or later from
   https://nodejs.org, download this repo as a ZIP (green **Code** button →
   **Download ZIP**), unzip it, and double-click `start-game.bat` in the
   unzipped folder. It starts the server and opens the game for you.
3. **Terminal:** in the unzipped folder (the one containing `package.json`),
   run `npm start`, then open http://localhost:3000. There are no
   dependencies to install, so `npm install` is not needed.
   On Windows PowerShell, `npm start` can be blocked by the script
   execution policy (`npm.ps1` cannot be loaded) — run `npm.cmd start`
   instead, or start the server directly with `node server.js`.

```bash
npm test         # runs the test suite (node --test)
```

## How to play

Clear each room and read its record to open the way forward: a room's exit
stays shut until the record has been read. Every season has a mob room and a
boss room — eight rooms in total — and the winter boss room is the finale.
Each season also hides one of the teacher's record fragments: it sits dormant
until the room is cleared, then ignites. In the finale, defeat the winter
boss, read the winter letter, and then read Teacher Maven's final letter to
play the white fade and credits.

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Mouse | Aim |
| Hold mouse button or Z | Shoot |
| E | Read a record fragment (stand close to it) |
| Esc | Close a record |
| Shift | Blink (after the first record) |
| Right-click (hold) | Arcane Beam (after the third record) |
| — | Mana Shield (passive, after the second record) |
| M | Toggle music (on by default) |
| N | Toggle sound effects (on by default) |
| R | Restart after game over or victory; skip the ending credits |

## What's in the game

- **Rooms** — 8 hand-made rooms, two per season, each with its own layout,
  obstacles and background music. Room exits are portals that brighten once
  the room is cleared and its record has been read.
- **Enemies** — chasers that run Sua down, shooters that fire from range,
  assassins that pursue faster and dash, and mages that cast from range.
- **Bosses** — one per season, each with themed attack patterns (lane
  volleys, charges, radial bursts) and telegraphed attacks.
- **Items** — repair kit (+40 HP), power cell (+8 damage), rapid core
  (fire interval ×0.8). Picked-up items show their effect as a label and a
  short toast.
- **Records** — four letters from Teacher Maven, one per season. A record
  wakes up only after its room is cleared. The ending sequence is complete:
  defeating the winter boss ignites the final record, and reading it and
  Teacher Maven's final letter plays the white fade, credits, and victory.
- **Music** — one track per room, generated with Gemini. Music is on by
  default; press M to turn it off.

## Known limitations

- Record progress is not saved between page loads; each run starts fresh.

## Team

| Member | Responsibility |
| --- | --- |
| Member 1 — [@dwkwak0308-jpg](https://github.com/dwkwak0308-jpg) | Player & combat: movement, aiming, shooting, health, bullet collision |
| Member 2 — [@harry9716](https://github.com/harry9716) | Enemies & boss: chaser, shooter, boss patterns, attack hit detection |
| Member 3 — [@kimgy5756581](https://github.com/kimgy5756581) | Rooms, items & music: hand-made maps, spawn positions, items, per-room music |
| Member 4 — [@calvin2001](https://github.com/calvin2001) | Progression, UI, records & story: state transitions, UI, screen integration, story |

## Collaboration

Issue → branch → PR → review → merge. Work is tracked on the
[project board](https://github.com/users/kimgy5756581/projects/1/views/1).
Each PR links its issue, and merges wait for review.

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE). We
chose MIT because it is short and permissive: classmates, instructors, and
other developers may reuse the code and assets with attribution, which fits
an open-source course project meant to be read, run, and built on.

Music tracks were generated with Gemini; per-track credits are in
[assets/music/README.md](assets/music/README.md). Sua's sprite sheets
(`assets/player/sua.png`, `assets/player/sua-combat.png`) were generated and
revised by dwkwak0308-jpg with ChatGPT assistance.
`assets/player/mana-shield.png` was created using OpenAI image generation
(see [assets/player/README.md](assets/player/README.md)). Enemy and boss
sprites (`assets/enemy/`, `assets/boss/*_front_idle_*.png`) were prepared by
harry9716 by cropping transparent sprites from the team's concept sheets.
Boss area-effect frames (`assets/effects/`) were created by harry9716 with
OpenAI ImageGen assistance. Boss defeat frames (`assets/boss/*_boss_death_*.png`)
were generated with OpenAI image generation using the existing boss sprites
as references (see [assets/boss/README.md](assets/boss/README.md)). Room art
and item sprites are drawn in code as pixel data in this repository.
