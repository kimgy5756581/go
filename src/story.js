// Teacher's records (Member 4, #8).
// The text lives here only; rooms.js decides where each record is placed (log id and position).
// Common rules 1.2 and 8: three records, two or three sentences each, short enough
// to read on one screen. Index = log id - 1.
export const STORY_LOGS = [
  [
    '첫 번째 기록: 끝나야 오는 것',
    '수아에게. 계절은 끝나야 다음 계절이 온단다. 봄이 머무는 건 아름다워 보여도, 그동안 나무는 잠들지 못해.',
  ],
  [
    '두 번째 기록: 내가 붙잡은 봄',
    '봄을 끝내지 않은 건 나였다. 꽃이 지는 게 두려워 문을 닫지 못했고, 그 망설임이 모든 계절의 길을 흐트러뜨렸어.',
  ],
  [
    '세 번째 기록: 쉬어 가는 겨울',
    '겨울은 끝이 아니라 쉼이란다. 이제 나무를 재워 주렴, 수아. 다음 봄은 네가 맞이하렴.',
  ],
];

// Returns { title, body } for a log id from rooms.js, or null if there is no such record.
export function storyFor(id) {
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
