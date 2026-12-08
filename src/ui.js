// Start screen and HUD (Member 4).
// Reads game data and shows it. It never changes numbers itself (common rules 2.5).
import { STORY_LOGS, FINAL_LETTER_ID, storyFor } from './story.js';

export function createUI(game) {
  const titleScreen = document.querySelector('#title-screen');
  const startButton = document.querySelector('#start-button');
  const hud = document.querySelector('#hud');
  const hpText = document.querySelector('#hp-text');
  const hpFill = document.querySelector('#hp-fill');
  const scoreText = document.querySelector('#score-text');
  const logCount = document.querySelector('#log-count');
  const readHint = document.querySelector('#read-hint');
  const logPanel = document.querySelector('#log-panel');
  const logTitle = document.querySelector('#log-title');
  const logBody = document.querySelector('#log-body');

  startButton.addEventListener('click', () => game.start());

  // Last values written to the page, so the DOM is only touched when something changes.
  const shown = { state: null, hp: null, maxHp: null, score: null, found: null, canRead: null, openLog: null };

  function update() {
    if (game.state !== shown.state) {
      // The title screen shows only before the first start. The HUD shows
      // during the run and at game over; the ending and credits (#56) get
      // the whole screen.
      titleScreen.hidden = game.state !== 'title';
      hud.hidden = game.state === 'title' || game.state === 'ending' || game.state === 'victory';
      shown.state = game.state;
    }

    const { hp, maxHp } = game.player;
    if (hp !== shown.hp || maxHp !== shown.maxHp) {
      hpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;
      hpFill.style.width = `${Math.max(0, (hp / maxHp) * 100)}%`;
      shown.hp = hp;
      shown.maxHp = maxHp;
    }

    if (game.score !== shown.score) {
      scoreText.textContent = String(game.score);
      shown.score = game.score;
    }

    // Teacher's records (#8): how many were found, the "press E" hint, and the open record.
    if (game.logsFound.length !== shown.found) {
      logCount.textContent = `${game.logsFound.length} / ${STORY_LOGS.length}`;
      shown.found = game.logsFound.length;
    }

    const canRead = game.readableLog() !== null;
    if (canRead !== shown.canRead) {
      readHint.hidden = !canRead;
      shown.canRead = canRead;
    }

    if (game.openLog !== shown.openLog) {
      const story = game.openLog === null ? null : storyFor(game.openLog);
      logPanel.hidden = story === null;
      if (story) {
        logTitle.textContent = story.title;
        let hint = '';
        if (game.openLog === 1 && game.player.blinkUnlocked) {
          hint = '\n\nNew ability unlocked! Press Shift to Blink.';
        } else if (game.openLog === 3 && game.player.beam.unlocked) {
          hint = '\n\nNew ability unlocked! Hold right-click to fire Arcane Beam.';
        } else if (game.openLog === game.logsFound[1] && game.player.shieldUnlocked) {
          hint = '\n\nNew ability unlocked! Mana Shield absorbs damage and recharges.';
        }
        logBody.textContent = story.body + hint;
      }
      // The final letter (#56) is longer, so the panel gets wider for it.
      logPanel.classList.toggle('long', game.openLog === FINAL_LETTER_ID);
      shown.openLog = game.openLog;
    }
  }

  return { update };
}
