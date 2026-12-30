/**
 * Sol Bloom Playground Kickball — Core Match & Gameplay State Engine
 */

import { loadActiveRoster } from '../../roster.js';
import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  BASES,
  MOUND,
  CATCHER_SPOT,
  BATTER_APPROACH,
  COACH_UMPIRE_SPOT,
  GATE_ENTRY_SPOT,
  GATE_INSIDE_SPOT,
  MIN_KICK_BUNT_RADIUS,
  BENCHES,
  isFairTerritory,
  distanceFromHome,
  getDefensiveFormation
} from '../world/PlaygroundMap.js';
import { BallPhysics } from '../physics/BallPhysics.js';
import { BattingController, evaluateKickContact } from '../input/BattingController.js';
import { drawCharacter, drawKickball, getKidAgeScale } from '../entities/KidRenderer.js';
import { BackgroundLife } from '../entities/BackgroundLife.js';
import { LightingSystem, TIME_PHASES } from '../ui/LightingSystem.js';
import { BannerOverlay } from '../ui/BannerOverlay.js';
import { PITCH_TYPES, PITCH_BAR_LAYOUT, renderWorldTacticalOverlays, renderScreenHUD } from '../ui/HUDRenderer.js';

const BASE_COORDS = [BASES.home, BASES.first, BASES.second, BASES.third, BASES.home];

export class GameEngine {
  constructor({ canvas, bgImage, input, sound, onUIChange }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bgImage = bgImage;
    this.input = input;
    this.sound = sound;
    this.onUIChange = onUIChange || (() => {});

    this.ball = new BallPhysics();
    this.battingController = new BattingController();
    this.lighting = new LightingSystem();
    this.banners = new BannerOverlay();
    this.backgroundLife = new BackgroundLife();

    this.animTime = 0;
    this.state = 'TITLE'; // 'TITLE' | 'ODDS_EVENS' | 'PRE_PITCH' | 'TODDLER_DELAY' | 'PITCHING' | 'PLAYER_PITCH_AIM' | 'PLAYER_PITCH_METER' | 'BALL_IN_PLAY' | 'PLAY_RESET' | 'GATE_EVENT' | 'AUTO_WATER_BREAK' | 'GAME_OVER'
    this.stateTimer = 0;

    // Camera (1.0 = full 1920×1080 playground; ~1.44 = pitch/kick duel zoom)
    this.camera = { zoom: 1.0, targetZoom: 1.0, cx: 960, cy: 540, targetCx: 960, targetCy: 540 };

    // Water break pause state
    this.isPausedWaterBreak = false;
    this.autoWaterBreaksUsed = 0;

    this._setupNewRosterAndTeams();
  }

  _setupNewRosterAndTeams() {
    const { coach, kids } = loadActiveRoster();
    this.coachConfig = coach;
    this.coachEntity = {
      x: COACH_UMPIRE_SPOT.x,
      y: COACH_UMPIRE_SPOT.y,
      facing: -1,
      anim: 'idle',
      animTimer: 0
    };

    // Shuffle all 20+ kids; assign 8 per team, keep remaining 4+ in reservePool for mid-game arrivals!
    const shuffled = [...kids].sort(() => Math.random() - 0.5);
    const teamAKids = shuffled.slice(0, 8);
    const teamBKids = shuffled.slice(8, 16);
    this.reservePool = shuffled.slice(16);

    this.teams = [
      { name: 'Sol Bloom Blue', color: '#38bdf8', roster: teamAKids, batterIdx: 0, score: 0 },
      { name: 'West Side Orange', color: '#fb923c', roster: teamBKids, batterIdx: 0, score: 0 }
    ];

    this.userTeamIndex = 0;
    this.cpuTeamIndex = 1;
    this.homeTeamIndex = 0; // Set by Odds-or-Evens!
    this.awayTeamIndex = 1;

    this.inning = 1;
    this.half = 'top';
    this.outs = 0;
    this.balls = 0;
    this.strikes = 0;
    this.fouls = 0;
    this.maxOutsPerHalf = 3;
    this.streetlightsFinalInning = null;
    this.lastLicksShownForInning = null;

    // On-base & active runners
    this.baseOccupants = { 1: null, 2: null, 3: null }; // kid objects resting on 1B, 2B, 3B
    this.runners = [];
    this.fielders = [];
    this.selectedFielder = null;
    this.batterEntity = null;
    this.gateTraveler = null; // Animated arriving or departing kid

    // Player pitching UI state
    this.pitchUI = {
      typeIndex: 0,
      aimOffset: 0,
      meterPos: 0.5,
      meterDir: 1,
      greenHalfWidth: 0.18
    };

    this.gameOverSummary = null;
    this.lighting.resetRandomStart();
    this.maxOutsPerHalf = this.lighting.phase === TIME_PHASES.DAYTIME ? 3 : 2;
    this._spawnHalfInningPositions();
  }

  /**
   * Transitions from Title Screen into the pre-game "Odds or Evens!" shoot for Last Licks!
   */
  beginOddsOrEvens() {
    this._setupNewRosterAndTeams();
    this.state = 'ODDS_EVENS';
    this.onUIChange();
  }

  /**
   * Resolve playground "Once, twice, three — SHOOT!" Odds-or-Evens for Home Team ("Last Licks")!
   */
  resolveOddsOrEvens(userChoice /* 'odds' | 'evens' */) {
    const userFingers = Math.random() < 0.5 ? 1 : 2;
    const cpuFingers = Math.random() < 0.5 ? 1 : 2;
    const sum = userFingers + cpuFingers;
    const isEven = sum % 2 === 0;
    const userWon = (userChoice === 'evens' && isEven) || (userChoice === 'odds' && !isEven);

    if (userWon) {
      this.homeTeamIndex = this.userTeamIndex;
      this.awayTeamIndex = this.cpuTeamIndex;
    } else {
      this.homeTeamIndex = this.cpuTeamIndex;
      this.awayTeamIndex = this.userTeamIndex;
    }

    const resultMsg = `${userFingers} + ${cpuFingers} = ${sum} (${isEven ? 'EVENS' : 'ODDS'})! ${
      userWon ? 'You won LAST LICKS (kicking 2nd)!' : 'CPU won LAST LICKS — You kick first!'
    }`;

    this.inning = 1;
    this.half = 'top';
    this.outs = 0;
    this.autoWaterBreaksUsed = 0;
    this.isPausedWaterBreak = false;
    this._startHalfInning(true);
    this.banners.showBanner('PLAY BALL!!', `${resultMsg} • ${this.lighting.preset.label}`, 'info', 3.0);
    this._coachSay('playBall', 'short');

    this.onUIChange();
    return { userFingers, cpuFingers, sum, userWon, resultMsg };
  }

  isUserTeamBatting() {
    const battingIdx = this.half === 'top' ? this.awayTeamIndex : this.homeTeamIndex;
    return battingIdx === this.userTeamIndex;
  }

  getBattingTeam() {
    return this.teams[this.half === 'top' ? this.awayTeamIndex : this.homeTeamIndex];
  }

  getFieldingTeam() {
    return this.teams[this.half === 'top' ? this.homeTeamIndex : this.awayTeamIndex];
  }

  getCurrentBatter() {
    const team = this.getBattingTeam();
    if (!team || team.roster.length === 0) return null;
    team.batterIdx = team.batterIdx % team.roster.length;
    return team.roster[team.batterIdx];
  }

  getOccupiedBaseFlags() {
    if (this.state === 'BALL_IN_PLAY' && this.runners.length > 0) {
      const flags = { first: false, second: false, third: false };
      for (const r of this.runners) {
        if (r.isOut || r.scored) continue;
        const b = Math.round(r.progress);
        if (b === 1) flags.first = true;
        if (b === 2) flags.second = true;
        if (b === 3) flags.third = true;
      }
      return flags;
    }
    return {
      first: !!this.baseOccupants[1],
      second: !!this.baseOccupants[2],
      third: !!this.baseOccupants[3]
    };
  }

