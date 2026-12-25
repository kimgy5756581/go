// Draw order only (common rules section 3, Member 4).
// Each owner draws their own things; render.js only sets the order.
import { ENDING_FADE_SECONDS, WIDTH, HEIGHT } from './game.js';
import { drawRoom, drawItemLabels, itemLabelColor } from './rooms.js';
import { ITEMS } from './items.js';
import { drawRoomEnemy, drawRoomBoss, drawBossDeath } from './season-combat.js';
import { drawArcaneBeam, drawArcaneBeamBar } from './arcane-beam.js';
import { drawPlayer } from './player.js';
import { creditsFor } from './story.js';
import { getLang, t, translateMessage } from './i18n.js';

// Bullet looks (#42). Only the drawing gets bigger: the hitbox is bullet.r,
// set in projectile.js (Member 1), and stays the same.
const BULLET_STYLE = {
  fire: { glow: '255, 140, 30', edge: '#ff6a00', core: '#ffe066' },  // player shots
  ice: { glow: '70, 190, 255', edge: '#1e90ff', core: '#e8fbff' },   // enemy shots
};
const BULLET_SCALE = 2;    // drawn core radius = hitbox radius x 2
const GLOW_SCALE = 2.2;    // glow radius = core radius x 2.2
const TAIL_SECONDS = 0.03; // tail length = distance the bullet flies in 0.03 s


export function drawGame(ctx, game) {
  // 1. Room (floor, walls, exit, log, items). The room draws its own
  // things; render.js only sets the order (common rules section 3).
  drawRoom(ctx, { roomIndex: game.roomIndex, cleared: game.cleared, logsFound: game.logsFound, items: game.items }, game.seconds);

  // 1.5. Item labels: each item's effect floats above it (drawn by
  // rooms.js, which owns the items; render.js only sets the order).
  drawItemLabels(ctx, game.items, game.seconds);

  // 2. Enemies and the boss.
  for (const enemy of game.enemies) drawRoomEnemy(ctx, enemy, game.seconds);
  if (game.boss) drawRoomBoss(ctx, game.boss, game.seconds);
  if (game.bossDeath) drawBossDeath(ctx, game.bossDeath);

  // 3. Bullets: player shots as fireballs, enemy shots as iceballs (#42).
  for (const bullet of game.bullets) drawBullet(ctx, bullet);

  // 4. Player (Member 1's drawPlayer; it also blinks while invincible).
  drawPlayer(ctx, game.player, game.seconds);
  if (game.state === 'playing') {
    drawArcaneBeam(ctx, game.player, game.seconds);
    drawArcaneBeamBar(ctx, game.player);
  }

  // 5. Boss health bar, above the play area.
  if (game.boss && game.boss.hp > 0) {
    const barWidth = 300;
    const x = (WIDTH - barWidth) / 2;
    ctx.fillStyle = 'rgba(243, 233, 210, 0.25)';
    ctx.fillRect(x, 12, barWidth, 10);
    ctx.fillStyle = '#dd769e';
    ctx.fillRect(x, 12, barWidth * Math.max(0, game.boss.hp / game.boss.maxHp), 10);
  }

  // 5.5. Pickup toast: confirm what was just picked up and what it did.
  if (game.lastPickup) {
    const age = game.seconds - game.lastPickup.at;
    const def = ITEMS.find((it) => it.id === game.lastPickup.id);
    if (def && age < 2.2) {
      const alpha = age < 0.2 ? age / 0.2 : age > 1.8 ? Math.max(0, (2.2 - age) / 0.4) : 1;
      const ko = getLang() === 'ko';
      const text = ko ? `${def.nameKo} — ${def.textKo}` : `${def.name} — ${def.text}`;
      ctx.font = 'bold 14px sans-serif';
      const w = (ctx.measureText ? ctx.measureText(text).width : text.length * 7) + 28;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(18, 22, 18, 0.82)';
      ctx.fillRect((WIDTH - w) / 2, 44, w, 30);
      ctx.fillStyle = itemLabelColor(def.id);
      ctx.textAlign = 'center';
      ctx.fillText(text, WIDTH / 2, 64);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }

  // Exit gate hint: the way on stays shut until the record is read.
  if (game.exitHint) {
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#182733';
    ctx.fillStyle = '#ffd76a';
    const hint = t('exitHint');
    ctx.strokeText(hint, WIDTH / 2, 84);
    ctx.fillText(hint, WIDTH / 2, 84);
    ctx.textAlign = 'left';
  }

  // 6. Message (game over / victory / room cleared). During the ending
  // the credits carry the words instead.
  if (game.message && game.endingT === null) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(translateMessage(game.message), WIDTH / 2, HEIGHT / 2);
    ctx.textAlign = 'left';
  }

  // 7. Ending (#56): fade to white, then the credits.
  if (game.endingT !== null) drawEnding(ctx, game);
}

const CREDITS_FADE_SECONDS = 1.5; // credits fade in after the white fade

// The white fade and the credits. The words come from story.js (#56);
// this function only places them.
export function drawEnding(ctx, game) {
  const fade = Math.min(1, game.endingT / ENDING_FADE_SECONDS);
  ctx.fillStyle = `rgba(255, 255, 255, ${fade})`;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const creditsAlpha = Math.min(1, Math.max(0, (game.endingT - ENDING_FADE_SECONDS) / CREDITS_FADE_SECONDS));
  if (creditsAlpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = creditsAlpha;
  ctx.fillStyle = '#203038';
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  const credits = creditsFor(getLang());
  ctx.fillText(credits.title, WIDTH / 2, 150);
  ctx.font = '16px sans-serif';
  ctx.fillText(credits.subtitle, WIDTH / 2, 185);
  credits.lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, 240 + i * 26));
  if (game.state === 'victory') {
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(credits.restart, WIDTH / 2, 240 + credits.lines.length * 26 + 16);
  }
  ctx.restore();
}

// One bullet: a soft glow, a tail behind it, a bright core with a darker edge.
// Exported for tests. It never changes the bullet itself.
export function drawBullet(ctx, bullet) {
  const style = bullet.enemy ? BULLET_STYLE.ice : BULLET_STYLE.fire;
  const core = bullet.r * BULLET_SCALE;
  const glow = core * GLOW_SCALE;

  // Glow: a radial gradient that fades out, so it never hides what is behind it.
  const gradient = ctx.createRadialGradient(bullet.x, bullet.y, 0, bullet.x, bullet.y, glow);
  gradient.addColorStop(0, `rgba(${style.glow}, 0.55)`);
  gradient.addColorStop(1, `rgba(${style.glow}, 0)`);
  ctx.fillStyle = gradient;
  fillCircle(ctx, bullet.x, bullet.y, glow);

  // Tail: a short line pointing away from where the bullet is going.
  const speed = Math.hypot(bullet.vx, bullet.vy);
  if (speed > 0) {
    const tail = speed * TAIL_SECONDS;
    ctx.strokeStyle = `rgba(${style.glow}, 0.5)`;
    ctx.lineWidth = core * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bullet.x, bullet.y);
    ctx.lineTo(bullet.x - (bullet.vx / speed) * tail, bullet.y - (bullet.vy / speed) * tail);
    ctx.stroke();
  }

  // Core: darker edge first, then the bright center on top.
  ctx.fillStyle = style.edge;
  fillCircle(ctx, bullet.x, bullet.y, core);
  ctx.fillStyle = style.core;
  fillCircle(ctx, bullet.x, bullet.y, core * 0.6);
}

function fillCircle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
