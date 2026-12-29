/**
 * Sol Bloom Playground Kickball — Canvas Scoreboard, Batting/Pitching Meters & Diamond Prompts
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT, BASES, MOUND, MIN_KICK_BUNT_RADIUS } from '../world/PlaygroundMap.js';
import { TIME_PHASES } from './LightingSystem.js';

export const PITCH_TYPES = [
  { id: 'fast', label: '1: Smooth Fast', short: 'FAST', desc: 'Crisp smooth strike roller' },
  { id: 'slow', label: '2: Changeup', short: 'SLOW', desc: 'Slow off-speed smooth roller' },
  { id: 'curve', label: '3: Spin Curve', short: 'CURVE', desc: 'Curves across the plate' },
  { id: 'bouncy', label: '4: Bouncy Bait', short: 'BOUNCY', desc: 'Ball if taken — pops up if kicked!' }
];

/**
 * Draw subtle world-space tactical overlays (Minimum-Kick Bunt Line, Batting Aim Cone & Charge Arc,
 * Pitching Target & Smooth-Roll Meter, and Base Throw / Peg Prompts).
 */
export function renderWorldTacticalOverlays(ctx, engine) {
  const { state, ball, battingController } = engine;

  // 1. Subtle chalk Minimum-Kick Bunt Line ("No cheap bunts" — R = 112px from Home Plate)
  if (state === 'PRE_PITCH' || state === 'PITCHING' || state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER') {
    ctx.save();
    const a3 = Math.atan2(BASES.third.y - BASES.home.y, BASES.third.x - BASES.home.x);
    const a1 = Math.atan2(BASES.first.y - BASES.home.y, BASES.first.x - BASES.home.x);
    ctx.beginPath();
    ctx.arc(BASES.home.x, BASES.home.y, MIN_KICK_BUNT_RADIUS, a3, a1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Player At-Bat Aim Arrow & Kick Strength Charge Arc
  if (engine.isUserTeamBatting() && (state === 'PRE_PITCH' || state === 'PITCHING')) {
    const hud = battingController.getHUDState();
    ctx.save();
    ctx.translate(BASES.home.x, BASES.home.y);

    // Aim ray
    const rayLen = 135 + hud.loftBias * 30;
    const rx = Math.cos(hud.aimAngleRad) * rayLen;
    const ry = Math.sin(hud.aimAngleRad) * rayLen;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rx, ry);
    ctx.strokeStyle = hud.isCharging ? '#fde047' : 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = hud.isCharging ? 4 : 2.8;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(hud.aimAngleRad);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fillStyle = hud.isCharging ? '#fde047' : '#38bdf8';
    ctx.fill();
    ctx.restore();

    // Loft badge near arrow
    const loftText = hud.loftBias > 0.35 ? 'HIGH FLY' : hud.loftBias < -0.35 ? 'GROUNDER' : 'LINE DRIVE';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeText(loftText, rx * 0.65 - 24, ry * 0.65 - 10);
    ctx.fillText(loftText, rx * 0.65 - 24, ry * 0.65 - 10);

    // Strength Charge Meter next to batter
    if (hud.isCharging) {
      const barW = 76;
      const barH = 11;
      const bx = -38;
      const by = 26;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.roundRect(bx - 2, by - 2, barW + 4, barH + 4, 6);
      ctx.fill();

      // Sweet-spot marker (0.76 .. 0.96 of 1.15)
      const swStart = (0.76 / 1.15) * barW;
      const swWidth = (0.22 / 1.15) * barW;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
      ctx.fillRect(bx + swStart, by, swWidth, barH);

      const fillRatio = Math.min(1, hud.charge / 1.15);
      const col = hud.charge > 1.02 ? '#ef4444' : hud.charge >= 0.75 ? '#22c55e' : '#facc15';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * fillRatio, barH, 4);
      ctx.fill();
    } else if (hud.checkedCancel) {
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText('CHECKED KICK!', -42, 34);
      ctx.fillText('CHECKED KICK!', -42, 34);
    }

    // Visual warning tag when an incoming pitch is visibly bouncing!
    if (ball.mode === 'pitch' && ball.isBouncyPitch && ball.z > 4) {
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      const bx = ball.x - BASES.home.x;
      const by = ball.y - BASES.home.y - ball.z - 18;
      ctx.strokeText('BOUNCY!', bx - 24, by);
      ctx.fillText('BOUNCY!', bx - 24, by);
    }

    ctx.restore();
  }

  // 3. Player Pitching Target & Smooth-Roll Timing Bar
  if (!engine.isUserTeamBatting() && (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER')) {
    const pState = engine.pitchUI;
    // Perpendicular vector across home plate
    const dx = BASES.home.x - MOUND.x;
    const dy = BASES.home.y - MOUND.y;
    const len = Math.hypot(dx, dy);
    const px = -dy / len;
    const py = dx / len;

    const tx = BASES.home.x + px * pState.aimOffset;
    const ty = BASES.home.y + py * pState.aimOffset;

    ctx.save();
    // Strike zone bracket across Home Plate
    ctx.beginPath();
    ctx.moveTo(BASES.home.x - px * 18, BASES.home.y - py * 18);
    ctx.lineTo(BASES.home.x + px * 18, BASES.home.y + py * 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Aim target reticle
    ctx.beginPath();
    ctx.arc(tx, ty, 8, 0, Math.PI * 2);
    const inZone = Math.abs(pState.aimOffset) <= 18.5 && PITCH_TYPES[pState.typeIndex].id !== 'bouncy';
    ctx.fillStyle = inZone ? 'rgba(34, 197, 94, 0.45)' : 'rgba(251, 146, 60, 0.45)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = inZone ? '#4ade80' : '#fb923c';
    ctx.stroke();

    // Smooth-Roll Meter above pitcher on the mound!
    if (state === 'PLAYER_PITCH_METER') {
      const mx = MOUND.x - 46;
      const my = MOUND.y - 68;
      const mw = 92;
      const mh = 13;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.beginPath();
      ctx.roundRect(mx - 3, my - 3, mw + 6, mh + 6, 7);
      ctx.fill();

      // Bouncy warning edges (orange) + Green Smooth-Roll sweet spot in center!
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 5);
      ctx.fill();

      const greenHalf = pState.greenHalfWidth * mw;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(mx + mw * 0.5 - greenHalf, my, greenHalf * 2, mh);

      // Moving cursor needle
      const cx = mx + pState.meterPos * mw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2.2, my - 4, 4.4, mh + 8);

      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.fillText('TAP / RELEASE IN GREEN FOR SMOOTH ROLL!', MOUND.x, my - 9);
    }
    ctx.restore();
  }

  // 4. Interactive Base Throw & Runner Peg Prompts when Player Fielder holds the ball!
  if (!engine.isUserTeamBatting() && state === 'BALL_IN_PLAY' && ball.mode === 'held' && ball.holder && ball.holder.teamIndex === engine.userTeamIndex) {
    const baseBadges = [
      { key: 'first', label: '1B →', pos: BASES.first },
      { key: 'second', label: '↑ 2B', pos: BASES.second },
      { key: 'third', label: '← 3B', pos: BASES.third },
      { key: 'home', label: '↓ HOME', pos: BASES.home }
    ];
    for (const b of baseBadges) {
      ctx.save();
      ctx.translate(b.pos.x, b.pos.y - 24);
      ctx.beginPath();
      ctx.roundRect(-25, -10, 50, 19, 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, 0, 0);
      ctx.restore();
    }

    // Highlight exposed off-base runners with a red "PEG! (B)" target ring!
    const exposed = engine.getNearestExposedRunner(ball.holder);
    if (exposed) {
      ctx.save();
      ctx.translate(exposed.x, exposed.y - 22);
      ctx.beginPath();
      ctx.arc(0, 2, 18, 0, Math.PI * 2);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.roundRect(-26, -30, 52, 16, 6);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PEG! (B)', 0, -22);
      ctx.restore();
    }
  }
}

