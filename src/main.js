/**
 * Sol Bloom Kickball — Browser Bootstrap, Mode Selectors & Team Captain UI Wiring
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT, DEFENSIVE_SHIFTS } from './world/PlaygroundMap.js';
import { InputManager } from './input/InputManager.js';
import { SoundSystem } from './audio/SoundSystem.js';
import { GameEngine } from './game/GameEngine.js';

const canvas = document.getElementById('game-canvas');
const topToolbar = document.getElementById('top-toolbar');
const modalTitle = document.getElementById('modal-title');
const modalRps = document.getElementById('modal-rps');
const modalPitcherSwap = document.getElementById('modal-pitcher-swap');
const modalControls = document.getElementById('modal-controls');
const modalGameOver = document.getElementById('modal-gameover');
const modalSolBloom = document.getElementById('modal-sol-bloom');

const titleLogoImg = document.getElementById('title-logo-img');
const btnStartGame = document.getElementById('btn-start-game');
const btnTitleControls = document.getElementById('btn-title-controls');
const btnCloseSolPlaque = document.getElementById('btn-close-sol-plaque');
const btnSolTune = document.getElementById('btn-sol-tune');
const btnSolPortrait = document.getElementById('btn-sol-portrait');
const solPortraitCaption = document.getElementById('sol-portrait-caption');
const solModeStatus = document.getElementById('sol-mode-status');
const btnControlsHelp = document.getElementById('btn-controls-help');
const btnCloseControls = document.getElementById('btn-close-controls');
const btnRpsRock = document.getElementById('btn-rps-rock');
const btnRpsPaper = document.getElementById('btn-rps-paper');
const btnRpsScissors = document.getElementById('btn-rps-scissors');
const btnChooseBat = document.getElementById('btn-choose-bat');
const btnChoosePitch = document.getElementById('btn-choose-pitch');
const btnRpsPlayBall = document.getElementById('btn-rps-playball');
const btnPlayAgain = document.getElementById('btn-play-again');

const rpsHeadlineEl = document.getElementById('rps-headline');
const rpsSubtitleEl = document.getElementById('rps-subtitle');
const rpsArenaEl = document.getElementById('rps-arena');
const rpsUserHandEl = document.getElementById('rps-user-hand');
const rpsCpuHandEl = document.getElementById('rps-cpu-hand');
const rpsUserLabelEl = document.getElementById('rps-user-label');
const rpsCpuLabelEl = document.getElementById('rps-cpu-label');
const rpsResultLineEl = document.getElementById('rps-result-line');
const rpsThrowActionsEl = document.getElementById('rps-throw-actions');
const rpsChooseActionsEl = document.getElementById('rps-choose-actions');
const rpsCpuContinueEl = document.getElementById('rps-cpu-continue');

const btnSwapPitcher = document.getElementById('btn-swap-pitcher');
const btnClosePitcher = document.getElementById('btn-close-pitcher');
const pitcherListEl = document.getElementById('pitcher-list');
const btnWaterBreak = document.getElementById('btn-water-break');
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

const bgImage = document.getElementById('bg-playground');

const sound = new SoundSystem();
const input = new InputManager(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);

let controlsModalOpen = false;
let pitcherModalOpen = false;
let solPlaqueModalOpen = false;
let solPortraitClickCount = 0;
let titleLogoClickCount = 0;
let secretCodeBuffer = '';

input.onFirstInteraction(() => {
  sound.unlock();
  syncUI();
});

const engine = new GameEngine({
  canvas,
  bgImage,
  input,
  sound,
  onUIChange: syncUI,
  onOpenSolPlaque: () => toggleSolPlaqueModal(true)
});

window.__solBloomGame = engine;

function toggleControlsModal(forceState) {
  controlsModalOpen = typeof forceState === 'boolean' ? forceState : !controlsModalOpen;
  if (controlsModalOpen) {
    pitcherModalOpen = false;
    solPlaqueModalOpen = false;
  }
  syncUI();
}

function togglePitcherModal(forceState) {
  pitcherModalOpen = typeof forceState === 'boolean' ? forceState : !pitcherModalOpen;
  if (pitcherModalOpen) {
    controlsModalOpen = false;
    solPlaqueModalOpen = false;
    renderPitcherSwapList();
  }
  syncUI();
}

function toggleSolPlaqueModal(forceState) {
  solPlaqueModalOpen = typeof forceState === 'boolean' ? forceState : !solPlaqueModalOpen;
  if (solPlaqueModalOpen) {
    controlsModalOpen = false;
    pitcherModalOpen = false;
    solPortraitClickCount = 0;
    if (solPortraitCaption) solPortraitCaption.textContent = 'Rep. Sol Bloom (1923)';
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
}

const RPS_EMOJI = { rock: '🪨', paper: '📄', scissors: '✂️' };
const RPS_LABEL = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
let lastRenderedRpsThrow = -1;

function renderRpsModal() {
  const rps = engine.rps;
  if (!rps) return;

  const userBox = rpsUserHandEl?.closest('.rps-hand-box');
  const cpuBox = rpsCpuHandEl?.closest('.rps-hand-box');
  const last = rps.lastRound;

  if (last) {
    if (rpsUserHandEl) rpsUserHandEl.textContent = RPS_EMOJI[last.userMove];
    if (rpsCpuHandEl) rpsCpuHandEl.textContent = RPS_EMOJI[last.cpuMove];
    if (rpsUserLabelEl) rpsUserLabelEl.textContent = `You: ${RPS_LABEL[last.userMove]}`;
    if (rpsCpuLabelEl) rpsCpuLabelEl.textContent = `CPU: ${RPS_LABEL[last.cpuMove]}`;
    userBox?.classList.toggle('winner', last.winner === 'user');
    userBox?.classList.toggle('loser', last.winner === 'cpu');
    userBox?.classList.toggle('tie', last.winner === 'tie');
    cpuBox?.classList.toggle('winner', last.winner === 'cpu');
    cpuBox?.classList.toggle('loser', last.winner === 'user');
    cpuBox?.classList.toggle('tie', last.winner === 'tie');
  } else {
    if (rpsUserHandEl) rpsUserHandEl.textContent = '🤜';
    if (rpsCpuHandEl) rpsCpuHandEl.textContent = '🤛';
    if (rpsUserLabelEl) rpsUserLabelEl.textContent = 'You';
    if (rpsCpuLabelEl) rpsCpuLabelEl.textContent = 'CPU';
    userBox?.classList.remove('winner', 'loser', 'tie');
    cpuBox?.classList.remove('winner', 'loser', 'tie');
  }

  if (rpsArenaEl && rps.throwCount !== lastRenderedRpsThrow) {
    lastRenderedRpsThrow = rps.throwCount;
    if (rps.throwCount > 0) {
      rpsArenaEl.classList.remove('pop');
      void rpsArenaEl.offsetWidth;
      rpsArenaEl.classList.add('pop');
    }
  }

  if (rpsThrowActionsEl) rpsThrowActionsEl.hidden = rps.phase !== 'THROWING';
  if (rpsChooseActionsEl) rpsChooseActionsEl.hidden = rps.phase !== 'CHOOSE_SIDE';
  if (rpsCpuContinueEl) rpsCpuContinueEl.hidden = rps.phase !== 'CPU_CHOSE';

  if (rpsResultLineEl) {
    rpsResultLineEl.classList.remove('is-win', 'is-loss', 'is-tie');
  }

  if (rps.phase === 'THROWING') {
    if (rpsHeadlineEl) rpsHeadlineEl.textContent = 'Rock, Paper, Scissors!';
    if (rpsSubtitleEl) {
      rpsSubtitleEl.innerHTML = 'Win <strong>Rock, Paper, Scissors</strong> to choose whether to <strong>bat first</strong> or <strong>pitch first</strong>!';
    }
    if (rpsResultLineEl) {
      if (!last) {
        rpsResultLineEl.textContent = 'Throw Rock, Paper, or Scissors — ties shoot again!';
      } else {
        rpsResultLineEl.textContent = last.headline;
        rpsResultLineEl.classList.add('is-tie');
      }
    }
  } else if (rps.phase === 'CHOOSE_SIDE') {
    if (rpsHeadlineEl) rpsHeadlineEl.textContent = 'You Won!';
    if (rpsSubtitleEl) {
      rpsSubtitleEl.innerHTML = 'Your call, Captain — want to <strong>bat first</strong> or <strong>pitch first (Last Licks)</strong>?';
    }
    if (rpsResultLineEl) {
      rpsResultLineEl.textContent = last ? last.headline : 'You win!';
      rpsResultLineEl.classList.add('is-win');
    }
  } else if (rps.phase === 'CPU_CHOSE') {
    const cpuName = engine.teams[engine.cpuTeamIndex]?.name || 'West Side Orange';
    const cpuChosePitch = rps.cpuChoseSide === 'pitch';
    if (rpsHeadlineEl) rpsHeadlineEl.textContent = `${cpuName} Won!`;
    if (rpsSubtitleEl) {
      rpsSubtitleEl.innerHTML = cpuChosePitch
        ? `${cpuName} chose to <strong>pitch first (Last Licks)</strong> — you're up to <strong>bat first</strong>!`
        : `${cpuName} chose to <strong>bat first</strong> — you take the mound to <strong>pitch first (Last Licks)</strong>!`;
    }
    if (rpsResultLineEl) {
      rpsResultLineEl.textContent = last ? last.headline : `${cpuName} wins!`;
      rpsResultLineEl.classList.add('is-loss');
    }
  }
}

function syncUI() {
  const st = engine.state;
  const anyOverlay = controlsModalOpen || pitcherModalOpen || solPlaqueModalOpen;
  const isTouch = input.activeInputDevice === 'touch' || input.isTouchDevice;
  document.body.classList.toggle('is-touch', isTouch);

  modalTitle.hidden = st !== 'TITLE' || anyOverlay;
  modalRps.hidden = st !== 'RPS_SHOOT' || anyOverlay;
  if (st === 'RPS_SHOOT') renderRpsModal();
  modalGameOver.hidden = st !== 'GAME_OVER' || anyOverlay;
  modalControls.hidden = !controlsModalOpen;
  modalPitcherSwap.hidden = !pitcherModalOpen;
  if (modalSolBloom) modalSolBloom.hidden = !solPlaqueModalOpen;
  const is1893 = !!engine.solBloom?.congressmanMode;
  if (solModeStatus) solModeStatus.hidden = !is1893;
  canvas?.classList.toggle('congressman-mode', is1893);

  const inActiveMatch = !['TITLE', 'RPS_SHOOT', 'GAME_OVER'].includes(st);
  btnWaterBreak.hidden = !inActiveMatch;
  btnWaterBreak.innerHTML = engine.isPausedWaterBreak
    ? '▶️ <span class="pill-label">Resume</span><span class="kb-hint"> [P]</span>'
    : '💧 <span class="pill-label">Water Break</span><span class="kb-hint"> [P]</span>';
  btnWaterBreak.classList.toggle('active-break', engine.isPausedWaterBreak);

  const canSwapPitcher = inActiveMatch && !engine.isUserTeamBatting() && st === 'PLAYER_PITCH_AIM' && !engine.isPausedWaterBreak;
  btnSwapPitcher.hidden = !canSwapPitcher;

  const showBatterReady = inActiveMatch && engine.isUserTeamBatting() && st === 'BATTER_READY' && !engine.isPausedWaterBreak && !anyOverlay;
  if (batterReadyBar) batterReadyBar.hidden = !showBatterReady;

  syncSetupPills();

  // Mobile Context-Aware Action Bar (Clean direct-touch pills for Shift / Back / Send 'Em / Peg 'Em)
  const showMobCtx = inActiveMatch && isTouch && !engine.isPausedWaterBreak && !anyOverlay;
  if (mobileContextBar) {
    mobileContextBar.hidden = !showMobCtx;
    if (showMobCtx) {
      const userBatting = engine.isUserTeamBatting();
      const showShift = !userBatting && st === 'PLAYER_PITCH_AIM';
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
  engine.beginRpsShoot();
});

btnTitleControls.addEventListener('click', () => toggleControlsModal(true));
btnControlsHelp.addEventListener('click', () => { closeMobileMenu(); toggleControlsModal(); });
btnCloseControls.addEventListener('click', () => toggleControlsModal(false));
modalControls.addEventListener('click', (e) => {
  if (e.target === modalControls) toggleControlsModal(false);
});

btnCloseSolPlaque?.addEventListener('click', () => toggleSolPlaqueModal(false));
modalSolBloom?.addEventListener('click', (e) => {
  if (e.target === modalSolBloom) toggleSolPlaqueModal(false);
});
btnSolTune?.addEventListener('click', () => {
  sound.unlock();
  sound.playStreetsOfCairo(true);
});
btnSolPortrait?.addEventListener('click', () => {
  sound.unlock();
  solPortraitClickCount += 1;
  if (solPortraitClickCount >= 5) {
    solPortraitClickCount = 0;
    const enabled = engine.toggleCongressmanMode();
    if (solPortraitCaption) {
      solPortraitCaption.textContent = enabled
        ? '🏛️ 1893 Mode Activated!'
        : 'Rep. Sol Bloom (1923)';
    }
    syncUI();
  } else if (solPortraitClickCount >= 3) {
    sound.playGavel('short');
    if (solPortraitCaption) {
      solPortraitCaption.textContent = `Keep tapping… (${solPortraitClickCount}/5)`;
    }
  } else {
    sound.playBounce('asphalt', 0.5);
  }
});

titleLogoImg?.addEventListener('click', () => {
  sound.unlock();
  titleLogoClickCount += 1;
  if (titleLogoClickCount >= 5) {
    titleLogoClickCount = 0;
    engine.toggleCongressmanMode();
  }
});

btnRpsRock?.addEventListener('click', () => {
  sound.unlock();
  engine.playRpsRound('rock');
});

btnRpsPaper?.addEventListener('click', () => {
  sound.unlock();
  engine.playRpsRound('paper');
});

btnRpsScissors?.addEventListener('click', () => {
  sound.unlock();
  engine.playRpsRound('scissors');
});

btnChooseBat?.addEventListener('click', () => {
  sound.unlock();
  engine.chooseFirstSide('bat');
});

btnChoosePitch?.addEventListener('click', () => {
  sound.unlock();
  engine.chooseFirstSide('pitch');
});

btnRpsPlayBall?.addEventListener('click', () => {
  sound.unlock();
  engine.confirmCpuRpsChoice();
});

btnPlayAgain.addEventListener('click', () => {
  sound.unlock();
  engine.beginRpsShoot();
});

btnWaterBreak.addEventListener('click', () => {
  sound.unlock();
  closeMobileMenu();
  if (controlsModalOpen) toggleControlsModal(false);
  if (pitcherModalOpen) togglePitcherModal(false);
  if (solPlaqueModalOpen) toggleSolPlaqueModal(false);
  engine.togglePauseWaterBreak();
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
    const inActiveMatch = !['TITLE', 'RPS_SHOOT', 'GAME_OVER'].includes(engine.state);
    if (inActiveMatch && !engine.isPausedWaterBreak) {
      engine.togglePauseWaterBreak();
    }
  } else {
    sound.resumeIfSuspended();
  }
});

btnBatterReady?.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  engine.signalBatterReady();
});
btnBatterReady?.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  engine.signalBatterReady();
});

// Global Keyboard Shortcuts: [H] / [?] Controls Guide, [M] Mute, [Esc] Close Modals, RPS keys, Secret "BLOOM"/"1893" code
window.addEventListener('keydown', (e) => {
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    return;
  }

  // Secret cheat code detector: type "BLOOM" or "1893" to toggle 1893 Congressman Mode!
  if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.key && e.key.length === 1) {
    const ch = e.key.toUpperCase();
    if (/^[A-Z0-9]$/.test(ch)) {
      secretCodeBuffer = (secretCodeBuffer + ch).slice(-8);
      if (secretCodeBuffer.endsWith('BLOOM') || secretCodeBuffer.endsWith('1893')) {
        secretCodeBuffer = '';
        sound.unlock();
        engine.toggleCongressmanMode();
      }
    }
  }

  if (e.code === 'KeyH' || (e.code === 'Slash' && e.shiftKey)) {
    e.preventDefault();
    toggleControlsModal();
  } else if (e.code === 'KeyM') {
    e.preventDefault();
    toggleSoundMute();
  } else if (e.code === 'Escape' && (controlsModalOpen || pitcherModalOpen || solPlaqueModalOpen)) {
    e.preventDefault();
    e.stopImmediatePropagation();
    controlsModalOpen = false;
    pitcherModalOpen = false;
    solPlaqueModalOpen = false;
    syncUI();
  } else if (!controlsModalOpen && !pitcherModalOpen && !solPlaqueModalOpen && engine.state === 'RPS_SHOOT' && engine.rps && !e.repeat) {
    if (engine.rps.phase === 'THROWING') {
      if (e.code === 'Digit1' || e.code === 'KeyR') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.playRpsRound('rock');
      } else if (e.code === 'Digit2' || e.code === 'KeyP') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.playRpsRound('paper');
      } else if (e.code === 'Digit3' || e.code === 'KeyS') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.playRpsRound('scissors');
      }
    } else if (engine.rps.phase === 'CHOOSE_SIDE') {
      if (e.code === 'Digit1' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.chooseFirstSide('bat');
      } else if (e.code === 'Digit2' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.chooseFirstSide('pitch');
      }
    } else if (engine.rps.phase === 'CPU_CHOSE') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        sound.unlock();
        engine.confirmCpuRpsChoice();
      }
    }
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
  if (controlsModalOpen || pitcherModalOpen || solPlaqueModalOpen) {
    if (f.justPressedB) {
      modalGamepadCooldown = 0.35;
      controlsModalOpen = false;
      pitcherModalOpen = false;
      solPlaqueModalOpen = false;
      syncUI();
    }
    return;
  }
  if (engine.state === 'TITLE' && f.justPressedA) {
    modalGamepadCooldown = 0.35;
    engine.beginRpsShoot();
  } else if (engine.state === 'RPS_SHOOT' && engine.rps) {
    if (engine.rps.phase === 'CHOOSE_SIDE') {
      if (f.justPressedA) {
        modalGamepadCooldown = 0.35;
        engine.chooseFirstSide('bat');
      } else if (f.justPressedB) {
        modalGamepadCooldown = 0.35;
        engine.chooseFirstSide('pitch');
      }
    } else if (engine.rps.phase === 'CPU_CHOSE' && f.justPressedA) {
      modalGamepadCooldown = 0.35;
      engine.confirmCpuRpsChoice();
    }
  } else if (engine.state === 'GAME_OVER' && f.justPressedA) {
    modalGamepadCooldown = 0.35;
    engine.beginRpsShoot();
  }
}

let lastTime = performance.now();
function loop(now) {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (!controlsModalOpen && !pitcherModalOpen && !solPlaqueModalOpen) {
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
  if (!mobileContextBar || mobileContextBar.hidden) return;
  const sendOk = engine.canCallSendEm();
  const h = `${engine.state}|${engine.isUserTeamBatting()}|${engine.pegWindowActive}|${sendOk}|${engine.userShiftIndex}|${engine.isPausedWaterBreak}`;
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
  if (sceneParam === 'controls') {
    toggleControlsModal(true);
  } else if (sceneParam === 'plaque') {
    toggleSolPlaqueModal(true);
  } else if (sceneParam === '1893') {
    engine.solBloom.setCongressmanMode(true, null, { announce: false });
    engine.homeTeamIndex = engine.cpuTeamIndex;
    engine.awayTeamIndex = engine.userTeamIndex;
    engine._startHalfInning(true);
    engine.backgroundLife.solStroller.active = true;
    engine.backgroundLife.solStroller.x = 640;
    engine.backgroundLife.solStroller.vx = 34;
    engine.solBloom.triggerCameo('1893 SHOWMAN MODE!!', { playRiff: false, force: true });
  } else if (sceneParam === 'atbat') {
    engine.homeTeamIndex = engine.cpuTeamIndex;
    engine.awayTeamIndex = engine.userTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = 1.48;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
  } else if (sceneParam === 'pitching') {
    engine.homeTeamIndex = engine.userTeamIndex;
    engine.awayTeamIndex = engine.cpuTeamIndex;
    engine._startHalfInning(true);
    engine.camera.zoom = 1.48;
    engine.camera.cx = 1565;
    engine.camera.cy = 706;
    engine.state = 'PLAYER_PITCH_AIM';
    engine.pitchUI.slingshotActive = true;
    engine.pitchUI.slingshotPull = 0.58;
    engine.pitchUI.slingshotLabel = 'SMOOTH ROLL (58%)';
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
