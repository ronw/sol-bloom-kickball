/**
 * Sol Bloom Playground Kickball — Browser Bootstrap & UI Wiring
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from './world/PlaygroundMap.js';
import { InputManager } from './input/InputManager.js';
import { SoundSystem } from './audio/SoundSystem.js';
import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
const modalTitle = document.getElementById('modal-title');
const modalOddsEvens = document.getElementById('modal-odds-evens');
const modalControls = document.getElementById('modal-controls');
const modalGameOver = document.getElementById('modal-gameover');

const btnStartGame = document.getElementById('btn-start-game');
const btnTitleControls = document.getElementById('btn-title-controls');
const btnControlsHelp = document.getElementById('btn-controls-help');
const btnCloseControls = document.getElementById('btn-close-controls');
const btnPickOdds = document.getElementById('btn-pick-odds');
const btnPickEvens = document.getElementById('btn-pick-evens');
const btnPlayAgain = document.getElementById('btn-play-again');

const btnWaterBreak = document.getElementById('btn-water-break');
const btnToggleTouch = document.getElementById('btn-toggle-touch');
const btnMute = document.getElementById('btn-mute');

const touchHud = document.getElementById('touch-hud');
const touchStickZone = document.getElementById('touch-stick-zone');
const touchStickKnob = document.getElementById('touch-stick-knob');
const touchBtnA = document.getElementById('touch-btn-a');
const touchBtnB = document.getElementById('touch-btn-b');
const touchBtnPitch = document.getElementById('touch-btn-pitch');
const touchRunnerPills = document.getElementById('touch-runner-pills');
const touchBtnRun = document.getElementById('touch-btn-run');
const touchBtnBack = document.getElementById('touch-btn-back');
const touchLabelA = document.getElementById('touch-label-a');
const touchLabelB = document.getElementById('touch-label-b');

const bgImage = document.getElementById('bg-playground');

const sound = new SoundSystem();
const input = new InputManager(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);

let controlsModalOpen = false;

input.onFirstInteraction(() => {
  sound.unlock();
  syncUI();
});

input.bindTouchHUD({
  stickZone: touchStickZone,
  stickKnob: touchStickKnob,
  btnA: touchBtnA,
  btnB: touchBtnB,
  btnRun: touchBtnRun,
  btnBack: touchBtnBack,
  btnPitch: touchBtnPitch
});

const engine = new GameEngine({
  canvas,
  bgImage,
  input,
  sound,
  onUIChange: syncUI
});

window.__solBloomGame = engine;

function toggleControlsModal(forceState) {
  controlsModalOpen = typeof forceState === 'boolean' ? forceState : !controlsModalOpen;
  modalControls.hidden = !controlsModalOpen;
  syncUI();
}

function toggleSoundMute() {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇 Muted [M]' : '🔊 Sound [M]';
}

function syncUI() {
  const st = engine.state;
  modalTitle.hidden = st !== 'TITLE' || controlsModalOpen;
  modalOddsEvens.hidden = st !== 'ODDS_EVENS' || controlsModalOpen;
  modalGameOver.hidden = st !== 'GAME_OVER' || controlsModalOpen;
  modalControls.hidden = !controlsModalOpen;

  const inActiveMatch = !['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(st);
  btnWaterBreak.hidden = !inActiveMatch;
  btnWaterBreak.textContent = engine.isPausedWaterBreak ? '▶️ Resume [P]' : '💧 Water Break [P]';
  btnWaterBreak.classList.toggle('active-break', engine.isPausedWaterBreak);

  // Touch HUD visibility & context-aware labels
  touchHud.hidden = !(inActiveMatch && input.showTouchControls && !engine.isPausedWaterBreak && !controlsModalOpen);

  if (!touchHud.hidden) {
    const userBatting = engine.isUserTeamBatting();
    if (userBatting) {
      touchBtnPitch.hidden = true;
      if (st === 'BALL_IN_PLAY') {
        touchRunnerPills.hidden = false;
        touchLabelA.textContent = 'AUTO';
        touchLabelB.textContent = 'STAY';
      } else {
        touchRunnerPills.hidden = true;
        touchLabelA.textContent = 'KICK';
        touchLabelB.textContent = 'HOLD UP';
      }
    } else {
      touchRunnerPills.hidden = true;
      if (st === 'PLAYER_PITCH_AIM' || st === 'PLAYER_PITCH_METER') {
        touchBtnPitch.hidden = false;
        touchLabelA.textContent = 'PITCH';
        touchLabelB.textContent = 'TYPE';
      } else {
        touchBtnPitch.hidden = true;
        const holding = engine.ball.mode === 'held' && engine.ball.holder?.teamIndex === engine.userTeamIndex;
        touchLabelA.textContent = holding ? 'THROW' : 'CHASE';
        touchLabelB.textContent = holding ? 'PEG!' : 'DIVE';
      }
    }
  }

  if (st === 'GAME_OVER' && engine.gameOverSummary) {
    const s = engine.gameOverSummary;
    document.getElementById('gameover-badge').textContent =
      s.outcome === 'WIN' ? '🏆 VICTORY AT SOL BLOOM!' : s.outcome === 'TIE' ? '🌇 PLAYGROUND TIE!' : 'FINAL SCORE';
    document.getElementById('gameover-headline').textContent = s.headline;
    document.getElementById('gameover-scoreline').textContent =
      `${s.userTeamName} ${s.userScore} — ${s.cpuScore} ${s.cpuTeamName}`;
    document.getElementById('gameover-meta').textContent =
      `Finished after ${s.inningsPlayed} innings at ${s.endClock}.`;
  }
}

btnStartGame.addEventListener('click', () => {
  sound.unlock();
  sound.playWhistle('short');
  engine.beginOddsOrEvens();
});

btnTitleControls.addEventListener('click', () => toggleControlsModal(true));
btnControlsHelp.addEventListener('click', () => toggleControlsModal());
btnCloseControls.addEventListener('click', () => toggleControlsModal(false));

modalControls.addEventListener('click', (e) => {
  if (e.target === modalControls) toggleControlsModal(false);
});

btnPickOdds.addEventListener('click', () => {
  sound.unlock();
  engine.resolveOddsOrEvens('odds');
});

btnPickEvens.addEventListener('click', () => {
  sound.unlock();
  engine.resolveOddsOrEvens('evens');
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  engine.beginOddsOrEvens();
});

btnWaterBreak.addEventListener('click', () => {
  sound.unlock();
  if (controlsModalOpen) toggleControlsModal(false);
  engine.togglePauseWaterBreak();
});

btnToggleTouch.addEventListener('click', () => {
  input.showTouchControls = !input.showTouchControls;
  syncUI();
});

btnMute.addEventListener('click', () => toggleSoundMute());

// Global Keyboard Shortcuts: [H] / [?] Controls Guide, [M] Mute, [Esc] Close Controls Guide
window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    return;
  }
  if (e.code === 'KeyH' || (e.code === 'Slash' && e.shiftKey)) {
    e.preventDefault();
    toggleControlsModal();
  } else if (e.code === 'KeyM') {
    e.preventDefault();
    toggleSoundMute();
  } else if (e.code === 'Escape' && controlsModalOpen) {
    e.preventDefault();
    e.stopImmediatePropagation();
    toggleControlsModal(false);
  }
}, true);

// Gamepad / Keyboard navigation support for modals (great for handheld consoles!)
let modalGamepadCooldown = 0;
function checkModalGamepadShortcuts(dt) {
  if (modalGamepadCooldown > 0) {
    modalGamepadCooldown -= dt;
    return;
  }
  const f = input.frame;
  if (controlsModalOpen) {
    if (f.justPressedA || f.justPressedB) {
      modalGamepadCooldown = 0.35;
      toggleControlsModal(false);
    }
    return;
  }
  if (engine.state === 'TITLE' && f.justPressedA) {
    modalGamepadCooldown = 0.35;
    engine.beginOddsOrEvens();
  } else if (engine.state === 'ODDS_EVENS') {
    if (f.justPressedA) {
      modalGamepadCooldown = 0.35;
      engine.resolveOddsOrEvens('odds');
    } else if (f.justPressedB) {
      modalGamepadCooldown = 0.35;
      engine.resolveOddsOrEvens('evens');
    }
  } else if (engine.state === 'GAME_OVER' && f.justPressedA) {
    modalGamepadCooldown = 0.35;
    engine.beginOddsOrEvens();
  }
}

// Fixed-timestep 60 FPS game loop
let lastTime = performance.now();
function loop(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!controlsModalOpen) {
    engine.update(rawDt);
  } else {
    input.poll();
  }
  checkModalGamepadShortcuts(rawDt);
  syncTouchContextIfChanged();
  engine.render();

  requestAnimationFrame(loop);
}

let lastTouchHash = '';
function syncTouchContextIfChanged() {
  if (touchHud.hidden) return;
  const holding = engine.ball.mode === 'held' && engine.ball.holder?.teamIndex === engine.userTeamIndex;
  const h = `${engine.state}|${engine.isUserTeamBatting()}|${holding}|${engine.isPausedWaterBreak}`;
  if (h !== lastTouchHash) {
    lastTouchHash = h;
    syncUI();
  }
}

syncUI();

// Optional URL ?scene= preview hooks for instant testing of specific gameplay phases
const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene');
if (sceneParam) {
  if (params.get('touch') === '1') input.showTouchControls = true;
  if (sceneParam === 'controls') {
    toggleControlsModal(true);
  } else if (sceneParam === 'atbat') {
    engine.homeTeamIndex = engine.cpuTeamIndex;
    engine.awayTeamIndex = engine.userTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = 1.44;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
    engine.battingController.strategy.isCharging = true;
    engine.battingController.strategy.charge = 0.84;
    engine.battingController.strategy.aimBias = -0.35;
    engine.battingController.strategy.loftBias = 0.45;
  } else if (sceneParam === 'pitching') {
    engine.homeTeamIndex = engine.userTeamIndex;
    engine.awayTeamIndex = engine.cpuTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = 1.44;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
    engine.state = 'PLAYER_PITCH_METER';
    engine.pitchUI.meterPos = 0.48;
  } else if (sceneParam === 'inplay') {
    engine.homeTeamIndex = engine.userTeamIndex;
    engine.awayTeamIndex = engine.cpuTeamIndex;
    engine._startHalfInning(true);
    engine.ball.x = 720;
    engine.ball.y = 355;
    engine.ball.z = 26;
    engine.ball.vx = -180;
    engine.ball.vy = -45;
    engine.ball.vz = 40;
    engine.ball.mode = 'inPlay';
    engine._beginBallInPlay();
  } else if (sceneParam === 'waterbreak') {
    engine.resolveOddsOrEvens('odds');
    engine.togglePauseWaterBreak();
    for (let i = 0; i < 160; i++) engine._animateWaterBreakEntities(1 / 60);
  } else if (sceneParam === 'streetlights') {
    engine.homeTeamIndex = engine.userTeamIndex;
    engine.awayTeamIndex = engine.cpuTeamIndex;
    engine.teams[engine.awayTeamIndex].score = 5;
    engine.teams[engine.homeTeamIndex].score = 4;
    engine.inning = 7;
    engine.half = 'bottom';
    engine.lighting.sunProgress = 0.94;
    engine.lighting.displayProgress = 0.94;
    engine.lighting.phase = 'streetlights';
    engine.streetlightsFinalInning = 7;
    engine._startHalfInning(false);
  }
  syncUI();
}

requestAnimationFrame(loop);
