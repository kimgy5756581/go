import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { blocked } from '../src/logic.js';
import { makeProjectile } from '../src/projectile.js';
import { ROOM_LAYOUTS } from '../src/rooms.js';
import { FINAL_LETTER_ID } from '../src/story.js';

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

test('the winter records wait for the full boss death animation', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.enemies = [];
  game.boss.hp = 20;
  game.boss.nextSummon = 2; // both waves already used
  game.player.x = 480;
  game.player.y = 270;
  game.boss.x = 480;
  game.boss.y = 200;
  game.update(0.016, makeInput({ firing: true, aim: { x: 480, y: 200 } }));
  for (let i = 0; i < 40 && game.boss.hp > 0; i++) game.update(0.016, makeInput());
  assert.equal(game.boss.hp, 0);
  assert.ok(game.bossDeath);
  assert.equal(game.state, 'playing');
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.update(0.99, makeInput());
  assert.ok(game.bossDeath);
  assert.equal(game.readableLog(), null);
  game.interact();
  assert.equal(game.state, 'playing');
  game.update(0.01, makeInput());
  assert.equal(game.bossDeath, null);
  assert.equal(game.state, 'playing');
  game.interact();
  assert.equal(game.state, 'log');
  game.closeLog(); // winter letter -> final letter (#56)
  game.closeLog();
  assert.equal(game.state, 'ending');
  game.update(10, makeInput());
  assert.equal(game.state, 'victory');
});

test('a diagonal shot from the top wall is not cancelled by the wand-tip spawn', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.player.x = 480;
  game.player.y = 60; // hugging the top wall (play area starts at y 48)
  game.update(0.016, makeInput({ firing: true, aim: { x: 700, y: 300 } }));
  assert.equal(game.bullets.length, 1);
  game.update(0.016, makeInput());
  assert.equal(game.bullets.length, 1); // still flying, not eaten by the wall
  assert.ok(game.bullets[0].y > 60); // travelled down-right into the room
});

test('a shot from the left wall toward the room still fires', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.player.x = 52; // hugging the left wall
  game.player.y = 270;
  game.update(0.016, makeInput({ firing: true, aim: { x: 400, y: 120 } }));
  assert.equal(game.bullets.length, 1);
  game.update(0.016, makeInput());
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
  assert.equal(game.boss.hp, 540);
  assert.equal(game.player.x, 110); // back at the next room's entrance
});

test('the spring boss exit opens after the full death animation', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(1);
  game.boss.hp = 20; // one shot kills after both reinforcement waves
  game.boss.nextSummon = 2;
  game.bullets.push(makeProjectile(game.boss.x, game.boss.y, 0, 0, false, 20));

  game.update(0.016, makeInput());

  assert.equal(game.state, 'playing'); // mid-game boss: no victory yet
  assert.equal(game.cleared, true);
  game.player.x = 900;
  game.player.y = 270;
  game.update(0.5, makeInput());
  assert.equal(game.roomIndex, 1);
  game.update(0.5, makeInput());
  assert.equal(game.roomIndex, 2);
  assert.equal(game.enemies.length, 11);
});

test('the spring and winter boss rooms spawn distinct bosses', () => {
  const game = new Game(seededRandom());
  game.loadRoom(1);

  assert.equal(game.boss.hp, 540);
  assert.equal(game.boss.maxHp, 540);
  assert.equal(game.enemies.length, 0);

  game.loadRoom(7);
  assert.equal(game.boss.hp, 1800);
  assert.equal(game.enemies.length, 0);
});

