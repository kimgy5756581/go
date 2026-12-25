// rooms.js — 3번(방·아이템·브금) 소유. 방 데이터와 그리기.
// 계약(공통 규칙 2.3절·2.4절): ROOM_LAYOUTS, roomBlocks, spawnPosition, drawRoom.
// 방 데이터 모양은 3번이 정한다(2.4절). 계약의 기본 4개 필드(name, season, blocks, musicId)에
// exit / spawn / log / itemSpots / enemyCount / boss를 더했다. game.js는 이 모양만 읽는다.
// blocks는 [x, y, w, h, kind?] — kind가 없으면 계절 기본 장애물 색상을 쓴다.
//
// 그리기 방식: 픽셀 아트(4px 셀). 바닥·장애물·나무·개울은 방마다 고정된 시드로
// 결정적으로 그린다. 브라우저에서는 방이 바뀔 때만 정적 레이어를 한 번 그려서
// 오프스크린 캔버스에 넣어 두고 매 프레임 붙여넣는다(60fps에서 6천 개 셀을
// 매번 그리는 걸 피하기 위해). 테스트 환경(document 없음)에서는 매번 직접 그린다.

// 화면 960x540. 플레이 영역(벽 안쪽): x 40~920, y 48~492.
import { ITEMS } from './items.js';
import { getLang } from './i18n.js';

export const PLAY_AREA = { x: 40, y: 48, w: 880, h: 444 };

// 방 순서: 스토리 순서대로 고정. 계절마다 잡몹존 1개 + 보스방 1개씩, 2개씩 4계절 = 총 8개 방.
// 겨울 보스방이 마지막 방이다. 최종 보스(계절의 나무) 방은 따로 두지 않기로 했다.
// 봄 보스(Blossom Guardian)만 만들어져 있고, 여름·가을·겨울 보스는 아직 없어서
// 3·5·7번 보스방은 장애물+배경만 있고 보스는 비워 둔다. 겨울 보스가 만들어지기 전까지
// 8번 방은 임시 출구로 승리한다(아래 exit 주석 참고).
// 기록은 1·3·5·8번 방에 1개씩, 총 4개(계절마다 1개). 위치는 여기서 정하고 텍스트는 story.js(4번)가 맡는다.
export const ROOM_LAYOUTS = [
  {
    name: 'Garden in Bloom',
    season: 'spring',
    musicId: 'spring-mob',
    enemyCount: 9,
    boss: null,
    // 왼쪽 입구. createPlayer() 시작 위치(110, 270)와 같다.
    spawn: { x: 110, y: 270 },
    // 오른쪽 벽의 문. 적을 모두 정화하면 열린다.
    exit: { x: 884, y: 230, w: 36, h: 80 },
    // 스승의 기록 1번. 텍스트는 story.js.
    log: { id: 1, x: 820, y: 110 },
    // 고정 아이템 자리 2곳. 나머지 1종은 적 처치 드롭으로 나온다.
    itemSpots: [
      { id: 'repair-kit', x: 480, y: 110 },
      { id: 'power-cell', x: 480, y: 430 },
    ],
    // 수제 맵. [x, y, w, h, kind?] — 풀숲 부쉬 4곳 + 가운데 개울 + 낮은 부쉬 2곳.
    // 왼쪽 세로 길(x 40~170)은 입구에서 시작하는 통로라 비워 둔다.
    blocks: [
      [180, 90, 140, 60, 'flower'], // 왼쪽 위 부쉬
      [640, 90, 140, 60, 'flower'], // 오른쪽 위 부쉬
      [380, 240, 200, 64, 'stream'], // 가운데 개울(구불구불한 물길)
      [180, 390, 140, 60, 'flower'], // 왼쪽 아래 부쉬
      [640, 390, 140, 60, 'flower'], // 오른쪽 아래 부쉬
      [340, 250, 40, 40, 'flower'], // 낮은 부쉬(왼쪽 엄폐물)
      [580, 250, 40, 40, 'flower'], // 낮은 부쉬(오른쪽 엄폐물)
    ],
  },
  {
    name: 'Blossom Shrine',
    season: 'spring',
    musicId: 'spring-boss',
    enemyCount: 0,
    boss: 'spring', // Blossom Guardian(240 HP). game.js가 createBoss()를 둔다.
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    log: null,
    itemSpots: [],
    // 보스 결투장. 네 모서리 부쉬 + 가운데 엄폐물 2개 + 위로 쓰러진 벚꽃나무.
    // 보스 출현 자리(740, 270) 주변은 비워 둔다. 쓰러진 나무가 결투장을 세로로 가르는 엄폐물이다.
    // 막히는 건 밑둥과 누운 줄기뿐이고, 꽃잎 더미는 밟고 지나갈 수 있다.
    blocks: [
            [463, 150, 34, 180, 'fallen'], // 위로 쓰러진 벚꽃나무 줄기
      [448, 330, 64, 54, 'stump'], // 나무 밑둥(나이테가 보이는 단면)
      [140, 100, 280, 32, 'stream'], // 나무 왼쪽 위 개울(탄환 통과, 이동 차단)
      [200, 196, 160, 148, 'stream'], // 격자 C3·D3·C4·D4 개울
      [140, 408, 280, 32, 'stream'], // 나무 왼쪽 아래 개울
    ],
  },
  {
    name: 'Waterlight Greenhouse',
    season: 'summer',
    musicId: 'summer-mob',
    enemyCount: 11,
    boss: null,
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    // 스승의 기록 2번(여름). 텍스트는 story.js.
    log: { id: 2, x: 820, y: 110 },
    // 신속 코어 첫 등장 자리. 수리 키트와 함께.
    itemSpots: [
      { id: 'rapid-core', x: 480, y: 160 },
      { id: 'repair-kit', x: 480, y: 350 },
    ],
    // 물빛 온실. 위·아래 긴 수로 + 가운데 둥근 연못 + 화분 2개.
    // 가운데 띠(y 130~410에서 연못 제외)가 이동 통로다.
    blocks: [
      [180, 90, 600, 40, 'water'], // 위 수로
      [180, 410, 600, 40, 'water'], // 아래 수로
      [430, 220, 100, 100, 'pool'], // 가운데 둥근 연못
      [250, 250, 50, 50, 'planter'], // 왼쪽 화분
      [660, 250, 50, 50, 'planter'], // 오른쪽 화분
    ],
  },
  {
    name: 'Sunlit Greenhouse',
    season: 'summer',
    musicId: 'summer-boss',
    enemyCount: 0,
    boss: null, // 여름 보스는 아직 없음. 보스 자리(가운데)는 비워 둔다.
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    log: null,
    itemSpots: [],
    // 빈 보스방. 좌·우 세로 수로 + 위·아래 화분. 가운데는 미래 보스 자리라 비워 둔다.
    blocks: [
      [180, 90, 60, 300, 'water'], // 왼쪽 세로 수로
      [720, 90, 60, 300, 'water'], // 오른쪽 세로 수로
      [400, 90, 160, 50, 'planter'], // 위 화분
      [400, 400, 160, 50, 'planter'], // 아래 화분
    ],
  },
  {
    name: 'Fallen Leaf Forest',
    season: 'autumn',
    musicId: 'autumn-mob',
    enemyCount: 13,
    boss: null,
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    // 스승의 기록 3번. 텍스트는 story.js.
    log: { id: 3, x: 820, y: 110 },
    itemSpots: [
      { id: 'power-cell', x: 480, y: 110 },
      { id: 'repair-kit', x: 480, y: 430 },
    ],
    // 낙엽 숲. 나무 6그루를 지그재그로 + 가운데 쓰러진 통나무.
    blocks: [
      [220, 100, 60, 60, 'tree'], // 왼쪽 위 나무
      [480, 150, 60, 60, 'tree'], // 가운데 위 나무
      [700, 120, 60, 60, 'tree'], // 오른쪽 위 나무
      [260, 340, 60, 60, 'tree'], // 왼쪽 아래 나무
      [520, 360, 60, 60, 'tree'], // 가운데 아래 나무
      [720, 350, 60, 60, 'tree'], // 오른쪽 아래 나무
      [380, 250, 120, 40, 'log'], // 가운데 쓰러진 통나무
    ],
  },
  {
    name: 'Amber Hollow',
    season: 'autumn',
    musicId: 'autumn-boss',
    enemyCount: 0,
    boss: null, // 가을 보스는 아직 없음. 가운데는 비워 둔다.
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    log: null,
    itemSpots: [],
    // 빈 보스방. 네 모서리 나무 + 위·아래 낙엽 더미. 가운데가 결투장이다.
    blocks: [
      [180, 90, 60, 60, 'tree'], // 왼쪽 위 나무
      [720, 90, 60, 60, 'tree'], // 오른쪽 위 나무
      [180, 390, 60, 60, 'tree'], // 왼쪽 아래 나무
      [720, 390, 60, 60, 'tree'], // 오른쪽 아래 나무
      [430, 90, 100, 40, 'leaf'], // 위 낙엽 더미
      [430, 410, 100, 40, 'leaf'], // 아래 낙엽 더미
    ],
  },
  {
    name: 'Frozen Courtyard',
    season: 'winter',
    musicId: 'winter-mob',
    enemyCount: 15,
    boss: null,
    spawn: { x: 110, y: 270 },
    exit: { x: 884, y: 230, w: 36, h: 80 },
    log: null,
    itemSpots: [
      { id: 'rapid-core', x: 480, y: 110 },
      { id: 'power-cell', x: 480, y: 430 },
    ],
    // 얼어붙은 안뜰. 얼음 기둥 4개 + 가운데 얼어붙은 연못 + 눈더미 2개.
    blocks: [
      [250, 120, 50, 50, 'ice'], // 왼쪽 위 얼음 기둥
      [650, 120, 50, 50, 'ice'], // 오른쪽 위 얼음 기둥
      [250, 370, 50, 50, 'ice'], // 왼쪽 아래 얼음 기둥
      [650, 370, 50, 50, 'ice'], // 오른쪽 아래 얼음 기둥
      [410, 220, 140, 100, 'frozen'], // 가운데 얼어붙은 연못
      [350, 90, 60, 40, 'ice'], // 위 눈더미
      [550, 410, 60, 40, 'ice'], // 아래 눈더미
    ],
  },
  {
    name: 'Silent Ice Hall',
    season: 'winter',
    musicId: 'winter-boss',
    enemyCount: 0,
    boss: null, // 겨울 보스는 game.js가 계절로 생성한다(createRoomBoss). 가운데는 비워 둔다.
    spawn: { x: 110, y: 270 },
    // 출구 없음. 겨울 보스를 잡으면 기록이 활성화되고, 기록이 엔딩으로 이어진다(#56).
    exit: null,
    // 스승의 기록 4번(마지막). 방을 비우면 빛기둥과 함께 활성화된다(#56). 텍스트는 story.js.
    log: { id: 4, x: 820, y: 110, final: true },
    itemSpots: [],
    // 빈 보스방. 위·아래 얼음 벽 4개 + 좌·우 기둥 2개. 가운데가 결투장이다.
    blocks: [
      [180, 90, 200, 40, 'ice'], // 왼쪽 위 얼음 벽
      [580, 90, 200, 40, 'ice'], // 오른쪽 위 얼음 벽
      [180, 410, 200, 40, 'ice'], // 왼쪽 아래 얼음 벽
      [580, 410, 200, 40, 'ice'], // 오른쪽 아래 얼음 벽
      [200, 230, 40, 80, 'ice'], // 왼쪽 기둥
      [720, 230, 40, 80, 'ice'], // 오른쪽 기둥
    ],
  },
];

