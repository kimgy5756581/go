import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawBullet } from '../src/render.js';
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
