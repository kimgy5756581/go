import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { makeProjectile } from '../src/projectile.js';
import { ROOM_LAYOUTS } from '../src/rooms.js';

// Same shape main.js fills (#5). The aim points straight right of the start position.
function makeInput(overrides = {}) {
  return { keys: new Set(), aim: { x: 500, y: 270 }, firing: false, ...overrides };
}

// Deterministic random for tests, so enemy spawns don't depend on luck.
function seededRandom(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('a new game waits on the title screen', () => {
  const game = new Game();
  assert.equal(game.state, 'title');
});

test('start() switches to playing with a fresh run', () => {
  const game = new Game();
  game.score = 50;
  game.player.hp = 10; // damaged, so the test can see whether start() restores it
  game.bullets.push(makeProjectile(480, 270, 0, 0, false, 20));

  game.start();

  assert.equal(game.state, 'playing');
  assert.equal(game.score, 0);
  assert.equal(game.bullets.length, 0);
  assert.equal(game.player.hp, game.player.maxHp);
});

test('nothing moves or fires on the title screen', () => {
  const game = new Game();
  const { x, y } = game.player;

  game.update(0.1, makeInput({ keys: new Set(['KeyD']), firing: true }));

  assert.equal(game.player.x, x);
  assert.equal(game.player.y, y);
  assert.equal(game.bullets.length, 0);
});

test('holding fire while playing adds a bullet', () => {
  const game = new Game();
  game.start();

  game.update(0.016, makeInput({ firing: true }));

  assert.equal(game.bullets.length, 1);
});

test('a bullet whose life runs out is removed', () => {
  const game = new Game();
  game.start();
  const bullet = makeProjectile(480, 270, 0, 0, false, 20); // standing still
  bullet.life = 0.01;
  game.bullets.push(bullet);

  game.update(0.05, makeInput());

  assert.equal(game.bullets.length, 0);
});

test('a bullet that leaves the screen is removed', () => {
  const game = new Game();
  game.start();
  game.bullets.push(makeProjectile(950, 270, 0, 520, false, 20)); // flying right

  game.update(0.05, makeInput()); // moves 26 px, past the right edge

  assert.equal(game.bullets.length, 0);
});

test('start() loads the first room with the 9 spring enemies', () => {
  const game = new Game(seededRandom());
  game.start();

  assert.equal(game.roomIndex, 0);
  assert.equal(game.enemies.length, 9);
  assert.equal(game.boss, null);
});

test('clearing a room and touching the exit moves to the next room', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = []; // room cleared
  game.update(0, makeInput()); // cleared, so the record wakes
  const log = ROOM_LAYOUTS[0].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact(); // read the record so the exit gate opens
  game.closeLog();
  game.player.x = 900; // inside the exit (884-920, 230-310)
  game.player.y = 270;

  game.update(0.016, makeInput());

  assert.equal(game.roomIndex, 1); // spring boss room: no chasers, boss waits
  assert.equal(game.enemies.length, 0);
  assert.equal(game.boss.hp, 240);
  assert.equal(game.player.x, 110); // back at the next room's entrance
});

test('defeating the spring boss opens the exit to the summer mob zone', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(1);
  game.boss.hp = 20; // one shot kills
  game.bullets.push(makeProjectile(game.boss.x, game.boss.y, 0, 0, false, 20));

  game.update(0.016, makeInput());

  assert.equal(game.state, 'playing'); // mid-game boss: no victory yet
  assert.equal(game.cleared, true);
  game.player.x = 900;
  game.player.y = 270;
  game.update(0.016, makeInput());
  assert.equal(game.roomIndex, 2);
  assert.equal(game.enemies.length, 11);
});

test('the spring and winter boss rooms spawn distinct bosses', () => {
  const game = new Game(seededRandom());
  game.loadRoom(1);

  assert.equal(game.boss.hp, 240);
  assert.equal(game.boss.maxHp, 240);
  assert.equal(game.enemies.length, 0);

  game.loadRoom(7);
  assert.equal(game.boss.hp, 900);
  assert.equal(game.enemies.length, 0);
});

