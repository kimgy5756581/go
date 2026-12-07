import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawBullet, drawEnding } from '../src/render.js';
import { ENDING_FADE_SECONDS, ENDING_TOTAL_SECONDS } from '../src/game.js';
import { CREDITS } from '../src/story.js';
import { makeProjectile } from '../src/projectile.js';

// A stand-in for the canvas context that remembers what was drawn.
function fakeContext() {
  const ctx = { arcs: [], fills: [], strokes: 0 };
  ctx.createRadialGradient = () => ({ stops: [], addColorStop(at, color) { this.stops.push(color); } });
  ctx.beginPath = () => {};
  ctx.arc = (x, y, r) => ctx.arcs.push(r);
  ctx.fill = () => ctx.fills.push(ctx.fillStyle);
  ctx.moveTo = () => {};
  ctx.lineTo = () => {};
  ctx.stroke = () => { ctx.strokes += 1; };
  return ctx;
}

test('player bullets are drawn as fireballs and enemy bullets as iceballs', () => {
  const fire = fakeContext();
  drawBullet(fire, makeProjectile(100, 100, 0, 520, false, 20));
  assert.ok(fire.fills.includes('#ffe066'), 'player bullet should use the fire core color');

  const ice = fakeContext();
  drawBullet(ice, makeProjectile(100, 100, 0, 300, true, 10));
  assert.ok(ice.fills.includes('#e8fbff'), 'enemy bullet should use the ice core color');
});

test('bullets are drawn bigger than their hitbox, and the hitbox does not change', () => {
  for (const enemy of [false, true]) {
    const ctx = fakeContext();
    const bullet = makeProjectile(100, 100, 0, 400, enemy, 10);
    const hitbox = bullet.r;

    drawBullet(ctx, bullet);

    assert.ok(Math.max(...ctx.arcs) > hitbox, 'the drawing should be larger than the hitbox');
    assert.equal(bullet.r, hitbox, 'drawing must not change the hitbox');
  }
});

test('a bullet with no speed is drawn without a tail and without errors', () => {
  const ctx = fakeContext();
  drawBullet(ctx, makeProjectile(100, 100, 0, 0, false, 20));
  assert.equal(ctx.strokes, 0);
  assert.ok(ctx.arcs.every(Number.isFinite));
});

// A stand-in that remembers the words written on the canvas.
function textContext() {
  const ctx = { texts: [] };
  ctx.fillRect = () => {};
  ctx.save = () => {};
  ctx.restore = () => {};
  ctx.fillText = (text) => ctx.texts.push(text);
  return ctx;
}

test('the ending shows only the white fade before the credits fade in', () => {
  const ctx = textContext();
  drawEnding(ctx, { endingT: ENDING_FADE_SECONDS / 2, state: 'ending' });
  assert.deepEqual(ctx.texts, []);
});

test('the credits are drawn from story.js, with the restart hint only at victory', () => {
  const during = textContext();
  drawEnding(during, { endingT: ENDING_FADE_SECONDS + 2, state: 'ending' });
  assert.ok(during.texts.includes(CREDITS.title));
  for (const line of CREDITS.lines) assert.ok(during.texts.includes(line), `missing line: ${line}`);
  assert.ok(!during.texts.includes(CREDITS.restart));

  const after = textContext();
  drawEnding(after, { endingT: ENDING_TOTAL_SECONDS, state: 'victory' });
  assert.ok(after.texts.includes(CREDITS.restart));
});
