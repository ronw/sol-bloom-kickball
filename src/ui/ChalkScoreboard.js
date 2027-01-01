/**
 * Sol Bloom Kickball — World-Space Sidewalk Chalk Scoreboard
 *
 * Hand-drawn pastel sidewalk chalk scoreboard laid flat in perspective on the
 * dark asphalt promenade just below the lower hopscotch court (cleanly between
 * the lower basketball court on the left and the blue running track on the right).
 *
 * Renders with a cached speckled chalk-on-asphalt CanvasPattern + multi-pass
 * powdery dry-brush strokes so every letter and digit looks authentically drawn
 * in sidewalk chalk while remaining large and legible on mobile screens.
 */

export const CHALK_SCOREBOARD_POS = {
  x: 682,
  y: 742,
  w: 120,
  h: 204,
  skewX: -0.145
};

const CHALK_FONT_STACK = '"Caveat Brush", "Chalkboard SE", "Marker Felt", "Bradley Hand", "Comic Sans MS", cursive';

/**
 * Blend a hex team color toward white so it looks like bright pastel sidewalk
 * chalk on dark playground asphalt.
 */
function toChalkPastel(hex, mix = 0.48) {
  if (typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return '#bae6fd';
  }
  let r, g, b;
  if (hex.length === 4) {
    r = parseInt(hex[1] + hex[1], 16);
    g = parseInt(hex[2] + hex[2], 16);
    b = parseInt(hex[3] + hex[3], 16);
  } else {
    r = parseInt(hex.slice(1, 3), 16);
    g = parseInt(hex.slice(3, 5), 16);
    b = parseInt(hex.slice(5, 7), 16);
  }
  const nr = Math.round(r + (255 - r) * mix);
  const ng = Math.round(g + (255 - g) * mix);
  const nb = Math.round(b + (255 - b) * mix);
  return `rgb(${nr}, ${ng}, ${nb})`;
}

/**
 * Deterministic pseudo-random offset in [-1, 1] so hand-drawn chalk wobble
 * and grain stay completely steady from frame to frame (no shimmer).
 */
function hashJitter(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Build a cached 64×64 powdery chalk-on-asphalt CanvasPattern for a given color.
 * Tiny deterministic transparent "asphalt pebble" pores show through the chalk
 * pigment so text and strokes look genuinely rubbed onto rough blacktop.
 */
function createChalkPattern(ctx, color, density = 0.84) {
  if (typeof document === 'undefined') return color;
  const size = 64;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return color;

  // Base chalk pigment
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, size, size);

  // Punch tiny deterministic asphalt-pebble pores through the chalk
  tctx.globalCompositeOperation = 'destination-out';
  const poreCount = Math.round((1 - density) * 520);
  for (let i = 0; i < poreCount; i++) {
    const px = ((hashJitter(i * 1.7 + 3) + 1) * 0.5) * size;
    const py = ((hashJitter(i * 2.9 + 17) + 1) * 0.5) * size;
    const r = 0.65 + ((hashJitter(i * 4.3 + 29) + 1) * 0.5) * 1.15;
    tctx.fillStyle = `rgba(0, 0, 0, ${(0.35 + ((i % 5) * 0.12)).toFixed(2)})`;
    tctx.beginPath();
    tctx.arc(px, py, r, 0, Math.PI * 2);
    tctx.fill();
  }

  // Add subtle bright chalk-dust flecks
  tctx.globalCompositeOperation = 'source-atop';
  tctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (let i = 0; i < 45; i++) {
    const px = ((hashJitter(i * 5.1 + 71) + 1) * 0.5) * size;
    const py = ((hashJitter(i * 3.7 + 97) + 1) * 0.5) * size;
    tctx.fillRect(px, py, 1.4, 1.4);
  }

  return ctx.createPattern(tile, 'repeat') || color;
}

/**
 * Draw a slightly imperfect, double-pass powdery sidewalk chalk line segment.
 */
