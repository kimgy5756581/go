// Teacher's records (Member 4, #8): four letters from Teacher Maven to Sua,
// one in each season's room. The text lives here only; rooms.js decides where
// each record is placed (log id and position). Index = log id - 1.
// Each letter is two or three sentences plus the signature, short enough to
// read on one screen (common rules 8). "\n" starts the signature on its own line.
export const STORY_LOGS = [
  [ // id 1: spring room
    '봄에 남긴 편지',
    '수아에게. 네가 처음 씨앗을 심던 날을 기억하니? 꽃은 지기 때문에 다시 피어난단다. 그러니 지는 꽃 앞에서 울지 말고, 다음 봄을 기다리렴.\n-메이븐 선생님',
  ],
  [ // id 2: summer room
    '여름에 남긴 편지',
    '수아에게. 뜨거운 햇살 아래서도 너는 지치지 않고 물을 길었지. 그런데 올해는 여름이 오지 못했구나. 봄이 문을 닫지 않았기 때문이란다.\n-메이븐 선생님',
  ],
  [ // id 3: autumn room
    '가을에 남긴 편지',
    '수아에게. 사실 봄을 붙잡은 건 나였단다. 잎이 지듯 너와도 헤어질 날이 올까 봐 두려웠어. 미안하다, 겁 많은 내 마음이 계절을 멈췄구나.\n-메이븐 선생님',
  ],
  [ // id 4: winter room
    '겨울에 남긴 편지',
    '수아에게. 겨울은 끝이 아니라 쉬어 가는 계절이란다. 이제 나무를 재워 주렴, 그리고 나도 보내 주렴. 다음 봄은 네가 맞이할 거야. 고맙다, 나의 제자.\n-메이븐 선생님',
  ],
];

// Returns { title, body } for a log id from rooms.js, or null if there is no such record.
export function storyFor(id) {
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
