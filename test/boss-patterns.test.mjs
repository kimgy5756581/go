import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomBoss, updateRoomBoss } from '../src/season-combat.js';
import { drawBossWarning } from '../src/boss-patterns.js';
import { blocked } from '../src/logic.js';

const player = { x: 400, y: 270 };

for (const [season, names, counts] of [
  ['spring', ['Blossom Ring', 'Petal Fan', 'Thorn Cross', 'Seed Rain'], [[8], [5], [4, 4], [11]]],
  ['summer', ['Water Fan', 'Lily Cannon', 'Twin Ripples', 'Rising Current'], [[3], [1, 1, 1], [10, 10], [6]]],
  ['autumn', ['Antler Charge', 'Acorn Scatter', 'Leaf Squall', 'Bramble Pincer'], [[], [7], [5, 5], [6, 6]]],
  ['winter', ['Frozen Crown', 'Icicle Rain', 'Shattering Star', 'Whiteout'], [[12], [13, 13], [12, 12], [6, 6, 6]]],
]) {
  test(`${season}: all four attacks warn, fire in order, and repeat`, () => {
    const boss = createRoomBoss(season);
    for (const [index, name] of names.entries()) {
      assert.deepEqual(updateRoomBoss(boss, player, [], boss.cooldown), []);
      assert.equal(boss.phase, 'warning');
      assert.equal(boss.attack.name, name);
      const waveCounts = counts[index];
      if (!waveCounts.length) {
        updateRoomBoss(boss, player, [], boss.cooldown);
        assert.equal(boss.phase, 'charging');
        updateRoomBoss(boss, player, [], 1);
      }
      for (const expected of waveCounts) {
        const shots = updateRoomBoss(boss, { x: 850, y: 430 }, [], boss.cooldown);
        assert.equal(shots.length, expected);
        assert.ok(shots.every(bullet => bullet.enemy && bullet.damage > 0 &&
          !blocked(bullet.x, bullet.y, bullet.r, [])));
      }
      assert.equal(boss.phase, 'ready');
    }
    updateRoomBoss(boss, player, [], boss.cooldown);
    assert.equal(boss.attack.name, names[0]);
  });
}

test('a warning starts where its bullets will spawn and locks the aim', () => {
  const boss = createRoomBoss('summer');
  boss.attackIndex = 1;
  updateRoomBoss(boss, player, [], boss.cooldown);
  const starts = [];
  const ctx = {
    save() {}, restore() {}, setLineDash() {}, beginPath() {}, lineTo() {},
    stroke() {}, fillText() {}, moveTo(x, y) { starts.push([x, y]); },
  };
  drawBossWarning(ctx, boss);
  const [bullet] = updateRoomBoss(boss, { x: 800, y: 400 }, [], boss.cooldown);
  assert.deepEqual(starts, [[bullet.x, bullet.y]]);
  assert.ok(bullet.vx < 0);
  boss.hp = 0;
  assert.deepEqual(updateRoomBoss(boss, player, [], 2), []);
});

test('an antler charge stops before a solid obstacle', () => {
  const boss = createRoomBoss('autumn');
  const blocks = [{ x: 350, y: 200, w: 20, h: 140 }];
  updateRoomBoss(boss, player, blocks, boss.cooldown);
  updateRoomBoss(boss, player, blocks, boss.cooldown);
  updateRoomBoss(boss, player, blocks, 1);
  assert.equal(boss.phase, 'ready');
  assert.ok(boss.x < 500 && boss.x >= 370 + boss.r);
  assert.equal(blocked(boss.x, boss.y, boss.r, blocks), false);
});
