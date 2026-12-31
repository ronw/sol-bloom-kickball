/**
 * Sol Bloom Kickball — Team Captain HUD, 4-Zone Pitching, All 3 Batting Modes & Schoolyard Target Glints
 */

import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  BASES,
  MOUND,
  MIN_KICK_BUNT_RADIUS,
  AIM_TARGET_ZONES,
  DEFENSIVE_SHIFTS
} from '../world/PlaygroundMap.js';
import { TIME_PHASES } from './LightingSystem.js';
import { drawCharacterPortrait } from '../entities/KidRenderer.js';

export const PITCH_TYPES = [
  { id: 'fast', label: '[1] Smooth Fast', short: 'FAST', desc: 'Crisp smooth strike' },
  { id: 'slow', label: '[2] Changeup', short: 'SLOW', desc: 'Off-speed smooth strike' },
  { id: 'curve', label: '[3] Spin Curve', short: 'CURVE', desc: 'Curves across plate' },
  { id: 'bouncy', label: '[4] Bouncy Bait', short: 'BOUNCY', desc: 'Ball if taken • Pop-up bait!' }
];

export const PITCH_BAR_LAYOUT = {
  cardW: 168,
  cardH: 56,
  gap: 12,
  totalW: 168 * 4 + 12 * 3,
  bottomMargin: 24
};

/**
 * Draw world-space tactical overlays: Minimum-Kick Bunt Line, All 3 Batting Mode Visuals,
 * Schoolyard Aim Target Glints, 4-Zone Pitching Meter & Live Aftertouch Wobble Bar!
 */
