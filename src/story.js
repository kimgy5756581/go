// Teacher's records (Member 4, #8): letters from Teacher Maven to Sua,
// one in each season's room. The text lives here only; rooms.js decides where
// each record is placed (log id and position). Index = log id - 1.
// Common rules 8: two or three sentences each, short enough to read on one screen.
// "\n" puts the signature on its own line (index.html: #log-body white-space: pre-line).
export const STORY_LOGS = [
  [ // id 1: spring room
    "Spring's Letter: What Must End",
    'Dear Sua. A season must end before the next can come. Spring may look lovely as it lingers, but the tree cannot sleep.\n- Teacher Maven',
  ],
  [ // id 2: summer room
    "Summer's Letter: The Summer That Never Came",
    'Dear Sua. Summer waited long outside the door. Spring would not step aside, so the hot sunlight had nowhere to enter.\n- Teacher Maven',
  ],
  [ // id 3: autumn room
    "Autumn's Letter: The Spring I Held On To",
    'Dear Sua. In autumn the tree lets its leaves go; if it held on, it could not open the next spring. I knew that, yet I could not let go of my spring with you.\n- Teacher Maven',
  ],
  [ // id 4: winter room
    "Winter's Letter: A Winter of Rest",
    'Dear Sua. Winter is not an end, but a rest. Let the tree sleep, and greet the next spring for me — the one I will not see.\n- Teacher Maven',
  ],
];

// Teacher Maven's final letter (#56). It has no place in rooms.js: it opens
// right after the winter letter, and closing it starts the ending.
// Longer than the seasonal letters, so ui.js widens the record panel for it.
export const FINAL_LETTER_ID = 'final';
export const FINAL_LETTER = {
  title: 'The Final Letter: Spring Comes Again',
  body: [
    'Dear Sua.',
    'If you are reading this, you have come all the way to the last winter. It is time I told you everything.',
    "When a season keeper's last spring ends, she returns to the Tree of Seasons. She becomes its first flower and opens the spring the next keeper will greet. My last spring was the very spring you first came to me.",
    'When it ended, I would have had to leave you, so I could not close the door. With nowhere to go, the seasons tangled, and the dreams of the sleepless tree became the twisted sprouts and frost droplets that blocked your way. Everything you fought was a shadow of my hesitation.',
    'I left a letter in every season because I believed you would come. What I could never finish, I knew you could.',
    'Now the tree sleeps, and I return. I will not see the next spring with my own eyes, but do not be sad. Next spring, the first flower on the tree will be me. Smile for me once, then.',
    'Thank you for keeping the seasons, my proud season keeper.',
    '- Teacher Maven',
  ].join('\n'),
};

// Credits shown on the white screen at the end (#56). render.js draws them.
export const CREDITS = {
  title: 'Seasons Out of Order',
  subtitle: 'The seasons return.',
  lines: [
    'Role 1 · dwkwak0308-jpg · Player & Combat',
    'Role 2 · harry9716 · Enemies & Bosses',
    'Role 3 · kimgy5756581 · Rooms, Items & Music',
    'Role 4 · calvin2001 · Game Flow, UI, Records & Story',
    '',
    'Music generated with Google Gemini',
    'Thank you for playing',
  ],
  restart: 'Press R to restart',
};

// Korean versions of the same letters, shown when the player picks
// Korean on the title screen (src/i18n.js). Same order as STORY_LOGS.
export const STORY_LOGS_KO = [
  [
    '봄의 편지: 끝나야 하는 것',
    '사랑하는 수아에게. 계절은 끝나야 다음 계절이 올 수 있단다. 봄이 머무는 모습은 아름다워 보여도, 나무는 잠들지 못해.\n- 메이븐 선생님',
  ],
  [
    '여름의 편지: 오지 못한 여름',
    '사랑하는 수아에게. 여름은 문밖에서 오래 기다렸단다. 봄이 비켜서지 않아서, 뜨거운 햇살이 들어올 곳이 없었어.\n- 메이븐 선생님',
  ],
  [
    '가을의 편지: 붙잡았던 봄',
    '사랑하는 수아에게. 가을에 나무는 잎을 놓는단다. 붙잡고 있으면 다음 봄을 열 수 없으니까. 알면서도 나는 너와 함께한 봄을 놓지 못했어.\n- 메이븐 선생님',
  ],
  [
    '겨울의 편지: 쉬는 겨울',
    '사랑하는 수아에게. 겨울은 끝이 아니라 쉼이란다. 나무를 재우고, 내가 보지 못할 다음 봄을 맞이해 주렴.\n- 메이븐 선생님',
  ],
];

export const FINAL_LETTER_KO = {
  title: '마지막 편지: 봄은 다시 온다',
  body: [
    '사랑하는 수아에게.',
    '이 편지를 읽고 있다면, 마지막 겨울까지 왔구나. 이제 전부 이야기할 때가 됐어.',
    '계절 관리인의 마지막 봄이 끝나면, 그녀는 계절의 나무로 돌아간단다. 나무의 첫 꽃이 되어 다음 관리인이 맞이할 봄을 여는 거야. 내 마지막 봄은 네가 처음 나에게 온 바로 그 봄이었어.',
    '그 봄이 끝나면 너를 떠나야 했기에, 나는 문을 닫지 못했어. 갈 곳을 잃은 계절들은 엉켜 버렸고, 잠들지 못한 나무의 꿈이 네 길을 막은 뒤틀린 새싹과 서리 방울이 되었단다. 네가 싸운 모든 것은 내 망설임의 그림자였어.',
    '네가 올 거라고 믿었기에 계절마다 편지를 남겼어. 내가 끝내지 못한 일을 너는 끝낼 수 있다고 알았으니까.',
    '이제 나무는 잠들고, 나는 돌아간단다. 다음 봄을 내 눈으로 보지는 못하겠지만 슬퍼하지 마. 다음 봄, 나무의 첫 꽃은 나일 거야. 그때 한 번 웃어 주렴.',
    '계절을 지켜 줘서 고맙다, 내 자랑스러운 계절 관리인.',
    '- 메이븐 선생님',
  ].join('\n'),
};

export const CREDITS_KO = {
  title: 'Seasons Out of Order',
  subtitle: '계절이 돌아옵니다.',
  lines: [
    '1번 · dwkwak0308-jpg · 플레이어와 전투',
    '2번 · harry9716 · 적과 보스',
    '3번 · kimgy5756581 · 방, 아이템, 음악',
    '4번 · calvin2001 · 게임 흐름, UI, 기록, 스토리',
    '',
    '음악은 Google Gemini로 생성했습니다',
    '플레이해 주셔서 감사합니다',
  ],
  restart: 'R을 눌러 다시 시작',
};

export function creditsFor(lang) {
  return lang === 'ko' ? CREDITS_KO : CREDITS;
}

// Returns { title, body } for a log id from rooms.js (or FINAL_LETTER_ID),
// or null if there is no such record. lang 'ko' reads the Korean letters.
export function storyFor(id, lang = 'en') {
  if (id === FINAL_LETTER_ID) {
    const letter = lang === 'ko' ? FINAL_LETTER_KO : FINAL_LETTER;
    return { title: letter.title, body: letter.body };
  }
  const logs = lang === 'ko' ? STORY_LOGS_KO : STORY_LOGS;
  const entry = logs[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
