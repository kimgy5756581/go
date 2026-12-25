// Start screen and HUD (Member 4).
// Reads game data and shows it. It never changes numbers itself (common rules 2.5).
import { STORY_LOGS, FINAL_LETTER_ID, storyFor } from './story.js';
import { getLang, toggleLang, t } from './i18n.js';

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
  const tutorialPanel = document.querySelector('#tutorial-panel');
  const openingScreen = document.querySelector('#opening-screen');
  const openingVideo = document.querySelector('#opening-video');

  // Paint every fixed label in the current language. Called on load and
  // whenever the language button is pressed; the open record re-renders
  // by clearing shown.openLog.
  function applyLanguage() {
    document.querySelector('#tagline').textContent = t('tagline');
    startButton.textContent = t('start');
    document.querySelector('#tutorial-button').textContent = t('tutorial');
    document.querySelector('#language-button').textContent = t('languageButton');
    document.querySelector('#controls-text').textContent = t('controls');
    document.querySelector('#records-label').textContent = t('records');
    document.querySelector('#score-label').textContent = t('score');
    readHint.textContent = t('readHint');
    document.querySelector('#log-close').textContent = t('logClose');
    document.querySelector('#tutorial-title').textContent = t('tutorialTitle');
    document.querySelector('#tutorial-goal').textContent = t('tutorialGoal');
    const list = document.querySelector('#tutorial-lines');
    list.replaceChildren(...t('tutorialLines').map((line) => {
      const li = document.createElement('li');
      li.textContent = line;
      return li;
    }));
    document.querySelector('#tutorial-start').textContent = t('tutorialStart');
    document.querySelector('#tutorial-close').textContent = t('tutorialClose');
    document.querySelector('#skip-opening').textContent = t('skipOpening');
    shown.openLog = undefined; // re-render an open record in the new language
  }

  // Opening: the Sua trailer plays once before the first run, with a
  // skip button. Restarts with R go straight back into the game.
  let openingShown = false;
  function beginGame() {
    tutorialPanel.hidden = true;
    if (openingShown) { game.start(); return; }
    openingShown = true;
    openingScreen.hidden = false;
    const finish = () => {
      openingVideo.pause();
      openingScreen.hidden = true;
      game.start();
    };
    openingVideo.onended = finish;
    document.querySelector('#skip-opening').onclick = finish;
    openingVideo.currentTime = 0;
    const played = openingVideo.play();
    if (played) played.catch(finish); // autoplay refused: start right away
  }

  startButton.addEventListener('click', beginGame);
  document.querySelector('#tutorial-button').addEventListener('click', () => {
    tutorialPanel.hidden = false;
  });
  document.querySelector('#tutorial-close').addEventListener('click', () => {
    tutorialPanel.hidden = true;
  });
  document.querySelector('#tutorial-start').addEventListener('click', beginGame);
  document.querySelector('#language-button').addEventListener('click', () => {
    toggleLang();
    applyLanguage();
  });

  // Last values written to the page, so the DOM is only touched when something changes.
  const shown = { state: null, hp: null, maxHp: null, score: null, found: null, canRead: null, openLog: null };

  applyLanguage();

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
      const story = game.openLog === null ? null : storyFor(game.openLog, getLang());
      logPanel.hidden = story === null;
      if (story) {
        logTitle.textContent = story.title;
        let hint = '';
        if (game.openLog === 1 && game.player.blinkUnlocked) {
          hint = t('blinkUnlocked');
        } else if (game.openLog === 3 && game.player.beam.unlocked) {
          hint = t('beamUnlocked');
        } else if (game.openLog === game.logsFound[1] && game.player.shieldUnlocked) {
          hint = t('shieldUnlocked');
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
