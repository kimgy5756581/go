import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_LAYOUTS, PLAY_AREA, roomLayout, roomBlocks, spawnPosition, drawRoom, drawItemLabels, itemLabelColor } from '../src/rooms.js';

// 고정 시드 난수. 같은 시드면 같은 수열이 나온다.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function insidePlayArea(rect) {
  return (
    rect.x >= PLAY_AREA.x && rect.y >= PLAY_AREA.y &&
    rect.x + rect.w <= PLAY_AREA.x + PLAY_AREA.w &&
    rect.y + rect.h <= PLAY_AREA.y + PLAY_AREA.h
  );
}

// 그리기 기록용 가짜 캔버스. [색, x, y, w, h]를 순서대로 모은다.
function recordDraw(roomIndex, seconds, game = {}) {
  const rects = [];
  const ctx = {
    fillStyle: '',
    fillRect(x, y, w, h) { rects.push([this.fillStyle, x, y, w, h]); },
  };
  drawRoom(ctx, { roomIndex, cleared: false, logsFound: [], ...game }, seconds);
  return rects;
}

test('방 목록: 계절마다 잡몹존 1개 + 보스방 1개씩 4계절(8개). 겨울 보스방이 마지막', () => {
  assert.equal(ROOM_LAYOUTS.length, 8);
  const spring = ROOM_LAYOUTS[0];
  assert.equal(spring.name, 'Garden in Bloom');
  assert.equal(spring.season, 'spring');
  assert.equal(spring.musicId, 'spring-mob');
  assert.equal(spring.enemyCount, 9);
  // 방마다 곡 1개씩: 잡몹존은 계절 곡, 보스방은 같은 계절의 보스 곡.
  assert.deepEqual(
    ROOM_LAYOUTS.map((l) => l.musicId),
    ['spring-mob', 'spring-boss', 'summer-mob', 'summer-boss', 'autumn-mob', 'autumn-boss', 'winter-mob', 'winter-boss'],
  );
  // 잡몹존 적 수: 봄 9, 여름 11, 가을 13, 겨울 15. 보스방 4곳은 적이 없다.
  assert.deepEqual([0, 2, 4, 6].map((i) => ROOM_LAYOUTS[i].enemyCount), [9, 11, 13, 15]);
  assert.deepEqual([1, 3, 5, 7].map((i) => ROOM_LAYOUTS[i].enemyCount), [0, 0, 0, 0]);
  // 보스방 4곳은 적이 없고, 봄 보스방에만 봄 보스가 있다.
  assert.deepEqual(
    ROOM_LAYOUTS.map((l) => l.boss),
    [null, 'spring', null, null, null, null, null, null],
  );
  assert.equal(ROOM_LAYOUTS[7].name, 'Silent Ice Hall');
});

test('모든 방 장애물: 전부 플레이 영역 안에 있고 서로 겹치지 않는다', () => {
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    const blocks = roomBlocks(i);
    for (const b of blocks) {
      assert.ok(b.w > 0 && b.h > 0, `room ${i}: bad block ${JSON.stringify(b)}`);
      assert.ok(insidePlayArea(b), `room ${i}: block outside play area: ${JSON.stringify(b)}`);
    }
    for (let a = 0; a < blocks.length; a++) {
      for (let c = a + 1; c < blocks.length; c++) {
        assert.ok(!overlaps(blocks[a], blocks[c]),
          `room ${i}: blocks overlap: ${a} and ${c}`);
      }
    }
  }
});

test('모든 방 시작 위치·출구·기록·아이템 자리: 영역 안에 있고 장애물과 안 겹친다', () => {
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    const layout = ROOM_LAYOUTS[i];
    const blocks = roomBlocks(i);
    const points = [
      { ...layout.spawn, w: 24, h: 24 },
      ...(layout.exit ? [{ ...layout.exit }] : []),
      ...(layout.log
        ? [{ x: layout.log.x - 8, y: layout.log.y - 11, w: 16, h: 22 }]
        : []),
      ...layout.itemSpots.map((s) => ({ x: s.x - 5, y: s.y - 5, w: 10, h: 10 })),
    ];
    for (const p of points) {
      assert.ok(insidePlayArea(p), `room ${i}: point outside play area: ${JSON.stringify(p)}`);
      for (const b of blocks) {
        assert.ok(!overlaps(p, b), `room ${i}: point overlaps block: ${JSON.stringify(p)}`);
      }
    }
  }
});

