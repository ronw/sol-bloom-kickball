/**
 * Sol Bloom Kickball — Slingshot Pull Batting Controller
 *
 * Unified Slingshot Pull-Back & Release kicking mechanic across Mouse, Touch, Keyboard & Gamepad:
 *   Short pull  -> Grounder / Poke (huge sweet spot, zips through infield holes)
 *   Medium pull -> Line Drive (flat screaming gap-splitter)
 *   Full pull   -> Big Boot (deep drive for fences & basketball hoops)
 * Release on time as the ball hits Home Plate to kick! Slide back to center (or right-click/Shift) to hold up.
 */

import { BASES, MOUND } from '../world/PlaygroundMap.js';

const THIRD_LINE_ANGLE = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
const FIRST_LINE_ANGLE = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
const CENTER_FIELD_ANGLE = (THIRD_LINE_ANGLE + FIRST_LINE_ANGLE) * 0.5;
const HALF_SPREAD = (FIRST_LINE_ANGLE - THIRD_LINE_ANGLE) * 0.52;

function normalizeAngleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class BattingController {
  constructor() {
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

    // Fine keyboard/stick aim nudge always works when not actively dragging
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
        // Launch direction is opposite of pull-back vector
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

    // 2. Keyboard / Gamepad Hold-to-Pull & Release (Space / A)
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
 * Resolves a kick attempt against the live pitched ball position, batter stats,
 * pitch precision tier ('gold' / 'green' / 'yellow'), and team momentum ('RALLY TIME!').
 */
export function evaluateKickContact(ball, kickIntent, batter, { rallyBoost = false } = {}) {
  const contactStat = batter?.stats?.contact || 7;
  const powerStat = batter?.stats?.kickPower || 7;
  const windowMult = (kickIntent.windowBonus || 1.0) * (rallyBoost ? 1.12 : 1.0);
  const goldPenalty = ball.pitchTier === 'gold' ? 0.84 : 1.0;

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

  const distToPlate = Math.hypot(relX, relY);

  // Shrink contact window on wide chase pitches (18.5..maxLatReach) or bouncing pitches!
  const wideChasePenalty = latDist > 18.5 ? Math.max(0.45, 1 - (latDist - 18.5) / Math.max(4, maxLatReach - 18.5) * 0.55) : 1.0;
  const bounceHeightPenalty = ball.z > 8 ? Math.max(0.55, 1 - (ball.z - 8) / 20 * 0.45) : 1.0;

  // Readable contact window + outer glancing grace ring
  const hitWindow = (32 + contactStat * 2.0) * windowMult * goldPenalty * wideChasePenalty * bounceHeightPenalty;
  const maxSolidDist = hitWindow + 14;
  const maxGraceDist = hitWindow + 28;

  if (alongDist > maxGraceDist + 6 || distToPlate > maxGraceDist) {
    return { hit: false, whiff: true };
  }

  const isWideChase = latDist > 18.5;
  const isGlancing = distToPlate > maxSolidDist || isWideChase;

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
  const effDist = Math.max(0, distToPlate + jitter);
  const timingQuality = isGlancing
    ? 0.36
    : Math.max(0.40, 1 - (effDist / (maxSolidDist + 10)) * 0.58);
  const bouncyPenalty = ball.z > 6 ? Math.min(0.44, ball.z / 38) : 0;
  const meatballBonus = ball.pitchTier === 'yellow' ? 1.10 : ball.pitchTier === 'gold' ? 0.88 : 1.0;

  const effectiveStrength = Math.min(1.14, kickIntent.strength || 0.92);
  const maxExit = (395 + powerStat * 36) * meatballBonus * (rallyBoost ? 1.07 : 1.0);
  let exitSpeed = (148 + effectiveStrength * (maxExit - 148)) * timingQuality * (1 - bouncyPenalty * 0.42);

  // Launch vertical velocity (loft) — balanced so line drives split gaps while mishits can be caught!
  const loftBias = kickIntent.loftBias || 0;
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