function drawChalkLine(ctx, x1, y1, x2, y2, strokeStyle, width = 3.0, seed = 1) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(3, Math.round(dist / 18));

  const trace = (amp, sOff) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const edgeFade = i === 0 || i === steps ? 0 : 1;
      const jx = hashJitter(seed + i * 3.1 + sOff) * amp * edgeFade;
      const jy = hashJitter(seed + i * 5.7 + sOff + 19) * amp * edgeFade;
      const px = x1 + (x2 - x1) * t + jx;
      const py = y1 + (y2 - y1) * t + jy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeStyle;

  // Soft dusty chalk edge
  ctx.globalAlpha *= 0.34;
  ctx.lineWidth = width + 2.2;
  trace(1.3, 0);

  // Textured chalk core
  ctx.globalAlpha /= 0.34;
  ctx.lineWidth = width;
  trace(0.8, 41);
  ctx.restore();
}

/**
 * Draw a hand-drawn 5-point chalk star.
 */
function drawChalkStar(ctx, cx, cy, r, color, pattern) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = pattern || color;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw a cute little hand-sketched yellow chalk crown for the leading team.
 */
function drawChalkCrown(ctx, cx, cy, scale = 1.0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-8, 5);
  ctx.lineTo(-10, -4);
  ctx.lineTo(-3, 0);
  ctx.lineTo(0, -7);
  ctx.lineTo(3, 0);
  ctx.lineTo(10, -4);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

export class ChalkScoreboard {
  constructor() {
    this._lastAway = null;
    this._lastHome = null;
    this._lastOuts = null;
    this._awayPulse = 0;
    this._homePulse = 0;
    this._outsPulse = 0;
    this._chalkPatterns = new Map();

    // Ensure the browser fetches the handwritten webfont for canvas rendering
    if (typeof document !== 'undefined' && document.fonts?.load) {
      document.fonts.load('400 32px "Caveat Brush"').catch(() => {});
    }
  }

  _getPattern(ctx, color, density = 0.84) {
    const key = `${color}|${density}`;
    let pat = this._chalkPatterns.get(key);
    if (!pat) {
      pat = createChalkPattern(ctx, color, density);
      this._chalkPatterns.set(key, pat);
    }
    return pat;
  }

  /**
   * Render text as authentic powdery, rough-edged hand-written sidewalk chalk
   * with slight per-character baseline & angle wobble so it never looks rigid
   * or computer-typeset, while staying chunky and legible on mobile screens.
   */
  _drawChalkText(ctx, text, x, y, {
    size = 24,
    weight = '400',
    color = '#f8fafc',
    align = 'center',
    baseline = 'middle',
    maxWidth,
    tilt = 0,
    seed = 1,
    compact = false
  }) {
    const str = String(text);
    const font = `${weight} ${size}px ${CHALK_FONT_STACK}`;
    const pattern = this._getPattern(ctx, color, compact ? 0.88 : 0.82);

    ctx.save();
    ctx.translate(x, y);
    if (tilt) ctx.rotate(tilt);
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = baseline;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Measure characters to support align + maxWidth while giving each letter its own chalk wobble
    const chars = [...str];
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const rawTotalW = widths.reduce((sum, w) => sum + w, 0);
    const fitScale = (maxWidth && rawTotalW > maxWidth && rawTotalW > 0) ? (maxWidth / rawTotalW) : 1;
    const totalW = rawTotalW * fitScale;

    let cursorX = align === 'center' ? -totalW * 0.5 : align === 'right' ? -totalW : 0;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const cw = widths[i] * fitScale;
      const charSeed = seed * 17 + i * 7.3 + ch.charCodeAt(0) * 0.13;
      const wobbleY = hashJitter(charSeed) * (size * 0.042);
      const wobbleRot = hashJitter(charSeed + 23) * 0.055;

      ctx.save();
      ctx.translate(cursorX + cw * 0.5, wobbleY);
      ctx.rotate(wobbleRot);
      if (fitScale < 1) ctx.scale(fitScale, 1);
      ctx.textAlign = 'center';

      // Pass 1: Soft powdery chalk-dust halo
      ctx.save();
      ctx.globalAlpha = compact ? 0.30 : 0.24;
      ctx.shadowColor = color;
      ctx.shadowBlur = 4.5;
      ctx.fillStyle = color;
      ctx.fillText(ch, 0, 0);
      ctx.restore();

      // Pass 2: Jittered dry-brush chalk edge strokes
      ctx.save();
      ctx.strokeStyle = pattern;
      ctx.lineWidth = compact ? 2.1 : 1.7;
      ctx.globalAlpha = 0.44;
      ctx.strokeText(ch, -0.85, -0.45);
      ctx.strokeText(ch, 0.75, 0.55);
      ctx.globalAlpha = 0.28;
      ctx.strokeText(ch, -0.35, 0.8);
      ctx.restore();

      // Pass 3: Main speckled sidewalk-chalk pigment fill
      ctx.save();
      ctx.fillStyle = pattern;
      ctx.globalAlpha = compact ? 0.96 : 0.92;
      ctx.fillText(ch, 0, 0);
      ctx.restore();

      // Pass 4: Slightly offset bright chalk core for mobile crispness
      ctx.save();
      ctx.fillStyle = color;
      ctx.globalAlpha = compact ? 0.45 : 0.32;
      ctx.fillText(ch, -0.4, -0.35);
      ctx.restore();

      ctx.restore();
      cursorX += cw;
    }