test('player shots hit the visible body of each boss beyond its contact radius', () => {
  const game = new Game(seededRandom());
  game.start();
  for (const room of [1, 3, 5, 7]) {
    game.loadRoom(room);
    const { x, y, hp, r } = game.boss;
    const bodyShot = makeProjectile(x + 70, y, 0, 0, false, 20);
    const miss = makeProjectile(x + 130, y, 0, 0, false, 20);
    assert.ok(bodyShot.x - x > r + bodyShot.r);
    game.bullets.push(bodyShot, miss);
    game.player.x = x + 70;
    game.player.y = y;

    game.update(0, makeInput());

    assert.equal(game.boss.hp, hp - bodyShot.damage);
    assert.deepEqual(game.bullets, [miss]);
    assert.equal(game.player.hp, game.player.maxHp);
  }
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

test('the boss winds up before firing the opening volley', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(1);

  game.update(1.7, makeInput());
  assert.equal(game.bullets.length, 0);
  assert.equal(game.boss.phase, 'warning');
  game.update(game.boss.cooldown, makeInput());

  const enemyShots = game.bullets.filter((b) => b.enemy);
  assert.equal(enemyShots.length, 8);
});

for (const room of [1, 3, 5, 7]) {
  test(`room ${room + 1}: both waves summon two of each role and shield the boss without stopping attacks`, () => {
    const game = new Game(seededRandom());
    game.start();
    game.loadRoom(room);
    const boss = game.boss;
    const fireAt = (target, damage = boss.maxHp) =>
      game.bullets.push(makeProjectile(target.x, target.y, 0, 0, false, damage));

    game.update(boss.cooldown, makeInput());
    assert.equal(boss.phase, 'warning');
    fireAt(boss, boss.maxHp / 3 - 1);
    game.update(0, makeInput());
    assert.equal(boss.hp, boss.maxHp * 2 / 3 + 1);
    assert.equal(game.enemies.length, 0);

    for (const threshold of [boss.maxHp * 2 / 3, boss.maxHp / 3]) {
      const currentAttack = boss.attack;
      fireAt(boss);
      fireAt(boss); // excess damage and additional hits cannot skip the wave
      game.update(0, makeInput());
      assert.equal(boss.hp, threshold);
      assert.equal(boss.attack, currentAttack);
      assert.deepEqual(game.enemies.map(enemy => enemy.kind).sort(),
        ['assassin', 'assassin', 'chaser', 'chaser', 'mage', 'mage']);
      for (const [index, enemy] of game.enemies.entries()) {
        assert.equal(enemy.season, boss.season);
        assert.equal(blocked(enemy.x, enemy.y, enemy.r, game.blocks), false);
        assert.ok(Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y) >= 230);
        assert.ok(Math.hypot(enemy.x - boss.x, enemy.y - boss.y) > enemy.r + boss.r);
        for (const other of game.enemies.slice(0, index)) {
          assert.ok(Math.hypot(enemy.x - other.x, enemy.y - other.y) > enemy.r + other.r);
        }
      }

      for (const enemy of game.enemies.slice(0, -1)) fireAt(enemy);
      fireAt(boss);
      game.update(0, makeInput());
      assert.equal(game.enemies.length, 1);
      assert.equal(boss.hp, threshold);
      assert.equal(game.cleared, false);
      assert.ok(game.bullets.every(bullet => bullet.enemy));

      if (threshold === boss.maxHp * 2 / 3) {
        game.update(boss.cooldown, makeInput());
        if (room === 5) {
          assert.equal(boss.phase, 'charging');
          const beforeCharge = boss.x;
          game.update(0.05, makeInput());
          assert.ok(boss.x < beforeCharge);
        } else {
          assert.ok(game.bullets.some(bullet => bullet.enemy));
        }
        assert.equal(game.enemies.length, 1);
        assert.equal(boss.hp, threshold);
      }

      fireAt(game.enemies[0]);
      fireAt(boss, 1);
      game.update(0, makeInput());
      assert.equal(game.enemies.length, 0);
      assert.equal(boss.hp, threshold - 1);
    }

    fireAt(boss);
    game.update(0, makeInput());
    assert.equal(boss.hp, 0);
    assert.equal(game.enemies.length, 0);
    assert.equal(game.cleared, true);
    assert.ok(game.bossDeath); // death motion starts on the killing hit
    game.update(1, makeInput()); // let the death motion finish
    assert.equal(game.bossDeath, null);
    assert.equal(game.state, 'playing');
    if (room === 7) {
      // The winter boss kill ignites the final record; victory comes
      // only after reading it (#56/#68).
      const log = ROOM_LAYOUTS[7].log;
      game.player.x = log.x;
      game.player.y = log.y;
      game.interact();
      assert.equal(game.state, 'log');
      game.closeLog(); // winter letter -> final letter (#56)
      game.closeLog();
      assert.equal(game.state, 'ending');
      game.update(10, makeInput());
      assert.equal(game.state, 'victory');
    }
  });
}

