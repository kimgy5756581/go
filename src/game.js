// Game state and per-frame updates (Member 4).
// No DOM access here, so everything in this file can be tested with node --test.
//
// Eight rooms: one mob zone and one boss room per season.
// The winter boss room is the finale (#31); the separate Tree of Seasons
// encounter (#18 / #29) is outside the eight-room plan.
// Each room loads its own music track; M toggles music in main.js.
import { createPlayer, updatePlayer } from './player.js';
import { updateProjectile } from './projectile.js';
import { enemyContact, enemyProjectileHit } from './enemy.js';
import { BOSS_DEATH_SECONDS, createRoomBoss, createRoomEnemy, damageRoomBoss, updateRoomBoss, updateRoomEnemy } from './season-combat.js';
import { ROOM_LAYOUTS, roomBlocks, spawnPosition } from './rooms.js';
import { applyItem } from './items.js';
import { playMusic } from './music.js';
import { playSfx } from './sfx.js';

export const WIDTH = 960;
export const HEIGHT = 540;
export const CONTACT_DAMAGE = 10;
export const HIT_INVINCIBLE = 0.85;
export const SCORE_CHASER = 100;
export const SCORE_BOSS = 1000;
export const READ_DISTANCE = 40; // how close Sua must be to read a teacher's record (#8)
export const ENDING_FADE_SECONDS = 2.5; // white fade after the final record (#56)
export const ENDING_TOTAL_SECONDS = 9; // fade + credits, then the victory state
const LAST_ROOM_INDEX = ROOM_LAYOUTS.length - 1;

export class Game {
  // random: a function returning [0, 1). Tests pass a fixed one so spawns
  // are deterministic; the game uses Math.random by default.
  constructor(random = Math.random) {
    this.random = random;
    this.state = 'title'; // 'title' | 'playing' | 'log' | 'ending' | 'over' | 'victory'
    this.seconds = 0;
    this.reset();
  }

  // A fresh run: new player, first room, score back to 0.
  reset() {
    this.player = createPlayer();
    this.bullets = [];
    this.score = 0;
    this.over = false;
    this.cleared = false;
    this.message = '';
    this.logsFound = []; // ids of the teacher's records read in this run (#8)
    this.openLog = null; // id of the record on screen, or null
    this.bossDeath = null; // boss death animation state {x, y, r, season, t}, or null
    this.exitHint = false; // true while touching the exit with an unread record
    this.endingT = null; // seconds into the ending sequence (#56), or null
    this.blinkToast = 0; // seconds left on the Blink unlock banner
    this.loadRoom(0);
  }

  // Set up one room: walls, enemies, items, and the boss in its boss room.
  // The player keeps HP and upgrades across rooms; only the position resets.
  loadRoom(index) {
    const layout = ROOM_LAYOUTS[index];
    this.roomIndex = index;
    playMusic(layout.musicId);
    this.blocks = roomBlocks(index);
    this.player.x = layout.spawn.x;
    this.player.y = layout.spawn.y;
    this.enemies = [];
    for (let i = 0; i < layout.enemyCount; i++) {
      const pos = spawnPosition(this.random, this.player, this.blocks);
      if (pos) this.enemies.push(createRoomEnemy(layout.season, i, pos.x, pos.y, index));
    }
    this.items = layout.itemSpots.map((spot) => ({ ...spot, taken: false }));
    this.lastPickup = null;
    this.boss = layout.enemyCount === 0 ? createRoomBoss(layout.season) : null;
    this.bullets = [];
    this.cleared = false;
    this.bossDeath = null;
    this.exitHint = false;
    this.endingT = null;
    this.blinkToast = 0;
  }

  start() {
    this.reset();
    this.state = 'playing';
  }

  // The unread record within READ_DISTANCE of Sua, or null (#8).
  readableLog() {
    if (this.state !== 'playing') return null;
    if (!this.cleared) return null; // records wake only after the room is cleared (#56/#57)
    const log = ROOM_LAYOUTS[this.roomIndex].log;
    if (!log || this.logsFound.includes(log.id)) return null;
    const distance = Math.hypot(log.x - this.player.x, log.y - this.player.y);
    return distance <= READ_DISTANCE ? log : null;
  }

  // The current room's record if it exists and is still unread, else null.
  unreadRecord() {
    const log = ROOM_LAYOUTS[this.roomIndex].log;
    return log && !this.logsFound.includes(log.id) ? log : null;
  }

