/**
 * Sol Bloom Playground Kickball — Modular Batting Controller
 *
 * Decouples batter input handling from ball physics so alternative batting mechanics
 * (e.g. Pre-Pitch Stance + Single-Tap, or Pull-Back Slingshot) can be swapped in via
 * `setStrategy()` without modifying GameEngine or BallPhysics.
 */

import { BASES } from '../world/PlaygroundMap.js';

// Angle from Home Plate along 3rd-base line (-3.138 rad) to 1st-base line (-1.808 rad)
const THIRD_LINE_ANGLE = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
const FIRST_LINE_ANGLE = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
const CENTER_FIELD_ANGLE = (THIRD_LINE_ANGLE + FIRST_LINE_ANGLE) * 0.5; // ~ -2.473 rad
const HALF_SPREAD = (FIRST_LINE_ANGLE - THIRD_LINE_ANGLE) * 0.52;       // slightly wider than foul lines for hooks/slices

/**
 * Mode 1 (Default): Aim + Hold-to-Charge Kick Strength + Timed Release (with Check-Kick Cancel).
 * - Left / Right (`moveX`): Steers kick aim arrow between Left Field (-1) and Right Field (+1).
 * - Up / Down (`moveY`): Adjusts launch loft (Up = High Fly Ball, Neutral = Line Drive, Down = Hard Grounder).
 * - Hold Primary (`A` / `Space` / Click): Builds kick strength meter (0 -> 1.15).
 * - Secondary (`B` / `Shift` / Right-Click / Slide-Off): Check-kick cancel so you can lay off Bouncies & wide Balls!
 * - Release Primary: Executes kick!
 */
export class ChargeAndReleaseBattingStrategy {
  constructor() {
    this.resetForPitch();
  }

  resetForPitch() {
    this.aimBias = 0;      // -1 (Left Field / 3B) .. +1 (Right Field / 1B)
    this.loftBias = 0;     // -1 (Grounder) .. +1 (High Fly)
    this.isCharging = false;
    this.charge = 0;       // 0 .. 1.15 (sweet spot ~ 0.78 .. 0.96)
    this.checkedCancel = false;
    this.cancelFlashTimer = 0;
  }

  update(dt, inputFrame, canSwing) {
    if (this.cancelFlashTimer > 0) this.cancelFlashTimer -= dt;

    // Smooth directional steering of aim & loft
    if (Math.abs(inputFrame.moveX) > 0.06) {
      this.aimBias = Math.max(-1.05, Math.min(1.05, this.aimBias + inputFrame.moveX * 1.95 * dt));
    }
    if (Math.abs(inputFrame.moveY) > 0.08) {
      // Up (moveY < 0) increases loft (+1); Down (moveY > 0) lowers loft (-1)
      this.loftBias = Math.max(-1, Math.min(1, -inputFrame.moveY));
    } else {
      // Gentle return toward neutral line-drive loft when stick is centered vertically
      this.loftBias *= Math.max(0, 1 - 3.5 * dt);
    }

    if (!canSwing) {
      return { kickTriggered: false };
    }

    // Check-kick cancel (press B / Right-Click / Shift or slide finger off Touch A)
    if (this.isCharging && (inputFrame.justPressedB || inputFrame.canceledA)) {
      this.isCharging = false;
      this.charge = 0;
      this.checkedCancel = true;
      this.cancelFlashTimer = 0.65;
      return { kickTriggered: false, checkedKick: true };
    }

    // Start charging
    if (inputFrame.justPressedA) {
      this.isCharging = true;
      this.checkedCancel = false;
      this.charge = 0.22; // Instant minimum tap floor
    }

    // Continue charging while held
    if (this.isCharging && inputFrame.isDownA) {
      this.charge = Math.min(1.15, this.charge + 1.48 * dt);
    }

    // Release -> Kick!
    if (this.isCharging && inputFrame.justReleasedA) {
      const strength = this.charge;
      this.isCharging = false;
      this.charge = 0;
      return {
        kickTriggered: true,
        aimBias: this.aimBias,
        loftBias: this.loftBias,
        strength
      };
    }

    return { kickTriggered: false };
  }

