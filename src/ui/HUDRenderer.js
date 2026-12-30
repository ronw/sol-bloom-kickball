/**
 * Sol Bloom Playground Kickball — Large-Font Scoreboard, Meters & Live Keycap Controls Card
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT, BASES, MOUND, MIN_KICK_BUNT_RADIUS } from '../world/PlaygroundMap.js';
import { TIME_PHASES } from './LightingSystem.js';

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
  totalW: 168 * 4 + 12 * 3, // 708
  bottomMargin: 24
};

/**
 * Draw world-space tactical overlays (Minimum-Kick Bunt Line, Batting Aim Cone & Charge Arc,
 * Pitching Target & Smooth-Roll Meter, and Base Throw / Peg Prompts) with large, legible labels.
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
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Player At-Bat Aim Arrow & Kick Strength Charge Arc
  if (engine.isUserTeamBatting() && (state === 'PRE_PITCH' || state === 'PITCHING')) {
    const hud = battingController.getHUDState();
    ctx.save();
    ctx.translate(BASES.home.x, BASES.home.y);

    const rayLen = 138 + hud.loftBias * 30;
    const rx = Math.cos(hud.aimAngleRad) * rayLen;
    const ry = Math.sin(hud.aimAngleRad) * rayLen;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rx, ry);
    ctx.strokeStyle = hud.isCharging ? '#fde047' : 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = hud.isCharging ? 4.2 : 3.0;
    ctx.setLineDash([8, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(hud.aimAngleRad);
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fillStyle = hud.isCharging ? '#fde047' : '#38bdf8';
    ctx.fill();
    ctx.restore();

    // Large, readable Loft badge near arrow
    const loftText = hud.loftBias > 0.35 ? 'HIGH FLY' : hud.loftBias < -0.35 ? 'GROUNDER' : 'LINE DRIVE';
    ctx.font = '900 14.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.8;
    ctx.strokeText(loftText, rx * 0.65 - 32, ry * 0.65 - 10);
    ctx.fillText(loftText, rx * 0.65 - 32, ry * 0.65 - 10);

    // Strength Charge Meter next to batter
    if (hud.isCharging) {
      const barW = 86;
      const barH = 13;
      const bx = -43;
      const by = 28;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.beginPath();
      ctx.roundRect(bx - 3, by - 3, barW + 6, barH + 6, 7);
      ctx.fill();

      const swStart = (0.76 / 1.15) * barW;
      const swWidth = (0.22 / 1.15) * barW;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.38)';
      ctx.fillRect(bx + swStart, by, swWidth, barH);

      const fillRatio = Math.min(1, hud.charge / 1.15);
      const col = hud.charge > 1.02 ? '#ef4444' : hud.charge >= 0.75 ? '#22c55e' : '#facc15';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(bx, by, barW * fillRatio, barH, 5);
      ctx.fill();
    } else if (hud.checkedCancel) {
      ctx.font = '900 15.5px system-ui, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      ctx.strokeText('CHECKED KICK!', -52, 36);
      ctx.fillText('CHECKED KICK!', -52, 36);
    }

    // Visual warning tag when an incoming pitch is visibly bouncing!
    if (ball.mode === 'pitch' && ball.isBouncyPitch && ball.z > 4) {
      ctx.font = '900 15.5px system-ui, sans-serif';
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.8;
      const bx = ball.x - BASES.home.x;
      const by = ball.y - BASES.home.y - ball.z - 20;
      ctx.strokeText('BOUNCY!', bx - 32, by);
      ctx.fillText('BOUNCY!', bx - 32, by);
    }

    ctx.restore();
  }

  // 3. Player Pitching Target & Smooth-Roll Timing Bar
  if (!engine.isUserTeamBatting() && (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER')) {
    const pState = engine.pitchUI;
    const dx = BASES.home.x - MOUND.x;
    const dy = BASES.home.y - MOUND.y;
    const len = Math.hypot(dx, dy);
    const px = -dy / len;
    const py = dx / len;

    const tx = BASES.home.x + px * pState.aimOffset;
    const ty = BASES.home.y + py * pState.aimOffset;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(BASES.home.x - px * 18, BASES.home.y - py * 18);
    ctx.lineTo(BASES.home.x + px * 18, BASES.home.y + py * 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(tx, ty, 8.5, 0, Math.PI * 2);
    const inZone = Math.abs(pState.aimOffset) <= 18.5 && PITCH_TYPES[pState.typeIndex].id !== 'bouncy';
    ctx.fillStyle = inZone ? 'rgba(34, 197, 94, 0.5)' : 'rgba(251, 146, 60, 0.5)';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = inZone ? '#4ade80' : '#fb923c';
    ctx.stroke();

    if (state === 'PLAYER_PITCH_METER') {
      const mw = 108;
      const mh = 15;
      const mx = MOUND.x - mw * 0.5;
      const my = MOUND.y - 72;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(mx - 3, my - 3, mw + 6, mh + 6, 7);
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 5);
      ctx.fill();

      const greenHalf = pState.greenHalfWidth * mw;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(mx + mw * 0.5 - greenHalf, my, greenHalf * 2, mh);

      const cx = mx + pState.meterPos * mw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2.5, my - 4, 5, mh + 8);

      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.6;
      ctx.textAlign = 'center';
      ctx.strokeText('RELEASE [SPACE] IN GREEN = SMOOTH ROLL!', MOUND.x, my - 10);
      ctx.fillText('RELEASE [SPACE] IN GREEN = SMOOTH ROLL!', MOUND.x, my - 10);
    }
    ctx.restore();
  }

  // 4. Interactive Base Throw & Runner Peg Prompts when Player Fielder holds the ball!
  if (!engine.isUserTeamBatting() && state === 'BALL_IN_PLAY' && ball.mode === 'held' && ball.holder && ball.holder.teamIndex === engine.userTeamIndex) {
    const baseBadges = [
      { key: 'first', label: '1B [→]', pos: BASES.first },
      { key: 'second', label: '[↑] 2B', pos: BASES.second },
      { key: 'third', label: '[←] 3B', pos: BASES.third },
      { key: 'home', label: '[↓] HOME', pos: BASES.home }
    ];
    for (const b of baseBadges) {
      ctx.save();
      ctx.translate(b.pos.x, b.pos.y - 28);
      ctx.font = '800 14.5px system-ui, sans-serif';
      const w = Math.max(66, ctx.measureText(b.label).width + 18);
      ctx.beginPath();
      ctx.roundRect(-w / 2, -13, w, 25, 9);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, 0, 0);
      ctx.restore();
    }

    const exposed = engine.getNearestExposedRunner(ball.holder);
    if (exposed) {
      ctx.save();
      ctx.translate(exposed.x, exposed.y - 24);
      ctx.beginPath();
      ctx.arc(0, 2, 20, 0, Math.PI * 2);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.roundRect(-42, -36, 84, 23, 8);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#fde047';
      ctx.stroke();
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PEG! [F]', 0, -24.5);
      ctx.restore();
    }
  }
}

/**
 * Draw top-left Scorebug, Clock Pill, Batter Card, Pitch Type Selector Cards & Live Keyboard Shortcuts Card.
 */
