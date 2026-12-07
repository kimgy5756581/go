import { blocked, PLAY_AREA } from './logic.js';
import { makeProjectile } from './projectile.js';
import { AREA_WARNING_SECONDS, drawBossAreaCue, earthquakeArea, frostNovaArea, monsoonArea } from './boss-area-attacks.js';

const TAU = Math.PI * 2;
const EDGE_INSET = 10;
const MIN_CHARGE_DISTANCE = 80;
const CHARGE_CUE_COLOR = '#ff6666';

function shot(x, y, angle, speed, damage) {
  return { x, y, angle, speed, damage };
}

function fromBoss(boss, angle, speed, damage) {
  const offset = boss.r + 5;
  return shot(boss.x + Math.cos(angle) * offset, boss.y + Math.sin(angle) * offset, angle, speed, damage);
}

function fan(boss, angle, count, spread, speed, damage) {
  return Array.from({ length: count }, (_, i) =>
    fromBoss(boss, angle + (i - (count - 1) / 2) * spread, speed, damage));
}

function ring(boss, angle, count, speed, damage) {
  return Array.from({ length: count }, (_, i) =>
    fromBoss(boss, angle + (i * TAU) / count, speed, damage));
}

// Leave a clear channel centered on the player when the attack is aimed.
function lanes(player, axis, reverse, count, speed, damage, gap = 64) {
  const { x, y, w, h } = PLAY_AREA;
  const horizontal = axis === 'horizontal';
  const start = horizontal ? y : x;
  const span = horizontal ? h : w;
  const target = horizontal ? player.y : player.x;
  const origin = horizontal
    ? (reverse ? x + w - EDGE_INSET : x + EDGE_INSET)
    : (reverse ? y + h - EDGE_INSET : y + EDGE_INSET);
  const angle = horizontal ? (reverse ? Math.PI : 0) : (reverse ? -Math.PI / 2 : Math.PI / 2);
  const positions = Array.from({ length: count }, (_, i) => start + (i + 0.5) * span / count);
  const oppositeEdge = horizontal ? (reverse ? x : x + w) : (reverse ? y : y + h);
  return positions.filter(position => Math.abs(position - target) >= gap)
    .map(position => ({
      ...shot(horizontal ? origin : position, horizontal ? position : origin, angle, speed, damage),
      laneEndX: horizontal ? oppositeEdge : position,
      laneEndY: horizontal ? position : oppositeEdge,
    }));
}

function chargeDistance(boss, angle, blocks, distance) {
  const steps = Math.ceil(distance / (boss.r / 4));
  for (let step = 1; step <= steps; step++) {
    const d = distance * step / steps;
    if (blocked(boss.x + Math.cos(angle) * d, boss.y + Math.sin(angle) * d, boss.r, blocks)) {
      return distance * (step - 1) / steps;
    }
  }
  return distance;
}

const PATTERNS = {
  spring: [
    { name: 'Blossom Ring', warning: 0.42, recovery: 0.98,
      waves: (b) => [ring(b, (b.volley++ % 2) * Math.PI / 8, 8, 185, 14)] },
    { name: 'Petal Fan', warning: 0.55, recovery: 1.1,
      waves: (b, _p, a) => [fan(b, a, 5, 0.29, 172, 12)] },
    { name: 'Thorn Cross', warning: 0.57, recovery: 1.05,
      waves: (b, _p, a) => [ring(b, a, 4, 220, 14), ring(b, a + Math.PI / 4, 4, 205, 14)] },
    { name: 'Seed Rain', warning: 0.8, recovery: 1.2,
      waves: (_b, p) => [lanes(p, 'vertical', false, 13, 158, 11)] },
    { name: 'Blossom Quake', warning: AREA_WARNING_SECONDS, active: 0.45, recovery: 1.1, damage: 24,
      area: (_b, player) => earthquakeArea(player) },
  ],
  summer: [
    { name: 'Water Fan', warning: 0.5, recovery: 1.35,
      waves: (b, _p, a) => [fan(b, a, 3, 0.27, 225, 16)] },
    { name: 'Lily Cannon', warning: 0.6, recovery: 1.24,
      waves: (b, _p, a) => [0, 0.11, -0.11].map(offset => fan(b, a + offset, 1, 0, 300, 18)) },
    { name: 'Twin Ripples', warning: 0.62, recovery: 1.3,
      waves: (b, _p, a) => [ring(b, a, 10, 172, 14), ring(b, a + Math.PI / 10, 10, 190, 14)] },
    { name: 'Rising Current', warning: 0.78, recovery: 1.3,
      waves: (b, p) => [lanes(p, 'horizontal', p.x > b.x, 9, 220, 16)] },
    { name: 'Monsoon', warning: AREA_WARNING_SECONDS, active: 1.2, recovery: 1.15, damage: 20,
      area: (_b, _p, random) => monsoonArea(random) },
  ],
  autumn: [
    { name: 'Antler Charge', warning: 0.62, recovery: 1.35, charge: { speed: 520, distance: 384.8 } },
    { name: 'Acorn Scatter', warning: 0.55, recovery: 1.17,
      waves: (b, _p, a) => [fan(b, a, 7, 0.20, 267, 19)] },
    { name: 'Leaf Squall', warning: 0.68, recovery: 1.26,
      waves: (b, _p, a) => [fan(b, a - 0.6, 5, 0.17, 235, 17), fan(b, a + 0.6, 5, 0.17, 235, 17)] },
    { name: 'Bramble Pincer', warning: 0.8, recovery: 1.38,
      waves: (_b, p) => [lanes(p, 'horizontal', false, 8, 195, 17), lanes(p, 'horizontal', true, 8, 195, 17)] },
  ],
  winter: [
    { name: 'Frozen Crown', warning: 0.48, recovery: 1.62,
      waves: (b) => {
        const count = b.hp <= b.maxHp / 2 ? 16 : 12;
        return [ring(b, (b.volley++ % 2) * Math.PI / count, count, 250, 21)];
      } },
    { name: 'Icicle Rain', warning: 0.72, recovery: 1.17,
      waves: (_b, p) => [lanes(p, 'vertical', false, 15, 275, 19), lanes(p, 'vertical', true, 15, 270, 19)] },
    { name: 'Shattering Star', warning: 0.6, recovery: 1.24,
      waves: (b, _p, a) => Array.from({ length: 2 }, (_, wave) =>
        Array.from({ length: 4 }, (_, arm) =>
          fan(b, a + arm * TAU / 4 + wave * Math.PI / 4, 3, 0.14, 280, 20)).flat()) },
    { name: 'Whiteout', warning: 0.82, recovery: 1.44, gap: 0.32,
      waves: (_b, p) => [false, true, false].map(reverse => lanes(p, 'horizontal', reverse, 10, 255, 20, 70)) },
    { name: 'Frost Nova', warning: AREA_WARNING_SECONDS, active: 0.9, recovery: 1.35, damage: 26,
      area: frostNovaArea },
  ],
};

