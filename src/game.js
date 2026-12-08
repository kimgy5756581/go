// Game state and per-frame updates (Member 4).
// No DOM access here, so everything in this file can be tested with node --test.
//
// Eight rooms: one mob zone and one boss room per season.
// The winter boss room is the finale (#31); the separate Tree of Seasons
// encounter (#18 / #29) is outside the eight-room plan.
// Each room loads its own music track; M toggles music in main.js.
import { beamDamage, endBeam, positionBeam, touchesBeam, updateBeam } from './arcane-beam.js';
import { createPlayer, SHIELD_RECHARGE_DELAY, updatePlayer } from './player.js';
import { updateProjectile } from './projectile.js';
import { enemyContact, enemyProjectileHit } from './enemy.js';
import { BOSS_DEATH_SECONDS, createRoomBoss, createRoomEnemy, damageRoomBoss, playerShotHitsBoss, updateRoomBoss, updateRoomEnemy } from './season-combat.js';
import { ROOM_LAYOUTS, roomBlocks, spawnPosition } from './rooms.js';
import { applyItem } from './items.js';
import { playMusic } from './music.js';
import { FINAL_LETTER_ID } from './story.js';
import { takeBossAreaDamage } from './boss-area-attacks.js';
import { playSfx, startBeamSfx, stopBeamSfx } from './sfx.js';

export const WIDTH = 960;
export const HEIGHT = 540;
export const CONTACT_DAMAGE = 10;
export const HIT_INVINCIBLE = 0.85;
export const SCORE_CHASER = 100;
export const SCORE_BOSS = 1000;
export const READ_DISTANCE = 40; // how close Sua must be to read a teacher's record (#8)
const LAST_ROOM_INDEX = ROOM_LAYOUTS.length - 1;

export const ENDING_FADE_SECONDS = 2.5; // white fade after the final record (#56)
export const ENDING_TOTAL_SECONDS = 9; // fade + credits, then the victory state

export class Game {
  // random: a function returning [0, 1). Tests pass a fixed one so spawns
  // are deterministic; the game uses Math.random by default.
  constructor(random = Math.random) {
    this.random = random;
    this.state = 'title'; // 'title' | 'playing' | 'log' | 'ending' | 'over' | 'victory'
    this.seconds = 0;
    this.prevR = false; // R held last frame; R acts on fresh presses only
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
    this.exitHint = false; // true while the exit is shut by an unread record
    this.endingT = null; // seconds into the ending sequence (#56), or null
    this.bossDeath = null;
    this.loadRoom(0);
  }

  // Set up one room: walls, enemies, items, and the boss in its boss room.
  // The player keeps HP and upgrades across rooms; the Mana Shield refills on entry.
  loadRoom(index) {
    const layout = ROOM_LAYOUTS[index];
    this.roomIndex = index;
    playMusic(layout.musicId);
    this.blocks = roomBlocks(index);
    this.player.x = layout.spawn.x;
    this.player.y = layout.spawn.y;
    this.player.blinkCooldown = 0;
    endBeam(this.player.beam);
    stopBeamSfx();
    this._beamFiring = false;
    this.player.beam.cooldown = 0;
    if (this.player.shieldUnlocked) {
      this.player.shield = this.player.shieldMax;
      this.player.shieldDelay = 0;
    }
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
  }

  start() {
    this.reset();
    this.state = 'playing';
  }

  // The unread record within READ_DISTANCE of Sua, or null (#8).
  readableLog() {
    if (this.state !== 'playing') return null;
    if (!this.cleared || this.bossDeath) return null;
    const log = ROOM_LAYOUTS[this.roomIndex].log;
    if (!log || this.logsFound.includes(log.id)) return null;
    const distance = Math.hypot(log.x - this.player.x, log.y - this.player.y);
    return distance <= READ_DISTANCE ? log : null;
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
    playSfx('record'); // record opens -> chime
    if (this.roomIndex === LAST_ROOM_INDEX) playMusic('ending'); // credits theme starts the moment the last record is opened
    // Reading the first record grants Blink for the rest of this run.
    if (log.id === 1) {
      this.player.blinkUnlocked = true;
      playSfx('blinkUnlock'); // first record -> Blink unlock jingle
    }
    if (this.logsFound.length === 2) {
      this.player.shieldUnlocked = true;
      this.player.shield = this.player.shieldMax;
    }
    // The third teacher's record grants the final ability for this run.
    if (log.id === 3) this.player.beam.unlocked = true;
    this.openLog = log.id;
    this.state = 'log';
  }

