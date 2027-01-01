/**
 * Sol Bloom Kickball — Browser Bootstrap, Mode Selectors & Team Captain UI Wiring
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT, DEFENSIVE_SHIFTS } from './world/PlaygroundMap.js';
import { InputManager } from './input/InputManager.js';
import { BATTING_MODES } from './input/BattingController.js';
import { SoundSystem } from './audio/SoundSystem.js';
import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
const topToolbar = document.getElementById('top-toolbar');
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
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnMobileMenu = document.getElementById('btn-mobile-menu');
const btnDismissPortrait = document.getElementById('btn-dismiss-portrait');
const batterReadyBar = document.getElementById('batter-ready-bar');
const btnBatterReady = document.getElementById('btn-batter-ready');

const mobileContextBar = document.getElementById('mobile-context-bar');
const mobBtnShift = document.getElementById('mob-btn-shift');
const mobBtnBack = document.getElementById('mob-btn-back');
const mobBtnSend = document.getElementById('mob-btn-send');
const mobBtnPeg = document.getElementById('mob-btn-peg');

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

function closeMobileMenu() {
  topToolbar?.classList.remove('menu-open');
  btnMobileMenu?.setAttribute('aria-expanded', 'false');
}

function syncTouchModeAuto() {
  if (input.userToggledTouchPad) return;
  const isTouch = input.activeInputDevice === 'touch' || input.isTouchDevice;
  // Slingshot Pull uses direct touch-drag on the canvas; only auto-show virtual gamepad for stick-based modes!
  input.showTouchControls = isTouch && engine.battingController.modeId !== 'slingshot';
}

function toggleSoundMute() {
  const muted = sound.toggleMute();
  btnMute.innerHTML = muted
    ? '🔇 <span class="pill-label">Muted</span><span class="kb-hint"> [M]</span>'
    : '🔊 <span class="pill-label">Sound</span><span class="kb-hint"> [M]</span>';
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
  const isTouch = input.activeInputDevice === 'touch' || input.isTouchDevice;
  document.body.classList.toggle('is-touch', isTouch);
  syncTouchModeAuto();

  modalTitle.hidden = st !== 'TITLE' || anyOverlay;
  modalOddsEvens.hidden = st !== 'ODDS_EVENS' || anyOverlay;
  modalGameOver.hidden = st !== 'GAME_OVER' || anyOverlay;
  modalControls.hidden = !controlsModalOpen;
  modalPitcherSwap.hidden = !pitcherModalOpen;

  const inActiveMatch = !['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(st);
  btnWaterBreak.hidden = !inActiveMatch;
  btnWaterBreak.innerHTML = engine.isPausedWaterBreak
    ? '▶️ <span class="pill-label">Resume</span><span class="kb-hint"> [P]</span>'
    : '💧 <span class="pill-label">Water Break</span><span class="kb-hint"> [P]</span>';
  btnWaterBreak.classList.toggle('active-break', engine.isPausedWaterBreak);

  if (btnToggleTouch) {
    btnToggleTouch.textContent = input.showTouchControls ? '🎮 Touch Pad: ON' : '🎮 Touch Pad: OFF';
  }

  const canSwapPitcher = inActiveMatch && !engine.isUserTeamBatting() && ['PLAYER_PITCH_AIM', 'PLAYER_PITCH_METER'].includes(st) && !engine.isPausedWaterBreak;
  btnSwapPitcher.hidden = !canSwapPitcher;

  const showBatterReady = inActiveMatch && engine.isUserTeamBatting() && st === 'BATTER_READY' && !engine.isPausedWaterBreak && !anyOverlay;
  if (batterReadyBar) batterReadyBar.hidden = !showBatterReady;

  syncSetupPills();

  // Virtual Gamepad Touch HUD visibility & Team Captain context-aware labels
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

  // Mobile Context-Aware Action Bar (Clean direct-touch pills when virtual gamepad is hidden)
  const showMobCtx = inActiveMatch && isTouch && !input.showTouchControls && !engine.isPausedWaterBreak && !anyOverlay;
  if (mobileContextBar) {
    mobileContextBar.hidden = !showMobCtx;
    if (showMobCtx) {
      const userBatting = engine.isUserTeamBatting();
      const showShift = !userBatting && (st === 'PLAYER_PITCH_AIM' || st === 'PLAYER_PITCH_METER');
      const showSend = userBatting && st === 'BALL_IN_PLAY' && engine.canCallSendEm();
      const showBack = userBatting && st === 'BALL_IN_PLAY';
      const showPeg = !userBatting && st === 'BALL_IN_PLAY' && engine.pegWindowActive;

      if (mobBtnShift) {
        mobBtnShift.hidden = !showShift;
        if (showShift) {
          const shift = DEFENSIVE_SHIFTS[engine.userShiftIndex];
          mobBtnShift.textContent = `🛡️ SHIFT: ${shift.short}`;
        }
      }
      if (mobBtnSend) mobBtnSend.hidden = !showSend;
      if (mobBtnBack) mobBtnBack.hidden = !showBack;
      if (mobBtnPeg) mobBtnPeg.hidden = !showPeg;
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
  closeMobileMenu();
  syncUI();
});

btnSwapPitcher.addEventListener('click', () => { closeMobileMenu(); togglePitcherModal(true); });
btnClosePitcher.addEventListener('click', () => togglePitcherModal(false));
modalPitcherSwap.addEventListener('click', (e) => {
  if (e.target === modalPitcherSwap) togglePitcherModal(false);
});

function isMobileDevice() {
  if (navigator.userAgentData?.mobile) return true;
  const coarseNoHover = !!(window.matchMedia && window.matchMedia('(pointer: coarse) and (hover: none)').matches);
  const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
  return coarseNoHover || mobileUA;
}

function requestFullscreenAndOrientation(lockLandscape = false) {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  const lockLand = () => {
    if (lockLandscape && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  };
  if (req && !(document.fullscreenElement || document.webkitFullscreenElement)) {
    Promise.resolve(req.call(el)).then(lockLand).catch(lockLand);
  } else {
    lockLand();
  }
}

function requestMobileLandscape() {
  if (!isMobileDevice()) return;
  requestFullscreenAndOrientation(true);
}

// Attempt hardware landscape lock immediately when launched as an installed PWA on mobile
if (isMobileDevice() && window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) {
  if (screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('landscape').catch(() => {});
  }
}

btnStartGame.addEventListener('click', () => {
  sound.unlock();
  if (isMobileDevice()) requestMobileLandscape();
  sound.playWhistle('short');
  engine.beginOddsOrEvens();
});

btnTitleControls.addEventListener('click', () => toggleControlsModal(true));
btnControlsHelp.addEventListener('click', () => { closeMobileMenu(); toggleControlsModal(); });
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
  closeMobileMenu();
  if (controlsModalOpen) toggleControlsModal(false);
  if (pitcherModalOpen) togglePitcherModal(false);
  engine.togglePauseWaterBreak();
});

btnToggleTouch.addEventListener('click', () => {
  input.userToggledTouchPad = true;
  input.showTouchControls = !input.showTouchControls;
  closeMobileMenu();
  syncUI();
});

btnMute.addEventListener('click', () => toggleSoundMute());

// Mobile Toolbar Overflow Menu
btnMobileMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = topToolbar.classList.toggle('menu-open');
  btnMobileMenu.setAttribute('aria-expanded', String(isOpen));
});
document.addEventListener('pointerdown', (e) => {
  if (topToolbar?.classList.contains('menu-open') && !topToolbar.contains(e.target)) {
    closeMobileMenu();
  }
});

// Fullscreen + Landscape Orientation Lock (when supported, e.g., Android Chrome)
const canFullscreen = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
if (btnFullscreen && canFullscreen) {
  btnFullscreen.hidden = false;
  btnFullscreen.addEventListener('click', () => {
    closeMobileMenu();
    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
      requestFullscreenAndOrientation(isMobileDevice());
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document).catch(() => {});
    }
  });
}

// Portrait Warning Dismiss Fallback
btnDismissPortrait?.addEventListener('click', () => {
  document.body.classList.add('portrait-dismissed');
});

// Mobile Context-Aware Action Pill Handlers (prevent canvas pass-through)
const bindMobAction = (el, onTap) => {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.unlock();
    onTap();
  });
};
bindMobAction(mobBtnShift, () => {
  engine.cycleUserDefensiveShift(1);
  syncUI();
});
bindMobAction(mobBtnSend, () => {
  input.touchButtons.adv = true;
  setTimeout(() => { input.touchButtons.adv = false; }, 90);
});
bindMobAction(mobBtnBack, () => {
  input.touchButtons.ret = true;
  setTimeout(() => { input.touchButtons.ret = false; }, 90);
});
bindMobAction(mobBtnPeg, () => {
  input.touchButtons.a = true;
  setTimeout(() => { input.touchButtons.a = false; }, 90);
});

// Auto-Pause on Mobile App Background & Resume Web Audio on Return
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const inActiveMatch = !['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(engine.state);
    if (inActiveMatch && !engine.isPausedWaterBreak) {
      engine.togglePauseWaterBreak();
    }
  } else {
    sound.resumeIfSuspended();
  }
});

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
  if (touchHud.hidden && (!mobileContextBar || mobileContextBar.hidden)) return;
  const sendOk = engine.canCallSendEm();
  const h = `${engine.state}|${engine.isUserTeamBatting()}|${engine.pegWindowActive}|${sendOk}|${engine.userShiftIndex}|${engine.isPausedWaterBreak}|${engine.battingController.modeId}`;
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
  if (params.get('touch') === '1') {
    input.userToggledTouchPad = true;
    input.showTouchControls = true;
  }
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
