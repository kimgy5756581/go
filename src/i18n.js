// Korean / English UI text. Default follows the browser language
// (Korean browsers start in Korean); the title-screen button switches
// and the choice is remembered. Internal game data stays English;
// only what the player reads is translated here and in story.js.
const STORAGE_KEY = 'seasons-lang';

function initialLang() {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch { /* storage unavailable: fall through to the browser language */ }
  const nav = globalThis.navigator?.language || '';
  return nav.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

let lang = initialLang();

export function getLang() { return lang; }

export function setLang(next) {
  lang = next === 'ko' ? 'ko' : 'en';
  try { globalThis.localStorage?.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  return lang;
}

export function toggleLang() { return setLang(lang === 'ko' ? 'en' : 'ko'); }

const STRINGS = {
  en: {
    tagline: 'When someone refused to end spring, every season lost its way.',
    start: 'Start',
    tutorial: 'How to play',
    languageButton: '한국어',
    controls: 'Move with WASD or the arrow keys. Aim with the mouse and hold the mouse button or Z to fire. Shift blinks after the first record. Hold right-click for Arcane Beam after the third record. M toggles music, N toggles sound effects.',
    records: 'Records',
    score: 'Score',
    readHint: "Press E to read your teacher's record",
    logClose: 'Press E or Esc to close',
    blinkUnlocked: '\n\nNew ability unlocked! Press Shift to Blink.',
    beamUnlocked: '\n\nNew ability unlocked! Hold right-click to fire Arcane Beam.',
    shieldUnlocked: '\n\nNew ability unlocked! Mana Shield absorbs damage and recharges.',
    exitHint: "Read the teacher's record first — press E by the glowing star",
    shielded: 'Shielded: defeat the summoned enemies',
    skipOpening: 'Skip opening ▸',
    tutorialTitle: 'How to play',
    tutorialGoal: 'Sua, the season keeper, crosses eight rooms — a mob room and a boss room for each broken season. Clear a room, read Teacher Maven’s record, and the way on opens. Read all four records to set the seasons back in order.',
    tutorialLines: [
      'Move — WASD or arrow keys',
      'Aim — mouse · Fire — hold left mouse button or Z',
      'Read a record — stand by the glowing star and press E (the exit stays shut until you read it)',
      '1st record — Shift: Blink (a short dash in your movement direction)',
      '2nd record — Mana Shield (absorbs damage, then recharges)',
      '3rd record — hold right-click: Arcane Beam',
      'Items — walk over them: +40 HP, +8 damage, faster fire',
      'Music M · Sound effects N · Restart R',
    ],
    tutorialClose: 'Back',
    tutorialStart: 'Start game',
    messages: {
      'Game Over ? press R to restart': 'Game Over — press R to restart',
      'The seasons return! Press R to play again': 'The seasons return! Press R to play again',
    },
  },
  ko: {
    tagline: '누군가 봄을 끝내기를 거부하자, 모든 계절이 길을 잃었다.',
    start: '게임 시작',
    tutorial: '튜토리얼',
    languageButton: 'English',
    controls: '이동은 WASD 또는 방향키. 마우스로 조준하고 마우스 버튼이나 Z를 누르고 있으면 발사됩니다. 첫 번째 기록을 읽으면 Shift로 블링크, 세 번째 기록을 읽으면 우클릭을 누르고 있어 아케인 빔을 쏩니다. M은 음악, N은 효과음 켜기/끄기입니다.',
    records: '기록',
    score: '점수',
    readHint: 'E를 눌러 선생님의 기록 읽기',
    logClose: 'E 또는 Esc를 눌러 닫기',
    blinkUnlocked: '\n\n새 능력 해금! Shift를 눌러 블링크하세요.',
    beamUnlocked: '\n\n새 능력 해금! 우클릭을 누르고 있으면 아케인 빔이 나갑니다.',
    shieldUnlocked: '\n\n새 능력 해금! 마나 실드가 피해를 흡수하고 다시 충전됩니다.',
    exitHint: '선생님의 기록을 먼저 읽으세요 — 빛나는 별 옆에서 E',
    shielded: '보호막: 소환된 적을 먼저 처치하세요',
    skipOpening: '오프닝 건너뛰기 ▸',
    tutorialTitle: '튜토리얼',
    tutorialGoal: '계절 관리인 수아는 망가진 네 계절을 각각 잡몹 방과 보스 방, 모두 여덟 개 방을 지나갑니다. 방을 비우고 메이븐 선생님의 기록을 읽으면 다음 길이 열립니다. 기록 네 개를 모두 읽어 계절을 제자리로 돌려놓으세요.',
    tutorialLines: [
      '이동 — WASD 또는 방향키',
      '조준 — 마우스 · 발사 — 마우스 왼쪽 버튼이나 Z를 누르고 있기',
      '기록 읽기 — 빛나는 별 옆에서 E (읽기 전에는 출구가 열리지 않습니다)',
      '첫 번째 기록 — Shift: 블링크 (이동 방향으로 짧게 순간이동)',
      '두 번째 기록 — 마나 실드 (피해를 흡수하고 다시 충전)',
      '세 번째 기록 — 우클릭 누르고 있기: 아케인 빔',
      '아이템 — 밟으면 획득: 체력 +40, 공격력 +8, 발사 속도 증가',
      '음악 M · 효과음 N · 다시 시작 R',
    ],
    tutorialClose: '돌아가기',
    tutorialStart: '게임 시작',
    messages: {
      'Game Over ? press R to restart': '게임 오버 — R을 눌러 다시 시작',
      'The seasons return! Press R to play again': '계절이 돌아왔습니다! R을 눌러 다시 플레이',
    },
  },
};

export function t(key) {
  return STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
}

// Canvas messages are stored in English inside game.js; translate on draw.
export function translateMessage(message) {
  return STRINGS[lang].messages[message] ?? message;
}

// Boss area-attack warning labels (names live in boss-patterns.js).
const ATTACK_NAMES_KO = {
  'Blossom Quake': '꽃잎 지진',
  'Monsoon': '몬순',
  'Frost Nova': '서리 폭발',
};

export function attackName(name) {
  return lang === 'ko' ? (ATTACK_NAMES_KO[name] ?? name) : name;
}
