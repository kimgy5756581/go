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
  return game;
}

test('spring earthquake warns for two seconds and damages only the half marked at the start', () => {
  const game = beginAreaWarning(1, 800, 370);
  const { x, y, w, h } = PLAY_AREA;
  assert.equal(game.boss.cooldown, 2);
  assert.deepEqual(game.boss.attack.area, { kind: 'quake', x, y: y + h / 2, w, h: h / 2 });
  game.update(1.75, input);
  assert.equal(game.player.hp, 100);
  game.update(0.25, input);
  assert.equal(game.boss.phase, 'area');
  assert.equal(game.player.hp, 76);

  const dodged = beginAreaWarning(1, 800, 370);
  dodged.player.y = 120;
  dodged.update(2, input);
  assert.equal(dodged.player.hp, 100);
  dodged.player.y = 370;
  dodged.update(0.1, input);
  assert.equal(dodged.player.hp, 100); // the cracks stay visible after the single hit
});

test('summer monsoon selects one of three equal bands and can hit once while rain is falling', () => {
  const { x, y, w, h } = PLAY_AREA;
  for (const [index, roll] of [0.05, 0.5, 0.95].entries()) {
    assert.deepEqual(monsoonArea(() => roll), { kind: 'monsoon', x, y: y + index * h / 3, w, h: h / 3 });
  }
  const game = beginAreaWarning(3, 650, 340, 0.5);
  const selected = game.boss.attack.area;
  game.player.y = 150;
  game.update(1.7, input);
  assert.equal(game.player.hp, 100);
  assert.equal(game.boss.attack.area, selected);

  game.player.y = 270;
  game.update(0.05, input);
  assert.equal(game.player.hp, 80);
  game.update(0.95, input);
  assert.equal(game.boss.phase, 'area');
  assert.equal(game.player.hp, 80);
});

test('winter breath locks a forward cone and respects existing invincibility', () => {
  const game = beginAreaWarning(7, 690, 270);
  const { x, y, angle, range } = game.boss.attack.area;
  assert.equal(angle, 0);
  game.player.x = 330;
  game.update(1.05, input);
  assert.equal(game.player.hp, 100);
  assert.equal(takeBossAreaDamage(game.boss, { x: x + range + 1, y }), 0);
  assert.equal(takeBossAreaDamage(game.boss, { x: x + 75, y: y - 95 }), 0);

  game.player.x = 690;
  game.player.invincible = 0.1;
  game.update(0, input);
  assert.equal(game.player.hp, 100);
  game.update(0.12, input);
  assert.equal(game.player.hp, 74);
});
