import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY_LOGS, FINAL_LETTER, FINAL_LETTER_ID, CREDITS, storyFor } from '../src/story.js';
import { ROOM_LAYOUTS } from '../src/rooms.js';

test('there is one teacher record for each season', () => {
  assert.equal(STORY_LOGS.length, 4);
});

test('each record has a title and a body short enough for one screen', () => {
  for (const [title, body] of STORY_LOGS) {
    assert.ok(title.trim().length > 0, 'empty title');
    assert.ok(body.trim().length > 0, `empty body: ${title}`);
    // English needs more characters than the Korean the 140 limit was set for;
    // 200 still fits the normal record panel at 960 x 540.
    assert.ok(body.length <= 200, `too long to fit on one screen: ${title}`);
  }
});

test('every record is a letter to Sua signed by Teacher Maven', () => {
  for (const [title, body] of STORY_LOGS) {
    assert.ok(body.startsWith('Dear Sua.'), `should start with the greeting: ${title}`);
    assert.ok(body.endsWith('\n- Teacher Maven'), `should end with the signature: ${title}`);
  }
});

test('every record placed in a room has text', () => {
  const placed = ROOM_LAYOUTS.filter((layout) => layout.log).map((layout) => layout.log.id);
  assert.ok(placed.length > 0, 'no records are placed in any room');
  for (const id of placed) assert.ok(storyFor(id), `no text for log id ${id}`);
});

test('storyFor returns null for ids with no record', () => {
  assert.equal(storyFor(0), null);
  assert.equal(storyFor(5), null);
});

test('the final letter is a letter to Sua signed by Teacher Maven', () => {
  assert.ok(FINAL_LETTER.title.trim().length > 0, 'empty title');
  assert.ok(FINAL_LETTER.body.startsWith('Dear Sua.'), 'should start with the greeting');
  assert.ok(FINAL_LETTER.body.endsWith('\n- Teacher Maven'), 'should end with the signature');
  // Fits the wide record panel (index.html #log-panel.long) without scrolling at 960 x 540.
  assert.ok(FINAL_LETTER.body.length <= 1000, 'too long for the wide record panel');
});

test('storyFor returns the final letter for its id', () => {
  assert.deepEqual(storyFor(FINAL_LETTER_ID), { title: FINAL_LETTER.title, body: FINAL_LETTER.body });
});

test('the credits name all four members', () => {
  const text = CREDITS.lines.join('\n');
  for (const member of ['dwkwak0308-jpg', 'harry9716', 'kimgy5756581', 'calvin2001']) {
    assert.ok(text.includes(member), `missing ${member}`);
  }
  assert.ok(CREDITS.title && CREDITS.restart, 'title and restart hint are needed');
});
