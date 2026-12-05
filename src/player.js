import { makeProjectile } from './projectile.js';
import { blocked, resolveCircle } from './logic.js';

const FRAME_SIZE = 48;
const SPRITE_SCALE = 1.5;
const DRAW_SIZE = FRAME_SIZE * SPRITE_SCALE;
const STEP_SECONDS = 0.13;
const SIDE_POSE_SECONDS = 0.09;
const SIDE_LEG_START = 40;
const ATTACK_FEET_START = 38;
const ATTACK_POSE_SECONDS = 0.12;
const HIT_POSE_SECONDS = 0.18;

// Shift blink (#61): a short reposition dash with brief invincibility.
export const BLINK_DISTANCE = 130;
export const BLINK_COOLDOWN_SECONDS = 3;
export const BLINK_INVINCIBLE_SECONDS = 0.15;
const BLINK_TRAIL_SECONDS = 0.3;

// Columns in sua.png: down, up, left, right.
const DIRECTION = { down: 0, up: 1, left: 2, right: 3 };
// Wand tips in the four 48x48 attack frames.
const WAND_TIP = [
  { x: 24, y: 40 }, { x: 24, y: 11 }, { x: 8, y: 27 }, { x: 39, y: 27 }
];

const playerSprite = typeof Image === 'undefined' ? null : new Image();
const combatSprite = typeof Image === 'undefined' ? null : new Image();

if (playerSprite) {
  playerSprite.src = new URL('../assets/player/sua.png', import.meta.url).href;
  combatSprite.src = new URL('../assets/player/sua-combat.png', import.meta.url).href;
}
export function createPlayer() {
  const maxHp = 100;
  return { x: 110, y: 270, r: 12, hp: maxHp, maxHp, speed: 185,
    damage: 20, fireInterval: 0.3, cooldown: 0, invincible: 0, facing: DIRECTION.down, walkTime: 0,
    attackTime: 0, attackFacing: DIRECTION.down, hitTime: 0, hitFacing: DIRECTION.down,
    blinkCooldown: 0, blinkTrail: [], prevShift: false, blinkUnlocked: false, moveFacing: DIRECTION.down,
    // Record abilities (#8): 2nd record = Mana Shield, 3rd = Paralysis shots.
    shieldUnlocked: false, shield: 0, shieldMax: 30, shieldDelay: 0,
    paralyzeUnlocked: false, shotCount: 0,
    lastObservedHp: maxHp };
}

export function showPlayerHitPose(player) {
  player.hitFacing = player.facing;
  player.hitTime = HIT_POSE_SECONDS;
  player.attackTime = 0;
}

