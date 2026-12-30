/**
 * Sol Bloom Kickball — Browser Bootstrap, Mode Selectors & Team Captain UI Wiring
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from './world/PlaygroundMap.js';
import { InputManager } from './input/InputManager.js';
import { BATTING_MODES } from './input/BattingController.js';
import { SoundSystem } from './audio/SoundSystem.js';
import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
const modalTitle = document.getElementById('modal-title');
const modalOddsEvens = document.getElementById('modal-odds-evens');
const modalPitcherSwap = document.getElementById('modal-pitcher-swap');
const modalControls = document.getElementById('modal-controls');
const modalGameOver = document.getElementById('modal-gameover');

const btnStartGame = document.getElementById('btn-start-game');
const btnTitleControls = document.getElementById('btn-title-controls');
const btnControlsHelp = document.getElementById('btn-controls-help');
const btnCloseControls = document.getElementById('btn-close-controls');
const btnPickOdds = document.getElementById('btn-pick-odds');
const btnPickEvens = document.getElementById('btn-pick-evens');
const btnPlayAgain = document.getElementById('btn-play-again');

const btnSwapPitcher = document.getElementById('btn-swap-pitcher');
const btnClosePitcher = document.getElementById('btn-close-pitcher');
const pitcherListEl = document.getElementById('pitcher-list');
const btnCycleKickMode = document.getElementById('btn-cycle-kickmode');
const btnWaterBreak = document.getElementById('btn-water-break');
const btnToggleTouch = document.getElementById('btn-toggle-touch');
const btnMute = document.getElementById('btn-mute');
const batterReadyBar = document.getElementById('batter-ready-bar');
const btnBatterReady = document.getElementById('btn-batter-ready');

const inningsSelector = document.getElementById('innings-selector');
const battingModeSelector = document.getElementById('batting-mode-selector');
const battingModeDesc = document.getElementById('batting-mode-desc');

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
let pitcherModalOpen = false;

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
  if (controlsModalOpen) pitcherModalOpen = false;
  syncUI();
}

function togglePitcherModal(forceState) {
  pitcherModalOpen = typeof forceState === 'boolean' ? forceState : !pitcherModalOpen;
  if (pitcherModalOpen) {
    controlsModalOpen = false;
    renderPitcherSwapList();
  }
  syncUI();
}

function renderPitcherSwapList() {
  const userTeam = engine.teams[engine.userTeamIndex];
  if (!userTeam || !pitcherListEl) return;
  pitcherListEl.innerHTML = '';

  const sorted = [...userTeam.roster].sort((a, b) => (b.stats?.pitching || 5) - (a.stats?.pitching || 5));
  for (const kid of sorted) {
    const stam = Math.round(userTeam.staminaMap[kid.id] ?? 100);
    const isCurrent = userTeam.pitcherId === kid.id;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'pitcher-card' + (isCurrent ? ' active' : '');
    card.innerHTML = `
      <strong>${kid.name} "${kid.nickname}" ${isCurrent ? '(ON MOUND)' : ''}</strong>
      <span>Pitching: ${kid.stats.pitching}/10 • Age ${kid.age}</span>
      <span>Stamina: ${stam}%</span>
    `;
    card.addEventListener('click', () => {
      engine.swapUserPitcher(kid.id);
      togglePitcherModal(false);
    });
    pitcherListEl.appendChild(card);
  }
}

function toggleSoundMute() {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇 Muted [M]' : '🔊 Sound [M]';
}

function syncSetupPills() {
  const curInn = engine.regulationInnings;
  inningsSelector?.querySelectorAll('[data-innings]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.getAttribute('data-innings')) === curInn);
  });
  const meta = engine.battingController.getModeMeta();
  battingModeSelector?.querySelectorAll('[data-batmode]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-batmode') === meta.id);
  });
  if (battingModeDesc) battingModeDesc.textContent = meta.desc;
  if (btnCycleKickMode) btnCycleKickMode.textContent = `👟 Kick: ${meta.label}`;
}

function syncUI() {
  const st = engine.state;
  const anyOverlay = controlsModalOpen || pitcherModalOpen;

  modalTitle.hidden = st !== 'TITLE' || anyOverlay;
  modalOddsEvens.hidden = st !== 'ODDS_EVENS' || anyOverlay;
  modalGameOver.hidden = st !== 'GAME_OVER' || anyOverlay;
  modalControls.hidden = !controlsModalOpen;
  modalPitcherSwap.hidden = !pitcherModalOpen;

  const inActiveMatch = !['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(st);
  btnWaterBreak.hidden = !inActiveMatch;
  btnWaterBreak.textContent = engine.isPausedWaterBreak ? '▶️ Resume [P]' : '💧 Water Break [P]';
  btnWaterBreak.classList.toggle('active-break', engine.isPausedWaterBreak);

  const canSwapPitcher = inActiveMatch && !engine.isUserTeamBatting() && ['PLAYER_PITCH_AIM', 'PLAYER_PITCH_METER'].includes(st) && !engine.isPausedWaterBreak;
  btnSwapPitcher.hidden = !canSwapPitcher;

  const showBatterReady = inActiveMatch && engine.isUserTeamBatting() && st === 'BATTER_READY' && !engine.isPausedWaterBreak && !anyOverlay;
  if (batterReadyBar) batterReadyBar.hidden = !showBatterReady;

  syncSetupPills();

  // Touch HUD visibility & Team Captain context-aware labels
  touchHud.hidden = !(inActiveMatch && input.showTouchControls && !engine.isPausedWaterBreak && !anyOverlay);

  if (!touchHud.hidden) {
    const userBatting = engine.isUserTeamBatting();
    if (userBatting) {
      touchBtnPitch.hidden = true;
      if (st === 'BALL_IN_PLAY') {
        touchRunnerPills.hidden = false;
        touchLabelA.textContent = 'SEND \'EM';
        touchLabelB.textContent = 'BACK';
      } else {
        touchRunnerPills.hidden = true;
        const mode = engine.battingController.modeId;
        if (st === 'BATTER_READY') {
          touchLabelA.textContent = 'READY!';
          touchLabelB.textContent = '—';
        } else {
          touchLabelA.textContent = mode === 'slingshot' ? 'PULL' : mode === 'runUp' ? 'RUN/KICK' : 'KICK!';
          touchLabelB.textContent = mode === 'slingshot' || mode === 'runUp' ? 'HOLD UP' : 'STYLE';
        }
      }
    } else {
      touchRunnerPills.hidden = true;
      if (st === 'PLAYER_PITCH_AIM' || st === 'PLAYER_PITCH_METER') {
        touchBtnPitch.hidden = false;
        touchLabelA.textContent = 'PITCH';
        touchLabelB.textContent = 'TYPE';
      } else if (st === 'PITCHING') {
        touchBtnPitch.hidden = true;
        touchLabelA.textContent = 'SPIN';
        touchLabelB.textContent = '—';
      } else {
        touchBtnPitch.hidden = true;
        touchLabelA.textContent = engine.pegWindowActive ? 'PEG \'EM!' : 'AUTO';
        touchLabelB.textContent = 'PEG!';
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

inningsSelector?.querySelectorAll('[data-innings]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine.setRegulationInnings(Number(btn.getAttribute('data-innings')));
    syncUI();
  });
});

battingModeSelector?.querySelectorAll('[data-batmode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine.battingController.setMode(btn.getAttribute('data-batmode'));
    syncUI();
  });
});

btnCycleKickMode.addEventListener('click', () => {
  const next = engine.battingController.cycleMode();
  engine._spawnFloatingCallout(960, 260, `KICK MODE: ${next.label.toUpperCase()}`, '#38bdf8');
  syncUI();
});

btnSwapPitcher.addEventListener('click', () => togglePitcherModal(true));
btnClosePitcher.addEventListener('click', () => togglePitcherModal(false));
modalPitcherSwap.addEventListener('click', (e) => {
  if (e.target === modalPitcherSwap) togglePitcherModal(false);
});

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
  if (pitcherModalOpen) togglePitcherModal(false);
  engine.togglePauseWaterBreak();
});

btnToggleTouch.addEventListener('click', () => {
  input.showTouchControls = !input.showTouchControls;
  syncUI();
});

btnMute.addEventListener('click', () => toggleSoundMute());

btnBatterReady?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
});
btnBatterReady?.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  engine.signalBatterReady();
});

// Global Keyboard Shortcuts: [H] / [?] Controls Guide, [M] Mute, [Esc] Close Modals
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
  } else if (e.code === 'Escape' && (controlsModalOpen || pitcherModalOpen)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    controlsModalOpen = false;
    pitcherModalOpen = false;
    syncUI();
  }
}, true);

// Gamepad / Keyboard navigation support for modals
let modalGamepadCooldown = 0;
function checkModalGamepadShortcuts(dt) {
  if (modalGamepadCooldown > 0) {
    modalGamepadCooldown -= dt;
    return;
  }
  const f = input.frame;
  if (controlsModalOpen || pitcherModalOpen) {
    if (f.justPressedB) {
      modalGamepadCooldown = 0.35;
      controlsModalOpen = false;
      pitcherModalOpen = false;
      syncUI();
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

let lastTime = performance.now();
function loop(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!controlsModalOpen && !pitcherModalOpen) {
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
  const h = `${engine.state}|${engine.isUserTeamBatting()}|${engine.pegWindowActive}|${engine.isPausedWaterBreak}|${engine.battingController.modeId}`;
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
  if (params.get('batmode')) engine.battingController.setMode(params.get('batmode'));
  if (sceneParam === 'controls') {
    toggleControlsModal(true);
  } else if (sceneParam === 'atbat') {
    engine.homeTeamIndex = engine.cpuTeamIndex;
    engine.awayTeamIndex = engine.userTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = engine.battingController.modeId === 'sweetSpot' ? 1.62 : 1.48;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
  } else if (sceneParam === 'pitching') {
    engine.homeTeamIndex = engine.userTeamIndex;
    engine.awayTeamIndex = engine.cpuTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = 1.48;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
    engine.state = 'PLAYER_PITCH_METER';
    engine.pitchUI.meterPos = 0.49;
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
  }
  syncUI();
}

requestAnimationFrame(loop);