  // E key: open a nearby unread record, or close the one on screen (#8).
  // While a record is open the state is 'log', so update() pauses the room.
  interact() {
    if (this.state === 'log') {
      this.closeLog();
      return;
    }
    const log = this.readableLog();
    if (!log) return;
    this.logsFound.push(log.id);
    playSfx('record');
    if (this.logsFound.length === 1 && !this.player.blinkUnlocked) {
      // The first memory fragment teaches Blink (#61).
      this.player.blinkUnlocked = true;
      this.abilityBanner = 'New ability: Blink — press Shift to dash through danger (3s cooldown)';
      this.blinkToast = 7;
      playSfx('blinkUnlock');
    }
    if (this.logsFound.length === 2 && !this.player.shieldUnlocked) {
      // The second memory fragment grants the Mana Shield.
      this.player.shieldUnlocked = true;
      this.player.shield = this.player.shieldMax;
      this.abilityBanner = 'New ability: Mana Shield — absorbs damage and recharges';
      this.blinkToast = 7;
      playSfx('blinkUnlock');
    }
    if (this.logsFound.length === 3 && !this.player.paralyzeUnlocked) {
      // The third memory fragment grants Paralysis shots.
      this.player.paralyzeUnlocked = true;
      this.abilityBanner = 'New ability: Paralysis — every 4th shot stuns enemies';
      this.blinkToast = 7;
      playSfx('blinkUnlock');
    }
    this.openLog = log.id;
    this.state = 'log';
  }

  closeLog() {
    if (this.state !== 'log') return;
    const layout = ROOM_LAYOUTS[this.roomIndex];
    const wasFinal = layout.log?.final && this.openLog === layout.log.id;
    this.openLog = null;
    if (wasFinal) {
      // The winter record is the ending trigger (#56): closing the final
      // letter starts the white fade into the credits.
      this.state = 'ending';
      this.endingT = 0;
      playSfx('ending');
    } else {
      this.state = 'playing';
    }
  }