export function roomLayout(layoutIndex) {
  const layout = ROOM_LAYOUTS[layoutIndex];
  if (!layout) throw new Error(`unknown room layout: ${layoutIndex}`);
  return layout;
}

// layoutIndex번 방의 장애물을 block[]({x, y, w, h, kind})로 돌려준다.
// bossRoom이 true면 최종 보스 방 레이아웃(마지막 인덱스)을 쓴다.
export function roomBlocks(layoutIndex, bossRoom = false) {
  const index = bossRoom ? ROOM_LAYOUTS.length - 1 : layoutIndex;
  return roomLayout(index).blocks.map(([x, y, w, h, kind]) => ({ x, y, w, h, kind }));
}

// 적 출현 위치를 뽑는다. 조건(2.3절): 플레이어와 230 이상 떨어지고,
// 벽·장애물과 겹치지 않을 것. 100번 시도 후에는 가장 먼 예비 위치를 반환한다.
// random: [0, 1)을 돌려주는 함수. 테스트에서 고정 시드를 넣으면 결정적으로 돈다.
export function spawnPosition(random, player, blocks) {
  const MARGIN = 16; // 적 반지름 여유
  const MIN_DIST = 230;
  let best = null;
  let bestDist = -1;
  for (let i = 0; i < 100; i++) {
    const x = PLAY_AREA.x + MARGIN + random() * (PLAY_AREA.w - MARGIN * 2);
    const y = PLAY_AREA.y + MARGIN + random() * (PLAY_AREA.h - MARGIN * 2);
    const dist = Math.hypot(x - player.x, y - player.y);
    const insideBlock = blocks.some(
      (b) =>
        x > b.x - MARGIN && x < b.x + b.w + MARGIN &&
        y > b.y - MARGIN && y < b.y + b.h + MARGIN,
    );
    if (!insideBlock && dist > bestDist) {
      best = { x, y };
      bestDist = dist;
      if (dist >= MIN_DIST) return best;
    }
  }
  return best;
}

// 계절별 바닥 색. 보스방은 같은 계절을 어둡게 쓴다.
// 봄은 밝은 연두색(짙은 초록은 여름 같아 보여서 바꿈).
const SEASON_STYLE = {
  spring: { floor: '#8ec07a', bossFloor: '#7ab368', dark: '#7ab368', light: '#a8d89a', tuft: '#57a773' },
  summer: { floor: '#27604c', bossFloor: '#1f4c3d', dark: '#1f4c3d', light: '#2e7f8f', tuft: '#3a6b35' },
  autumn: { floor: '#4a3823', bossFloor: '#3a2c1c', dark: '#3a2c1c', light: '#5d4426', tuft: '#6b4a2a' },
  winter: { floor: '#33465e', bossFloor: '#28394d', dark: '#28394d', light: '#4a6a8a', tuft: '#4a6a8a' },
};

