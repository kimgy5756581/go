import { blocked } from './logic.js';

const PASSABLE_TERRAIN = new Set(['stream', 'water', 'pool', 'frozen']);

// projectile
export function makeProjectile(x, y, angle, speed, enemy, damage) {
  return {
    x, y,
    vx: Math.cos(angle) * speed,  // Horizontal sepped
    vy: Math.sin(angle) * speed,  // Vertical speed
    damage,
    enemy,

    r: enemy ? 5 : 3,        
    life: 3.5,   // Remaining time
  };
}

export function updateProjectile(bullet, dt, blocks = []) {
  if (bullet.life <= 0) return;

  const solidBlocks = blocks.filter(({ kind }) => !PASSABLE_TERRAIN.has(kind));
  const { x, y, r } = bullet;
  const dx = bullet.vx * dt;
  const dy = bullet.vy * dt;
  // Sample the path at no more than one bullet radius per step.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / r));
  for (let step = 0; step <= steps; step++) {
    const progress = step / steps;
    bullet.x = x + dx * progress;
    bullet.y = y + dy * progress;
    if (blocked(bullet.x, bullet.y, r, solidBlocks)) {
      bullet.life = 0;
      return;
    }
  }
  bullet.life -= dt;
}
