import { drawBossWarning } from './boss-patterns.js';
import { monsterPose, idleBossFrame } from './monster-animation.js';

const sprites = new Map();

function monsterSprite(entity) {
  if (typeof Image !== 'function') return null;
  const role = entity.profile?.role ?? entity.kind;
  const key = `${entity.season}_${role}`;
  if (!sprites.has(key)) {
    const image = new Image();
    const folder = role === 'boss' ? 'boss' : 'enemy';
    image.src = new URL(`../assets/${folder}/${key}_front_idle_1.png`, import.meta.url).href;
    sprites.set(key, image);
  }
  return sprites.get(key);
}

import { blocked, PLAY_AREA } from './logic.js';
import { makeProjectile } from './projectile.js';
import { createEnemy, drawEnemy, updateEnemy } from './enemy.js';
import { createBoss, drawBoss, updateBoss } from './boss.js';
import { LOADOUTS } from './season-loadouts.js';

export function createRoomEnemy(season, index, x, y, room) {
  const group = LOADOUTS[season]?.groups.find(group => index < group.until);
  if (!group) return createEnemy('chaser', x, y, room);
  const { role, hp, radius } = group;
  if (season === 'winter' && role === 'mage' && index === LOADOUTS.winter.groups[0].until) {
    const enemy = createEnemy('shooter', x, y, room);
    return { ...enemy, season, phase: 'ready', angle: 0, profile: group };
  }
  return { kind: role, season, x, y, r: radius, hp, flash: 0, cooldown: (role === 'assassin' ? group.dashCooldown : 0.5) + (index % 5) * 0.23,
    phase: 'ready', angle: 0, profile: group };
}

export function createRoomBoss(season) {
  const encounter = { nextSummon: 0, reinforcements: [] };
  if (season === 'spring') return { ...createBoss(), ...encounter };
  const profile = LOADOUTS[season]?.boss;
  if (!profile) return null;
  return { kind: 'boss', season, x: 500, y: 270, r: 42, hp: profile.hp, maxHp: profile.hp,
    flash: 0, cooldown: profile.interval, phase: 'ready', attackIndex: 0, angle: 0, volley: 0,
    profile, ...encounter };
}

function isBossShielded(boss) {
  return boss.reinforcements.some(enemy => enemy.hp > 0);
}

// Prefer positions near the boss while keeping the normal spawn distance from the player.
function reinforcementPosition(enemy, boss, player, blocks, reinforcements) {
  const { x, y, w, h } = PLAY_AREA;
  const { r } = enemy;
  const spacing = 32;
  let best = null;
  let bestCost = Infinity;
  for (let cy = y + spacing / 2; cy < y + h; cy += spacing) {
    for (let cx = x + spacing / 2; cx < x + w; cx += spacing) {
      if (blocked(cx, cy, r, blocks)) continue;
      const bossDistance = Math.hypot(cx - boss.x, cy - boss.y);
      const playerDistance = Math.hypot(cx - player.x, cy - player.y);
      if (bossDistance < boss.r + r + 16 || playerDistance < player.r + r + 16) continue;
      if (reinforcements.some(other => Math.hypot(cx - other.x, cy - other.y) < r + other.r + 24)) continue;
      const cost = Math.abs(bossDistance - 148) + Math.max(0, 230 - playerDistance) * 8;
      if (cost < bestCost) {
        best = { x: cx, y: cy };
        bestCost = cost;
      }
    }
  }
  return best;
}

export function damageRoomBoss(boss, damage, player, blocks, room) {
  if (isBossShielded(boss)) return [];

  const { groups, reinforcements } = LOADOUTS[boss.season];
  const wave = reinforcements[boss.nextSummon];
  const threshold = wave ? Math.ceil(boss.maxHp * (reinforcements.length - boss.nextSummon) /
    (reinforcements.length + 1)) : 0;
  // Discard excess damage so multiple hits cannot skip a wave.
  boss.hp = Math.max(threshold, boss.hp - damage);
  boss.flash = 0.15;
  if (!wave || boss.hp > threshold) return [];

  boss.reinforcements = [];
  for (const role of wave) {
    const group = groups.find(group => group.role === role);
    const enemy = createRoomEnemy(boss.season, group.until - 1, 0, 0, room);
    const position = reinforcementPosition(enemy, boss, player, blocks, boss.reinforcements);
    if (!position) continue;
    Object.assign(enemy, position);
    boss.reinforcements.push(enemy);
  }
  boss.nextSummon++;
  boss.phase = 'ready';
  boss.attack = null;
  boss.cooldown = 0.9;
  boss.flash = 0;
  return boss.reinforcements;
}

