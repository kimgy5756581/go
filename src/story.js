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

// Returns { title, body } for a log id from rooms.js, or null if there is no such record.
export function storyFor(id) {
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
