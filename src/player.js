import { makeProjectile } from './projectile.js';
import { blocked, resolveCircle } from './logic.js';

export const SHIELD_RECHARGE_DELAY = 4;
const SHIELD_RECHARGE_RATE = 12;
const FRAME_SIZE = 48;
const SPRITE_SCALE = 1.5;
const DRAW_SIZE = FRAME_SIZE * SPRITE_SCALE;
const STEP_SECONDS = 0.13;
const SIDE_POSE_SECONDS = 0.09;
const SIDE_LEG_START = 40;
const ATTACK_FEET_START = 38;
const ATTACK_POSE_SECONDS = 0.12;
const HIT_POSE_SECONDS = 0.18;
const BLINK_DISTANCE = 130;
const BLINK_INVINCIBILITY_SECONDS = 0.15;
const BLINK_COOLDOWN = 3;
const BLINK_EFFECT_SECONDS = 0.16;

// Columns in sua.png: down, up, left, right.
const DIRECTION = { down: 0, up: 1, left: 2, right: 3 };
// Wand tips in the four 48x48 attack frames.
const WAND_TIP = [
  { x: 24, y: 40 }, { x: 24, y: 11 }, { x: 8, y: 27 }, { x: 39, y: 27 }
];

export function wandTip(player, aim) {
  const x = aim ? aim.x - player.x : 0;
  const y = aim ? aim.y - player.y : 0;
  const facing = aim ? (Math.abs(x) >= Math.abs(y)
    ? (x < 0 ? DIRECTION.left : DIRECTION.right)
    : (y < 0 ? DIRECTION.up : DIRECTION.down))
    : player.attackTime > 0 ? player.attackFacing : player.facing;
  const tip = WAND_TIP[facing];
  const tipX = player.x - DRAW_SIZE / 2 + tip.x * SPRITE_SCALE;
  const tipY = player.y + player.r - DRAW_SIZE + tip.y * SPRITE_SCALE;
  return { x: tipX, y: tipY, facing, angle: aim ? Math.atan2(aim.y - tipY, aim.x - tipX) : 0 };
}

const playerSprite = typeof Image === 'undefined' ? null : new Image();
const combatSprite = typeof Image === 'undefined' ? null : new Image();
const shieldSprite = typeof Image === 'undefined' ? null : new Image();

if (playerSprite) {
  playerSprite.src = new URL('../assets/player/sua.png', import.meta.url).href;
  shieldSprite.src = new URL('../assets/player/mana-shield.png', import.meta.url).href;
  combatSprite.src = new URL('../assets/player/sua-combat.png', import.meta.url).href;
}
export function createPlayer() {
  const maxHp = 100;
  return { x: 110, y: 270, r: 12, hp: maxHp, maxHp, speed: 185,
    damage: 20, fireInterval: 0.3, cooldown: 0, invincible: 0, facing: DIRECTION.down, walkTime: 0,
    attackTime: 0, attackFacing: DIRECTION.down, hitTime: 0, hitFacing: DIRECTION.down,
    lastObservedHp: maxHp, moveFacing: DIRECTION.down, moveDx: 0, moveDy: 1,
    beam: { unlocked: false, held: false, cooldown: 0, cast: null },
    shieldUnlocked: false, shield: 0, shieldMax: 30, shieldDelay: 0,
    blinkUnlocked: false, blinkCooldown: 0, shiftHeld: false, blinkEffect: null };
}

export function showPlayerHitPose(player) {
  player.hitFacing = player.facing;
  player.hitTime = HIT_POSE_SECONDS;
  player.attackTime = 0;
}

function tryBlink(player, blocks) {
  const { x, y, r, moveFacing, moveDx, moveDy } = player;
  // Keep the farthest clear landing in range. If the far side is out of range,
  // the last clear point stays on this side of the obstacle.
  for (let distance = 1; distance <= BLINK_DISTANCE; distance++) {
    const nextX = x + moveDx * distance;
    const nextY = y + moveDy * distance;
    if (blocked(nextX, nextY, r, blocks)) continue;
    player.x = nextX;
    player.y = nextY;
  }
  if (player.x === x && player.y === y) return;

  player.blinkCooldown = BLINK_COOLDOWN;
  // Blink grants brief protection without cutting existing hit invincibility short.
  player.invincible = Math.max(player.invincible, BLINK_INVINCIBILITY_SECONDS);
  player.blinkEffect = { x, y, endX: player.x, endY: player.y, facing: moveFacing, remaining: BLINK_EFFECT_SECONDS };
}

