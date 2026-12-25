import { t } from './i18n.js';
import { monsterPose, idleBossFrame } from './monster-animation.js';
import { drawBossAttackCue, drawChargeCue } from './boss-patterns.js';
import { blocked, PLAY_AREA } from './logic.js';
import { makeProjectile } from './projectile.js';
import { createEnemy, drawEnemy, updateEnemy, ENEMY_DRAW_SCALE } from './enemy.js';
import { createBoss, drawBoss, updateBoss } from './boss.js';
import { LOADOUTS } from './season-loadouts.js';

const sprites = new Map();
const deathSprites = new Map();
const ENEMY_DRAW_SIZE = 44 * ENEMY_DRAW_SCALE;
const BOSS_DRAW_SIZE = 144 * 2;
const REINFORCEMENT_SPACING = 66;
const SUMMON_WAVES = 2;
const SUMMONS_PER_ROLE = 2;
const CAST_POSE_SECONDS = 0.16;
// Match the sprite bodies while keeping the pointy edges of the artwork outside the hit area.
const BOSS_HIT_RADII = {
  spring: { x: 90, y: 82 },
  summer: { x: 105, y: 80 },
  autumn: { x: 102, y: 70 },
  winter: { x: 105, y: 105 },
};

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

export function playerShotHitsBoss(shot, boss) {
  const radii = BOSS_HIT_RADII[boss.season];
  const dx = (shot.x - boss.x) / (radii.x + shot.r);
  const dy = (shot.y - boss.y) / (radii.y + shot.r);
  return Math.hypot(dx, dy) <= 1;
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
      if (reinforcements.some(other => Math.hypot(cx - other.x, cy - other.y) < REINFORCEMENT_SPACING)) continue;
      const playerPenalty = playerDistance < 230 ? w + h + (230 - playerDistance) : 0;
      const cost = Math.abs(bossDistance - 204) + playerPenalty;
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

  const thresholdsLeft = SUMMON_WAVES - boss.nextSummon;
  const threshold = Math.ceil(boss.maxHp * thresholdsLeft / (SUMMON_WAVES + 1));
  // Discard excess damage so multiple hits cannot skip a wave.
  boss.hp = Math.max(threshold, boss.hp - damage);
  boss.flash = 0.15;
  if (thresholdsLeft === 0 || boss.hp > threshold) return [];

  boss.reinforcements = [];
  for (const group of LOADOUTS[boss.season].groups) {
    for (let i = 0; i < SUMMONS_PER_ROLE; i++) {
      const enemy = createRoomEnemy(boss.season, group.until - 1, 0, 0, room);
      const position = reinforcementPosition(enemy, boss, player, blocks, boss.reinforcements);
      if (!position) continue;
      Object.assign(enemy, position);
      boss.reinforcements.push(enemy);
    }
  }
  boss.nextSummon++;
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
  enemy.castRecovery = Math.max(0, (enemy.castRecovery ?? 0) - dt);
  enemy.cooldown -= dt;
  if (enemy.cooldown > 0) return [];
  if (enemy.phase !== 'warning') {
    startWarning(enemy, player);
    return [];
  }
  enemy.phase = 'ready';
  let shots;
  if (enemy.kind === 'shooter') {
    // The warning locked the aim; use the shared shooter's shot and cooldown.
    const target = { x: enemy.x + Math.cos(enemy.angle), y: enemy.y + Math.sin(enemy.angle) };
    enemy.cooldown = 0;
    const shot = updateEnemy(enemy, target, blocks, 0);
    shots = shot ? [shot] : [];
  } else {
    enemy.cooldown = p.interval;
    shots = Array.from({ length: p.shots }, (_, i) =>
      shoot(enemy, enemy.angle + (i - (p.shots - 1) / 2) * p.spread));
  }
  if (shots.length > 0) enemy.castRecovery = CAST_POSE_SECONDS;
  return shots;
}

export function updateRoomBoss(boss, player, blocks, dt, random) {
  return updateBoss(boss, dt, player, blocks, random);
}

export function drawRoomEnemy(ctx, entity, seconds) {
  if (!entity.profile) return drawEnemy(ctx, entity, seconds);
  drawSeasonMonster(ctx, entity, seconds);
  if (entity.hp > 0 && entity.profile.role === 'assassin' && entity.phase === 'warning') {
    drawChargeCue(ctx, entity, entity.profile.speed * entity.profile.duration);
  }
}

export const BOSS_DEATH_SECONDS = 1;
const DEATH_FRAMES = 3;

const DEATH_MOTES = {
  spring: '#ffd7e8',
  summer: '#ffe9a3',
  autumn: '#ffb37a',
  winter: '#cfe9ff',
};

