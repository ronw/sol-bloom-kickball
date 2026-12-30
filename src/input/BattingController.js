/**
 * Sol Bloom Kickball — Swappable Multi-Mode Batting Controller
 *
 * Implements all 3 playtestable kicking mechanics cleanly behind a unified strategy interface:
 * 1. `pureTiming`  — Pre-Pitch Aim & Kick Style (Grounder / Line Drive / Big Boot) + 1-Tap Pure Timing
 * 2. `sweetSpot`   — Moving Foot Sweet-Spot Reticle over Home Plate + 1-Tap Contact Kick
 * 3. `runUp`       — 2-Tap Kickball Run-Up (Tap 1: Sprint up to plate, Tap 2: Boot it; B cancels!)
 */

import { BASES } from '../world/PlaygroundMap.js';

const THIRD_LINE_ANGLE = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
const FIRST_LINE_ANGLE = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
const CENTER_FIELD_ANGLE = (THIRD_LINE_ANGLE + FIRST_LINE_ANGLE) * 0.5;
const HALF_SPREAD = (FIRST_LINE_ANGLE - THIRD_LINE_ANGLE) * 0.52;

const MODE_STORAGE_KEY = 'sol_bloom_batting_mode_v1';

export const BATTING_MODES = [
  {
    id: 'pureTiming',
    label: '1-Tap Timing',
    short: '1-TAP',
    desc: 'Pick Aim & Kick Style pre-pitch, then 1-tap Space/A on time (don\'t tap on Bouncies!)'
  },
  {
    id: 'sweetSpot',
    label: 'Foot Reticle',
    short: 'RETICLE',
    desc: 'Move your Sneaker Sweet-Spot circle onto the rolling ball, then 1-tap Space/A to boot it!'
  },
  {
    id: 'runUp',
    label: '2-Tap Run-Up',
    short: 'RUN-UP',
    desc: 'Tap 1 starts your kid\'s sprint to Home Plate, Tap 2 boots the ball (Shift/B holds up!)'
  }
];

export const KICK_STYLES = [
  { id: 'grounder', label: 'GROUNDER', loftBias: -0.78, powerBonus: 1.04, windowBonus: 1.05 },
  { id: 'lineDrive', label: 'LINE DRIVE', loftBias: 0.05, powerBonus: 1.0, windowBonus: 1.14 },
  { id: 'bigBoot', label: 'BIG BOOT', loftBias: 0.85, powerBonus: 1.12, windowBonus: 0.88 }
];

/**
 * Mode 1: Pre-Pitch Aim & Kick Style (Grounder / Line Drive / Big Boot) + 1-Tap Pure Timing
 */
export class PureTimingStrategy {
  constructor() {
    this.modeId = 'pureTiming';
    this.styleIndex = 1; // Default: Line Drive
    this.prevStepY = 0;
    this.resetForPitch();
  }

  resetForPitch() {
    this.aimBias = 0;
    this.prevStepY = 0;
  }

  update(dt, inputFrame, pitchInFlight) {
    // Allow aiming pre-pitch (and fine nudging right up until contact)
    if (Math.abs(inputFrame.moveX) > 0.08) {
      this.aimBias = Math.max(-1.05, Math.min(1.05, this.aimBias + inputFrame.moveX * 1.9 * dt));
    }

    // Discrete Kick Style cycling with W/S or Up/Down
    const stepY = inputFrame.moveY < -0.45 ? 1 : inputFrame.moveY > 0.45 ? -1 : 0;
    if (stepY !== 0 && stepY !== this.prevStepY) {
      this.styleIndex = Math.max(0, Math.min(KICK_STYLES.length - 1, this.styleIndex + stepY));
    }
    this.prevStepY = stepY;

    if (!pitchInFlight) return { kickTriggered: false };

    if (inputFrame.justPressedA) {
      const style = KICK_STYLES[this.styleIndex];
      return {
        kickTriggered: true,
        modeId: this.modeId,
        aimBias: this.aimBias,
        loftBias: style.loftBias,
        strength: 0.94 * style.powerBonus,
        windowBonus: style.windowBonus,
        kickStyleId: style.id
      };
    }
    return { kickTriggered: false };
  }

