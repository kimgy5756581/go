// Draw order only (common rules section 3, Member 4).
// Each owner draws their own things; render.js only sets the order.
import { WIDTH, HEIGHT } from './game.js';
import { drawRoom } from './rooms.js';
import { drawRoomEnemy, drawRoomBoss } from './season-combat.js';
import { drawPlayer } from './player.js';

const COLORS = {
  bullet: '#f2c14e',
  enemyBullet: '#e86a6a',
};

export function drawGame(ctx, game) {
  // 1. Room (floor, walls, exit, log, items). The room draws its own
  // things; render.js only sets the order (common rules section 3).
  drawRoom(ctx, { roomIndex: game.roomIndex, cleared: game.cleared, logsFound: [], items: game.items }, game.seconds);

  // 2. Enemies and the boss.
  for (const enemy of game.enemies) drawRoomEnemy(ctx, enemy, game.seconds);
  if (game.boss) drawRoomBoss(ctx, game.boss, game.seconds);

  // 3. Bullets: player shots in gold, enemy shots in red.
  for (const bullet of game.bullets) {
    ctx.fillStyle = bullet.enemy ? COLORS.enemyBullet : COLORS.bullet;
    fillCircle(ctx, bullet.x, bullet.y, bullet.r);
  }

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

  // 6. Message (game over / victory / room cleared).
  if (game.message) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, WIDTH / 2, HEIGHT / 2);
    ctx.textAlign = 'left';
  }
}

function fillCircle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
