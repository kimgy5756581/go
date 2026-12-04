import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY_LOGS, storyFor } from '../src/story.js';
import { ROOM_LAYOUTS } from '../src/rooms.js';

test('there are exactly three teacher records', () => {
  assert.equal(STORY_LOGS.length, 3);
});

test('each record has a title and a body short enough for one screen', () => {
  for (const [title, body] of STORY_LOGS) {
    assert.ok(title.trim().length > 0, 'empty title');
    assert.ok(body.trim().length > 0, `empty body: ${title}`);
    assert.ok(body.length <= 140, `too long to fit on one screen: ${title}`);
  }
});

test('every record placed in a room has text', () => {
  const placed = ROOM_LAYOUTS.filter((layout) => layout.log).map((layout) => layout.log.id);
  assert.ok(placed.length > 0, 'no records are placed in any room');
  for (const id of placed) assert.ok(storyFor(id), `no text for log id ${id}`);
});

test('storyFor returns null for ids with no record', () => {
  assert.equal(storyFor(0), null);
  assert.equal(storyFor(4), null);
});