export function renderScreenHUD(ctx, engine) {
  const { teams, inning, half, balls, strikes, fouls, outs, maxOutsPerHalf, lighting, state } = engine;

  ctx.save();

  // --- 1. TOP-LEFT SCOREBUG (Large, crisp typography) ---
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

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sbX + 398, sbY + 12);
  ctx.lineTo(sbX + 398, sbY + sbH - 12);
  ctx.stroke();

  // Inning & Mini Base Diamond
  ctx.textAlign = 'left';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  const arrow = half === 'top' ? '▲' : '▼';
  const innLabel = inning > 9 ? `EXT ${inning}` : `INN ${inning}/9`;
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

  // Time-of-day badge right below Scorebug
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

  // --- 2. CURRENT BATTER CARD ---
  const batter = engine.getCurrentBatter();
  if (batter && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    const line1 = `AT BAT: ${batter.name} "${batter.nickname}"`;
    const line2 = `PWR ${batter.stats.kickPower}  •  CON ${batter.stats.contact}  •  SPD ${batter.stats.speed}  •  ${batter.quirk}`;
    ctx.font = '800 18px system-ui, sans-serif';
    const w1 = ctx.measureText(line1).width;
    ctx.font = '700 15px system-ui, sans-serif';
    const w2 = ctx.measureText(line2).width;

    const cardW = Math.max(420, w1 + 32, w2 + 32);
    const cardH = 68;
    const cardX = sbX;
    const cardY = clockY + 42;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 12);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.stroke();

    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(line1, cardX + 14, cardY + 26);

    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(line2, cardX + 14, cardY + 51);
  }

  // --- 3. PLAYER PITCH SELECTOR CARDS (When Player is Pitching) ---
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

  // --- 4. BOTTOM-LEFT LIVE KEYBOARD / CONTROLLER SHORTCUTS CARD ---
  if (!engine.input.showTouchControls && state !== 'TITLE' && state !== 'ODDS_EVENS' && state !== 'GAME_OVER') {
    renderLiveControlsCard(ctx, engine);
  }

  ctx.restore();
}