  // input is the object main.js fills: { keys, aim, firing } (#5)
  update(dt, input) {
    // After game over or victory, R starts a fresh run.
    if (this.state === 'over' || this.state === 'victory') {
      if (input.keys.has('KeyR')) this.start();
      return;
    }
    // The ending sequence (#56): fade to white, roll the credits, then
    // settle into the victory state. R skips ahead to the credits' end.
    if (this.state === 'ending') {
      this.endingT += dt;
      if (input.keys.has('KeyR')) this.endingT = Math.max(this.endingT, ENDING_TOTAL_SECONDS);
      if (this.endingT >= ENDING_TOTAL_SECONDS) {
        this.state = 'victory';
        this.message = 'The seasons return! Press R to play again';
      }
      return;
    }
    // Nothing moves on the title screen or while a record is open ('log').
    if (this.state !== 'playing') return;
    this.seconds += dt;
    if (this.blinkToast > 0) this.blinkToast = Math.max(0, this.blinkToast - dt);

    // 0. Boss death animation clock; the effect clears itself when done.
    if (this.bossDeath) {
      this.bossDeath.t += dt;
      if (this.bossDeath.t >= BOSS_DEATH_SECONDS) this.bossDeath = null;
    }

    // 1. Player move + shoot. updatePlayer returns a new bullet or null.
    const shot = updatePlayer(this.player, input, this.blocks, dt);
    if (shot) { this.bullets.push(shot); playSfx('shoot'); }
    if (this.player.blinkFx) { this.player.blinkFx = false; playSfx('blink'); }

    // 2. Bullets move; drop the ones that expire or leave the screen.
    for (const bullet of this.bullets) updateProjectile(bullet, dt, this.blocks);
    this.bullets = this.bullets.filter(isAlive);

    // 3. The boss fires its volley; the shots join the same bullet list.
    if (this.boss && this.boss.paralyzeT > 0) {
      this.boss.paralyzeT -= dt; // paralyzed: no patterns this frame
    } else if (this.boss) {
      const volley = updateRoomBoss(this.boss, this.player, this.blocks, dt);
      for (const shot of volley) this.bullets.push(shot);
    }

    // 4. Player bullets hit enemies and the boss.
    for (const bullet of this.bullets) {
      if (bullet.enemy) continue;
      for (const enemy of this.enemies) {
        if (enemy.hp > 0 && hits(bullet, enemy)) {
          enemy.hp -= bullet.damage;
          enemy.flash = 0.15;
          playSfx(enemy.hp <= 0 ? 'enemyDie' : 'enemyHit');
          if (bullet.paralyze && enemy.hp > 0) { enemy.paralyzeT = 1.5; playSfx('paralyze'); }
          bullet.life = 0;
          if (enemy.hp <= 0) this.score += SCORE_CHASER;
          break;
        }
      }
      if (bullet.life > 0 && this.boss && this.boss.hp > 0 && hits(bullet, this.boss)) {
        this.enemies.push(...damageRoomBoss(this.boss, bullet.damage, this.player, this.blocks, this.roomIndex));
        playSfx(this.boss.hp <= 0 ? 'bossDie' : 'bossHit');
        if (bullet.paralyze && this.boss.hp > 0) { this.boss.paralyzeT = 0.7; playSfx('paralyze'); }
        bullet.life = 0;
        if (this.boss.hp <= 0) {
          this.score += SCORE_BOSS;
          this.bossDeath = { x: this.boss.x, y: this.boss.y, r: this.boss.r, season: this.boss.season, t: 0 };
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // 5. Update enemies and collect their shots; contact can also hurt the player.
    for (const enemy of this.enemies) {
      if (enemy.paralyzeT > 0) { enemy.paralyzeT -= dt; continue; } // paralyzed: frozen
      this.bullets.push(...updateRoomEnemy(enemy, this.player, this.blocks, dt));
    }
    if (this.player.invincible <= 0) {
      for (const enemy of this.enemies) {
        if (!(enemy.paralyzeT > 0) && enemyContact(enemy, this.player)) {
          this.hurtPlayer(enemy.profile?.damage ?? CONTACT_DAMAGE);
          break;
        }
      }
      if (this.player.invincible <= 0 && this.boss && this.boss.hp > 0 &&
          !(this.boss.paralyzeT > 0) && hits(this.boss, this.player)) {
        this.hurtPlayer(this.boss.profile?.damage ?? CONTACT_DAMAGE);
      }
    }

    // 6. Enemy bullets hit the player.
    if (this.player.invincible <= 0) {
      for (const bullet of this.bullets) {
        if (enemyProjectileHit(bullet, this.player)) {
          this.hurtPlayer(bullet.damage);
          bullet.life = 0;
          break;
        }
      }
      this.bullets = this.bullets.filter((b) => b.life > 0);
    }

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state = 'over';
      this.over = true;
      this.message = 'Game Over ? press R to restart';
      return;
    }

    // 7. Item pickups (fixed spots from rooms.js).
    for (const item of this.items) {
      if (item.taken) continue;
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) <= this.player.r + 10) {
        if (applyItem(this.player, item.id)) {
          item.taken = true;
          playSfx('pickup');
          this.lastPickup = { id: item.id, at: this.seconds };
        }
      }
    }

    // 8. Room cleared: no enemies left and the boss (if any) defeated.
    if (!this.cleared && this.enemies.length === 0 && (!this.boss || this.boss.hp <= 0)) {
      this.cleared = true;
      playSfx('roomClear');
    }

    // The last room has no exit and no instant victory: defeating the
    // winter boss ignites the final record, and reading it starts the
    // ending sequence (#56, see closeLog).
    // The exit is enabled after the encounter is cleared. A room with a
    // teacher's record also requires reading it first (#8): the letters
    // are the story, so the exit stays shut until the record is read.
    this.exitHint = false;
    if (this.cleared) {
      const exit = ROOM_LAYOUTS[this.roomIndex].exit;
      if (exit && touchesExit(this.player, exit)) {
        if (this.unreadRecord()) {
          this.exitHint = true;
        } else if (this.roomIndex === LAST_ROOM_INDEX) {
          this.state = 'ending';
          this.endingT = 0;
          return;
        } else {
          this.loadRoom(this.roomIndex + 1);
        }
      }
    }
  }

  hurtPlayer(damage) {
    // Mana Shield (2nd record) absorbs damage before HP.
    let rest = damage;
    if (this.player.shieldUnlocked && this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, rest);
      this.player.shield -= absorbed;
      rest -= absorbed;
      playSfx('shieldHit');
    }
    if (rest > 0) playSfx('playerHurt');
    this.player.shieldDelay = 4;
    this.player.hp -= rest;
    this.player.invincible = HIT_INVINCIBLE;
  }
}

// A bullet stays while it has life left and is still on screen.
function isAlive(bullet) {
  return (
    bullet.life > 0 &&
    bullet.x > -bullet.r && bullet.x < WIDTH + bullet.r &&
    bullet.y > -bullet.r && bullet.y < HEIGHT + bullet.r
  );
}

// Two circles overlap (a bullet and an enemy, or the boss and the player).
function hits(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r;
}

// The player stands inside the exit rectangle.
function touchesExit(player, exit) {
  return (
    player.x + player.r > exit.x &&
    player.x - player.r < exit.x + exit.w &&
    player.y + player.r > exit.y &&
    player.y - player.r < exit.y + exit.h
  );
}
