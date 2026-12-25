import { attackName } from './i18n.js';
import { PLAY_AREA } from './logic.js';

export const AREA_WARNING_SECONDS = 1;
const FRAME_COUNT = 4;
const areaFrames = new Map();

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

export function frostNovaArea() {
  const { x, y, w, h } = PLAY_AREA;
  return { kind: 'frost', x: x + w / 2, y: y + h / 2, rx: w / 2 - 64, ry: h / 2 - 48 };
}

function areaContains(area, player) {
  const dx = player.x - area.x;
  const dy = player.y - area.y;
  if (area.kind === 'frost') return Math.hypot(dx / area.rx, dy / area.ry) <= 1;
  return dx >= 0 && dx < area.w && dy >= 0 && dy < area.h;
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
  frost: { warning: '#7eaeff', impact: '#e0f4ff' },
};

function attackFrames(kind) {
  if (typeof Image !== 'function') return [];
  if (!areaFrames.has(kind)) {
    areaFrames.set(kind, Array.from({ length: FRAME_COUNT }, (_, frame) => {
      const sprite = new Image();
      sprite.src = new URL(`../assets/effects/${kind}_${frame + 1}.png`, import.meta.url).href;
      return sprite;
    }));
  }
  return areaFrames.get(kind);
}

function drawImpact(ctx, area, progress, frames) {
  const frame = frames[Math.min(FRAME_COUNT - 1, Math.floor(progress * FRAME_COUNT))];
  if (!frame?.complete || frame.naturalWidth === 0) return;

  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.94;
  ctx.imageSmoothingEnabled = false;
  if (area.kind === 'quake') {
    const drift = area.w * (0.1 - progress * 0.2);
    ctx.drawImage(frame, area.x + drift, area.y, area.w, area.h);
  } else if (area.kind === 'monsoon') {
    const y = area.y + area.h * progress;
    ctx.drawImage(frame, area.x, y - area.h, area.w, area.h);
    ctx.drawImage(frame, area.x, y, area.w, area.h);
  } else {
    ctx.drawImage(frame, area.x - area.rx, area.y - area.ry, area.rx * 2, area.ry * 2);
  }
  ctx.restore();
}

export function drawBossAreaCue(ctx, boss) {
  const { area, name, active, warning } = boss.attack;
  const impacting = boss.phase === 'area';
  const progress = 1 - boss.cooldown / (impacting ? active : warning);
  const frames = attackFrames(area.kind); // load the sprites during the warning
  const color = AREA_COLORS[area.kind];
  const { x, y, w, h } = PLAY_AREA;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.beginPath();
  if (area.kind === 'frost') {
    ctx.ellipse(area.x, area.y, area.rx, area.ry, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(area.x, area.y, area.w, area.h);
  }
  ctx.strokeStyle = impacting ? color.impact : color.warning;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.globalAlpha = impacting ? 0.22 : 0.16 + 0.18 * progress;
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (impacting) {
    drawImpact(ctx, area, progress, frames);
  } else {
    const labelX = area.kind === 'frost' ? area.x : area.x + area.w / 2;
    const labelY = area.kind === 'frost' ? area.y - area.ry + 24 : area.y + 24;
    const text = `${attackName(name)}  ${Math.max(0, boss.cooldown).toFixed(1)}s`;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#15212b';
    ctx.strokeText(text, labelX, labelY);
    ctx.fillText(text, labelX, labelY);
  }
  ctx.restore();
}
