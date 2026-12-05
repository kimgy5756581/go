// Draw order only (common rules section 3, Member 4).
// Each owner draws their own things; render.js only sets the order.
import { ENDING_FADE_SECONDS, WIDTH, HEIGHT } from './game.js';
import { drawRoom, drawItemLabels, itemLabelColor } from './rooms.js';
import { ITEMS } from './items.js';
import { drawBossDeath, drawRoomEnemy, drawRoomBoss } from './season-combat.js';
import { drawPlayer } from './player.js';

// Bullet looks (#42). Only the drawing gets bigger: the hitbox is bullet.r,
// set in projectile.js (Member 1), and stays the same.
const BULLET_STYLE = {
  fire: { glow: '255, 140, 30', edge: '#ff6a00', core: '#ffe066' },  // player shots
  ice: { glow: '70, 190, 255', edge: '#1e90ff', core: '#e8fbff' },   // enemy shots
  bolt: { glow: '255, 220, 60', edge: '#e6b800', core: '#fff7b0' },  // paralysis shots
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

  // Paralysis (3rd record): yellow sparks crackle over a stunned target.
  for (const enemy of game.enemies) {
    if (enemy.paralyzeT > 0) drawParalysisSparks(ctx, enemy.x, enemy.y, enemy.r, game.seconds);
  }
  if (game.boss && game.boss.paralyzeT > 0) {
    drawParalysisSparks(ctx, game.boss.x, game.boss.y, game.boss.r, game.seconds);
  }

  // 3. Bullets: player shots as fireballs, enemy shots as iceballs (#42).
  for (const bullet of game.bullets) drawBullet(ctx, bullet);

  // 4. Player (Member 1's drawPlayer; it also blinks while invincible).
  drawPlayer(ctx, game.player, game.seconds);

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
      const text = `${def.name} — ${def.text}`;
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

  // 5.6. Exit hint: the record must be read before leaving (#8).
  // Blink unlock banner (#61): teaches the new ability for a few seconds.
  if (game.blinkToast > 0) {
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#182733';
    ctx.fillStyle = '#bfe9ff';
    const banner = game.abilityBanner ?? 'New ability: Blink — press Shift to dash through danger (3s cooldown)';
    ctx.strokeText(banner, WIDTH / 2, 110);
    ctx.fillText(banner, WIDTH / 2, 110);
    ctx.textAlign = 'left';
  }

  if (game.exitHint) {
    const text = "Read the teacher's record first — press E by the glowing star";
    ctx.font = 'bold 14px sans-serif';
    const w = (ctx.measureText ? ctx.measureText(text).width : text.length * 7) + 28;
    ctx.fillStyle = 'rgba(18, 22, 18, 0.82)';
    ctx.fillRect((WIDTH - w) / 2, 44, w, 30);
    ctx.fillStyle = '#ffd94d';
    ctx.textAlign = 'center';
    ctx.fillText(text, WIDTH / 2, 64);
    ctx.textAlign = 'left';
  }

  // 6. Message (game over / victory / room cleared). During the ending
  // the credits carry the words instead.
  if (game.message && game.endingT === null) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, WIDTH / 2, HEIGHT / 2);
    ctx.textAlign = 'left';
  }

  // 7. Ending (#56): fade to white, then the credits.
  if (game.endingT !== null) {
    const fade = Math.min(1, game.endingT / ENDING_FADE_SECONDS);
    ctx.fillStyle = `rgba(255, 255, 255, ${fade})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const creditsAlpha = Math.min(1, Math.max(0, (game.endingT - ENDING_FADE_SECONDS) / 1.5));
    if (creditsAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = creditsAlpha;
      ctx.fillStyle = '#203038';
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('Seasons Out of Order', WIDTH / 2, 150);
      ctx.font = '16px sans-serif';
      ctx.fillText('The seasons return.', WIDTH / 2, 185);
      const lines = [
        'Member 1 — dwkwak0308-jpg · Player & combat',
        'Member 2 — harry9716 · Enemies & boss',
        'Member 3 — kimgy5756581 · Rooms, items & music',
        'Member 4 — calvin2001 · Progression, UI & story',
        '',
        'Music generated with Gemini',
        'Thank you for playing',
      ];
      lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, 240 + i * 26));
      if (game.state === 'victory') {
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('Press R to play again', WIDTH / 2, 240 + lines.length * 26 + 16);
      }
      ctx.restore();
      ctx.textAlign = 'left';
    }
  }
}

// One bullet: a soft glow, a tail behind it, a bright core with a darker edge.
// Exported for tests. It never changes the bullet itself.
export function drawBullet(ctx, bullet) {
  const style = bullet.enemy ? BULLET_STYLE.ice : (bullet.paralyze ? BULLET_STYLE.bolt : BULLET_STYLE.fire);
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

function drawParalysisSparks(ctx, x, y, r, seconds) {
  ctx.save();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = seconds * 9 + i * (Math.PI * 2 / 3);
    const x1 = x + Math.cos(a) * r;
    const y1 = y + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + Math.cos(a + 0.7) * 7, y1 + Math.sin(a + 0.7) * 7);
    ctx.lineTo(x1 + Math.cos(a + 0.2) * 11, y1 + Math.sin(a + 0.2) * 11);
    ctx.stroke();
  }
  ctx.restore();
}
