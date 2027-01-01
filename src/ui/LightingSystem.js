/**
 * Sol Bloom Kickball — Time-of-Day, Dusk, Apartment Windows & Streetlights Renderer
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT, BUILDING_WINDOWS, STREETLIGHTS } from '../world/PlaygroundMap.js';

export const TIME_PHASES = {
  DAYTIME: 'daytime',           // 3 outs/side, new kids can arrive
  GETTING_DARK: 'gettingDark',  // 2 outs/side, ~40% chance/inning a kid goes home (floor 5)
  STREETLIGHTS: 'streetlights'  // Streetlights on! Game ends at end of current inning
};

const START_PRESETS = [
  { label: '3:00 PM — Sunny Afternoon', startProgress: 0.04, stepPerInning: 0.068 },
  { label: '4:15 PM — Late Afternoon', startProgress: 0.24, stepPerInning: 0.088 },
  { label: '5:05 PM — Golden Hour', startProgress: 0.40, stepPerInning: 0.098 }
];

export class LightingSystem {
  constructor() {
    this.resetRandomStart();
  }

  resetRandomStart(presetIndex = null, regulationInnings = 5) {
    const idx = presetIndex !== null
      ? presetIndex % START_PRESETS.length
      : Math.floor(Math.random() * START_PRESETS.length);
    this.preset = START_PRESETS[idx];
    // Scale evening progression so 3-, 5-, and 9-inning games all get a natural Afternoon -> Dusk -> Streetlights arc!
    this.inningScaleFactor = 9 / Math.max(3, regulationInnings);
    this.sunProgress = this.preset.startProgress;
    this.displayProgress = this.sunProgress;
    this.phase = this._computePhase(this.sunProgress);
  }

  _computePhase(p) {
    if (p >= 0.88) return TIME_PHASES.STREETLIGHTS;
    if (p >= 0.55) return TIME_PHASES.GETTING_DARK;
    return TIME_PHASES.DAYTIME;
  }

  /**
   * Advance sun at the end of a full inning (or half-step per half-inning).
   * Returns any newly entered TIME_PHASE (or null if unchanged).
   */
  advanceHalfInning() {
    const prevPhase = this.phase;
    const baseStep = this.preset.stepPerInning * (this.inningScaleFactor || 1);
    const delta = (baseStep * 0.5) * (0.9 + Math.random() * 0.25);
    this.sunProgress = Math.min(1.0, this.sunProgress + delta);
    this.phase = this._computePhase(this.sunProgress);
    return this.phase !== prevPhase ? this.phase : null;
  }

  update(dt) {
    this.displayProgress += (this.sunProgress - this.displayProgress) * Math.min(1, dt * 1.8);
  }

  getShadowParams() {
    // Shadows lengthen and rotate slightly eastward as the afternoon sun drops in the west!
    const p = this.displayProgress;
    return {
      stretch: 0.85 + p * 1.35,
      angle: 0.35 + p * 0.25
    };
  }

  getClockLabel() {
    // Map 0.0 .. 1.0 roughly to 2:50 PM .. 7:00 PM
    const totalMinutes = Math.round(14 * 60 + 50 + this.displayProgress * 250);
    const hrs24 = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const hrs12 = ((hrs24 + 11) % 12) + 1;
    return `${hrs12}:${String(mins).padStart(2, '0')} PM`;
  }

  /**
   * Draw world-space evening color grading, lit top-right brick building windows, and sidewalk streetlights!
   * In 1893 Congressman Mode, adds a warm 1940s sepia newsreel wash & subtle vignette.
   */
  renderWorldLighting(ctx, { congressmanMode = false } = {}) {
    const p = this.displayProgress;
    if (p < 0.18 && !congressmanMode) return;

    ctx.save();

    // 1. Golden Hour warm wash (0.18 .. 0.65)
    if (p < 0.72) {
      const goldenAlpha = Math.sin(Math.min(1, (p - 0.18) / 0.54) * Math.PI) * 0.20;
      if (goldenAlpha > 0.005) {
        ctx.fillStyle = `rgba(255, 158, 66, ${goldenAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
    }

    // 2. Dusk / Twilight deep blue-indigo wash (0.48 .. 1.0)
    if (p > 0.46) {
      const duskFactor = Math.min(1, (p - 0.46) / 0.54);
      const duskAlpha = duskFactor * 0.48;
      ctx.fillStyle = `rgba(18, 28, 62, ${duskAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // 3. Top-right brick apartment windows light up one-by-one as families make dinner!
      const litCount = Math.min(
        BUILDING_WINDOWS.length,
        Math.floor(((p - 0.50) / 0.34) * (BUILDING_WINDOWS.length + 0.8))
      );
      for (let i = 0; i < litCount; i++) {
        const w = BUILDING_WINDOWS[i];
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.transform(1, w.skewY, 0, 1, 0, 0);
        // Outer warm window bloom
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.86)';
        ctx.fillRect(0, 0, w.w, w.h);
        ctx.restore();
      }
    }

    // 4. Streetlights On! Warm radial sodium/LED pools along sidewalk & playground perimeter
    if (this.phase === TIME_PHASES.STREETLIGHTS || p >= 0.86) {
      const glowStrength = Math.min(1, (p - 0.84) / 0.08);
      ctx.globalCompositeOperation = 'screen';
      for (const lamp of STREETLIGHTS) {
        const grad = ctx.createRadialGradient(lamp.x, lamp.y, 8, lamp.x, lamp.y, lamp.radius);
        grad.addColorStop(0, `rgba(255, 234, 165, ${(0.52 * glowStrength).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(255, 198, 105, ${(0.24 * glowStrength).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 180, 80, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, lamp.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Secret 1893 Showman / Congressman Mode: aged-paper warmth & soft newsreel vignette
    // (Pairs with the CSS sepia(0.56) archival film grade on #game-canvas)
    if (congressmanMode) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgba(232, 204, 158, 0.20)';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      ctx.globalCompositeOperation = 'source-over';
      const vig = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_HEIGHT * 0.30,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_WIDTH * 0.60
      );
      vig.addColorStop(0, 'rgba(32, 18, 6, 0)');
      vig.addColorStop(0.72, 'rgba(36, 20, 6, 0.12)');
      vig.addColorStop(1, 'rgba(24, 13, 4, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    ctx.restore();
  }
}