  getHUDState() {
    const style = KICK_STYLES[this.styleIndex];
    return {
      modeId: this.modeId,
      aimAngleRad: CENTER_FIELD_ANGLE + this.aimBias * HALF_SPREAD,
      aimBias: this.aimBias,
      loftBias: style.loftBias,
      kickStyleLabel: style.label,
      kickStyleId: style.id
    };
  }
}

/**
 * Mode 2: Moving Foot Sweet-Spot Reticle over Home Plate + 1-Tap Contact Kick
 */
export class SweetSpotReticleStrategy {
  constructor() {
    this.modeId = 'sweetSpot';
    this.resetForPitch();
  }

  resetForPitch() {
    this.reticleX = BASES.home.x;
    this.reticleY = BASES.home.y;
  }

  update(dt, inputFrame, pitchInFlight) {
    const speed = 155;
    if (Math.hypot(inputFrame.moveX, inputFrame.moveY) > 0.06) {
      this.reticleX += inputFrame.moveX * speed * dt;
      this.reticleY += inputFrame.moveY * speed * dt;
      // Keep reticle inside a generous box around Home Plate
      const dx = this.reticleX - BASES.home.x;
      const dy = this.reticleY - BASES.home.y;
      const d = Math.hypot(dx, dy);
      if (d > 44) {
        this.reticleX = BASES.home.x + (dx / d) * 44;
        this.reticleY = BASES.home.y + (dy / d) * 44;
      }
    }

    if (!pitchInFlight) return { kickTriggered: false };

    if (inputFrame.justPressedA) {
      const dx = (this.reticleX - BASES.home.x) / 44;
      const dy = (this.reticleY - BASES.home.y) / 44;
      return {
        kickTriggered: true,
        modeId: this.modeId,
        aimBias: Math.max(-1, Math.min(1, dx * 0.75)),
        loftBias: Math.max(-0.9, Math.min(0.95, dy * 0.95)), // Reticle placed slightly low/under ball = High Fly!
        strength: 0.96,
        reticleX: this.reticleX,
        reticleY: this.reticleY
      };
    }
    return { kickTriggered: false };
  }

  getHUDState() {
    const dx = (this.reticleX - BASES.home.x) / 44;
    const dy = (this.reticleY - BASES.home.y) / 44;
    const loft = Math.max(-0.9, Math.min(0.95, dy * 0.95));
    return {
      modeId: this.modeId,
      aimAngleRad: CENTER_FIELD_ANGLE + dx * 0.75 * HALF_SPREAD,
      aimBias: dx * 0.75,
      loftBias: loft,
      reticleX: this.reticleX,
      reticleY: this.reticleY,
      kickStyleLabel: loft > 0.35 ? 'HIGH FLY' : loft < -0.35 ? 'GROUNDER' : 'LINE DRIVE'
    };
  }
}

/**
 * Mode 3: 2-Tap Kickball Run-Up (Tap 1 starts 2-step sprint to Home Plate, Tap 2 boots it!)
 */
export class RunUpTwoTapStrategy {
  constructor() {
    this.modeId = 'runUp';
    this.resetForPitch();
  }

  resetForPitch() {
    this.aimBias = 0;
    this.loftBias = 0.12;
    this.runUpActive = false;
    this.runUpProgress = 0; // 0 (back) .. 1.0 (sweet spot at plate) .. 1.25 (over-ran)
    this.cancelFlashTimer = 0;
  }

