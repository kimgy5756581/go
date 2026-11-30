import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAY_AREA, blocked, resolveCircle } from '../src/logic.js';
import { roomBlocks } from '../src/rooms.js';

test('blocked: 빈 공간은 false, 벽에 닿으면 true', () => {
  const blocks = roomBlocks(0);
  assert.equal(blocked(480, 150, 12, blocks), false); // 꽃밭과 개울 사이 빈 공간
  assert.equal(blocked(45, 270, 12, blocks), true); // 왼쪽 벽
  assert.equal(blocked(915, 270, 12, blocks), true); // 오른쪽 벽
  assert.equal(blocked(480, 55, 12, blocks), true); // 위쪽 벽
  assert.equal(blocked(480, 485, 12, blocks), true); // 아래쪽 벽
});

test('blocked: 장애물에 겹치면 true, 경계에 닿으면 false', () => {
  const blocks = roomBlocks(0);
  // 개울 [380, 240, 200, 64] 위쪽 경계: 중심은 겹침, 바깥 경계는 안 닿음
  // 왼쪽 경계(380)는 낮은 부쉬 [340, 250, 40, 40]와 맞닿아 있어 경계 테스트에 쓸 수 없다.
  assert.equal(blocked(480, 270, 12, blocks), true);
  assert.equal(blocked(480, 240 - 12, 12, blocks), false);
  assert.equal(blocked(480, 240 - 11, 12, blocks), true);
});

test('resolveCircle: 장애물에 겹친 원을 밖으로 밀어낸다', () => {
  const blocks = roomBlocks(0);
  const entity = { x: 480, y: 270, r: 12 }; // 개울 한가운데
  assert.equal(blocked(entity.x, entity.y, entity.r, blocks), true);
  assert.equal(resolveCircle(entity, blocks), true);
  assert.equal(blocked(entity.x, entity.y, entity.r, blocks), false);
});

test('resolveCircle: 벽 밖으로 나간 원을 플레이 영역 안으로 돌려놓는다', () => {
  const blocks = roomBlocks(0);
  const entity = { x: 20, y: 270, r: 12 };
  assert.equal(resolveCircle(entity, blocks), true);
  assert.equal(entity.x, PLAY_AREA.x + entity.r);
  assert.equal(blocked(entity.x, entity.y, entity.r, blocks), false);
});

test('resolveCircle: 빈 공간에서는 움직이지 않고 false', () => {
  const blocks = roomBlocks(0);
  const entity = { x: 480, y: 150, r: 12 };
  assert.equal(resolveCircle(entity, blocks), false);
  assert.equal(entity.x, 480);
  assert.equal(entity.y, 150);
});

test('resolveCircle: 중심이 장애물 안에 있어도 플레이 영역 안에서 밀어낸다', () => {
  // 위쪽 벽에 붙은 블록. 중심이 블록 안에 있는 원은 가장 가까운 유효한 쪽으로 나간다.
  const blocks = [{ x: 430, y: 48, w: 40, h: 444 }];
  const entity = { x: 435, y: 270, r: 12 }; // 블록 한가운데
  assert.equal(blocked(entity.x, entity.y, entity.r, blocks), true);
  assert.equal(resolveCircle(entity, blocks), true);
  assert.equal(blocked(entity.x, entity.y, entity.r, blocks), false);
  // 왼쪽으로 나간다 (가장 가까운 쪽). 위쪽으로 나가면 플레이 영역 밖이다.
  assert.equal(entity.x, 430 - entity.r);
  assert.equal(entity.y, 270);
});