  getAimAngleRad() {
    return CENTER_FIELD_ANGLE + this.aimBias * HALF_SPREAD;
  }
}

export class BattingController {
  constructor(strategy = new ChargeAndReleaseBattingStrategy()) {
    this.strategy = strategy;
  }

  setStrategy(strategy) {
    this.strategy = strategy;
    this.resetForPitch();
  }

  resetForPitch() {
    this.strategy.resetForPitch();
  }

  update(dt, inputFrame, canSwing) {
    return this.strategy.update(dt, inputFrame, canSwing);
  }

  getHUDState() {
    return {
      aimAngleRad: this.strategy.getAimAngleRad(),
      aimBias: this.strategy.aimBias,
      loftBias: this.strategy.loftBias,
      isCharging: this.strategy.isCharging,
      charge: this.strategy.charge,
      checkedCancel: this.strategy.cancelFlashTimer > 0
    };
  }
}

/**
 * Resolves a kick attempt against the live pitched ball position & batter stats!
 */
export function evaluateKickContact(ball, kickIntent, batter) {
  const distToPlate = Math.hypot(ball.x - BASES.home.x, ball.y - BASES.home.y);
  const contactStat = batter?.stats?.contact || 7;
  const powerStat = batter?.stats?.kickPower || 7;

  // Sweet-spot window radius scales with batter's Contact stat (26px .. 42px)
  const hitWindow = 27 + contactStat * 1.6;
  if (ball.mode !== 'pitch' || distToPlate > hitWindow + 18) {
    return { hit: false, whiff: true };
  }

  // Signed timing offset: positive = ball hasn't reached plate yet (EARLY kick), negative = LATE kick
  const dx = BASES.home.x - ball.x;
  const dy = BASES.home.y - ball.y;
  const signedTiming = (dx * ball.vx + dy * ball.vy) >= 0 ? distToPlate : -distToPlate;

  // Early kicks pull toward 3rd base (-angle), late kicks push/slice toward 1st base (+angle)!
  const footedDir = batter?.footedness === 'L' ? -1 : 1;
  const timingAngleShift = -(signedTiming / hitWindow) * 0.36 * footedDir;

  let angleRad = CENTER_FIELD_ANGLE + kickIntent.aimBias * HALF_SPREAD + timingAngleShift;

  // Contact quality (1.0 dead center, drops toward edges or if kicking a high bouncy pitch!)
  const timingQuality = Math.max(0.25, 1 - (distToPlate / (hitWindow + 16)) * 0.72);
  const bouncyPenalty = ball.z > 6 ? Math.min(0.42, ball.z / 42) : 0;

  // Over-charging (> 1.0) pops the ball higher and trims horizontal exit speed slightly
  const overCharge = Math.max(0, kickIntent.strength - 0.98);
  const effectiveStrength = Math.min(1.0, kickIntent.strength);

  const maxExit = 350 + powerStat * 34; // 10 power can blast ~690 px/s deep to hoops or over fences!
  let exitSpeed = (110 + effectiveStrength * (maxExit - 110)) * timingQuality * (1 - bouncyPenalty * 0.45);

  // Weak tap check (can fall short of the 112px Minimum Kick Bunt Line!)
  if (kickIntent.strength < 0.27) {
    exitSpeed *= 0.55;
  }

  // Launch vertical velocity (loft)
  let loftVz = 65 + (kickIntent.loftBias + 0.32) * 165 * effectiveStrength;
  if (bouncyPenalty > 0.1 || overCharge > 0.04) {
    // Kicking a bouncy ball or over-swinging pops it high into the air!
    loftVz += 135 * (bouncyPenalty + overCharge * 3);
    exitSpeed *= 0.78;
  }
  if (kickIntent.loftBias < -0.55 && bouncyPenalty === 0) {
    // Hard driven grounder / low screamer
    loftVz = Math.max(12, loftVz * 0.35);
    exitSpeed *= 1.07;
  }

  const sliceSpin = timingAngleShift * 75;

  return {
    hit: true,
    whiff: false,
    angleRad,
    exitSpeed,
    loftVz,
    sliceSpin,
    quality: timingQuality * effectiveStrength
  };
}
