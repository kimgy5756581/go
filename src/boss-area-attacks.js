import { PLAY_AREA } from './logic.js';

export function earthquakeArea(player) {
  const { x, y, w, h } = PLAY_AREA;
  const half = h / 2;
  return { kind: 'quake', x, y: player.y < y + half ? y : y + half, w, h: half };
}

export function monsoonArea(random) {
  const { x, y, w, h } = PLAY_AREA;
  const third = h / 3;
  return { kind: 'monsoon', x, y: y + Math.floor(random() * 3) * third, w, h: third };
}

export function frostBreathArea(boss) {
  return { kind: 'breath', x: boss.x, y: boss.y, angle: boss.angle, range: 420, halfAngle: 35 * Math.PI / 180 };
}

function areaContains(area, player) {
  const dx = player.x - area.x;
  const dy = player.y - area.y;
  if (area.kind !== 'breath') return dx >= 0 && dx < area.w && dy >= 0 && dy < area.h;

  const distance = Math.hypot(dx, dy);
  const forward = dx * Math.cos(area.angle) + dy * Math.sin(area.angle);
  return distance <= area.range && forward >= distance * Math.cos(area.halfAngle);
}

export function takeBossAreaDamage(boss, player) {
  if (!boss || boss.hp <= 0 || boss.phase !== 'area') return 0;
  const attack = boss.attack;
  if (attack.areaHit || (attack.area.kind === 'quake' && !attack.impactPending)) return 0;
  attack.impactPending = false;
  if (player.invincible > 0 || !areaContains(attack.area, player)) return 0;
  attack.areaHit = true;
  return attack.damage;
}

const AREA_COLORS = {
  quake: { warning: '#f59b44', impact: '#ffce85' },
  monsoon: { warning: '#55d4db', impact: '#b0f3fa' },
  breath: { warning: '#7eaeff', impact: '#e0f4ff' },
};

function drawImpact(ctx, area, progress) {
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (area.kind === 'quake') {
    const reach = area.w * (0.28 + 0.72 * progress);
    for (let i = 0; i < 3; i++) {
      const y = area.y + area.h * (i + 1) / 4;
      ctx.moveTo(area.x, y);
      for (let j = 1; j <= 12; j++) ctx.lineTo(area.x + reach * j / 12, y + (j % 2 ? 11 : -11));
    }
  } else if (area.kind === 'monsoon') {
    for (let i = 0; i < 64; i++) {
      const x = area.x + (i * 61 % area.w);
      const y = area.y + (i * 37 + progress * area.h * 3) % area.h;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 9, y + 22);
    }
  } else {
    for (let i = 0; i < 13; i++) {
      const angle = area.angle + (i / 12 * 2 - 1) * area.halfAngle;
      const distance = (0.18 + (progress + i * 0.11) % 0.82) * area.range;
      ctx.moveTo(area.x + Math.cos(angle) * distance, area.y + Math.sin(angle) * distance);
      ctx.lineTo(area.x + Math.cos(angle) * (distance + 38), area.y + Math.sin(angle) * (distance + 38));
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawBossAreaCue(ctx, boss) {
  const { area, name, active, warning } = boss.attack;
  const impacting = boss.phase === 'area';
  const progress = 1 - boss.cooldown / (impacting ? active : warning);
  const color = AREA_COLORS[area.kind];
  const { x, y, w, h } = PLAY_AREA;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.beginPath();
  if (area.kind === 'breath') {
    ctx.moveTo(area.x, area.y);
    ctx.arc(area.x, area.y, area.range, area.angle - area.halfAngle, area.angle + area.halfAngle);
    ctx.closePath();
  } else {
    ctx.rect(area.x, area.y, area.w, area.h);
  }
  ctx.strokeStyle = impacting ? color.impact : color.warning;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.globalAlpha = impacting ? 0.36 : 0.16 + 0.18 * progress;
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (impacting) {
    drawImpact(ctx, area, progress);
  } else {
    const labelX = area.kind === 'breath' ? Math.max(x + 85, Math.min(x + w - 85, area.x)) : area.x + area.w / 2;
    const labelY = area.kind === 'breath' ? Math.max(y + 23, area.y - 90) : area.y + 24;
    const text = `${name}  ${Math.max(0, boss.cooldown).toFixed(1)}s`;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#15212b';
    ctx.strokeText(text, labelX, labelY);
    ctx.fillText(text, labelX, labelY);
  }
  ctx.restore();
}
