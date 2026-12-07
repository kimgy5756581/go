# Sprite spec

This document records the sprite decisions the team settled in issue #6
and in practice during development. Two sprite routes coexist:

- **Character sprites** (Sua, enemies, bosses) are PNG files under
  `assets/`, drawn scaled with nearest-neighbor sampling
  (`imageSmoothingEnabled = false`) so pixels stay sharp.
- **Room art and small props** (floors, obstacles, trees, streams,
  items, record stars, portals) are drawn in code as pixel data
  (4px cells) in `rooms.js`, with a fixed per-room seed so every load
  looks the same. Static room art is drawn once to an offscreen canvas
  when the room changes and pasted each frame.

## Player (Sua)

- Source: `assets/player/sua.png` (walk) and
  `assets/player/sua-combat.png` (attack/hit poses).
- Frames are 48×48; columns are the four directions (down, up, left,
  right). Drawn at 1.5× scale = 72×72.
- The sprite is anchored at the feet: the hitbox is a circle of r12 at
  the feet, and shots start at the wand tip of the current attack frame.
- The drawn sprite may overlap obstacles visually; collision always
  uses the r12 hitbox, never the sprite box.

## Enemies and bosses

- Sources: PNGs under `assets/enemy/` and `assets/boss/`.
- Hitboxes: chaser r14, shooter r13, bosses r42–48 (base boss r48).
- Boss idle animation cycles base → settle → breathe → settle with the
  roots anchored (`monster-animation.js`).
- A hit flashes the sprite for 0.15s (`flash`), for enemies, bosses and
  the player alike.

## Bullets

- Hitboxes: player bullet r3, enemy bullet r5 (`projectile.js`).
- Visuals are intentionally larger than hitboxes (#42): the drawn core
  radius is the hitbox radius ×2, with a glow at ×2.2 and a short tail.
  Player shots are fireballs; enemy shots are iceballs. Only the
  drawing is bigger — hit detection always uses `bullet.r`.

## Items and records

- Item sprites are drawn in code in `rooms.js`; each item's effect
  label floats above it in the same color as the sprite glow, and a
  toast confirms the pickup.
- Record fragments are drawn in code as pixel maps. A record is gray
  and still while dormant, then ignites gold once its room is cleared;
  the winter record additionally gets a light pillar (PR #52/#57).

## Rules

- Pixel art is never smoothed: any scaled draw keeps
  `imageSmoothingEnabled = false`.
- Visual size and hitbox size are separate decisions. Changing a
  sprite's scale does not change its hitbox unless the PR says so.
- New sprite files go under `assets/<owner-area>/` and are credited in
  the README if they come from outside the team.