function bossDeathSprites(season) {
  if (typeof Image !== 'function') return [];
  if (!deathSprites.has(season)) {
    deathSprites.set(season, Array.from({ length: DEATH_FRAMES }, (_, frame) => {
      const image = new Image();
      image.src = new URL(`../assets/boss/${season}_boss_death_${frame + 1}.png`, import.meta.url).href;
      return image;
    }));
  }
  return deathSprites.get(season);
}

export function drawBossDeath(ctx, death) {
  const p = Math.min(1, death.t / BOSS_DEATH_SECONDS);
  const frame = Math.min(DEATH_FRAMES - 1, Math.floor(p * DEATH_FRAMES));
  const sprite = bossDeathSprites(death.season)[frame];
  ctx.save();
  if (sprite?.complete && sprite.naturalWidth > 0) {
    const size = death.season === 'spring' ? death.r * 5 : BOSS_DRAW_SIZE;
    const scale = size / Math.max(sprite.naturalWidth, sprite.naturalHeight);
    const width = sprite.naturalWidth * scale;
    const height = sprite.naturalHeight * scale;
    ctx.globalAlpha = Math.min(1, (1 - p) * DEATH_FRAMES);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, death.x - width / 2, death.y - height / 2, width, height);
    ctx.restore();
    return;
  }

  const fakeBoss = {
    x: death.x, y: death.y + p * 18, r: death.r, hp: 1, kind: 'boss', season: death.season,
    profile: death.profile, flash: 0, phase: 'idle', angle: 0,
  };
  ctx.save();
  ctx.translate(death.x, fakeBoss.y);
  ctx.scale(1 - p * 0.3, 1 - p * 0.3);
  ctx.translate(-death.x, -fakeBoss.y);
  ctx.globalAlpha = 1 - p;
  if (fakeBoss.profile) drawSeasonMonster(ctx, fakeBoss, death.t);
  else drawBoss(ctx, fakeBoss, death.t);
  ctx.restore();
  ctx.globalAlpha = 1 - p;
  ctx.fillStyle = DEATH_MOTES[death.season] ?? '#ffffff';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + death.t * 1.5;
    const spread = death.r * (0.5 + p * 0.9);
    const mx = death.x + Math.cos(a) * spread;
    const my = death.y - p * 40 + Math.sin(a) * spread * 0.6;
    ctx.beginPath();
    ctx.arc(mx, my, 2.5 * (1 - p) + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRoomBoss(ctx, entity, seconds) {
  if (entity.hp > 0) bossDeathSprites(entity.season);
  if (entity.profile) drawSeasonMonster(ctx, entity, seconds);
  else drawBoss(ctx, entity, seconds);
  drawBossAttackCue(ctx, entity);
  if (!isBossShielded(entity)) return;

  const radius = entity.profile ? BOSS_DRAW_SIZE / 2 + 6 : entity.r * 2.6;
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
  const label = t('shielded');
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
  const isBoss = entity.kind === 'boss';
  ctx.save();
  ctx.translate(x, y);
  const sprite = monsterSprite(entity);
  if (sprite?.complete && sprite.naturalWidth > 0 && sprite.naturalHeight > 0) {
    const size = isBoss ? BOSS_DRAW_SIZE : ENEMY_DRAW_SIZE;
    const scale = size / Math.max(sprite.naturalWidth, sprite.naturalHeight);
    const width = sprite.naturalWidth * scale;
    const height = sprite.naturalHeight * scale;
    ctx.imageSmoothingEnabled = false;
    if (entity.flash > 0) ctx.filter = 'brightness(1.7)';
    let pose = 0;
    if (isBoss && entity.phase !== 'charging') pose = idleBossFrame(seconds);
    if (profile.role === 'mage') {
      if (entity.castRecovery > 0) pose = 'castRelease';
      else if (entity.phase === 'warning' && entity.cooldown <= CAST_POSE_SECONDS) pose = 'castWindup';
    }
    ctx.drawImage(monsterPose(sprite, pose), -width / 2, -height / 2, width, height);
    ctx.restore();
    return;
  }
  const scale = isBoss ? 2 : ENEMY_DRAW_SCALE;
  ctx.scale(scale, scale);
  ctx.fillStyle = entity.flash > 0 ? '#fff5d8' : profile.color;
  ctx.strokeStyle = '#162127';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (profile.role === 'assassin' || profile.pattern === 'charge') {
    if (entity.phase === 'charging') ctx.rotate(entity.angle + Math.PI / 2);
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
    ctx.fillStyle = '#203038';
    ctx.beginPath();
    ctx.arc(0, -r * 0.28, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