export function updatePlayer(player, input, blocks, dt, { casting = false, lockMovement = false } = {}) {
  if (player.shieldUnlocked) {
    const rechargeTime = Math.max(0, dt - player.shieldDelay);
    player.shieldDelay = Math.max(0, player.shieldDelay - dt);
    player.shield = Math.min(player.shieldMax, player.shield + rechargeTime * SHIELD_RECHARGE_RATE);
  }
  player.blinkCooldown = Math.max(0, (player.blinkCooldown ?? 0) - dt);
  const shiftPressed = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  // Holding Shift across frames (including during cooldown) counts as one press.
  const blinkRequested = shiftPressed && !player.shiftHeld;
  player.shiftHeld = shiftPressed;
  if (player.blinkEffect) {
    player.blinkEffect.remaining -= dt;
    if (player.blinkEffect.remaining <= 0) player.blinkEffect = null;
  }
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

  // Firing locks walking input. Blink is handled separately below.
  if (lockMovement) { dx = 0; dy = 0; }
  const len = Math.hypot(dx, dy);       
  if (len > 0) { dx /= len; dy /= len; } 

  if (len > 0) {
    if (dx !== 0) {
      player.facing = dx < 0 ? DIRECTION.left : DIRECTION.right;
    } else {
      player.facing = dy < 0 ? DIRECTION.up : DIRECTION.down;
    }
    // Remember movement separately because a stationary shot can turn the sprite.
    player.moveFacing = player.facing;
    player.moveDx = dx;
    player.moveDy = dy;
    player.walkTime += dt;
  } else {
    player.walkTime = 0;
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Walls and blocks: push the player out after moving.
  // resolveCircle also clamps to the play area, so the old local clamp is gone.
  resolveCircle(player, blocks || []);
  player.invincible = Math.max(0, player.invincible - dt);
  if (player.blinkUnlocked && blinkRequested && player.blinkCooldown === 0) {
    tryBlink(player, blocks || []);
  }
  // Fire
  player.cooldown -= dt;
  if (!casting && input.firing && player.cooldown <= 0) {
    player.cooldown = player.fireInterval;
    const { x, y, facing, angle } = wandTip(player, input.aim);
    let shotX = x;
    let shotY = y;
    if (player.hitTime === 0) {
      player.attackTime = ATTACK_POSE_SECONDS;
      player.attackFacing = facing;
      if (len === 0) player.facing = facing;
    }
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
    return makeProjectile(shotX, shotY, angle, 520, false, player.damage);
  }
 
  return null; // No shot this frame
}

function drawShield(ctx, player) {
  if (!player.shieldUnlocked) return;

  ctx.save();
  if (player.shield > 0) {
    ctx.globalAlpha = 0.25 + 0.45 * player.shield / player.shieldMax;
    const centerX = player.x - 4;
    const centerY = player.y - 23;
    if (shieldSprite?.complete && shieldSprite.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(shieldSprite, Math.round(centerX - DRAW_SIZE / 2),
        Math.round(centerY - DRAW_SIZE / 2), DRAW_SIZE, DRAW_SIZE);
    } else {
      ctx.strokeStyle = '#70e8ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 32, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const width = 30;
  const x = player.x - width / 2;
  const y = Math.max(12, player.y - 74);
  const waiting = player.shieldDelay > 0;
  ctx.fillStyle = '#253243';
  ctx.fillRect(x, y, width, 4);
  ctx.fillStyle = waiting ? '#477685' : '#70e8ff';
  ctx.fillRect(x, y, width * player.shield / player.shieldMax, 4);
  if (waiting) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y - 3, width * (1 - player.shieldDelay / SHIELD_RECHARGE_DELAY), 1);
  }
  ctx.fillStyle = '#e4fbff';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(player.shield)), x + width + 4, y + 2);
  ctx.restore();
}

function drawBlinkBar(ctx, player) {
  if (!player.blinkUnlocked) return;

  const width = 30;
  const x = player.x - width / 2;
  const y = Math.max(20, player.y - 66);
  const ready = 1 - player.blinkCooldown / BLINK_COOLDOWN;
  ctx.save();
  ctx.fillStyle = '#c9a227';
  ctx.fillRect(x, y, width, 4);
  ctx.fillStyle = '#253243';
  ctx.fillRect(x + 1, y + 1, width - 2, 2);
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(x + 1, y + 1, (width - 2) * ready, 2);
  ctx.restore();
}

export function drawPlayer(ctx, player, seconds = 0) {
  const playerReady = playerSprite?.complete && playerSprite.naturalWidth > 0;
  if (player.blinkEffect && playerReady) {
    const { x, y, endX, endY, facing, remaining } = player.blinkEffect;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const progress of [0, 1 / 3, 2 / 3]) {
      ctx.globalAlpha = (0.25 + progress * 0.35) * remaining / BLINK_EFFECT_SECONDS;
      const ghostX = x + (endX - x) * progress;
      const ghostY = y + (endY - y) * progress;
      ctx.drawImage(playerSprite, facing * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE,
        ghostX - DRAW_SIZE / 2, ghostY + player.r - DRAW_SIZE, DRAW_SIZE, DRAW_SIZE);
    }
    ctx.restore();
  }

  const combatReady = combatSprite?.complete && combatSprite.naturalWidth > 0;
  const showingHit = combatReady && player.hitTime > 0;
  if (!showingHit && !player.blinkEffect && player.invincible > 0 && Math.floor(seconds * 10) % 2 === 0) {
    drawShield(ctx, player);
    drawBlinkBar(ctx, player);
    return;
  }

  ctx.save();

  const showingCombat = combatReady && (showingHit || player.attackTime > 0 || player.beam?.cast);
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
  drawShield(ctx, player);
  drawBlinkBar(ctx, player);
}
