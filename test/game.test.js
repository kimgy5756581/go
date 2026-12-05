import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { blocked } from '../src/logic.js';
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

test('blink is locked until the first record is read, which teaches it', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.update(0, makeInput());
  const x0 = game.player.x;
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  assert.ok(game.player.x - x0 < 20); // walked, no blink yet
  const log = ROOM_LAYOUTS[0].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  assert.equal(game.player.blinkUnlocked, true);
  assert.ok(game.blinkToast > 0);
  game.closeLog();
  game.blocks = [];
  game.player.x = 200;
  game.player.y = 270;
  game.update(0.016, makeInput()); // release Shift so the next press edges
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  assert.ok(game.player.x - 200 > 100); // blinked
});

test('Shift blink moves Sua about 130px in the direction she faces', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.blocks = []; // clear lane: this test is about the dash, not obstacles
  game.player.x = 300;
  game.player.y = 270;
  // Moving left sets the sprite facing left; aiming right does not
  // change it, so the blink goes left (sprite facing, not aim).
  game.update(0.016, makeInput({ keys: new Set(['KeyA']), aim: { x: 600, y: 270 } }));
  const facedX = game.player.x;
  game.update(0.016, makeInput({ keys: new Set(['ShiftLeft']), aim: { x: 600, y: 270 } }));
  assert.ok(Math.abs(game.player.x - (facedX - 130)) < 12);
  assert.ok(game.player.blinkCooldown > 2.9);
});

test('blink crosses a thin obstacle but stops in front of a thick one', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.player.x = 300;
  game.player.y = 270;
  game.blocks = [{ x: 360, y: 240, w: 20, h: 60 }]; // 20px wall: crossable
  game.update(0.016, makeInput({ keys: new Set(['KeyD']) })); // sprite faces right
  game.player.x = 300;
  game.update(0.016, makeInput({ keys: new Set(['ShiftLeft']) }));
  assert.ok(game.player.x > 392); // landed past the wall (360+20+12)
  game.player.blinkCooldown = 0;
  game.player.x = 300;
  game.blocks = [{ x: 360, y: 240, w: 120, h: 60 }]; // 120px wall: not crossable
  game.update(0.016, makeInput()); // release Shift
  game.update(0.016, makeInput({ keys: new Set(['ShiftLeft']) }));
  assert.ok(game.player.x < 360 - 12 + 1); // stopped in front, never inside
  assert.ok(game.player.x > 300);
});

test('blink stops at the end wall instead of crossing it', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.blocks = []; // clear lane: this test is about the dash, not obstacles
  game.player.x = 850;
  game.player.y = 270;
  game.update(0.016, makeInput({ keys: new Set(['KeyD']) })); // sprite faces right
  game.update(0.016, makeInput({ keys: new Set(['ShiftLeft']) }));
  assert.ok(game.player.x <= 920 - 12 + 1);
  assert.ok(game.player.x > 850);
});

test('blink does nothing during cooldown and works again after 3s', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.blocks = []; // clear lane: this test is about the dash, not obstacles
  game.player.x = 300;
  game.player.y = 270;
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  const afterFirst = game.player.x;
  game.update(0.016, makeInput({ keys: new Set(['KeyD']) }));
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  assert.ok(game.player.x - afterFirst < 20); // walked, did not blink
  game.player.blinkCooldown = 0;
  game.update(0.016, makeInput({ keys: new Set(['KeyD']) }));
  const beforeSecond = game.player.x;
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  assert.ok(game.player.x - beforeSecond > 100);
});

test('blink grants brief invincibility', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.blocks = []; // clear lane: this test is about the dash, not obstacles
  game.player.x = 300;
  game.player.y = 270;
  game.update(0.016, makeInput({ keys: new Set(['KeyD', 'ShiftLeft']) }));
  assert.ok(game.player.invincible > 0.1);
});

test('blink follows the sprite facing, not the attack pose', () => {
  const game = new Game(seededRandom());
  game.start();
  game.player.blinkUnlocked = true;
  game.enemies = [];
  game.blocks = []; // clear lane: this test is about the dash, not obstacles
  game.player.x = 480;
  game.player.y = 270;
  // Walk down so the sprite faces down, fire upward (attack pose up),
  // then blink: it still goes down, following the sprite facing only.
  game.update(0.016, makeInput({ keys: new Set(['KeyS']), aim: { x: 480, y: 100 } }));
  const facedY = game.player.y;
  game.update(0.016, makeInput({ firing: true, aim: { x: 480, y: 100 } }));
  assert.ok(game.player.attackTime > 0); // attack pose is up right now
  game.update(0.016, makeInput({ keys: new Set(['ShiftLeft']), aim: { x: 480, y: 100 } }));
  assert.ok(Math.abs(game.player.x - 480) < 2);
  assert.ok(Math.abs(game.player.y - (facedY + 130)) < 12);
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
  game.update(0.016, makeInput()); // cleared: the record wakes
  standOnFirstRecord(game);
  game.interact(); // read record 1 first (#8)
  game.closeLog();
  game.player.x = 900; // inside the exit (884-920, 230-310)
  game.player.y = 270;

  game.update(0.016, makeInput());

  assert.equal(game.roomIndex, 1); // spring boss room: no chasers, boss waits
  assert.equal(game.enemies.length, 0);
  assert.equal(game.boss.hp, 540);
  assert.equal(game.player.x, 110); // back at the next room's entrance
});

test('defeating the spring boss opens the exit to the summer mob zone', () => {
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
  game.update(0.016, makeInput());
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
    assert.ok(game.bossDeath); // death motion plays before any victory
    game.update(1, makeInput()); // let the death animation finish
    if (room === 7) {
      const log = ROOM_LAYOUTS[7].log;
      game.player.x = log.x;
      game.player.y = log.y;
      game.interact();
      game.closeLog();
      game.update(10, makeInput()); // ending fade + credits
    }
    assert.equal(game.state, room === 7 ? 'victory' : 'playing');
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
  game.cleared = true; // records wake only after the room is cleared (#56/#57)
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

test('the exit stays shut until the room record is read', () => {
  const game = new Game(seededRandom());
  game.start();
  game.enemies = [];
  game.update(0.016, makeInput()); // cleared, record 1 unread
  game.player.x = 900;
  game.player.y = 270;

  game.update(0.016, makeInput());
  assert.equal(game.roomIndex, 0); // still in room 1
  assert.equal(game.exitHint, true);

  standOnFirstRecord(game);
  game.interact();
  game.closeLog();
  game.player.x = 900;
  game.player.y = 270;
  game.update(0.016, makeInput());
  assert.equal(game.roomIndex, 1);
  assert.equal(game.exitHint, false);
});

test('killing a boss starts the death animation, and winter victory waits for it', () => {
  const game = new Game(seededRandom());
  game.start();
  game.loadRoom(7); // winter boss room
  game.boss.hp = 20;
  game.boss.nextSummon = 2;
  game.bullets.push(makeProjectile(game.boss.x, game.boss.y, 0, 0, false, 20));

  game.update(0.016, makeInput());
  assert.equal(game.boss.hp, 0);
  assert.ok(game.bossDeath); // death motion playing
  assert.equal(game.state, 'playing'); // victory waits for the animation

  game.update(1, makeInput()); // animation over; the final record is lit
  assert.equal(game.bossDeath, null);
  assert.equal(game.state, 'playing');

  const log = ROOM_LAYOUTS[7].log;
  game.player.x = log.x;
  game.player.y = log.y;
  game.interact();
  game.closeLog();
  assert.equal(game.state, 'ending');
  game.update(10, makeInput());
  assert.equal(game.state, 'victory');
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