/**
 * Draw top-left Scorebug, Count/Foul/Outs bar, Time-of-Day pill, Batter/Pitcher card & Contextual Controls Bar.
 */
export function renderScreenHUD(ctx, engine) {
  const { teams, inning, half, balls, strikes, fouls, outs, maxOutsPerHalf, lighting, state } = engine;

  ctx.save();

  // --- 1. TOP-LEFT SCOREBUG ---
  const sbX = 22;
  const sbY = 18;
  const sbW = 488;
  const sbH = 92;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(sbX, sbY, sbW, sbH, 14);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = lighting.phase === TIME_PHASES.STREETLIGHTS
    ? '#fde047'
    : lighting.phase === TIME_PHASES.GETTING_DARK
      ? '#818cf8'
      : 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();

  const awayTeam = teams[engine.awayTeamIndex];
  const homeTeam = teams[engine.homeTeamIndex];

  const drawTeamRow = (team, idx, yOff, isBatting) => {
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.roundRect(sbX + 12, sbY + yOff, 8, 24, 4);
    ctx.fill();

    ctx.font = '800 14.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isBatting ? '#fde047' : '#f8fafc';
    ctx.textAlign = 'left';
    const tag = idx === engine.userTeamIndex ? ' (YOU)' : ' (CPU)';
    ctx.fillText(`${team.name}${tag}`, sbX + 27, sbY + yOff + 17);

    // Roster count badge (shows dynamic 5..10 kids!)
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${team.roster.length} kids`, sbX + 238, sbY + yOff + 16);

    // Score
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(team.score), sbX + 310, sbY + yOff + 19);
  };

  drawTeamRow(awayTeam, engine.awayTeamIndex, 12, half === 'top');
  drawTeamRow(homeTeam, engine.homeTeamIndex, 44, half === 'bottom');

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sbX + 324, sbY + 10);
  ctx.lineTo(sbX + 324, sbY + sbH - 10);
  ctx.stroke();

  // Inning & Mini Base Diamond
  ctx.textAlign = 'left';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  const arrow = half === 'top' ? '▲' : '▼';
  const innLabel = inning > 9 ? `EXT ${inning}` : `INN ${inning}/9`;
  ctx.fillText(`${arrow} ${innLabel}`, sbX + 336, sbY + 26);

  // Mini diamond showing occupied bases
  const occ = engine.getOccupiedBaseFlags();
  const mdX = sbX + 452;
  const mdY = sbY + 34;
  const drawMiniBase = (ox, oy, active) => {
    ctx.save();
    ctx.translate(mdX + ox, mdY + oy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = active ? '#fde047' : 'rgba(148, 163, 184, 0.28)';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  };
  drawMiniBase(0, -11, occ.second);
  drawMiniBase(11, 0, occ.first);
  drawMiniBase(-11, 0, occ.third);

  // B / S / Fouls / Outs row!
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`B:${balls}  S:${strikes}  F:${fouls}/5`, sbX + 336, sbY + 53);

  // Outs indicator (highlights 2-OUT DUSK RULE clearly!)
  ctx.fillStyle = maxOutsPerHalf === 2 ? '#fbbf24' : '#cbd5e1';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(`OUTS: ${outs}/${maxOutsPerHalf}`, sbX + 336, sbY + 74);

  // Time-of-day badge right below Scorebug
  const clockY = sbY + sbH + 8;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(sbX, clockY, 276, 26, 8);
  ctx.fill();
  const phaseIcon = lighting.phase === TIME_PHASES.STREETLIGHTS
    ? '💡 STREETLIGHTS (FINAL INN)'
    : lighting.phase === TIME_PHASES.GETTING_DARK
      ? '🌇 GETTING DARK (2 OUTS)'
      : '☀️ DAYTIME (3 OUTS)';
  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.fillStyle = lighting.phase === TIME_PHASES.STREETLIGHTS ? '#fde047' : '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.fillText(`${lighting.getClockLabel()} • ${phaseIcon}`, sbX + 10, clockY + 17);

  // --- 2. CURRENT BATTER / PITCH TYPE CARD (Bottom-Left or Top-Center) ---
  const batter = engine.getCurrentBatter();
  if (batter && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    const cardW = 388;
    const cardH = 56;
    const cardX = 22;
    const cardY = clockY + 34;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 10);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();

    ctx.font = '800 13.5px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`AT BAT: ${batter.name} "${batter.nickname}"`, cardX + 12, cardY + 21);

    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`PWR ${batter.stats.kickPower} • CON ${batter.stats.contact} • SPD ${batter.stats.speed} • ${batter.quirk}`, cardX + 12, cardY + 41);
  }

  // --- 3. PLAYER PITCH SELECTOR PILLS (When Player is Pitching) ---
  if (!engine.isUserTeamBatting() && (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER')) {
    const barW = 520;
    const barX = (LOGICAL_WIDTH - barW) * 0.5;
    const barY = LOGICAL_HEIGHT - 84;

    PITCH_TYPES.forEach((pt, idx) => {
      const pw = 122;
      const px = barX + idx * 131;
      const selected = engine.pitchUI.typeIndex === idx;
      ctx.fillStyle = selected ? '#0284c7' : 'rgba(15, 23, 42, 0.84)';
      ctx.beginPath();
      ctx.roundRect(px, barY, pw, 42, 10);
      ctx.fill();
      ctx.lineWidth = selected ? 2.5 : 1.3;
      ctx.strokeStyle = selected ? '#fde047' : 'rgba(255,255,255,0.22)';
      ctx.stroke();

      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, px + pw * 0.5, barY + 18);

      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillStyle = pt.id === 'bouncy' ? '#fdba74' : '#bae6fd';
      ctx.fillText(pt.id === 'bouncy' ? 'Bait Pitch' : 'Smooth Strike', px + pw * 0.5, barY + 33);
    });
  }

  // --- 4. BOTTOM CONTEXTUAL CONTROL HINT STRIP (Desktop / Gamepad) ---
  if (!engine.input.showTouchControls && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    let hint = '';
    if (engine.isPausedWaterBreak) {
      hint = 'WATER BREAK PAUSE — Press [P / Esc / Start] or click Resume to get back on the field!';
    } else if (engine.isUserTeamBatting()) {
      if (state === 'PRE_PITCH' || state === 'PITCHING') {
        hint = 'AT BAT: [WASD / Stick] Aim & Loft • Hold & Release [Space / Click / A] Kick Strength • [Shift / Right-Click / B] Hold Up on Bouncies!';
      } else if (state === 'BALL_IN_PLAY') {
        hint = 'BASERUNNING: Smart Auto-Run active • [E / R1] Stretch Extra Base (RUN!) • [Q / L1] Tag Up / Scramble Back (BACK!)';
      }
    } else {
      if (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER') {
        hint = 'PITCHING: [1-4 / R / X] Pitch Type • [A-D / Stick] Aim Target • [Space / Click / A] Start & Release Smooth-Roll Meter';
      } else if (state === 'BALL_IN_PLAY') {
        hint = 'FIELDING: [WASD / Stick] Move • [Shift / B] Dive / Switch • Holding Ball: [Dir + Space/A or Click Base] Throw • [F / Right-Click / B] PEG Runner!';
      }
    }

    if (hint) {
      ctx.font = '600 12.5px system-ui, sans-serif';
      const hw = ctx.measureText(hint).width + 32;
      const hx = (LOGICAL_WIDTH - hw) * 0.5;
      const hy = LOGICAL_HEIGHT - 34;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, 25, 8);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(hint, LOGICAL_WIDTH * 0.5, hy + 17);
    }
  }

  ctx.restore();
}
