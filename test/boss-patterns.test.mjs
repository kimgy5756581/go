import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawBossAttackCue } from '../src/boss-patterns.js';
import { createRoomBoss, createRoomEnemy, drawRoomEnemy, updateRoomBoss, updateRoomEnemy } from '../src/season-combat.js';
import { blocked, PLAY_AREA } from '../src/logic.js';

const player = { x: 400, y: 270 };

for (const [season, names, counts] of [
  ['spring', ['Blossom Ring', 'Petal Fan', 'Thorn Cross', 'Seed Rain', 'Blossom Quake'], [[8], [5], [4, 4], [11], null]],
  ['summer', ['Water Fan', 'Lily Cannon', 'Twin Ripples', 'Rising Current', 'Monsoon'], [[3], [1, 1, 1], [10, 10], [6], null]],
  ['autumn', ['Antler Charge', 'Acorn Scatter', 'Leaf Squall', 'Bramble Pincer'], [[], [7], [5, 5], [6, 6]]],
  ['winter', ['Frozen Crown', 'Icicle Rain', 'Shattering Star', 'Whiteout', 'Frost Breath'], [[12], [13, 13], [12, 12], [6, 6, 6], null]],
]) {
  test(`${season}: all attacks wind up, start in order, and repeat`, () => {
    const boss = createRoomBoss(season);
    for (const [index, name] of names.entries()) {
      assert.deepEqual(updateRoomBoss(boss, player, [], boss.cooldown), []);
      assert.equal(boss.phase, 'warning');
      assert.equal(boss.attack.name, name);
      const waveCounts = counts[index];
      if (waveCounts === null) {
        assert.deepEqual(updateRoomBoss(boss, player, [], boss.cooldown), []);
        assert.equal(boss.phase, 'area');
        assert.deepEqual(updateRoomBoss(boss, player, [], boss.cooldown), []);
        assert.equal(boss.phase, 'ready');
        continue;
      }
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

test('a boss locks its aim when the attack winds up', () => {
  const boss = createRoomBoss('summer');
  boss.attackIndex = 1;
  updateRoomBoss(boss, player, [], boss.cooldown);
  const [bullet] = updateRoomBoss(boss, { x: 800, y: 400 }, [], boss.cooldown);
  assert.equal(bullet.x, boss.x - boss.r - bullet.r);
  assert.equal(bullet.y, boss.y);
  assert.ok(bullet.vx < 0);
  boss.hp = 0;
  assert.deepEqual(updateRoomBoss(boss, player, [], 2), []);
});

function recordStrokes() {
  const strokes = [];
  let path, dash, arcs;
  const ctx = {
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, closePath() {}, fill() {},
    beginPath() { path = []; arcs = []; },
    arc(x, y, r, start, end) { arcs.push([x, y, r, start, end]); },
    moveTo(x, y) { path.push([x, y]); },
    lineTo(x, y) { path.push([x, y]); },
    setLineDash(pattern) { dash = pattern; },
    stroke() { strokes.push({ path, arcs, dash, color: this.strokeStyle }); },
  };
  return { ctx, strokes };
}

test('only edge-fired volleys draw solid paths before their shots spawn', () => {
  for (const [season, index] of [['spring', 3], ['summer', 3], ['autumn', 3], ['winter', 1], ['winter', 3]]) {
    const boss = createRoomBoss(season);
    boss.attackIndex = index;
    updateRoomBoss(boss, player, [], boss.cooldown);
    const waveCount = boss.attack.waves.length;
    for (let wave = 0; wave < waveCount; wave++) {
      const { ctx, strokes } = recordStrokes();
      drawBossAttackCue(ctx, boss);
      assert.equal(strokes.length, 1);
      assert.deepEqual(strokes[0].dash, []);
      const shots = updateRoomBoss(boss, player, [], boss.cooldown);
      assert.equal(strokes[0].path.length, shots.length * 2);
      for (const [i, shot] of shots.entries()) {
        const [start, [endX, endY]] = strokes[0].path.slice(i * 2, i * 2 + 2);
        assert.deepEqual(start, [shot.x, shot.y]);
        if (Math.abs(shot.vx) > Math.abs(shot.vy)) {
          assert.equal(endX, shot.vx > 0 ? PLAY_AREA.x + PLAY_AREA.w : PLAY_AREA.x);
          assert.equal(endY, shot.y);
        } else {
          assert.equal(endX, shot.x);
          assert.equal(endY, shot.vy > 0 ? PLAY_AREA.y + PLAY_AREA.h : PLAY_AREA.y);
        }
      }
    }
    const { ctx, strokes } = recordStrokes();
    drawBossAttackCue(ctx, boss);
    assert.deepEqual(strokes, []);
  }

  const boss = createRoomBoss('spring');
  updateRoomBoss(boss, player, [], boss.cooldown);
  const { ctx, strokes } = recordStrokes();
  drawBossAttackCue(ctx, boss);
  assert.deepEqual(strokes, []);
});

test('an antler charge shows a red line to its stopping point before a solid obstacle', () => {
  const boss = createRoomBoss('autumn');
  const blocks = [{ x: 350, y: 200, w: 20, h: 140 }];
  updateRoomBoss(boss, player, blocks, boss.cooldown);
  const { ctx, strokes } = recordStrokes();
  drawBossAttackCue(ctx, boss);
  assert.equal(strokes.length, 1);
  assert.equal(strokes[0].color, '#ff6666');
  const [start, stop] = strokes[0].path;
  assert.deepEqual(start, [boss.x, boss.y]);
  updateRoomBoss(boss, player, blocks, boss.cooldown);
  drawBossAttackCue(ctx, boss);
  assert.equal(strokes.length, 1);
  updateRoomBoss(boss, player, blocks, 1);
  assert.equal(boss.phase, 'ready');
  assert.deepEqual(stop, [boss.x, boss.y]);
  assert.ok(boss.x < 500 && boss.x >= 370 + boss.r);
  assert.equal(blocked(boss.x, boss.y, boss.r, blocks), false);
});

for (const [obstacle, blocks, target] of [
  ['wall', [], { x: PLAY_AREA.x + 12, y: 270 }],
  ['nearby block', [{ x: 565, y: 200, w: 30, h: 140 }], { x: 650, y: 270 }],
]) {
  test(`an antler charge blocked by a ${obstacle} warns and fires a radial burst`, () => {
    const boss = createRoomBoss('autumn');
    if (obstacle === 'wall') boss.x = PLAY_AREA.x + boss.r;
    const start = [boss.x, boss.y];
    assert.deepEqual(updateRoomBoss(boss, target, blocks, boss.cooldown), []);
    assert.equal(boss.phase, 'warning');
    const { ctx, strokes } = recordStrokes();
    drawBossAttackCue(ctx, boss);
    assert.equal(strokes.length, 1);
    assert.equal(strokes[0].color, '#ff6666');
    assert.deepEqual(strokes[0].path, []);
    assert.deepEqual(strokes[0].arcs, [[boss.x, boss.y, boss.r + 14, 0, 2 * Math.PI]]);

    const shots = updateRoomBoss(boss, target, blocks, boss.cooldown);
    assert.equal(shots.length, 8);
    assert.ok(shots.every(shot => shot.enemy && !blocked(shot.x, shot.y, shot.r, blocks)));
    assert.ok(shots.some(shot => shot.vx > 0) && shots.some(shot => shot.vx < 0));
    assert.deepEqual([boss.x, boss.y], start);
    assert.equal(boss.phase, 'ready');

    updateRoomBoss(boss, target, blocks, boss.cooldown);
    assert.equal(boss.attack.name, 'Acorn Scatter');
  });
}

test('only assassins show a red charge line during enemy wind-up', () => {
  const { ctx, strokes } = recordStrokes();
  const assassin = createRoomEnemy('spring', 8, 400, 270, 0);
  const target = { x: 490, y: 270 };
  assassin.cooldown = 0;
  updateRoomEnemy(assassin, target, [], 0);
  drawRoomEnemy(ctx, assassin, 0);
  const redStrokes = () => strokes.filter(stroke => stroke.color === '#ff6666');
  const [cue] = redStrokes();
  assert.deepEqual(cue.path, [[assassin.x, assassin.y],
    [assassin.x + assassin.profile.speed * assassin.profile.duration, assassin.y]]);
  updateRoomEnemy(assassin, target, [], assassin.cooldown);
  drawRoomEnemy(ctx, assassin, 0);
  const mage = createRoomEnemy('spring', 7, 400, 270, 0);
  updateRoomEnemy(mage, target, [], mage.cooldown);
  drawRoomEnemy(ctx, mage, 0);
  assert.equal(redStrokes().length, 1);
});
