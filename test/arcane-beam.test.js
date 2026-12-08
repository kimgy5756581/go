import assert from 'node:assert/strict';
import test from 'node:test';
import { beamDamage, beamReady, positionBeam, updateBeam } from '../src/arcane-beam.js';
import { Game } from '../src/game.js';
import { createPlayer } from '../src/player.js';

const input = (beamHeld) => ({ beamHeld, keys: new Set(), aim: { x: 900, y: 250.5 } });

test('the third record unlocks Arcane Beam in Fallen Leaf Forest', () => {
  const game = new Game();
  game.start();
  game.loadRoom(4);
  game.player.x = 820;
  game.player.y = 110;
  game.interact();
  assert.equal(beamReady(game.player.beam), false);
  game.cleared = true;
  game.interact();
  assert.equal(game.openLog, 3);
  assert.equal(beamReady(game.player.beam), true);
});

test('release cancels charging, but early release during firing starts a ten-second cooldown', () => {
  const player = createPlayer();
  player.beam.unlocked = true;
  assert.equal(updateBeam(player, input(true), 0.15).firing, false);
  assert.equal(updateBeam(player, input(false), 0), null);
  assert.equal(beamReady(player.beam), true);
  assert.equal(updateBeam(player, input(true), 0.65).firing, true);
  assert.equal(updateBeam(player, input(false), 0), null);
  assert.equal(player.beam.cooldown, 10);
  updateBeam(player, input(true), 0);
  updateBeam(player, input(true), 10);
  assert.equal(updateBeam(player, input(true), 1), null);
  updateBeam(player, input(false), 0);
  assert.equal(beamReady(player.beam), true);
});

test('entering a room ends an active beam and leaves the ability ready', () => {
  const game = new Game();
  game.start();
  const { beam } = game.player;
  beam.unlocked = true;
  assert.equal(updateBeam(game.player, input(true), 0.65).firing, true);

  game.loadRoom(1);

  assert.equal(beam.cast, null);
  assert.equal(beam.cooldown, 0);
  assert.equal(beam.unlocked, true);
});

test('entering a room clears an existing beam cooldown without relocking the ability', () => {
  const game = new Game();
  game.start();
  const { beam } = game.player;
  beam.unlocked = true;
  updateBeam(game.player, input(true), 0.65);
  updateBeam(game.player, input(false), 0);
  assert.equal(beam.cooldown, 10);

  game.loadRoom(1);

  assert.equal(beam.cooldown, 0);
  assert.equal(beam.unlocked, true);
});

test('a full beam widens, reaches the room edge, and deals up to 320 damage per target', () => {
  const player = createPlayer();
  player.beam.unlocked = true;
  const held = input(true);
  const ray = updateBeam(player, held, 0.65);
  positionBeam(player, ray);
  const target = { x: ray.x + ray.dx * 350, y: ray.y + ray.dy * 350, r: 12 };
  assert.equal(ray.width, 12);
  assert.equal(Math.round(ray.x + ray.length * ray.dx), 920);
  let damage = beamDamage(ray, target);
  for (let i = 0; i < 30; i++) {
    const frame = updateBeam(player, held, 0.05);
    if (i === 4) assert.equal(frame.width, 96);
    positionBeam(player, frame);
    damage += beamDamage(frame, target);
  }
  assert.equal(damage, 320);
  assert.equal(player.beam.cooldown, 10);
  assert.equal(updateBeam(player, held, 10), null);
});

test('the beam hits through a wall and clears enemy bullets while Sua stays still', () => {
  const game = new Game();
  game.start();
  game.enemies = [{ x: 400, y: 250.5, r: 12, hp: 80 }];
  game.blocks = [{ x: 250, y: 180, w: 20, h: 100 }];
  game.player.beam.unlocked = true;
  const held = input(true);
  held.keys.add('KeyD');
  held.firing = true;
  game.bullets = [{ x: 500, y: 250.5, vx: 0, vy: 0, life: 2, r: 4, enemy: true }];
  game.update(0.65, held);
  assert.equal(game.player.x, 110);
  assert.equal(game.enemies.length, 0);
  assert.equal(game.bullets.length, 0);
});

test('the aim line stays active for the extended charge and firing turns at most 8 degrees per second', () => {
  const player = createPlayer();
  player.beam.unlocked = true;
  const held = input(true);
  assert.equal(updateBeam(player, held, 0.6).firing, false);
  const first = updateBeam(player, held, 0.05);
  assert.equal(first.firing, true);
  held.aim = { x: player.x, y: 480 };
  const next = updateBeam(player, held, 0.1);
  assert.ok(Math.abs(next.angle - first.angle - 0.8 * Math.PI / 180) < 1e-9);
});

test('Sua can walk while charging, then Blink during firing without ending Arcane Beam', () => {
  const game = new Game();
  game.start();
  game.enemies = [];
  game.blocks = [];
  game.player.beam.unlocked = true;
  game.player.blinkUnlocked = true;
  const held = input(true);
  held.keys.add('KeyD');
  game.update(0.1, held);
  assert.ok(game.player.x > 110);
  const chargedX = game.player.x;

  game.update(0.55, held);
  assert.equal(game.player.x, chargedX);
  const before = game.player.beam.cast.ray;

  held.keys.add('ShiftLeft');
  game.update(0.05, held);
  const after = game.player.beam.cast.ray;
  assert.equal(game.player.x, chargedX + 130);
  assert.equal(game.player.blinkCooldown, 3);
  assert.equal(after.firing, true);
  assert.equal(after.x, before.x + 130);
});
