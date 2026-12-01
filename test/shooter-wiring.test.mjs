import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';

test('the winter encounter spawns a Frost Droplet and consumes its real shot on hit', () => {
  let seed = 42;
  const game = new Game(() => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  game.start();
  game.loadRoom(6);
  assert.equal(game.enemies.length, 15);
  const shooters = game.enemies.filter(enemy => enemy.kind === 'shooter');
  assert.equal(shooters.length, 1);
  const [shooter] = shooters;
  assert.equal(shooter.hp, 40);
  assert.equal(shooter.cooldown, 1.4);
  game.enemies = [shooter];
  game.player.x = 120;
  game.player.y = 270;
  Object.assign(shooter, { x: 170, y: 270, cooldown: 0 });
  const input = { keys: new Set(), aim: { x: 0, y: 0 }, firing: false };
  game.update(0, input);
  assert.equal(shooter.phase, 'warning');
  assert.equal(game.bullets.length, 0);
  game.update(shooter.cooldown, input);
  assert.equal(game.bullets.length, 1);
  const [shot] = game.bullets;
  assert.equal(shot.damage, 10);
  assert.equal(shot.vx, -215);
  assert.equal(shooter.x, 170);
  assert.equal(shooter.cooldown, 1.4);
  const hp = game.player.hp;
  for (let i = 0; i < 6; i++) game.update(0.04, input);
  assert.equal(game.player.hp, hp - 10);
  assert.equal(game.bullets.length, 0);
});