test('봄 보스 출현 자리(740, 270)는 1번 방 장애물과 안 겹친다', () => {
  const boss = { x: 740 - 48, y: 270 - 48, w: 96, h: 96 };
  for (const b of roomBlocks(1)) {
    assert.ok(!overlaps(boss, b), `boss spawn overlaps block: ${JSON.stringify(b)}`);
  }
});

test('roomBlocks: 보스 방은 마지막 인덱스, 모르는 인덱스는 에러', () => {
  assert.deepEqual(roomBlocks(0, true), roomBlocks(ROOM_LAYOUTS.length - 1));
  assert.ok(roomBlocks(ROOM_LAYOUTS.length - 1).length > 0);
  assert.throws(() => roomBlocks(99), /unknown room layout/);
  assert.equal(roomLayout(0).season, 'spring');
});

test('spawnPosition: 모든 방에서 플레이어와 230 이상 떨어지고 장애물 안에 안 들어간다', () => {
  const player = { x: 110, y: 270 };
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    const blocks = roomBlocks(i);
    for (let n = 0; n < 50; n++) {
      const pos = spawnPosition(mulberry32(i * 100 + n + 1), player, blocks);
      assert.ok(pos, `room ${i}: spawnPosition returned null`);
      assert.ok(Math.hypot(pos.x - player.x, pos.y - player.y) >= 230,
        `room ${i}: too close: ${JSON.stringify(pos)}`);
      for (const b of blocks) {
        const inside = pos.x > b.x - 16 && pos.x < b.x + b.w + 16 &&
          pos.y > b.y - 16 && pos.y < b.y + b.h + 16;
        assert.ok(!inside, `room ${i}: spawn inside block: ${JSON.stringify(pos)}`);
      }
    }
  }
});

test('spawnPosition: 같은 시드면 같은 위치가 나온다', () => {
  const player = { x: 110, y: 270 };
  const blocks = roomBlocks(0);
  const a = spawnPosition(mulberry32(42), player, blocks);
  const b = spawnPosition(mulberry32(42), player, blocks);
  assert.deepEqual(a, b);
});

test('drawRoom: 모든 방을 가짜 캔버스로 그려도 에러가 안 나고 바닥을 칠한다', () => {
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    let fillRectCalls = 0;
    const ctx = { fillStyle: '', fillRect() { fillRectCalls++; } };
    drawRoom(ctx, { roomIndex: i, cleared: false, logsFound: [] }, 0);
    assert.ok(fillRectCalls > 0, `room ${i}: drawRoom drew nothing`);
    // 방을 비운 상태에서도, 기록을 이미 읽은 상태에서도 그려진다.
    drawRoom(ctx, { roomIndex: i, cleared: true, logsFound: [1, 2, 3] }, 1.5);
  }
});

test('drawRoom: 먹은 아이템은 안 그리고, 안 먹은 아이템만 그린다', () => {
  const rects = [];
  const ctx = { fillStyle: '', fillRect(x, y, w, h) { rects.push([this.fillStyle, x, y, w, h]); } };
  const items = [
    { id: 'repair-kit', x: 480, y: 110, taken: false },
    { id: 'power-cell', x: 480, y: 430, taken: true },
    { id: 'rapid-core', x: 480, y: 160, taken: false },
  ];
  drawRoom(ctx, { roomIndex: 0, cleared: false, logsFound: [], items }, 0);
  // 아이템 자리 근처에 해당 스프라이트 색이 그려졌는지 본다(떠다니는 오프셋 허용).
  const near = (color, x, y) => rects.some(([s, rx, ry]) => s === color && Math.abs(rx - x) < 24 && Math.abs(ry - y) < 24);
  // 안 먹은 수리 키트: 십자(빨강)가 그려진다.
  assert.ok(near('#e8453c', 480, 110), 'untaken repair-kit not drawn');
  // 안 먹은 신속 코어: 코어 음영(진한 청록)이 그려진다.
  assert.ok(near('#2b9fd8', 480, 160), 'untaken rapid-core not drawn');
  // 먹은 파워 셀 자리에는 번개(진한 갈색)도 전지 노랑도 없다.
  assert.ok(!near('#4a3603', 480, 430), 'taken power-cell still drawn');
  assert.ok(!near('#ffd94d', 480, 430), 'taken power-cell body still drawn');
});