// 아이템 스프라이트(7x7 픽셀, 4px 셀 = 28x28). 기능이 모양으로 읽히게 한다:
// 수리 키트는 십자, 파워 셀은 번개, 신속 코어는 >> 표시.
// glow는 스프라이트 뒤에 깔리는 은은한 빛의 RGB이다.
const ITEM_SPRITES = {
  'repair-kit': {
    glow: '125, 220, 138',
    palette: { X: '#2b2f36', W: '#f4f6f8', R: '#e8453c', S: '#cfd8df' },
    rows: [
      '.XXXXX.',
      'XWWWWWX',
      'XWWRWWX',
      'XWRRRWX',
      'XWWRWWX',
      'XWSSSWX',
      '.XXXXX.',
    ],
  },
  'power-cell': {
    glow: '255, 217, 77',
    palette: { X: '#2b2f36', Y: '#ffd94d', A: '#e8a91c', B: '#4a3603' },
    rows: [
      '..XXX..',
      '.XXXXX.',
      'XYYBYAX',
      'XYBBYAX',
      'XYBBBAX',
      'XYBYYAX',
      '.XXXXX.',
    ],
  },
  'rapid-core': {
    glow: '111, 214, 255',
    palette: { X: '#123a4d', C: '#6fd6ff', D: '#2b9fd8', W: '#ffffff', L: '#c9f2ff' },
    rows: [
      '..XXX..',
      '.XLCCX.',
      'XWCWCCX',
      'XCWCWCX',
      'XWCWCCX',
      '.XDDDX.',
      '..XXX..',
    ],
  },
};

const ITEM_SIZE = 28; // 7셀 x 4px

// 픽셀 아트(4px 셀). 모든 그리기는 ctx.fillRect만 쓴다(테스트용 가짜 캔버스도 된다).
const CELL = 4;

// 방마다 고정된 시드 난수. 같은 방은 매번 같은 그림이 나온다.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roomSeed(layoutIndex) {
  return 20261130 + layoutIndex;
}

// 꽃 한 송이(3x3). P 꽃잎, C 꽃술.
const FLOWER_SMALL = ['.P.', 'PCP', '.P.'];
// 줄기 있는 들꽃(3x5). S 줄기, L 잎.
const FLOWER_STEMMED = ['.P.', 'PCP', '.P.', 'LS.', '.S.'];

function drawFlower(ctx, x, y, colors) {
  for (let ry = 0; ry < FLOWER_SMALL.length; ry++) {
    for (let rx = 0; rx < 3; rx++) {
      const ch = FLOWER_SMALL[ry][rx];
      if (ch === '.' || !colors[ch]) continue;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(x + rx * CELL, y + ry * CELL, CELL, CELL);
    }
  }
}

function drawStemmedFlower(ctx, x, y, colors) {
  for (let ry = 0; ry < FLOWER_STEMMED.length; ry++) {
    for (let rx = 0; rx < 3; rx++) {
      const ch = FLOWER_STEMMED[ry][rx];
      if (ch === '.' || !colors[ch]) continue;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(x + rx * CELL, y + ry * CELL, CELL, CELL);
    }
  }
}

// 들꽃 색 3종(분홍·노랑·흰 꽃).
const WILD_COLORS = [
  { P: '#f2a7c3', C: '#ffd94d', S: '#3a6b35', L: '#57a773' },
  { P: '#ffd94d', C: '#e8862e', S: '#3a6b35', L: '#57a773' },
  { P: '#ffffff', C: '#ef9fb8', S: '#3a6b35', L: '#57a773' },
];

// 포켓몬 풀숲 부쉬: 위쪽 둥글게 부풀고, 위는 밝고 아래는 어두운 그린. 꽃은 몇 송이만.
function drawBush(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const seg = (gx - bx) % 16;
      const bump = (seg < 4 || seg >= 12) ? CELL : 0;
      if (gy < by + bump) continue;
      const v = (gy - by) / bh;
      const r = rand();
      let c;
      if (v < 0.33) c = r < 0.45 ? '#7ec850' : (r < 0.8 ? '#a8e06e' : '#57a773');
      else if (v < 0.66) c = r < 0.45 ? '#57a773' : (r < 0.8 ? '#7ec850' : '#3a6b35');
      else c = r < 0.45 ? '#3a6b35' : (r < 0.8 ? '#57a773' : '#2e4d2f');
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
  const n = Math.max(2, Math.round((bw * bh) / 1200));
  for (let i = 0; i < n; i++) {
    const x = bx + 8 + Math.floor(rand() * Math.max(1, bw - 20));
    const y = by + 8 + Math.floor(rand() * Math.max(1, bh - 20));
    const c = WILD_COLORS[Math.floor(rand() * WILD_COLORS.length)];
    drawFlower(ctx, x, y, { P: c.P, C: c.C });
  }
}

// 개울: 블록 안에서 구불구불 흐르는 물길. 모래 둑 + 돌 + 물결.
function drawStream(ctx, bx, by, bw, bh, rand) {
  const midY = by + bh / 2;
  const half = Math.max(18, bh / 2 - 6); // tall blocks fill with water so shape matches blocked range
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const cy = gy + CELL / 2;
      const centerY = midY + 10 * Math.sin((gx - bx) / 55);
      const d = Math.abs(cy - centerY);
      const r = rand();
      if (d <= half) {
        let c = '#5fa8bd';
        if (d > half - 5) c = '#4a90a8';
        else if (r < 0.05) c = '#a8d8e8';
        else if (Math.floor(gy / CELL) % 6 === 2 && r < 0.5) c = '#8fd0e0';
        else if (r < 0.12) c = '#8fd0e0';
        ctx.fillStyle = c;
        ctx.fillRect(gx, gy, CELL, CELL);
      } else if (d <= half + 4) {
        let c = '#e8d8a8';
        if (r < 0.15) c = '#9aa0a6';
        else if (r < 0.25) c = '#57a773';
        ctx.fillStyle = c;
        ctx.fillRect(gx, gy, CELL, CELL);
      }
    }
  }
}

// 둥근 연못: 둥근 모서리 + 모래 둑 + 물결.
function drawPool(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const edge = gx === bx || gx === bx + bw - CELL || gy === by || gy === by + bh - CELL;
      const corner = (gx < bx + 8 || gx >= bx + bw - 8) && (gy < by + 8 || gy >= by + bh - 8);
      const r = rand();
      if (edge || corner) {
        ctx.fillStyle = r < 0.15 ? '#9aa0a6' : '#e8d8a8';
        ctx.fillRect(gx, gy, CELL, CELL);
      } else {
        const waveRow = ((gy - by) / CELL) % 5 === 0;
        let c = '#5fa8bd';
        if (r < 0.05) c = '#ffffff';
        else if (waveRow && r < 0.35) c = '#bfe8f2';
        else if (r < 0.15) c = '#bfe8f2';
        ctx.fillStyle = c;
        ctx.fillRect(gx, gy, CELL, CELL);
      }
    }
  }
}

// 수로: 파란 물 + 물결 줄 + 반짝임.
function drawWater(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const r = rand();
      const waveRow = ((gy - by) / CELL) % 5 === 0;
      let c = '#2e7f8f';
      if (r < 0.05) c = '#ffffff';
      else if (waveRow && r < 0.35) c = '#a8e0ea';
      else if (r < 0.15) c = '#a8e0ea';
      else if (r < 0.2) c = '#27604c';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
}

// 화분: 나무 테두리 + 초록 + 노란 꽃.
function drawPlanter(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const border = gx === bx || gx === bx + bw - CELL || gy === by || gy === by + bh - CELL;
      const r = rand();
      let c;
      if (border) c = '#8a6242';
      else if (r < 0.5) c = '#57a773';
      else if (r < 0.8) c = '#7ec850';
      else c = '#3a6b35';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
  const n = Math.max(2, Math.round((bw * bh) / 1200));
  for (let i = 0; i < n; i++) {
    const x = bx + 8 + Math.floor(rand() * Math.max(1, bw - 20));
    const y = by + 8 + Math.floor(rand() * Math.max(1, bh - 20));
    drawFlower(ctx, x, y, { P: '#ffd94d', C: '#e8862e' });
  }
}

