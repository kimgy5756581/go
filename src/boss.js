import { updateSeasonBoss } from './boss-patterns.js';
import { monsterPose, idleBossFrame } from './monster-animation.js';

// assets/boss/boss_front_idle_1.png: front idle sprite.
const sprite = typeof Image === 'function' ? new Image() : null;
if (sprite) sprite.src = new URL('../assets/boss/boss_front_idle_1.png', import.meta.url).href;

const MAX_HP = 540;

export function createBoss() {
  return { kind: 'boss', season: 'spring', phase: 'ready', attackIndex: 0, angle: 0, x: 740, y: 270, r: 48, hp: MAX_HP, maxHp: MAX_HP,
    cooldown: 1.7, flash: 0, volley: 0 };
}

export function updateBoss(boss, dt, player = boss, blocks = []) {
  return updateSeasonBoss(boss, player, blocks, dt);
}

export function drawBoss(ctx, boss, seconds) {
  if (boss.hp <= 0) return;

  ctx.save();
  ctx.translate(boss.x, boss.y);
  if (sprite?.complete && sprite.naturalWidth > 0) {
    const width = boss.r * 2.5;
    const height = width * sprite.naturalHeight / sprite.naturalWidth;
    ctx.imageSmoothingEnabled = false;
    if (boss.flash > 0) ctx.filter = 'brightness(1.7)';
    else if (boss.phase === 'warning') ctx.filter = 'brightness(1.25)';
    ctx.drawImage(monsterPose(sprite, 'idle', idleBossFrame(seconds)), -width / 2, -height / 2, width, height);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#69442d';
  ctx.fillRect(-10, 2, 20, boss.r - 5);

  const colors = ['#f4b8cc', '#dd769e', '#f6ced9', '#e78baa'];
  for (let index = 0; index < colors.length; index++) {
    const angle = index * Math.PI / 2 - Math.PI / 4;
    ctx.fillStyle = boss.flash > 0 ? '#fff5d8' : colors[index];
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 20, Math.sin(angle) * 20 - 7, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
