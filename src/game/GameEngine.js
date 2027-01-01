/**
 * Sol Bloom Kickball — Core Match & Gameplay State Engine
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
  BASKETBALL_HOOPS,
  DEFENSIVE_SHIFTS,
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
import { ChalkScoreboard } from '../ui/ChalkScoreboard.js';
import { SolBloomEasterEgg } from '../ui/SolBloomEasterEgg.js';
import { PITCH_TYPES, PITCH_BAR_LAYOUT, renderWorldTacticalOverlays, renderActiveRoleBadge, renderScreenHUD } from '../ui/HUDRenderer.js';

const BASE_COORDS = [BASES.home, BASES.first, BASES.second, BASES.third, BASES.home];

export class GameEngine {
  constructor({ canvas, bgImage, input, sound, onUIChange, onOpenSolPlaque }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.bgImage = bgImage;
    this.input = input;
    this.sound = sound;
    this.onUIChange = onUIChange || (() => {});
    this.onOpenSolPlaque = onOpenSolPlaque || (() => {});

    this.ball = new BallPhysics();
    this.battingController = new BattingController();
    this.lighting = new LightingSystem();
    this.banners = new BannerOverlay();
    this.chalkScoreboard = new ChalkScoreboard();
    this.backgroundLife = new BackgroundLife();
    this.solBloom = new SolBloomEasterEgg({ sound: this.sound });

    this.animTime = 0;
    this.state = 'TITLE'; // 'TITLE' | 'RPS_SHOOT' | 'BATTER_READY' | 'PRE_PITCH' | 'TODDLER_DELAY' | 'PITCHING' | 'PLAYER_PITCH_AIM' | 'BALL_IN_PLAY' | 'PLAY_RESET' | 'GATE_EVENT' | 'AUTO_WATER_BREAK' | 'GAME_OVER'
    this.stateTimer = 0;
    this.batterPullReadyTimer = 0;
    this.rps = null;

    // Camera (1.0 = full 1920×1080 playground; ~1.44 = pitch/kick duel zoom)
    this.camera = { zoom: 1.0, targetZoom: 1.0, cx: 960, cy: 540, targetCx: 960, targetCy: 540 };

    // Water break pause state
    this.isPausedWaterBreak = false;
    this.autoWaterBreaksUsed = 0;

    // Match length (3 = Blitz, 5 = After-School default, 9 = Classic)
    let savedInn = 5;
    try {
      const n = Number(window.localStorage.getItem('sol_bloom_innings_v1'));
      if ([3, 5, 9].includes(n)) savedInn = n;
    } catch (_) {}
    this.regulationInnings = savedInn;

    // Juice, slow-mo & floating callouts
    this.hitstopTimer = 0;
    this.screenShake = 0;
    this.slowMoTimer = 0;
    this.impactRings = [];
    this.floatingCallouts = [];
    this._shiftPillRect = null;

    this._setupNewRosterAndTeams();
  }

  isCompactScreen() {
    const w = this.canvas?.clientWidth || window.innerWidth || 1280;
    const h = this.canvas?.clientHeight || window.innerHeight || 720;
    return w < 960 || h < 520;
  }

  getPitchBarLayout() {
    if (this.isCompactScreen() || this.input.activeInputDevice === 'touch') {
      const cardW = 224;
      const cardH = 88;
      const gap = 16;
      return {
        cardW,
        cardH,
        gap,
        totalW: cardW * 4 + gap * 3,
        bottomMargin: 28,
        compact: true
      };
    }
    return { ...PITCH_BAR_LAYOUT, compact: false };
  }

  setRegulationInnings(count) {
    if (![3, 5, 9].includes(count)) return;
    this.regulationInnings = count;
    try { window.localStorage.setItem('sol_bloom_innings_v1', String(count)); } catch (_) {}
    this.lighting.resetRandomStart(null, this.regulationInnings);
    this.onUIChange();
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

    // Keep playground regulars prioritized in the active rotation while mixing in random playground drop-ins!
    const regulars = kids.filter((k) => k.isRegular).sort(() => Math.random() - 0.5);
    const dropIns = kids.filter((k) => !k.isRegular).sort(() => Math.random() - 0.5);
    const ordered = [...regulars, ...dropIns];
    const starting16 = ordered.slice(0, 16).sort(() => Math.random() - 0.5);
    const splitIdx = Math.ceil(starting16.length / 2);
    const teamAKids = starting16.slice(0, splitIdx);
    const teamBKids = starting16.slice(splitIdx);
    this.reservePool = ordered.slice(16);

    const pickBestPitcherId = (roster) => {
      const score = (k) => (k.stats?.pitching || 5) + (k.preferredPositions?.includes('P') ? 3 : 0);
      const sorted = [...roster].sort((a, b) => score(b) - score(a));
      return sorted[0]?.id || null;
    };
    const makeStamina = (roster) => Object.fromEntries(roster.map((k) => [k.id, 100]));

    this.teams = [
      {
        name: 'Sol Bloom Blue',
        color: '#38bdf8',
        roster: teamAKids,
        batterIdx: 0,
        score: 0,
        pitcherId: pickBestPitcherId(teamAKids),
        staminaMap: makeStamina(teamAKids)
      },
      {
        name: 'West Side Orange',
        color: '#fb923c',
        roster: teamBKids,
        batterIdx: 0,
        score: 0,
        pitcherId: pickBestPitcherId(teamBKids),
        staminaMap: makeStamina(teamBKids)
      }
    ];

    this.userTeamIndex = 0;
    this.cpuTeamIndex = 1;
    this.homeTeamIndex = 0;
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

    // Team Captain state: Defensive Shift, Pitch Sequencing & Momentum Streaks
    this.userShiftIndex = 0; // index into DEFENSIVE_SHIFTS
    this.lastPitchType = null;
    this.repeatPitchCount = 0;
    this.pitcherStrikeStreak = 0;
    this.teamHitStreak = 0;
    this.pegWindowTimer = 0;
    this.pegWindowActive = false;
    this.sendEmCooldown = 0;
    this.overthrowAwardActive = false;
    this.overthrowTimer = 0;

    // On-base & active runners
    this.baseOccupants = { 1: null, 2: null, 3: null };
    this.runners = [];
    this.fielders = [];
    this.coachFielder = null;
    this.isCoachFielding = false;
    this.coachFieldingAnnouncedTeams = new Set();
    this.selectedFielder = null;
    this.batterEntity = null;
    this.gateTraveler = null;

    // Slingshot Pitching UI state
    this.pitchUI = {
      typeIndex: 0,
      aimOffset: 0,
      slingshotActive: false,
      slingshotSource: null, // 'drag' | 'key'
      slingshotPull: 0,
      slingshotOverPulled: false,
      slingshotLabel: ''
    };

    this.hitstopTimer = 0;
    this.screenShake = 0;
    this.slowMoTimer = 0;
    this.impactRings = [];
    this.floatingCallouts = [];

    this.gameOverSummary = null;
    this.lighting.resetRandomStart(null, this.regulationInnings);
    this.maxOutsPerHalf = this.lighting.phase === TIME_PHASES.DAYTIME ? 3 : 2;
    this._spawnHalfInningPositions();
  }

  getActivePitcher(team = this.getFieldingTeam()) {
    if (!team || team.roster.length === 0) return null;
    return team.roster.find((k) => k.id === team.pitcherId) || team.roster[0];
  }

  getPitcherStamina(team = this.getFieldingTeam()) {
    const p = this.getActivePitcher(team);
    if (!p) return 100;
    if (team.staminaMap[p.id] === undefined) team.staminaMap[p.id] = 100;
    return team.staminaMap[p.id];
  }

  swapUserPitcher(kidId) {
    const userTeam = this.teams[this.userTeamIndex];
    if (!userTeam.roster.some((k) => k.id === kidId)) return false;
    userTeam.pitcherId = kidId;
    this.pitcherStrikeStreak = 0;
    if (!this.isUserTeamBatting()) {
      this._spawnHalfInningPositions();
      const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
      if (this.ball.mode === 'held') this.ball.attachTo(pitcher);
      const swapLabel = this.solBloom.congressmanMode
        ? `LEND-LEASE: ${pitcher.kid.name.toUpperCase()}!`
        : `NEW PITCHER: ${pitcher.kid.name.toUpperCase()}!`;
      this._spawnFloatingCallout(MOUND.x, MOUND.y - 68, swapLabel, '#38bdf8');
      if (this.solBloom.congressmanMode) {
        this.banners.showBanner('🏛️ LEND-LEASE!', `Fresh arm ${pitcher.kid.name} takes the mound!`, 'info', 2.0);
      }
    }
    this.onUIChange();
    return true;
  }

  toggleCongressmanMode() {
    const enabled = this.solBloom.toggleCongressmanMode(this.banners);
    this.onUIChange();
    return enabled;
  }

  cycleUserDefensiveShift(dir = 1) {
    this.userShiftIndex = (this.userShiftIndex + dir + DEFENSIVE_SHIFTS.length) % DEFENSIVE_SHIFTS.length;
    const shift = DEFENSIVE_SHIFTS[this.userShiftIndex];
    if (!this.isUserTeamBatting() && this.state === 'PLAYER_PITCH_AIM') {
      this._spawnHalfInningPositions();
      const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
      if (this.ball.mode === 'held') this.ball.attachTo(pitcher);
      this._spawnFloatingCallout(1360, 480, `SHIFT: ${shift.label.toUpperCase()}!`, '#fde047');
    }
    this.onUIChange();
    return shift;
  }

  getBatterScoutingTell(kid) {
    if (!kid) return '';
    const { kickPower = 7, contact = 7, speed = 7 } = kid.stats || {};
    if (contact >= 9 && kickPower <= 6) return 'Patient Eye • Rarely Chases Bouncies';
    if (kickPower >= 9) return 'Big Boot • Loves Fastballs, Chases Bouncies';
    if (speed >= 9) return 'Speed Demon • Weak vs. Changeups';
    if (kid.footedness === 'L') return 'Lefty Pull Threat • Try Outside Curves';
    if (kid.age <= 7) return 'Small Zone • Throw Smooth Strikes';
    return 'Balanced Kicker • Mix Speeds to Fool \'Em';
  }

  _spawnImpactRing(x, y, color = '#fde047', maxRadius = 64) {
    this.impactRings.push({ x, y, r: 8, maxRadius, color, life: 0.32, maxLife: 0.32 });
  }

  _spawnFloatingCallout(x, y, text, color = '#fde047') {
    this.floatingCallouts.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
  }

  /**
   * Transitions from Title Screen into Sol Bloom's pre-game Rock, Paper, Scissors (best of 1)!
   * Winner chooses whether to bat or pitch first; ties shoot again.
   */
  beginRpsShoot() {
    this._setupNewRosterAndTeams();
    this.rps = {
      phase: 'THROWING', // 'THROWING' | 'CHOOSE_SIDE' | 'CPU_CHOSE'
      throwCount: 0,
      lastRound: null,
      winner: null,
      cpuChoseSide: null
    };
    this.state = 'RPS_SHOOT';
    this.onUIChange();
  }

  /**
   * Play one throw of Rock, Paper, Scissors (best of 1). Ties replay until someone wins.
   */
  playRpsRound(userMove /* 'rock' | 'paper' | 'scissors' */) {
    if (this.state !== 'RPS_SHOOT' || !this.rps || this.rps.phase !== 'THROWING') return null;
    const moves = ['rock', 'paper', 'scissors'];
    if (!moves.includes(userMove)) return null;

    const labels = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const verbs = {
      rock: 'Rock crushes Scissors',
      paper: 'Paper covers Rock',
      scissors: 'Scissors cuts Paper'
    };

    const cpuMove = moves[Math.floor(Math.random() * moves.length)];
    this.rps.throwCount += 1;

    let winner = 'tie';
    let headline = 'TIE — SHOOT AGAIN!';
    let detail = `Both threw ${labels[userMove]}!`;

    if (beats[userMove] === cpuMove) {
      winner = 'user';
      headline = `${verbs[userMove].toUpperCase()} — YOU WIN!`;
      detail = 'Your call, Captain!';
      this.rps.winner = 'user';
      this.rps.phase = 'CHOOSE_SIDE';
      this.sound.playFanfare();
    } else if (beats[cpuMove] === userMove) {
      winner = 'cpu';
      headline = `${verbs[cpuMove].toUpperCase()} — CPU WINS!`;
      detail = '';
      this.rps.winner = 'cpu';
      this.rps.phase = 'CPU_CHOSE';
      this.rps.cpuChoseSide = Math.random() < 0.75 ? 'pitch' : 'bat';
      this.sound.playWhistle('short');
    } else {
      this.sound.playBounce('asphalt', 0.65);
    }

    this.rps.lastRound = { userMove, cpuMove, winner, headline, detail };
    this.onUIChange();
    return this.rps;
  }

  /**
   * User won Rock, Paper, Scissors and chooses to bat first or pitch first (Last Licks).
   */
  chooseFirstSide(choice /* 'bat' | 'pitch' */) {
    if (this.state !== 'RPS_SHOOT' || !this.rps || this.rps.phase !== 'CHOOSE_SIDE') return;
    if (choice === 'pitch') {
      this.homeTeamIndex = this.userTeamIndex;
      this.awayTeamIndex = this.cpuTeamIndex;
      this._startMatchAfterRps('Won Rock, Paper, Scissors! You pitch first (Last Licks)!');
    } else {
      this.homeTeamIndex = this.cpuTeamIndex;
      this.awayTeamIndex = this.userTeamIndex;
      this._startMatchAfterRps('Won Rock, Paper, Scissors! You chose to bat first!');
    }
  }

  /**
   * CPU won Rock, Paper, Scissors; confirm and start the match with CPU's chosen side.
   */
  confirmCpuRpsChoice() {
    if (this.state !== 'RPS_SHOOT' || !this.rps || this.rps.phase !== 'CPU_CHOSE') return;
    const cpuName = this.teams[this.cpuTeamIndex]?.name || 'CPU';
    if (this.rps.cpuChoseSide === 'pitch') {
      this.homeTeamIndex = this.cpuTeamIndex;
      this.awayTeamIndex = this.userTeamIndex;
      this._startMatchAfterRps(`${cpuName} won RPS & pitches first — You bat first!`);
    } else {
      this.homeTeamIndex = this.userTeamIndex;
      this.awayTeamIndex = this.cpuTeamIndex;
      this._startMatchAfterRps(`${cpuName} won RPS & bats first — You pitch first!`);
    }
  }

  _startMatchAfterRps(resultMsg) {
    this.inning = 1;
    this.half = 'top';
    this.outs = 0;
    this.autoWaterBreaksUsed = 0;
    this.isPausedWaterBreak = false;
    this.solBloom.resetMatchTracking();
    this._startHalfInning(true);
    this.banners.showBanner('PLAY BALL!!', `${resultMsg} • ${this.lighting.preset.label}`, 'info', 3.0);
    this._coachSay('playBall', 'short');
    this.onUIChange();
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
    let showedLastLicks = false;
    if (!isFirstHalfOfGame && this.half === 'bottom' && this._isScheduledFinalInning()) {
      if (this.lastLicksShownForInning !== this.inning) {
        this.lastLicksShownForInning = this.inning;
        showedLastLicks = true;
        this.banners.showBanner(
          'LAST LICKS!!',
          `${this.teams[this.homeTeamIndex].name}'s final shot at bat!`,
          'lastLicks',
          2.8
        );
        this._coachSay('lastLicks', 'double', 'lastLicks');
      }
    }

    // Half-inning role transition splash so batting vs. pitching is unmistakable
    if (!showedLastLicks) {
      if (this.isUserTeamBatting()) {
        this.banners.showBanner(
          '👟 UP TO KICK!',
          isFirstHalfOfGame ? 'Your team is up first — step up to Home Plate!' : 'Your team is at bat — step up to Home Plate!',
          'upToKick',
          2.0
        );
      } else {
        this.banners.showBanner(
          '⚾ TAKE THE FIELD!',
          isFirstHalfOfGame ? 'You\'re pitching first — take the mound!' : 'You\'re on the mound — pitch to the CPU!',
          'takeTheField',
          2.0
        );
      }
    }

    this._prepareNextBatter();

    // If the fielding team is short-handed (< 7 kids), Coach J steps into the field!
    if (this.isCoachFielding && this.coachFielder) {
      const fieldTeamIdx = this.half === 'top' ? this.homeTeamIndex : this.awayTeamIndex;
      this._spawnFloatingCallout(
        this.coachFielder.x,
        this.coachFielder.y - 62,
        `${(this.coachConfig?.name || 'Coach J').toUpperCase()} STEPS IN!`,
        '#fde047'
      );
      if (!this.coachFieldingAnnouncedTeams.has(fieldTeamIdx)) {
        this.coachFieldingAnnouncedTeams.add(fieldTeamIdx);
        if (!showedLastLicks && !isFirstHalfOfGame) {
          this._coachSay('coachFielding', 'short', null, { skipVoiceClip: true });
        }
      }
    }
  }

  _isScheduledFinalInning() {
    if (this.streetlightsFinalInning !== null && this.inning >= this.streetlightsFinalInning) {
      return true;
    }
    return this.inning >= this.regulationInnings;
  }

  _createCoachFielderProfile() {
    return {
      id: this.coachConfig?.id || 'coach',
      name: this.coachConfig?.name || 'Coach J',
      nickname: 'Coach',
      age: 38,
      isCoach: true,
      appearance: this.coachConfig?.appearance || {},
      stats: {
        kickPower: 7,
        contact: 8,
        speed: 7,
        arm: 8,
        pitching: 8
      }
    };
  }

  _spawnHalfInningPositions() {
    const fieldingTeam = this.getFieldingTeam();
    const fieldTeamIdx = this.half === 'top' ? this.homeTeamIndex : this.awayTeamIndex;
    const shiftId = fieldTeamIdx === this.userTeamIndex ? DEFENSIVE_SHIFTS[this.userShiftIndex].id : 'standard';
    const needsCoachFielder = fieldingTeam.roster.length > 0 && fieldingTeam.roster.length < 7;
    const formationCount = needsCoachFielder
      ? Math.min(7, fieldingTeam.roster.length + 1)
      : fieldingTeam.roster.length;
    const formation = getDefensiveFormation(formationCount, shiftId);

    // Ensure the team's designated Pitcher is placed on the 'P' slot, and honor preferredPositions!
    const designatedPitcher = this.getActivePitcher(fieldingTeam);
    const nonPitchers = designatedPitcher
      ? fieldingTeam.roster.filter((k) => k.id !== designatedPitcher.id)
      : [...fieldingTeam.roster];

    const slotAssignments = new Array(formation.length).fill(null);
    const pitcherSlotIdx = formation.findIndex((s) => s.role === 'P');
    if (designatedPitcher && pitcherSlotIdx !== -1) {
      slotAssignments[pitcherSlotIdx] = designatedPitcher;
    }

    const matchesPref = (role, pref) => {
      if (pref === 'OF') return ['LF', 'LF/SS', 'CF', 'CF/RF', 'RF', 'ROV', 'OF'].includes(role);
      return role === pref;
    };
    const isOutfieldRole = (role) => ['RF', 'CF', 'CF/RF', 'LF/SS', 'LF', 'OF', 'ROV'].includes(role);

    const assignedIds = new Set(slotAssignments.filter(Boolean).map((k) => k.id));
    // First pass: place kids with preferredPositions (stable within an inning, rotates across innings)
    for (const kid of nonPitchers) {
      const prefs = (kid.preferredPositions || []).filter((p) => p !== 'P');
      if (prefs.length === 0) continue;
      const startIdx = ((this.inning || 1) * 5 + fieldTeamIdx * 3) % prefs.length;
      const rotatedPrefs = [...prefs.slice(startIdx), ...prefs.slice(0, startIdx)];
      for (const pref of rotatedPrefs) {
        const sIdx = formation.findIndex((s, i) => !slotAssignments[i] && matchesPref(s.role, pref));
        if (sIdx !== -1) {
          slotAssignments[sIdx] = kid;
          assignedIds.add(kid.id);
          break;
        }
      }
    }

    // Second pass: fill open slots with remaining unassigned kids (prioritize Catcher & Infield for kids
    // so if Coach J steps in, he naturally fills an outfield or remaining helper slot!)
    const remainingKids = nonPitchers.filter((k) => !assignedIds.has(k.id));
    const openIndices = [];
    for (let i = 0; i < formation.length; i++) {
      if (!slotAssignments[i]) openIndices.push(i);
    }
    openIndices.sort((a, b) => {
      const prio = (role) => (role === 'C' ? 0 : !isOutfieldRole(role) ? 1 : 2);
      return prio(formation[a].role) - prio(formation[b].role);
    });
    for (const kid of remainingKids) {
      const idx = openIndices.shift();
      if (idx === undefined) break;
      slotAssignments[idx] = kid;
      assignedIds.add(kid.id);
    }

    // If the fielding team doesn't have enough kids (< 7), Coach J steps into an open field slot!
    if (needsCoachFielder) {
      const coachProfile = this._createCoachFielderProfile();
      // Prefer an open outfield slot, then any open non-P/non-C slot
      let coachSlotIdx = formation.findIndex((s, i) => !slotAssignments[i] && isOutfieldRole(s.role));
      if (coachSlotIdx === -1) {
        coachSlotIdx = formation.findIndex((s, i) => !slotAssignments[i] && s.role !== 'P' && s.role !== 'C');
      }
      // If only Catcher remained open because kids filled every other slot, move an outfield kid to C
      // so Coach J patrols the outfield instead of crouching behind home plate.
      if (coachSlotIdx === -1) {
        const catcherIdx = formation.findIndex((s, i) => !slotAssignments[i] && s.role === 'C');
        const swapFromIdx = formation.findIndex((s, i) => slotAssignments[i] && isOutfieldRole(s.role));
        if (catcherIdx !== -1 && swapFromIdx !== -1) {
          slotAssignments[catcherIdx] = slotAssignments[swapFromIdx];
          coachSlotIdx = swapFromIdx;
        } else if (catcherIdx !== -1) {
          coachSlotIdx = catcherIdx;
        }
      }
      if (coachSlotIdx !== -1) {
        slotAssignments[coachSlotIdx] = coachProfile;
      }
    }

    // Safety fallback if any slot is still unassigned (e.g. tiny custom roster < 4 kids)
    for (let i = 0; i < formation.length; i++) {
      if (!slotAssignments[i]) {
        slotAssignments[i] = fieldingTeam.roster[i % fieldingTeam.roster.length];
      }
    }

    this.fielders = formation.map((slot, idx) => {
      const kid = slotAssignments[idx];
      const isCoach = !!kid?.isCoach;
      return {
        id: kid.id,
        kid,
        isCoach,
        teamIndex: fieldTeamIdx,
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
        callAnim: null,
        callAnimTimer: 0,
        diveTimer: 0,
        errorCooldown: 0,
        throwDelay: 0,
        routeMistakeTimer: 0,
        routeOffsetX: 0,
        routeOffsetY: 0,
        reactionDelay: isCoach ? 0.08 : (kid.age <= 7 ? 0.26 : kid.age <= 9 ? 0.18 : 0.10)
      };
    });

    this.coachFielder = this.fielders.find((f) => f.isCoach) || null;
    this.isCoachFielding = !!this.coachFielder;
    this.selectedFielder = this.fielders[0]; // Pitcher initially
  }

  _prepareNextBatter() {
    this.balls = 0;
    this.strikes = 0;
    this.fouls = 0;
    this.lastPitchType = null;
    this.repeatPitchCount = 0;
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
    // Coach waits to blow the whistle & call it out until the toddler actually steps onto the outfield turf!
    if (this.backgroundLife.maybeStartToddlerWander(this.fielders)) {
      this.state = 'TODDLER_DELAY';
      this.stateTimer = 0;
      this.onUIChange();
      return;
    }

    this._enterPitchReadyState();
  }

  _enterPitchReadyState() {
    if (this.isUserTeamBatting()) {
      // Wait for the batter to pull back (Pull-to-Ready) or signal READY before the AI pitcher winds up!
      this.state = 'BATTER_READY';
      this.stateTimer = 0;
      this.batterPullReadyTimer = 0;
    } else {
      this.pitchUI.aimOffset = 0;
      this.pitchUI.slingshotActive = false;
      this.pitchUI.slingshotSource = null;
      this.pitchUI.slingshotPull = 0;
      this.pitchUI.slingshotOverPulled = false;
      this.pitchUI.slingshotLabel = '';
      this.state = 'PLAYER_PITCH_AIM';
      this.stateTimer = 0;
    }
    this.onUIChange();
  }

  /**
   * Called when the human batter signals "READY!" (or holds a slingshot pull) so the AI pitcher begins their windup.
   */
  signalBatterReady() {
    if (this.state !== 'BATTER_READY' || !this.isUserTeamBatting()) return false;
    this.state = 'PRE_PITCH';
    this.stateTimer = 0.68;
    this.batterPullReadyTimer = 0;
    this.input.rumble(24, 0.2, 0.1);
    this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 54, 'READY!', '#4ade80');
    this.onUIChange();
    return true;
  }

  /**
   * Main fixed-timestep simulation step (60 Hz).
   */
  update(rawDt) {
    this.animTime += rawDt;
    const inputFrame = this.input.poll();

    // Update impact rings & floating callouts even during hit-stop!
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.life -= rawDt;
      r.r = r.maxRadius * (1 - Math.max(0, r.life / r.maxLife));
      if (r.life <= 0) this.impactRings.splice(i, 1);
    }
    for (let i = this.floatingCallouts.length - 1; i >= 0; i--) {
      const c = this.floatingCallouts[i];
      c.life -= rawDt;
      c.y -= 28 * rawDt;
      if (c.life <= 0) this.floatingCallouts.splice(i, 1);
    }
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 24);
    if (this.sendEmCooldown > 0) this.sendEmCooldown = Math.max(0, this.sendEmCooldown - rawDt);

    // Hit-stop freeze-frame on crushed kicks, pegs, and carom catches!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      return;
    }

    // Close-play / hoop-swish / carom brief slow-motion!
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      dt = rawDt * 0.38;
    }

    // Global Pause -> "WATER BREAK!!" shortcut
    if (inputFrame.justPressedPause && !['TITLE', 'RPS_SHOOT', 'GAME_OVER'].includes(this.state)) {
      this.togglePauseWaterBreak();
    }

    this.lighting.update(dt);
    this.banners.update(dt);
    this.solBloom.update(rawDt);
    this.sound.updateEveningCrickets(dt, this.lighting.phase === TIME_PHASES.STREETLIGHTS);

    // Check clickable world-space Sol Bloom Easter eggs (NYC Parks Plaque & Sidewalk Sol cameo)
    if (inputFrame.canvasTap && !['TITLE', 'RPS_SHOOT', 'GAME_OVER'].includes(this.state)) {
      const worldPt = this._screenNormToWorld(inputFrame.canvasTap.x, inputFrame.canvasTap.y);
      const canClickPlaque = this.camera.zoom <= 1.08 && (this.isPausedWaterBreak || this.state !== 'BALL_IN_PLAY');
      if (canClickPlaque && this.solBloom.hitTestPlaque(worldPt.x, worldPt.y)) {
        inputFrame.canvasTap = null;
        inputFrame.quickTap = null;
        this.onOpenSolPlaque();
      } else if (this.backgroundLife.hitTestSolStroller(worldPt.x, worldPt.y)) {
        inputFrame.canvasTap = null;
        inputFrame.quickTap = null;
        this.backgroundLife.tipSolHat();
        this.solBloom.triggerCameo(
          this.solBloom.congressmanMode ? 'GOOD DAY, CONSTITUENT!!' : 'SPLENDID AFTERNOON FOR KICKBALL!!',
          { playRiff: true, force: true }
        );
      }
    }

    if (this.coachEntity.animTimer > 0) {
      this.coachEntity.animTimer -= dt;
      if (this.coachEntity.animTimer <= 0) this.coachEntity.anim = 'idle';
    }
    if (this.coachFielder && this.coachFielder.callAnimTimer > 0) {
      this.coachFielder.callAnimTimer -= dt;
      if (this.coachFielder.callAnimTimer <= 0) this.coachFielder.callAnim = null;
    }

    // Update camera zoom & center smoothly
    this._updateCamera(dt);

    const activeKidIds = new Set((this.teams || []).flatMap((t) => (t.roster || []).map((k) => k.id)));

    // If in Pause Water Break, freeze match state while kids run to benches & sip water,
    // while keeping background park life (basketball, parents, track riders, sidewalk) alive!
    if (this.isPausedWaterBreak) {
      this._animateWaterBreakEntities(dt);
      this.backgroundLife.update(dt, {
        isGettingDark: this.lighting.phase !== TIME_PHASES.DAYTIME,
        isNight: this.lighting.phase === TIME_PHASES.STREETLIGHTS,
        ball: null,
        paused: true,
        congressmanMode: this.solBloom.congressmanMode,
        activeKidIds
      });
      return;
    }

    this.chalkScoreboard.update(dt, this);

    if (this.state === 'TITLE' || this.state === 'RPS_SHOOT' || this.state === 'GAME_OVER') {
      this.backgroundLife.update(dt, {
        isGettingDark: this.lighting.phase !== TIME_PHASES.DAYTIME,
        isNight: this.lighting.phase === TIME_PHASES.STREETLIGHTS,
        ball: null,
        congressmanMode: this.solBloom.congressmanMode,
        activeKidIds
      });
      return;
    }

    // Step living playground background NPCs & check rare interference
    const bgEvents = this.backgroundLife.update(dt, {
      isGettingDark: this.lighting.phase !== TIME_PHASES.DAYTIME,
      isNight: this.lighting.phase === TIME_PHASES.STREETLIGHTS,
      ball: this.ball,
      congressmanMode: this.solBloom.congressmanMode,
      activeKidIds
    });
    for (const ev of bgEvents) {
      if (ev.type === 'toddlerEnteredField') {
        const tod = ev.toddler;
        const name = (tod?.name || 'THE TODDLER').toUpperCase();
        let line;
        if (tod?.isTrackCruiser) {
          const vehicle = tod.rideMode === 'bike' ? 'BIKE' : 'SCOOTER';
          const verb = tod.rideMode === 'bike' ? 'BIKED' : 'SCOOTED';
          const cruiserTemplates = [
            `WHOA! ${name} ${verb} RIGHT ONTO THE OUTFIELD!`,
            `HOLD UP! ${name} VEERED OFF THE TRACK ON HIS ${vehicle}!`,
            `TIME OUT — SOMEBODY GET ${name}'S ${vehicle} OFF THE TURF!`
          ];
          line = cruiserTemplates[Math.floor(Math.random() * cruiserTemplates.length)];
        } else {
          const relation = (tod?.relation || (Math.random() < 0.5 ? 'brother' : 'sister')).toUpperCase();
          const templates = this.coachConfig?.quotes?.toddlerOnField || ['TIME OUT — SOMEBODY GRAB THEIR LITTLE {relation}!'];
          const raw = templates[Math.floor(Math.random() * templates.length)];
          line = raw.replace(/\{name\}/g, name).replace(/\{relation\}/g, relation);
        }
        this._coachSay('toddlerOnField', 'double', null, { textOverride: line, skipVoiceClip: true });
      } else if (ev.type === 'toddlerCleared' && this.state === 'TODDLER_DELAY') {
        this._enterPitchReadyState();
      } else if (ev.type === 'liveRicochet') {
        this.sound.playPeg();
        const src = (ev.source || 'scooter').toUpperCase();
        if (ev.name) {
          const owner = ev.name.toUpperCase();
          this.banners.showCoachBubble(`LIVE RICOCHET OFF ${owner}'S ${src}!`, 2.2);
          this._spawnFloatingCallout(ev.x, ev.y - 36, `${owner}'S ${src}!!`, '#fde047');
        } else {
          this.banners.showCoachBubble(`LIVE RICOCHET OFF THE ${src}!`, 2.0);
        }
      } else if (ev.type === 'deadBallInterference') {
        this._handleDeadBallInterference(ev);
        return;
      }
    }

    switch (this.state) {
      case 'TODDLER_DELAY':
        // Waiting for sibling/parent to escort toddler back from the outfield grass across the blue track
        this.stateTimer += dt;
        if (this.stateTimer > 9.5) {
          this.backgroundLife.activeToddlerWander = null;
          this._enterPitchReadyState();
        }
        break;

      case 'BATTER_READY':
        // Pull-to-Ready: pulling back past the slingshot threshold automatically starts the pitch
        // after a brief beat (0.28s) so mobile kicking is a single fluid one-thumb gesture.
        // Tapping READY, quick-tapping the field, or pressing Space/Enter/R/Gamepad A still pitches immediately (e.g. to take a pitch).
        this.battingController.update(dt, inputFrame, false);
        if (this.battingController.isPulling && this.battingController.pullRatio >= 0.12) {
          this.batterPullReadyTimer += dt;
          if (this.batterPullReadyTimer >= 0.28) {
            this.signalBatterReady();
          }
        } else {
          this.batterPullReadyTimer = 0;
        }
        if (this.state === 'BATTER_READY' && (inputFrame.justPressedReady || inputFrame.quickTap)) {
          this.signalBatterReady();
        }
        break;

      case 'PRE_PITCH':
        // User at bat: pre-aim & pull back slingshot while AI pitcher does a rhythmic windup on the mound!
        this.battingController.update(dt, inputFrame, false);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0.24) {
          const p = this.fielders.find((f) => f.role === 'P');
          if (p) p.anim = 'pitch';
        }
        if (this.stateTimer <= 0) {
          this._launchAIPitch();
        }
        break;

      case 'PLAYER_PITCH_AIM':
        this._updatePlayerPitchAim(dt, inputFrame);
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
        if (this.stateTimer <= 0 || inputFrame.justPressedA || inputFrame.quickTap) {
          this._restoreFromWaterBreak();
          this._continueAfterBetweenInningEvents();
        }
        break;
    }
  }

  _updateCamera(dt) {
    const duelStates = ['BATTER_READY', 'PRE_PITCH', 'PITCHING', 'PLAYER_PITCH_AIM'];
    const wantZoom = !this.isPausedWaterBreak && duelStates.includes(this.state);
    this.camera.targetZoom = wantZoom ? 1.48 : 1.0;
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

  _updateSlingshotPitchLabel(pullRatio) {
    const baseType = PITCH_TYPES[this.pitchUI.typeIndex].id;
    const overPulled = pullRatio >= 0.88 && baseType !== 'bouncy';
    this.pitchUI.slingshotOverPulled = overPulled;

    if (overPulled) {
      this.pitchUI.slingshotLabel = '⚠️ OVER-PULL (BOUNCY!)';
    } else if (baseType === 'bouncy') {
      this.pitchUI.slingshotLabel = `BOUNCY BAIT (${Math.round(pullRatio * 100)}%)`;
    } else if (baseType === 'curve') {
      this.pitchUI.slingshotLabel = `SPIN CURVE (${Math.round(pullRatio * 100)}%)`;
    } else if (pullRatio < 0.36) {
      this.pitchUI.slingshotLabel = `CHANGEUP (${Math.round(pullRatio * 100)}%)`;
    } else if (pullRatio < 0.72) {
      this.pitchUI.slingshotLabel = `SMOOTH ROLL (${Math.round(pullRatio * 100)}%)`;
    } else {
      this.pitchUI.slingshotLabel = `HEATER (${Math.round(pullRatio * 100)}%)`;
    }
    return overPulled;
  }

  _launchSlingshotPitch(pullRatio, overPulled) {
    const team = this.getFieldingTeam();
    const pitcher = this.fielders.find((f) => f.role === 'P') || this.fielders[0];
    const pSkill = pitcher?.kid?.stats?.pitching || 7;
    const stamina = this.getPitcherStamina(team);
    const baseType = PITCH_TYPES[this.pitchUI.typeIndex].id;

    // Map pull distance to speed (155..268 px/s) & pitch type!
    const speedOverride = 152 + pullRatio * (102 + pSkill * 1.8);
    let pType = baseType;
    if (baseType === 'fast' || baseType === 'slow') {
      pType = pullRatio < 0.36 ? 'slow' : 'fast';
    }

    // Fresh arms & "DEALING!" streak slightly widen the Gold sweet-spot pull bands
    const goldExpand = (stamina >= 65 ? 0.015 : 0) + (this.pitcherStrikeStreak >= 2 ? 0.025 : 0);
    const inSmoothGold = pullRatio >= (0.50 - goldExpand) && pullRatio <= (0.68 + goldExpand);
    const inHeaterGold = pullRatio >= (0.76 - goldExpand * 0.6) && pullRatio <= Math.min(0.87, 0.84 + goldExpand * 0.6);

    let pitchTier = 'green';
    let smoothQuality = 0.88;
    if (overPulled) {
      pitchTier = 'red';
      smoothQuality = 0.22;
      this._spawnFloatingCallout(MOUND.x, MOUND.y - 68, 'OVER-PULLED — BOUNCY!', '#ef4444');
    } else if (inSmoothGold || inHeaterGold) {
      pitchTier = 'gold';
      smoothQuality = 1.0;
      this._spawnFloatingCallout(MOUND.x, MOUND.y - 68, '✨ PERFECT ROLL!', '#fde047');
      this._spawnImpactRing(MOUND.x, MOUND.y, '#fde047', 42);
    }

    if (pitcher) {
      pitcher.anim = 'pitch';
      team.staminaMap[pitcher.id] = Math.max(15, stamina - 3.8);
    }

    if (pType === this.lastPitchType) this.repeatPitchCount += 1;
    else {
      this.lastPitchType = pType;
      this.repeatPitchCount = 1;
    }

    this.ball.launchPitch({
      type: pType,
      aimOffset: this.pitchUI.aimOffset,
      smoothQuality,
      pitchTier,
      pitcherSkill: pSkill,
      speedOverride
    });
    this.aiSwingDecided = false;
    this.aftertouchBouncedNotified = false;
    this.state = 'PITCHING';
  }

  _updatePlayerPitchAim(dt, inputFrame) {
    // 1-key Team Captain Defensive Shift (Q / E)
    if (inputFrame.justPressedAdvance) {
      this.cycleUserDefensiveShift(1);
    } else if (inputFrame.justPressedRetreat) {
      this.cycleUserDefensiveShift(-1);
    }

    if (inputFrame.directPitchIndex !== null) {
      this.pitchUI.typeIndex = inputFrame.directPitchIndex % PITCH_TYPES.length;
    } else if (inputFrame.justPressedPitchCycle || (inputFrame.justPressedB && !this.pitchUI.slingshotActive)) {
      this.pitchUI.typeIndex = (this.pitchUI.typeIndex + 1) % PITCH_TYPES.length;
    }

    // Tap directly on pitch selector cards at bottom of canvas!
    const { cardW, cardH, gap, totalW, bottomMargin } = this.getPitchBarLayout();
    const barX = (LOGICAL_WIDTH - totalW) * 0.5;
    const barY = LOGICAL_HEIGHT - cardH - bottomMargin;
    const isPointOnPitchBar = (normPt) => {
      if (!normPt) return false;
      const sx = normPt.x * LOGICAL_WIDTH;
      const sy = normPt.y * LOGICAL_HEIGHT;
      return sy >= barY - 14 && sy <= barY + cardH + 14 && sx >= barX - 10 && sx <= barX + totalW + 10;
    };
    const isPointOnShiftPill = (normPt) => {
      if (!normPt || !this._shiftPillRect) return false;
      const r = this._shiftPillRect;
      const sx = normPt.x * LOGICAL_WIDTH;
      const sy = normPt.y * LOGICAL_HEIGHT;
      return sx >= r.x - 10 && sx <= r.x + r.w + 10 && sy >= r.y - 10 && sy <= r.y + r.h + 10;
    };

    if (inputFrame.canvasTap && isPointOnShiftPill(inputFrame.canvasTap)) {
      this.cycleUserDefensiveShift(1);
      this.pitchUI.slingshotActive = false;
      this.pitchUI.slingshotSource = null;
      this.pitchUI.slingshotPull = 0;
      return;
    }

    if (inputFrame.canvasTap && isPointOnPitchBar(inputFrame.canvasTap)) {
      const sx = inputFrame.canvasTap.x * LOGICAL_WIDTH;
      const idx = Math.floor((sx - barX) / (cardW + gap));
      if (idx >= 0 && idx < PITCH_TYPES.length) {
        this.pitchUI.typeIndex = idx;
        this.pitchUI.slingshotActive = false;
        this.pitchUI.slingshotSource = null;
        this.pitchUI.slingshotPull = 0;
        return;
      }
    }

    // Fine keyboard/stick aim across Home Plate when not actively dragging
    if (Math.abs(inputFrame.moveX) > 0.08 && this.pitchUI.slingshotSource !== 'drag') {
      this.pitchUI.aimOffset = Math.max(-36, Math.min(36, this.pitchUI.aimOffset + inputFrame.moveX * 78 * dt));
    }

    // --- 1. SLINGSHOT PULL-BACK & RELEASE PITCHING (Mouse / Touch Drag) ---
    const drag = inputFrame.drag;
    if (drag && (drag.active || drag.justReleased || drag.canceled) && !isPointOnPitchBar(drag.startNorm) && !isPointOnShiftPill(drag.startNorm)) {
      if (drag.canceled || inputFrame.justPressedB) {
        this.pitchUI.slingshotActive = false;
        this.pitchUI.slingshotSource = null;
        this.pitchUI.slingshotPull = 0;
        this.pitchUI.slingshotOverPulled = false;
        this.pitchUI.slingshotLabel = '';
        return;
      }

      const dx = (drag.currNorm.x - drag.startNorm.x) * LOGICAL_WIDTH;
      const dy = (drag.currNorm.y - drag.startNorm.y) * LOGICAL_HEIGHT;
      const pullDist = Math.hypot(dx, dy);
      const isTouch = drag.pointerType === 'touch';
      const minPull = isTouch ? 18 : 22;
      const maxPull = isTouch ? 172 : 220;

      // Mound -> Home Plate unit axis and perpendicular
      const ax = BASES.home.x - MOUND.x;
      const ay = BASES.home.y - MOUND.y;
      const aLen = Math.hypot(ax, ay);
      const px = -ay / aLen;
      const py = ax / aLen;

      if (pullDist >= minPull) {
        // Opposite launch vector (-dx, -dy) aims across Home Plate!
        const latProj = ((-dx) * px + (-dy) * py) / Math.max(40, pullDist);
        this.pitchUI.aimOffset = Math.max(-36, Math.min(36, latProj * 46));
        const pullRatio = Math.max(0.12, Math.min(1, (pullDist - minPull) / (maxPull - minPull)));
        this.pitchUI.slingshotActive = true;
        this.pitchUI.slingshotSource = 'drag';
        this.pitchUI.slingshotPull = pullRatio;
        this._updateSlingshotPitchLabel(pullRatio);
      } else {
        this.pitchUI.slingshotActive = drag.active;
        this.pitchUI.slingshotSource = drag.active ? 'drag' : null;
        this.pitchUI.slingshotPull = 0;
        this.pitchUI.slingshotOverPulled = false;
        this.pitchUI.slingshotLabel = 'PULL BACK TO PITCH';
      }

      if (drag.justReleased) {
        const pullRatio = this.pitchUI.slingshotPull;
        const overPulled = this.pitchUI.slingshotOverPulled;
        this.pitchUI.slingshotActive = false;
        this.pitchUI.slingshotSource = null;
        this.pitchUI.slingshotPull = 0;
        this.pitchUI.slingshotOverPulled = false;
        this.pitchUI.slingshotLabel = '';

        if (pullRatio < 0.12) {
          return; // Released near center -> canceled pitch!
        }
        this._launchSlingshotPitch(pullRatio, overPulled);
      }
      return;
    }

    // --- 2. SLINGSHOT HOLD-TO-PULL & RELEASE PITCHING (Keyboard Space / Gamepad A) ---
    if (this.pitchUI.slingshotSource === 'key' && inputFrame.justPressedB) {
      this.pitchUI.slingshotActive = false;
      this.pitchUI.slingshotSource = null;
      this.pitchUI.slingshotPull = 0;
      this.pitchUI.slingshotOverPulled = false;
      this.pitchUI.slingshotLabel = '';
      return;
    }

    if (inputFrame.isDownA && (!drag || !drag.active)) {
      this.pitchUI.slingshotActive = true;
      this.pitchUI.slingshotSource = 'key';
      this.pitchUI.slingshotPull = Math.min(1, this.pitchUI.slingshotPull + 0.92 * dt);
      this._updateSlingshotPitchLabel(this.pitchUI.slingshotPull);
      return;
    }

    if (this.pitchUI.slingshotSource === 'key' && inputFrame.justReleasedA) {
      const pullRatio = Math.max(0.22, this.pitchUI.slingshotPull);
      const overPulled = this._updateSlingshotPitchLabel(pullRatio);
      this.pitchUI.slingshotActive = false;
      this.pitchUI.slingshotSource = null;
      this.pitchUI.slingshotPull = 0;
      this.pitchUI.slingshotOverPulled = false;
      this.pitchUI.slingshotLabel = '';
      this._launchSlingshotPitch(pullRatio, overPulled);
    }
  }

  _updatePitchInFlight(dt, inputFrame) {
    if (this.isUserTeamBatting()) {
      // Human batter controls (Slingshot Pull)
      const intent = this.battingController.update(dt, inputFrame, true);

      if (intent.kickTriggered) {
        this._attemptBatterKick(intent);
        if (this.state === 'BALL_IN_PLAY' || this.state === 'PLAY_RESET') return;
      }
    } else {
      // Player Pitching Live Spin Aftertouch while ball rolls toward Home Plate!
      // Works with Keyboard/Stick (moveX) OR direct horizontal finger swipe on the canvas!
      let spinInput = inputFrame.moveX;
      if (Math.abs(spinInput) <= 0.08 && inputFrame.drag?.active) {
        const swipeOffset = (inputFrame.drag.currNorm.x - inputFrame.drag.startNorm.x) * 14;
        if (Math.abs(swipeOffset) > 0.14) {
          spinInput = Math.max(-1, Math.min(1, swipeOffset));
        }
      }
      if (Math.abs(spinInput) > 0.08) {
        const stamRatio = this.getPitcherStamina() / 100;
        const bounced = this.ball.applyAftertouch(spinInput, dt, stamRatio);
        if (bounced && !this.aftertouchBouncedNotified) {
          this.aftertouchBouncedNotified = true;
          this._spawnFloatingCallout(this.ball.x, this.ball.y - 26, 'OVER-SPUN — BOUNCY!', '#fb923c');
        }
      }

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
    const power = batter?.stats?.kickPower || 7;

    const axisX = BASES.home.x - MOUND.x;
    const axisY = BASES.home.y - MOUND.y;
    const len = Math.hypot(axisX, axisY);
    const ux = axisX / len;
    const uy = axisY / len;
    const lat = Math.abs((this.ball.x - BASES.home.x) * (-uy) + (this.ball.y - BASES.home.y) * ux);
    const isBouncy = this.ball.isBouncyPitch || this.ball.z > 2.4;

    // Pitch Sequencing & Scouting Mind-Game!
    const sittingOnIt = this.repeatPitchCount >= 2;
    const fooledByMixup = this.repeatPitchCount === 1 && (this.ball.pitchTier === 'gold' || this.ball.pitchType === 'slow' || this.ball.pitchType === 'curve');

    let swingProb = 0.86;
    if (isBouncy) {
      // Big Boot sluggers chase bouncies more; high-contact patient hitters lay off!
      const goldBaitBoost = this.ball.pitchTier === 'gold' ? 0.22 : 0;
      swingProb = Math.max(0.08, 0.34 + (power - contact) * 0.045 + goldBaitBoost);
    } else if (lat > 19) {
      swingProb = Math.max(0.10, 0.44 - (lat - 19) * 0.028 - contact * 0.02 + (this.ball.pitchTier === 'gold' ? 0.14 : 0));
    } else if (this.strikes === 2) {
      swingProb = 0.95;
    }

    if (Math.random() < swingProb) {
      // Good pitch sequencing & Gold rolls earn genuine strikeouts OR induce weak grounders/pop-ups!
      if (fooledByMixup && Math.random() < (this.ball.pitchTier === 'gold' ? 0.22 : 0.11)) {
        this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 46, 'FOOLED \'EM!', '#38bdf8');
        this._attemptBatterKick({ aimBias: 0, loftBias: 0, strength: 0.4, forceWhiff: true });
        return;
      }

      if (sittingOnIt) {
        this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 46, 'SITTING ON IT!', '#fb923c');
      }

      const aimBias = (Math.random() * 1.75 - 0.875);
      const fooledWeak = fooledByMixup && Math.random() < 0.48;
      if (fooledWeak) {
        this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 46, 'OFF-BALANCE!', '#7dd3fc');
      }
      const loftBias = fooledWeak
        ? (Math.random() < 0.55 ? -0.68 : 0.65)
        : (power >= 8 ? 0.24 : -0.10) + (Math.random() - 0.5) * 0.72;
      const strength = fooledWeak
        ? 0.40 + Math.random() * 0.16
        : (sittingOnIt ? 0.90 : 0.64) + Math.random() * 0.22;
      // Add realistic timing variance so AI batters don't barrel up every single pitch!
      const timingJitter = fooledWeak
        ? 18 + Math.random() * 16
        : (this.ball.pitchTier === 'gold' ? 12 : 4) + Math.random() * 16 - (sittingOnIt ? 8 : 0);
      this._attemptBatterKick({ aimBias, loftBias, strength, timingJitter: Math.max(0, timingJitter) });
    }
  }

  _attemptBatterKick(intent) {
    const batter = this.getCurrentBatter();
    if (this.batterEntity) {
      this.batterEntity.x = BASES.home.x + 4;
      this.batterEntity.y = BASES.home.y + 4;
      this.batterEntity.anim = 'kickFollow';
    }

    const rallyBoost = this.isUserTeamBatting() && this.teamHitStreak >= 2;
    const contact = intent.forceWhiff
      ? { hit: false, whiff: true }
      : evaluateKickContact(this.ball, intent, batter, { rallyBoost });

    if (!contact.hit) {
      this.strikes += 1;
      if (contact.whiffReason === 'wild') {
        this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 48, 'TOO WIDE — WHIFF!', '#fb923c');
      } else if (contact.whiffReason === 'highBounce') {
        this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 48, 'HIGH BOUNCE — WHIFF!', '#fb923c');
      }
      if (!this.isUserTeamBatting()) {
        this.pitcherStrikeStreak += 1;
        if (this.pitcherStrikeStreak === 2) {
          this._spawnFloatingCallout(MOUND.x, MOUND.y - 74, '🔥 DEALING!', '#f97316');
        }
      }
      if (this.strikes >= 3) {
        this._coachSay('strikeOut', 'short');
        this._recordOutAndQueueNext('STRIKE THREE — OUT!');
      } else {
        this._coachSay('strike', 'short');
        this._queueNextPitch(0.72);
      }
      return;
    }

    // Solid rubber kickball PONG + Hit-Stop & Shake Juice on crushed sweet-spot kicks!
    this.sound.playKick(intent.strength || 0.9);
    this.input.rumble(contact.isSweetSpot ? 130 : 80, contact.isSweetSpot ? 0.65 : 0.38, 0.25);

    if (contact.isSweetSpot) {
      this.hitstopTimer = 0.055;
      this.screenShake = 8.5;
      this._spawnImpactRing(BASES.home.x, BASES.home.y, '#fde047', 74);
      this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 52, 'CRUSHED!!', '#fde047');
    } else if (contact.isGlancing) {
      this._spawnImpactRing(BASES.home.x, BASES.home.y, '#94a3b8', 28);
      this._spawnFloatingCallout(BASES.home.x, BASES.home.y - 48, 'GLANCING KICK!', '#cbd5e1');
    } else {
      this._spawnImpactRing(BASES.home.x, BASES.home.y, '#ffffff', 38);
    }

    this.ball.x = BASES.home.x;
    this.ball.y = BASES.home.y;
    this.ball.launchKick(contact);

    this._beginBallInPlay();
  }

  _handleUncaughtPitchCall(ev) {
    if (this.state !== 'PITCHING') return;

    if (ev.isStrike) {
      this.strikes += 1;
      if (!this.isUserTeamBatting()) {
        this.pitcherStrikeStreak += 1;
        if (this.pitcherStrikeStreak === 2) {
          this._spawnFloatingCallout(MOUND.x, MOUND.y - 74, '🔥 DEALING!', '#f97316');
        }
      }
      if (this.strikes >= 3) {
        this._coachSay('strikeOut', 'short');
        this._recordOutAndQueueNext('CALLED STRIKE THREE!');
      } else {
        this._coachSay('strike', 'short');
        this._queueNextPitch(0.75);
      }
    } else {
      this.balls += 1;
      if (!this.isUserTeamBatting()) this.pitcherStrikeStreak = 0;
      if (this.balls >= 4) {
        this._coachSay('walk', 'short');
        this._awardWalk();
      } else if (ev.reason === 'bouncy') {
        this._coachSay('ballBouncy', 'short', 'noBouncies');
        this._queueNextPitch(0.82);
      } else {
        this._coachSay('ballWide', 'short');
        this._queueNextPitch(0.75);
      }
    }
    this.onUIChange();
  }

  _queueNextPitch(delay = 0.72) {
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
    this.overthrowAwardActive = false;
    this.overthrowTimer = 0;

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

    // Reset per-play fielding mistake state; kids occasionally misjudge initial fly-ball breaks!
    this.ball.alreadyBobbled = false;
    for (const f of this.fielders) {
      f.errorCooldown = 0;
      f.throwDelay = 0;
      const isOutfield = f.role.includes('F') || f.role === 'ROV' || f.role === 'OF';
      const age = f.kid?.age || 9;
      const misjudgeProb = isOutfield
        ? Math.max(0.12, 0.30 - (age - 6) * 0.042)
        : 0.07;
      if (isHighFly && Math.random() < misjudgeProb) {
        f.routeMistakeTimer = 0.48 + Math.random() * 0.30;
        const angle = Math.random() * Math.PI * 2;
        const errDist = 52 + Math.random() * 42;
        f.routeOffsetX = Math.cos(angle) * errDist;
        f.routeOffsetY = Math.sin(angle) * errDist;
      } else {
        f.routeMistakeTimer = 0;
        f.routeOffsetX = 0;
        f.routeOffsetY = 0;
      }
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
        const spd = 138 + (f.kid?.stats?.speed || 7) * 7.5;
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
          this.slowMoTimer = Math.max(this.slowMoTimer, 0.36);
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
        this.solBloom.triggerCameo('NOTHING BUT NET — SPLENDID!!', { playRiff: true, force: true });
        this._awardAutomaticHomeRun('swishHR', `NOTHING BUT NET!! (${ev.hoop.name})`);
        return;
      } else if (ev.type === 'gapHomeRun') {
        this.sound.playFanfare();
        if (ev.gap.id === 'bottom_open_gate' && this.backgroundLife.isSolNearOpenGate()) {
          this.backgroundLife.tipSolHat();
          this.solBloom.triggerCameo('RIGHT PAST THE CONGRESSMAN!!', { playRiff: true, force: true });
        } else if (this.solBloom.congressmanMode || Math.random() < 0.5) {
          this.solBloom.triggerCameo(null, { playRiff: true });
        }
        this._awardAutomaticHomeRun('homeRun', `ROLLED THROUGH THE ${ev.gap.label.toUpperCase()}!`);
        return;
      } else if (ev.type === 'overFenceHomeRun') {
        this.sound.playFanfare();
        if (this.solBloom.congressmanMode || Math.random() < 0.45) {
          this.solBloom.triggerCameo(null, { playRiff: true });
        }
        this._awardAutomaticHomeRun('homeRun', 'OVER THE CHAIN-LINK FENCE!');
        return;
      } else if (ev.type === 'fenceBounce') {
        this.sound.playFenceClang();
      } else if (ev.type === 'overthrow') {
        this._handleOverthrow(ev);
        if (this.state !== 'BALL_IN_PLAY') return;
      } else if (ev.type === 'pegHit') {
        this._handlePegCollision(ev.runner, ev.headShot);
        if (this.state !== 'BALL_IN_PLAY') return;
      }
    }

    // Close-Play Slow-Mo check on Basketball Hoop swish approaches!
    if (this.ball.mode === 'inPlay' && this.ball.vz < 0 && this.ball.z > 75 && this.ball.z < 135 && this.slowMoTimer <= 0) {
      for (const hoop of BASKETBALL_HOOPS) {
        if (Math.hypot(this.ball.x - hoop.rimX, this.ball.y - hoop.rimY) < 62) {
          this.slowMoTimer = 0.42;
          break;
        }
      }
    }

    // 2. Update Baserunners (Auto-Run + 1-Button Captain "SEND 'EM!" Gamble)
    this._updateBaserunners(dt, inputFrame);
    if (this.state !== 'BALL_IN_PLAY') return;

    // 3. Update Fielders (100% Automatic + 1-Button Captain "PEG 'EM!" Gamble)
    this._updateFielders(dt, inputFrame);
    if (this.state !== 'BALL_IN_PLAY') return;

    // 4. Check Play Completion (All live runners settled on bases & ball held in infield, or safety timeout)
    this._checkPlayCompletion(dt);
  }

  canCallSendEm() {
    if (!this.isUserTeamBatting() || this.state !== 'BALL_IN_PLAY' || this.sendEmCooldown > 0) return false;
    if (this.ball.mode === 'dead' || this.overthrowAwardActive) return false;
    return this.runners.some((r) => !r.isOut && !r.scored && r.targetBase < 4 && (!this.flyBallCaught || r.taggedUpAfterCatch));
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
    // Team Captain 1-Button Offense Gamble: [Space] / Click / Tap / [A] / [E] = "SEND 'EM!" (wave lead runner for extra base!)
    if (!this.overthrowAwardActive && this.isUserTeamBatting()) {
      const sendTrigger = (inputFrame.justPressedA || inputFrame.justPressedAdvance || !!inputFrame.canvasTap) && this.playElapsed > 0.25;
      if (sendTrigger && this.canCallSendEm()) {
        this.sendEmCooldown = 0.55;
        let waved = null;
        const sorted = [...this.runners]
          .filter((r) => !r.isOut && !r.scored && r.targetBase < 4 && (!this.flyBallCaught || r.taggedUpAfterCatch))
          .sort((a, b) => b.progress - a.progress);
        for (const r of sorted) {
          const nextBase = Math.min(4, Math.floor(r.progress + 0.12) + 1);
          if (nextBase > r.targetBase) {
            r.targetBase = nextBase;
            r.overranFirst = false;
            if (!waved) waved = r;
          }
        }
        if (waved) {
          this.sound.playWhistle('short');
          this._spawnFloatingCallout(waved.x, waved.y - 46, 'SEND \'EM!!', '#4ade80');
        }
      } else if (inputFrame.justPressedRetreat) {
        for (const r of this.runners) {
          if (r.isOut || r.scored) continue;
          if (r.startBase === 0 && r.progress <= 1.02) continue;
          r.targetBase = Math.max(r.startBase, Math.floor(r.progress - 0.04));
        }
      }
    }

    // Smart Auto-Stretch when ball is loose deep in the outfield / basketball courts!
    const ballDistFromDiamond = Math.hypot(this.ball.x - MOUND.x, this.ball.y - MOUND.y);
    if (!this.overthrowAwardActive && !this.flyBallCaught && this.ball.groundBounces > 0 && this.ball.mode === 'inPlay' && ballDistFromDiamond > 330) {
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
      const pxPerSec = 150 + spdStat * 8.2;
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
    this.pegWindowActive = false;

    // Continuously keep the best-positioned automatic fielder tracking the ball!
    if (this.ball.mode === 'inPlay' && (!this.selectedFielder || this.selectedFielder.diveTimer <= 0)) {
      this._selectClosestFielderToBall(true);
    }

    const interceptSpot = this._predictBallInterceptSpot();
    const baseCoverMap = this._assignBaseCoverers();

    for (const f of this.fielders) {
      const spdStat = f.kid?.stats?.speed || 7;
      const moveSpeed = 138 + spdStat * 7.5;
      if (f.errorCooldown > 0) f.errorCooldown = Math.max(0, f.errorCooldown - dt);
      if (f.throwDelay > 0) f.throwDelay = Math.max(0, f.throwDelay - dt);
      if (f.routeMistakeTimer > 0) f.routeMistakeTimer = Math.max(0, f.routeMistakeTimer - dt);

      if (f.errorCooldown > 0.25) {
        // Brief kid stumble/recovery after dropping or bobbling the ball!
        f.anim = 'idle';
      } else if (f.diveTimer > 0) {
        f.diveTimer -= dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.anim = 'dive';
      } else if (this.ball.mode === 'held' && this.ball.holder === f) {
        f.anim = 'idle';
        if (this.overthrowAwardActive) {
          // Dead ball on overthrow — fielders hold up while runners take their 1 awarded base!
        } else if (f.throwDelay > 0) {
          // Brief gather & windup beat after scooping the ball!
        } else if (userFielding) {
          // Team Captain Defense: Auto-fielders step onto nearby forced bases, OR flash a 1-button "PEG 'EM!" gamble window!
          const nearForcedPos = this._findNearbyForcedBasePos(f, 64);
          const exposed = this.getNearestExposedRunner(f);

          if (nearForcedPos) {
            this._moveEntityToward(f, nearForcedPos.x, nearForcedPos.y, moveSpeed * dt);
          } else if (exposed && this.pegWindowTimer < 0.78) {
            this.pegWindowActive = true;
            this.pegWindowTimer += dt;
            if (inputFrame.justPressedA || inputFrame.justPressedB || !!inputFrame.canvasTap) {
              // Captain yelled "PEG 'EM!!"
              this.pegWindowActive = false;
              this.pegWindowTimer = 99;
              this._spawnFloatingCallout(f.x, f.y - 48, 'PEG \'EM!!', '#ef4444');
              this.ball.launchPegAtRunner(f, exposed, f.kid?.stats?.arm || 7);
            }
          } else {
            // Execute smart safe automatic base throw!
            this._handleAIFielderWithBall(f, dt, moveSpeed, false);
          }
        } else {
          this._handleAIFielderWithBall(f, dt, moveSpeed, true);
        }
      } else if (f === this.selectedFielder && this.ball.mode !== 'held' && this.ball.mode !== 'throw') {
        // Primary automatic ball chaser (older 9-11yo kids can auto-dive on close fly/liner chances!)
        if (this.playElapsed >= (f.reactionDelay || 0)) {
          const distToBall = Math.hypot(f.x - this.ball.x, f.y - this.ball.y);
          if (f.kid.age >= 9 && this.ball.z > 4 && this.ball.z <= 30 && distToBall > 22 && distToBall < 52 && Math.random() < 0.025) {
            f.diveTimer = 0.34;
            const dx = this.ball.x - f.x;
            const dy = this.ball.y - f.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            f.vx = (dx / d) * 235;
            f.vy = (dy / d) * 235;
          } else {
            const tx = interceptSpot.x + (f.routeMistakeTimer > 0 ? f.routeOffsetX : 0);
            const ty = interceptSpot.y + (f.routeMistakeTimer > 0 ? f.routeOffsetY : 0);
            this._moveEntityToward(f, tx, ty, moveSpeed * dt);
          }
        }
      } else if (
        f === this.backupFielder &&
        this.ball.mode === 'inPlay' &&
        !baseCoverMap.has(f)
      ) {
        this._moveEntityToward(f, interceptSpot.x, interceptSpot.y, moveSpeed * 0.85 * dt);
      } else if (baseCoverMap.has(f)) {
        const basePos = baseCoverMap.get(f);
        this._moveEntityToward(f, basePos.x, basePos.y, moveSpeed * 0.95 * dt);
      } else {
        this._moveEntityToward(f, f.homeX, f.homeY, moveSpeed * 0.65 * dt);
      }

      // Clamp fielders inside outer playground fence bounds
      f.x = Math.max(60, Math.min(1885, f.x));
      f.y = Math.max(132, Math.min(928, f.y));

      // Check Catch / Scoop / Throw reception
      this._checkFielderBallPickup(f);
      if (this.state !== 'BALL_IN_PLAY') return;

      // Check Base Force-Outs, Tag-Up Appeal Outs & Runner Tag-Outs if holding ball!
      if (!this.overthrowAwardActive && this.ball.mode === 'held' && this.ball.holder === f) {
        this._checkHolderBaseAndTagOuts(f);
        if (this.state !== 'BALL_IN_PLAY') return;
      }
    }

    // Trigger brief Close-Play Slow-Mo on bang-bang throws racing a runner into a base!
    if (this.ball.mode === 'throw' && this.ball.throwTargetBase && BASES[this.ball.throwTargetBase] && this.slowMoTimer <= 0) {
      const bPos = BASES[this.ball.throwTargetBase];
      if (Math.hypot(this.ball.x - bPos.x, this.ball.y - bPos.y) < 75) {
        const racingRunner = this.runners.find((r) => !r.isOut && !r.scored && !r.isOnBase && Math.hypot(r.x - bPos.x, r.y - bPos.y) < 75);
        if (racingRunner) {
          this.slowMoTimer = 0.38;
        }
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

  _rollKidFieldingError(fielder, kind /* 'fly' | 'grounder' */) {
    if (fielder.isCoach) {
      // Coach J has steady adult hands (rare muffs only on tough dives or in the dusk!)
      let coachProb = 0.02;
      if (fielder.diveTimer > 0) coachProb += 0.05;
      if (this.lighting.phase !== TIME_PHASES.DAYTIME) coachProb += 0.02;
      return Math.random() < coachProb;
    }

    const isOutfield = fielder.role.includes('F') || fielder.role === 'ROV' || fielder.role === 'OF';
    const age = Math.max(6, Math.min(11, Number(fielder.kid?.age) || 9));
    const speed2D = Math.hypot(this.ball.vx, this.ball.vy);
    const isDark = this.lighting.phase !== TIME_PHASES.DAYTIME;

    let prob;
    if (kind === 'fly') {
      // Kids occasionally drop fly balls — fun playground chaos without turning into 15-run innings!
      prob = 0.22 - (age - 6) * 0.032; // 22% (6yo) .. 12% (9yo) .. 6% (11yo)
      if (!isOutfield) prob *= 0.35;
      if (fielder.diveTimer > 0) prob += 0.10;
      if (speed2D > 290) prob += 0.07;
      if (isDark) prob += 0.06;
    } else {
      // Occasional grounder bobbles & through-the-legs nutmegs!
      prob = 0.20 - (age - 6) * 0.028; // 20% (6yo) .. 12% (9yo) .. 6% (11yo)
      if (!isOutfield) prob *= 0.32;
      if (speed2D > 270) prob += 0.06;
    }

    return Math.random() < Math.max(0.03, Math.min(0.42, prob));
  }

  _checkFielderBallPickup(fielder) {
    if (fielder.errorCooldown > 0) return;
    if (this.ball.mode === 'held' || this.ball.mode === 'dead') return;
    if (this.ball.mode === 'throw' && this.ball.throwerId === fielder.id) return;
    if (this.ball.mode === 'peg' && this.ball.throwerId === fielder.id) return;

    const reach = fielder.diveTimer > 0 ? 29 : 21;
    const dist = Math.hypot(fielder.x - this.ball.x, fielder.y - this.ball.y);
    if (dist > reach || this.ball.z > 38) return;

    // 1. Receiving a teammate's throw!
    if (this.ball.mode === 'throw') {
      // If this throw was airmailed as an overthrow, let it sail right past the covering baseman!
      if (this.ball.isOverthrow && this.ball.throwTargetBasePos) {
        const distFromTargetBase = Math.hypot(fielder.x - this.ball.throwTargetBasePos.x, fielder.y - this.ball.throwTargetBasePos.y);
        if (distFromTargetBase < 52) {
          fielder.errorCooldown = 0.45;
          this._spawnFloatingCallout(fielder.x, fielder.y - 52, 'TOO HIGH!!', '#fb923c');
          return;
        }
      }
      const targetBaseName = this.ball.throwTargetBase;
      this.ball.attachTo(fielder);
      this.selectedFielder = fielder;
      this.sound.playCatch();
      if (targetBaseName && BASES[targetBaseName]) {
        const bPos = BASES[targetBaseName];
        const safeRunner = this.runners.find((r) => !r.isOut && !r.scored && r.isOnBase && Math.hypot(r.x - bPos.x, r.y - bPos.y) < 18);
        if (safeRunner && Math.hypot(fielder.x - bPos.x, fielder.y - bPos.y) < 28) {
          this._coachSay('safe', null);
        }
      }
      return;
    }

    // 2. Fly-Out OR Playground 1-Carom Catch Out (with Kid Dropped-Fly Errors!)
    if (this.ball.mode === 'inPlay' && this.ball.groundBounces === 0) {
      const isPureFly = this.ball.caromCount === 0;
      const isLegalCarom = this.ball.isCaromCatchable;
      if (isPureFly || isLegalCarom) {
        if (this._rollKidFieldingError(fielder, 'fly')) {
          // Kid muffed the fly ball — BOINK off their hands/chest into live play!
          fielder.errorCooldown = 0.72;
          this.ball.groundBounces = 1;
          this.ball.isCaromCatchable = false;
          this.ball.lockedFair = isFairTerritory(this.ball.x, this.ball.y);
          this.ball.vx = this.ball.vx * 0.25 + (Math.random() - 0.5) * 125;
          this.ball.vy = this.ball.vy * 0.25 + (Math.random() - 0.5) * 125;
          this.ball.vz = 76;
          this.ball.squishTimer = 0.14;
          this.sound.playPeg();
          const labels = this.lighting.phase !== TIME_PHASES.DAYTIME
            ? ['LOST IT IN THE DUSK!', 'DROPPED IT!!', 'OFF THE CHEST!']
            : ['DROPPED IT!!', 'OFF THE HANDS!', 'DOINK — ERROR!'];
          const msg = labels[Math.floor(Math.random() * labels.length)];
          this._spawnFloatingCallout(fielder.x, fielder.y - 54, msg, '#fb923c');
          if (this.ball.lockedFair) {
            this._releaseHoldingRunnersOnBounce();
          } else {
            this._handleFoulBall('standard');
          }
          return;
        }

        this.ball.attachTo(fielder);
        this.selectedFielder = fielder;
        this.sound.playCatch();
        this._handleCaughtFlyOrCarom(fielder, isLegalCarom);
        return;
      }
    }

    // 3. Grounder / Bounced Ball Scoop (with Kid Bobble & Through-the-Legs Errors!)
    if (this.ball.z <= 27) {
      const dHome = distanceFromHome(this.ball.x, this.ball.y);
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

      if (!this.ball.alreadyBobbled && this._rollKidFieldingError(fielder, 'grounder')) {
        this.ball.alreadyBobbled = true;
        fielder.errorCooldown = 0.72;
        this.sound.playBounce('turf', 0.85);
        const speed2D = Math.hypot(this.ball.vx, this.ball.vy);
        if (speed2D > 90 && Math.random() < 0.52) {
          // Rolled right through their legs!
          const keepSpd = Math.max(130, speed2D * 0.78);
          this.ball.vx = (this.ball.vx / speed2D) * keepSpd;
          this.ball.vy = (this.ball.vy / speed2D) * keepSpd;
          this._spawnFloatingCallout(fielder.x, fielder.y - 54, 'THROUGH THE LEGS!!', '#fb923c');
        } else {
          // Bobbled off their sneakers!
          this.ball.vx = (Math.random() - 0.5) * 145;
          this.ball.vy = (Math.random() - 0.5) * 145;
          this.ball.vz = 60;
          this._spawnFloatingCallout(fielder.x, fielder.y - 54, 'BOBBLED IT!!', '#fb923c');
        }
        return;
      }

      this.ball.attachTo(fielder);
      this.selectedFielder = fielder;
      fielder.throwDelay = 0.12;
      this.pegWindowTimer = 0;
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
      this.hitstopTimer = 0.055;
      this.screenShake = 6.5;
      this._spawnImpactRing(fielder.x, fielder.y, '#fb923c', 65);
      const srcLabel = (this.ball.caromSource || 'fence').toUpperCase();
      const caromTitle = this.solBloom.congressmanMode ? '🏛️ VETOED — CAROM OUT!!' : 'CAROM CATCH — OUT!!';
      this.banners.showBanner(caromTitle, `${fielder.kid.name} snagged it off the ${srcLabel} before it touched ground!`, 'carom', 2.3);
      this._coachSay('caromOut', 'double');
      this.solBloom.triggerCameo(
        this.solBloom.congressmanMode ? 'VETOED BY THE HOUSE!!' : 'WHAT A CAROM!!',
        { playRiff: true }
      );
    } else {
      if (this.solBloom.congressmanMode && fielder.diveTimer > 0) {
        this._spawnFloatingCallout(fielder.x, fielder.y - 54, '🏛️ VETOED!!', '#fde047');
        this.solBloom.triggerCameo('MOTION VETOED!!', { playRiff: true });
      }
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

  _handleAIFielderWithBall(holder, dt, moveSpeed, allowRandomPeg = true) {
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

    // 2. High-arm CPU kids occasionally go for a juicy close-range PEG! (Coach J plays nice and throws to bases)
    const exposed = this.getNearestExposedRunner(holder);
    if (allowRandomPeg && !holder.isCoach && exposed && arm >= 7 && Math.hypot(holder.x - exposed.x, holder.y - exposed.y) < 210 && Math.random() < 0.08) {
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
    const dx = bPos.x - holder.x;
    const dy = bPos.y - holder.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 22) return; // Already at that base!

    // Coach J throws steady, accurate relays to bases — never airmailing overthrows into the benches!
    if (holder.isCoach) {
      this.ball.launchThrowToBase(holder, baseName, bPos, arm, { isOverthrow: false, basePos: bPos });
      return;
    }

    const isOutfield = holder.role.includes('F') || holder.role === 'ROV' || holder.role === 'OF';
    const age = Math.max(6, Math.min(11, Number(holder.kid?.age) || 9));
    const isOverthrowBase = baseName === 'first' || baseName === 'third' || baseName === 'home';
    const isRushed = this.runners.some(
      (r) => !r.isOut && !r.scored && !r.isOnBase && Math.hypot(r.x - bPos.x, r.y - bPos.y) < 135
    );
    const isDark = this.lighting.phase !== TIME_PHASES.DAYTIME;

    // Classic playground overthrows: kids rushing throws to 1st, 3rd, or Home (or long throws)
    // occasionally airmail it past the baseman toward the benches/fence — triggering Coach's
    // "ONE BASE ON AN OVERTHROW!" rule (~1-2 times per 5-inning game)!
    let overthrowProb = 0;
    if (dist > 105 && isOverthrowBase) {
      // Base rate scaled by age (6yo: 9%, 9yo: 5.4%, 11yo: 3%) + low-arm / rush / distance / dusk
      overthrowProb = 0.09 - (age - 6) * 0.012;
      if (arm <= 6) overthrowProb += 0.025;
      if (isRushed) overthrowProb += 0.03;
      if (dist > 260) overthrowProb += 0.025;
      if (isOutfield) overthrowProb += 0.02;
      if (isDark) overthrowProb += 0.015;
      overthrowProb = Math.max(0.025, Math.min(0.16, overthrowProb));
    } else if (isOutfield && dist > 260) {
      overthrowProb = age <= 8 || arm <= 6 ? 0.05 : 0.02;
    }

    if (Math.random() < overthrowProb) {
      // Sail the ball clearly PAST the base along the throw vector (toward foul benches/fence!)
      const ux = dx / dist;
      const uy = dy / dist;
      const px = -uy;
      const py = ux;
      const overshoot = 130 + Math.random() * 75;
      const lateral = (Math.random() - 0.5) * 44;
      const target = {
        x: bPos.x + ux * overshoot + px * lateral,
        y: bPos.y + uy * overshoot + py * lateral
      };
      this._spawnFloatingCallout(holder.x, holder.y - 48, 'OVERTHROW!!', '#fb923c');
      this.ball.launchThrowToBase(holder, baseName, target, arm, { isOverthrow: true, basePos: bPos });
      return;
    }

    // Mild off-line outfield throws that stay playable (not a full dead-ball overthrow)
    const wildProb = isOutfield && dist > 250
      ? (age <= 8 || arm <= 6 ? 0.14 : 0.06)
      : 0.02;

    let target = bPos;
    if (Math.random() < wildProb) {
      const angle = Math.random() * Math.PI * 2;
      const err = 30 + Math.random() * 20;
      target = { x: bPos.x + Math.cos(angle) * err, y: bPos.y + Math.sin(angle) * err };
      this._spawnFloatingCallout(holder.x, holder.y - 48, 'OFF-LINE THROW!', '#fb923c');
    }

    this.ball.launchThrowToBase(holder, baseName, target, arm, { isOverthrow: false, basePos: bPos });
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
    this.input.rumble(120, 0.6, 0.35);
    this.hitstopTimer = 0.055;
    this.screenShake = 7.5;
    this._spawnImpactRing(runner.x, runner.y - 16, headShot ? '#38bdf8' : '#ef4444', 60);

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

    // Dead-ball overthrow award: let every runner finish jogging safely to their +1 base, then move on!
    if (this.overthrowAwardActive) {
      this.overthrowTimer += dt;
      if ((allSettled && this.overthrowTimer >= 1.25) || this.overthrowTimer >= 4.2) {
        this._commitRunnersAndNextBatter();
      }
      return;
    }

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
    // If batter wasn't put out during the play, advance batting order & build Rally streak!
    const batterRunner = this.runners.find((r) => r.startBase === 0);
    if (batterRunner && !batterRunner.isOut) {
      this._advanceBattingOrder();
      if (this.isUserTeamBatting()) {
        this.teamHitStreak += 1;
        if (this.teamHitStreak === 2) {
          this._spawnFloatingCallout(BASES.home.x - 90, BASES.home.y - 68, '⚡ RALLY TIME!', '#fde047');
        }
      } else {
        this.pitcherStrikeStreak = 0;
      }
    }

    this.baseOccupants = { 1: null, 2: null, 3: null };
    for (const r of this.runners) {
      if (r.isOut || r.scored) continue;
      const b = Math.max(1, Math.min(3, Math.round(r.progress)));
      this.baseOccupants[b] = r.kid;
    }

    this.state = 'PLAY_RESET';
    this.stateTimer = 0.62;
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
      const foulOutTitle = this.solBloom.congressmanMode ? '🏛️ FILIBUSTER ENDED — OUT!!' : '5TH FOUL — OUT!!';
      this.banners.showBanner(foulOutTitle, 'Sol Bloom 5-Foul Limit reached!', 'info', 2.0);
      this._recordOutAndQueueNext('FIFTH FOUL — OUT!');
      return;
    }

    if (this.strikes < 2) {
      this.strikes += 1;
    }

    if (this.solBloom.congressmanMode && this.fouls >= 3) {
      this._spawnFloatingCallout(BASES.home.x - 40, BASES.home.y - 68, `🏛️ FILIBUSTER!! (${this.fouls}/5)`, '#fde047');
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

  _handleOverthrow(ev) {
    if (this.overthrowAwardActive) return;
    if (ev.baseName === 'mound') return;

    const liveRunners = this.runners
      .filter((r) => !r.isOut && !r.scored)
      .sort((a, b) => b.progress - a.progress);
    if (liveRunners.length === 0) return;

    this.overthrowAwardActive = true;
    this.overthrowTimer = 0;
    this.pegWindowActive = false;

    // Award every live runner exactly ONE extra base (and cap them there — no circling the diamond!)
    let prevAwarded = 5;
    for (const r of liveRunners) {
      const baseAtThrow = Math.max(1, Math.ceil(r.progress - 0.05));
      let awarded = Math.min(4, baseAtThrow + 1);
      if (awarded < 4 && awarded >= prevAwarded) {
        awarded = Math.max(1, prevAwarded - 1);
      }
      r.targetBase = awarded;
      r.overranFirst = false;
      r.taggedUpAfterCatch = true;
      r.isOnBase = false;
      prevAwarded = awarded;
    }

    const baseLabels = { first: '1st', second: '2nd', third: '3rd', home: 'Home' };
    const bLabel = baseLabels[ev.baseName] || 'the base';
    let subtitle = `Throw sailed past ${bLabel} — every runner takes 1 base!`;
    if (ev.reason === 'benches') {
      subtitle = 'Overthrow bounced into the park benches — 1 base only!';
    } else if (ev.reason === 'fence' || ev.reason === 'overFence') {
      subtitle = 'Overthrow hit the outer fence — every runner takes 1 base!';
    } else if (ev.reason === 'outTheGap') {
      subtitle = 'Overthrow escaped the playground — take 1 base!';
    }

    this._coachSay('overthrow', 'double');
    this.banners.showBanner('ONE BASE ON AN OVERTHROW!!', subtitle, 'overthrow', 2.6);
    this.screenShake = 4.5;
    this._spawnImpactRing(ev.x, ev.y, '#f59e0b', 56);
    this._spawnFloatingCallout(ev.x, ev.y - 36, 'ONE BASE!!', '#fde047');
    this.onUIChange();
  }

  _handleDeadBallInterference(ev = null) {
    this.ball.mode = 'dead';
    if (ev?.name) {
      const owner = ev.name;
      const src = ev.source || 'scooter';
      this._coachSay('interference', 'double', null, {
        textOverride: `HOLD UP — ${owner.toUpperCase()}'S ${src.toUpperCase()}! DEAD BALL — TAKE ONE BASE!`,
        skipVoiceClip: true
      });
      this.banners.showBanner(
        `${owner.toUpperCase()} INTERFERENCE!`,
        `${owner}'s ${src} got in the way — Dead Ball, everybody takes one base!`,
        'info',
        2.6
      );
      if (typeof ev.x === 'number' && typeof ev.y === 'number') {
        this._spawnFloatingCallout(ev.x, ev.y - 36, `${owner.toUpperCase()} ON THE TRACK!!`, '#fb923c');
      }
    } else {
      this._coachSay('interference', 'double');
      this.banners.showBanner('PLAYGROUND INTERFERENCE!', 'Dead Ball — Everybody advances one base!', 'info', 2.4);
    }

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
    const opp = this.getFieldingTeam();
    team.score += runs;
    if (
      this.solBloom.congressmanMode &&
      opp &&
      team.score - opp.score >= 5 &&
      this.solBloom.landslideAnnouncedForTeam !== team.name
    ) {
      this.solBloom.landslideAnnouncedForTeam = team.name;
      this.banners.showBanner('🏛️ LANDSLIDE!!', `${team.name} opens up a ${team.score - opp.score}-run lead!`, 'homeRun', 2.4);
      this.solBloom.triggerCameo('A LANDSLIDE VICTORY!!', { playRiff: true });
    }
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
        this.solBloom.triggerCameo(
          this.solBloom.congressmanMode ? 'UNANIMOUS VICTORY!!' : 'WALK-OFF SHOWMANSHIP!!',
          { playRiff: true, force: true }
        );
        this._finishGame(
          this.solBloom.congressmanMode
            ? '🏛️ UNANIMOUS WALK-OFF VICTORY!!'
            : 'WALK-OFF VICTORY IN LAST LICKS!!'
        );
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
    if (this.isUserTeamBatting()) this.teamHitStreak = 0;
    this.onUIChange();
    if (this.outs >= this.maxOutsPerHalf) {
      this.ball.mode = 'dead';
      this.state = 'PLAY_RESET';
      this.stateTimer = 1.05;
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

    // 2. Regulation innings (3, 5, or 9) & Max 1 Extra Inning cap!
    if (this.inning >= this.regulationInnings) {
      if (home.score !== away.score) {
        const winner = home.score > away.score ? home.name : away.name;
        this._finishGame(`${winner} wins in ${this.inning} innings!`);
        return;
      }
      if (this.inning >= this.regulationInnings + 1) {
        this._finishGame(`END OF INNING ${this.inning} — PLAYGROUND TIE GAME!`);
        return;
      }
      // Tied after regulation and still light enough -> 1 Extra Inning!
      this.banners.showBanner(`EXTRA INNING (${this.inning + 1})!`, `Tied after ${this.regulationInnings} — One extra inning max!`, 'info', 2.4);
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
    // 1. Organic "WATER BREAK!!" (at most TWICE per game; refreshes pitcher stamina +25!)
    const waterBreakInnings = this.regulationInnings <= 5 ? [2, 4] : [3, 6];
    if (
      this.autoWaterBreaksUsed < 2 &&
      waterBreakInnings.includes(this.completedInningNumber)
    ) {
      this.autoWaterBreaksUsed += 1;
      for (const t of this.teams) {
        for (const id of Object.keys(t.staminaMap)) {
          t.staminaMap[id] = Math.min(100, t.staminaMap[id] + 25);
        }
      }
      this._spawnHalfInningPositions();
      this._assignWaterBreakBenchTargets();
      this.state = 'AUTO_WATER_BREAK';
      this.stateTimer = 3.5;
      this.banners.showBanner('WATER BREAK!!', 'All players hit the benches — Pitcher stamina +25%!', 'waterBreak', 3.2);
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
      if (this.teams[targetIdx].roster.length >= 7) {
        this.coachFieldingAnnouncedTeams.delete(targetIdx);
      }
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
        if (team.pitcherId === leavingKid.id && team.roster.length > 0) {
          const score = (k) => (k.stats?.pitching || 5) + (k.preferredPositions?.includes('P') ? 3 : 0);
          const bestP = [...team.roster].sort((a, b) => score(b) - score(a))[0];
          team.pitcherId = bestP?.id || team.roster[0].id;
        }
        const coachWillHelp = team.roster.length < 7;
        if (team.roster.length === 6) {
          this.coachFieldingAnnouncedTeams.delete(leaveTeamIdx);
        }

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
        const coachName = this.coachConfig?.name || 'Coach J';
        this.banners.showBanner(
          'GOTTA GO HOME!',
          coachWillHelp
            ? `${leavingKid.name} got called home for dinner — ${team.name} down to ${team.roster.length} kids (${coachName} will help field!).`
            : `${leavingKid.name} got called home for dinner — ${team.name} down to ${team.roster.length} players!`,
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

  _coachSay(quoteCategory, whistlePattern = 'short', voiceKey = null, { textOverride = null, skipVoiceClip = false } = {}) {
    const list = this.coachConfig?.quotes?.[quoteCategory] || ['PLAY ON!'];
    const line = textOverride || list[Math.floor(Math.random() * list.length)];
    this.banners.showCoachBubble(line, 2.6);

    const callAnim = quoteCategory.includes('Safe') || quoteCategory === 'safe'
      ? 'callSafe'
      : quoteCategory.includes('Out') || quoteCategory === 'out' || quoteCategory === 'pegOut'
        ? 'callOut'
        : 'whistle';
    this.coachEntity.anim = callAnim;
    this.coachEntity.animTimer = 1.4;
    if (this.coachFielder) {
      this.coachFielder.callAnim = callAnim;
      this.coachFielder.callAnimTimer = 1.4;
    }

    if (whistlePattern) this.sound.playWhistle(whistlePattern);

    // Every Coach call speaks its synthesized voice clip right after the whistle chirp!
    const clipKey = skipVoiceClip
      ? '__dynamic__'
      : (voiceKey && this.coachConfig?.voiceClips?.[voiceKey]) ? voiceKey : quoteCategory;
    const whistleDelayMs = whistlePattern === 'long' ? 320 : whistlePattern === 'double' ? 250 : whistlePattern ? 130 : 0;
    this.sound.playCoachCall(clipKey, skipVoiceClip ? {} : this.coachConfig?.voiceClips, whistleDelayMs, line);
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

    const shakeX = this.screenShake > 0.2 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;
    const shakeY = this.screenShake > 0.2 ? (Math.random() - 0.5) * this.screenShake * 2 : 0;

    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-left + shakeX, -top + shakeY);

    // 1. Sol Bloom Playground Reference Artwork Background (exact 16:9!)
    if (this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      ctx.fillStyle = '#4d7c4f';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 1b. World-space Sidewalk Chalk Scoreboard on the asphalt promenade below hopscotch
    this.chalkScoreboard.render(ctx, this);

    // 1c. World-space NYC Parks "Sol Bloom Playground" Historical Plaque on bottom fence (west of gate)
    const isWaterBreakView = this.isPausedWaterBreak || this.state === 'AUTO_WATER_BREAK';
    this.solBloom.renderWorldPlaque(ctx, this.animTime, {
      isWaterBreak: isWaterBreakView,
      isLivePlay: !this.isPausedWaterBreak && this.state === 'BALL_IN_PLAY'
    });

    // 2. World-space tactical overlays (Minimum-kick bunt line, aim arrow, smooth-roll meter, base/peg prompts)
    renderWorldTacticalOverlays(ctx, this);

    // 3. Y-sorted Characters (Parents, Toddlers, Track Riders, Basketballers, Fielders, Runners, Batter, Coach)
    const { stretch: shadowStretch, angle: shadowAngle } = this.lighting.getShadowParams();
    const isNight = this.lighting.phase === TIME_PHASES.STREETLIGHTS;
    const renderList = [];

    this.backgroundLife.collectRenderables(renderList, shadowStretch, shadowAngle, isNight);

    // Fielders (including Coach J when stepping in for a short-handed team!)
    for (const f of this.fielders) {
      const teamColor = this.teams[f.teamIndex].color;
      const isSelected = !this.isUserTeamBatting() && f === this.selectedFielder && !this.isPausedWaterBreak;
      const holding = this.ball.mode === 'held' && this.ball.holder === f && !this.isPausedWaterBreak;
      const ageScale = f.isCoach ? 1.0 : getKidAgeScale(f.kid.age);
      const drawAnim = (f.isCoach && f.anim === 'idle' && f.callAnimTimer > 0 && f.callAnim)
        ? f.callAnim
        : f.anim;

      const hidePitcherNameForBadge =
        f.role === 'P' &&
        !this.isUserTeamBatting() &&
        (this.state === 'PLAYER_PITCH_AIM' || this.state === 'PITCHING');

      renderList.push({
        y: f.y,
        draw: (c) => drawCharacter(c, {
          x: f.x,
          y: f.y,
          scale: ageScale,
          kind: f.isCoach ? 'coach' : 'kid',
          appearance: f.kid.appearance,
          facing: f.facing,
          anim: drawAnim,
          animTime: this.animTime,
          teamColor,
          isSelected,
          hasBall: holding,
          shadowStretch,
          shadowAngle,
          label: f.isCoach
            ? `${f.kid.name} (${f.role})`
            : ((isSelected && !hidePitcherNameForBadge) ? `${f.kid.name} (${f.role})` : null)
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

    // Coach at umpire spot behind home plate (hidden when Coach J has stepped into the field!)
    if (!this.isCoachFielding) {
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
          label: this.coachConfig?.name || 'Coach J'
        })
      });
    }

    // Sort back-to-front by Y coordinate
    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) {
      item.draw(ctx);
    }

    // 3b. Floating on-field "KICKER" / "PITCHER" chevron badge above the active kid
    renderActiveRoleBadge(ctx, this);

    // 4. Red Rubber Kickball (when in flight / rolling!)
    if (this.ball.mode !== 'held' && this.ball.mode !== 'dead' && !this.isPausedWaterBreak) {
      drawKickball(ctx, this.ball, shadowStretch, shadowAngle);
    }

    // 5. Chalk puffs, tree leaf bursts, swish sparkles, impact shockwaves & floating comic callouts!
    this.backgroundLife.drawParticles(ctx);

    for (const ring of this.impactRings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ring.life / ring.maxLife);
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }

    for (const c of this.floatingCallouts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 2.2);
      ctx.font = '900 22px "Trebuchet MS", Impact, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }

    // 6. Afternoon -> Golden Hour -> Dusk -> Lit Windows & Streetlights Overlay (+ 1893 Sepia Mode!)
    this.lighting.renderWorldLighting(ctx, { congressmanMode: this.solBloom.congressmanMode });

    // 7. Coach's world-space speech bubble (anchors to Coach J in the field if he's fielding!)
    const bubbleCoach = (this.isCoachFielding && this.coachFielder) ? this.coachFielder : this.coachEntity;
    this.banners.renderCoachBubble(ctx, bubbleCoach.x, bubbleCoach.y, {
      left,
      top,
      right: left + viewW,
      bottom: top + viewH
    });

    ctx.restore(); // End world camera transform

    // 8. Screen-space Scoreboard, Count/Foul/Outs & Event Splash Graphics ("LAST LICKS!", "WATER BREAK!", etc.)
    if (this.state !== 'TITLE') {
      renderScreenHUD(ctx, this);
    }
    this.banners.renderScreenBanner(ctx, this.isPausedWaterBreak);

    // 9. Sol Bloom "Toasty!" Cameo Pop-In & 1893 Congressman Mode Badge
    this.solBloom.renderScreenOverlay(ctx, this.state === 'TITLE');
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
