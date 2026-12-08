import { PLAY_AREA } from './logic.js';
import { wandTip } from './player.js';

const CHARGE = 0.65;
const DURATION = 1.5;
const COOLDOWN = 10;
const TICK = 0.25;
const TURN_SPEED = 8 * Math.PI / 180;
const EXPANSION = 0.22;
const START_WIDTH = 12;
const MAX_WIDTH = 96;
const sprite = typeof Image === 'undefined' ? null : new Image();
if (sprite) sprite.src = new URL('../assets/player/arcane-beam.png', import.meta.url).href;

export function beamReady(beam) {
  return beam.unlocked && !beam.cast && beam.cooldown === 0;
}

export function endBeam(beam) {
  // Releasing during charge cancels for free. Once firing starts, ending it costs a cooldown.
  if (beam.cast?.elapsed >= CHARGE) beam.cooldown = COOLDOWN;
  beam.cast = null;
}

export function updateBeam(player, input, dt) {
  const beam = player.beam;
  beam.cooldown = Math.max(0, beam.cooldown - dt);
  const pressed = input.beamHeld && !beam.held;
  beam.held = Boolean(input.beamHeld);
  if (!beam.held) {
    endBeam(beam);
    return null;
  }
  if (pressed && beamReady(beam)) {
    beam.cast = { elapsed: 0, angle: null, hits: new Map() };
  }
  const cast = beam.cast;
  if (!cast) return null;

  const { angle: aim } = wandTip(player, input.aim);
  const previous = cast.elapsed;
  cast.elapsed = Math.min(CHARGE + DURATION, previous + dt);
  // Only the firing portion of this frame counts toward damage ticks and turning.
  const activeDt = Math.max(0, cast.elapsed - Math.max(previous, CHARGE));
  if (previous < CHARGE) cast.angle = aim;
  const delta = Math.atan2(Math.sin(aim - cast.angle), Math.cos(aim - cast.angle));
  const turn = TURN_SPEED * activeDt;
  cast.angle += Math.max(-turn, Math.min(turn, delta));
  const firing = cast.elapsed >= CHARGE;
  const age = Math.max(0, cast.elapsed - CHARGE);
  cast.ray = { angle: cast.angle, firing, age, activeDt, firstFrame: previous < CHARGE,
    width: START_WIDTH + (MAX_WIDTH - START_WIDTH) * Math.min(1, age / EXPANSION), hits: cast.hits };
  if (cast.elapsed >= CHARGE + DURATION - 1e-9) endBeam(beam);
  return cast.ray;
}

export function positionBeam(player, ray) {
  // Anchor the ray to the current wand tip so it follows Sua after Blink.
  const target = { x: player.x + Math.cos(ray.angle) * 100, y: player.y + Math.sin(ray.angle) * 100 };
  const tip = wandTip(player, target);
  player.facing = tip.facing;
  player.attackFacing = tip.facing;
  const dx = Math.cos(ray.angle);
  const dy = Math.sin(ray.angle);
  // Clip at the room boundary. Interior walls and obstacles do not shorten the beam.
  const { x, y, w, h } = PLAY_AREA;
  const length = Math.max(0, Math.min(
    Math.abs(dx) < 1e-9 ? Infinity : ((dx > 0 ? x + w : x) - tip.x) / dx,
    Math.abs(dy) < 1e-9 ? Infinity : ((dy > 0 ? y + h : y) - tip.y) / dy,
  ));
  Object.assign(ray, { x: tip.x, y: tip.y, dx, dy, length });
}

export function touchesBeam(ray, target) {
  // Find the closest point on the finite beam centerline, then include both radii.
  const x = target.x - ray.x;
  const y = target.y - ray.y;
  const along = Math.max(0, Math.min(ray.length, x * ray.dx + y * ray.dy));
  return Math.hypot(x - along * ray.dx, y - along * ray.dy) <= ray.width / 2 + target.r;
}

export function beamDamage(ray, target) {
  let hit = ray.hits.get(target);
  if (!touchesBeam(ray, target)) {
    // Leaving the beam clears partial tick progress, while preserving the per-cast hit history.
    if (hit) hit.time = 0;
    return 0;
  }
  if (!hit) {
    // Each target takes the opening hit once per cast.
    ray.hits.set(target, { ticks: 0, time: ray.firstFrame ? ray.activeDt : 0 });
    return 80;
  }
  hit.time += ray.activeDt;
  const ticks = Math.min(6 - hit.ticks, Math.floor((hit.time + 1e-9) / TICK));
  hit.ticks += ticks;
  hit.time = Math.max(0, hit.time - ticks * TICK);
  return ticks * 40;
}

export function drawArcaneBeam(ctx, player, seconds) {
  if (!player.beam?.unlocked) return;
  const ray = player.beam.cast?.ray;
  if (!ray && !beamReady(player.beam)) return;
  ctx.save();
  if (ray) {
    if (ray.length <= 0) {
      ctx.restore();
      return;
    }
    ctx.translate(ray.x, ray.y);
    ctx.rotate(ray.angle);
    const height = ray.width;
    if (!ray.firing) {
      ctx.shadowColor = '#7c8cff';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#7c8cff';
      ctx.fillRect(0, -2, ray.length, 4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e1e6ff';
      ctx.fillRect(0, -0.75, ray.length, 1.5);
    } else if (sprite?.complete && sprite.naturalWidth > 0) {
      const frame = ray.age < EXPANSION / 2 ? [270, 190, 108] : [470, 312, 127];
      const [top, sourceHeight, origin] = frame;
      const offset = ray.length * origin / (1536 - origin);
      ctx.drawImage(sprite, 0, top, 1536, sourceHeight, -offset, -height / 2, ray.length + offset, height);
    } else {
      ctx.fillStyle = '#7c8cff';
      ctx.fillRect(0, -height / 2, ray.length, height);
    }
  } else {
    const tip = wandTip(player);
    ctx.shadowColor = '#7c8cff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#e1e6ff';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 3 + 0.8 * Math.sin(seconds * 8), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawArcaneBeamBar(ctx, player) {
  const beam = player.beam;
  if (!beam?.unlocked) return;

  const x = player.x - 15;
  const y = Math.max(4, player.y - 82);
  const elapsed = beam.cast?.elapsed;
  const fill = '#e7c9ff';
  // The bar fills during charge and cooldown, then drains while firing.
  let progress = 1 - beam.cooldown / COOLDOWN;
  if (elapsed !== undefined) {
    progress = elapsed < CHARGE ? elapsed / CHARGE : 1 - (elapsed - CHARGE) / DURATION;
  }

  ctx.save();
  ctx.fillStyle = '#dce2ff';
  ctx.fillRect(x, y, 30, 4);
  ctx.fillStyle = '#222742';
  ctx.fillRect(x + 1, y + 1, 28, 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, 28 * progress, 2);
  ctx.restore();
}