test('defeating a chaser scores 100', () => {
  const game = new Game(seededRandom());
  game.start();
  const enemy = game.enemies[0];
  enemy.hp = 20; // one shot kills
  game.bullets.push(makeProjectile(enemy.x, enemy.y, 0, 0, false, 20));

  game.update(0.016, makeInput());

  assert.equal(game.score, 100);
  assert.equal(game.enemies.length, 8);
});

test('the boss fires a volley after 1.7 seconds', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(1);

  game.update(1.7, makeInput());

  const enemyShots = game.bullets.filter((b) => b.enemy);
  assert.equal(enemyShots.length, 8);
});

test('an enemy bullet hurts the player', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = []; // no chasers to interfere
  game.bullets.push(makeProjectile(game.player.x, game.player.y, 0, 0, true, 14));

  game.update(0.016, makeInput());

  assert.equal(game.player.hp, 86);
  assert.equal(game.bullets.length, 0);
});

test('the winter room ends through the final record, not the boss kill alone', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.player.x = 900;
  game.player.y = 270;
  game.update(0, makeInput());
  assert.equal(game.state, 'playing');
  game.boss.hp = 0;
  game.update(0, makeInput());
  assert.equal(game.cleared, true);
  assert.equal(game.state, 'playing'); // the final record ignites; no instant victory
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.state, 'log');
  game.closeLog();
  assert.equal(game.state, 'ending'); // white fade + credits (#56)
  game.update(10, makeInput());
  assert.equal(game.state, 'victory');
});

test('the exit stays shut while the room record is unread', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.update(0, makeInput());
  assert.equal(game.cleared, true);
  game.player.x = 900;
  game.player.y = 270;
  game.update(0.016, makeInput());
  assert.equal(game.roomIndex, 0); // still in room 1
  assert.equal(game.exitHint, true);
  const log = ROOM_LAYOUTS[0].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  game.closeLog();
  game.player.x = 900;
  game.player.y = 270;
  game.update(0.016, makeInput());
  assert.equal(game.roomIndex, 1); // gate opens after reading
});

test('R skips the ending fade to the credits end', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.boss.hp = 0;
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  game.closeLog();
  assert.equal(game.state, 'ending');
  game.update(0.016, makeInput({ keys: new Set(['KeyR']) }));
  assert.equal(game.state, 'victory');
});

test('game over on 0 HP, and R restarts', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.hp = 5;
  game.enemies = [];
  game.bullets.push(makeProjectile(game.player.x, game.player.y, 0, 0, true, 14));

  game.update(0.016, makeInput());

  assert.equal(game.state, 'over');
  assert.equal(game.message, 'Game Over — press R to restart');

  game.update(0.016, makeInput({ keys: new Set(['KeyR']) }));

  assert.equal(game.state, 'playing');
  assert.equal(game.player.hp, 100);
  assert.equal(game.roomIndex, 0);
});

test('picking up an item records lastPickup for the toast', () => {
  const game = new Game(seededRandom());
  game.start();
  // Room 0: power-cell at (480, 430). Stand on it.
  game.player.x = 480;
  game.player.y = 430;
  game.update(0.016, makeInput());

  const cell = game.items.find((it) => it.id === 'power-cell');
  assert.equal(cell.taken, true);
  assert.equal(game.player.damage, 28);
  assert.equal(game.lastPickup.id, 'power-cell');
  assert.ok(game.lastPickup.at <= game.seconds);
});

test('a repair kit at full HP stays on the floor and records no pickup', () => {
  const game = new Game(seededRandom());
  game.start();
  // Room 0: repair-kit at (480, 110); HP starts full, so it cannot apply.
  game.player.x = 480;
  game.player.y = 110;
  game.update(0.016, makeInput());

  const kit = game.items.find((it) => it.id === 'repair-kit');
  assert.equal(kit.taken, false);
  assert.equal(game.lastPickup, null);
});

// Teacher's records (#8). The first room has record 1; ROOM_LAYOUTS says where.
function standOnFirstRecord(game) {
  const log = ROOM_LAYOUTS[0].log;
  game.enemies = [];
  game.update(0, makeInput()); // room cleared: the record wakes
  game.player.x = log.x;
  game.player.y = log.y;
  return log;
}