test('an enemy bullet hurts the player', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = []; // no chasers to interfere
  game.bullets.push(makeProjectile(game.player.x, game.player.y, 0, 0, true, 14));

  game.update(0.016, makeInput());

  assert.equal(game.player.hp, 86);
  assert.equal(game.bullets.length, 0);
});

test('the winter boss defeat ignites the final record, and reading it wins the run', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.player.x = 900;
  game.player.y = 270;
  game.update(0, makeInput());
  assert.equal(game.state, 'playing');
  game.boss.hp = 20;
  game.boss.nextSummon = 2;
  game.bullets.push(makeProjectile(game.boss.x, game.boss.y, 0, 0, false, 20));
  game.update(0.016, makeInput());
  game.update(0, makeInput());
  assert.ok(game.bossDeath);
  assert.equal(game.cleared, true);
  assert.equal(game.state, 'playing'); // no instant victory (#56/#68)
  game.update(1, makeInput());
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.state, 'log');
  game.closeLog(); // winter letter -> final letter (#56)
  game.closeLog();
  assert.equal(game.state, 'ending');
  game.update(10, makeInput());
  assert.equal(game.state, 'victory');
});

test('closing the winter letter opens the final letter, and closing that starts the ending', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.boss.hp = 0;
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact(); // E opens the winter letter
  assert.equal(game.openLog, log.id);
  const foundBefore = [...game.logsFound];

  game.interact(); // E closes it, and the final letter opens in its place
  assert.equal(game.state, 'log');
  assert.equal(game.openLog, FINAL_LETTER_ID);
  assert.deepEqual(game.logsFound, foundBefore); // the final letter is not a room record

  game.update(1, makeInput());
  assert.equal(game.state, 'log'); // the room stays paused while it is open

  game.interact(); // E closes the final letter
  assert.equal(game.openLog, null);
  assert.equal(game.state, 'ending');
  assert.equal(game.endingT, 0);
});

test('records in other rooms never lead to the final letter', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[0].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  game.closeLog();
  assert.equal(game.openLog, null);
  assert.equal(game.state, 'playing');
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

test('a record cannot be read before the room is cleared', () => {
  const game = new Game(seededRandom());
  game.start();
  const log = ROOM_LAYOUTS[0].log;
  game.player.x = log.x;
  game.player.y = log.y;
  assert.equal(game.cleared, false);
  assert.equal(game.readableLog(), null); // dormant until the room is cleared
  game.interact();
  assert.equal(game.state, 'playing');
  assert.deepEqual(game.logsFound, []);
  game.enemies = [];
  game.update(0, makeInput());
  assert.equal(game.cleared, true);
  assert.equal(game.readableLog().id, log.id);
  game.interact();
  assert.equal(game.state, 'log');
});

test('holding R through the ending neither skips the credits nor restarts', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7);
  game.boss.hp = 0;
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.state, 'log');
  const heldR = makeInput({ keys: new Set(['KeyR']) });
  game.update(0.016, heldR); // R already down before the ending starts
  game.closeLog(); // winter letter -> final letter (#56)
  game.closeLog();
  assert.equal(game.state, 'ending');
  game.update(0.016, heldR);
  assert.equal(game.state, 'ending'); // held R does not skip
  game.update(0.016, heldR);
  assert.equal(game.state, 'ending');
  game.update(0.016, makeInput()); // release R
  game.update(0.016, heldR); // fresh press skips to the credits' end
  assert.equal(game.state, 'victory');
  game.update(0.016, heldR);
  assert.equal(game.state, 'victory'); // still holding: no restart
  assert.equal(game.roomIndex, 7);
  game.update(0.016, makeInput()); // release R
  game.update(0.016, heldR); // fresh press restarts the run
  assert.equal(game.state, 'playing');
  assert.equal(game.roomIndex, 0);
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
  game.closeLog(); // winter letter -> final letter (#56)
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
  assert.equal(game.message, 'Game Over ? press R to restart');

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

