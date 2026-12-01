// Draw order only (common rules section 3, Member 4).
// Each owner draws their own things. Until Member 1's drawPlayer exists,
// the player is a simple circle drawn here.
import { WIDTH, HEIGHT } from './game.js';
import { drawRoom, itemBob } from './rooms.js';
import { ITEMS } from './items.js';
import { drawRoomEnemy, drawRoomBoss } from './season-combat.js';

const COLORS = {
  bullet: '#f2c14e',
  enemyBullet: '#e86a6a',
  player: '#f3e9d2',
};

// Item label/toast colors, matching each sprite's glow (rooms.js).
const ITEM_LABEL_COLOR = {
  'repair-kit': '#7ddc8a',
  'power-cell': '#ffd94d',
  'rapid-core': '#6fd6ff',
};

export function drawGame(ctx, game) {
  // 1. Room (floor, walls, exit, log, items). The room draws its own
  // things; render.js only sets the order (common rules section 3).
  drawRoom(ctx, { roomIndex: game.roomIndex, cleared: game.cleared, logsFound: [], items: game.items }, game.seconds);

  // 1.5. Item labels: each item's effect floats above it, so the player
  // knows what it does before walking over it.
  for (const item of game.items || []) {
    if (item.taken) continue;
    const def = ITEMS.find((it) => it.id === item.id);
    if (!def) continue;
    const y = item.y + itemBob(item, game.seconds) - 24;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 24, 20, 0.85)';
    ctx.strokeText(def.label, item.x, y);
    ctx.fillStyle = ITEM_LABEL_COLOR[item.id] || '#ffffff';
    ctx.fillText(def.label, item.x, y);
    ctx.textAlign = 'left';
  }

  // 2. Enemies and the boss.
  for (const enemy of game.enemies) drawRoomEnemy(ctx, enemy, game.seconds);
  if (game.boss) drawRoomBoss(ctx, game.boss, game.seconds);

  // 3. Bullets: player shots in gold, enemy shots in red.
  for (const bullet of game.bullets) {
    ctx.fillStyle = bullet.enemy ? COLORS.enemyBullet : COLORS.bullet;
    fillCircle(ctx, bullet.x, bullet.y, bullet.r);
  }

  // 4. Player (temporary circle until drawPlayer arrives; blinks while invincible).
  const { player } = game;
  if (!(player.invincible > 0 && Math.floor(game.seconds * 10) % 2 === 0)) {
    ctx.fillStyle = COLORS.player;
    fillCircle(ctx, player.x, player.y, player.r);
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
      const text = `${def.name} — ${def.text}`;
      ctx.font = 'bold 14px sans-serif';
      const w = (ctx.measureText ? ctx.measureText(text).width : text.length * 7) + 28;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(18, 22, 18, 0.82)';
      ctx.fillRect((WIDTH - w) / 2, 44, w, 30);
      ctx.fillStyle = ITEM_LABEL_COLOR[def.id] || '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(text, WIDTH / 2, 64);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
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
