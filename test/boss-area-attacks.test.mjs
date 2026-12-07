import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monsoonArea, takeBossAreaDamage } from '../src/boss-area-attacks.js';
import { Game } from '../src/game.js';
import { PLAY_AREA } from '../src/logic.js';

const input = { keys: new Set(), aim: { x: 800, y: 270 }, firing: false };

function beginAreaWarning(room, x, y, roll = 0.5) {
  const game = new Game();
  game.start();
  game.loadRoom(room);
  game.random = () => roll;
  Object.assign(game.player, { x, y });
  game.boss.attackIndex = 4;
  game.update(game.boss.cooldown, input);
  assert.equal(game.boss.phase, 'warning');
  assert.equal(game.boss.cooldown, 1);
  return game;
}

test('spring earthquake warns for one second and damages only the half marked at the start', () => {
  const game = beginAreaWarning(1, 800, 370);
  const { x, y, w, h } = PLAY_AREA;
  assert.deepEqual(game.boss.attack.area, { kind: 'quake', x, y: y + h / 2, w, h: h / 2 });
  game.update(0.75, input);
  assert.equal(game.player.hp, 100);
  game.update(0.25, input);
  assert.equal(game.boss.phase, 'area');
  assert.equal(game.player.hp, 76);

  const dodged = beginAreaWarning(1, 800, 370);
  dodged.player.y = 120;
  dodged.update(1, input);
  assert.equal(dodged.player.hp, 100);
  dodged.player.y = 370;
  dodged.update(0.1, input);
  assert.equal(dodged.player.hp, 100); // the petals stay visible after the single hit
});

test('summer monsoon selects one of three equal bands and can hit once while rain is falling', () => {
  const { x, y, w, h } = PLAY_AREA;
  for (const [index, roll] of [0.05, 0.5, 0.95].entries()) {
    assert.deepEqual(monsoonArea(() => roll), { kind: 'monsoon', x, y: y + index * h / 3, w, h: h / 3 });
  }
  const game = beginAreaWarning(3, 650, 340, 0.5);
  const selected = game.boss.attack.area;
  game.player.y = 150;
  game.update(1, input);
  assert.equal(game.player.hp, 100);
  assert.equal(game.boss.attack.area, selected);

  game.player.y = 270;
  game.update(0.05, input);
  assert.equal(game.player.hp, 80);
  game.update(0.95, input);
  assert.equal(game.boss.phase, 'area');
  assert.equal(game.player.hp, 80);
});

test('winter nova reaches around the boss and leaves safe margins around the arena', () => {
  const game = beginAreaWarning(7, 690, 270);
  const { x, y, rx, ry } = game.boss.attack.area;
  game.player.x = x - rx - 12;
  game.update(1, input);
  assert.equal(game.player.hp, 100);
  for (const edge of [{ x: x - rx - 1, y }, { x: x + rx + 1, y }, { x, y: y - ry - 1 }, { x, y: y + ry + 1 }]) {
    assert.equal(takeBossAreaDamage(game.boss, edge), 0);
  }

  game.player.x = 330; // inside the ellipse on the other side from the warning-start position
  game.player.invincible = 0.1;
  game.update(0, input);
  assert.equal(game.player.hp, 100);
  game.update(0.12, input);
  assert.equal(game.player.hp, 74);
});
