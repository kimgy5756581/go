import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, playMusic, stopMusic, setMusicEnabled, isMusicEnabled } from '../src/music.js';

test('곡은 9개: 방마다 1곡(잡몹존 4곡 + 보스방 4곡) + 엔딩 크레딧 1곡', () => {
  assert.deepEqual(Object.keys(TRACKS), ['spring-mob', 'spring-boss', 'summer-mob', 'summer-boss', 'autumn-mob', 'autumn-boss', 'winter-mob', 'winter-boss', 'ending']);
  for (const src of Object.values(TRACKS)) {
    assert.ok(src.startsWith('assets/music/') && src.endsWith('.mp3'), src);
  }
});

test('Node에는 Audio가 없어도 재생·정지·켜기가 에러 없이 조용히 넘어간다', () => {
  assert.equal(isMusicEnabled(), true); // 기본값 ON
  assert.doesNotThrow(() => playMusic('spring-mob'));
  setMusicEnabled(true);
  assert.equal(isMusicEnabled(), true);
  assert.doesNotThrow(() => playMusic('spring-mob'));
  assert.doesNotThrow(() => playMusic('spring-boss'));
  assert.doesNotThrow(() => stopMusic());
  setMusicEnabled(false);
  assert.equal(isMusicEnabled(), false);
  assert.doesNotThrow(() => playMusic('spring-mob')); // 꺼진 상태면 아무것도 안 한다
});

test('없는 musicId도 에러가 안 난다', () => {
  setMusicEnabled(true);
  assert.doesNotThrow(() => playMusic('nope'));
  setMusicEnabled(false);
});