    ctx.restore();
  }

  /**
   * Detect live score / out changes and trigger chalk-write pulses & dust puffs!
   */
  update(dt, engine) {
    if (this._awayPulse > 0) this._awayPulse = Math.max(0, this._awayPulse - dt);
    if (this._homePulse > 0) this._homePulse = Math.max(0, this._homePulse - dt);
    if (this._outsPulse > 0) this._outsPulse = Math.max(0, this._outsPulse - dt);

    const awayTeam = engine.teams?.[engine.awayTeamIndex];
    const homeTeam = engine.teams?.[engine.homeTeamIndex];
    if (!awayTeam || !homeTeam) return;

    const awayScore = awayTeam.score;
    const homeScore = homeTeam.score;
    const outs = engine.outs;

    if (this._lastAway === null || engine.state === 'TITLE' || engine.state === 'ODDS_EVENS') {
      this._lastAway = awayScore;
      this._lastHome = homeScore;
      this._lastOuts = outs;
      return;
    }

    if (awayScore > this._lastAway) {
      this._awayPulse = 0.75;
      engine.backgroundLife?.spawnChalkPuff(
        CHALK_SCOREBOARD_POS.x + 18,
        CHALK_SCOREBOARD_POS.y - 38,
        [toChalkPastel(awayTeam.color), '#ffffff', '#fde047']
      );
    }
    if (homeScore > this._lastHome) {
      this._homePulse = 0.75;
      engine.backgroundLife?.spawnChalkPuff(
        CHALK_SCOREBOARD_POS.x + 14,
        CHALK_SCOREBOARD_POS.y + 18,
        [toChalkPastel(homeTeam.color), '#ffffff', '#fde047']
      );
    }
    if (outs > this._lastOuts) {
      this._outsPulse = 0.55;
      engine.backgroundLife?.spawnChalkPuff(
        CHALK_SCOREBOARD_POS.x + 18,
        CHALK_SCOREBOARD_POS.y + 78,
        ['#fde047', '#f8fafc', '#fda4af']
      );
    }

    this._lastAway = awayScore;
    this._lastHome = homeScore;
    this._lastOuts = outs;
  }

  /**
   * Render the world-space sidewalk chalk scoreboard flat on the asphalt promenade.
   */
  render(ctx, engine) {
    const awayTeam = engine.teams?.[engine.awayTeamIndex];
    const homeTeam = engine.teams?.[engine.homeTeamIndex];
    if (!awayTeam || !homeTeam) return;

    const isCompact = engine.isCompactScreen();
    const awayScore = awayTeam.score;
    const homeScore = homeTeam.score;
    const isTop = engine.half === 'top';
    const inning = engine.inning || 1;
    const outs = engine.outs || 0;
    const maxOuts = engine.maxOutsPerHalf || 3;

    const awayChalk = toChalkPastel(awayTeam.color, 0.48);
    const homeChalk = toChalkPastel(homeTeam.color, 0.48);
    const whitePat = this._getPattern(ctx, '#f8fafc', 0.80);
    const yellowPat = this._getPattern(ctx, '#fde047', 0.82);

    const { x, y, w, h, skewX } = CHALK_SCOREBOARD_POS;
    const hw = w * 0.5;
    const hh = h * 0.5;

    ctx.save();
    // Lay flat in perspective strictly inside the asphalt promenade between
    // the lower basketball court (left) and the blue running track (right).
    ctx.translate(x, y);
    ctx.transform(1, 0, skewX, 1, 0, 0);

    // Subtle dusty-chalk rub on the asphalt (no hard digital card box!)
    ctx.save();
    ctx.fillStyle = isCompact ? 'rgba(15, 23, 42, 0.24)' : 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(-hw - 2, -hh - 2, w + 4, h + 4);
    ctx.restore();

    // Row geometry inside 120 × 204
    const yHeaderBot = -hh + 34;      // -68
    const yAwayBot = yHeaderBot + 58; // -10
    const yHomeBot = yAwayBot + 58;   // +48

    // Subtle dusty pastel chalk shading for the team currently kicking
    if (engine.state !== 'TITLE' && engine.state !== 'GAME_OVER') {
      ctx.save();
      ctx.fillStyle = this._getPattern(ctx, isTop ? awayChalk : homeChalk, 0.55);
      ctx.globalAlpha = 0.15;
      const rowTop = isTop ? yHeaderBot + 2 : yAwayBot + 2;
      ctx.fillRect(-hw + 3, rowTop, w - 6, 54);
      ctx.restore();
    }

    // 1. Hand-drawn outer chalk border & grid lines
    const lw = isCompact ? 3.4 : 2.9;

    drawChalkLine(ctx, -hw, -hh, hw, -hh, whitePat, lw, 1);
    drawChalkLine(ctx, hw, -hh, hw, hh, whitePat, lw, 2);
    drawChalkLine(ctx, hw, hh, -hw, hh, whitePat, lw, 3);
    drawChalkLine(ctx, -hw, hh, -hw, -hh, whitePat, lw, 4);

    // Horizontal chalk dividers
    drawChalkLine(ctx, -hw + 2, yHeaderBot, hw - 2, yHeaderBot, whitePat, lw * 0.82, 5);
    drawChalkLine(ctx, -hw + 2, yAwayBot, hw - 2, yAwayBot, whitePat, lw * 0.78, 6);
    drawChalkLine(ctx, -hw + 2, yHomeBot, hw - 2, yHomeBot, whitePat, lw * 0.82, 7);

    // Vertical divider in footer (INN | OUT)
    const xFooterSplit = -4;
    drawChalkLine(ctx, xFooterSplit, yHomeBot + 2, xFooterSplit, hh - 2, whitePat, lw * 0.76, 8);

    // 2. Header: ★ SCORE ★
    const yHeaderMid = (-hh + yHeaderBot) * 0.5 + 1;
    drawChalkStar(ctx, -47, yHeaderMid, 6.5, '#fde047', yellowPat);
    drawChalkStar(ctx, 47, yHeaderMid, 6.5, '#fde047', yellowPat);
    this._drawChalkText(ctx, 'SCORE', 0, yHeaderMid + 1, {
      size: 25,
      weight: '400',
      color: '#f8fafc',
      tilt: -0.02,
      seed: 3,
      compact: isCompact
    });

    // 3. Away & Home Score Rows (Large powdery hand-written chalk digits!)
    const drawTeamRow = (label, score, color, rowTop, rowBot, isBatting, isLeading, pulse, seed) => {
      const midY = (rowTop + rowBot) * 0.5;
      const pulseScale = pulse > 0 ? 1 + Math.sin((pulse / 0.75) * Math.PI) * 0.18 : 1;

      // Team label on left (shifts down slightly if wearing the leader crown)
      const labelY = midY + (isLeading ? 4 : (isBatting ? -3 : 0));
      this._drawChalkText(ctx, label, -hw + 7, labelY, {
        size: 24,
        weight: '400',
        color,
        align: 'left',
        maxWidth: 56,
        tilt: seed % 2 === 0 ? -0.025 : 0.02,
        seed,
        compact: isCompact
      });

      // Active-at-bat hand-drawn yellow chalk underline
      if (isBatting && engine.state !== 'TITLE' && engine.state !== 'GAME_OVER') {
        drawChalkLine(ctx, -hw + 7, labelY + 12, -hw + 54, labelY + 12, yellowPat, 2.4, seed);
      }

      // Leading team yellow chalk crown perched cleanly above the team label
      if (isLeading) {
        drawChalkCrown(ctx, -hw + 27, rowTop + 9, 0.72);
      }

      // Huge, crisp chalk score numeral on right
      ctx.save();
      ctx.translate(hw - 7, midY + 2);
      ctx.scale(pulseScale, pulseScale);
      this._drawChalkText(ctx, String(score), 0, 0, {
        size: score >= 10 ? 44 : 52,
        weight: '400',
        color: pulse > 0 ? '#fef08a' : '#ffffff',
        align: 'right',
        maxWidth: 52,
        tilt: seed % 2 === 0 ? 0.03 : -0.025,
        seed: seed + 5,
        compact: isCompact
      });
      ctx.restore();
    };

    drawTeamRow('AWAY', awayScore, awayChalk, yHeaderBot, yAwayBot, isTop, awayScore > homeScore, this._awayPulse, 11);
    drawTeamRow('HOME', homeScore, homeChalk, yAwayBot, yHomeBot, !isTop, homeScore > awayScore, this._homePulse, 12);

    // 4. Footer: Inning (left) & Chunky Chalk Outs (right)
    const yLabel = yHomeBot + 13;
    const yVal = yHomeBot + 37;

    // Left cell: INN + ▲4 / ▼4
    const xInnCenter = (-hw + xFooterSplit) * 0.5;
    this._drawChalkText(ctx, 'INN', xInnCenter, yLabel, {
      size: 16,
      weight: '400',
      color: '#e2e8f0',
      seed: 19,
      compact: isCompact
    });
    const arrow = isTop ? '▲' : '▼';
    this._drawChalkText(ctx, `${arrow}${inning}`, xInnCenter, yVal, {
      size: 30,
      weight: '400',
      color: '#fde047',
      maxWidth: 52,
      tilt: -0.025,
      seed: 20,
      compact: isCompact
    });

    // Right cell: OUT + chunky hand-drawn chalk X / O marks
    const xOutsCenter = (xFooterSplit + hw) * 0.5;
    this._drawChalkText(ctx, 'OUT', xOutsCenter, yLabel, {
      size: 16,
      weight: '400',
      color: maxOuts === 2 ? '#fde047' : '#e2e8f0',
      seed: 21,
      compact: isCompact
    });

    const outSpacing = maxOuts === 2 ? 23 : 18;
    const startX = xOutsCenter - ((maxOuts - 1) * outSpacing) * 0.5;
    const outPulseScale = this._outsPulse > 0 ? 1 + Math.sin((this._outsPulse / 0.55) * Math.PI) * 0.2 : 1;

    for (let i = 0; i < maxOuts; i++) {
      const ox = startX + i * outSpacing;
      const oy = yVal - 1;
      const isRecorded = i < outs;
      const r = isCompact ? 7.8 : 7.0;

      ctx.save();
      ctx.translate(ox, oy);
      if (isRecorded && i === outs - 1 && this._outsPulse > 0) {
        ctx.scale(outPulseScale, outPulseScale);
      }

      if (isRecorded) {
        drawChalkLine(ctx, -r, -r, r, r, yellowPat, isCompact ? 3.5 : 3.0, 21 + i * 2);
        drawChalkLine(ctx, r, -r, -r, r, yellowPat, isCompact ? 3.5 : 3.0, 22 + i * 2);
      } else {
        // Hand-sketched chalk circle for remaining outs
        ctx.strokeStyle = whitePat;
        ctx.globalAlpha = 0.68;
        ctx.lineWidth = isCompact ? 2.6 : 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