test('픽셀 방: 개울·둥근 연못·얼음 연못·쓰러진 벚꽃나무 블록이 있다 (pond 종류는 없음)', () => {
  const kinds = (i) => roomBlocks(i).map((b) => b.kind);
  const stream = roomBlocks(0).find((b) => b.kind === 'stream');
  assert.ok(stream, 'room 0: no stream');
  assert.deepEqual([stream.x, stream.y, stream.w, stream.h], [380, 240, 200, 64]);
  assert.ok(kinds(2).includes('pool'), 'room 2: no round pond');
  assert.ok(kinds(6).includes('frozen'), 'room 6: no frozen pond');
  const fallen = roomBlocks(1).find((b) => b.kind === 'fallen');
  assert.ok(fallen, 'room 1: no fallen cherry tree trunk');
  assert.deepEqual([fallen.x, fallen.y, fallen.w, fallen.h], [463, 150, 34, 180]);
  const stump = roomBlocks(1).find((b) => b.kind === 'stump');
  assert.ok(stump, 'room 1: no cherry tree stump');
  assert.deepEqual([stump.x, stump.y, stump.w, stump.h], [448, 330, 64, 54]);
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    assert.ok(!kinds(i).includes('pond'), `room ${i}: pond kind remains`);
  }
});

test('drawRoom: 같은 방은 매번 똑같이 그린다 (결정적)', () => {
  for (let i = 0; i < ROOM_LAYOUTS.length; i++) {
    const a = recordDraw(i, 0);
    const b = recordDraw(i, 0);
    assert.deepEqual(a, b, `room ${i}: drawRoom not deterministic`);
  }
});

test('drawRoom: 봄 바닥은 밝은 연두색이고, 개울 물과 벚꽃나무 줄기가 그려진다', () => {
  const room0 = recordDraw(0, 0);
  // 첫 번째 rect가 바닥 전체.
  assert.deepEqual(room0[0].slice(1), [0, 0, 960, 540]);
  assert.equal(room0[0][0], '#8ec07a');
  // 개울 물 색이 개울 블록 안에 그려진다.
  assert.ok(room0.some(([c, x, y]) => c === '#5fa8bd' && x >= 380 && x < 580 && y >= 240 && y < 304),
    'stream water not drawn');
  const room1 = recordDraw(1, 0);
  // 쓰러진 벚꽃나무 줄기 색이 줄기 블록 안에 그려진다.
  assert.ok(room1.some(([c, x, y]) => c === '#6b4a2a' && x >= 410 && x < 550 && y >= 205 && y < 335),
    'cherry tree trunk not drawn');
});

test('drawItemLabels: 안 먹은 아이템만 효과 라벨을 그리고, 색은 스프라이트 glow와 같다', () => {
  const texts = [];
  const ctx = {
    fillStyle: '', font: '', textAlign: '', lineWidth: 0, strokeStyle: '',
    fillText(text, x, y) { texts.push([this.fillStyle, text, x, y]); },
    strokeText() {},
  };
  const items = [
    { id: 'repair-kit', x: 480, y: 110, taken: false },
    { id: 'power-cell', x: 480, y: 430, taken: true },
    { id: 'rapid-core', x: 480, y: 160, taken: false },
  ];
  drawItemLabels(ctx, items, 0);
  assert.ok(texts.some(([s, t]) => t === '+40 HP' && s === 'rgb(125, 220, 138)'), 'repair-kit label missing');
  assert.ok(texts.some(([s, t]) => t === 'Fire x0.8' && s === 'rgb(111, 214, 255)'), 'rapid-core label missing');
  assert.ok(!texts.some(([, t]) => t === '+8 damage'), 'taken item label still drawn');
  assert.equal(itemLabelColor('nope'), '#ffffff');
});

test('기록 별: 보스 죽는 모션 중에는 방을 비웠어도 잠든 모습으로 그려진다', () => {
  const dying = recordDraw(7, 0, { cleared: true, bossDeath: { timer: 0.5 } });
  assert.ok(dying.some(([color]) => color === '#7d8794'), 'inactive palette during death motion');
  assert.ok(!dying.some(([color]) => String(color).startsWith('rgba(255, 236, 170')), 'no light pillar during death motion');
  const lit = recordDraw(7, 0, { cleared: true });
  assert.ok(lit.some(([color]) => String(color).startsWith('rgba(255, 236, 170')), 'light pillar after death motion');
});