// 낙엽 더미: 주황/노랑/빨강 얼룩 + 둥근 위쪽.
function drawLeafPile(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const seg = (gx - bx) % 16;
      const bump = (seg < 4 || seg >= 12) ? CELL : 0;
      if (gy < by + bump) continue;
      const v = (gy - by) / bh;
      const r = rand();
      let c;
      if (v < 0.33) c = r < 0.45 ? '#e8a13c' : (r < 0.8 ? '#f2c94d' : '#e8862e');
      else if (v < 0.66) c = r < 0.45 ? '#e8862e' : (r < 0.8 ? '#e8a13c' : '#d94f2e');
      else c = r < 0.45 ? '#c25e1e' : (r < 0.8 ? '#a84a1a' : '#e8862e');
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
}

// 쓰러진 통나무: 껍질 줄무늬 + 양끝 나이테(네모 고리).
function drawLog(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const r = rand();
      const row = Math.floor((gy - by) / CELL);
      let c = row % 3 === 0 ? '#8a6242' : (r < 0.5 ? '#6b4a2a' : '#5d4426');
      if (row === 0) c = '#a87c4e';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
  for (const ex of [bx + 2, bx + bw - 14]) {
    ctx.fillStyle = '#d8a05a';
    ctx.fillRect(ex, by + 10, 12, 20);
    ctx.fillStyle = '#a87c4e';
    ctx.fillRect(ex + 3, by + 15, 6, 10);
  }
}

// 얼음: 옅은 파랑 + 반짝임 + 금.
function drawIce(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const r = rand();
      const row = Math.floor((gy - by) / CELL);
      let c = '#7fb2d9';
      if (r < 0.06) c = '#ffffff';
      else if (row === 0) c = '#eaf4fb';
      else if (r < 0.15) c = '#eaf4fb';
      else if (r < 0.2) c = '#5a8ab0';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
  const crackX = bx + 8 + Math.floor(rand() * Math.max(1, bw - 24));
  ctx.fillStyle = '#5a8ab0';
  ctx.fillRect(crackX, by, CELL, bh);
}

// 얼어붙은 연못: 옅은 파랑 + 금 + 반짝임.
function drawFrozenPond(ctx, bx, by, bw, bh, rand) {
  for (let gy = by; gy < by + bh; gy += CELL) {
    for (let gx = bx; gx < bx + bw; gx += CELL) {
      const r = rand();
      let c = '#a8c8e0';
      if (r < 0.06) c = '#ffffff';
      else if (r < 0.14) c = '#eaf4fb';
      else if (r < 0.18) c = '#7fb2d9';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, CELL, CELL);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = bx + 12 + Math.floor(rand() * Math.max(1, bw - 24));
    ctx.fillStyle = '#5a8ab0';
    ctx.fillRect(x, by, CELL, bh);
  }
}

// 나무 도트맵(28x26). P 분홍 수관, L 연분홍, W 흰 꽃, B 가지, T 줄기. D는 테두리(그릴 때 계산).
const TREE_MAP = [
  '...........PPPPPP...........',
  '.........PPPPPPPPPP.........',
  '........PPPPPPPPPPPP........',
  '.......PPPPPLLLLPPPPPP......',
  '......PPPPLLLLLLLPPPPPP.....',
  '.....PPPPLLLWWWWLLPPPPPP....',
  '.....PPPLLLWWWWWWLLPPPPP....',
  '....PPPLLLWWWWWWLLPPPPPP....',
  '....PPPLLLWWWWLLLPPPPPPP....',
  '....PPPPPLLLLLLPPPPPPPP.....',
  '...PPPPPPPPPPPPPPPPPPPP.....',
  '...PPPPPPPPPPPPPPPPPPPP.....',
  '....PPPPPPPPPPPPPPPPPP......',
  '.....PPPBBPPPPPPPPPBB.......',
  '......PPPBBPPPPPPBBP........',
  '.......PPPBBPPPPBBP.........',
  '.........PPBBPPBB...........',
  '............TTTT............',
  '............TTTT............',
  '............TTTT............',
  '............TTTT............',
  '............TTTT............',
  '...........TTTTTT...........',
  '...........TTTTTT...........',
  '..........TTTTTTTT..........',
  '.........TTTTTTTTTT.........',
];
const TREE_COLORS = { P: '#f2a7c3', L: '#f8cfe0', W: '#ffffff', B: '#8a6242', T: '#6b4a2a', D: '#d4789f' };
const AUTUMN_TREE_COLORS = { P: '#e8862e', L: '#e8a13c', W: '#d94f2e', B: '#6b4a2a', T: '#5d4426', D: '#c25e1e' };

// 나무 그리기. 블록 크기에 맞춰 셀 크기를 정한다(140x130 → 5px, 60x60 → 2px).
// season이 'autumn'이면 단풍 색, 그 외(봄 벚꽃나무)는 분홍 색.
function drawTree(ctx, bx, by, bw, bh, season) {
  const cell = Math.max(1, Math.floor(bw / 28));
  const ox = bx + Math.floor((bw - 28 * cell) / 2);
  const oy = by + Math.floor((bh - 26 * cell) / 2);
  const colors = season === 'autumn' ? AUTUMN_TREE_COLORS : TREE_COLORS;
  const grid = TREE_MAP.map((row) => row.split(''));
  const h = grid.length, w = grid[0].length;
  const isCanopy = (ch) => ch === 'P' || ch === 'L' || ch === 'W';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!isCanopy(grid[y][x])) continue;
      const edge = y === 0 || y === h - 1 || x === 0 || x === w - 1 ||
        grid[y - 1][x] === '.' || grid[y + 1][x] === '.' ||
        grid[y][x - 1] === '.' || grid[y][x + 1] === '.';
      if (edge) grid[y][x] = 'D';
    }
  }
  // 그림자: 나무 밑에 어두운 띠.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(ox, oy + h * cell, w * cell, 8);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = grid[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }
}


// 타원: 가로줄 rect로 쌓아 그린다. 밑둥 단면·옹이·그림자용.
function drawEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y += 2) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    ctx.fillRect(cx - w, cy + y, w * 2, 2);
  }
}

// 쓰러진 나무 장식용 결정적 의사난수(인덱스 해시). rand 소비 순서와 무관하게 고정된다.
function treeRandom(i, k) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// 벚꽃 한 송이: 꽃잎 4장 + 밝은 중심. depth 0(위·밝음)~1(아래·짙음).
function drawBlossom(ctx, x, y, depth) {
  ctx.fillStyle = depth < 0.33 ? '#ffd7e8' : depth < 0.66 ? '#f7b8d0' : '#f28bb4';
  ctx.fillRect(x - 2, y - 1, 2, 2);
  ctx.fillRect(x + 1, y - 1, 2, 2);
  ctx.fillRect(x - 1, y - 2, 2, 2);
  ctx.fillRect(x - 1, y + 1, 2, 2);
  ctx.fillStyle = '#fff6d8';
  ctx.fillRect(x - 0.5, y - 0.5, 1.6, 1.6);
}