function renderLiveControlsCard(ctx, engine) {
  const { state, ball } = engine;
  let heading = 'KEYBOARD & MOUSE CONTROLS';
  let rows = [];

  if (engine.isPausedWaterBreak) {
    heading = '💧 WATER BREAK (PAUSED)';
    rows = [
      ['P / Esc', 'Resume Kickball Game'],
      ['H or ?', 'Open Full Controls Guide'],
      ['M', 'Mute / Unmute Sound']
    ];
  } else if (engine.isUserTeamBatting()) {
    if (state === 'PRE_PITCH' || state === 'PITCHING') {
      heading = '🔴 AT BAT CONTROLS';
      rows = [
        ['A / D or ← / →', 'Aim Left / Right Field'],
        ['W / S or ↑ / ↓', 'Loft (Fly Ball / Grounder)'],
        ['Hold & Release SPACE', 'Charge & Kick! (or Left-Click)'],
        ['SHIFT or Right-Click', 'Hold Up (Cancel on Bouncy!)']
      ];
    } else if (state === 'BALL_IN_PLAY') {
      heading = '🏃 BASERUNNING CONTROLS';
      rows = [
        ['Auto-Run', 'Runners advance automatically on hits'],
        ['E (or R1)', 'RUN! — Stretch an Extra Base'],
        ['Q (or L1)', 'BACK! — Tag Up / Retreat to Base']
      ];
    }
  } else {
    if (state === 'PLAYER_PITCH_AIM' || state === 'PLAYER_PITCH_METER') {
      heading = '⚾ PITCHING CONTROLS';
      rows = [
        ['1 / 2 / 3 / 4 (or R)', 'Select Pitch Type'],
        ['A / D or ← / →', 'Aim Across Home Plate'],
        ['SPACE (or Click)', 'Start & Release Smooth-Roll Bar']
      ];
    } else if (state === 'BALL_IN_PLAY') {
      const holding = ball.mode === 'held' && ball.holder?.teamIndex === engine.userTeamIndex;
      if (holding) {
        heading = '🎯 THROW OR PEG RUNNER!';
        rows = [
          ['Arrow/WASD + SPACE', 'Throw (→1B  ↑2B  ←3B  ↓Home)'],
          ['Click Any Base', 'Direct Throw to Base'],
          ['F / SHIFT / R-Click', 'PEG Nearest Off-Base Runner!']
        ];
      } else {
        heading = '🧤 FIELDING (AUTO-CHASE ON)';
        rows = [
          ['Auto-Chase', 'Closest fielder runs to the ball automatically'],
          ['WASD or Arrows', 'Manually Steer / Adjust Fielder'],
          ['SHIFT', 'Dive Catch / Switch Fielder']
        ];
      }
    }
  }

  if (rows.length === 0) return;

  const padX = 16;
  const rowH = 26;
  const cardW = 475;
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

  // Header + [H] Help hint
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'left';
  ctx.fillText(heading, cardX + padX, cardY + 25);

  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText('[H] All Keys  •  [P] Water Break', cardX + cardW - padX, cardY + 25);

  // Keycap rows
  rows.forEach(([keyLabel, actionDesc], idx) => {
    const ry = cardY + 42 + idx * rowH;

    // Keycap badge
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

    // Description
    ctx.font = '700 15px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(actionDesc, cardX + padX + kw + 12, ry + 1);
  });

  ctx.restore();
}
