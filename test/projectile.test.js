import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProjectile, updateProjectile } from '../src/projectile.js';

const obstacle = { x: 160, y: 240, w: 1, h: 60, kind: 'tree' };

for (const enemy of [false, true]) {
  const team = enemy ? 'enemy' : 'player';

  test(`a ${team} projectile passes through all water terrain`, () => {
    const blocks = ['stream', 'water', 'pool', 'frozen'].map((kind, index) => ({
      ...obstacle, x: 120 + 20 * index, w: 10, kind,
    }));
    const bullet = makeProjectile(100, 270, 0, 1000, enemy, 10);

    updateProjectile(bullet, 0.12, blocks);

    assert.equal(bullet.x, 220);
    assert.equal(bullet.life, 3.38);
  });

  test(`a fast ${team} projectile hits a thin solid obstacle on its path`, () => {
    const bullet = makeProjectile(100, 270, 0, 1000, enemy, 10);

    updateProjectile(bullet, 0.12, [obstacle]);

    assert.equal(bullet.life, 0);
    assert.ok(bullet.x < obstacle.x + obstacle.w);
  });

  test(`a ${team} projectile hits the wall before its center leaves the play area`, () => {
    const bullet = makeProjectile(900, 270, 0, 1000, enemy, 10);

    updateProjectile(bullet, 0.019, []);

    assert.equal(bullet.life, 0);
    assert.ok(bullet.x < 920);
  });
}