  update(dt, inputFrame, pitchInFlight) {
    if (this.cancelFlashTimer > 0) this.cancelFlashTimer -= dt;

    if (Math.abs(inputFrame.moveX) > 0.08) {
      this.aimBias = Math.max(-1.05, Math.min(1.05, this.aimBias + inputFrame.moveX * 1.9 * dt));
    }
    if (Math.abs(inputFrame.moveY) > 0.1) {
      this.loftBias = Math.max(-0.85, Math.min(0.9, -inputFrame.moveY * 0.85));
    }

    if (!pitchInFlight) return { kickTriggered: false };

    // Cancel run-up with B / Shift / Right-Click to hold up on a Bouncy!
    if (this.runUpActive && inputFrame.justPressedB) {
      this.runUpActive = false;
      this.runUpProgress = 0;
      this.cancelFlashTimer = 0.65;
      return { kickTriggered: false, checkedKick: true };
    }

    if (this.runUpActive) {
      this.runUpProgress = Math.min(1.25, this.runUpProgress + 2.35 * dt);
      if (inputFrame.justPressedA) {
        // Momentum bonus peaks around runUpProgress 0.65 .. 1.05!
        const distFromIdeal = Math.abs(this.runUpProgress - 0.88);
        const runUpPower = Math.max(0.45, 1.08 - distFromIdeal * 0.85);
        this.runUpActive = false;
        this.runUpProgress = 0;
        return {
          kickTriggered: true,
          modeId: this.modeId,
          aimBias: this.aimBias,
          loftBias: this.loftBias,
          strength: runUpPower
        };
      }
    } else if (inputFrame.justPressedA) {
      // Tap 1: Begin 2-step kickball run-up!
      this.runUpActive = true;
      this.runUpProgress = 0.05;
      return { kickTriggered: false, startedRunUp: true };
    }

    return { kickTriggered: false };
  }

  getHUDState() {
    return {
      modeId: this.modeId,
      aimAngleRad: CENTER_FIELD_ANGLE + this.aimBias * HALF_SPREAD,
      aimBias: this.aimBias,
      loftBias: this.loftBias,
      runUpActive: this.runUpActive,
      runUpProgress: this.runUpProgress,
      checkedCancel: this.cancelFlashTimer > 0,
      kickStyleLabel: this.loftBias > 0.35 ? 'HIGH FLY' : this.loftBias < -0.35 ? 'GROUNDER' : 'LINE DRIVE'
    };
  }
}

export class BattingController {
  constructor() {
    let saved = 'pureTiming';
    try {
      const s = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (BATTING_MODES.some((m) => m.id === s)) saved = s;
    } catch (_) {}
    this.setMode(saved);
  }

  setMode(modeId) {
    this.modeId = modeId;
    if (modeId === 'sweetSpot') this.strategy = new SweetSpotReticleStrategy();
    else if (modeId === 'runUp') this.strategy = new RunUpTwoTapStrategy();
    else {
      this.modeId = 'pureTiming';
      this.strategy = new PureTimingStrategy();
    }
    try {
      window.localStorage.setItem(MODE_STORAGE_KEY, this.modeId);
    } catch (_) {}
  }

  cycleMode() {
    const idx = BATTING_MODES.findIndex((m) => m.id === this.modeId);
    const next = BATTING_MODES[(idx + 1) % BATTING_MODES.length];
    this.setMode(next.id);
    return next;
  }

  getModeMeta() {
    return BATTING_MODES.find((m) => m.id === this.modeId) || BATTING_MODES[0];
  }

  resetForPitch() {
    this.strategy.resetForPitch();
  }

  update(dt, inputFrame, pitchInFlight) {
    return this.strategy.update(dt, inputFrame, pitchInFlight);
  }

  getHUDState() {
    return this.strategy.getHUDState();
  }
}

/**
 * Resolves a kick attempt against the live pitched ball position, batter stats,
 * pitch precision tier ('gold' / 'green' / 'yellow'), and team momentum ('RALLY TIME!').
 */