// 벚꽃 뭉치: 짙은 바탕 위에 꽃송이를 뿌려 입체감을 낸다.
function drawBlossomCluster(ctx, cx, cy, rx, ry, count, seed) {
  drawEllipse(ctx, cx, cy + 3, rx, ry, '#e06a9c');
  drawEllipse(ctx, cx, cy, rx * 0.92, ry * 0.9, '#f28bb4');
  for (let i = 0; i < count; i++) {
    const a = treeRandom(i + seed, 1) * Math.PI * 2;
    const rr = Math.pow(treeRandom(i + seed, 2), 0.55);
    const fx = cx + Math.cos(a) * rr * rx * 0.92;
    const fy = cy + Math.sin(a) * rr * ry * 0.9;
    drawBlossom(ctx, fx, fy, (fy - (cy - ry)) / (2 * ry));
  }
}

// 가지: 계단식으로 가늘어지며 뻗고 끝에 벚꽃 뭉치가 달린다.
function drawBranch(ctx, x, y, dir, len, seed) {
  const steps = Math.floor(len / 4);
  for (let s = 0; s < steps; s++) {
    const t = s / steps;
    const bx = x + dir * s * 4;
    const by = y - s * 2.2 - Math.sin(t * 2) * 2;
    const w = Math.max(2, 8 * (1 - t * 0.75));
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(bx - (dir > 0 ? 0 : w), by, w, Math.max(2, w * 0.7));
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(bx - (dir > 0 ? 0 : w), by, w, 2);
  }
  drawBlossomCluster(ctx, x + dir * len, y - steps * 2.2 - 4, 20, 11, 26, seed);
}

// 나무 밑둥: 나이테가 정면으로 보이는 단면 + 옆면·뿌리. 블록 64x54 기준.
function drawStump(ctx, bx, by, bw, bh) {
  const cx = bx + bw / 2;
  const topY = by + 18;
  drawEllipse(ctx, cx, by + bh, 42, 8, 'rgba(0,0,0,0.22)');
  // 옆면: 세로 결이 있는 껍질 벽
  ctx.fillStyle = '#5d3f24';
  ctx.fillRect(bx + 2, by + 26, bw - 4, bh - 28);
  ctx.fillStyle = '#46301a';
  for (let gx = bx + 8; gx < bx + bw - 6; gx += 9) ctx.fillRect(gx, by + 28, 3, bh - 32);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(bx + 2, by + 26, bw - 4, 4);
  // 뿌리
  ctx.fillStyle = '#54381f';
  ctx.fillRect(bx - 4, by + bh - 8, 14, 8);
  ctx.fillRect(bx + bw - 10, by + bh - 8, 14, 8);
  ctx.fillRect(cx - 8, by + bh - 4, 16, 6);
  // 단면: 나이테 동심 타원
  drawEllipse(ctx, cx, topY, 31, 18, '#6b4a2a');
  drawEllipse(ctx, cx, topY, 27, 15, '#d9b380');
  drawEllipse(ctx, cx, topY, 21, 12, '#c9a06c');
  drawEllipse(ctx, cx, topY, 15, 9, '#e3c08d');
  drawEllipse(ctx, cx, topY, 9, 5, '#b98d54');
  drawEllipse(ctx, cx, topY, 4, 3, '#a87f4a');
  // 갈라진 금 + 줄기 쪽 부러진 가시
  ctx.fillStyle = '#a87f4a';
  ctx.fillRect(cx, topY, 16, 2);
  ctx.fillRect(cx - 14, topY - 8, 2, 10);
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(cx - 16, topY - 16, 5, 7);
  ctx.fillStyle = '#c9a06c';
  ctx.fillRect(cx + 8, topY - 17, 5, 8);
  // 단면 위 꽃잎
  ctx.fillStyle = '#f7b8d0';
  for (const [dx, dy] of [[-16, -4], [14, 4], [0, -10], [-8, 8]]) {
    ctx.fillRect(cx + dx, topY + dy, 6, 4);
  }
}

// 위로 쓰러진 벚꽃나무: 굽은 줄기 + 가지 + 꽃 왕관 + 흩어진 꽃잎.
// 블록은 줄기(34x180)이고, 왕관·꽃잎은 블록 밖까지 그린다(밟고 지나갈 수 있다).
function drawFallenTree(ctx, bx, by, bw, bh) {
  const cx = bx + bw / 2;
  const baseY = by + bh;
  const petalColors = ['#f7b8d0', '#ffd7e8', '#f28bb4', '#fff0f6'];
  // 바닥 꽃잎: 왕관 아래 빽빽하게, 멀어질수록 성기게
  for (let i = 0; i < 90; i++) {
    const a = treeRandom(i, 1) * Math.PI * 2;
    const rr = Math.pow(treeRandom(i, 2), 0.6);
    ctx.fillStyle = petalColors[i % 4];
    ctx.fillRect(cx + Math.cos(a) * rr * 145, by + 5 + Math.sin(a) * rr * 75 + rr * 70, 4 + (i % 3), 3);
    ctx.fillRect(cx + Math.cos(a) * rr * 145 + 1, by + 4 + Math.sin(a) * rr * 75 + rr * 70, 2, 1);
  }
  for (let i = 0; i < 34; i++) {
    ctx.fillStyle = petalColors[i % 4];
    ctx.fillRect(bx - 38 + treeRandom(i, 3) * 115, by + 45 + treeRandom(i, 4) * 185, 5, 3);
  }
  // 줄기 그림자(오른쪽)
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = baseY; y > by + 2; y -= 4) {
    const t = (baseY - y) / bh;
    const w = 36 - 10 * t;
    ctx.fillRect(cx + Math.sin(t * 2.2) * 6 + w / 2 - 2, y, 10, 4);
  }
  // 줄기 몸통: 위로 갈수록 가늘어지고 살짝 굽는다
  for (let y = baseY; y > by; y -= 4) {
    const t = (baseY - y) / bh;
    const w = 36 - 10 * t;
    const x0 = cx + Math.sin(t * 2.2) * 6 - w / 2;
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(x0, y, w, 4);
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(x0, y, w * 0.2, 4);
    ctx.fillStyle = '#54381f';
    ctx.fillRect(x0 + w * 0.68, y, w * 0.32, 4);
    ctx.fillStyle = '#46301a';
    ctx.fillRect(x0 + w - 2, y, 2, 4);
  }
  // 껍질 결
  for (let i = 0; i < 64; i++) {
    const t = treeRandom(i, 5);
    const y = baseY - t * (bh - 8);
    const w = 36 - 10 * t;
    const gx = cx + Math.sin(t * 2.2) * 6 - w / 2 + 3 + treeRandom(i, 6) * (w - 6);
    ctx.fillStyle = treeRandom(i, 8) > 0.5 ? '#54381f' : '#7d5a36';
    ctx.fillRect(gx, y, 2, 6 + treeRandom(i, 7) * 10);
  }
  // 옹이
  for (const [kx, ky] of [[cx + 6, by + 82], [cx - 6, by + 136], [cx + 10, by + 42]]) {
    drawEllipse(ctx, kx, ky, 5, 4, '#54381f');
    drawEllipse(ctx, kx, ky, 3, 2, '#8a6238');
    drawEllipse(ctx, kx, ky, 1.5, 1.2, '#46301a');
  }
  // 그늘쪽 이끼
  ctx.fillStyle = '#5d7d43';
  for (let i = 0; i < 9; i++) {
    const t = treeRandom(i, 9) * 0.5;
    const y = baseY - t * bh;
    const w = 36 - 10 * t;
    ctx.fillRect(cx + Math.sin(t * 2.2) * 6 + w * 0.18, y, 5 + treeRandom(i, 10) * 5, 3);
  }
  // 가지 4갈래
  drawBranch(ctx, bx + 3, by + 148, -1, 38, 11);
  drawBranch(ctx, bx + bw - 1, by + 108, 1, 44, 23);
  drawBranch(ctx, bx + 5, by + 64, -1, 50, 37);
  drawBranch(ctx, bx + bw - 3, by + 28, 1, 38, 51);
  // 부러진 끝(밑둥 쪽)
  ctx.fillStyle = '#d9b380';
  ctx.fillRect(bx + 1, baseY - 6, bw - 2, 7);
  ctx.fillStyle = '#e3c08d';
  for (const [dx, dy, w, h] of [[3, -12, 4, 7], [11, -15, 4, 9], [21, -13, 4, 7], [29, -11, 4, 6]]) {
    ctx.fillRect(bx + dx, baseY + dy, w, h);
  }
  // 꽃 왕관 + 늘어진 꽃잎 줄
  drawBlossomCluster(ctx, cx, by - 10, 88, 34, 95, 101);
  drawBlossomCluster(ctx, cx - 62, by + 22, 42, 20, 40, 202);
  drawBlossomCluster(ctx, cx + 64, by + 30, 46, 22, 44, 303);
  for (let s = 0; s < 6; s++) {
    const sx = cx - 50 + s * 20 + treeRandom(s, 12) * 8;
    for (let d = 0; d < 6; d++) {
      ctx.fillStyle = d % 2 ? '#f7b8d0' : '#ffd7e8';
      ctx.fillRect(sx, by + 18 + d * 6, 3, 3);
    }
  }
}

