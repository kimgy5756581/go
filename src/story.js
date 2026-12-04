// Teacher's records (Member 4, #8): letters from Teacher Maven to Sua,
// one in each season's room. The text lives here only; rooms.js decides where
// each record is placed (log id and position). Index = log id - 1.
// Common rules 8: two or three sentences each, short enough to read on one screen.
// "\n" puts the signature on its own line (index.html: #log-body white-space: pre-line).
export const STORY_LOGS = [
  [ // id 1: spring room
    '첫 번째 기록: 끝나야 오는 것',
    '수아에게. 계절은 끝나야 다음 계절이 온단다. 봄이 머무는 건 아름다워 보여도, 그동안 나무는 잠들지 못해.\n-메이븐 선생님',
  ],
  [ // id 2: summer room
    '두 번째 기록: 오지 못한 여름',
    '수아에게. 여름은 문밖에서 오래 기다렸단다. 봄이 자리를 비켜 주지 않으니, 뜨거운 햇살도 들어올 곳이 없었지.\n-메이븐 선생님',
  ],
  [ // id 3: autumn room
    '세 번째 기록: 내가 붙잡은 봄',
    '수아에게. 봄을 붙잡은 건 나였단다. 네가 처음 내 곁에 온 계절이 봄이었거든. 봄이 끝나면 너도 떠날까 봐, 끝내 문을 닫지 못했구나. 미안하다.\n-메이븐 선생님',
  ],
  [ // id 4: winter room
    '네 번째 기록: 쉬어 가는 겨울',
    '수아에게. 겨울은 끝이 아니라 쉼이란다. 이제 나무를 재워 주렴. 다음 봄은 네가 맞이하렴.\n-메이븐 선생님',
  ],
];

// Returns { title, body } for a log id from rooms.js, or null if there is no such record.
export function storyFor(id) {
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
