import test from 'node:test';
import assert from 'node:assert/strict';
import { setLang, t, translateMessage, attackName } from '../src/i18n.js';
import { storyFor, creditsFor, FINAL_LETTER_ID } from '../src/story.js';

test('Korean letters and UI strings switch with the language', () => {
  setLang('ko');
  assert.equal(t('start'), '게임 시작');
  assert.match(storyFor(1, 'ko').title, /봄의 편지/);
  assert.match(storyFor(FINAL_LETTER_ID, 'ko').body, /메이븐 선생님/);
  assert.match(creditsFor('ko').subtitle, /계절/);
  assert.match(translateMessage('Game Over ? press R to restart'), /게임 오버/);
  assert.equal(attackName('Frost Nova'), '서리 폭발');
  setLang('en');
  assert.equal(t('start'), 'Start');
  assert.match(storyFor(1).title, /Spring/);
  assert.equal(attackName('Frost Nova'), 'Frost Nova');
});