  // The current room's record if it is still unread, else null.
  unreadRecord() {
    const log = ROOM_LAYOUTS[this.roomIndex].log;
    if (!log || this.logsFound.includes(log.id)) return null;
    return log;
  }

  // Closing a record (#8). In the winter boss room the record is the ending
  // trigger (#56): closing the winter letter opens Teacher Maven's final
  // letter, and closing that starts the white fade into the credits.
  closeLog() {
    if (this.state !== 'log') return;
    const layout = ROOM_LAYOUTS[this.roomIndex];
    const wasWinter = this.roomIndex === LAST_ROOM_INDEX && layout.log && this.openLog === layout.log.id;
    if (wasWinter) {
      this.openLog = FINAL_LETTER_ID; // stays in 'log'; not counted in logsFound
      return;
    }
    const wasFinalLetter = this.openLog === FINAL_LETTER_ID;
    this.openLog = null;
    if (wasFinalLetter) this.startEnding();
    else this.state = 'playing';
  }

  // The ending sequence (#56): fade to white, then the credits, then victory.
  startEnding() {
    this.state = 'ending';
    this.endingT = 0;
    playSfx('ending'); // ending starts -> chord
  }

  // input is the object main.js fills: { keys, aim, firing } (#5)
  update(dt, input) {
    // R acts on a fresh press only. A held R must not skip the ending
    // credits and then restart the run from the victory screen.
    const rDown = input.keys.has('KeyR');
    const rPressed = rDown && !this.prevR;
    this.prevR = rDown;
    // After game over or victory, R starts a fresh run.
    if (this.state === 'over' || this.state === 'victory') {
      if (rPressed) this.start();
      return;
    }
    // Nothing moves on the title screen or while a record is open ('log').
    // The ending sequence (#56): fade to white, roll the credits, then
    // settle into the victory state. R skips ahead to the credits' end.
    if (this.state === 'ending') {
      this.endingT += dt;
      if (rPressed) this.endingT = Math.max(this.endingT, ENDING_TOTAL_SECONDS);
      if (this.endingT >= ENDING_TOTAL_SECONDS) {
        this.state = 'victory';
        this.message = 'The seasons return! Press R to play again';
      }
      return;
    }
    if (this.state !== 'playing') return;
    this.seconds += dt;

    // 0a. Advance the boss death motion clock.
    if (this.bossDeath) {
      this.bossDeath.t += dt;
      if (this.bossDeath.t >= BOSS_DEATH_SECONDS) this.bossDeath = null;
    }

    // 1. Player move + shoot. updatePlayer returns a new bullet or null.
    const wasCast = Boolean(this.player.beam.cast);
    const wasCooldown = this.player.beam.cooldown;
    const ray = updateBeam(this.player, input, dt);
    if (!wasCast && this.player.beam.cast) playSfx('beamCharge');
    // cast.firing does not exist; the ray carries the firing flag, and the
    // cast is already null on the frame after a full-duration beam ends,
    // so track the previous frame's firing state on the game.
    const firingNow = Boolean(ray?.firing);
    if (firingNow && !this._beamFiring) startBeamSfx();
    if (!firingNow && this._beamFiring) stopBeamSfx();
    this._beamFiring = firingNow;
    if (wasCooldown > 0 && this.player.beam.cooldown === 0 && !this.player.beam.cast) playSfx('beamReady');
    const hadBlinkEffect = !!this.player.blinkEffect;
    const shot = updatePlayer(this.player, input, this.blocks, dt, {
      casting: Boolean(ray),
      lockMovement: Boolean(ray?.firing),
    });
    // Resolve walking or Blink first so the beam starts from the new position.
    if (ray) positionBeam(this.player, ray);
    if (!hadBlinkEffect && this.player.blinkEffect) playSfx('blink'); // Blink dash -> whoosh
    if (shot) { this.bullets.push(shot); playSfx('shoot'); }

    // 2. Bullets move; drop the ones that expire or leave the screen.
    for (const bullet of this.bullets) updateProjectile(bullet, dt, this.blocks);
    this.bullets = this.bullets.filter(isAlive);

    // 3. The boss fires its volley; the shots join the same bullet list.
    if (this.boss) {
      const volley = updateRoomBoss(this.boss, this.player, this.blocks, dt, this.random);
      for (const shot of volley) this.bullets.push(shot);
    }

    // 4. Player bullets hit enemies and the boss.
    for (const bullet of this.bullets) {
      if (bullet.enemy) continue;
      for (const enemy of this.enemies) {
        if (enemy.hp > 0 && hits(bullet, enemy)) {
          enemy.hp -= bullet.damage;
          enemy.flash = 0.15;
          bullet.life = 0;
          if (enemy.hp <= 0) this.score += SCORE_CHASER;
          playSfx(enemy.hp <= 0 ? 'enemyDie' : 'enemyHit');
          break;
        }
      }
      if (bullet.life > 0 && this.boss && this.boss.hp > 0 && playerShotHitsBoss(bullet, this.boss)) {
        const bossHpBefore = this.boss.hp;
        this.damageBoss(bullet.damage);
        playSfx(this.boss.hp <= 0 ? 'bossDie' : this.boss.hp < bossHpBefore ? 'bossHit' : 'bossBlocked');
        bullet.life = 0;
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    if (ray?.firing) {
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0) continue;
        const damage = beamDamage(ray, enemy);
        if (!damage) continue;
        enemy.hp -= damage;
        enemy.flash = 0.15;
        if (enemy.hp <= 0) this.score += SCORE_CHASER;
      }
      if (this.boss?.hp > 0) {
        const damage = beamDamage(ray, this.boss);
        if (damage) this.damageBoss(damage);
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // 5. Update enemies and collect their shots; contact can also hurt the player.
    for (const enemy of this.enemies) {
      this.bullets.push(...updateRoomEnemy(enemy, this.player, this.blocks, dt));
    }
    if (this.player.invincible <= 0) {
      for (const enemy of this.enemies) {
        if (enemyContact(enemy, this.player)) {
          this.hurtPlayer(enemy.profile?.damage ?? CONTACT_DAMAGE);
          break;
        }
      }
      if (this.player.invincible <= 0 && this.boss && this.boss.hp > 0 &&
          hits(this.boss, this.player)) {
        this.hurtPlayer(this.boss.profile?.damage ?? CONTACT_DAMAGE);
      }
    }

    if (ray?.firing) {
      // Clear hostile shots after enemies fire and before the player takes projectile damage.
      this.bullets = this.bullets.filter((bullet) => !bullet.enemy || !touchesBeam(ray, bullet));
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

    const areaDamage = takeBossAreaDamage(this.boss, this.player);
    if (areaDamage > 0) this.hurtPlayer(areaDamage);

    if (this.player.hp <= 0) {
      this.player.hp = 0;
      endBeam(this.player.beam);
      stopBeamSfx();
      this._beamFiring = false;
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

    // The last room has no instant victory: defeating the winter boss
    // ignites the final record; reading it and the final letter starts
    // the ending sequence (#56, see closeLog).
    // The exit opens after the encounter is cleared AND the room's
    // record has been read; an unread record keeps it shut.
    if (this.cleared && !this.bossDeath) {
      const exit = ROOM_LAYOUTS[this.roomIndex].exit;
      if (exit && touchesExit(this.player, exit)) {
        if (this.unreadRecord()) {
          this.exitHint = true;
          return;
        }
        this.exitHint = false;
        if (this.roomIndex === LAST_ROOM_INDEX) {
          this.startEnding();
          return;
        }
        this.loadRoom(this.roomIndex + 1);
      } else {
        this.exitHint = false;
      }
    }
  }

  damageBoss(damage) {
    this.enemies.push(...damageRoomBoss(this.boss, damage, this.player, this.blocks, this.roomIndex));
    if (this.boss.hp <= 0) {
      this.score += SCORE_BOSS;
      if (!this.bossDeath) {
        this.bossDeath = { x: this.boss.x, y: this.boss.y, r: this.boss.r, season: this.boss.season, profile: this.boss.profile ?? null, t: 0 };
      }
    }
  }

  hurtPlayer(damage) {
    let absorbed = 0;
    if (this.player.shieldUnlocked && damage > 0) {
      absorbed = Math.min(this.player.shield, damage);
      this.player.shield -= absorbed;
      this.player.shieldDelay = SHIELD_RECHARGE_DELAY;
      damage -= absorbed;
    }
    if (damage > 0) playSfx('playerHurt');
    else if (absorbed > 0) playSfx('shieldHit');
    this.player.hp -= damage;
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