// 정적 레이어 그리기: 바닥·돌담·낙하물·장애물·들꽃. 방마다 고정 시드로 결정적이다.
// fillRect만 쓴다. drawRoom이 브라우저에서는 이걸 오프스크린 캔버스에 한 번만
// 그리고, 테스트 환경에서는 매번 직접 그린다.
function renderStatic(ctx, layout, seed) {
  const rand = mulberry32(seed);
  const style = SEASON_STYLE[layout.season];
  const season = layout.season;

  // 바닥: 계절별 색. 보스방(적 0마리)은 같은 계절을 어둡게 쓴다.
  ctx.fillStyle = layout.enemyCount === 0 ? style.bossFloor : style.floor;
  ctx.fillRect(0, 0, 960, 540);

  // 바닥 질감: 어두운 셀·밝은 셀·풀잎. 가을은 낙엽, 겨울은 눈을 더한다.
  for (let gy = 0; gy < 540; gy += CELL) {
    for (let gx = 0; gx < 960; gx += CELL) {
      const r = rand();
      if (r < 0.08) {
        ctx.fillStyle = style.dark;
        ctx.fillRect(gx, gy, CELL, CELL);
      } else if (r < 0.12) {
        ctx.fillStyle = style.light;
        ctx.fillRect(gx, gy, CELL, CELL);
      } else if (r < 0.135) {
        ctx.fillStyle = style.tuft;
        ctx.fillRect(gx, gy, CELL, CELL * 2);
      } else if (season === 'autumn' && r < 0.145) {
        ctx.fillStyle = '#e8862e';
        ctx.fillRect(gx, gy, CELL, CELL);
      } else if (season === 'winter' && r < 0.145) {
        ctx.fillStyle = '#eaf4fb';
        ctx.fillRect(gx, gy, CELL, CELL);
      }
    }
  }

  // 플레이 영역 테두리(돌담): 8px 벽돌을 번갈아.
  for (let gx = 40; gx < 920; gx += 8) {
    ctx.fillStyle = gx % 16 === 0 ? '#5a5348' : '#6b6257';
    ctx.fillRect(gx, 48, 8, 8);
    ctx.fillRect(gx, 484, 8, 8);
  }
  for (let gy = 48; gy < 492; gy += 8) {
    ctx.fillStyle = gy % 16 === 0 ? '#5a5348' : '#6b6257';
    ctx.fillRect(40, gy, 8, 8);
    ctx.fillRect(912, gy, 8, 8);
  }

  // 꽃잎·낙엽·눈이 떨어지지 않는 자리: 장애물·아이템 자리·기록 조각 위에는 안 둔다.
  const noDraw = [
    ...layout.blocks.map(([x, y, w, h]) => ({ x, y, w, h })),
    ...layout.itemSpots.map((s) => ({ x: s.x - 6, y: s.y - 6, w: 12, h: 12 })),
    ...(layout.log ? [{ x: layout.log.x - 8, y: layout.log.y - 11, w: 16, h: 22 }] : []),
  ];
  const hitsNoDraw = (x, y, w, h) =>
    noDraw.some((b) => x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + h);

  // 계절 낙하물: 봄 꽃잎 48장 / 가을 낙엽 24장 / 겨울 눈 24개.
  if (season === 'spring' || season === 'autumn' || season === 'winter') {
    const petalColors = season === 'spring'
      ? ['#f4b8d0', '#e87ba8', '#f8cfe0']
      : season === 'autumn'
        ? ['#e8862e', '#e8a13c', '#d94f2e']
        : ['#ffffff', '#eaf4fb', '#ffffff'];
    const n = season === 'spring' ? 48 : 24;
    for (let i = 0; i < n; i++) {
      const x = 56 + rand() * 848;
      const y = 58 + rand() * 424;
      const horizontal = i % 2 === 0;
      const w = horizontal ? 8 : 5;
      const h = horizontal ? 5 : 8;
      if (hitsNoDraw(x, y, w, h)) continue;
      ctx.fillStyle = petalColors[i % 3];
      ctx.fillRect(x, y, w, h);
    }
  }

  // 장애물: 종류마다 픽셀 그리기로 그린다.
  for (const [bx, by, bw, bh, kind] of layout.blocks) {
    if (kind === 'stream') drawStream(ctx, bx, by, bw, bh, rand);
    else if (kind === 'pool') drawPool(ctx, bx, by, bw, bh, rand);
    else if (kind === 'frozen') drawFrozenPond(ctx, bx, by, bw, bh, rand);
    else if (kind === 'water') drawWater(ctx, bx, by, bw, bh, rand);
    else if (kind === 'planter') drawPlanter(ctx, bx, by, bw, bh, rand);
    else if (kind === 'leaf') drawLeafPile(ctx, bx, by, bw, bh, rand);
    else if (kind === 'log') drawLog(ctx, bx, by, bw, bh, rand);
    else if (kind === 'ice') drawIce(ctx, bx, by, bw, bh, rand);
    else if (kind === 'tree') {
      drawTree(ctx, bx, by, bw, bh, season);
      // 큰 봄 벚꽃나무(2번방): 수관 아래 흩날리는 꽃잎 12장.
      if (season === 'spring' && bw >= 100) {
        for (let i = 0; i < 12; i++) {
          const x = bx - 10 + rand() * (bw + 20);
          const y = by + bh - 45 + rand() * 60;
          ctx.fillStyle = ['#f4b8d0', '#e87ba8', '#f8cfe0'][i % 3];
          ctx.fillRect(x, y, 8, 5);
        }
      }
    } else if (kind === 'stump') drawStump(ctx, bx, by, bw, bh);
    else if (kind === 'fallen') drawFallenTree(ctx, bx, by, bw, bh);
    else drawBush(ctx, bx, by, bw, bh, rand); // 'flower' 등: 풀숲 부쉬
  }

  // 바닥 들꽃: 봄·여름만. 줄기+잎까지 있는 꽃송이 20송이.
  if (season === 'spring' || season === 'summer') {
    let placed = 0;
    let tries = 0;
    while (placed < 20 && tries < 150) {
      tries++;
      const x = PLAY_AREA.x + 8 + Math.floor(rand() * (PLAY_AREA.w - 30));
      const y = PLAY_AREA.y + 8 + Math.floor(rand() * (PLAY_AREA.h - 40));
      if (hitsNoDraw(x, y, 12, 20)) continue;
      const c = WILD_COLORS[Math.floor(rand() * WILD_COLORS.length)];
      drawStemmedFlower(ctx, x, y, c);
      placed++;
    }
  }
}

