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

// Returns { title, body } for a log id from rooms.js (or FINAL_LETTER_ID),
// or null if there is no such record.
export function storyFor(id) {
  if (id === FINAL_LETTER_ID) return { title: FINAL_LETTER.title, body: FINAL_LETTER.body };
  const entry = STORY_LOGS[id - 1];
  return entry ? { title: entry[0], body: entry[1] } : null;
}