function recover(boss) {
  boss.phase = 'ready';
  boss.cooldown = boss.attack.recovery;
  boss.attack = null;
}

function fireWave(boss) {
  const attack = boss.attack;
  const projectiles = attack.waves[attack.nextWave++].map(({ x, y, angle, speed, damage }) =>
    makeProjectile(x, y, angle, speed, true, damage));
  if (attack.nextWave === attack.waves.length) {
    recover(boss);
  } else {
    boss.phase = 'volley';
    boss.cooldown = attack.gap ?? 0.28;
  }
  return projectiles;
}

function prepareAttack(boss, pattern, player, blocks, random) {
  if (pattern.area) return { ...pattern, area: pattern.area(boss, player, random) };
  if (!pattern.charge) {
    return { ...pattern, waves: pattern.waves(boss, player, boss.angle), nextWave: 0 };
  }

  const remainingDistance = chargeDistance(boss, boss.angle, blocks, pattern.charge.distance);
  if (remainingDistance >= MIN_CHARGE_DISTANCE) return { ...pattern, remainingDistance };

  // Start inside the boss's footprint so shots can fan out even against a wall.
  const count = 8;
  const burst = Array.from({ length: count }, (_, index) =>
    shot(boss.x, boss.y, boss.angle + index * TAU / count, 210, 18));
  return { name: 'Antler Burst', recovery: pattern.recovery, burstCue: true, waves: [burst], nextWave: 0 };
}

export function updateSeasonBoss(boss, player, blocks, dt, random = Math.random) {
  if (boss.hp <= 0) return [];
  boss.flash = Math.max(0, boss.flash - dt);

  if (boss.phase === 'charging') {
    const attack = boss.attack;
    const moved = Math.min(attack.remainingDistance, attack.charge.speed * dt);
    boss.x += Math.cos(boss.angle) * moved;
    boss.y += Math.sin(boss.angle) * moved;
    attack.remainingDistance -= moved;
    if (attack.remainingDistance <= 0) recover(boss);
    return [];
  }

  boss.cooldown -= dt;
  if (boss.cooldown > 0) return [];
  if (boss.phase === 'area') {
    recover(boss);
    return [];
  }
  if (boss.phase === 'volley') return fireWave(boss);
  if (boss.phase === 'warning') {
    if (boss.attack.area) {
      boss.phase = 'area';
      boss.cooldown = boss.attack.active;
      boss.attack.impactPending = true;
      return [];
    }
    if (!boss.attack.charge) return fireWave(boss);
    boss.phase = 'charging';
    return [];
  }

  const patterns = PATTERNS[boss.season];
  const pattern = patterns[boss.attackIndex];
  boss.attackIndex = (boss.attackIndex + 1) % patterns.length;
  boss.angle = Math.atan2(player.y - boss.y, player.x - boss.x);
  boss.attack = prepareAttack(boss, pattern, player, blocks, random);
  boss.phase = 'warning';
  boss.cooldown = pattern.warning;
  return [];
}

export function drawChargeCue(ctx, entity, distance, width = 3) {
  ctx.save();
  ctx.strokeStyle = CHARGE_CUE_COLOR;
  ctx.lineWidth = width;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(entity.x, entity.y);
  ctx.lineTo(entity.x + Math.cos(entity.angle) * distance, entity.y + Math.sin(entity.angle) * distance);
  ctx.stroke();
  ctx.restore();
}

export function drawBossAttackCue(ctx, boss) {
  if (boss.hp <= 0) return;
  if (boss.attack?.area && (boss.phase === 'warning' || boss.phase === 'area')) return drawBossAreaCue(ctx, boss);
  if (boss.phase !== 'warning' && boss.phase !== 'volley') return;
  const attack = boss.attack;
  if (attack.charge) return drawChargeCue(ctx, boss, attack.remainingDistance, 5);
  if (attack.burstCue) {
    ctx.save();
    ctx.strokeStyle = CHARGE_CUE_COLOR;
    ctx.lineWidth = 4;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.r + 14, 0, TAU);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const lanes = attack.waves[attack.nextWave].filter(shot => shot.laneEndX !== undefined);
  if (lanes.length === 0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 220, 130, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  for (const { x, y, laneEndX, laneEndY } of lanes) {
    ctx.moveTo(x, y);
    ctx.lineTo(laneEndX, laneEndY);
  }
  ctx.stroke();
  ctx.restore();
}