// 방 그리기: 정적 레이어 + 출구·기록 조각·아이템. render.js의 drawGame이 방부터 부른다.
// game: { roomIndex, cleared, logsFound, items } — items가 없으면 안 그린다.
let cachedRoomIndex = -1;
let cachedLayer = null;

// 아이템이 위아래로 살짝 떠다니는 오프셋. render.js의 효과 라벨도 같은 값을 쓴다.
export function itemBob(item, seconds) {
  return Math.round(Math.sin(seconds * 2 + (item.x + item.y) * 0.05) * 2);
}

function drawItem(ctx, item, seconds) {
  const sprite = ITEM_SPRITES[item.id];
  const bob = itemBob(item, seconds);
  // 바닥 그림자: 떠 있는 느낌을 준다.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(item.x - 11, item.y + 12, 22, 4);
  if (!sprite) {
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(item.x - 6, item.y - 6 + bob, 12, 12);
    return;
  }
  // 은은한 빛: 맥동하며 줍는 물건으로 읽히게 한다.
  const pulse = 0.5 + 0.5 * Math.sin(seconds * 2.2 + (item.x + item.y) * 0.05);
  for (let i = 3; i >= 1; i--) {
    const size = ITEM_SIZE + i * 6 + Math.round(pulse * 4);
    ctx.fillStyle = `rgba(${sprite.glow}, ${0.05 + (3 - i) * 0.04 + pulse * 0.03})`;
    ctx.fillRect(item.x - size / 2, item.y + bob - size / 2, size, size);
  }
  // 스프라이트 본체
  const ox = item.x - ITEM_SIZE / 2;
  const oy = item.y + bob - ITEM_SIZE / 2;
  for (let r = 0; r < sprite.rows.length; r++) {
    const row = sprite.rows[r];
    for (let c = 0; c < row.length; c++) {
      const color = sprite.palette[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + c * CELL, oy + r * CELL, CELL, CELL);
    }
  }
}

// 아이템 라벨 색: 스프라이트 glow와 같은 색을 쓴다(두 곳에 적지 않는다, 2.5절).
export function itemLabelColor(id) {
  const sprite = ITEM_SPRITES[id];
  return sprite ? `rgb(${sprite.glow})` : '#ffffff';
}

// 아이템 효과 라벨: 머리 위에 효과를 띄워 줍기 전에 알 수 있게 한다.
// render.js는 순서만 정하고 이 함수를 부른다(공통 규칙 3절).
export function drawItemLabels(ctx, items, seconds) {
  for (const item of items || []) {
    if (item.taken) continue;
    const def = ITEMS.find((it) => it.id === item.id);
    if (!def) continue;
    const y = item.y + itemBob(item, seconds) - 24;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 24, 20, 0.85)';
    const label = getLang() === 'ko' ? def.labelKo : def.label;
    ctx.strokeText(label, item.x, y);
    ctx.fillStyle = itemLabelColor(item.id);
    ctx.fillText(label, item.x, y);
    ctx.textAlign = 'left';
  }
}


// 색 보간: 두 hex 색 사이를 k(0..1)로 섞는다. 포털 그라데이션용.
function lerpColor(c1, c2, k) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
}

// 스승의 기록 조각: 금빛 반짝이는 별. 끝이 깜빡이고 작은 반짝임이 떠다닌다.
const RECORD_STAR = [
  '....O....',
  '...OGO...',
  '...OGO...',
  'OOOGGGOOO',
  'OGGWWWGGO',
  'OOOGGGOOO',
  '...OGO...',
  '...OGO...',
  '....O....',
];
const RECORD_STAR_PALETTE = { O: '#2b2f36', G: '#ffd94d', W: '#fffbe8' };
const RECORD_STAR_PALETTE_OFF = { O: '#3a4149', G: '#7d8794', W: '#aeb8c2' };

// mode: 'inactive'(방을 비우기 전, 잠든 기록) | 'normal'(점화된 기록) | 'activated'(빛기둥이 솟는 마지막 기록)
function drawRecordStar(ctx, x, y, seconds, mode = 'normal') {
  const cell = 3;
  const inactive = mode === 'inactive';
  const palette = inactive ? RECORD_STAR_PALETTE_OFF : RECORD_STAR_PALETTE;
  const bob = inactive ? 0 : Math.round(Math.sin(seconds * 2) * 2);
  const twinkle = Math.sin(seconds * 4) > 0;
  // 활성화: 빛기둥 + 기둥 속으로 떠오르는 빛 알갱이
  if (mode === 'activated') {
    const gp = 0.5 + 0.5 * Math.sin(seconds * 2.4);
    for (let i = 3; i >= 1; i--) {
      const w = 10 + i * 7 + gp * 3;
      ctx.fillStyle = `rgba(255, 236, 170, ${0.05 + (3 - i) * 0.04 + gp * 0.03})`;
      ctx.fillRect(x - w / 2, y - 150, w, 150);
    }
    for (let i = 0; i < 8; i++) {
      const yy = y - ((seconds * 30 + i * 19) % 140);
      const xx = x + Math.sin(seconds * 2 + i * 2.4) * 7;
      const alpha = 0.3 + 0.6 * Math.abs(Math.sin(seconds * 2 + i * 1.7));
      ctx.fillStyle = `rgba(255, 246, 200, ${alpha})`;
      ctx.fillRect(xx - 1, yy - 1, 2, 2);
    }
  }
  // 바닥 그림자
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(x - 11, y + 15, 22, 4);
  // 빛 번짐: 비활성은 희미한 회색 숨결, 그 외는 금빛
  if (inactive) {
    const pulse = 0.5 + 0.5 * Math.sin(seconds * 1.1);
    ctx.fillStyle = `rgba(150, 165, 185, ${0.05 + pulse * 0.04})`;
    ctx.fillRect(x - 17, y - 17, 34, 34);
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(seconds * 2.2);
    for (let i = 3; i >= 1; i--) {
      const size = 27 + i * 7 + Math.round(pulse * 5);
      ctx.fillStyle = `rgba(255, 217, 77, ${0.05 + (3 - i) * 0.045 + pulse * 0.04})`;
      ctx.fillRect(x - size / 2, y + bob - size / 2, size, size);
    }
  }
  // 별 본체: 반짝일 때 끝 픽셀이 꺼지고, 비활성은 끝이 계속 꺼져 있다
  const ox = x - (9 * cell) / 2;
  const oy = y + bob - (9 * cell) / 2;
  for (let r = 0; r < RECORD_STAR.length; r++) {
    for (let c = 0; c < RECORD_STAR[r].length; c++) {
      const color = palette[RECORD_STAR[r][c]];
      if (!color) continue;
      const isTip = (r === 0 && c === 4) || (r === 8 && c === 4) || (r === 4 && c === 0) || (r === 4 && c === 8);
      if (inactive && isTip) continue;
      if (!twinkle && isTip) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
    }
  }
  if (inactive) return;
  // 작은 반짝임
  const spots = [[-20, -16, 0], [18, -12, 2.1], [14, 18, 4.2], [-16, 14, 1.2]];
  for (const [dx, dy, phase] of spots) {
    const alpha = Math.max(0, Math.sin(seconds * 3 + phase));
    if (alpha < 0.25) continue;
    ctx.fillStyle = `rgba(255, 246, 200, ${alpha})`;
    ctx.fillRect(x + dx - 1, y + bob + dy - 3, 2, 6);
    ctx.fillRect(x + dx - 3, y + bob + dy - 1, 6, 2);
  }
}

