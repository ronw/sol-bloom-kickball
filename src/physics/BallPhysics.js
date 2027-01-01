/**
 * Sol Bloom Kickball — 2.5D Ball & Playground Obstacle Physics
 */

import {
  BASES,
  MOUND,
  MIN_KICK_BUNT_RADIUS,
  FENCE_HR_GAPS,
  FENCE_SEGMENTS,
  BENCHES,
  BASKETBALL_HOOPS,
  OVERHANGING_TREES,
  CHALK_ZONES,
  isFairTerritory,
  distanceFromHome,
  getSurfaceType
} from '../world/PlaygroundMap.js';

const GRAVITY = 390;

export class BallPhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = MOUND.x;
    this.y = MOUND.y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.radius = 7.8;
    this.visible = true;
    this.mode = 'held'; // 'held' | 'pitch' | 'inPlay' | 'throw' | 'peg' | 'dead'
    this.holder = null;

    // Pitch tracking
    this.pitchType = 'fast';
    this.pitchTier = 'green'; // 'gold' | 'green' | 'yellow' | 'red'
    this.spinCurve = 0;
    this.isBouncyPitch = false;
    this.lateDisguiseBounce = false;
    this.aftertouchStrain = 0;
    this.maxPlateBounceZ = 0;
    this.crossedPlate = false;

    // Fair/foul & Carom tracking
    this.groundBounces = 0;
    this.caromCount = 0;
    this.caromSource = null;
    this.isCaromCatchable = false;
    this.treeCooldown = 0;
    this.lockedFair = null; // null until decided, then true/false
    this.passedBasesDistance = false;

    // Throw / Peg target tracking
    this.throwTargetBase = null;
    this.throwTargetBasePos = null;
    this.throwOrigin = null;
    this.throwerId = null;
    this.isFromThrow = false;
    this.isOverthrow = false;
    this.overthrowTriggered = false;

    // Visual juice (trails & rubber squish)
    this.trail = [];
    this.trailColor = null;
    this.squishTimer = 0;
    this.rollPhase = 0;
  }

  attachTo(entity) {
    this.mode = 'held';
    this.holder = entity;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.z = 16;
    this.isCaromCatchable = false;
    this.isFromThrow = false;
    this.isOverthrow = false;
    this.overthrowTriggered = false;
    this.throwTargetBase = null;
    this.throwTargetBasePos = null;
    this.throwOrigin = null;
    if (entity) {
      this.x = entity.x;
      this.y = entity.y;
    }
  }

  /**
   * Launch a pitch from the Pitcher's Mound toward Home Plate.
   * Tuned for readable, rhythmic pitch flight (~0.85s fast, ~1.05s curve, ~1.35s slow).
   */
  launchPitch({ type = 'fast', aimOffset = 0, smoothQuality = 1.0, pitchTier = null, pitcherSkill = 7, speedOverride = null, spinOverride = null }) {
    this.reset();
    this.mode = 'pitch';
    this.pitchType = type;
    this.pitchTier = pitchTier || (smoothQuality < 0.36 ? 'red' : smoothQuality >= 0.96 ? 'gold' : 'green');
    this.x = MOUND.x;
    this.y = MOUND.y;
    this.z = 0;

    // Vector from Mound to Home Plate (~223px)
    const dx = BASES.home.x - MOUND.x;
    const dy = BASES.home.y - MOUND.y;
    const dist = Math.hypot(dx, dy);
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;

    // Red misses can pull slightly wider off target
    const wideErr = this.pitchTier === 'red' ? (Math.random() < 0.5 ? -14 : 14) : 0;
    const targetX = BASES.home.x + px * (aimOffset + wideErr);
    const targetY = BASES.home.y + py * (aimOffset + wideErr);

    const goldBonus = this.pitchTier === 'gold' ? 1.06 : this.pitchTier === 'yellow' ? 0.95 : 1.0;
    let speed = 212;
    if (typeof speedOverride === 'number') {
      speed = speedOverride * goldBonus;
    } else if (type === 'fast') speed = (224 + pitcherSkill * 3.5) * goldBonus; // ~250 px/s -> ~0.89s
    else if (type === 'slow') speed = 158;                                      // ~1.41s
    else if (type === 'curve') speed = 202 * goldBonus;                         // ~1.10s
    else if (type === 'bouncy') speed = 200;

    const tdx = targetX - this.x;
    const tdy = targetY - this.y;
    const tDist = Math.hypot(tdx, tdy);

    this.vx = (tdx / tDist) * speed;
    this.vy = (tdy / tDist) * speed;

    const curveMult = this.pitchTier === 'gold' ? 1.28 : 1.0;
    if (typeof spinOverride === 'number') {
      this.spinCurve = spinOverride * curveMult;
    } else {
      this.spinCurve = type === 'curve'
        ? (aimOffset >= 0 ? -1 : 1) * (62 + pitcherSkill * 4.8) * curveMult
        : 0;
    }

    this.trailColor = type === 'curve' || this.pitchTier === 'gold' ? '#38bdf8' : null;

    // Sol Bloom No-Bouncies Rule: intentional bouncy OR Red-zone miss causes bounce!
    const accidentalBounce = this.pitchTier === 'red' || smoothQuality < 0.36;
    this.isBouncyPitch = type === 'bouncy' || accidentalBounce;

    if (type === 'bouncy' && this.pitchTier === 'gold') {
      // Gold Bouncy Bait disguises itself as a smooth roller until halfway to Home Plate!
      this.lateDisguiseBounce = true;
      this.vz = 0;
    } else if (this.isBouncyPitch) {
      this.vz = type === 'bouncy' ? 142 : 95 + (0.36 - Math.min(0.36, smoothQuality)) * 130;
    } else {
      this.vz = 0;
    }
  }

  /**
   * Live Spin Aftertouch while a player's pitch is rolling toward Home Plate!
   * Steering bends the ball laterally; pushing too hard builds strain and pops it into an accidental Bouncy!
   */
  applyAftertouch(steerX, dt, staminaRatio = 1.0) {
    if (this.mode !== 'pitch' || this.crossedPlate) return false;
    const mag = Math.abs(steerX);
    if (mag < 0.08) return false;

    const steerSign = Math.sign(steerX);
    this.spinCurve += steerSign * 145 * dt;
    this.trailColor = '#22d3ee';

    // Strain builds faster when steering sharply or when pitcher is tired!
    const staminaFactor = 0.72 + 0.45 * staminaRatio;
    this.aftertouchStrain += mag * (1.55 / staminaFactor) * dt;

    if (this.aftertouchStrain > 1.05 && !this.isBouncyPitch) {
      // Over-spun the rubber ball on the turf — it hops into an illegal Bouncy!
      this.isBouncyPitch = true;
      this.vz = 92;
      this.trailColor = '#fb923c';
      return true; // Signals accidental aftertouch bounce!
    }
    return false;
  }

  /**
   * Launch a kicked ball from Home Plate into the playground!
   */
  launchKick({ angleRad, exitSpeed, loftVz, sliceSpin = 0, isSweetSpot = false }) {
    this.mode = 'inPlay';
    this.holder = null;
    this.groundBounces = 0;
    this.caromCount = 0;
    this.caromSource = null;
    this.isCaromCatchable = false;
    this.lockedFair = null;
    this.passedBasesDistance = false;
    this.isFromThrow = false;
    this.isOverthrow = false;
    this.overthrowTriggered = false;
    this.throwTargetBase = null;
    this.throwTargetBasePos = null;
    this.throwOrigin = null;

    this.vx = Math.cos(angleRad) * exitSpeed;
    this.vy = Math.sin(angleRad) * exitSpeed;
    this.vz = Math.max(0, loftVz);
    this.spinCurve = sliceSpin;
    this.trail = [];
    this.trailColor = isSweetSpot ? '#fde047' : 'rgba(255, 255, 255, 0.55)';
    this.squishTimer = isSweetSpot ? 0.16 : 0.09;
  }

  /**
   * Throw to a base ('first' | 'second' | 'third' | 'home') or fielder spot.
   */
  launchThrowToBase(fromEntity, baseName, targetPos, armStat = 7, options = {}) {
    this.mode = 'throw';
    this.holder = null;
    this.throwerId = fromEntity.id;
    this.throwTargetBase = baseName;
    this.throwTargetBasePos = options.basePos ? { x: options.basePos.x, y: options.basePos.y } : null;
    this.throwOrigin = { x: fromEntity.x, y: fromEntity.y };
    this.isFromThrow = true;
    this.isOverthrow = !!options.isOverthrow;
    this.overthrowTriggered = false;
    this.x = fromEntity.x;
    this.y = fromEntity.y;
    this.z = 20;

    const dx = targetPos.x - this.x;
    const dy = targetPos.y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = (435 + armStat * 24) * (this.isOverthrow ? 1.07 : 1.0);
    const flightTime = dist / speed;

    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    // Slight arc so long outfield throws look awesome; overthrows sail higher past the baseman!
    const baseVz = Math.max(0, 0.5 * GRAVITY * flightTime - 4 / Math.max(0.12, flightTime));
    this.vz = this.isOverthrow ? baseVz + 36 : baseVz;
    this.trailColor = this.isOverthrow ? '#fb923c' : null;
    this.isCaromCatchable = false;
  }

  /**
   * Throw directly at an off-base runner to PEG them out below the shoulders!
   */
  launchPegAtRunner(fromEntity, runner, armStat = 7) {
    this.mode = 'peg';
    this.holder = null;
    this.throwerId = fromEntity.id;
    this.throwTargetBase = null;
    this.throwTargetBasePos = null;
    this.throwOrigin = { x: fromEntity.x, y: fromEntity.y };
    this.isFromThrow = true;
    this.isOverthrow = false;
    this.overthrowTriggered = false;
    this.x = fromEntity.x;
    this.y = fromEntity.y;
    this.z = 19;

    const speed = 475 + armStat * 26;
    const approxDist = Math.max(1, Math.hypot(runner.x - this.x, runner.y - this.y));
    const leadT = Math.min(0.45, approxDist / speed);
    // Lead moving runner slightly based on arm accuracy, with small scatter if low arm stat
    const scatter = (10 - armStat) * 2.6 * (Math.random() - 0.5);
    const aimX = runner.x + (runner.vx || 0) * leadT + scatter;
    const aimY = runner.y + (runner.vy || 0) * leadT + scatter;

    const dx = aimX - this.x;
    const dy = aimY - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const flightTime = dist / speed;

    this.vx = (dx / dist) * speed;
    this.vy = (dy / dist) * speed;
    // Aim for waist/chest height (~18px); occasional wild high throw if low arm stat & long distance!
    const targetZ = (armStat <= 5 && dist > 260 && Math.random() < 0.2) ? 40 : 18;
    this.vz = (targetZ - this.z + 0.5 * GRAVITY * flightTime * flightTime) / Math.max(0.08, flightTime);
  }

  /**
   * Step 2.5D ball physics and return an array of gameplay events triggered this frame.
   */
  update(dt, activeRunners = []) {
    const events = [];
    if (this.mode === 'held') {
      if (this.holder) {
        this.x = this.holder.x;
        this.y = this.holder.y;
      }
      return events;
    }
    if (this.mode === 'dead') return events;

    if (this.treeCooldown > 0) this.treeCooldown -= dt;
    if (this.squishTimer > 0) this.squishTimer = Math.max(0, this.squishTimer - dt);

    // Late-disguised Gold Bouncy Bait pops up halfway to Home Plate!
    if (this.mode === 'pitch' && this.lateDisguiseBounce) {
      const distFromMound = Math.hypot(this.x - MOUND.x, this.y - MOUND.y);
      if (distFromMound >= 112) {
        this.lateDisguiseBounce = false;
        this.vz = 138;
        this.trailColor = '#fb923c';
      }
    }

    // Record color-coded ball trail
    if (this.trailColor && Math.hypot(this.vx, this.vy) > 65) {
      this.trail.push({ x: this.x, y: this.y, z: this.z, color: this.isCaromCatchable ? '#fb923c' : this.trailColor });
      if (this.trail.length > 14) this.trail.shift();
    } else if (this.trail.length > 0) {
      this.trail.shift();
    }

    const prevX = this.x;
    const prevY = this.y;
    const prevZ = this.z;

    // Lateral spin curve (Magnus effect)
    if (Math.abs(this.spinCurve) > 0.1 && (this.mode === 'pitch' || this.z > 2)) {
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > 20) {
        const nx = -this.vy / speed;
        const ny = this.vx / speed;
        this.vx += nx * this.spinCurve * dt;
        this.vy += ny * this.spinCurve * dt;
      }
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Vertical gravity & ground bounce
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        const surface = getSurfaceType(this.x, this.y);
        const restitution = surface === 'asphalt' || surface === 'sidewalk'
          ? 0.72
          : surface === 'track'
            ? 0.66
            : surface === 'turf'
              ? 0.56
              : 0.48;

        const impactSpeed = Math.abs(this.vz);
        if (impactSpeed > 34) {
          this.vz = impactSpeed * restitution;
        } else {
          this.vz = 0;
        }

        if (this.mode === 'inPlay' || this.mode === 'peg') {
          this.groundBounces += 1;
          this.isCaromCatchable = false; // Touched ground -> no longer a carom catch!
          events.push({ type: 'bounce', x: this.x, y: this.y, surface, intensity: Math.min(1, impactSpeed / 220) });

          // Check Chalk Zones (hopscotch & 4-square) for colored chalk puff!
          for (const cz of CHALK_ZONES) {
            if (this.x >= cz.xMin && this.x <= cz.xMax && this.y >= cz.yMin && this.y <= cz.yMax) {
              events.push({ type: 'chalkPuff', x: this.x, y: this.y, colors: cz.colors });
              break;
            }
          }

          // First bounce fair/foul decision if beyond 1st/3rd base!
          if (this.mode === 'inPlay' && this.groundBounces === 1 && this.lockedFair === null) {
            const dHome = distanceFromHome(this.x, this.y);
            if (dHome >= 220) {
              this.lockedFair = isFairTerritory(this.x, this.y);
              if (!this.lockedFair) {
                events.push({ type: 'foulBall', reason: 'landedFoul' });
              }
            }
          }
        } else if (this.mode === 'throw') {
          // Missed / wild throw hits the ground and becomes a live loose ball!
          this.mode = 'inPlay';
          this.groundBounces += 1;
          this.vx *= 0.62;
          this.vy *= 0.62;
          events.push({ type: 'bounce', x: this.x, y: this.y, surface, intensity: 0.45 });
          if (this.isOverthrow && !this.overthrowTriggered) {
            this.overthrowTriggered = true;
            events.push({
              type: 'overthrow',
              baseName: this.throwTargetBase,
              reason: !isFairTerritory(this.x, this.y) ? 'foulTerritory' : 'wildThrow',
              x: this.x,
              y: this.y
            });
          }
        } else if (this.mode === 'pitch' && impactSpeed > 30) {
          events.push({ type: 'bounce', x: this.x, y: this.y, surface, intensity: 0.35 });
        }
      }
    }

    // Rolling ground friction vs air drag
    const speed2D = Math.hypot(this.vx, this.vy);
    this.rollPhase += speed2D * dt * 0.05;

    if (this.mode !== 'pitch' && this.mode !== 'throw') {
      if (this.z <= 0.5) {
        const surface = getSurfaceType(this.x, this.y);
        const drag = surface === 'asphalt' ? 0.52 : surface === 'track' ? 0.62 : 0.85;
        const factor = Math.max(0, 1 - drag * dt);
        this.vx *= factor;
        this.vy *= factor;
      } else {
        const airFactor = Math.max(0, 1 - 0.14 * dt);
        this.vx *= airFactor;
        this.vy *= airFactor;
      }
    }

    // --- MODE-SPECIFIC CHECKS ---

    // 1. PITCH CROSSING HOME PLATE
    if (this.mode === 'pitch') {
      const dPlate = Math.hypot(this.x - BASES.home.x, this.y - BASES.home.y);
      if (dPlate <= 42) {
        this.maxPlateBounceZ = Math.max(this.maxPlateBounceZ, this.z);
      }

      // Check if pitch passed Home Plate along Mound->Home axis
      const axisX = BASES.home.x - MOUND.x;
      const axisY = BASES.home.y - MOUND.y;
      const axisLen = Math.hypot(axisX, axisY);
      const ux = axisX / axisLen;
      const uy = axisY / axisLen;
      const proj = (this.x - BASES.home.x) * ux + (this.y - BASES.home.y) * uy;

      if (!this.crossedPlate && proj >= 4) {
        this.crossedPlate = true;
        // Lateral distance from center of plate
        const lat = Math.abs((this.x - BASES.home.x) * (-uy) + (this.y - BASES.home.y) * ux);
        const bounced = this.isBouncyPitch || this.maxPlateBounceZ > 2.4;
        if (bounced) {
          events.push({ type: 'pitchResult', isStrike: false, reason: 'bouncy' });
        } else if (lat <= 18.5) {
          events.push({ type: 'pitchResult', isStrike: true, reason: 'smoothStrike' });
        } else {
          events.push({ type: 'pitchResult', isStrike: false, reason: 'wide' });
        }
      }

      // Catcher stops pitch right behind Home Plate
      if (proj >= 36) {
        events.push({ type: 'pitchCaughtByCatcher' });
      }
      return events;
    }

    // 2. PEG COLLISION CHECK AGAINST OFF-BASE RUNNERS (scaled to kid age 6–11 height!)
    if (this.mode === 'peg') {
      for (const runner of activeRunners) {
        if (runner.isOnBase || runner.isOut || runner.scored) continue;
        const rAge = Math.max(6, Math.min(11, Number(runner.kid?.age) || 9));
        const shoulderZ = 27 + (rAge - 6) * 2.0; // 27px (6yo) .. 37px (11yo)
        const maxHeadZ = shoulderZ + 17;
        const d = Math.hypot(this.x - runner.x, this.y - runner.y);
        if (d <= 18 && this.z <= maxHeadZ) {
          const headShot = this.z > shoulderZ;
          // Bounce ball off runner into live play!
          this.vx = -this.vx * 0.35 + (Math.random() - 0.5) * 70;
          this.vy = -this.vy * 0.35 + (Math.random() - 0.5) * 70;
          this.vz = 65;
          this.mode = 'inPlay';
          events.push({ type: 'pegHit', runner, headShot });
          return events;
        }
      }
      // If peg hits the ground or passes target, it becomes a live loose ball!
      if (this.groundBounces >= 1) {
        this.mode = 'inPlay';
      }
    }

    // 2B. OVERTHROW SAIL-PAST DETECTION (Throw sailed clearly past the intended base!)
    if (this.isFromThrow && this.isOverthrow && !this.overthrowTriggered && this.throwTargetBasePos && this.throwOrigin) {
      const tdx = this.throwTargetBasePos.x - this.throwOrigin.x;
      const tdy = this.throwTargetBasePos.y - this.throwOrigin.y;
      const tLen = Math.hypot(tdx, tdy);
      if (tLen > 1) {
        const pastProj = ((this.x - this.throwTargetBasePos.x) * tdx + (this.y - this.throwTargetBasePos.y) * tdy) / tLen;
        if (pastProj >= 52) {
          this.overthrowTriggered = true;
          events.push({
            type: 'overthrow',
            baseName: this.throwTargetBase,
            reason: !isFairTerritory(this.x, this.y) ? 'foulTerritory' : 'sailedPastBase',
            x: this.x,
            y: this.y
          });
        }
      }
    }

    // 3. KICKED / LOOSE / THROWN BALL OBSTACLE & BOUNDARY CHECKS
    if (this.mode === 'inPlay' || this.mode === 'peg' || this.mode === 'throw') {
      const isKickedBall = !this.isFromThrow && (this.mode === 'inPlay' || this.mode === 'peg');

      if (isKickedBall) {
        const dHome = distanceFromHome(this.x, this.y);

        // Track rolling ball passing 1st/3rd base distance
        if (!this.passedBasesDistance && dHome >= 224) {
          this.passedBasesDistance = true;
          if (this.groundBounces > 0 && this.lockedFair === null) {
            this.lockedFair = isFairTerritory(this.x, this.y);
            if (!this.lockedFair) {
              events.push({ type: 'foulBall', reason: 'rolledFoulPastBase' });
              return events;
            }
          }
        }

        // Check if ball rolled to a stop before passing 1st/3rd base!
        if (speed2D < 10 && this.z <= 1) {
          this.vx = 0;
          this.vy = 0;
          if (this.lockedFair === null) {
            if (dHome < MIN_KICK_BUNT_RADIUS) {
              this.lockedFair = false;
              events.push({ type: 'foulBunt' });
              return events;
            }
            this.lockedFair = isFairTerritory(this.x, this.y);
            if (!this.lockedFair) {
              events.push({ type: 'foulBall', reason: 'settledFoul' });
              return events;
            }
          }
        }

        // A. Basketball Hoops ("SWISH!" Home Run & Backboard Carom)
        for (const hoop of BASKETBALL_HOOPS) {
          // Descending swish check through rim
          if (this.vz < 0 && prevZ >= hoop.rimZ - 6 && this.z <= hoop.rimZ + 8) {
            const dRim = Math.hypot(this.x - hoop.rimX, this.y - hoop.rimY);
            if (dRim <= hoop.rimRadius) {
              events.push({ type: 'swishHomeRun', hoop });
              return events;
            }
          }
          // Backboard bounce / carom
          const bb = hoop.backboard;
          if (
            ((prevX > bb.x && this.x <= bb.x) || (prevX < bb.x && this.x >= bb.x)) &&
            this.y >= bb.yMin && this.y <= bb.yMax &&
            this.z >= bb.zMin && this.z <= bb.zMax
          ) {
            this.x = prevX;
            this.vx = Math.abs(this.vx) * 0.65;
            this.vy += (Math.random() - 0.5) * 40;
            this._registerCarom('backboard', events);
          }
        }

        // B. Overhanging Tree Branches (Leaf burst + 1-Carom Catchable!)
        if (this.treeCooldown <= 0 && this.z >= 105) {
          for (const tree of OVERHANGING_TREES) {
            if (this.z >= tree.zMin && this.z <= tree.zMax) {
              const dtTree = Math.hypot(this.x - tree.x, this.y - tree.y);
              if (dtTree <= tree.r) {
                this.treeCooldown = 0.45;
                const nx = (this.x - tree.x) / Math.max(1, dtTree);
                const ny = (this.y - tree.y) / Math.max(1, dtTree);
                this.vx = this.vx * 0.48 + nx * 65;
                this.vy = this.vy * 0.48 + ny * 65;
                this.vz = Math.min(this.vz, -25);
                this._registerCarom('tree', events);
                break;
              }
            }
          }
        }
      }

      // C. Automatic Home Run Fence Gaps (or Overthrow Out-of-Play for thrown balls!)
      const currentlyFair = this.lockedFair === true || (this.lockedFair === null && isFairTerritory(this.x, this.y));
      for (const gap of FENCE_HR_GAPS) {
        if (gap.test(this.x, this.y)) {
          if (this.isFromThrow) {
            this.mode = 'dead';
            if (!this.overthrowTriggered) {
              this.overthrowTriggered = true;
              events.push({ type: 'overthrow', baseName: this.throwTargetBase, reason: 'outTheGap', x: this.x, y: this.y });
            }
            return events;
          }
          if (gap.id === 'bottom_open_gate') {
            if (this.lockedFair === true) {
              events.push({ type: 'gapHomeRun', gap });
              return events;
            } else {
              events.push({ type: 'foulBall', reason: 'outTheGateFoul' });
              return events;
            }
          } else if (currentlyFair) {
            events.push({ type: 'gapHomeRun', gap });
            return events;
          } else {
            events.push({ type: 'foulBall', reason: 'outOfPlay' });
            return events;
          }
        }
      }

      // D. Outer Chain-Link Fence Segments (Over-the-fence HR vs Live Chain-Link Bounce / Carom / Overthrow!)
      for (const seg of FENCE_SEGMENTS) {
        const hit = segmentIntersection(prevX, prevY, this.x, this.y, seg.x1, seg.y1, seg.x2, seg.y2);
        if (hit) {
          if (this.z > seg.height) {
            if (this.isFromThrow) {
              this.mode = 'dead';
              if (!this.overthrowTriggered) {
                this.overthrowTriggered = true;
                events.push({ type: 'overthrow', baseName: this.throwTargetBase, reason: 'overFence', x: hit.x, y: hit.y });
              }
              return events;
            }
            // Cleared the chain-link fence on the fly!
            if (currentlyFair) {
              events.push({ type: 'overFenceHomeRun', seg });
            } else {
              events.push({ type: 'foulBall', reason: 'overFenceFoul' });
            }
            return events;
          } else {
            // Live bounce off the chain-link fence!
            const sdx = seg.x2 - seg.x1;
            const sdy = seg.y2 - seg.y1;
            const slen = Math.hypot(sdx, sdy);
            let nx = -sdy / slen;
            let ny = sdx / slen;
            // Ensure normal points inward toward pitcher's mound
            if ((MOUND.x - hit.x) * nx + (MOUND.y - hit.y) * ny < 0) {
              nx = -nx;
              ny = -ny;
            }
            const dot = this.vx * nx + this.vy * ny;
            this.vx = (this.vx - 2 * dot * nx) * 0.56;
            this.vy = (this.vy - 2 * dot * ny) * 0.56;
            this.x = hit.x + nx * 4;
            this.y = hit.y + ny * 4;
            if (this.isFromThrow) {
              if (this.mode === 'throw') this.mode = 'inPlay';
              events.push({ type: 'fenceBounce', x: hit.x, y: hit.y });
              if (!this.overthrowTriggered && (this.isOverthrow || !isFairTerritory(hit.x, hit.y))) {
                this.overthrowTriggered = true;
                events.push({ type: 'overthrow', baseName: this.throwTargetBase, reason: 'fence', x: hit.x, y: hit.y });
              }
            } else {
              this._registerCarom('fence', events);
            }
            break;
          }
        }
      }

      // E. Wooden Park Benches
      if (this.z < 24) {
        for (const bench of BENCHES) {
          if (Math.abs(this.x - bench.x) < bench.w * 0.5 && Math.abs(this.y - bench.y) < bench.h * 0.5) {
            this.vx = -this.vx * 0.55;
            this.vy = -this.vy * 0.55;
            this.vz = Math.max(this.vz, 55);
            this.x = prevX;
            this.y = prevY;
            if (this.isFromThrow && this.mode === 'throw') this.mode = 'inPlay';
            events.push({ type: 'benchBounce', x: this.x, y: this.y });
            if (this.isFromThrow && !this.overthrowTriggered) {
              this.overthrowTriggered = true;
              events.push({ type: 'overthrow', baseName: this.throwTargetBase, reason: 'benches', x: this.x, y: this.y });
            }
            break;
          }
        }
      }
    }

    return events;
  }

  _registerCarom(source, events) {
    this.caromCount += 1;
    this.caromSource = source;
    // Sol Bloom Playground Carom Rule: catching cleanly off ONE carom before hitting the ground is an Out!
    this.isCaromCatchable = this.groundBounces === 0 && this.caromCount === 1;
    events.push({
      type: 'carom',
      source,
      x: this.x,
      y: this.y,
      z: this.z,
      isCaromCatchable: this.isCaromCatchable
    });
  }
}

function segmentIntersection(x1, y1, x2, y2, x3, y3, x4, y4) {
  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return {
      x: x1 + t * (x2 - x1),
      y: y1 + t * (y2 - y1)
    };
  }
  return null;
}