test('Blink is locked until Sua reads the first record', () => {
  const game = new Game(seededRandom());
  game.start();
  const shift = makeInput({ keys: new Set(['ShiftLeft']) });
  const { x, y } = game.player;

  assert.equal(game.player.blinkUnlocked, false);
  game.update(1 / 60, shift);
  assert.deepEqual([game.player.x, game.player.y], [x, y]);

  standOnFirstRecord(game);
  assert.equal(game.player.blinkUnlocked, false);
  game.interact();
  assert.equal(game.openLog, 1);
  assert.equal(game.player.blinkUnlocked, true);

  game.closeLog();
  game.update(1 / 60, makeInput());
  game.update(1 / 60, shift);
  assert.equal(game.player.blinkCooldown, 3);
  assert.ok(game.player.blinkEffect);
});

test('room entry resets the Blink cooldown and preserves the unlock', () => {
  const game = new Game(seededRandom());
  game.start();
  standOnFirstRecord(game);
  game.interact();
  game.closeLog();
  game.update(1 / 60, makeInput({ keys: new Set(['ShiftLeft']) }));
  assert.equal(game.player.blinkCooldown, 3);

  game.loadRoom(1);

  assert.equal(game.player.blinkCooldown, 0);
  assert.equal(game.player.blinkUnlocked, true);
});

test('the second record unlocks Mana Shield and room entry refills it', () => {
  const game = new Game(seededRandom());
  game.start();
  standOnFirstRecord(game);
  game.interact();
  assert.equal(game.player.shieldUnlocked, false);
  game.closeLog();

  game.loadRoom(2);
  game.enemies = [];
  game.update(0, makeInput());
  const log = ROOM_LAYOUTS[2].log;
  Object.assign(game.player, { x: log.x, y: log.y });
  game.interact();
  assert.equal(game.player.shieldUnlocked, true);
  assert.equal(game.player.shield, 30);
  game.closeLog();

  game.hurtPlayer(10);
  assert.equal(game.player.shield, 20);
  assert.equal(game.player.hp, 100);
  game.hurtPlayer(25);
  assert.equal(game.player.shield, 0);
  assert.equal(game.player.hp, 95);

  game.loadRoom(3);
  assert.equal(game.player.shield, 30);
  assert.equal(game.player.shieldDelay, 0);
  assert.equal(game.player.hp, 95);

  game.start();
  assert.equal(game.player.shieldUnlocked, false);
  assert.equal(game.player.shield, 0);
});

test('Mana Shield waits four seconds after the latest hit and caps recharge', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  Object.assign(game.player, { shieldUnlocked: true, shield: 30 });

  game.hurtPlayer(20);
  game.update(2, makeInput());
  assert.equal(game.player.shield, 10);

  game.hurtPlayer(5);
  game.update(3, makeInput());
  assert.equal(game.player.shield, 5);
  game.update(1.5, makeInput());
  assert.equal(game.player.shieldDelay, 0);
  assert.equal(game.player.shield, 11);
  game.update(2, makeInput());
  assert.equal(game.player.shield, 30);
});

test('beam firing flag tracks the ray so the firing loop stops when the beam ends', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.player.beam.unlocked = true;
  const held = makeInput({ beamHeld: true });

  game.update(0.7, held); // past the 0.65 s charge: firing
  assert.equal(game._beamFiring, true);

  game.update(2, held); // beam runs its full duration and ends
  assert.equal(game.player.beam.cast, null);
  game.update(0.016, held); // next frame sees no ray and stops the loop
  assert.equal(game._beamFiring, false);

  game.player.beam.cooldown = 0;
  game.update(0.016, makeInput()); // release clears the held edge
  game.update(0.7, held);
  assert.equal(game._beamFiring, true);
  game.update(0.016, makeInput()); // early release ends firing
  assert.equal(game._beamFiring, false);
});