export function evaluateKickContact(ball, kickIntent, batter, { rallyBoost = false } = {}) {
  const contactStat = batter?.stats?.contact || 7;
  const powerStat = batter?.stats?.kickPower || 7;
  const windowMult = (kickIntent.windowBonus || 1.0) * (rallyBoost ? 1.12 : 1.0);
  const goldPenalty = ball.pitchTier === 'gold' ? 0.84 : 1.0;

  let refX = BASES.home.x;
  let refY = BASES.home.y;
  if (kickIntent.modeId === 'sweetSpot' && kickIntent.reticleX !== undefined) {
    refX = kickIntent.reticleX;
    refY = kickIntent.reticleY;
  }

  const distToRef = Math.hypot(ball.x - refX, ball.y - refY);
  const distToPlate = Math.hypot(ball.x - BASES.home.x, ball.y - BASES.home.y);

  // Generous, readable contact window (30px..48px depending on Contact stat & Kick Style)
  const hitWindow = (28 + contactStat * 1.8) * windowMult * goldPenalty;
  if (ball.mode !== 'pitch' || distToPlate > hitWindow + 24 || distToRef > hitWindow + 20) {
    return { hit: false, whiff: true };
  }

  // Signed timing offset: positive = EARLY kick, negative = LATE kick
  const dx = BASES.home.x - ball.x;
  const dy = BASES.home.y - ball.y;
  const signedTiming = (dx * ball.vx + dy * ball.vy) >= 0 ? distToPlate : -distToPlate;

  const footedDir = batter?.footedness === 'L' ? -1 : 1;
  const timingAngleShift = -(signedTiming / Math.max(18, hitWindow)) * 0.42 * footedDir;
  const angleRad = CENTER_FIELD_ANGLE + (kickIntent.aimBias || 0) * HALF_SPREAD + timingAngleShift;

  // Contact quality (1.0 dead-center sweet spot!)
  const timingQuality = Math.max(0.28, 1 - (distToRef / (hitWindow + 18)) * 0.72);
  const bouncyPenalty = ball.z > 6 ? Math.min(0.42, ball.z / 40) : 0;
  const meatballBonus = ball.pitchTier === 'yellow' ? 1.12 : ball.pitchTier === 'gold' ? 0.88 : 1.0;

  const effectiveStrength = Math.min(1.12, kickIntent.strength || 0.92);
  const maxExit = (365 + powerStat * 34) * meatballBonus * (rallyBoost ? 1.06 : 1.0);
  let exitSpeed = (120 + effectiveStrength * (maxExit - 120)) * timingQuality * (1 - bouncyPenalty * 0.45);

  // Launch vertical velocity (loft)
  let loftBias = kickIntent.loftBias || 0;
  if (kickIntent.modeId === 'sweetSpot' && kickIntent.reticleY !== undefined) {
    // Reticle placed lower on screen than ball = kicking UNDER ball -> high fly!
    loftBias = Math.max(-0.85, Math.min(0.95, (kickIntent.reticleY - ball.y) / 24));
  }

  let loftVz = 68 + (loftBias + 0.32) * 172 * effectiveStrength;
  if (bouncyPenalty > 0.1) {
    loftVz += 140 * bouncyPenalty;
    exitSpeed *= 0.76;
  }
  if (kickIntent.kickStyleId === 'grounder' || (loftBias < -0.55 && bouncyPenalty === 0)) {
    loftVz = Math.max(10, loftVz * 0.32);
    exitSpeed *= 1.08;
  } else if (kickIntent.kickStyleId === 'bigBoot') {
    loftVz += 55;
  }

  const isSweetSpot = timingQuality >= 0.78 && bouncyPenalty < 0.08 && effectiveStrength >= 0.82;

  return {
    hit: true,
    whiff: false,
    angleRad,
    exitSpeed,
    loftVz,
    sliceSpin: timingAngleShift * 72,
    quality: timingQuality * effectiveStrength,
    isSweetSpot
  };
}