export function updatePlayer(player, input, blocks, dt) {
  player.attackTime = Math.max(0, (player.attackTime ?? 0) - dt);
  player.hitTime = Math.max(0, (player.hitTime ?? 0) - dt);

  // The game loop owns damage and invincibility. React to applied HP loss.
  if (player.hp < player.lastObservedHp) {
    showPlayerHitPose(player);
  }
  player.lastObservedHp = player.hp;

  let dx = 0, dy = 0;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) dx += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft'))  dx -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown'))  dy += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp'))    dy -= 1;
  // Normalize so diagonal speed equals straight speed

  const len = Math.hypot(dx, dy);       
  if (len > 0) { dx /= len; dy /= len; } 

  if (len > 0) {
    if (dx !== 0) {
      player.facing = dx < 0 ? DIRECTION.left : DIRECTION.right;
    } else {
      player.facing = dy < 0 ? DIRECTION.up : DIRECTION.down;
    }
    player.moveFacing = player.facing; // last movement direction (blink uses this)
    player.walkTime += dt;
  } else {
    player.walkTime = 0;
  }

  // Blink (#61): Shift dashes in Sua's movement facing direction
  // (moveFacing — not the mouse aim, not the attack pose; firing while
  // standing still turns her sprite but not her blink). The dash
  // steps along that line and
  // lands on the farthest clear spot within BLINK_DISTANCE: a thin
  // obstacle is crossed over, a thick one stops her in front of it,
  // and the landing spot is never inside an obstacle.
  player.blinkCooldown = Math.max(0, (player.blinkCooldown ?? 0) - dt);
  // Mana Shield: recharges 4 s after the last damage taken, 12 per second.
  if (player.shieldUnlocked) {
    if (player.shieldDelay > 0) player.shieldDelay -= dt;
    else player.shield = Math.min(player.shieldMax, player.shield + 12 * dt);
  }
  player.blinkTrail = (player.blinkTrail ?? [])
    .map((g) => ({ ...g, age: g.age + dt }))
    .filter((g) => g.age < BLINK_TRAIL_SECONDS);
  const shiftHeld = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  if (player.blinkUnlocked && shiftHeld && !player.prevShift && player.blinkCooldown <= 0) {
    const spriteFacing = player.moveFacing ?? player.facing;
    let bx = 0, by = 0;
    if (spriteFacing === DIRECTION.left) bx = -1;
    else if (spriteFacing === DIRECTION.right) bx = 1;
    else if (spriteFacing === DIRECTION.up) by = -1;
    else by = 1;
    const startX = player.x, startY = player.y;
    const step = player.r / 2;
    let landX = startX, landY = startY;
    for (let d = step; d <= BLINK_DISTANCE; d += step) {
      const nx = startX + bx * d, ny = startY + by * d;
      if (!blocked(nx, ny, player.r, blocks || [])) { landX = nx; landY = ny; }
    }
    const travelled = Math.hypot(landX - startX, landY - startY);
    player.x = landX; player.y = landY;
    if (travelled > 0) {
      player.blinkTrail = [
        { x: startX, y: startY, age: 0 },
        { x: (startX + player.x) / 2, y: (startY + player.y) / 2, age: 0 },
        { x: player.x, y: player.y, age: 0 },
      ];
      player.invincible = Math.max(player.invincible, BLINK_INVINCIBLE_SECONDS);
      player.blinkCooldown = BLINK_COOLDOWN_SECONDS;
      player.blinkFx = true; // game.js plays the blink sound and clears this
    }
  }
  player.prevShift = shiftHeld;

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Walls and blocks: push the player out after moving.
  // resolveCircle also clamps to the play area, so the old local clamp is gone.
  resolveCircle(player, blocks || []);

  // Count down invincibility
  player.invincible = Math.max(0, player.invincible - dt);
  // Fire
  player.cooldown -= dt;
  if (input.firing && player.cooldown <= 0) {
    player.cooldown = player.fireInterval;
    const aimX = input.aim.x - player.x;
    const aimY = input.aim.y - player.y;
    const facing = Math.abs(aimX) >= Math.abs(aimY)
      ? (aimX < 0 ? DIRECTION.left : DIRECTION.right)
      : (aimY < 0 ? DIRECTION.up : DIRECTION.down);
    if (player.hitTime === 0) {
      player.attackTime = ATTACK_POSE_SECONDS;
      player.attackFacing = facing;
      if (len === 0) player.facing = player.attackFacing;
    }
    const tip = WAND_TIP[facing];
    let shotX = player.x - DRAW_SIZE / 2 + tip.x * SPRITE_SCALE;
    let shotY = player.y + player.r - DRAW_SIZE + tip.y * SPRITE_SCALE;
    const angle = Math.atan2(input.aim.y - shotY, input.aim.x - shotX);
    // The wand tip can sit inside a wall when Sua hugs an end wall, which
    // would kill the bullet on its first frame even for diagonal shots
    // aimed into the room. Walk the spawn point along the aim direction
    // to the first clear spot (falling back to Sua's center).
    if (blocked(shotX, shotY, 3, blocks)) {
      let clear = false;
      for (let d = 3; d <= 36 && !clear; d += 3) {
        const cx = shotX + Math.cos(angle) * d;
        const cy = shotY + Math.sin(angle) * d;
        if (!blocked(cx, cy, 3, blocks)) { shotX = cx; shotY = cy; clear = true; }
      }
      if (!clear) { shotX = player.x; shotY = player.y; }
    }
    const bullet = makeProjectile(shotX, shotY, angle, 520, false, player.damage);
    player.shotCount = (player.shotCount ?? 0) + 1;
    // Paralysis (3rd record): every 4th shot stuns what it hits.
    if (player.paralyzeUnlocked && player.shotCount % 4 === 0) bullet.paralyze = true;
    return bullet;
  }
 
  return null; // No shot this frame
}

