# Interface contract (common rules)

This document records the shared rules the team agreed on in issue #5.
The code already cites these sections (`logic.js`, `rooms.js`, `items.js`,
`ui.js`, `render.js`, `main.js`); this file is the written contract behind
those citations. When a rule changes, update this file in the same PR.

## 1. File ownership

Each file has one owner. Other members read it through its exports and do
not edit it without the owner's review.

| Owner | Files |
| --- | --- |
| Member 1 (player & combat) | `src/player.js`, `src/projectile.js` |
| Member 2 (enemies & boss) | `src/enemy.js`, `src/boss.js`, `src/season-combat.js`, `src/season-loadouts.js`, `src/monster-animation.js`, `src/boss-patterns.js` (PR #50) |
| Member 3 (rooms, items, music) | `src/rooms.js`, `src/items.js`, `src/music.js`, `src/sfx.js` (PR #70) |
| Member 4 (progression, UI, story) | `src/game.js`, `src/render.js`, `src/ui.js`, `src/story.js` |
| Shared | `src/logic.js` (shared helpers, see §2.3); `src/main.js`, `index.html` (shared entry points, common rules 1.1 / CODEOWNERS) |

## 2. Shared rules

### 2.3 Fixed decisions and shared helpers

- The item set is fixed at three kinds (`repair-kit`, `power-cell`,
  `rapid-core`). Items are picked up by walking over them; there is no
  choose-one-of-three step.
- Collision uses one shared helper: `blocked()` / `resolveCircle()` in
  `src/logic.js`. The player, enemies, bosses and bullets all use the
  same rule; nobody keeps a local copy.
- Enemy spawn positions must be at least 230px from the player and not
  inside a block (`spawnPosition()` in `rooms.js`).

### 2.4 Data shapes have one owner

- The owner of a data shape defines it; everyone else only reads it.
- Room data is defined by Member 3 in `rooms.js`: the base fields
  (`name`, `season`, `blocks`, `musicId`) plus `exit`, `spawn`, `log`,
  `itemSpots`, `enemyCount`, `boss`. `game.js` reads this shape and does
  not invent its own.
- Blocks are `[x, y, w, h, kind?]`; a missing `kind` uses the season's
  default obstacle look. Water kinds are `stream`, `water`, `pool`,
  `frozen`; everything else is solid (see §4).
- Record positions live in `rooms.js`; record text lives in `story.js`
  (Member 4). Record ids follow story order: spring 1, summer 2,
  autumn 3, winter 4.

### 2.5 Numbers live in exactly one file

- A gameplay number is written in one place only. Item effects and
  values live in `items.js`; nobody copies them into another file.
- Display code reuses the source value instead of restating it (for
  example, item label colors reuse the sprite glow colors).
- `ui.js` reads game data and displays it. It never changes numbers.

## 3. Draw order

`render.js` sets the order only; each owner draws their own things.

1. Room (floor, walls, exit, records, items) — `drawRoom`
2. Item labels — `drawItemLabels`
3. Enemies and boss — `drawRoomEnemy`, `drawRoomBoss`
4. Bullets (player shots as fireballs, enemy shots as iceballs)
5. Player — `drawPlayer` (blinks while invincible)
6. Boss health bar, pickup toast

## 4. Play area and collision

- Canvas is 960×540. The play area inside the walls is x 40–920,
  y 48–492 (`PLAY_AREA` in `logic.js`).
- Movement collision: circles (player r12, chaser r14, shooter r13,
  bosses r42–48) are blocked by the walls and by every block, water
  included.
- Bullet collision (decided in #43, PR #60): bullets pass
  over water kinds (`stream`, `water`, `pool`, `frozen`) and are
  stopped by every other block kind by default. Movement collision is
  unchanged by this rule.

## 5. Input contract

`main.js` fills one input object; `updatePlayer` reads it. Nothing else
writes to it.

```js
const input = {
  keys: new Set(),          // KeyboardEvent.code values held right now
  aim: { x, y },            // mouse position in canvas pixels
  firing: false,            // left mouse button held
};
```

- The game loop caps `dt` at 0.05s and calls `game.update(dt, input)`.
- `game.js` has no DOM access, so it can be tested with `node --test`.
  Tests pass a fixed `random` function so spawns are deterministic.

## 6. Game states and room flow

- States: `title`, `playing`, `log`, `ending`, `over`, `victory`.
  Reading a record enters `log`, which pauses the room (PR #58).
  Closing the final record enters `ending` — a white fade into the
  credits, then `victory` (PR #68, #56).
- A room is cleared when no enemies remain and the boss (if any) is
  defeated. The exit works only after the room is cleared and, in a
  record room, after the record has been read (PR #68).
- Records stay dormant until their room is cleared, then ignite
  (ignition visuals in PR #57); the winter record is the ending
  trigger, wired in `game.js` (PR #68).
- The player keeps HP and item upgrades across rooms; only the position
  resets. `R` starts a fresh run after game over or victory, and skips
  the ending fade; it acts on a fresh press only, so holding `R` never
  chains the skip into a restart (PR #68).

## 7. Sound

- Music defaults to ON. `M` toggles it off (`setMusicEnabled` in
  `music.js`). Browsers block audio before the first click, so the
  title screen may be silent until the game starts; that is the
  autoplay policy, not a bug.
- Sound effects are synthesized in `sfx.js` (no audio files) and
  default to ON; `N` toggles them (PR #70).
- Each room has one track (`assets/music/<musicId>.mp3`), plus the
  ending credits theme (`assets/music/ending.mp3`, "Where the Map
  Ends", generated with Gemini); `game.js`
  calls `playMusic(layout.musicId)` when a room loads. A missing file
  only logs a warning; the game never stops for music.
