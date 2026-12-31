/**
 * Sol Bloom Kickball — Swappable Multi-Mode Batting Controller
 *
 * Implements all 3 playtestable kicking mechanics cleanly behind a unified strategy interface:
 * 1. `pureTiming`  — Pre-Pitch Aim & Kick Style (Grounder / Line Drive / Big Boot) + 1-Tap Pure Timing
 * 2. `sweetSpot`   — Moving Foot Sweet-Spot Reticle over Home Plate + 1-Tap Contact Kick
 * 3. `runUp`       — 2-Tap Kickball Run-Up (Tap 1: Sprint up to plate, Tap 2: Boot it; B cancels!)
 */

import { BASES, MOUND } from '../world/PlaygroundMap.js';

const THIRD_LINE_ANGLE = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
const FIRST_LINE_ANGLE = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
const CENTER_FIELD_ANGLE = (THIRD_LINE_ANGLE + FIRST_LINE_ANGLE) * 0.5;
const HALF_SPREAD = (FIRST_LINE_ANGLE - THIRD_LINE_ANGLE) * 0.52;

const MODE_STORAGE_KEY = 'sol_bloom_batting_mode_v2';

export const BATTING_MODES = [
  {
    id: 'slingshot',
    label: 'Slingshot Pull',
    short: 'SLING',
    desc: 'Pull back to aim & set kick strength (Grounder → Line Drive → Big Boot), release on time to boot! Slide back to hold up.'
  },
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

function normalizeAngleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Mode 0 (Default): Slingshot Pull-Back & Release Kick!
 * Pull back (mouse/touch drag or hold Space) to aim and charge strength:
 *   Short pull  -> Grounder / Poke (huge sweet spot, zips through infield holes)
 *   Medium pull -> Line Drive (flat screaming gap-splitter)
 *   Full pull   -> Big Boot (deep drive for fences & basketball hoops)
 * Release on time as the ball hits Home Plate to kick! Slide back to center (or right-click/Shift) to hold up.
 */
export class SlingshotKickStrategy {
  constructor() {
    this.modeId = 'slingshot';
    this.resetForPitch();
  }

  resetForPitch() {
    this.aimBias = 0;
    this.pullRatio = 0; // 0..1
    this.isPulling = false;
    this.pullSource = null; // 'drag' | 'key'
    this.dragStartNorm = null;
    this.dragCurrNorm = null;
    this.cancelFlashTimer = 0;
  }

  _classifyPull(pullRatio) {
    if (pullRatio < 0.42) {
      return {
        kickStyleId: 'grounder',
        label: 'GROUNDER',
        loftBias: -0.78,
        strength: 0.70 + (pullRatio / 0.42) * 0.20,
        windowBonus: 1.24
      };
    }
    if (pullRatio < 0.75) {
      const t = (pullRatio - 0.42) / 0.33;
      return {
        kickStyleId: 'lineDrive',
        label: 'LINE DRIVE',
        loftBias: -0.14 + t * 0.26,
        strength: 0.90 + t * 0.14,
        windowBonus: 1.16
      };
    }
    const t = Math.min(1, (pullRatio - 0.75) / 0.25);
    return {
      kickStyleId: 'bigBoot',
      label: 'BIG BOOT',
      loftBias: 0.42 + t * 0.44,
      strength: 1.04 + t * 0.12,
      windowBonus: 0.98
    };
  }

  update(dt, inputFrame, pitchInFlight) {
    if (this.cancelFlashTimer > 0) this.cancelFlashTimer -= dt;

    // Fine keyboard/stick aim nudge always works
    if (Math.abs(inputFrame.moveX) > 0.08 && this.pullSource !== 'drag') {
      this.aimBias = Math.max(-1.08, Math.min(1.08, this.aimBias + inputFrame.moveX * 1.95 * dt));
    }

    const drag = inputFrame.drag;

    // 1. Mouse / Touch Slingshot Drag
    if (drag && (drag.active || drag.justReleased || drag.canceled)) {
      if (drag.canceled || inputFrame.justPressedB) {
        if (this.isPulling) this.cancelFlashTimer = 0.65;
        this.isPulling = false;
        this.pullRatio = 0;
        this.pullSource = null;
        return { kickTriggered: false, checkedKick: true };
      }

      const dx = (drag.currNorm.x - drag.startNorm.x) * 1920;
      const dy = (drag.currNorm.y - drag.startNorm.y) * 1080;
      const pullDist = Math.hypot(dx, dy);
      const isTouch = drag.pointerType === 'touch';
      const maxPull = isTouch ? 172 : 225;
      const minPull = isTouch ? 20 : 24;

      this.dragStartNorm = drag.startNorm;
      this.dragCurrNorm = drag.currNorm;

      if (pullDist >= minPull) {
        // Launch direction is opposite of pull-back vector!
        const launchAngle = Math.atan2(-dy, -dx);
        const relAngle = normalizeAngleDiff(launchAngle, CENTER_FIELD_ANGLE);
        this.aimBias = Math.max(-1.12, Math.min(1.12, relAngle / HALF_SPREAD));
        this.pullRatio = Math.max(0.12, Math.min(1, (pullDist - minPull) / (maxPull - minPull)));
        this.isPulling = true;
        this.pullSource = 'drag';
      } else {
        this.pullRatio = 0;
        this.isPulling = drag.active;
        this.pullSource = drag.active ? 'drag' : null;
      }

      if (drag.justReleased) {
        const releasedPull = this.pullRatio;
        const releasedAim = this.aimBias;
        this.isPulling = false;
        this.pullRatio = 0;
        this.pullSource = null;

        if (!pitchInFlight) {
          // Released before pitch left the mound — don't waste a swing!
          return { kickTriggered: false };
        }
        if (releasedPull < 0.12) {
          this.cancelFlashTimer = 0.65;
          return { kickTriggered: false, checkedKick: true };
        }

        const profile = this._classifyPull(releasedPull);
        return {
          kickTriggered: true,
          modeId: this.modeId,
          aimBias: releasedAim,
          loftBias: profile.loftBias,
          strength: profile.strength,
          windowBonus: profile.windowBonus,
          kickStyleId: profile.kickStyleId,
          pullRatio: releasedPull
        };
      }
      return { kickTriggered: false };
    }

    // 2. Keyboard / Gamepad Hold-to-Pull & Release Fallback (Space / A)
    if (this.pullSource === 'key' && inputFrame.justPressedB) {
      this.isPulling = false;
      this.pullRatio = 0;
      this.pullSource = null;
      this.cancelFlashTimer = 0.65;
      return { kickTriggered: false, checkedKick: true };
    }

    if (inputFrame.isDownA && (!drag || !drag.active)) {
      this.isPulling = true;
      this.pullSource = 'key';
      this.pullRatio = Math.min(1, this.pullRatio + 1.15 * dt);
      return { kickTriggered: false };
    }

    if (this.pullSource === 'key' && inputFrame.justReleasedA) {
      const releasedPull = Math.max(0.25, this.pullRatio);
      const releasedAim = this.aimBias;
      this.isPulling = false;
      this.pullRatio = 0;
      this.pullSource = null;

      if (!pitchInFlight) return { kickTriggered: false };

      const profile = this._classifyPull(releasedPull);
      return {
        kickTriggered: true,
        modeId: this.modeId,
        aimBias: releasedAim,
        loftBias: profile.loftBias,
        strength: profile.strength,
        windowBonus: profile.windowBonus,
        kickStyleId: profile.kickStyleId,
        pullRatio: releasedPull
      };
    }

    return { kickTriggered: false };
  }

  getHUDState() {
    const profile = this._classifyPull(this.isPulling ? this.pullRatio : 0.55);
    return {
      modeId: this.modeId,
      aimAngleRad: CENTER_FIELD_ANGLE + this.aimBias * HALF_SPREAD,
      aimBias: this.aimBias,
      loftBias: profile.loftBias,
      kickStyleLabel: this.isPulling ? `${profile.label} (${Math.round(this.pullRatio * 100)}%)` : 'PULL BACK TO AIM & CHARGE',
      kickStyleId: profile.kickStyleId,
      isPulling: this.isPulling,
      pullRatio: this.pullRatio,
      checkedCancel: this.cancelFlashTimer > 0
    };
  }
}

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

    // Discrete Kick Style cycling with W/S, Up/Down, or B button
    const stepY = inputFrame.moveY < -0.45 ? 1 : inputFrame.moveY > 0.45 ? -1 : 0;
    if (stepY !== 0 && stepY !== this.prevStepY) {
      this.styleIndex = Math.max(0, Math.min(KICK_STYLES.length - 1, this.styleIndex + stepY));
    }
    this.prevStepY = stepY;
    if (inputFrame.justPressedB) {
      this.styleIndex = (this.styleIndex + 1) % KICK_STYLES.length;
    }

    if (!pitchInFlight) return { kickTriggered: false };

    const tapKick = inputFrame.canvasTap?.pointerType === 'touch';
    if (inputFrame.justPressedA || tapKick) {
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

    const tapKick = inputFrame.canvasTap?.pointerType === 'touch';
    if (inputFrame.justPressedA || tapKick) {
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

    const tapAction = inputFrame.justPressedA || (inputFrame.canvasTap?.pointerType === 'touch');

    if (this.runUpActive) {
      this.runUpProgress = Math.min(1.25, this.runUpProgress + 2.35 * dt);
      if (tapAction) {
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
    } else if (tapAction) {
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
    let saved = 'slingshot';
    try {
      const s = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (BATTING_MODES.some((m) => m.id === s)) saved = s;
    } catch (_) {}
    this.setMode(saved);
  }

  setMode(modeId) {
    this.modeId = modeId;
    if (modeId === 'pureTiming') this.strategy = new PureTimingStrategy();
    else if (modeId === 'sweetSpot') this.strategy = new SweetSpotReticleStrategy();
    else if (modeId === 'runUp') this.strategy = new RunUpTwoTapStrategy();
    else {
      this.modeId = 'slingshot';
      this.strategy = new SlingshotKickStrategy();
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

  if (ball.mode !== 'pitch') {
    return { hit: false, whiff: true };
  }

  // Decompose ball position relative to Home Plate into:
  // 1) alongDist (timing along Mound -> Home Plate axis)
  // 2) latDist   (lateral offset off the plate — wild pitches!)
  const axisX = BASES.home.x - MOUND.x;
  const axisY = BASES.home.y - MOUND.y;
  const axisLen = Math.hypot(axisX, axisY);
  const ux = axisX / axisLen;
  const uy = axisY / axisLen;
  const px = -uy;
  const py = ux;

  const relX = ball.x - BASES.home.x;
  const relY = ball.y - BASES.home.y;
  const latDist = Math.abs(relX * px + relY * py);
  const alongDist = Math.abs(relX * ux + relY * uy);

  // Wild pitches off the plate or high-bouncing balls cannot be magically reached!
  const maxLatReach = 21 + contactStat * 0.45; // ~23.5..25.5px (strike zone is 18.5px)
  if (latDist > maxLatReach) {
    return { hit: false, whiff: true, whiffReason: 'wild' };
  }
  if (ball.z > 22) {
    return { hit: false, whiff: true, whiffReason: 'highBounce' };
  }

  const distToRef = Math.hypot(ball.x - refX, ball.y - refY);
  const distToPlate = Math.hypot(relX, relY);

  // Shrink contact window on wide chase pitches (18.5..maxLatReach) or bouncing pitches!
  const wideChasePenalty = latDist > 18.5 ? Math.max(0.45, 1 - (latDist - 18.5) / Math.max(4, maxLatReach - 18.5) * 0.55) : 1.0;
  const bounceHeightPenalty = ball.z > 8 ? Math.max(0.55, 1 - (ball.z - 8) / 20 * 0.45) : 1.0;

  // Readable contact window + outer glancing grace ring
  const hitWindow = (32 + contactStat * 2.0) * windowMult * goldPenalty * wideChasePenalty * bounceHeightPenalty;
  const maxSolidDist = hitWindow + 14;
  const maxGraceDist = hitWindow + 28;

  if (alongDist > maxGraceDist + 6 || distToRef > maxGraceDist) {
    return { hit: false, whiff: true };
  }

  const isWideChase = latDist > 18.5;
  const isGlancing = distToRef > maxSolidDist || isWideChase;

  // Signed timing offset: positive = EARLY kick, negative = LATE kick
  const dx = BASES.home.x - ball.x;
  const dy = BASES.home.y - ball.y;
  const signedTiming = (dx * ball.vx + dy * ball.vy) >= 0 ? distToPlate : -distToPlate;

  const footedDir = batter?.footedness === 'L' ? -1 : 1;
  const timingRatio = signedTiming / Math.max(22, hitWindow);
  const timingAngleShift = -timingRatio * (isGlancing ? 0.56 : 0.34) * footedDir;
  const angleRad = CENTER_FIELD_ANGLE + (kickIntent.aimBias || 0) * HALF_SPREAD + timingAngleShift;

  // Contact quality (1.0 dead-center sweet spot!)
  const jitter = kickIntent.timingJitter || 0;
  const effDist = Math.max(0, distToRef + jitter);
  const timingQuality = isGlancing
    ? 0.36
    : Math.max(0.40, 1 - (effDist / (maxSolidDist + 10)) * 0.58);
  const bouncyPenalty = ball.z > 6 ? Math.min(0.44, ball.z / 38) : 0;
  const meatballBonus = ball.pitchTier === 'yellow' ? 1.10 : ball.pitchTier === 'gold' ? 0.88 : 1.0;

  const effectiveStrength = Math.min(1.14, kickIntent.strength || 0.92);
  const maxExit = (395 + powerStat * 36) * meatballBonus * (rallyBoost ? 1.07 : 1.0);
  let exitSpeed = (148 + effectiveStrength * (maxExit - 148)) * timingQuality * (1 - bouncyPenalty * 0.42);

  // Launch vertical velocity (loft) — balanced so line drives split gaps while mishits can be caught!
  let loftBias = kickIntent.loftBias || 0;
  if (kickIntent.modeId === 'sweetSpot' && kickIntent.reticleY !== undefined) {
    // Reticle placed lower on screen than ball = kicking UNDER ball -> high fly!
    loftBias = Math.max(-0.85, Math.min(0.95, (kickIntent.reticleY - ball.y) / 24));
  }

  let loftVz = 60 + (loftBias + 0.30) * 135 * effectiveStrength;
  if (isGlancing) {
    // Glancing edge contact -> choppy grounder or slicing foul flare instead of dead whiff!
    exitSpeed *= 0.70;
    loftVz = Math.random() < 0.55 ? 28 + Math.random() * 35 : 115 + Math.random() * 60;
  } else if (bouncyPenalty > 0.1) {
    loftVz += 135 * bouncyPenalty;
    exitSpeed *= 0.75;
  } else if (kickIntent.kickStyleId === 'grounder' || loftBias < -0.52) {
    loftVz = Math.max(8, Math.min(30, loftVz * 0.30));
    exitSpeed *= 1.10;
  } else if (kickIntent.kickStyleId === 'lineDrive') {
    loftVz = Math.max(48, Math.min(108, loftVz * 0.88));
    exitSpeed *= 1.04;
  } else if (kickIntent.kickStyleId === 'bigBoot') {
    loftVz = Math.max(155, Math.min(265, loftVz + 52));
    exitSpeed *= 1.04;
  }

  const isSweetSpot = !isGlancing && timingQuality >= 0.78 && bouncyPenalty < 0.08 && effectiveStrength >= 0.80;

  return {
    hit: true,
    whiff: false,
    isGlancing,
    angleRad,
    exitSpeed,
    loftVz,
    sliceSpin: timingAngleShift * 68,
    quality: timingQuality * effectiveStrength,
    isSweetSpot
  };
}