  /**
   * Toggle "WATER BREAK!!" Pause mode! All kids run to the wooden benches for water & snacks.
   */
  togglePauseWaterBreak() {
    if (['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(this.state)) return false;

    this.isPausedWaterBreak = !this.isPausedWaterBreak;
    if (this.isPausedWaterBreak) {
      this._assignWaterBreakBenchTargets();
      this._coachSay('waterBreak', 'long', 'waterBreak');
    } else {
      this._restoreFromWaterBreak();
      this.sound.playWhistle('short');
    }
    this.onUIChange();
    return this.isPausedWaterBreak;
  }

  _assignWaterBreakBenchTargets() {
    const homeBenches = BENCHES.filter((b) => b.teamSlot === 0);
    const awayBenches = BENCHES.filter((b) => b.teamSlot === 1);

    const assignEntity = (ent, teamIdx, slotIdx) => {
      ent.savedBreakPos = { x: ent.x, y: ent.y, anim: ent.anim };
      const pool = teamIdx === this.homeTeamIndex ? homeBenches : awayBenches;
      const bench = pool[slotIdx % pool.length];
      const jitterX = ((slotIdx % 3) - 1) * 18;
      const jitterY = (Math.floor(slotIdx / 3) - 0.5) * 14;
      ent.breakTarget = { x: bench.x + jitterX, y: bench.y + 12 + jitterY };
    };

    const fieldTeamIdx = this.half === 'top' ? this.homeTeamIndex : this.awayTeamIndex;
    const batTeamIdx = this.half === 'top' ? this.awayTeamIndex : this.homeTeamIndex;

    this.fielders.forEach((f, i) => assignEntity(f, fieldTeamIdx, i));
    this.runners.forEach((r, i) => assignEntity(r, batTeamIdx, i));
    if (this.batterEntity) assignEntity(this.batterEntity, batTeamIdx, 7);
  }

  _restoreFromWaterBreak() {
    const restore = (ent) => {
      if (ent && ent.savedBreakPos) {
        ent.x = ent.savedBreakPos.x;
        ent.y = ent.savedBreakPos.y;
        ent.anim = ent.savedBreakPos.anim || 'idle';
        ent.savedBreakPos = null;
        ent.breakTarget = null;
      }
    };
    this.fielders.forEach(restore);
    this.runners.forEach(restore);
    restore(this.batterEntity);
  }

  _startHalfInning(isFirstHalfOfGame = false) {
    this.outs = 0;
    this.balls = 0;
    this.strikes = 0;
    this.fouls = 0;
    this.maxOutsPerHalf = this.lighting.phase === TIME_PHASES.DAYTIME ? 3 : 2;
    this.baseOccupants = { 1: null, 2: null, 3: null };
    this.runners = [];

    // Check if this is "LAST LICKS!!" (bottom of the final scheduled inning!)
    if (!isFirstHalfOfGame && this.half === 'bottom' && this._isScheduledFinalInning()) {
      if (this.lastLicksShownForInning !== this.inning) {
        this.lastLicksShownForInning = this.inning;
        this.banners.showBanner(
          'LAST LICKS!!',
          `${this.teams[this.homeTeamIndex].name}'s final shot at bat!`,
          'lastLicks',
          2.8
        );
        this._coachSay('lastLicks', 'double', 'lastLicks');
      }
    }

    this._prepareNextBatter();
  }

  _isScheduledFinalInning() {
    if (this.streetlightsFinalInning !== null && this.inning >= this.streetlightsFinalInning) {
      return true;
    }
    return this.inning >= 9;
  }

  _spawnHalfInningPositions() {
    const fieldingTeam = this.getFieldingTeam();
    const formation = getDefensiveFormation(fieldingTeam.roster.length);

    this.fielders = formation.map((slot, idx) => {
      const kid = fieldingTeam.roster[idx % fieldingTeam.roster.length];
      return {
        id: kid.id,
        kid,
        teamIndex: this.half === 'top' ? this.homeTeamIndex : this.awayTeamIndex,
        role: slot.role,
        homeX: slot.x,
        homeY: slot.y,
        x: slot.x,
        y: slot.y,
        z: 0,
        vx: 0,
        vy: 0,
        facing: slot.x > 1480 ? -1 : 1,
        anim: 'idle',
        diveTimer: 0
      };
    });

    this.selectedFielder = this.fielders[0]; // Pitcher initially
  }

  _prepareNextBatter() {
    this.balls = 0;
    this.strikes = 0;
    this.fouls = 0;
    this._resetPositionsForPitch();
  }

  _resetPositionsForPitch() {
    this._spawnHalfInningPositions();
    const batter = this.getCurrentBatter();
    const batTeamIdx = this.half === 'top' ? this.awayTeamIndex : this.homeTeamIndex;

    this.batterEntity = batter
      ? {
          id: batter.id,
          kid: batter,
          teamIndex: batTeamIdx,
          x: BATTER_APPROACH.x,
          y: BATTER_APPROACH.y,
          facing: -1,
          anim: 'idle'
        }
      : null;

    // Sync runners array with resting baseOccupants
    this.runners = [];
    for (const b of [1, 2, 3]) {
      const occ = this.baseOccupants[b];
      if (occ) {
        const pos = BASE_COORDS[b];
        this.runners.push({
          id: occ.id,
          kid: occ,
          teamIndex: batTeamIdx,
          startBase: b,
          progress: b,
          targetBase: b,
          x: pos.x,
          y: pos.y,
          vx: 0,
          vy: 0,
          facing: -1,
          anim: 'idle',
          isOnBase: true,
          isOut: false,
          scored: false,
          overranFirst: false,
          taggedUpAfterCatch: true,
          headShotGrace: 0
        });
      }
    }

    const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
    this.ball.attachTo(pitcher);
    this.battingController.resetForPitch();

    // Occasional Toddler Outfield Wander Easter egg before pitch!
    if (this.backgroundLife.maybeStartToddlerWander(this.fielders)) {
      this.state = 'TODDLER_DELAY';
      this.stateTimer = 0;
      this._coachSay('toddlerOnField', 'double');
      this.onUIChange();
      return;
    }

    this._enterPitchReadyState();
  }

  _enterPitchReadyState() {
    if (this.isUserTeamBatting()) {
      this.state = 'PRE_PITCH';
      this.stateTimer = 0.85;
    } else {
      const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
      const pSkill = pitcher?.kid?.stats?.pitching || 7;
      this.pitchUI.aimOffset = 0;
      this.pitchUI.meterPos = 0.15;
      this.pitchUI.meterDir = 1;
      // Smooth-Roll green zone width scales with pitcher's pitching stat!
      this.pitchUI.greenHalfWidth = 0.12 + pSkill * 0.014;
      this.state = 'PLAYER_PITCH_AIM';
      this.stateTimer = 0;
    }
    this.onUIChange();
  }

  /**
   * Main fixed-timestep simulation step (60 Hz).
   */
  update(dt) {
    this.animTime += dt;
    const inputFrame = this.input.poll();

    // Global Pause -> "WATER BREAK!!" shortcut
    if (inputFrame.justPressedPause && !['TITLE', 'ODDS_EVENS', 'GAME_OVER'].includes(this.state)) {
      this.togglePauseWaterBreak();
    }

    this.lighting.update(dt);
    this.banners.update(dt);
    this.sound.updateEveningCrickets(dt, this.lighting.phase === TIME_PHASES.STREETLIGHTS);

    if (this.coachEntity.animTimer > 0) {
      this.coachEntity.animTimer -= dt;
      if (this.coachEntity.animTimer <= 0) this.coachEntity.anim = 'idle';
    }

    // Update camera zoom & center smoothly
    this._updateCamera(dt);

    // If in Pause Water Break, freeze match state while kids run to benches & sip water!
    if (this.isPausedWaterBreak) {
      this._animateWaterBreakEntities(dt);
      return;
    }

    if (this.state === 'TITLE' || this.state === 'ODDS_EVENS' || this.state === 'GAME_OVER') {
      this.backgroundLife.update(dt, {
        isGettingDark: this.lighting.phase !== TIME_PHASES.DAYTIME,
        isNight: this.lighting.phase === TIME_PHASES.STREETLIGHTS,
        ball: null
      });
      return;
    }

    // Step living playground background NPCs & check rare interference
    const bgEvents = this.backgroundLife.update(dt, {
      isGettingDark: this.lighting.phase !== TIME_PHASES.DAYTIME,
      isNight: this.lighting.phase === TIME_PHASES.STREETLIGHTS,
      ball: this.ball
    });
    for (const ev of bgEvents) {
      if (ev.type === 'toddlerCleared' && this.state === 'TODDLER_DELAY') {
        this._enterPitchReadyState();
      } else if (ev.type === 'liveRicochet') {
        this.sound.playPeg();
        this.banners.showCoachBubble(`LIVE RICOCHET OFF THE ${ev.source.toUpperCase()}!`, 2.0);
      } else if (ev.type === 'deadBallInterference') {
        this._handleDeadBallInterference();
        return;
      }
    }

    switch (this.state) {
      case 'TODDLER_DELAY':
        // Waiting for sibling/parent to escort toddler off outfield grass (handled via toddlerCleared event, plus safety cap)
        this.stateTimer += dt;
        if (this.stateTimer > 6.0) {
          this.backgroundLife.activeToddlerWander = null;
          this._enterPitchReadyState();
        }
        break;

      case 'PRE_PITCH':
        // User at bat: can pre-aim while AI pitcher gets set on the mound
        this.battingController.update(dt, inputFrame, true);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this._launchAIPitch();
        }
        break;

      case 'PLAYER_PITCH_AIM':
        this._updatePlayerPitchAim(dt, inputFrame);
        break;

      case 'PLAYER_PITCH_METER':
        this._updatePlayerPitchMeter(dt, inputFrame);
        break;

      case 'PITCHING':
        this._updatePitchInFlight(dt, inputFrame);
        break;

      case 'BALL_IN_PLAY':
        this._updateBallInPlay(dt, inputFrame);
        break;

      case 'PLAY_RESET':
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 && this.pendingResetAction) {
          const fn = this.pendingResetAction;
          this.pendingResetAction = null;
          fn();
        }
        break;

      case 'GATE_EVENT':
        this._updateGateEvent(dt);
        break;

      case 'AUTO_WATER_BREAK':
        this._animateWaterBreakEntities(dt);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 || inputFrame.justPressedA) {
          this._restoreFromWaterBreak();
          this._continueAfterBetweenInningEvents();
        }
        break;
    }
  }

  _updateCamera(dt) {
    const duelStates = ['PRE_PITCH', 'PITCHING', 'PLAYER_PITCH_AIM', 'PLAYER_PITCH_METER'];
    const wantZoom = !this.isPausedWaterBreak && duelStates.includes(this.state);
    this.camera.targetZoom = wantZoom ? 1.44 : 1.0;
    this.camera.targetCx = wantZoom ? 1565 : LOGICAL_WIDTH * 0.5;
    this.camera.targetCy = wantZoom ? 706 : LOGICAL_HEIGHT * 0.5;

    const rate = Math.min(1, dt * 4.5);
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * rate;
    this.camera.cx += (this.camera.targetCx - this.camera.cx) * rate;
    this.camera.cy += (this.camera.targetCy - this.camera.cy) * rate;
  }

  _animateWaterBreakEntities(dt) {
    const move = (ent) => {
      if (!ent || !ent.breakTarget) return;
      const dx = ent.breakTarget.x - ent.x;
      const dy = ent.breakTarget.y - ent.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const step = Math.min(d, 235 * dt);
        ent.x += (dx / d) * step;
        ent.y += (dy / d) * step;
        ent.facing = dx >= 0 ? 1 : -1;
        ent.anim = 'run';
      } else {
        ent.anim = 'waterBreak';
        ent.facing = ent.x > 1600 ? -1 : 1;
      }
    };
    this.fielders.forEach(move);
    this.runners.forEach(move);
    move(this.batterEntity);
  }

  // --- AI & PLAYER PITCHING ---

  _launchAIPitch() {
    const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
    const pSkill = pitcher?.kid?.stats?.pitching || 7;
    if (pitcher) pitcher.anim = 'pitch';

    // Smart AI pitch selection: mixes fast/slow/curve strikes, plus occasional bouncy bait when ahead in count!
    let type = 'fast';
    const r = Math.random();
    const aheadInCount = this.strikes > this.balls;
    if (aheadInCount && r < 0.20) type = 'bouncy';
    else if (r < 0.42) type = 'fast';
    else if (r < 0.72) type = 'curve';
    else if (r < 0.92) type = 'slow';
    else type = 'bouncy';

    // Aim across plate (-25..+25); higher pitching stat paints corners more cleanly
    const spread = this.balls === 3 ? 13 : 25;
    const aimOffset = (Math.random() * 2 - 1) * spread;
    // Occasional accidental bounce by low-pitching-stat AI kids!
    const smoothQuality = Math.random() < (0.04 + (10 - pSkill) * 0.022) ? 0.22 : 0.9;

    this.ball.launchPitch({ type, aimOffset, smoothQuality, pitcherSkill: pSkill });
    this.state = 'PITCHING';
  }

  _updatePlayerPitchAim(dt, inputFrame) {
    if (inputFrame.directPitchIndex !== null) {
      this.pitchUI.typeIndex = inputFrame.directPitchIndex % PITCH_TYPES.length;
    } else if (inputFrame.justPressedPitchCycle || inputFrame.justPressedB) {
      this.pitchUI.typeIndex = (this.pitchUI.typeIndex + 1) % PITCH_TYPES.length;
    }

    // Tap directly on pitch selector cards at bottom of canvas!
    if (inputFrame.canvasTap) {
      const sx = inputFrame.canvasTap.x * LOGICAL_WIDTH;
      const sy = inputFrame.canvasTap.y * LOGICAL_HEIGHT;
      const { cardW, cardH, gap, totalW, bottomMargin } = PITCH_BAR_LAYOUT;
      const barX = (LOGICAL_WIDTH - totalW) * 0.5;
      const barY = LOGICAL_HEIGHT - cardH - bottomMargin;
      if (sy >= barY - 6 && sy <= barY + cardH + 6 && sx >= barX && sx <= barX + totalW) {
        const idx = Math.floor((sx - barX) / (cardW + gap));
        if (idx >= 0 && idx < PITCH_TYPES.length) {
          this.pitchUI.typeIndex = idx;
          return;
        }
      }
    }

    this.pitchUI.aimOffset = Math.max(-36, Math.min(36, this.pitchUI.aimOffset + inputFrame.moveX * 72 * dt));

    if (inputFrame.justPressedA) {
      this.pitchUI.meterPos = 0.08;
      this.pitchUI.meterDir = 1;
      this.state = 'PLAYER_PITCH_METER';
    }
  }

  _updatePlayerPitchMeter(dt, inputFrame) {
    this.pitchUI.meterPos += this.pitchUI.meterDir * 1.55 * dt;
    if (this.pitchUI.meterPos >= 1) {
      this.pitchUI.meterPos = 1;
      this.pitchUI.meterDir = -1;
    } else if (this.pitchUI.meterPos <= 0) {
      this.pitchUI.meterPos = 0;
      this.pitchUI.meterDir = 1;
    }

    // Release A (or tap A again) locks the Smooth-Roll Meter!
    if (inputFrame.justReleasedA || inputFrame.justPressedA) {
      const distFromCenter = Math.abs(this.pitchUI.meterPos - 0.5);
      const inGreen = distFromCenter <= this.pitchUI.greenHalfWidth;
      const smoothQuality = inGreen ? 1.0 : Math.max(0.1, 0.35 - (distFromCenter - this.pitchUI.greenHalfWidth));

      const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
      if (pitcher) pitcher.anim = 'pitch';
      const pType = PITCH_TYPES[this.pitchUI.typeIndex].id;

      this.ball.launchPitch({
        type: pType,
        aimOffset: this.pitchUI.aimOffset,
        smoothQuality,
        pitcherSkill: pitcher?.kid?.stats?.pitching || 7
      });
      this.aiSwingDecided = false;
      this.state = 'PITCHING';
    }
  }

  _updatePitchInFlight(dt, inputFrame) {
    if (this.isUserTeamBatting()) {
      // Human batter controls
      const intent = this.battingController.update(dt, inputFrame, true);
      if (this.battingController.getHUDState().isCharging && this.batterEntity) {
        this.batterEntity.anim = 'kickWindup';
      }
      if (intent.checkedKick && this.batterEntity) {
        this.batterEntity.anim = 'idle';
      }
      if (intent.kickTriggered) {
        this._attemptBatterKick(intent);
        if (this.state === 'BALL_IN_PLAY' || this.state === 'PLAY_RESET') return;
      }
    } else {
      // AI Batter decision when pitch approaches Home Plate!
      const distToPlate = Math.hypot(this.ball.x - BASES.home.x, this.ball.y - BASES.home.y);
      if (!this.aiSwingDecided && distToPlate <= 36) {
        this.aiSwingDecided = true;
        this._evaluateAIBatterSwing();
        if (this.state === 'BALL_IN_PLAY' || this.state === 'PLAY_RESET') return;
      }
    }

    const events = this.ball.update(dt);
    for (const ev of events) {
      if (ev.type === 'bounce') {
        this.sound.playBounce(ev.surface, ev.intensity);
      } else if (ev.type === 'pitchResult') {
        this._handleUncaughtPitchCall(ev);
      } else if (ev.type === 'pitchCaughtByCatcher') {
        const catcher = this.fielders.find((f) => f.role === 'C') || this.fielders[0];
        this.ball.attachTo(catcher);
        this.sound.playCatch();
      }
    }
  }

  _evaluateAIBatterSwing() {
    const batter = this.getCurrentBatter();
    const contact = batter?.stats?.contact || 7;

    // Determine if pitch is an enticing strike or chaseable bouncy/corner pitch
    const axisX = BASES.home.x - MOUND.x;
    const axisY = BASES.home.y - MOUND.y;
    const len = Math.hypot(axisX, axisY);
    const ux = axisX / len;
    const uy = axisY / len;
    const lat = Math.abs((this.ball.x - BASES.home.x) * (-uy) + (this.ball.y - BASES.home.y) * ux);
    const isBouncy = this.ball.isBouncyPitch || this.ball.z > 2.4;

    // Disciplined contact hitters rarely chase bouncies; eager power hitters sometimes bite!
    let swingProb = 0.88;
    if (isBouncy) {
      swingProb = Math.max(0.08, 0.44 - contact * 0.038);
    } else if (lat > 19) {
      swingProb = Math.max(0.12, 0.50 - (lat - 19) * 0.03 - contact * 0.02);
    } else if (this.strikes === 2) {
      swingProb = 0.96; // Protect the plate with 2 strikes!
    }

    if (Math.random() < swingProb) {
      const aimBias = (Math.random() * 1.7 - 0.85);
      const loftBias = (batter?.stats?.kickPower >= 8 ? 0.35 : 0.0) + (Math.random() - 0.5) * 0.7;
      const strength = 0.72 + Math.random() * 0.26;
      this._attemptBatterKick({ aimBias, loftBias, strength });
    }
  }

  _attemptBatterKick(intent) {
    const batter = this.getCurrentBatter();
    if (this.batterEntity) {
      this.batterEntity.x = BASES.home.x + 4;
      this.batterEntity.y = BASES.home.y + 4;
      this.batterEntity.anim = 'kickFollow';
    }

    const contact = evaluateKickContact(this.ball, intent, batter);
    if (!contact.hit) {
      // Whiffed swing & miss! Counts as a Strike!
      this.strikes += 1;
      if (this.strikes >= 3) {
        this._coachSay('strikeOut', 'short');
        this._recordOutAndQueueNext('STRIKE THREE — OUT!');
      } else {
        this._coachSay('strike', 'short');
        this._queueNextPitch(1.0);
      }
      return;
    }

    // Solid rubber kickball PONG!
    this.sound.playKick(intent.strength);
    this.input.rumble(85, 0.4, 0.25);
    this.ball.x = BASES.home.x;
    this.ball.y = BASES.home.y;
    this.ball.launchKick(contact);

    this._beginBallInPlay();
  }

  _handleUncaughtPitchCall(ev) {
    if (this.state !== 'PITCHING') return;

    if (ev.isStrike) {
      this.strikes += 1;
      if (this.strikes >= 3) {
        this._coachSay('strikeOut', 'short');
        this._recordOutAndQueueNext('CALLED STRIKE THREE!');
      } else {
        this._coachSay('strike', 'short');
        this._queueNextPitch(1.1);
      }
    } else {
      this.balls += 1;
      if (this.balls >= 4) {
        this._coachSay('walk', 'short');
        this._awardWalk();
      } else if (ev.reason === 'bouncy') {
        this._coachSay('ballBouncy', 'short', 'noBouncies');
        this._queueNextPitch(1.15);
      } else {
        this._coachSay('ballWide', 'short');
        this._queueNextPitch(1.1);
      }
    }
    this.onUIChange();
  }

  _queueNextPitch(delay = 1.0) {
    this.state = 'PLAY_RESET';
    this.stateTimer = delay;
    this.pendingResetAction = () => {
      this._resetPositionsForPitch();
    };
  }

  _awardWalk() {
    const batter = this.getCurrentBatter();
    const occ = this.baseOccupants;
    let runsScored = 0;

    if (occ[1] && occ[2] && occ[3]) {
      runsScored += 1;
      occ[3] = occ[2];
      occ[2] = occ[1];
      occ[1] = batter;
    } else if (occ[1] && occ[2]) {
      occ[3] = occ[2];
      occ[2] = occ[1];
      occ[1] = batter;
    } else if (occ[1]) {
      occ[2] = occ[1];
      occ[1] = batter;
    } else {
      occ[1] = batter;
    }

    if (runsScored > 0) {
      this._addRunsToBattingTeam(runsScored);
    }

    this.banners.showBanner('BALL FOUR — WALK!', `${batter.name} takes first base!`, 'info', 1.7);
    this._advanceBattingOrder();

    if (this._checkWalkOffVictory()) return;

    this.state = 'PLAY_RESET';
    this.stateTimer = 1.3;
    this.pendingResetAction = () => this._prepareNextBatter();
  }

  // --- BALL IN PLAY: BASERUNNING, FIELDING, CAROMS, THROWING & PEGGING ---

  _beginBallInPlay() {
    this.state = 'BALL_IN_PLAY';
    this.playElapsed = 0;
    this.flyBallCaught = false;
    this.infieldHoldTimer = 0;
    this.userHoldAutoThrowTimer = 0;
    this.backupFielder = null;

    const batter = this.getCurrentBatter();
    const batTeamIdx = this.half === 'top' ? this.awayTeamIndex : this.homeTeamIndex;
    this.batterEntity = null;

    // Add batter as runner starting at Home (startBase = 0 -> targetBase = 1)
    this.runners.push({
      id: batter.id,
      kid: batter,
      teamIndex: batTeamIdx,
      startBase: 0,
      progress: 0.02,
      targetBase: 1,
      x: BASES.home.x,
      y: BASES.home.y,
      vx: 0,
      vy: 0,
      facing: -1,
      anim: 'run',
      isOnBase: false,
      isOut: false,
      scored: false,
      overranFirst: false,
      taggedUpAfterCatch: false,
      headShotGrace: 0
    });

    // Advance forced runners; non-forced runners take cautious lead on fly balls or go on grounders!
    const isHighFly = this.ball.vz > 125;
    const forcedChain = this._computeForcedTargets();
    for (const r of this.runners) {
      if (r.startBase === 0) continue;
      if (forcedChain.has(r.startBase)) {
        r.targetBase = isHighFly ? r.startBase + 0.32 : r.startBase + 1;
        r.taggedUpAfterCatch = false;
      } else {
        r.targetBase = isHighFly ? r.startBase + 0.18 : r.startBase + 1;
        r.taggedUpAfterCatch = false;
      }
      r.isOnBase = false;
    }

    // Auto-select closest fielder to predicted ball trajectory
    this._selectClosestFielderToBall();
    this.onUIChange();
  }

  _computeForcedTargets() {
    // Returns Set of startBases (1, 2, 3) that are forced to advance because every base behind them is occupied
    const forced = new Set();
    const aliveByStart = new Map();
    for (const r of this.runners) {
      if (!r.isOut && !r.scored) aliveByStart.set(r.startBase, r);
    }
    if (aliveByStart.has(0)) {
      if (aliveByStart.has(1)) {
        forced.add(1);
        if (aliveByStart.has(2)) {
          forced.add(2);
          if (aliveByStart.has(3)) {
            forced.add(3);
          }
        }
      }
    }
    return forced;
  }

  /**
   * Predicts where a flying or rolling ball will land / can be intercepted!
   */
  _predictBallInterceptSpot() {
    const b = this.ball;
    let tx = b.x;
    let ty = b.y;
    if (b.z > 2 || b.vz > 18) {
      // Solve z + vz*t - 0.5*390*t^2 = 0 for time until ground landing
      const g = 390;
      const disc = Math.max(0, b.vz * b.vz + 2 * g * Math.max(0, b.z));
      const tLand = Math.min(2.6, (b.vz + Math.sqrt(disc)) / g);
      tx = b.x + b.vx * tLand * 0.94;
      ty = b.y + b.vy * tLand * 0.94;
    } else {
      tx = b.x + b.vx * 0.42;
      ty = b.y + b.vy * 0.42;
    }
    return {
      x: Math.max(68, Math.min(1875, tx)),
      y: Math.max(136, Math.min(922, ty))
    };
  }

  _selectClosestFielderToBall(allowHysteresis = false) {
    if (this.fielders.length === 0) return;
    const target = this._predictBallInterceptSpot();

    const ranked = this.fielders
      .map((f) => {
        const rolePenalty = (f.role === 'C' && distanceFromHome(target.x, target.y) > 155) ? 280 : 0;
        const spd = 152 + (f.kid?.stats?.speed || 7) * 8.5;
        // Rank by estimated time-to-intercept!
        const score = (Math.hypot(f.x - target.x, f.y - target.y) + rolePenalty) / spd;
        return { f, score };
      })
      .sort((a, b) => a.score - b.score);

    const best = ranked[0].f;
    if (allowHysteresis && this.selectedFielder) {
      const curEntry = ranked.find((e) => e.f === this.selectedFielder);
      if (curEntry && curEntry.score <= ranked[0].score + 0.14) {
        this.backupFielder = ranked.find((e) => e.f !== this.selectedFielder && e.f.role !== 'C')?.f || null;
        return;
      }
    }
    this.selectedFielder = best;
    this.backupFielder = ranked.find((e) => e.f !== best && e.f.role !== 'C')?.f || null;
  }

  _updateBallInPlay(dt, inputFrame) {
    this.playElapsed += dt;

    // 1. Step 2.5D Ball & Playground Obstacles
    const ballEvents = this.ball.update(dt, this.runners);
    for (const ev of ballEvents) {
      if (ev.type === 'bounce') {
        this.sound.playBounce(ev.surface, ev.intensity);
        // Once ball hits ground in fair play, holding fly-ball runners take off!
        if (!this.flyBallCaught && (this.ball.lockedFair !== false)) {
          this._releaseHoldingRunnersOnBounce();
        }
      } else if (ev.type === 'chalkPuff') {
        this.backgroundLife.spawnChalkPuff(ev.x, ev.y, ev.colors);
      } else if (ev.type === 'carom') {
        if (ev.source === 'fence' || ev.source === 'backboard') this.sound.playFenceClang();
        if (ev.source === 'tree') this.backgroundLife.spawnLeafBurst(ev.x, ev.y, ev.z);
        if (ev.isCaromCatchable) {
          this.banners.showCoachBubble('LIVE CAROM — CATCH IT BEFORE IT DROPS!', 1.6);
        }
      } else if (ev.type === 'foulBunt') {
        this._handleFoulBall('bunt');
        return;
      } else if (ev.type === 'foulBall') {
        this._handleFoulBall('standard');
        return;
      } else if (ev.type === 'swishHomeRun') {
        this.sound.playSwish();
        this.backgroundLife.spawnSwishSparkles(ev.hoop.rimX, ev.hoop.rimY, ev.hoop.rimZ);
        this._awardAutomaticHomeRun('swishHR', `NOTHING BUT NET!! (${ev.hoop.name})`);
        return;
      } else if (ev.type === 'gapHomeRun') {
        this.sound.playFanfare();
        this._awardAutomaticHomeRun('homeRun', `ROLLED THROUGH THE ${ev.gap.label.toUpperCase()}!`);
        return;
      } else if (ev.type === 'overFenceHomeRun') {
        this.sound.playFanfare();
        this._awardAutomaticHomeRun('homeRun', 'OVER THE CHAIN-LINK FENCE!');
        return;
      } else if (ev.type === 'pegHit') {
        this._handlePegCollision(ev.runner, ev.headShot);
        if (this.state !== 'BALL_IN_PLAY') return;
      }
    }

    // 2. Update Baserunners (Player override + Smart Auto-Run)
    this._updateBaserunners(dt, inputFrame);
    if (this.state !== 'BALL_IN_PLAY') return;

    // 3. Update Fielders (Human manual fielder + AI teammates covering bases / AI defense)
    this._updateFielders(dt, inputFrame);
    if (this.state !== 'BALL_IN_PLAY') return;

    // 4. Check Play Completion (All live runners settled on bases & ball held in infield, or safety timeout)
    this._checkPlayCompletion(dt);
  }

  _releaseHoldingRunnersOnBounce() {
    const forced = this._computeForcedTargets();
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      if (r.startBase === 0 || forced.has(r.startBase) || r.targetBase < r.startBase + 1) {
        r.targetBase = Math.max(Math.ceil(r.targetBase), r.startBase + 1);
      }
    }
  }

  _updateBaserunners(dt, inputFrame) {
    // Player manual baserunning overrides ('RUN!' / 'BACK!')
    if (this.isUserTeamBatting()) {
      if (inputFrame.justPressedAdvance) {
        for (const r of this.runners) {
          if (r.isOut || r.scored) continue;
          if (this.flyBallCaught && !r.taggedUpAfterCatch) continue;
          const nextBase = Math.min(4, Math.floor(r.progress + 0.08) + 1);
          r.targetBase = Math.max(Math.ceil(r.targetBase), nextBase);
          r.overranFirst = false;
        }
      } else if (inputFrame.justPressedRetreat) {
        for (const r of this.runners) {
          if (r.isOut || r.scored) continue;
          if (r.startBase === 0 && r.progress <= 1.02) continue; // Batter must run to 1st
          const backBase = Math.max(r.startBase, Math.floor(r.progress - 0.04));
          r.targetBase = backBase;
        }
      }
    }

    // Smart Auto-Stretch when ball is loose deep in the outfield / basketball courts!
    const ballDistFromDiamond = Math.hypot(this.ball.x - MOUND.x, this.ball.y - MOUND.y);
    if (!this.flyBallCaught && this.ball.groundBounces > 0 && this.ball.mode === 'inPlay' && ballDistFromDiamond > 330) {
      for (const r of this.runners) {
        if (r.isOut || r.scored) continue;
        if (Math.abs(r.progress - r.targetBase) < 0.08 && r.targetBase < 4) {
          // Check that no teammate is holding at targetBase + 1
          const nextB = r.targetBase + 1;
          const blocked = nextB < 4 && this.runners.some((o) => o !== r && !o.isOut && !o.scored && o.targetBase <= nextB && o.progress > r.progress);
          if (!blocked && (ballDistFromDiamond > 460 || r.targetBase === 1)) {
            r.targetBase = nextB;
            r.overranFirst = false;
          }
        }
      }
    }

    // Move each runner along basepaths
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      if (r.headShotGrace > 0) r.headShotGrace -= dt;

      const spdStat = r.kid?.stats?.speed || 7;
      const pxPerSec = 148 + spdStat * 8.5;
      // Average basepath leg is ~235px
      const baseUnitsPerSec = pxPerSec / 235;

      const diff = r.targetBase - r.progress;
      if (Math.abs(diff) > 0.012) {
        const dir = Math.sign(diff);
        // Prevent passing lead runner on basepaths
        const maxAllowed = this._getMaxRunnerProgressBehindTeammates(r);
        const step = dir * Math.min(Math.abs(diff), baseUnitsPerSec * dt);
        r.progress = Math.min(maxAllowed, Math.max(0, r.progress + step));
        r.anim = 'run';

        const prevX = r.x;
        const prevY = r.y;
        const pos = interpolateBasepath(r.progress);
        r.x = pos.x;
        r.y = pos.y;
        r.vx = (r.x - prevX) / Math.max(0.001, dt);
        r.vy = (r.y - prevY) / Math.max(0.001, dt);
        if (Math.abs(r.vx) > 2) r.facing = r.vx >= 0 ? 1 : -1;
        r.isOnBase = false;
      } else {
        r.progress = r.targetBase;
        const pos = interpolateBasepath(r.progress);
        r.x = pos.x;
        r.y = pos.y;
        r.vx = 0;
        r.vy = 0;
        r.anim = 'idle';

        const isIntegerBase = Math.abs(r.progress - Math.round(r.progress)) < 0.02;
        r.isOnBase = isIntegerBase;

        if (isIntegerBase) {
          const baseNum = Math.round(r.progress);
          if (baseNum === 1 && r.startBase === 0) {
            r.overranFirst = true; // Safely reached 1st base!
          }
          if (this.flyBallCaught && baseNum === r.startBase) {
            r.taggedUpAfterCatch = true; // Completed tag-up!
          }
          if (baseNum >= 4) {
            // SCORED A RUN!!
            r.scored = true;
            r.isOnBase = true;
            this._addRunsToBattingTeam(1);
            this.sound.playFanfare();
            if (this._checkWalkOffVictory()) return;
          }
        }
      }
    }
  }

  _getMaxRunnerProgressBehindTeammates(runner) {
    let ceiling = 4.0;
    for (const other of this.runners) {
      if (other === runner || other.isOut || other.scored) continue;
      if (other.startBase > runner.startBase) {
        ceiling = Math.min(ceiling, other.progress - 0.14);
      }
    }
    return ceiling;
  }

  _updateFielders(dt, inputFrame) {
    const userFielding = !this.isUserTeamBatting();
    const hasManualMove = userFielding && Math.hypot(inputFrame.moveX, inputFrame.moveY) > 0.08;

    // Continuously keep the best-positioned fielder tracking the ball (unless user is actively steering/diving!)
    if (this.ball.mode === 'inPlay' && !hasManualMove && (!this.selectedFielder || this.selectedFielder.diveTimer <= 0)) {
      this._selectClosestFielderToBall(true);
    }

    // Allow Dive (when near ball) or manual fielder switch with B / Shift!
    if (userFielding && this.ball.mode !== 'held' && inputFrame.justPressedB && this.selectedFielder) {
      const distToBall = Math.hypot(this.selectedFielder.x - this.ball.x, this.selectedFielder.y - this.ball.y);
      if (distToBall < 105 && this.selectedFielder.diveTimer <= 0) {
        // DIVE / LUNGING CATCH!
        this.selectedFielder.diveTimer = 0.38;
        const dx = this.ball.x - this.selectedFielder.x;
        const dy = this.ball.y - this.selectedFielder.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        this.selectedFielder.vx = (dx / d) * 315;
        this.selectedFielder.vy = (dy / d) * 315;
      } else {
        this._selectClosestFielderToBall(false);
      }
    }

    const interceptSpot = this._predictBallInterceptSpot();
    // Assign base-covering roles to non-chasing teammates!
    const baseCoverMap = this._assignBaseCoverers();

    for (const f of this.fielders) {
      const spdStat = f.kid?.stats?.speed || 7;
      const moveSpeed = 152 + spdStat * 8.5;

      if (f.diveTimer > 0) {
        f.diveTimer -= dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.anim = 'dive';
      } else if (this.ball.mode === 'held' && this.ball.holder === f) {
        // Fielder currently holding the ball!
        f.anim = 'idle';
        if (userFielding) {
          if (hasManualMove) {
            this.userHoldAutoThrowTimer = 0;
            f.x += inputFrame.moveX * moveSpeed * 0.9 * dt;
            f.y += inputFrame.moveY * moveSpeed * 0.9 * dt;
            f.anim = 'run';
            if (Math.abs(inputFrame.moveX) > 0.05) f.facing = inputFrame.moveX >= 0 ? 1 : -1;
          } else {
            // Auto-step onto an adjacent forced base (<56px), or auto-throw after 1.45s if player doesn't manually throw/peg!
            const nearForcedPos = this._findNearbyForcedBasePos(f, 56);
            if (nearForcedPos) {
              this._moveEntityToward(f, nearForcedPos.x, nearForcedPos.y, moveSpeed * 0.95 * dt);
            } else {
              this.userHoldAutoThrowTimer += dt;
              if (this.userHoldAutoThrowTimer >= 1.45) {
                this.userHoldAutoThrowTimer = 0;
                const smartBase = this._pickSmartThrowBase();
                if (smartBase) {
                  this._throwToBase(f, smartBase, f.kid?.stats?.arm || 7);
                }
              }
            }
          }
          this._handlePlayerFielderWithBallInput(f, inputFrame);
        } else {
          this._handleAIFielderWithBall(f, dt, moveSpeed);
        }
      } else if (f === this.selectedFielder && this.ball.mode !== 'held' && this.ball.mode !== 'throw') {
        // Primary ball chaser: Automatic Fielding runs straight to predicted intercept spot unless user manually steers!
        if (userFielding && hasManualMove) {
          f.x += inputFrame.moveX * moveSpeed * 1.06 * dt;
          f.y += inputFrame.moveY * moveSpeed * 1.06 * dt;
          f.anim = 'run';
          if (Math.abs(inputFrame.moveX) > 0.05) f.facing = inputFrame.moveX >= 0 ? 1 : -1;
        } else {
          this._moveEntityToward(f, interceptSpot.x, interceptSpot.y, moveSpeed * dt);
        }
      } else if (
        f === this.backupFielder &&
        this.ball.mode === 'inPlay' &&
        !baseCoverMap.has(f)
      ) {
        // Secondary backup outfielder trails toward the ball to back up deep bounces/caroms!
        this._moveEntityToward(f, interceptSpot.x, interceptSpot.y, moveSpeed * 0.85 * dt);
      } else if (baseCoverMap.has(f)) {
        const basePos = baseCoverMap.get(f);
        this._moveEntityToward(f, basePos.x, basePos.y, moveSpeed * 0.95 * dt);
      } else {
        // Drift back toward home position
        this._moveEntityToward(f, f.homeX, f.homeY, moveSpeed * 0.65 * dt);
      }

      // Clamp fielders inside outer playground fence bounds
      f.x = Math.max(60, Math.min(1885, f.x));
      f.y = Math.max(132, Math.min(928, f.y));

      // Check Catch / Scoop / Throw reception
      this._checkFielderBallPickup(f);
      if (this.state !== 'BALL_IN_PLAY') return;

      // Check Base Force-Outs, Tag-Up Appeal Outs & Runner Tag-Outs if holding ball!
      if (this.ball.mode === 'held' && this.ball.holder === f) {
        this._checkHolderBaseAndTagOuts(f);
        if (this.state !== 'BALL_IN_PLAY') return;
      }
    }
  }

  _assignBaseCoverers() {
    const map = new Map();
    const targets = [
      { key: 'first', pos: BASES.first },
      { key: 'second', pos: BASES.second },
      { key: 'third', pos: BASES.third },
      { key: 'home', pos: BASES.home }
    ];
    const used = new Set();
    if (this.selectedFielder && this.ball.mode === 'inPlay') used.add(this.selectedFielder);
    if (this.ball.holder) used.add(this.ball.holder);

    for (const t of targets) {
      let best = null;
      let bestD = Infinity;
      for (const f of this.fielders) {
        if (used.has(f)) continue;
        const d = Math.hypot(f.x - t.pos.x, f.y - t.pos.y);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      if (best) {
        used.add(best);
        map.set(best, t.pos);
      }
    }
    return map;
  }

  _checkFielderBallPickup(fielder) {
    if (this.ball.mode === 'held' || this.ball.mode === 'dead') return;
    if (this.ball.mode === 'throw' && this.ball.throwerId === fielder.id) return;
    if (this.ball.mode === 'peg' && this.ball.throwerId === fielder.id) return;

    const reach = fielder.diveTimer > 0 ? 33 : 24;
    const dist = Math.hypot(fielder.x - this.ball.x, fielder.y - this.ball.y);
    if (dist > reach || this.ball.z > 42) return;

    // 1. Receiving a teammate's throw!
    if (this.ball.mode === 'throw') {
      const targetBaseName = this.ball.throwTargetBase;
      this.ball.attachTo(fielder);
      this.selectedFielder = fielder;
      this.sound.playCatch();
      // If a runner JUST arrived safely on that target base ahead of the throw, Coach calls "SAFE!"
      if (targetBaseName && BASES[targetBaseName]) {
        const bPos = BASES[targetBaseName];
        const safeRunner = this.runners.find((r) => !r.isOut && !r.scored && r.isOnBase && Math.hypot(r.x - bPos.x, r.y - bPos.y) < 18);
        if (safeRunner && Math.hypot(fielder.x - bPos.x, fielder.y - bPos.y) < 28) {
          this._coachSay('safe', null);
        }
      }
      return;
    }

    // 2. Fly-Out OR Playground 1-Carom Catch Out!
    if (this.ball.mode === 'inPlay' && this.ball.groundBounces === 0) {
      const isPureFly = this.ball.caromCount === 0;
      const isLegalCarom = this.ball.isCaromCatchable; // 1 carom off fence, tree, or backboard!
      if (isPureFly || isLegalCarom) {
        this.ball.attachTo(fielder);
        this.selectedFielder = fielder;
        this.sound.playCatch();
        this._handleCaughtFlyOrCarom(fielder, isLegalCarom);
        return;
      }
    }

    // 3. Grounder / Bounced Ball Scoop!
    if (this.ball.z <= 27) {
      const dHome = distanceFromHome(this.ball.x, this.ball.y);
      // Check Minimum-Kick Bunt Line ("No cheap bunts") & Foul territory before 1st/3rd base!
      if (this.ball.lockedFair === null) {
        if (dHome < MIN_KICK_BUNT_RADIUS) {
          this._handleFoulBall('bunt');
          return;
        }
        if (!isFairTerritory(this.ball.x, this.ball.y)) {
          this._handleFoulBall('standard');
          return;
        }
        this.ball.lockedFair = true;
      }

      this.ball.attachTo(fielder);
      this.selectedFielder = fielder;
      this.userHoldAutoThrowTimer = 0;
      this.sound.playCatch();
    }
  }

  _findNearbyForcedBasePos(holder, maxRadius = 56) {
    const forced = this._computeForcedTargets();
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const dest = r.startBase === 0 ? 1 : (forced.has(r.startBase) ? r.startBase + 1 : null);
      if (dest && r.progress < dest - 0.01) {
        const bPos = BASE_COORDS[dest];
        if (Math.hypot(holder.x - bPos.x, holder.y - bPos.y) <= maxRadius) {
          return bPos;
        }
      }
    }
    return null;
  }

  _handleCaughtFlyOrCarom(fielder, wasCarom) {
    this.flyBallCaught = true;
    const batterRunner = this.runners.find((r) => r.startBase === 0);
    if (batterRunner && !batterRunner.isOut) {
      batterRunner.isOut = true;
    }

    if (wasCarom) {
      const srcLabel = (this.ball.caromSource || 'fence').toUpperCase();
      this.banners.showBanner('CAROM CATCH — OUT!!', `${fielder.kid.name} snagged it off the ${srcLabel} before it touched ground!`, 'carom', 2.3);
      this._coachSay('caromOut', 'double');
    } else {
      this._coachSay('out', 'short');
    }

    this._advanceBattingOrder();
    const endedHalf = this._incrementOuts();
    if (endedHalf) return;

    // Any existing baserunners who haven't tagged up must retreat back to their startBase!
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      if (r.progress > r.startBase + 0.03) {
        r.taggedUpAfterCatch = false;
        r.targetBase = r.startBase;
      } else {
        r.taggedUpAfterCatch = true;
      }
    }
  }

  _handlePlayerFielderWithBallInput(holder, inputFrame) {
    const arm = holder.kid?.stats?.arm || 7;

    // 1. Direct Touchscreen / Mouse Tap on a Base or Off-Base Runner!
    if (inputFrame.canvasTap) {
      const worldPt = this._screenNormToWorld(inputFrame.canvasTap.x, inputFrame.canvasTap.y);
      // Check runner tap -> PEG!
      for (const r of this.runners) {
        if (!r.isOut && !r.scored && !r.isOnBase && Math.hypot(worldPt.x - r.x, worldPt.y - r.y) < 38) {
          this.ball.launchPegAtRunner(holder, r, arm);
          return;
        }
      }
      // Check base tap -> THROW TO BASE!
      for (const [bName, bPos] of Object.entries(BASES)) {
        if (Math.hypot(worldPt.x - bPos.x, worldPt.y - bPos.y) < 52) {
          this._throwToBase(holder, bName, arm);
          return;
        }
      }
    }

    // 2. Secondary Button (B / Shift / F / Right-Click) -> PEG Nearest Off-Base Runner!
    if (inputFrame.justPressedB) {
      const targetRunner = this.getNearestExposedRunner(holder);
      if (targetRunner) {
        this.ball.launchPegAtRunner(holder, targetRunner, arm);
        return;
      }
    }

    // 3. Direction + Primary (A / Space) -> Throw to Base (Right=1st, Up=2nd, Left=3rd, Down=Home)!
    if (inputFrame.justPressedA) {
      const mx = inputFrame.moveX;
      const my = inputFrame.moveY;
      let targetBase = null;
      if (Math.hypot(mx, my) > 0.25) {
        if (Math.abs(mx) >= Math.abs(my)) {
          targetBase = mx > 0 ? 'first' : 'third';
        } else {
          targetBase = my < 0 ? 'second' : 'home';
        }
      } else {
        // Smart lead force/play base if A tapped without direction!
        targetBase = this._pickSmartThrowBase();
      }
      if (targetBase) {
        this._throwToBase(holder, targetBase, arm);
      }
    }
  }

  _handleAIFielderWithBall(holder, dt, moveSpeed) {
    const arm = holder.kid?.stats?.arm || 7;

    // 1. If standing right near a forced base or untagged runner, step on base / tag directly!
    const forced = this._computeForcedTargets();
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const forcedDest = r.startBase === 0 ? 1 : (forced.has(r.startBase) ? r.startBase + 1 : null);
      if (forcedDest) {
        const bPos = BASE_COORDS[forcedDest];
        if (Math.hypot(holder.x - bPos.x, holder.y - bPos.y) < 82) {
          this._moveEntityToward(holder, bPos.x, bPos.y, moveSpeed * dt);
          return;
        }
      }
      if (!r.isOnBase && !r.overranFirst && Math.hypot(holder.x - r.x, holder.y - r.y) < 62) {
        this._moveEntityToward(holder, r.x, r.y, moveSpeed * 1.05 * dt);
        return;
      }
    }

    // 2. High-arm AI kids occasionally go for a juicy close-range PEG!
    const exposed = this.getNearestExposedRunner(holder);
    if (exposed && arm >= 7 && Math.hypot(holder.x - exposed.x, holder.y - exposed.y) < 210 && Math.random() < 0.08) {
      this.ball.launchPegAtRunner(holder, exposed, arm);
      return;
    }

    // 3. Throw to smartest play base (or relay to pitcher in infield if all runners are already on base!)
    const smartBase = this._pickSmartThrowBase();
    if (smartBase) {
      const bPos = BASES[smartBase];
      if (Math.hypot(holder.x - bPos.x, holder.y - bPos.y) > 35) {
        this._throwToBase(holder, smartBase, arm);
      }
    } else if (Math.hypot(holder.x - MOUND.x, holder.y - MOUND.y) > 190) {
      // Return ball to pitcher on the mound
      const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
      if (pitcher && pitcher !== holder) {
        this.ball.launchThrowToBase(holder, 'mound', { x: pitcher.x, y: pitcher.y }, arm);
      }
    }
  }

  _pickSmartThrowBase() {
    // Check tag-up double play appeal first if fly ball was caught!
    if (this.flyBallCaught) {
      for (const r of this.runners) {
        if (!r.isOut && !r.scored && !r.taggedUpAfterCatch) {
          return ['', 'first', 'second', 'third'][r.startBase] || 'first';
        }
      }
    }

    // Otherwise check lead advancing runner!
    const moving = this.runners
      .filter((r) => !r.isOut && !r.scored && !r.isOnBase)
      .sort((a, b) => b.targetBase - a.targetBase);

    if (moving.length > 0) {
      const dest = Math.min(4, Math.max(1, Math.ceil(moving[0].targetBase)));
      return ['', 'first', 'second', 'third', 'home'][dest];
    }
    return null;
  }

  _throwToBase(holder, baseName, arm) {
    const bPos = BASES[baseName];
    if (!bPos) return;
    if (Math.hypot(holder.x - bPos.x, holder.y - bPos.y) < 22) return; // Already at that base!
    this.ball.launchThrowToBase(holder, baseName, bPos, arm);
  }

  getNearestExposedRunner(fromEntity) {
    let best = null;
    let bestD = Infinity;
    for (const r of this.runners) {
      if (r.isOut || r.scored || r.isOnBase || r.overranFirst || r.headShotGrace > 0) continue;
      const d = Math.hypot(r.x - fromEntity.x, r.y - fromEntity.y);
      if (d < bestD) {
        bestD = d;
        best = r;
      }
    }
    return best;
  }

  _checkHolderBaseAndTagOuts(holder) {
    const forced = this._computeForcedTargets();

    // 1. Check Base Force-Outs & Post-Catch Tag-Up Appeal Outs
    for (let b = 1; b <= 4; b++) {
      const bPos = BASE_COORDS[b];
      if (Math.hypot(holder.x - bPos.x, holder.y - bPos.y) <= 23) {
        for (const r of this.runners) {
          if (r.isOut || r.scored) continue;

          // A. Tag-up appeal out after fly/carom catch!
          if (this.flyBallCaught && !r.taggedUpAfterCatch && r.startBase === b && r.progress > b + 0.02) {
            r.isOut = true;
            this._coachSay('out', 'double');
            this.banners.showCoachBubble('DOUBLED OFF BASE — OUT!', 2.0);
            if (this._incrementOuts()) return;
          }

          // B. Standard Force-Out at base b!
          const isForcedToB = !this.flyBallCaught && (
            (b === 1 && r.startBase === 0) ||
            (b > 1 && r.startBase === b - 1 && forced.has(r.startBase))
          );
          if (isForcedToB && r.progress < b - 0.01) {
            r.isOut = true;
            if (r.startBase === 0) this._advanceBattingOrder();
            this._coachSay('out', 'short');
            if (this._incrementOuts()) return;
          }
        }
      }
    }

    // 2. Check Direct Physical Tag-Out on an Off-Base Runner
    for (const r of this.runners) {
      if (r.isOut || r.scored || r.isOnBase || r.overranFirst) continue;
      if (Math.hypot(holder.x - r.x, holder.y - r.y) <= 18) {
        r.isOut = true;
        if (r.startBase === 0) this._advanceBattingOrder();
        this._coachSay('out', 'short');
        if (this._incrementOuts()) return;
      }
    }
  }

  _handlePegCollision(runner, headShot) {
    this.sound.playPeg();
    this.input.rumble(110, 0.55, 0.35);

    if (headShot) {
      // Sol Bloom Head-Shot Protection Rule: high throw above shoulders = SAFE!
      runner.headShotGrace = 1.4;
      this._coachSay('headShotSafe', 'double');
      this.banners.showBanner('HEAD SHOT — SAFE!!', `${runner.kid.name} stays alive on the basepaths!`, 'info', 2.0);
      return;
    }

    runner.isOut = true;
    if (runner.startBase === 0) this._advanceBattingOrder();
    this._coachSay('pegOut', 'short');
    this.banners.showBanner('PEGGED — OUT!!', `Clean below-the-shoulders peg on ${runner.kid.name}!`, 'info', 1.9);
    this._incrementOuts();
  }

  _checkPlayCompletion(dt) {
    const liveRunners = this.runners.filter((r) => !r.isOut && !r.scored);
    const allSettled = liveRunners.every((r) => r.isOnBase);

    const holderNearInfield = this.ball.mode === 'held' && this.ball.holder &&
      Math.hypot(this.ball.holder.x - MOUND.x, this.ball.holder.y - MOUND.y) < 340;

    if ((allSettled && holderNearInfield) || (liveRunners.length === 0 && this.ball.mode === 'held')) {
      this.infieldHoldTimer += dt;
      if (this.infieldHoldTimer >= 0.55) {
        this._commitRunnersAndNextBatter();
      }
    } else {
      this.infieldHoldTimer = 0;
    }

    // Safety watchdog if a loose ball takes > 13s
    if (this.playElapsed > 13.5 && allSettled) {
      this._commitRunnersAndNextBatter();
    }
  }

  _commitRunnersAndNextBatter() {
    // If batter wasn't put out during the play, advance batting order now
    const batterRunner = this.runners.find((r) => r.startBase === 0);
    if (batterRunner && !batterRunner.isOut) {
      this._advanceBattingOrder();
    }

    this.baseOccupants = { 1: null, 2: null, 3: null };
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const b = Math.max(1, Math.min(3, Math.round(r.progress)));
      this.baseOccupants[b] = r.kid;
    }

    this.state = 'PLAY_RESET';
    this.stateTimer = 0.75;
    this.pendingResetAction = () => this._prepareNextBatter();
    this.onUIChange();
  }

  // --- FOULS, HOME RUNS, INTERFERENCE & OUTS ---

  _handleFoulBall(kind /* 'bunt' | 'standard' */) {
    this.ball.mode = 'dead';
    this.fouls += 1;

    // Sol Bloom 5-Foul Rule: first 2 fouls can count as strikes; 5th total foul is an Out!
    if (this.fouls >= 5) {
      this._coachSay('foulOut', 'double');
      this.banners.showBanner('5TH FOUL — OUT!!', 'Sol Bloom 5-Foul Limit reached!', 'info', 2.0);
      this._recordOutAndQueueNext('FIFTH FOUL — OUT!');
      return;
    }

    if (this.strikes < 2) {
      this.strikes += 1;
    }

    if (kind === 'bunt') {
      this._coachSay('foulBunt', 'short');
      this.banners.showBanner('SHORT OF THE LINE — FOUL!', `No cheap bunts! (Foul ${this.fouls} of 5)`, 'info', 1.8);
    } else {
      this._coachSay('foul', 'short');
    }

    this._queueNextPitch(1.2);
    this.onUIChange();
  }

  _awardAutomaticHomeRun(themeKey, subtitle) {
    this.ball.mode = 'dead';
    const liveCount = this.runners.filter((r) => !r.isOut && !r.scored).length;
    const runs = Math.max(1, liveCount);
    const batter = this.getCurrentBatter();

    this._addRunsToBattingTeam(runs);
    this.baseOccupants = { 1: null, 2: null, 3: null };
    this.runners = [];
    this._advanceBattingOrder();

    const title = runs === 4 ? 'GRAND SLAM HOME RUN!!' : (runs > 1 ? `${runs}-RUN HOME RUN!!` : 'HOME RUN!!');
    this.banners.showBanner(title, `${batter.name} "${batter.nickname}" — ${subtitle}`, themeKey, 2.8);
    this._coachSay(themeKey === 'swishHR' ? 'swishHR' : 'homeRun', 'long');
    this.input.rumble(220, 0.75, 0.5);

    if (this._checkWalkOffVictory()) return;

    this.state = 'PLAY_RESET';
    this.stateTimer = 2.4;
    this.pendingResetAction = () => this._prepareNextBatter();
    this.onUIChange();
  }

  _handleDeadBallInterference() {
    this.ball.mode = 'dead';
    this._coachSay('interference', 'double');
    this.banners.showBanner('PLAYGROUND INTERFERENCE!', 'Dead Ball — Everybody advances one base!', 'info', 2.4);

    // Advance every live runner 1 base from their startBase!
    const nextOcc = { 1: null, 2: null, 3: null };
    let runs = 0;
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const dest = r.startBase + 1;
      if (dest >= 4) runs += 1;
      else nextOcc[dest] = r.kid;
    }
    this.baseOccupants = nextOcc;
    if (runs > 0) this._addRunsToBattingTeam(runs);
    this._advanceBattingOrder();

    if (this._checkWalkOffVictory()) return;

    this.state = 'PLAY_RESET';
    this.stateTimer = 2.0;
    this.pendingResetAction = () => this._prepareNextBatter();
    this.onUIChange();
  }

  _addRunsToBattingTeam(runs) {
    const team = this.getBattingTeam();
    team.score += runs;
    this.onUIChange();
  }

  _advanceBattingOrder() {
    const team = this.getBattingTeam();
    if (team.roster.length > 0) {
      team.batterIdx = (team.batterIdx + 1) % team.roster.length;
    }
  }

  _checkWalkOffVictory() {
    if (this.half === 'bottom' && this._isScheduledFinalInning()) {
      const home = this.teams[this.homeTeamIndex];
      const away = this.teams[this.awayTeamIndex];
      if (home.score > away.score) {
        this._finishGame('WALK-OFF VICTORY IN LAST LICKS!!');
        return true;
      }
    }
    return false;
  }

  _recordOutAndQueueNext() {
    this._advanceBattingOrder();
    if (this._incrementOuts()) return;
    this.state = 'PLAY_RESET';
    this.stateTimer = 1.25;
    this.pendingResetAction = () => this._prepareNextBatter();
    this.onUIChange();
  }

  /**
   * Increments outs and returns true if the half-inning just ended!
   */
  _incrementOuts() {
    this.outs += 1;
    this.onUIChange();
    if (this.outs >= this.maxOutsPerHalf) {
      this.ball.mode = 'dead';
      this.state = 'PLAY_RESET';
      this.stateTimer = 1.45;
      this.pendingResetAction = () => this._endHalfInning();
      return true;
    }
    return false;
  }

  // --- INNING TRANSITIONS, TIME-OF-DAY, ARRIVALS, DEPARTURES & WATER BREAKS ---

  _endHalfInning() {
    const newPhase = this.lighting.advanceHalfInning();
    this._announceNewLightingPhase(newPhase);

    if (this.half === 'top') {
      // Top half complete! Check if Home team already won in the final scheduled inning
      const home = this.teams[this.homeTeamIndex];
      const away = this.teams[this.awayTeamIndex];
      if (this._isScheduledFinalInning() && home.score > away.score) {
        this._finishGame(`${home.name} wins without needing Last Licks!`);
        return;
      }
      this.half = 'bottom';
      this._startHalfInning();
      return;
    }

    // Full inning complete! Check end-of-game rules:
    const home = this.teams[this.homeTeamIndex];
    const away = this.teams[this.awayTeamIndex];

    // 1. Streetlights locked final inning -> game ALWAYS ends at end of this inning!
    if (this.streetlightsFinalInning !== null && this.inning >= this.streetlightsFinalInning) {
      if (home.score === away.score) {
        this._finishGame('STREETLIGHTS CURFEW — CALLED A PLAYGROUND TIE!');
      } else {
        const winner = home.score > away.score ? home.name : away.name;
        this._finishGame(`${winner} wins under the streetlights!`);
      }
      return;
    }

    // 2. Regulation 9 innings & Max 1 Extra Inning (10th inning cap!)
    if (this.inning >= 9) {
      if (home.score !== away.score) {
        const winner = home.score > away.score ? home.name : away.name;
        this._finishGame(`${winner} wins in ${this.inning} innings!`);
        return;
      }
      if (this.inning >= 10) {
        this._finishGame('END OF THE 10TH — PLAYGROUND TIE GAME!');
        return;
      }
      // Tied after 9 and still light enough -> 1 Extra Inning!
      this.banners.showBanner('EXTRA INNING (10TH)!', 'Tied after 9 — One extra inning max!', 'info', 2.6);
    }

    // Advance to next inning, running between-inning playground events (Water Break, Gate Arrival, or Dusk Departure)!
    this.completedInningNumber = this.inning;
    this.inning += 1;
    this.half = 'top';
    this._runBetweenInningEvents();
  }

  _announceNewLightingPhase(newPhase) {
    if (!newPhase) return;
    if (newPhase === TIME_PHASES.GETTING_DARK) {
      this.maxOutsPerHalf = 2;
      this.banners.showBanner(
        'IT\'S GETTING DARK SOON!',
        'Switching to 2 OUTS per side — Parents starting to call kids home!',
        'gettingDark',
        3.1
      );
      this._coachSay('gettingDark', 'long');
    } else if (newPhase === TIME_PHASES.STREETLIGHTS) {
      this.maxOutsPerHalf = 2;
      if (this.streetlightsFinalInning === null) {
        this.streetlightsFinalInning = this.inning;
      }
      this.banners.showBanner(
        'STREETLIGHTS ARE ON!!',
        'Game ends at the conclusion of this inning!',
        'streetlights',
        3.2
      );
      this._coachSay('streetlights', 'long');
    }
  }

  _runBetweenInningEvents() {
    // 1. Organic "WATER BREAK!!" every ~3 innings (at most TWICE per game!)
    if (
      this.autoWaterBreaksUsed < 2 &&
      (this.completedInningNumber === 3 || this.completedInningNumber === 6)
    ) {
      this.autoWaterBreaksUsed += 1;
      this._spawnHalfInningPositions();
      this._assignWaterBreakBenchTargets();
      this.state = 'AUTO_WATER_BREAK';
      this.stateTimer = 3.8;
      this.banners.showBanner('WATER BREAK!!', 'All players running to the benches for water & snacks!', 'waterBreak', 3.4);
      this._coachSay('waterBreak', 'long', 'waterBreak');
      this.onUIChange();
      return;
    }

    this._continueAfterBetweenInningEvents();
  }

  _continueAfterBetweenInningEvents() {
    // 2. Daytime Random Mid-Game Arrival at the Open Gate! (Joins whichever team has fewer players!)
    if (
      this.lighting.phase === TIME_PHASES.DAYTIME &&
      this.reservePool.length > 0 &&
      Math.min(this.teams[0].roster.length, this.teams[1].roster.length) < 10 &&
      Math.random() < 0.42
    ) {
      const newKid = this.reservePool.shift();
      let targetIdx = 0;
      if (this.teams[0].roster.length < this.teams[1].roster.length) targetIdx = 0;
      else if (this.teams[1].roster.length < this.teams[0].roster.length) targetIdx = 1;
      else targetIdx = Math.random() < 0.5 ? 0 : 1;

      this.teams[targetIdx].roster.push(newKid);
      this._spawnHalfInningPositions();

      this.gateTraveler = {
        kid: newKid,
        teamColor: this.teams[targetIdx].color,
        x: GATE_ENTRY_SPOT.x,
        y: GATE_ENTRY_SPOT.y,
        targetX: 1360,
        targetY: 710,
        facing: 1,
        mode: 'arriving'
      };
      this.banners.showBanner(
        'NEW KID AT THE GATE!',
        `${newKid.name} "${newKid.nickname}" joined ${this.teams[targetIdx].name} (${this.teams[targetIdx].roster.length} players)!`,
        'newKid',
        2.8
      );
      this._coachSay('newKid', 'double');
      this.state = 'GATE_EVENT';
      this.stateTimer = 2.7;
      this.onUIChange();
      return;
    }

    // 3. "Getting Dark Soon" Random Departure (~42% chance per inning, down to 5-player safety floor!)
    if (this.lighting.phase !== TIME_PHASES.DAYTIME && Math.random() < 0.42) {
      const eligible = [0, 1].filter((idx) => this.teams[idx].roster.length > 5);
      if (eligible.length > 0) {
        const leaveTeamIdx = eligible[Math.floor(Math.random() * eligible.length)];
        const team = this.teams[leaveTeamIdx];
        const removePos = Math.floor(Math.random() * team.roster.length);
        const leavingKid = team.roster.splice(removePos, 1)[0];
        if (team.batterIdx >= team.roster.length) team.batterIdx = 0;

        this._spawnHalfInningPositions();
        this.backgroundLife.showParentAtGateCalling(leavingKid.name);

        this.gateTraveler = {
          kid: leavingKid,
          teamColor: team.color,
          x: 1340,
          y: 740,
          targetX: GATE_ENTRY_SPOT.x,
          targetY: GATE_ENTRY_SPOT.y + 15,
          facing: -1,
          mode: 'leaving'
        };
        this.banners.showBanner(
          'GOTTA GO HOME!',
          `${leavingKid.name} got called home for dinner — ${team.name} down to ${team.roster.length} players!`,
          'goingHome',
          2.9
        );
        this._coachSay('kidGoingHome', 'short');
        this.state = 'GATE_EVENT';
        this.stateTimer = 2.8;
        this.onUIChange();
        return;
      }
    }

    this._startHalfInning();
  }

  _updateGateEvent(dt) {
    if (this.gateTraveler) {
      this._moveEntityToward(this.gateTraveler, this.gateTraveler.targetX, this.gateTraveler.targetY, 240 * dt);
    }
    this.stateTimer -= dt;
    if (this.stateTimer <= 0) {
      this.gateTraveler = null;
      this._startHalfInning();
    }
  }

  _finishGame(headline) {
    this.state = 'GAME_OVER';
    this.ball.mode = 'dead';
    const userTeam = this.teams[this.userTeamIndex];
    const cpuTeam = this.teams[this.cpuTeamIndex];
    this.gameOverSummary = {
      headline,
      userScore: userTeam.score,
      cpuScore: cpuTeam.score,
      userTeamName: userTeam.name,
      cpuTeamName: cpuTeam.name,
      inningsPlayed: this.inning,
      endClock: this.lighting.getClockLabel(),
      outcome: userTeam.score > cpuTeam.score ? 'WIN' : userTeam.score < cpuTeam.score ? 'LOSS' : 'TIE'
    };
    this.sound.playWhistle('long');
    this.onUIChange();
  }

  _coachSay(quoteCategory, whistlePattern = 'short', voiceKey = null) {
    const list = this.coachConfig?.quotes?.[quoteCategory] || ['PLAY ON!'];
    const line = list[Math.floor(Math.random() * list.length)];
    this.banners.showCoachBubble(line, 2.6);

    this.coachEntity.anim = quoteCategory.includes('Safe') || quoteCategory === 'safe'
      ? 'callSafe'
      : quoteCategory.includes('Out') || quoteCategory === 'out' || quoteCategory === 'pegOut'
        ? 'callOut'
        : 'whistle';
    this.coachEntity.animTimer = 1.4;

    if (whistlePattern) this.sound.playWhistle(whistlePattern);

    // Every Coach call speaks its synthesized voice clip right after the whistle chirp!
    const clipKey = (voiceKey && this.coachConfig?.voiceClips?.[voiceKey]) ? voiceKey : quoteCategory;
    const whistleDelayMs = whistlePattern === 'long' ? 320 : whistlePattern === 'double' ? 250 : whistlePattern ? 130 : 0;
    this.sound.playCoachCall(clipKey, this.coachConfig?.voiceClips, whistleDelayMs, line);
  }

  _moveEntityToward(ent, tx, ty, maxStep) {
    const dx = tx - ent.x;
    const dy = ty - ent.y;
    const d = Math.hypot(dx, dy);
    if (d <= 2.5) {
      ent.anim = 'idle';
      return true;
    }
    const step = Math.min(d, maxStep);
    ent.x += (dx / d) * step;
    ent.y += (dy / d) * step;
    ent.anim = 'run';
    if (Math.abs(dx) > 0.6) ent.facing = dx >= 0 ? 1 : -1;
    return false;
  }

  _screenNormToWorld(nx, ny) {
    const sx = nx * LOGICAL_WIDTH;
    const sy = ny * LOGICAL_HEIGHT;
    const z = this.camera.zoom;
    const viewW = LOGICAL_WIDTH / z;
    const viewH = LOGICAL_HEIGHT / z;
    const left = Math.max(0, Math.min(LOGICAL_WIDTH - viewW, this.camera.cx - viewW * 0.5));
    const top = Math.max(0, Math.min(LOGICAL_HEIGHT - viewH, this.camera.cy - viewH * 0.5));
    return {
      x: left + (sx / LOGICAL_WIDTH) * viewW,
      y: top + (sy / LOGICAL_HEIGHT) * viewH
    };
  }

  // --- MASTER RENDER PIPELINE ---

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Compute clamped camera viewport
    const z = this.camera.zoom;
    const viewW = LOGICAL_WIDTH / z;
    const viewH = LOGICAL_HEIGHT / z;
    const left = Math.max(0, Math.min(LOGICAL_WIDTH - viewW, this.camera.cx - viewW * 0.5));
    const top = Math.max(0, Math.min(LOGICAL_HEIGHT - viewH, this.camera.cy - viewH * 0.5));

    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-left, -top);

    // 1. Sol Bloom Playground Reference Artwork Background (exact 16:9!)
    if (this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      ctx.fillStyle = '#4d7c4f';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 2. World-space tactical overlays (Minimum-kick bunt line, aim arrow, smooth-roll meter, base/peg prompts)
    renderWorldTacticalOverlays(ctx, this);

    // 3. Y-sorted Characters (Parents, Toddlers, Track Riders, Basketballers, Fielders, Runners, Batter, Coach)
    const { stretch: shadowStretch, angle: shadowAngle } = this.lighting.getShadowParams();
    const isNight = this.lighting.phase === TIME_PHASES.STREETLIGHTS;
    const renderList = [];

    this.backgroundLife.collectRenderables(renderList, shadowStretch, shadowAngle, isNight);

    // Fielders
    for (const f of this.fielders) {
      const teamColor = this.teams[f.teamIndex].color;
      const isSelected = !this.isUserTeamBatting() && f === this.selectedFielder && !this.isPausedWaterBreak;
      const holding = this.ball.mode === 'held' && this.ball.holder === f && !this.isPausedWaterBreak;
      const ageScale = getKidAgeScale(f.kid.age);

      renderList.push({
        y: f.y,
        draw: (c) => drawCharacter(c, {
          x: f.x,
          y: f.y,
          scale: ageScale,
          kind: 'kid',
          appearance: f.kid.appearance,
          facing: f.facing,
          anim: f.anim,
          animTime: this.animTime,
          teamColor,
          isSelected,
          hasBall: holding,
          shadowStretch,
          shadowAngle,
          label: isSelected ? `${f.kid.name} (${f.role})` : null
        })
      });
    }

    // Baserunners
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const teamColor = this.teams[r.teamIndex].color;
      const ageScale = getKidAgeScale(r.kid.age);
      renderList.push({
        y: r.y,
        draw: (c) => drawCharacter(c, {
          x: r.x,
          y: r.y,
          scale: ageScale,
          kind: 'kid',
          appearance: r.kid.appearance,
          facing: r.facing,
          anim: r.anim,
          animTime: this.animTime,
          teamColor,
          isSelected: false,
          hasBall: false,
          shadowStretch,
          shadowAngle
        })
      });
    }

    // Batter at Home Plate
    if (this.batterEntity) {
      const b = this.batterEntity;
      const ageScale = getKidAgeScale(b.kid.age);
      renderList.push({
        y: b.y,
        draw: (c) => drawCharacter(c, {
          x: b.x,
          y: b.y,
          scale: ageScale,
          kind: 'kid',
          appearance: b.kid.appearance,
          facing: b.facing,
          anim: b.anim,
          animTime: this.animTime,
          teamColor: this.teams[b.teamIndex].color,
          isSelected: this.isUserTeamBatting() && !this.isPausedWaterBreak,
          shadowStretch,
          shadowAngle
        })
      });
    }

    // Arriving or Departing Gate Kid
    if (this.gateTraveler) {
      const gt = this.gateTraveler;
      renderList.push({
        y: gt.y,
        draw: (c) => drawCharacter(c, {
          x: gt.x,
          y: gt.y,
          scale: getKidAgeScale(gt.kid.age),
          kind: 'kid',
          appearance: gt.kid.appearance,
          facing: gt.facing,
          anim: 'run',
          animTime: this.animTime,
          teamColor: gt.teamColor,
          shadowStretch,
          shadowAngle,
          label: gt.kid.name
        })
      });
    }

    // Coach (with olive skin, cap, greying temple highlights, button shirt, whistle & blue jeans!)
    renderList.push({
      y: this.coachEntity.y,
      draw: (c) => drawCharacter(c, {
        x: this.coachEntity.x,
        y: this.coachEntity.y,
        kind: 'coach',
        appearance: this.coachConfig.appearance,
        facing: this.coachEntity.facing,
        anim: this.coachEntity.anim,
        animTime: this.animTime,
        shadowStretch,
        shadowAngle,
        label: 'Coach'
      })
    });

    // Sort back-to-front by Y coordinate
    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) {
      item.draw(ctx);
    }

    // 4. Red Rubber Kickball (when in flight / rolling!)
    if (this.ball.mode !== 'held' && this.ball.mode !== 'dead' && !this.isPausedWaterBreak) {
      drawKickball(ctx, this.ball, shadowStretch, shadowAngle);
    }

    // 5. Chalk puffs, tree leaf bursts & swish sparkles
    this.backgroundLife.drawParticles(ctx);

    // 6. Afternoon -> Golden Hour -> Dusk -> Lit Windows & Streetlights Overlay!
    this.lighting.renderWorldLighting(ctx);

    // 7. Coach's world-space speech bubble
    this.banners.renderCoachBubble(ctx, this.coachEntity.x, this.coachEntity.y);

    ctx.restore(); // End world camera transform

    // 8. Screen-space Scoreboard, Count/Foul/Outs & Event Splash Graphics ("LAST LICKS!", "WATER BREAK!", etc.)
    if (this.state !== 'TITLE') {
      renderScreenHUD(ctx, this);
    }
    this.banners.renderScreenBanner(ctx, this.isPausedWaterBreak);
  }
}

function interpolateBasepath(progress) {
  const clamped = Math.max(0, Math.min(4, progress));
  const seg = Math.min(3, Math.floor(clamped));
  const t = clamped - seg;
  const p1 = BASE_COORDS[seg];
  const p2 = BASE_COORDS[seg + 1];
  return {
    x: p1.x + (p2.x - p1.x) * t,
    y: p1.y + (p2.y - p1.y) * t
  };
}