export function drawPlayer(ctx, player, seconds = 0) {
  // Blink ghost trail (#61): fading afterimages along the dash path.
  for (const g of player.blinkTrail ?? []) {
    ctx.save();
    ctx.globalAlpha = 0.35 * (1 - g.age / BLINK_TRAIL_SECONDS);
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.arc(g.x, g.y, player.r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Mana Shield: a cyan ring while shield remains, plus a shield bar.
  if (player.shieldUnlocked && player.shield > 0) {
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.45 * (player.shield / player.shieldMax);
    ctx.strokeStyle = '#6fd8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (player.shieldUnlocked) {
    const w = 30;
    ctx.save();
    ctx.fillStyle = 'rgba(24, 39, 51, 0.6)';
    ctx.fillRect(player.x - w / 2, player.y - player.r - 23, w, 4);
    ctx.fillStyle = '#6fd8ff';
    ctx.fillRect(player.x - w / 2, player.y - player.r - 23, w * Math.max(0, player.shield / player.shieldMax), 4);
    ctx.restore();
  }
  // Blink cooldown bar above Sua; full and bright when ready.
  if ((player.blinkCooldown ?? 0) > 0 || (player.blinkTrail ?? []).length > 0) {
    const w = 30;
    const frac = 1 - (player.blinkCooldown ?? 0) / BLINK_COOLDOWN_SECONDS;
    ctx.save();
    ctx.fillStyle = 'rgba(24, 39, 51, 0.6)';
    ctx.fillRect(player.x - w / 2, player.y - player.r - 16, w, 4);
    ctx.fillStyle = frac >= 1 ? '#bfe9ff' : '#5aa7c7';
    ctx.fillRect(player.x - w / 2, player.y - player.r - 16, w * frac, 4);
    ctx.restore();
  }
  const combatReady = combatSprite?.complete && combatSprite.naturalWidth > 0;
  const showingHit = combatReady && player.hitTime > 0;
  if (!showingHit && player.invincible > 0 && Math.floor(seconds * 10) % 2 === 0) {
    return;
  }

  ctx.save();

  const playerReady = playerSprite?.complete && playerSprite.naturalWidth > 0;
  const showingCombat = combatReady && (showingHit || player.attackTime > 0);
  if (showingCombat || playerReady) {
    ctx.translate(player.x - DRAW_SIZE / 2, player.y + player.r - DRAW_SIZE);
    ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
    ctx.imageSmoothingEnabled = false;
  }

  if (showingCombat) {
    const column = showingHit ? player.hitFacing : player.attackFacing;
    const sourceX = column * FRAME_SIZE;
    if (!showingHit && player.walkTime === 0 && playerReady) {
      const feetHeight = FRAME_SIZE - ATTACK_FEET_START;
      ctx.drawImage(combatSprite, sourceX, 0, FRAME_SIZE, ATTACK_FEET_START,
        0, 0, FRAME_SIZE, ATTACK_FEET_START);
      ctx.drawImage(playerSprite, sourceX, ATTACK_FEET_START, FRAME_SIZE, feetHeight,
        0, ATTACK_FEET_START, FRAME_SIZE, feetHeight);
      // The downward wand crystal extends into the idle-feet crop.
      if (column === DIRECTION.down) {
        ctx.drawImage(combatSprite, sourceX + 22, ATTACK_FEET_START, 4, 4,
          22, ATTACK_FEET_START, 4, 4);
      }
    } else {
      ctx.drawImage(combatSprite, sourceX, showingHit ? FRAME_SIZE : 0, FRAME_SIZE, FRAME_SIZE,
        0, 0, FRAME_SIZE, FRAME_SIZE);
    }
  } else if (playerReady) {
    const column = player.facing;
    const sideways = column === DIRECTION.left || column === DIRECTION.right;
    let row = 0;

    // Row 0 is idle. Side directions use four walk poses instead of two.
    if (player.walkTime > 0) {
      const poseSeconds = sideways ? SIDE_POSE_SECONDS : STEP_SECONDS;
      const poseCount = sideways ? 4 : 2;
      row = 1 + Math.floor(player.walkTime / poseSeconds) % poseCount;
    }

    const sourceX = column * FRAME_SIZE;
    const sourceY = row * FRAME_SIZE;

    if (sideways && row % 2 === 1) {
      // Lower the upper body on contact poses while keeping the feet planted.
      const upperHeight = SIDE_LEG_START - 1;
      ctx.drawImage(playerSprite, sourceX, sourceY, FRAME_SIZE, upperHeight,
        0, 1, FRAME_SIZE, upperHeight);
      const legHeight = FRAME_SIZE - SIDE_LEG_START;
      ctx.drawImage(playerSprite, sourceX, sourceY + SIDE_LEG_START, FRAME_SIZE, legHeight,
        0, SIDE_LEG_START, FRAME_SIZE, legHeight);
    } else {
      ctx.drawImage(playerSprite, sourceX, sourceY, FRAME_SIZE, FRAME_SIZE,
        0, 0, FRAME_SIZE, FRAME_SIZE);
    }
  } else {
    ctx.fillStyle = '#f3e9d2';
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
