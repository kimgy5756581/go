import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer, updatePlayer } from '../src/player.js';
import { roomBlocks } from '../src/rooms.js';
import { blocked } from '../src/logic.js';

function input(keys, firing = false) {
  return { keys: new Set(keys), firing, aim: { x: 0, y: 0 } };
}

test('updatePlayer: 장애물을 통과하지 않는다 — 개울 앞에서 멈춘다', () => {
  const blocks = roomBlocks(0);
  const player = createPlayer();
  // 개울 [380, 240, 200, 64] 위쪽에서 아래로 걷는다.
  // x=480은 개울 가운데라 모서리가 아니라 평평한 위쪽 경계에 닿는다.
  // 왼쪽에서 접근하면 개울 모서리(380, 240)에 스쳐 resolveCircle이 경계에 걸린다.
  player.x = 480;
  player.y = 150;
  for (let i = 0; i < 120; i++) {
    updatePlayer(player, input(['KeyS']), blocks, 1 / 60);
    assert.equal(blocked(player.x, player.y, player.r, blocks), false,
      `player entered a block at (${player.x}, ${player.y})`);
  }
  // 개울 위쪽 경계(240)에서 반지름만큼 멈춘다.
  assert.ok(player.y <= 240 - player.r + 0.001, `player.y = ${player.y}`);
  assert.ok(player.y > 150, 'player did not move');
});

test('updatePlayer: 벽을 따라 미끄러진다 — 세로 벽에 붙어 아래로 계속 간다', () => {
  // 플레이 영역을 위아래로 가로지르는 세로 벽. 돌아갈 수 없다.
  const blocks = [{ x: 430, y: 48, w: 40, h: 444 }];
  const player = createPlayer();
  player.x = 400;
  player.y = 270;
  for (let i = 0; i < 120; i++) {
    // 오른쪽+아래 대각선으로 걷는다.
    updatePlayer(player, input(['KeyD', 'KeyS']), blocks, 1 / 60);
    assert.equal(blocked(player.x, player.y, player.r, blocks), false,
      `player entered a block at (${player.x}, ${player.y})`);
  }
  // x는 벽(430)에서 반지름만큼 멈추고, y는 아래로 미끄러져 계속 간다.
  assert.ok(player.x <= 430 - player.r + 0.001, `player.x = ${player.x}`);
  assert.ok(player.y > 400, `player.y = ${player.y}`);
});

test('updatePlayer: 장애물이 없으면 자유롭게 움직인다', () => {
  const player = createPlayer();
  updatePlayer(player, input(['KeyD']), [], 1);
  assert.equal(player.x, 110 + 185);
  assert.equal(player.y, 270);
});

test('updatePlayer: 플레이 영역 밖으로 나가지 않는다', () => {
  const player = createPlayer();
  player.x = 900;
  player.y = 270;
  for (let i = 0; i < 60; i++) {
    updatePlayer(player, input(['KeyD']), [], 1 / 60);
  }
  assert.ok(player.x <= 920 - player.r, `player.x = ${player.x}`);
});

test('Blink follows the last movement direction after firing while stationary', () => {
  const player = createPlayer();
  player.blinkUnlocked = true;
  updatePlayer(player, input(['KeyD']), [], 0.1);

  const shot = updatePlayer(player, {
    ...input([], true),
    aim: { x: 0, y: player.y },
  }, [], 0);
  assert.ok(shot.vx < 0);
  assert.notEqual(player.attackFacing, player.moveFacing);

  const { x, y } = player;
  updatePlayer(player, input(['ShiftLeft']), [], 0);
  assert.equal(player.x, x + 130);
  assert.equal(player.y, y);
});

test('Blink crosses a thin block when there is room to land beyond it', () => {
  const player = createPlayer();
  player.blinkUnlocked = true;
  const { x, y } = player;
  const blocks = [{ x: x - 20, y: y + 40, w: 40, h: 20 }];

  updatePlayer(player, input(['ShiftLeft']), blocks, 0);

  assert.equal(player.y, y + 130);
  assert.equal(blocked(player.x, player.y, player.r, blocks), false);
});

test('Blink stops before a thick block when the far side is out of range', () => {
  const player = createPlayer();
  player.blinkUnlocked = true;
  const { x, y } = player;
  const blocks = [{ x: x - 20, y: y + 40, w: 40, h: 120 }];

  updatePlayer(player, input(['ShiftLeft']), blocks, 0);

  assert.equal(player.y, blocks[0].y - player.r);
  assert.equal(blocked(player.x, player.y, player.r, blocks), false);
});

test('Blink blocks new presses during cooldown and requires a fresh press afterward', () => {
  const player = createPlayer();
  player.y = 100;
  player.blinkUnlocked = true;
  const shift = input(['ShiftRight']);

  updatePlayer(player, shift, [], 0);
  assert.equal(player.y, 230);
  assert.equal(player.blinkCooldown, 3);

  updatePlayer(player, input([]), [], 1);
  updatePlayer(player, shift, [], 1);
  assert.equal(player.y, 230);
  assert.equal(player.blinkCooldown, 1);

  updatePlayer(player, shift, [], 1);
  assert.equal(player.y, 230);
  assert.equal(player.blinkCooldown, 0);

  updatePlayer(player, input([]), [], 0);
  updatePlayer(player, shift, [], 0);
  assert.equal(player.y, 360);
  assert.equal(player.blinkCooldown, 3);
});

test('Blink remembers diagonal movement after stopping and travels 130 pixels', () => {
  const player = createPlayer();
  player.blinkUnlocked = true;

  updatePlayer(player, input(['KeyD', 'KeyS']), [], 0.1);
  updatePlayer(player, input([]), [], 0.1);
  const { x, y } = player;
  updatePlayer(player, input(['ShiftLeft']), [], 0);

  const offsetX = player.x - x;
  const offsetY = player.y - y;
  assert.ok(offsetX > 0 && offsetY > 0);
  assert.ok(Math.abs(offsetX - offsetY) < 1e-9);
  assert.ok(Math.abs(Math.hypot(offsetX, offsetY) - 130) < 1e-9);
});
