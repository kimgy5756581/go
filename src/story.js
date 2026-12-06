// Teacher's records (Member 4, #8): letters from Teacher Maven to Sua,
// one in each season's room. The text lives here only; rooms.js decides where
// each record is placed (log id and position). Index = log id - 1.
// Common rules 8: two or three sentences each, short enough to read on one screen.
// "\n" puts the signature on its own line (index.html: #log-body white-space: pre-line).
export const STORY_LOGS = [
  [ // id 1: spring room
    '봄의 편지: 끝나야 오는 것',
    '수아에게. 계절은 끝나야 다음 계절이 온단다. 봄이 머무는 건 아름다워 보여도, 그동안 나무는 잠들지 못해.\n-메이븐 선생님',
  ],
  [ // id 2: summer room
    '여름의 편지: 오지 못한 여름',
    '수아에게. 여름은 문밖에서 오래 기다렸단다. 봄이 자리를 비켜 주지 않으니, 뜨거운 햇살도 들어올 곳이 없었지.\n-메이븐 선생님',
  ],
  [ // id 3: autumn room
    '가을의 편지: 내가 붙잡은 봄',
    '수아에게. 가을이 되면 나무는 잎을 놓아준단다. 붙잡으면 다음 봄을 틔울 수 없거든. 그걸 알면서도 나는 너와의 봄을 놓지 못했어.\n-메이븐 선생님',
  ],
  [ // id 4: winter room
    '겨울의 편지: 쉬어 가는 겨울',
    '수아에게. 겨울은 끝이 아니라 쉼이란다. 이제 나무를 재워 주렴. 다음 봄을, 나는 더 이상 보지 못하는 봄을, 네가 맞이하렴.\n-메이븐 선생님',
  ],
];

// Teacher Maven's final letter (#56). It has no place in rooms.js: it opens
// right after the winter letter, and closing it starts the ending.
// Longer than the seasonal letters, so ui.js widens the record panel for it.
export const FINAL_LETTER_ID = 'final';
export const FINAL_LETTER = {
  title: '마지막 편지: 다시 오는 봄',
  body: [
    '수아에게.',
    '이 편지를 읽고 있다면, 너는 마지막 겨울까지 와 주었구나. 이제 모든 걸 말해 줄 때가 됐어.',
    '계절 관리자는 자기의 마지막 봄이 끝나면 계절의 나무로 돌아간단다. 나무의 첫 꽃이 되어, 다음 관리자가 맞이할 봄을 틔우는 거지. 내 마지막 봄은, 네가 처음 내 곁에 온 바로 그 봄이었어.',
    '봄이 끝나면 너를 두고 떠나야 했단다. 그래서 문을 닫지 못했어. 갈 곳을 잃은 계절들은 서로 엉켰고, 잠들지 못한 나무의 꿈은 뒤틀린 새싹과 서리 방울이 되어 네 길을 막았지. 네가 맞서 싸운 것들은 모두, 내 망설임이 만든 그림자였단다.',
    '편지를 계절마다 하나씩 남긴 건, 네가 반드시 올 거라고 믿었기 때문이야. 내가 끝내 하지 못한 일을, 너라면 할 수 있을 테니까.',
    '이제 나무는 잠들고, 나는 돌아간다. 눈으로 다음 봄을 볼 수는 없겠지만, 슬퍼하지 마렴. 다음 봄, 나무에 가장 먼저 피는 꽃이 나란다. 그때 한 번만 웃어 주렴.',
    '계절을 지켜 줘서 고맙다. 나의 자랑스러운 계절 관리자에게.',
    '-메이븐 선생님',
  ].join('\n'),
};

// Credits shown on the white screen at the end (#56). render.js draws them.
export const CREDITS = {
  title: '고장 난 계절',
  subtitle: '계절이 돌아온다.',
  lines: [
    '1번 dwkwak0308-jpg · 플레이어·전투',
    '2번 harry9716 · 적·보스',
    '3번 kimgy5756581 · 방·아이템·음악',
    '4번 calvin2001 · 진행·UI·기록·스토리',
    '',
    '음악: Google Gemini로 생성',
    '플레이해 주셔서 감사합니다',
  ],
  restart: 'R 키로 다시 시작',
};

// Returns { title, body } for a log id from rooms.js (or FINAL_LETTER_ID),
// or null if there is no such record.
export function storyFor(id) {
  if (id === FINAL_LETTER_ID) return { title: FINAL_LETTER.title, body: FINAL_LETTER.body };
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
