import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoomEnemy, drawRoomEnemy, updateRoomEnemy } from '../src/season-combat.js';

test('seasonal ranged enemies wind up, show a release pose when their shots spawn, and return to idle', t => {
  const originalImage = globalThis.Image;
  const originalDocument = globalThis.document;
  globalThis.Image = class {
    complete = true;
    naturalWidth = 80;
    naturalHeight = 80;
  };
  globalThis.document = {
    createElement() {
      const frame = {
        getContext: () => ({ drawImage(_image, ...rect) { frame.rect = rect; } }),
      };
      return frame;
    },
  };
  t.after(() => {
    globalThis.Image = originalImage;
    globalThis.document = originalDocument;
  });

  let displayed;
  const ctx = { save() {}, restore() {}, translate() {}, drawImage(image) { displayed = image; } };
  const player = { x: 600, y: 250 };
  for (const [season, index, room, count] of [
    ['spring', 6, 0, 1], ['summer', 6, 2, 2], ['autumn', 6, 4, 3],
    ['winter', 7, 6, 1], ['winter', 6, 6, 1], // regular mage and Frost Droplet
  ]) {
    const enemy = createRoomEnemy(season, index, 400, 250, room);
    drawRoomEnemy(ctx, enemy, 0);
    const idle = displayed;
    assert.deepEqual(updateRoomEnemy(enemy, player, [], enemy.cooldown), []);
    drawRoomEnemy(ctx, enemy, 0);
    assert.equal(displayed, idle);

    assert.deepEqual(updateRoomEnemy(enemy, player, [], enemy.cooldown - 0.1), []);
    drawRoomEnemy(ctx, enemy, 0);
    const windup = displayed;
    assert.notEqual(windup, idle);
    assert.ok(windup.rect[3] < idle.naturalHeight);

    assert.equal(updateRoomEnemy(enemy, player, [], enemy.cooldown).length, count);
    drawRoomEnemy(ctx, enemy, 0);
    assert.notEqual(displayed, idle);
    assert.notEqual(displayed, windup);
    assert.ok(displayed.rect[1] < 0);

    assert.deepEqual(updateRoomEnemy(enemy, player, [], 0.17), []);
    drawRoomEnemy(ctx, enemy, 0);
    assert.equal(displayed, idle);
  }
});