test('pressing E next to a record opens it and pauses the room', () => {
  const game = new Game(seededRandom());
  game.start();
  const log = standOnFirstRecord(game);

  game.interact();

  assert.equal(game.state, 'log');
  assert.equal(game.openLog, log.id);
  assert.deepEqual(game.logsFound, [log.id]);

  const x = game.player.x;
  game.update(0.5, makeInput({ keys: new Set(['KeyA']) }));
  assert.equal(game.player.x, x); // paused: holding A does not move Sua
});

test('pressing E far from a record does nothing', () => {
  const game = new Game(seededRandom());
  game.start(); // Sua starts at the room entrance, far from the record

  game.interact();

  assert.equal(game.state, 'playing');
  assert.equal(game.openLog, null);
  assert.deepEqual(game.logsFound, []);
});

test('closing a record returns to play, and a read record does not open again', () => {
  const game = new Game(seededRandom());
  game.start();
  standOnFirstRecord(game);
  game.interact();

  game.closeLog();
  assert.equal(game.state, 'playing');
  assert.equal(game.openLog, null);

  game.interact(); // same spot, record already read
  assert.equal(game.state, 'playing');
  assert.equal(game.logsFound.length, 1);
});

test('pressing E again closes the open record', () => {
  const game = new Game(seededRandom());
  game.start();
  standOnFirstRecord(game);

  game.interact();
  game.interact();

  assert.equal(game.state, 'playing');
});

test('a new run starts with no records found', () => {
  const game = new Game(seededRandom());
  game.start();
  standOnFirstRecord(game);
  game.interact();
  game.closeLog();

  game.start();

  assert.deepEqual(game.logsFound, []);
});

test('the second record grants a full Mana Shield', () => {
  const game = new Game(seededRandom());
  game.start();
  game.logsFound = [1];
  game.loadRoom(2);
  game.enemies = [];
  game.boss = null;
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[2].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.player.shieldUnlocked, true);
  assert.equal(game.player.shield, game.player.shieldMax);
});

test('the Mana Shield absorbs damage before HP and recharges', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.shieldUnlocked = true;
  game.player.shield = 30;
  const hp = game.player.hp;
  game.hurtPlayer(10);
  assert.equal(game.player.hp, hp);
  assert.equal(game.player.shield, 20);
  game.player.invincible = 0;
  game.hurtPlayer(25);
  assert.equal(game.player.shield, 0);
  assert.equal(game.player.hp, hp - 5);
  // Recharge waits out the 4 s delay, then refills at 12/s.
  game.player.shieldDelay = 0;
  game.update(1, makeInput());
  assert.equal(game.player.shield, 12);
});

test('the third record grants Paralysis shots', () => {
  const game = new Game(seededRandom());
  game.start();
  game.logsFound = [1, 2];
  game.loadRoom(4);
  game.enemies = [];
  game.boss = null;
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[4].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.player.paralyzeUnlocked, true);
});

test('every fourth shot is a paralysis bolt', () => {
  const game = new Game(seededRandom());
  game.start();
  game.blocks = [];
  game.enemies = [];
  game.player.paralyzeUnlocked = true;
  const flags = [];
  for (let i = 0; i < 4; i++) {
    game.update(0.35, makeInput({ firing: true, aim: { x: game.player.x + 100, y: game.player.y } }));
    const shot = game.bullets[game.bullets.length - 1];
    flags.push(Boolean(shot?.paralyze));
  }
  assert.deepEqual(flags, [false, false, false, true]);
});

test('a paralyzed enemy is frozen and deals no contact damage', () => {
  const game = new Game(seededRandom());
  game.start();
  const enemy = game.enemies[0];
  enemy.paralyzeT = 1.5;
  enemy.x = game.player.x;
  enemy.y = game.player.y;
  const hp = game.player.hp;
  game.update(0.1, makeInput());
  assert.equal(enemy.x, game.player.x);
  assert.equal(game.player.hp, hp);
});

test('a paralyzed boss fires no volley', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(1);
  game.boss.paralyzeT = 0.7;
  game.update(0.1, makeInput());
  assert.equal(game.bullets.filter((b) => b.enemy).length, 0);
  assert.ok(game.boss.paralyzeT < 0.7);
});