export function renderWorldTacticalOverlays(ctx, engine) {
  const { state, ball, battingController } = engine;

  // 1. Subtle chalk Minimum-Kick Bunt Line ("No cheap bunts" — R = 112px from Home Plate)
  if (state === 'BATTER_READY' || state === 'PRE_PITCH' || state === 'PITCHING' || state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER') {
    ctx.save();
    const a3 = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
    const a1 = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
    ctx.beginPath();
    ctx.arc(BASES.home.x, BASES.home.y, MIN_KICK_BUNT_RADIUS, a3, a1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Player At-Bat Visuals (All 4 Swappable Modes + Timing Ring + Schoolyard Target Glints!)
  if (engine.isUserTeamBatting() && (state === 'BATTER_READY' || state === 'PRE_PITCH' || state === 'PITCHING')) {
    const hud = battingController.getHUDState();

    // Schoolyard Target Glints (Basketball Hoops, Fence Gaps, Carom Risk!)
    for (const tz of AIM_TARGET_ZONES) {
      const angleDiff = Math.abs(hud.aimAngleRad - tz.angleRad);
      const loftMatch = (tz.minLoft === undefined || hud.loftBias >= tz.minLoft) &&
                        (tz.maxLoft === undefined || hud.loftBias <= tz.maxLoft);
      if (angleDiff < 0.24 && loftMatch) {
        ctx.save();
        const pulse = 1 + 0.14 * Math.sin(engine.animTime * 8);
        ctx.translate(tz.x, tz.y);
        ctx.beginPath();
        ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = tz.color;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        ctx.font = '900 15px system-ui, sans-serif';
        const tw = ctx.measureText(tz.label).width + 18;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -46, tw, 24, 8);
        ctx.fill();
        ctx.strokeStyle = tz.color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = tz.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tz.label, 0, -34);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(BASES.home.x, BASES.home.y);

    // Subtle live timing ring on Home Plate when a pitch is rolling in!
    if (state === 'PITCHING' && ball.mode === 'pitch') {
      const distToPlate = Math.hypot(ball.x - BASES.home.x, ball.y - BASES.home.y);
      const inSweet = distToPlate <= 52;
      const ringR = Math.max(18, Math.min(72, distToPlate * 0.42));
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = inSweet ? '#fde047' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = inSweet ? 4.0 : 2.0;
      ctx.stroke();
      if (inSweet) {
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        ctx.fill();
      }
    }

    if (hud.modeId === 'slingshot') {
      // Mode 0 (Default): Slingshot Pull-Back Band + Color-Coded Aim & Power Arrow!
      const pull = hud.isPulling ? Math.max(0.12, hud.pullRatio) : 0;
      const styleColor = hud.kickStyleId === 'bigBoot'
        ? '#fb923c'
        : hud.kickStyleId === 'grounder'
          ? '#4ade80'
          : '#fde047';

      const rayLen = hud.isPulling ? (88 + pull * 135) : 118;
      const rx = Math.cos(hud.aimAngleRad) * rayLen;
      const ry = Math.sin(hud.aimAngleRad) * rayLen;

      // Elastic pull-back band behind Home Plate!
      if (hud.isPulling && pull > 0.05) {
        const backLen = 28 + pull * 72;
        const bx = -Math.cos(hud.aimAngleRad) * backLen;
        const by = -Math.sin(hud.aimAngleRad) * backLen;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = styleColor;
        ctx.lineWidth = 4 + pull * 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Pull handle knob
        ctx.beginPath();
        ctx.arc(bx, by, 10 + pull * 3, 0, Math.PI * 2);
        ctx.fillStyle = styleColor;
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();
      }

      // Forward aim trajectory arrow
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.strokeStyle = hud.isPulling ? styleColor : 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = hud.isPulling ? 4.4 : 2.6;
      ctx.setLineDash(hud.isPulling ? [10, 5] : [6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(hud.aimAngleRad);
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fillStyle = hud.isPulling ? styleColor : '#38bdf8';
      ctx.fill();
      ctx.restore();

      // Label above arrow
      ctx.font = '900 14.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = hud.isPulling ? styleColor : '#bae6fd';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      ctx.textAlign = 'center';
      ctx.strokeText(hud.kickStyleLabel, rx * 0.65, ry * 0.65 - 14);
      ctx.fillText(hud.kickStyleLabel, rx * 0.65, ry * 0.65 - 14);

      if (hud.checkedCancel) {
        ctx.font = '900 15px system-ui, sans-serif';
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.6;
        ctx.strokeText('HELD UP!', 0, 38);
        ctx.fillText('HELD UP!', 0, 38);
      }
    } else if (hud.modeId === 'sweetSpot') {
      // Mode 2: Moving Sneaker Sweet-Spot Reticle over Home Plate!
      const rx = hud.reticleX - BASES.home.x;
      const ry = hud.reticleY - BASES.home.y;

      // Plate sweet-spot bounds ring
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Movable Sneaker Sweet-Spot Circle
      ctx.beginPath();
      ctx.arc(rx, ry, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();

      // Center bullseye dot
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#fde047';
      ctx.fill();

      ctx.font = '900 13.5px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.textAlign = 'center';
      ctx.strokeText(hud.kickStyleLabel, rx, ry - 24);
      ctx.fillText(hud.kickStyleLabel, rx, ry - 24);
    } else {
      // Mode 1 (1-Tap Pure Timing) & Mode 3 (2-Tap Run-Up): Directional Aim Ray + Kick Style Badge
      const rayLen = 142 + hud.loftBias * 30;
      const rx = Math.cos(hud.aimAngleRad) * rayLen;
      const ry = Math.sin(hud.aimAngleRad) * rayLen;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.strokeStyle = hud.runUpActive ? '#fde047' : 'rgba(56, 189, 248, 0.92)';
      ctx.lineWidth = hud.runUpActive ? 4.4 : 3.2;
      ctx.setLineDash([8, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(hud.aimAngleRad);
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fillStyle = hud.runUpActive ? '#fde047' : '#38bdf8';
      ctx.fill();
      ctx.restore();

      ctx.font = '900 15px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      ctx.textAlign = 'center';
      ctx.strokeText(hud.kickStyleLabel, rx * 0.68, ry * 0.68 - 12);
      ctx.fillText(hud.kickStyleLabel, rx * 0.68, ry * 0.68 - 12);

      // Mode 3 Run-Up Momentum Meter
      if (hud.modeId === 'runUp' && hud.runUpActive) {
        const barW = 92;
        const barH = 12;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(-barW / 2 - 2, 26, barW + 4, barH + 4, 6);
        ctx.fill();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
        ctx.fillRect(-barW / 2 + barW * 0.56, 28, barW * 0.30, barH);
        const fill = Math.min(1, hud.runUpProgress / 1.25);
        ctx.fillStyle = hud.runUpProgress > 1.06 ? '#ef4444' : '#fde047';
        ctx.beginPath();
        ctx.roundRect(-barW / 2, 28, barW * fill, barH, 4);
        ctx.fill();
      } else if (hud.checkedCancel) {
        ctx.font = '900 15px system-ui, sans-serif';
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.6;
        ctx.strokeText('HELD UP!', 0, 38);
        ctx.fillText('HELD UP!', 0, 38);
      }
    }

    // Visual warning tag when an incoming pitch is visibly bouncing!
    if (ball.mode === 'pitch' && ball.isBouncyPitch && ball.z > 4) {
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      ctx.textAlign = 'center';
      const bx = ball.x - BASES.home.x;
      const by = ball.y - BASES.home.y - ball.z - 22;
      ctx.strokeText('BOUNCY!', bx, by);
      ctx.fillText('BOUNCY!', bx, by);
    }

    ctx.restore();
  }

  // 3. Player Pitching Target, 4-Zone Precision Bar (Gold/Green/Yellow/Red) & Live Aftertouch Wobble!
  if (!engine.isUserTeamBatting() && (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER' || state === 'PITCHING')) {
    const pState = engine.pitchUI;
    const dx = BASES.home.x - MOUND.x;
    const dy = BASES.home.y - MOUND.y;
    const len = Math.hypot(dx, dy);
    const px = -dy / len;
    const py = dx / len;

    ctx.save();
    if (state !== 'PITCHING') {
      const tx = BASES.home.x + px * pState.aimOffset;
      const ty = BASES.home.y + py * pState.aimOffset;

      ctx.beginPath();
      ctx.moveTo(BASES.home.x - px * 18, BASES.home.y - py * 18);
      ctx.lineTo(BASES.home.x + px * 18, BASES.home.y + py * 18);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      const inZone = Math.abs(pState.aimOffset) <= 18.5 && PITCH_TYPES[pState.typeIndex].id !== 'bouncy' && !pState.slingshotOverPulled;
      ctx.fillStyle = inZone ? 'rgba(34, 197, 94, 0.5)' : 'rgba(251, 146, 60, 0.5)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = inZone ? '#4ade80' : '#fb923c';
      ctx.stroke();

      // Slingshot Pull-Back Band & Speed/Tension Guide from Pitcher's Mound!
      if (state === 'PLAYER_PITCH_AIM' && pState.slingshotActive && pState.slingshotPull > 0.05) {
        const pull = pState.slingshotPull;
        const pColor = pState.slingshotOverPulled
          ? '#ef4444'
          : pull >= 0.72
            ? '#fb923c'
            : pull >= 0.36
              ? '#fde047'
              : '#38bdf8';

        // Dashed guide line from mound to plate target
        ctx.beginPath();
        ctx.moveTo(MOUND.x, MOUND.y);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = pColor;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Elastic pull-back band behind the mound
        const aimDx = tx - MOUND.x;
        const aimDy = ty - MOUND.y;
        const aimDist = Math.max(1, Math.hypot(aimDx, aimDy));
        const backLen = 28 + pull * 78;
        const bx = MOUND.x - (aimDx / aimDist) * backLen;
        const by = MOUND.y - (aimDy / aimDist) * backLen;

        ctx.beginPath();
        ctx.moveTo(MOUND.x, MOUND.y);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = pColor;
        ctx.lineWidth = 4 + pull * 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(bx, by, 10 + pull * 3, 0, Math.PI * 2);
        ctx.fillStyle = pColor;
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#0f172a';
        ctx.stroke();

        ctx.font = '900 14.5px system-ui, sans-serif';
        ctx.fillStyle = pColor;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.8;
        ctx.textAlign = 'center';
        ctx.strokeText(pState.slingshotLabel, MOUND.x, MOUND.y - 104);
        ctx.fillText(pState.slingshotLabel, MOUND.x, MOUND.y - 104);
      } else if (state === 'PLAYER_PITCH_AIM') {
        ctx.font = '800 13.5px system-ui, sans-serif';
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3.4;
        ctx.textAlign = 'center';
        ctx.strokeText('PULL BACK & RELEASE TO PITCH!', MOUND.x, MOUND.y - 104);
        ctx.fillText('PULL BACK & RELEASE TO PITCH!', MOUND.x, MOUND.y - 104);
      }
    }

    // 4-Zone Precision Meter (Red | Yellow | Green | Gold Bullseye!) — cleanly above Pitcher name pill!
    if (state === 'PLAYER_PITCH_METER') {
      const mw = 136;
      const mh = 17;
      const mx = MOUND.x - mw * 0.5;
      const my = MOUND.y - 114;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.beginPath();
      ctx.roundRect(mx - 3, my - 3, mw + 6, mh + 6, 8);
      ctx.fill();

      // Red outer zone (Accidental Bouncy)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 5);
      ctx.fill();

      // Yellow edge zone (Meatball)
      const yHalf = pState.yellowHalfWidth * mw;
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(mx + mw * 0.5 - yHalf, my, yHalf * 2, mh);

      // Green smooth zone
      const gHalf = pState.greenHalfWidth * mw;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(mx + mw * 0.5 - gHalf, my, gHalf * 2, mh);

      // Gold Bullseye center!
      const goldHalf = pState.goldHalfWidth * mw;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(mx + mw * 0.5 - goldHalf, my, goldHalf * 2, mh);

      // Moving needle
      const cx = mx + pState.meterPos * mw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2.6, my - 4, 5.2, mh + 8);

      ctx.font = '900 13.5px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.6;
      ctx.textAlign = 'center';
      ctx.strokeText('GOLD = PERFECT • GREEN = SMOOTH • RED = BOUNCY!', MOUND.x, my - 11);
      ctx.fillText('GOLD = PERFECT • GREEN = SMOOTH • RED = BOUNCY!', MOUND.x, my - 11);
    }

    // Live Spin Aftertouch Wobble Gauge while ball is rolling!
    if (state === 'PITCHING' && ball.mode === 'pitch' && !ball.crossedPlate) {
      const mw = 104;
      const mh = 11;
      const mx = MOUND.x - mw * 0.5;
      const my = MOUND.y - 108;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(mx - 2, my - 2, mw + 4, mh + 4, 5);
      ctx.fill();
      const strainRatio = Math.min(1, ball.aftertouchStrain / 1.05);
      ctx.fillStyle = strainRatio > 0.78 ? '#ef4444' : '#22d3ee';
      ctx.beginPath();
      ctx.roundRect(mx, my, mw * strainRatio, mh, 4);
      ctx.fill();
      ctx.font = '800 12.5px system-ui, sans-serif';
      ctx.fillStyle = '#67e8f9';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.textAlign = 'center';
      ctx.strokeText('← / → CURVE SPIN (DON\'T OVER-SPIN!)', MOUND.x, my - 7);
      ctx.fillText('← / → CURVE SPIN (DON\'T OVER-SPIN!)', MOUND.x, my - 7);
    }

    ctx.restore();
  }
}

/**
 * Draw Scorebug, Clock Pill, Batter Scouting Card, Pitcher Stamina/Shift/Pitch Cards,
 * 1-Button Captain Gamble Prompt ("SEND 'EM!" / "PEG 'EM!"), and Live Controls Card.
 */
export function renderScreenHUD(ctx, engine) {
  const { teams, inning, half, balls, strikes, fouls, outs, maxOutsPerHalf, lighting, state } = engine;

  ctx.save();

  // --- 1. TOP-LEFT SCOREBUG ---
  const sbX = 22;
  const sbY = 18;
  const sbW = 588;
  const sbH = 112;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.beginPath();
  ctx.roundRect(sbX, sbY, sbW, sbH, 16);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = lighting.phase === TIME_PHASES.STREETLIGHTS
    ? '#fde047'
    : lighting.phase === TIME_PHASES.GETTING_DARK
      ? '#818cf8'
      : 'rgba(255, 255, 255, 0.24)';
  ctx.stroke();

  const awayTeam = teams[engine.awayTeamIndex];
  const homeTeam = teams[engine.homeTeamIndex];

  const drawTeamRow = (team, idx, yOff, isBatting) => {
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.roundRect(sbX + 14, sbY + yOff, 10, 30, 5);
    ctx.fill();

    ctx.font = '800 18.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isBatting ? '#fde047' : '#f8fafc';
    ctx.textAlign = 'left';
    const tag = idx === engine.userTeamIndex ? ' (YOU)' : ' (CPU)';
    ctx.fillText(`${team.name}${tag}`, sbX + 32, sbY + yOff + 22);

    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${team.roster.length} kids`, sbX + 292, sbY + yOff + 21);

    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(team.score), sbX + 382, sbY + yOff + 24);
  };

  drawTeamRow(awayTeam, engine.awayTeamIndex, 15, half === 'top');
  drawTeamRow(homeTeam, engine.homeTeamIndex, 58, half === 'bottom');

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sbX + 398, sbY + 12);
  ctx.lineTo(sbX + 398, sbY + sbH - 12);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  const arrow = half === 'top' ? '▲' : '▼';
  const innLabel = inning > engine.regulationInnings ? `EXT ${inning}` : `INN ${inning}/${engine.regulationInnings}`;
  ctx.fillText(`${arrow} ${innLabel}`, sbX + 412, sbY + 32);

  const occ = engine.getOccupiedBaseFlags();
  const mdX = sbX + 548;
  const mdY = sbY + 38;
  const drawMiniBase = (ox, oy, active) => {
    ctx.save();
    ctx.translate(mdX + ox, mdY + oy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = active ? '#fde047' : 'rgba(148, 163, 184, 0.30)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.strokeRect(-6, -6, 12, 12);
    ctx.restore();
  };
  drawMiniBase(0, -13, occ.second);
  drawMiniBase(13, 0, occ.first);
  drawMiniBase(-13, 0, occ.third);

  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#f1f5f9';
  ctx.fillText(`B:${balls}  S:${strikes}  F:${fouls}/5`, sbX + 412, sbY + 65);

  ctx.fillStyle = maxOutsPerHalf === 2 ? '#fbbf24' : '#e2e8f0';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`OUTS: ${outs}/${maxOutsPerHalf}`, sbX + 412, sbY + 92);

  // Time-of-day badge + Streak Momentum badge
  const clockY = sbY + sbH + 10;
  const phaseIcon = lighting.phase === TIME_PHASES.STREETLIGHTS
    ? '💡 STREETLIGHTS (FINAL INN)'
    : lighting.phase === TIME_PHASES.GETTING_DARK
      ? '🌇 GETTING DARK (2 OUTS)'
      : '☀️ DAYTIME (3 OUTS)';
  const clockStr = `${lighting.getClockLabel()}  •  ${phaseIcon}`;
  ctx.font = '800 15.5px system-ui, sans-serif';
  const clockW = ctx.measureText(clockStr).width + 28;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(sbX, clockY, clockW, 34, 10);
  ctx.fill();
  ctx.fillStyle = lighting.phase === TIME_PHASES.STREETLIGHTS ? '#fde047' : '#f1f5f9';
  ctx.textAlign = 'left';
  ctx.fillText(clockStr, sbX + 14, clockY + 22.5);

  // Streak Momentum Pill ("🔥 DEALING!" or "⚡ RALLY TIME!")
  let momentumBadge = null;
  if (!engine.isUserTeamBatting() && engine.pitcherStrikeStreak >= 2) {
    momentumBadge = { text: '🔥 DEALING! (+Gold Zone)', bg: '#ea580c', border: '#fde047' };
  } else if (engine.isUserTeamBatting() && engine.teamHitStreak >= 2) {
    momentumBadge = { text: '⚡ RALLY TIME! (+Sweet Spot)', bg: '#ca8a04', border: '#ffffff' };
  }
  if (momentumBadge) {
    ctx.font = '900 15px system-ui, sans-serif';
    const mw = ctx.measureText(momentumBadge.text).width + 24;
    ctx.fillStyle = momentumBadge.bg;
    ctx.beginPath();
    ctx.roundRect(sbX + clockW + 10, clockY, mw, 34, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = momentumBadge.border;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(momentumBadge.text, sbX + clockW + 22, clockY + 22.5);
  }

  // --- 2. CURRENT BATTER BASEBALL CARD (Same Sprite Portrait + Nickname, Quirk & Quote!) ---
  const batter = engine.getCurrentBatter();
  if (batter && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    const battingTeam = teams[engine.getBattingTeamIndex ? engine.getBattingTeamIndex() : (half === 'top' ? engine.awayTeamIndex : engine.homeTeamIndex)];
    const teamColor = battingTeam?.color || '#38bdf8';
    const scouting = !engine.isUserTeamBatting() ? `🔍 ${engine.getBatterScoutingTell(batter)}` : batter.quirk;
    const nameLine = `${batter.name} "${batter.nickname}"`;
    const metaLine = `Age ${batter.age}  •  PWR ${batter.stats.kickPower}  •  CON ${batter.stats.contact}  •  SPD ${batter.stats.speed}`;
    const quoteLine = batter.quote ? `"${batter.quote}"` : '';

    ctx.font = '900 19px system-ui, sans-serif';
    const wName = ctx.measureText(nameLine).width;
    ctx.font = '700 14px system-ui, sans-serif';
    const wMeta = ctx.measureText(metaLine).width;
    ctx.font = '700 14px system-ui, sans-serif';
    const wScout = ctx.measureText(scouting || '').width;
    ctx.font = 'italic 13.5px system-ui, sans-serif';
    const wQuote = ctx.measureText(quoteLine).width;

    const portW = 88;
    const portH = 92;
    const textXOff = 14 + portW + 14;
    const cardW = Math.min(588, Math.max(460, textXOff + Math.max(wName + 90, wMeta, wScout, wQuote) + 18));
    const cardH = 114;
    const cardX = sbX;
    const cardY = clockY + 42;

    // Card frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.91)';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 14);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = teamColor;
    ctx.stroke();

    // Live zoomed-in portrait using the exact same drawCharacter sprite!
    drawCharacterPortrait(ctx, {
      x: cardX + 12,
      y: cardY + 11,
      w: portW,
      h: portH,
      radius: 10,
      kind: 'kid',
      appearance: batter.appearance,
      teamColor,
      anim: engine.batterEntity?.anim === 'kickFollow' ? 'kickFollow' : 'idle',
      animTime: engine.animTime,
      facing: 1
    });

    const tx = cardX + textXOff;
    const maxTextW = cardW - textXOff - 14;

    // Eyebrow badge
    ctx.textAlign = 'left';
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.fillStyle = teamColor;
    ctx.fillText(engine.isUserTeamBatting() ? 'NOW KICKING' : 'OPPONENT AT BAT', tx, cardY + 22);

    // Name & Nickname
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(nameLine, tx, cardY + 43, maxTextW);

    // Stats & Age
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(metaLine, tx, cardY + 63, maxTextW);

    // Inside-joke quirk or Scouting Tell
    ctx.font = '700 13.5px system-ui, sans-serif';
    ctx.fillStyle = !engine.isUserTeamBatting() ? '#7dd3fc' : '#93c5fd';
    ctx.fillText(scouting || '', tx, cardY + 82, maxTextW);

    // Favorite Playground Quote
    if (quoteLine) {
      ctx.font = 'italic 13px system-ui, sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(quoteLine, tx, cardY + 101, maxTextW);
    }

    // Pitcher Portrait + Stamina + Defensive Shift mini-bar when User is Pitching!
    if (!engine.isUserTeamBatting()) {
      const pKid = engine.getActivePitcher();
      const stam = Math.round(engine.getPitcherStamina());
      const shift = DEFENSIVE_SHIFTS[engine.userShiftIndex];
      const py = cardY + cardH + 8;
      const ph = 46;
      const pw = Math.max(495, cardW);
      const pTeamColor = teams[engine.userTeamIndex]?.color || '#38bdf8';

      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath();
      ctx.roundRect(cardX, py, pw, ph, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.50)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      if (pKid) {
        drawCharacterPortrait(ctx, {
          x: cardX + 7,
          y: py + 5,
          w: 36,
          h: 36,
          radius: 7,
          kind: 'kid',
          appearance: pKid.appearance,
          teamColor: pTeamColor,
          anim: 'idle',
          animTime: engine.animTime,
          facing: 1
        });
      }

      ctx.font = '800 14.5px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(`PITCHER: ${pKid?.name || 'P'}`, cardX + 52, py + 28);

      // Stamina bar
      const barX = cardX + 190;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(barX, py + 17, 92, 12, 6);
      ctx.fill();
      ctx.fillStyle = stam > 55 ? '#22c55e' : stam > 30 ? '#f59e0b' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(barX, py + 17, 92 * (stam / 100), 12, 6);
      ctx.fill();

      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`[Q/E] SHIFT: ${shift.label}`, barX + 106, py + 28);
    }
  }

  // --- 3. PLAYER PITCH SELECTOR CARDS ---
  if (!engine.isUserTeamBatting() && (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER')) {
    const { cardW, cardH, gap, totalW, bottomMargin } = PITCH_BAR_LAYOUT;
    const barX = (LOGICAL_WIDTH - totalW) * 0.5;
    const barY = LOGICAL_HEIGHT - cardH - bottomMargin;

    PITCH_TYPES.forEach((pt, idx) => {
      const px = barX + idx * (cardW + gap);
      const selected = engine.pitchUI.typeIndex === idx;
      ctx.fillStyle = selected ? '#0284c7' : 'rgba(15, 23, 42, 0.90)';
      ctx.beginPath();
      ctx.roundRect(px, barY, cardW, cardH, 12);
      ctx.fill();
      ctx.lineWidth = selected ? 2.8 : 1.5;
      ctx.strokeStyle = selected ? '#fde047' : 'rgba(255,255,255,0.25)';
      ctx.stroke();

      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, px + cardW * 0.5, barY + 23);

      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.fillStyle = pt.id === 'bouncy' ? '#fdba74' : '#bae6fd';
      ctx.fillText(pt.id === 'bouncy' ? 'Bait Pitch (Ball)' : 'Smooth Strike', px + cardW * 0.5, barY + 44);
    });
  }

  // --- 4. PULSING 1-BUTTON CAPTAIN GAMBLE PROMPT ("SEND 'EM!" / "PEG 'EM!") ---
  if (state === 'BALL_IN_PLAY' && !engine.isPausedWaterBreak) {
    let gamble = null;
    if (engine.canCallSendEm()) {
      gamble = { text: '🏃 [SPACE / CLICK]  SEND \'EM! — STRETCH FOR EXTRA BASE!', bg: '#15803d', border: '#86efac' };
    } else if (engine.pegWindowActive) {
      gamble = { text: '🎯 [SPACE / CLICK]  PEG \'EM! — THROW AT RUNNER!', bg: '#b91c1c', border: '#fde047' };
    }
    if (gamble) {
      const pulse = 1 + 0.04 * Math.sin(engine.animTime * 14);
      ctx.save();
      ctx.translate(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT - 64);
      ctx.scale(pulse, pulse);
      ctx.font = '900 22px system-ui, sans-serif';
      const w = ctx.measureText(gamble.text).width + 44;
      ctx.fillStyle = gamble.bg;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -26, w, 52, 16);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = gamble.border;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gamble.text, 0, 0);
      ctx.restore();
    }
  }

  // --- 5. BOTTOM-LEFT LIVE TEAM CAPTAIN CONTROLS CARD ---
  if (!engine.input.showTouchControls && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    renderLiveControlsCard(ctx, engine);
  }

  ctx.restore();
}

function renderLiveControlsCard(ctx, engine) {
  const { state } = engine;
  let heading = 'TEAM CAPTAIN CONTROLS';
  let rows = [];

  if (engine.isPausedWaterBreak) {
    heading = '💧 WATER BREAK (PAUSED)';
    rows = [
      ['P / Esc', 'Resume Kickball Game'],
      ['H or ?', 'Open Full Controls Guide'],
      ['M', 'Mute / Unmute Sound']
    ];
  } else if (engine.isUserTeamBatting()) {
    const mode = engine.battingController.modeId;
    if (state === 'BATTER_READY') {
      heading = '✋ STEP UP TO HOME PLATE';
      rows = [
        ['Drag Back', 'Aim & wind up your Slingshot first (optional!)'],
        ['SPACE / READY', 'Signal Pitcher to Roll — works while holding pull!'],
        ['Release', 'Kick when the ball enters the gold Home Plate ring!']
      ];
    } else if (state === 'PRE_PITCH' || state === 'PITCHING') {
      if (mode === 'slingshot') {
        heading = '🔴 AT BAT (SLINGSHOT PULL MODE)';
        rows = [
          ['Drag Back', 'Aim + Strength (Grounder → Line → Big Boot)'],
          ['Release', 'Kick when ball hits the gold Home Plate ring!'],
          ['Slide Back / Right-Click', 'Hold up on Bouncies & Wide Pitches!']
        ];
      } else if (mode === 'sweetSpot') {
        heading = '🔴 AT BAT (FOOT RETICLE MODE)';
        rows = [
          ['WASD / Arrows', 'Move Sneaker Sweet-Spot Circle'],
          ['SPACE / Click', '1-Tap Boot! (Under = Fly, Top = Grounder)'],
          ['Don\'t Tap', 'Lay off Bouncies & Wide Balls!']
        ];
      } else if (mode === 'runUp') {
        heading = '🔴 AT BAT (2-TAP RUN-UP MODE)';
        rows = [
          ['A / D or ← / →', 'Aim Left / Right Field'],
          ['Tap 1 SPACE', 'Start 2-Step Sprint to Home Plate'],
          ['Tap 2 SPACE', 'Boot It! ([SHIFT] Stutter-Step Hold Up)']
        ];
      } else {
        heading = '🔴 AT BAT (1-TAP TIMING MODE)';
        rows = [
          ['A / D or ← / →', 'Aim Left / Right Field'],
          ['W / S or ↑ / ↓', 'Kick Style (Grounder / Line / Big Boot)'],
          ['1-Tap SPACE / Click', 'Kick on Time! (Don\'t tap on Bouncies!)']
        ];
      }
    } else if (state === 'BALL_IN_PLAY') {
      heading = '🏃 AUTO-BASERUNNING + CAPTAIN CALL';
      rows = [
        ['Auto-Run', 'Kids run bases automatically on hits'],
        ['SPACE / E', 'SEND \'EM! — Gamble for an Extra Base'],
        ['Q', 'BACK! — Retreat / Tag Up on fly balls']
      ];
    }
  } else {
    if (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER') {
      heading = '⚾ SLINGSHOT PITCHING + SHIFT';
      rows = [
        ['Drag Back & Release', 'Aim + Speed (Short=Slow, Deep=Fast, Red=Bouncy!)'],
        ['1–4 (or Click Card)', 'Style: Fast / Slow / Curve / Bouncy Bait'],
        ['[Q / E] Shift', 'Shift Defense • [SPACE] Classic Meter']
      ];
    } else if (state === 'PITCHING') {
      heading = '⚾ LIVE SPIN AFTERTOUCH!';
      rows = [
        ['← / → (A / D)', 'Curve the Rolling Ball Across Plate!'],
        ['Careful!', 'Over-spinning makes it hop into a Bouncy!']
      ];
    } else if (state === 'BALL_IN_PLAY') {
      heading = '🧤 AUTO-FIELDING + CAPTAIN CALL';
      rows = [
        ['Auto-Field', 'Your 7 fielders chase, dive & throw automatically!'],
        ['SPACE / Click', 'PEG \'EM! when the red prompt flashes!']
      ];
    }
  }

  if (rows.length === 0) return;

  const padX = 16;
  const rowH = 26;
  const cardW = 548;
  const cardH = 44 + rows.length * rowH + 10;
  const cardX = 22;
  const cardY = LOGICAL_HEIGHT - cardH - 18;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.stroke();

  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'left';
  ctx.fillText(heading, cardX + padX, cardY + 25);

  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText('[H] All Keys • [P] Break', cardX + cardW - padX, cardY + 25);

  rows.forEach(([keyLabel, actionDesc], idx) => {
    const ry = cardY + 42 + idx * rowH;

    ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    const kw = ctx.measureText(keyLabel).width + 16;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(cardX + padX, ry - 14, kw, 21, 6);
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#7dd3fc';
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'left';
    ctx.fillText(keyLabel, cardX + padX + 8, ry + 1);

    ctx.font = '700 15px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(actionDesc, cardX + padX + kw + 12, ry + 1);
  });

  ctx.restore();
}