// Small, axis-separated steps let pursuing enemies slide and stop charges at walls.
function move(entity, angle, distance, blocks, stopOnBlock = false) {
  const steps = Math.max(1, Math.ceil(distance / (entity.r / 2)));
  const dx = Math.cos(angle) * distance / steps;
  const dy = Math.sin(angle) * distance / steps;
  for (let i = 0; i < steps; i++) {
    const x = entity.x + dx;
    const y = entity.y + dy;
    if (stopOnBlock && blocked(x, y, entity.r, blocks)) return false;
    if (!blocked(x, entity.y, entity.r, blocks)) entity.x = x;
    if (!blocked(entity.x, y, entity.r, blocks)) entity.y = y;
  }
  return true;
}

function aim(from, to) {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function shoot(entity, angle) {
  const p = entity.profile;
  const shot = makeProjectile(entity.x, entity.y, angle, p.bulletSpeed, true, p.damage);
  const offset = entity.r + shot.r;
  shot.x += Math.cos(angle) * offset;
  shot.y += Math.sin(angle) * offset;
  return shot;
}

function startWarning(entity, player) {
  entity.angle = aim(entity, player);
  entity.phase = 'warning';
  entity.cooldown = entity.profile.warning;
}

function charge(entity, player, blocks, dt) {
  const p = entity.profile;
  if (entity.phase === 'charging') {
    const travelTime = Math.min(dt, entity.cooldown);
    const clear = move(entity, entity.angle, p.speed * travelTime, blocks, true);
    entity.cooldown -= travelTime;
    if (clear && entity.cooldown > 0) return;
    entity.phase = 'recovery';
    entity.cooldown = p.interval;
    return;
  }
  entity.cooldown -= dt;
  if (entity.cooldown > 0) return;
  if (entity.phase === 'warning') {
    entity.phase = 'charging';
    entity.cooldown = p.duration;
  } else {
    startWarning(entity, player);
  }
}

export function updateRoomEnemy(enemy, player, blocks, dt) {
  if (!enemy.profile) {
    const shot = updateEnemy(enemy, player, blocks, dt);
    return shot ? [shot] : [];
  }
  if (enemy.hp <= 0) return [];
  const p = enemy.profile;
  enemy.flash = Math.max(0, enemy.flash - dt);
  if (p.role === 'chaser') {
    const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
    move(enemy, aim(enemy, player), Math.min(distance, p.speed * dt), blocks);
    return [];
  }
  if (p.role === 'assassin') {
    if (enemy.phase === 'ready' || enemy.phase === 'recovery') {
      const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
      const speed = LOADOUTS[enemy.season].groups[0].speed * 2;
      move(enemy, aim(enemy, player), Math.min(speed * dt, Math.max(0, distance - enemy.r)), blocks);
      if (distance > 190) {
        enemy.cooldown = Math.max(0, enemy.cooldown - dt);
        return [];
      }
    }
    const wasCharging = enemy.phase === 'charging';
    charge(enemy, player, blocks, dt);
    if (wasCharging && enemy.phase === 'recovery') enemy.cooldown = Math.max(enemy.cooldown, p.dashCooldown);
    return [];
  }
  enemy.cooldown -= dt;
  if (enemy.cooldown > 0) return [];
  if (enemy.phase !== 'warning') {
    startWarning(enemy, player);
    return [];
  }
  enemy.phase = 'ready';
  if (enemy.kind === 'shooter') {
    // The warning locked the aim; use the shared shooter's shot and cooldown.
    const target = { x: enemy.x + Math.cos(enemy.angle), y: enemy.y + Math.sin(enemy.angle) };
    enemy.cooldown = 0;
    const shot = updateEnemy(enemy, target, blocks, 0);
    return shot ? [shot] : [];
  }
  enemy.cooldown = p.interval;
  return Array.from({ length: p.shots }, (_, i) =>
    shoot(enemy, enemy.angle + (i - (p.shots - 1) / 2) * p.spread));
}

export function updateRoomBoss(boss, player, blocks, dt) {
  if (isBossShielded(boss)) return [];
  return updateBoss(boss, dt, player, blocks);
}

export function drawRoomEnemy(ctx, entity, seconds) {
  if (!entity.profile) return drawEnemy(ctx, entity, seconds);
  drawSeasonMonster(ctx, entity, seconds);
}

export function drawRoomBoss(ctx, entity, seconds) {
  drawBossWarning(ctx, entity);
  if (entity.profile) drawSeasonMonster(ctx, entity, seconds);
  else drawBoss(ctx, entity, seconds);
  if (!isBossShielded(entity)) return;

  const radius = entity.r * 1.55;
  ctx.save();
  ctx.beginPath();
  ctx.arc(entity.x, entity.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(130, 214, 255, 0.2)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#a8e8ff';
  ctx.stroke();
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#182733';
  ctx.fillStyle = '#e4f8ff';
  const label = 'Shielded: defeat the summoned enemies';
  const halfWidth = ctx.measureText(label).width / 2;
  const labelX = Math.max(PLAY_AREA.x + halfWidth, Math.min(entity.x, PLAY_AREA.x + PLAY_AREA.w - halfWidth));
  const labelY = Math.max(PLAY_AREA.y + 18, entity.y - radius - 8);
  ctx.strokeText(label, labelX, labelY);
  ctx.fillText(label, labelX, labelY);
  ctx.restore();
}

function drawSeasonMonster(ctx, entity, seconds) {
  if (entity.hp <= 0) return;
  const { x, y, r, profile } = entity;
  ctx.save();
  if (entity.phase === 'warning' && profile.role === 'assassin') {
    ctx.strokeStyle = '#ff8070';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const range = profile.speed * profile.duration;
    ctx.lineTo(x + Math.cos(entity.angle) * range, y + Math.sin(entity.angle) * range);
    ctx.stroke();
  }
  ctx.translate(x, y);
  const sprite = monsterSprite(entity);
  if (sprite?.complete && sprite.naturalWidth > 0 && sprite.naturalHeight > 0) {
    const size = entity.kind === 'boss' ? 144 : 44;
    const scale = size / Math.max(sprite.naturalWidth, sprite.naturalHeight);
    const width = sprite.naturalWidth * scale;
    const height = sprite.naturalHeight * scale;
    ctx.imageSmoothingEnabled = false;
    if (entity.flash > 0) ctx.filter = 'brightness(1.7)';
    else if (entity.phase === 'warning') ctx.filter = 'brightness(1.25)';
    const casting = profile.role === 'mage' && entity.phase === 'warning';
    const idle = entity.kind === 'boss' && entity.phase !== 'charging';
    const pose = casting ? (entity.cooldown > profile.warning * 0.48 ? 1 : 2)
      : idle ? idleBossFrame(seconds) : 0;
    ctx.drawImage(monsterPose(sprite, casting ? 'cast' : 'idle', pose),
      -width / 2, -height / 2, width, height);
    if (casting) {
      // Small gathering sparks appear on the side of the locked shot.
      const dx = Math.cos(entity.angle);
      const dy = Math.sin(entity.angle);
      const range = pose === 1 ? r * 1.15 : r * 1.42;
      const x = Math.round(dx * range);
      const y = Math.round(dy * range);
      ctx.filter = 'none';
      ctx.fillStyle = profile.color;
      ctx.fillRect(x - 2, y - 2, 4, 4);
      if (pose === 2) {
        ctx.fillStyle = '#fff5d8';
        ctx.fillRect(x - 1, y - 1, 2, 2);
        ctx.fillRect(Math.round(x - dy * 5), Math.round(y + dx * 5), 2, 2);
      }
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = entity.flash > 0 ? '#fff5d8' : profile.color;
  ctx.strokeStyle = '#162127';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (profile.role === 'assassin' || profile.pattern === 'charge') {
    ctx.rotate(entity.angle + Math.PI / 2);
    ctx.moveTo(0, -r);
    ctx.lineTo(r, r * 0.7);
    ctx.lineTo(0, r * 0.4);
    ctx.lineTo(-r, r * 0.7);
    ctx.closePath();
  } else if (profile.role === 'mage') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  if (profile.role === 'mage' || profile.pattern) {
    ctx.fillStyle = entity.phase === 'warning' ? '#fff5bf' : '#203038';
    ctx.beginPath();
    ctx.arc(0, -r * 0.28, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
