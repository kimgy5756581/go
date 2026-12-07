# Seasons Out of Order

> When someone refused to let spring end, every season lost its way.

A 2D top-down shooter where Sua, the season manager, purifies four broken
seasons — spring, summer, autumn, winter — and follows the letters her
teacher left behind. A fresh implementation using the LAST SIGNAL prototype
as a reference.

## How to run

Requirements: Node.js 20 or later. There are no dependencies to install.

```bash
npm start        # serves the game at http://localhost:3000
npm test         # runs the test suite (node --test)
```

Open http://localhost:3000 in a browser and click the start button on the
title screen.

## How to play

Clear each room to open the way forward. Every season has a mob room and a
boss room — eight rooms in total — and the winter boss room is the finale.
Each season also hides one of the teacher's record fragments: it sits dormant
until the room is cleared, then ignites. Read all four letters and defeat the
winter boss to set the seasons right.

| Input | Action |
| --- | --- |
| WASD | Move |
| Mouse | Aim |
| Click | Shoot |
| E | Read a record fragment (stand close to it) |
| M | Toggle music (off by default) |
| R | Restart after game over or victory |

## What's in the game

- **Rooms** — 8 hand-made rooms, two per season, each with its own layout,
  obstacles and background music. Room exits are portals that brighten once
  the room is cleared.
- **Enemies** — chasers that run Sua down and shooters that fire from range.
- **Bosses** — one per season, each with themed attack patterns (lane
  volleys, charges, radial bursts) and telegraphed attacks.
- **Items** — repair kit (+40 HP), power cell (+8 damage), rapid core
  (fire interval ×0.8). Picked-up items show their effect as a label and a
  short toast.
- **Records** — four letters from Teacher Maven, one per season. A record
  wakes up only after its room is cleared; the winter record is the ending
  trigger.
- **Music** — one track per room, generated with Gemini. Music is off by
  default; press M to turn it on.

## Known limitations

- Record progress is not saved between page loads; each run starts fresh.
- The ending sequence is complete: defeating the winter boss ignites the final record, and reading it and Teacher Maven's final letter plays the white fade, credits, and victory.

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

This project is licensed under the MIT License — see [LICENSE](LICENSE).

Music tracks were generated with Gemini; per-track credits are in
[assets/music/README.md](assets/music/README.md). Sua's sprites
(`assets/player/sua.png`, `assets/player/sua-combat.png`) are PNG assets;
other sprites and room art are
drawn in code as pixel data in this repository.