// 차원문 포털: 파란 에너지 실이 구슬을 감싸는 소용돌이. 방을 비우면 밝게 돈다.
function portalRandom(i, k) {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function drawPortal(ctx, exit, open, seconds) {
  const cx = exit.x + exit.w / 2;
  const cy = exit.y + exit.h / 2;
  const R = 33;
  const cell = 2;
  const deep = open ? '#1450c8' : '#24406e';
  const mid = open ? '#2f9df0' : '#3a5c8c';
  const cyan = open ? '#57c8f7' : '#5d84ad';
  const core = open ? '#ffffff' : '#d5e2f0';
  const rim = open ? '#0f3fa8' : '#1d3560';
  const speed = open ? 1 : 0.3;
  const auraR = R + 14;
  const n = Math.ceil(auraR / cell);
  const glowPulse = 0.5 + 0.5 * Math.sin(seconds * 2.6);
  // 구슬 바탕 그라데이션 + 바깥 빛 번짐 (테두리 없이 번짐만)
  for (let gy = -n; gy <= n; gy++) {
    for (let gx = -n; gx <= n; gx++) {
      const dx = gx * cell;
      const dy = gy * cell;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > auraR) continue;
      const x = cx + dx - cell / 2;
      const y = cy + dy - cell / 2;
      if (dist > R) {
        if (!open) continue;
        const alpha = 0.15 * (1 - (dist - R) / (auraR - R)) * (0.6 + 0.4 * glowPulse);
        ctx.fillStyle = `rgba(70, 150, 255, ${alpha})`;
        ctx.fillRect(x, y, cell, cell);
        continue;
      }
      const nd = dist / R;
      let color;
      if (nd < 0.3) color = lerpColor(core, cyan, (nd / 0.3) * 0.55);
      else if (nd < 0.72) color = lerpColor(cyan, mid, (nd - 0.3) / 0.42);
      else color = lerpColor(mid, deep, (nd - 0.72) / 0.28);
      if (nd > 0.93) color = lerpColor(color, rim, ((nd - 0.93) / 0.07) * 0.8);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, cell, cell);
    }
  }
  // 에너지 실: 타원 궤도를 도는 가는 가닥들이 구슬을 감싼다
  const strands = open ? 72 : 46;
  for (let i = 0; i < strands; i++) {
    const rx = R * (0.55 + 0.45 * portalRandom(i, 1));
    const ry = R * (0.3 + 0.7 * portalRandom(i, 2));
    const dir = portalRandom(i, 4) > 0.35 ? 1 : -1;
    const rot = portalRandom(i, 3) * Math.PI + seconds * (0.3 + 0.5 * portalRandom(i, 5)) * dir * speed + seconds * 0.7 * speed;
    const u0 = portalRandom(i, 6) * Math.PI * 2 + seconds * 1.1 * dir * speed;
    const span = 1.6 + 2.6 * portalRandom(i, 7);
    const baseAlpha = (open ? 0.35 : 0.22) + 0.5 * portalRandom(i, 8);
    const steps = Math.max(8, Math.floor((span * Math.max(rx, ry)) / 1.6));
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    for (let s = 0; s <= steps; s++) {
      const u = u0 + span * (s / steps);
      const ex = Math.cos(u) * rx;
      const ey = Math.sin(u) * ry;
      const px = cx + ex * cosR - ey * sinR;
      const py = cy + ex * sinR + ey * cosR;
      const ddx = px - cx;
      const ddy = py - cy;
      const d = Math.sqrt(ddx * ddx + ddy * ddy);
      if (d > R * 0.99) continue;
      const fade = Math.sin((Math.PI * s) / steps);
      const shimmer = 0.75 + 0.25 * Math.sin(seconds * 3 * speed + i * 1.7 + s * 0.35);
      const alpha = baseAlpha * fade * shimmer;
      if (alpha < 0.06) continue;
      const nd = d / R;
      const rgb = nd < 0.35 ? '255, 255, 255' : nd < 0.75 ? '200, 240, 255' : '150, 215, 255';
      ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }
  // 중심 빛
  const coreR = R * (0.2 + 0.03 * Math.sin(seconds * 3.4 * speed));
  const cn = Math.ceil(coreR / cell);
  for (let gy = -cn; gy <= cn; gy++) {
    for (let gx = -cn; gx <= cn; gx++) {
      const dx = gx * cell;
      const dy = gy * cell;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > coreR) continue;
      const alpha = (open ? 0.85 : 0.5) * (1 - d / coreR);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(cx + dx - cell / 2, cy + dy - cell / 2, cell, cell);
    }
  }
}

export function drawRoom(ctx, game = {}, seconds = 0) {
  const roomIndex = game.roomIndex ?? 0;
  const layout = roomLayout(roomIndex);

  // 정적 레이어: 브라우저에서는 방마다 한 번만 그려서 재사용한다.
  // 테스트 환경(document 없음)에서는 매번 직접 그린다.
  if (typeof document !== 'undefined' && document.createElement) {
    if (cachedRoomIndex !== roomIndex || !cachedLayer) {
      cachedLayer = document.createElement('canvas');
      cachedLayer.width = 960;
      cachedLayer.height = 540;
      renderStatic(cachedLayer.getContext('2d'), layout, roomSeed(roomIndex));
      cachedRoomIndex = roomIndex;
    }
    ctx.drawImage(cachedLayer, 0, 0);
  } else {
    renderStatic(ctx, layout, roomSeed(roomIndex));
  }

  // 출구: 차원문 포털. 방을 비우면 밝게 돈다.
  if (layout.exit) {
    drawPortal(ctx, layout.exit, game.cleared === true, seconds);
  }

  // 스승의 기록 조각: 금빛 반짝이는 별. 아직 읽지 않았을 때만 보인다.
  // 기록은 방을 비우기 전에는 잠들어 있고, 비우면 점화된다. 보스 죽는 모션 중에는
  // 아직 읽을 수 없으므로 그 1초 동안도 잠든 모습으로 둔다. 마지막 기록(final)은 빛기둥까지 솟는다(#56).
  if (layout.log && !(game.logsFound || []).includes(layout.log.id)) {
    const mode = (!game.cleared || game.bossDeath) ? 'inactive' : (layout.log.final ? 'activated' : 'normal');
    drawRecordStar(ctx, layout.log.x, layout.log.y, seconds, mode);
  }

  // 아이템: 아직 바닥에 있는 것만 그린다. 먹은 자리는 표시도 남기지 않는다.
  // render.js가 game.items를 넘긴다. items가 없으면(예: 오래된 호출) 안 그린다.
  for (const item of game.items || []) {
    if (item.taken) continue;
    drawItem(ctx, item, seconds);
  }
}
