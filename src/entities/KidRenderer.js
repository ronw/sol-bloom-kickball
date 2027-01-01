/**
 * Sol Bloom Kickball — Expressive Cel-Shaded Cartoon Character & Prop Renderer
 *
 * "Backyard Classic" proportions matching the warm hand-inked style of `sol bloom playround.jpeg`:
 * - Larger, expressive big-head silhouettes so real-life friends & inside jokes read clearly on field
 * - Distinct body builds, facial expressions, freckles, graphic-tee emblems, jersey numbers & per-character props
 * - Exports `drawCharacterPortrait()` so Baseball Cards in the HUD reuse the exact same sprite!
 */

const INK = '#1d2228';

/**
 * Maps kid age (6–12) to relative height/build scale (0.82 for a 6yo up to 1.18 for a 12yo).
 */
export function getKidAgeScale(age = 9) {
  const clamped = Math.max(6, Math.min(12, Number(age) || 9));
  return 0.82 + (clamped - 6) * 0.06;
}

function getHeadRadii(r, headShape = 'round') {
  switch (headShape) {
    case 'oval':
      return { rx: r * 0.94, ry: r * 1.07 };
    case 'square':
      return { rx: r * 0.99, ry: r * 1.03 };
    case 'heart':
      return { rx: r * 1.04, ry: r * 1.04 };
    case 'wide':
      return { rx: r * 1.13, ry: r * 0.94 };
    case 'round':
    default:
      return { rx: r, ry: r };
  }
}

function traceHeadPath(ctx, headY, r, headShape = 'round') {
  const { rx, ry } = getHeadRadii(r, headShape);
  if (headShape === 'oval' || headShape === 'wide') {
    ctx.beginPath();
    ctx.ellipse(0, headY, rx, ry, 0, 0, Math.PI * 2);
  } else if (headShape === 'square') {
    roundRect(ctx, -rx, headY - ry, rx * 2, ry * 2, r * 0.44);
  } else if (headShape === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, headY - ry);
    ctx.bezierCurveTo(rx * 1.06, headY - ry, rx * 1.08, headY + ry * 0.08, rx * 0.72, headY + ry * 0.62);
    ctx.quadraticCurveTo(rx * 0.30, headY + ry * 1.06, 0, headY + ry * 1.04);
    ctx.quadraticCurveTo(-rx * 0.30, headY + ry * 1.06, -rx * 0.72, headY + ry * 0.62);
    ctx.bezierCurveTo(-rx * 1.08, headY + ry * 0.08, -rx * 1.06, headY - ry, 0, headY - ry);
    ctx.closePath();
  } else {
    ctx.beginPath();
    ctx.arc(0, headY, r, 0, Math.PI * 2);
  }
}

/**
 * Compute character body geometry from kind + build so both `drawCharacter` and
 * `drawCharacterPortrait` stay in lockstep.
 */
function getBodyMetrics(kind, appearance = {}) {
  const build = appearance.build || (kind === 'coach' || kind === 'parent' ? 'adult' : 'athletic');
  if (kind === 'toddler') {
    return { torsoW: 13.8, torsoH: 11.4, legLen: 8.6, headR: 11.2 };
  }
  switch (build) {
    case 'slim':
      return { torsoW: 12.6, torsoH: 15.0, legLen: 12.6, headR: 10.6 };
    case 'tall':
      return { torsoW: 13.8, torsoH: 16.0, legLen: 13.5, headR: 10.6 };
    case 'compact':
      return { torsoW: 15.2, torsoH: 13.0, legLen: 10.2, headR: 11.0 };
    case 'stocky':
      return { torsoW: 16.8, torsoH: 15.0, legLen: 11.2, headR: 10.8 };
    case 'adult':
      return { torsoW: 16.8, torsoH: 17.2, legLen: 14.2, headR: 9.8 };
    case 'athletic':
    default:
      return { torsoW: 14.8, torsoH: 14.6, legLen: 11.8, headR: 10.8 };
  }
}

/**
 * Draw an expressive cel-shaded character (Kid, Coach, Parent, or Toddler).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} opts
 */
export function drawCharacter(ctx, {
  x,
  y,
  z = 0,
  scale = 1.0,
  kind = 'kid', // 'kid' | 'coach' | 'parent' | 'toddler'
  appearance = {},
  facing = -1, // -1 = left, +1 = right
  anim = 'idle', // 'idle' | 'run' | 'kickWindup' | 'kickFollow' | 'pitch' | 'dive' | 'waterBreak' | 'whistle' | 'callOut' | 'callSafe' | 'scooter' | 'bike' | 'toddlerRun'
  animTime = 0,
  teamColor = null,
  isSelected = false,
  hasBall = false,
  shadowStretch = 1.0,
  shadowAngle = 0.45,
  label = null,
  hideShadow = false
}) {
  ctx.save();

  const heightMult = Math.max(0.75, Math.min(1.30, Number(appearance.heightScale) || 1.0));
  let roleScale = 1.42 * scale * heightMult;
  if (kind === 'coach' || kind === 'parent') roleScale = 1.62 * scale * heightMult;
  else if (kind === 'toddler') roleScale = 0.88 * scale * heightMult;

  const { torsoW, torsoH, legLen, headR } = getBodyMetrics(kind, appearance);

  // Ground team indicator ring & active selection halo
  if (teamColor) {
    ctx.save();
    ctx.translate(x, y + 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.2 * roleScale, 6.8 * roleScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamColor + '40';
    ctx.fill();
    ctx.lineWidth = isSelected ? 2.8 : 1.9;
    ctx.strokeStyle = isSelected ? '#fde047' : teamColor;
    ctx.stroke();

    if (isSelected) {
      const pulse = 1 + 0.14 * Math.sin(animTime * 9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 19.2 * roleScale * pulse, 8.8 * roleScale * pulse, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffffcc';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Directional sun ground shadow
  if (!hideShadow) {
    ctx.save();
    ctx.translate(
      x + Math.cos(shadowAngle) * 5 * shadowStretch,
      y + 2.5 + Math.sin(shadowAngle) * 2.5 * shadowStretch
    );
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 * roleScale * (0.85 + 0.32 * shadowStretch), 5.2 * roleScale, shadowAngle * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18, 26, 34, 0.28)';
    ctx.fill();
    ctx.restore();
  }

  // Translate to character feet + jump/dive elevation z
  ctx.translate(x, y - z);
  ctx.save();
  ctx.scale(roleScale, roleScale);

  const dir = facing >= 0 ? 1 : -1;

  // Optional bike or scooter underneath track riders
  if (anim === 'scooter') {
    drawScooter(ctx, dir, animTime);
  } else if (anim === 'bike') {
    drawKidsBike(ctx, dir, animTime);
  }

  // Dive tilt
  if (anim === 'dive') {
    ctx.translate(0, -8);
    ctx.rotate(dir * 1.05);
  }

  // Animation offsets
  const isSkating = anim === 'rollerSkate' || anim === 'hockeySkate';
  const runStride = anim === 'run'
    ? Math.sin(animTime * 15)
    : (anim === 'toddlerRun'
      ? Math.sin(animTime * 18) * 0.8
      : (isSkating ? Math.sin(animTime * 5.2) * 0.72 : 0));
  const bob = anim === 'run'
    ? Math.abs(Math.cos(animTime * 15)) * 2.4
    : (anim === 'hopscotch'
      ? Math.abs(Math.sin(animTime * 6.5)) * 7.2
      : (isSkating ? Math.sin(animTime * 5.2) * 0.9 : Math.sin(animTime * 3.6) * 0.85));

  const skin = appearance.skin || '#e8be9e';
  const topColor = appearance.topColor || '#3b82f6';
  const topAccent = appearance.topAccent || '#ffffff';
  const bottomColor = appearance.bottomColor || '#1e293b';
  const shoeColor = appearance.shoeColor || '#dc2626';
  const shoeColorAlt = appearance.shoeColorAlt || shoeColor;
  const socksColor = appearance.socksColor || '#ffffff';
  const prop = appearance.prop || 'none';

  ctx.save();
  ctx.translate(0, -bob);
  ctx.scale(dir, 1); // Local +X always points in character's facing direction

  const hipY = -(legLen + 1.5);
  const torsoTop = hipY - torsoH + 1.5;
  const headShape = appearance.headShape || (kind === 'coach' ? 'square' : 'round');
  const { rx: headRx, ry: headRy } = getHeadRadii(headR, headShape);
  const headY = torsoTop - headRy + 1.6;

  // --- 0. BACK PROPS (Cape / Backpack behind body) ---
  if (prop === 'cape') {
    const flutter = Math.sin(animTime * (anim === 'run' ? 16 : 5)) * (anim === 'run' ? 3.5 : 1.4);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.35, torsoTop + 1.5);
    ctx.quadraticCurveTo(-torsoW * 0.9 - 6, torsoTop + 9 + flutter, -torsoW * 0.7 - 9, hipY + 5 + flutter);
    ctx.lineTo(-torsoW * 0.25, hipY + 1);
    ctx.closePath();
    ctx.fillStyle = topAccent === '#ffffff' ? '#ef4444' : topAccent;
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'backpack') {
    ctx.save();
    roundRect(ctx, -torsoW * 0.5 - 5.2, torsoTop + 1.5, 6.8, torsoH * 0.82, 3);
    ctx.fillStyle = appearance.hatColor || '#f59e0b';
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Pocket detail
    roundRect(ctx, -torsoW * 0.5 - 4.4, torsoTop + torsoH * 0.44, 4.6, torsoH * 0.32, 1.8);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // --- 1. LEGS, SOCKS & SNEAKERS ---
  let leftLegAngle = runStride * 0.56;
  let rightLegAngle = -runStride * 0.56;
  if (anim === 'kickWindup') {
    rightLegAngle = -0.88;
    leftLegAngle = 0.16;
  } else if (anim === 'kickFollow') {
    rightLegAngle = 1.08;
    leftLegAngle = -0.18;
  } else if (anim === 'pitch') {
    leftLegAngle = 0.45;
    rightLegAngle = -0.35;
  } else if (anim === 'hopscotch') {
    const hopPhase = Math.sin(animTime * 3.25);
    leftLegAngle = hopPhase >= 0 ? -0.55 : 0.14;
    rightLegAngle = hopPhase >= 0 ? 0.14 : -0.55;
  }

  const isLongPants = appearance.bottomStyle === 'jeans' || appearance.bottomStyle === 'joggers';

  const drawLeg = (hipX, angle, isFront) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angle);

    ctx.lineWidth = 1.85;
    ctx.strokeStyle = INK;
    if (isLongPants) {
      roundRect(ctx, -3.4, 0, 6.8, legLen, 2.5);
      ctx.fillStyle = bottomColor;
      ctx.fill();
      ctx.stroke();
    } else {
      // Bare lower leg
      roundRect(ctx, -2.7, legLen * 0.34, 5.4, legLen * 0.56, 2);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.stroke();

      // Knee band-aid prop on front leg
      if (isFront && prop === 'kneeBandage') {
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-2.5, legLen * 0.44, 5.0, 2.4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.95;
        ctx.strokeRect(-2.5, legLen * 0.44, 5.0, 2.4);
        ctx.lineWidth = 1.85;
      }

      // High athletic sock
      roundRect(ctx, -2.9, legLen * 0.62, 5.8, legLen * 0.40, 1.5);
      ctx.fillStyle = socksColor;
      ctx.fill();
      ctx.stroke();

      if (appearance.stripedSocks) {
        ctx.fillStyle = topColor;
        ctx.fillRect(-2.5, legLen * 0.68, 5.0, 1.5);
      }

      if (appearance.bottomStyle !== 'athleticSkirt' && appearance.bottomStyle !== 'longSkirt') {
        roundRect(ctx, -3.7, -0.5, 7.4, legLen * 0.50, 2.1);
        ctx.fillStyle = bottomColor;
        ctx.fill();
        ctx.stroke();
      }
    }

    // Chunky high-top sneaker with white sole & toe cap
    ctx.beginPath();
    ctx.ellipse(1.7, legLen + 0.6, 5.3, 2.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = isFront ? shoeColor : shoeColorAlt;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.1, legLen + 1.8);
    ctx.lineTo(6.4, legLen + 1.8);
    ctx.lineWidth = 1.55;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(5.0, legLen + 0.4, 1.4, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();

    // Roller skate / inline hockey skate wheels underneath sneaker
    if (isSkating) {
      ctx.fillStyle = anim === 'hockeySkate' ? '#1e293b' : '#f472b6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      for (const wx of [-1.4, 1.8, 4.8]) {
        ctx.beginPath();
        ctx.arc(wx, legLen + 3.6, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  // Back leg first
  drawLeg(-2.7, leftLegAngle, false);

  // Pelvic shorts/skirt bridge
  ctx.lineWidth = 1.85;
  ctx.strokeStyle = INK;
  if (appearance.bottomStyle === 'athleticSkirt') {
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.46, hipY - 2.0);
    ctx.lineTo(torsoW * 0.46, hipY - 2.0);
    ctx.lineTo(torsoW * 0.58, hipY + 4.8);
    ctx.lineTo(-torsoW * 0.58, hipY + 4.8);
    ctx.closePath();
    ctx.fillStyle = bottomColor;
    ctx.fill();
    ctx.stroke();
  } else if (appearance.bottomStyle !== 'longSkirt') {
    roundRect(ctx, -torsoW * 0.46, hipY - 2.4, torsoW * 0.92, 5.6, 2.5);
    ctx.fillStyle = bottomColor;
    ctx.fill();
    ctx.stroke();
  }

  // Front leg
  drawLeg(2.7, rightLegAngle, true);

  // Full-length long skirt draped cleanly over both legs (sneakers remain visible at bottom)
  if (appearance.bottomStyle === 'longSkirt') {
    const skirtSway = runStride * 2.2;
    const skirtBottom = hipY + legLen - 1.6;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.46, hipY - 2.2);
    ctx.lineTo(torsoW * 0.46, hipY - 2.2);
    ctx.quadraticCurveTo(torsoW * 0.58 + skirtSway * 0.4, hipY + legLen * 0.5, torsoW * 0.64 + skirtSway, skirtBottom);
    ctx.quadraticCurveTo(0, skirtBottom + 1.8, -torsoW * 0.66 - skirtSway, skirtBottom);
    ctx.quadraticCurveTo(-torsoW * 0.56 - skirtSway * 0.4, hipY + legLen * 0.5, -torsoW * 0.46, hipY - 2.2);
    ctx.closePath();
    ctx.fillStyle = bottomColor;
    ctx.fill();
    ctx.lineWidth = 1.85;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Subtle vertical fabric fold shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.8, hipY + 1.0);
    ctx.lineTo(-2.6 - skirtSway * 0.4, skirtBottom - 0.8);
    ctx.moveTo(2.4, hipY + 1.0);
    ctx.lineTo(3.2 + skirtSway * 0.4, skirtBottom - 0.8);
    ctx.stroke();
    ctx.restore();
  }

  // --- 2. BACK ARM ---
  let backArmAngle = -runStride * 0.62;
  let frontArmAngle = runStride * 0.62;
  if (anim === 'callSafe') {
    backArmAngle = -1.45;
    frontArmAngle = 1.45;
  } else if (anim === 'callOut') {
    frontArmAngle = -2.35;
    backArmAngle = 0.25;
  } else if (anim === 'whistle') {
    frontArmAngle = -1.75;
  } else if (anim === 'waterBreak') {
    frontArmAngle = -1.55;
  } else if (anim === 'pitch') {
    frontArmAngle = 0.95;
    backArmAngle = -0.55;
  } else if (anim === 'kickFollow') {
    frontArmAngle = -0.75;
    backArmAngle = 0.68;
  }

  drawArm(ctx, -torsoW * 0.42, torsoTop + 3.2, backArmAngle, skin, topColor, topAccent, appearance.topStyle, prop, false, anim);

  // --- 3. TORSO / SHIRT ---
  ctx.lineWidth = 1.95;
  ctx.strokeStyle = INK;
  roundRect(ctx, -torsoW / 2, torsoTop, torsoW, torsoH, 4.4);
  ctx.fillStyle = topColor;
  ctx.fill();

  // Cel-shaded shadow & clipped shirt pattern
  ctx.save();
  roundRect(ctx, -torsoW / 2, torsoTop, torsoW, torsoH, 4.4);
  ctx.clip();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(-torsoW / 2, torsoTop, torsoW * 0.28, torsoH);
  ctx.fillRect(-torsoW / 2, torsoTop + torsoH - 2.4, torsoW, 2.8);

  if (appearance.topStyle === 'striped') {
    ctx.fillStyle = topAccent;
    ctx.fillRect(-torsoW / 2, torsoTop + 3.6, torsoW, 2.5);
    ctx.fillRect(-torsoW / 2, torsoTop + 8.6, torsoW, 2.5);
  } else if (appearance.topStyle === 'rainbow') {
    const bands = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
    const bandH = torsoH / bands.length;
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(-torsoW / 2, torsoTop + i * bandH, torsoW, bandH + 0.4);
    }
    // Re-apply subtle left-edge cel shade over rainbow bands
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(-torsoW / 2, torsoTop, torsoW * 0.24, torsoH);
  } else if (appearance.topStyle === 'ringer') {
    // Contrasting collar ring
    ctx.strokeStyle = topAccent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0.5, torsoTop - 0.5, 4.8, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (appearance.topStyle === 'buttonShirt') {
    ctx.fillStyle = topAccent;
    ctx.fillRect(0.9, torsoTop, 2.2, torsoH);
  } else if (appearance.topStyle === 'polo') {
    // Short front placket (top ~42% of shirt)
    ctx.fillStyle = topAccent;
    ctx.fillRect(0.7, torsoTop, 2.4, torsoH * 0.44);
  }
  ctx.restore();

  // Re-stroke torso outline
  ctx.lineWidth = 1.95;
  ctx.strokeStyle = INK;
  roundRect(ctx, -torsoW / 2, torsoTop, torsoW, torsoH, 4.4);
  ctx.stroke();

  // Neatly tucked-in shirt waistband & belt
  if (appearance.tuckedIn) {
    ctx.save();
    ctx.fillStyle = bottomColor;
    ctx.fillRect(-torsoW * 0.48, hipY - 3.6, torsoW * 0.96, 3.2);
    ctx.fillStyle = '#3f2a1d';
    ctx.fillRect(-torsoW * 0.49, hipY - 4.0, torsoW * 0.98, 2.2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-torsoW * 0.49, hipY - 4.0, torsoW * 0.98, 2.2);
    // Brass belt buckle
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-0.5, hipY - 4.2, 3.2, 2.6);
    ctx.strokeRect(-0.5, hipY - 4.2, 3.2, 2.6);
    ctx.restore();
  }

  // Shirt style details, jersey numbers & graphic emblems
  if (appearance.topStyle === 'jersey') {
    if (appearance.jerseyNum) {
      ctx.fillStyle = topAccent;
      ctx.font = '900 8.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(appearance.jerseyNum), 1.4, torsoTop + torsoH * 0.56);
    } else {
      drawShirtEmblem(ctx, appearance.emblem || 'star', 1.4, torsoTop + torsoH * 0.52, topColor, topAccent);
    }
  } else if (appearance.topStyle === 'graphicTee') {
    drawShirtEmblem(ctx, appearance.emblem || 'star', 1.4, torsoTop + torsoH * 0.52, topColor, topAccent);
  } else if (appearance.topStyle === 'hoodie') {
    // Kangaroo pocket & hoodie drawstrings
    roundRect(ctx, -3.5, torsoTop + torsoH - 5.6, 8.2, 4.2, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-0.5, torsoTop + 1.5);
    ctx.lineTo(-0.8, torsoTop + 6.4);
    ctx.moveTo(2.4, torsoTop + 1.5);
    ctx.lineTo(2.7, torsoTop + 6.4);
    ctx.strokeStyle = topAccent;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (appearance.topStyle === 'polo') {
    // Polo collar flaps & two small placket buttons
    ctx.beginPath();
    ctx.moveTo(-3.6, torsoTop);
    ctx.lineTo(1.2, torsoTop + 3.2);
    ctx.lineTo(4.8, torsoTop);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(1.9, torsoTop + 3.7, 0.7, 0, Math.PI * 2);
    ctx.arc(1.9, torsoTop + 5.7, 0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (appearance.topStyle === 'buttonShirt') {
    // Collar flaps
    ctx.beginPath();
    ctx.moveTo(-3.6, torsoTop);
    ctx.lineTo(1.1, torsoTop + 3.4);
    ctx.lineTo(4.8, torsoTop);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (appearance.emblem && appearance.emblem !== 'none') {
    drawShirtEmblem(ctx, appearance.emblem, 1.4, torsoTop + torsoH * 0.52, topColor, topAccent);
  }

  // Coach lanyard + silver pea-whistle (visible on any shirt style!)
  if (appearance.hasWhistle) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-2.6, torsoTop + 0.4);
    ctx.quadraticCurveTo(1.2, torsoTop + 8.6, 3.6, torsoTop + 7.6);
    ctx.lineTo(2.8, torsoTop + 0.4);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const wy = anim === 'whistle' ? headY + 4.0 : torsoTop + 8.2;
    const wx = anim === 'whistle' ? 8.2 : 3.6;
    // Pea-whistle barrel + mouthpiece
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.rect(wx - 0.4, wy - 1.5, 4.2, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, wy, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Metallic highlight glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(wx - 0.7, wy - 0.8, 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Torso-mounted props (headphones around neck, gold chain, fanny pack)
  if (prop === 'headphones') {
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0.5, torsoTop + 1.2, 5.2, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    roundRect(ctx, 2.8, torsoTop + 0.5, 3.8, 4.6, 1.6);
    ctx.fill();
    ctx.stroke();
    roundRect(ctx, -5.8, torsoTop + 0.5, 3.4, 4.2, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'chain') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0.8, torsoTop + 1.0, 4.6, 0.25, Math.PI - 0.2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1.2, torsoTop + 6.0, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.lineWidth = 1.0;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  } else if (prop === 'fannyPack') {
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.48, hipY - 2.2);
    ctx.lineTo(torsoW * 0.48, hipY - 2.2);
    ctx.stroke();
    roundRect(ctx, -2.0, hipY - 4.4, 7.6, 4.2, 1.8);
    ctx.fillStyle = appearance.hatColor || '#ec4899';
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Zipper glint
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-0.5, hipY - 2.8);
    ctx.lineTo(4.2, hipY - 2.8);
    ctx.stroke();
    ctx.restore();
  }

  // --- 4. EXPRESSIVE HEAD, FACE, HAIR, GLASSES & HAT ---
  ctx.save();
  ctx.translate(0, headY);
  ctx.scale(headRx / headR, headRy / headR);
  ctx.translate(0, -headY);
  drawBackHair(ctx, appearance, headY, headR, animTime, anim, prop);
  ctx.restore();

  // Head shape + warm cel-shaded back crescent
  traceHeadPath(ctx, headY, headR, headShape);
  ctx.fillStyle = skin;
  ctx.fill();

  ctx.save();
  traceHeadPath(ctx, headY, headR, headShape);
  ctx.clip();
  ctx.fillStyle = 'rgba(80, 35, 15, 0.13)';
  ctx.beginPath();
  ctx.arc(-headRx * 0.45, headY + headRy * 0.16, Math.max(headRx, headRy) * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  traceHeadPath(ctx, headY, headR, headShape);
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Ear
  ctx.beginPath();
  ctx.arc(-headRx + 1.2, headY + 1.2, 2.3, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Optional big gold hoop earring hanging from the earlobe
  if (appearance.earrings) {
    const swing = anim === 'run' ? Math.sin(animTime * 15) * 0.22 : 0;
    ctx.save();
    ctx.translate(-headRx + 1.2, headY + 3.0);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.arc(0, 2.4, 2.7, 0, Math.PI * 2);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.restore();
  }

  // Rosy cheek, optional freckles & cheek band-aid prop
  ctx.beginPath();
  ctx.arc(4.2, headY + 2.8, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
  ctx.fill();

  if (appearance.freckles) {
    ctx.fillStyle = 'rgba(124, 45, 18, 0.48)';
    for (const [fx, fy] of [[2.8, 2.6], [4.3, 3.2], [5.5, 2.5]]) {
      ctx.beginPath();
      ctx.arc(fx, headY + fy, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (prop === 'cheekBandage') {
    ctx.save();
    ctx.translate(2.6, headY + 3.2);
    ctx.rotate(-0.2);
    roundRect(ctx, -2.6, -1.2, 5.2, 2.4, 0.8);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.lineWidth = 0.95;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  // Expressive Cartoon Eyes (white sclera + pupil + catchlight)
  const eyeY = headY - 0.8;
  const drawEye = (ex, rx, ry) => {
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex + 0.5, eyeY + 0.1, rx * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 0.9, eyeY - 0.5, rx * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  };
  drawEye(2.4, 2.0, 2.3);
  drawEye(6.7, 1.85, 2.2);

  // Eyebrows
  const expr = appearance.expression || (kind === 'coach' ? 'serious' : 'grin');
  ctx.strokeStyle = appearance.hairColor || INK;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  if (expr === 'focused' || anim === 'kickFollow' || anim === 'pitch' || anim === 'callOut') {
    // Determined inward-angled brows
    ctx.beginPath();
    ctx.moveTo(0.8, eyeY - 3.8);
    ctx.lineTo(4.0, eyeY - 2.6);
    ctx.moveTo(5.2, eyeY - 2.6);
    ctx.lineTo(8.2, eyeY - 3.8);
    ctx.stroke();
  } else if (expr === 'serious') {
    // Low, flat, steady no-nonsense brows
    ctx.beginPath();
    ctx.moveTo(0.8, eyeY - 2.9);
    ctx.lineTo(4.0, eyeY - 2.8);
    ctx.moveTo(5.2, eyeY - 2.8);
    ctx.lineTo(8.3, eyeY - 2.9);
    ctx.stroke();
  } else if (expr === 'confident') {
    // One brow coolly arched higher than the other
    ctx.beginPath();
    ctx.moveTo(0.9, eyeY - 3.1);
    ctx.lineTo(3.9, eyeY - 3.2);
    ctx.moveTo(5.2, eyeY - 3.9);
    ctx.quadraticCurveTo(6.8, eyeY - 5.2, 8.3, eyeY - 3.7);
    ctx.stroke();
  } else if (expr === 'smirk') {
    // Sly slanted brows
    ctx.beginPath();
    ctx.moveTo(0.8, eyeY - 3.0);
    ctx.quadraticCurveTo(2.4, eyeY - 3.6, 4.0, eyeY - 2.9);
    ctx.moveTo(5.3, eyeY - 3.5);
    ctx.quadraticCurveTo(6.8, eyeY - 4.5, 8.3, eyeY - 3.4);
    ctx.stroke();
  } else if (expr === 'cheerful') {
    // High, joyful arched brows
    ctx.beginPath();
    ctx.moveTo(0.9, eyeY - 3.9);
    ctx.quadraticCurveTo(2.4, eyeY - 5.2, 3.9, eyeY - 3.9);
    ctx.moveTo(5.3, eyeY - 3.9);
    ctx.quadraticCurveTo(6.7, eyeY - 5.2, 8.1, eyeY - 3.9);
    ctx.stroke();
  } else {
    // 'grin': warm relaxed brows
    ctx.beginPath();
    ctx.moveTo(1.0, eyeY - 3.5);
    ctx.quadraticCurveTo(2.4, eyeY - 4.3, 3.8, eyeY - 3.5);
    ctx.moveTo(5.4, eyeY - 3.5);
    ctx.quadraticCurveTo(6.7, eyeY - 4.3, 8.0, eyeY - 3.5);
    ctx.stroke();
  }

  // Expressive Mouth
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  if (anim === 'whistle' || anim === 'callOut' || anim === 'kickFollow') {
    ctx.beginPath();
    ctx.ellipse(4.8, headY + 4.3, 2.3, 1.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'grin') {
    // Big wide toothy grin
    ctx.beginPath();
    ctx.arc(4.7, headY + 2.8, 3.3, 0.08, Math.PI - 0.12);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    if (appearance.braces) {
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(2.1, headY + 4.1);
      ctx.lineTo(7.3, headY + 4.1);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      for (const bx of [2.8, 4.4, 6.0]) {
        ctx.fillRect(bx, headY + 3.55, 1.0, 1.05);
      }
      ctx.restore();
    }
  } else if (expr === 'cheerful') {
    // Happy open laughing mouth with cute pink tongue
    ctx.beginPath();
    ctx.arc(4.8, headY + 2.7, 3.1, 0.06, Math.PI - 0.08);
    ctx.closePath();
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.stroke();
    if (appearance.braces) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2.3, headY + 2.9, 5.0, 1.2);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(2.3, headY + 3.5);
      ctx.lineTo(7.3, headY + 3.5);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      for (const bx of [2.9, 4.4, 5.9]) {
        ctx.fillRect(bx, headY + 3.05, 0.9, 0.9);
      }
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(4.8, headY + 5.1, 1.6, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
  } else if (expr === 'confident') {
    // Cool relaxed smile with subtle dimple tick
    ctx.beginPath();
    ctx.moveTo(2.4, headY + 3.8);
    ctx.quadraticCurveTo(5.0, headY + 5.6, 7.6, headY + 3.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7.4, headY + 2.8);
    ctx.lineTo(8.1, headY + 3.6);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else if (expr === 'smirk') {
    // Cheeky asymmetrical side-smirk
    ctx.beginPath();
    ctx.moveTo(3.4, headY + 4.4);
    ctx.quadraticCurveTo(6.2, headY + 4.4, 8.0, headY + 2.4);
    ctx.stroke();
  } else if (expr === 'focused') {
    // Determined mouth with concentration tongue sticking out
    ctx.beginPath();
    ctx.moveTo(2.6, headY + 4.1);
    ctx.lineTo(6.8, headY + 3.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6.0, headY + 4.8, 1.4, 0, Math.PI);
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.lineWidth = 1.0;
    ctx.stroke();
  } else if (expr === 'serious') {
    // Straight, no-nonsense umpire line
    ctx.beginPath();
    ctx.moveTo(2.6, headY + 4.3);
    ctx.quadraticCurveTo(5.0, headY + 3.9, 7.4, headY + 4.4);
    ctx.stroke();
  }

  // Glasses (bolder & readable)
  if (appearance.glasses && appearance.glasses !== 'none') {
    ctx.save();
    ctx.strokeStyle = appearance.glassesColor || '#1e293b';
    ctx.lineWidth = 1.7;
    ctx.fillStyle = appearance.glasses === 'sport' ? 'rgba(14, 165, 233, 0.34)' : 'rgba(255, 255, 255, 0.24)';
    if (appearance.glasses === 'square' || appearance.glasses === 'sport') {
      roundRect(ctx, -0.2, eyeY - 3.1, 4.9, 5.2, 1.2);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, 5.2, eyeY - 3.1, 4.6, 5.2, 1.2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.7, eyeY - 0.8);
      ctx.lineTo(5.3, eyeY - 0.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(2.3, eyeY, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.8, eyeY, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.9, eyeY - 0.4);
      ctx.lineTo(4.3, eyeY - 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Front / Top Hair & Headwear fitted to head shape
  ctx.save();
  ctx.translate(0, headY);
  ctx.scale(headRx / headR, headRy / headR);
  ctx.translate(0, -headY);
  drawTopHair(ctx, appearance, headY, headR);
  drawHeadwear(ctx, appearance, headY, headR);
  ctx.restore();

  // --- 5. FRONT ARM & HELD PROPS (Kickball / Water Bottle / Clipboard) ---
  drawArm(ctx, torsoW * 0.36, torsoTop + 3.2, frontArmAngle, skin, topColor, topAccent, appearance.topStyle, prop, true, anim);

  if (hasBall) {
    ctx.beginPath();
    ctx.arc(9.8, torsoTop + 9.4, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8.4, torsoTop + 7.6, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#fca5a5';
    ctx.fill();
  } else if (anim === 'waterBreak') {
    ctx.save();
    ctx.translate(10.4, headY + 4.0);
    ctx.rotate(-0.45);
    roundRect(ctx, -2.5, -5.0, 5.0, 9.6, 1.7);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1.7, -6.6, 3.4, 1.9);
    ctx.restore();
  } else if (prop === 'hockeyStick' || anim === 'hockeySkate') {
    // Classic wooden/taped street hockey stick held out in front
    ctx.save();
    const stickSwing = anim === 'hockeySkate' ? Math.sin(animTime * 5.2) * 0.12 : 0;
    ctx.translate(torsoW * 0.36 + 2.2, torsoTop + 8.5);
    ctx.rotate(stickSwing);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5, -7.5);
    ctx.lineTo(10.5, legLen + 3.2);
    ctx.lineTo(19.2, legLen + 2.0);
    ctx.stroke();

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-4.5, -7.5);
    ctx.lineTo(10.5, legLen + 3.2);
    ctx.stroke();

    // Taped blade
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(10.5, legLen + 3.2);
    ctx.lineTo(19.2, legLen + 2.0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // End dir flip & bob
  ctx.restore(); // End roleScale so name pill renders at crisp uniform font size

  // Optional player name pill above active character
  if (label) {
    ctx.save();
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(label).width + 18;
    const totalUnitH = legLen + torsoH + headRy * 2 + 6;
    ctx.translate(0, -(totalUnitH * roleScale + 10));
    roundRect(ctx, -w / 2, -12, w, 23, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.40)';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -0.5);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Render a zoomed-in shoulders-up portrait using the EXACT same `drawCharacter` sprite!
 * Used for Baseball Cards in the HUD so every appearance & prop customization stays 100% synced.
 */
export function drawCharacterPortrait(ctx, {
  x,
  y,
  w,
  h,
  radius = 10,
  kind = 'kid',
  appearance = {},
  teamColor = '#38bdf8',
  anim = 'idle',
  animTime = 0,
  facing = 1
}) {
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, teamColor || '#38bdf8');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.clip();

  // Subtle retro baseball-card sunburst rays
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(2.5, w * 0.045);
  const cx = x + w * 0.5;
  const cy = y + h * 0.62;
  const rayLen = Math.hypot(w, h);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + animTime * 0.18;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * rayLen, cy + Math.sin(a) * rayLen);
    ctx.stroke();
  }

  // Position character so head + shoulders fill the portrait frame cleanly
  const { torsoH, legLen, headR } = getBodyMetrics(kind, appearance);
  const { ry: headRy } = getHeadRadii(headR, appearance.headShape || (kind === 'coach' ? 'square' : 'round'));
  const roleMult = (kind === 'coach' || kind === 'parent') ? 1.62 : 1.42;
  const desiredHeadPx = h * 0.29;
  const scale = desiredHeadPx / (headRy * roleMult);
  const headCenterOffset = (legLen + torsoH + headRy * 0.9) * roleMult * scale;
  const feetY = y + h * 0.46 + headCenterOffset;

  drawCharacter(ctx, {
    x: cx - facing * (w * 0.04),
    y: feetY,
    scale,
    kind,
    appearance,
    facing,
    anim,
    animTime,
    teamColor: null,
    hideShadow: true
  });

  ctx.restore();

  // Crisp frame border
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.stroke();
  ctx.restore();
}

function drawShirtEmblem(ctx, emblem, cx, cy, topColor, topAccent) {
  ctx.save();
  ctx.fillStyle = topAccent;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.85;
  if (emblem === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(cx + 0.8, cy - 3.8);
    ctx.lineTo(cx - 2.2, cy + 0.4);
    ctx.lineTo(cx + 0.2, cy + 0.4);
    ctx.lineTo(cx - 0.8, cy + 3.8);
    ctx.lineTo(cx + 2.4, cy - 0.4);
    ctx.lineTo(cx, cy - 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (emblem === 'target') {
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = topColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (emblem === 'heart') {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2.8);
    ctx.bezierCurveTo(cx - 4.0, cy, cx - 3.4, cy - 3.4, cx, cy - 1.2);
    ctx.bezierCurveTo(cx + 3.4, cy - 3.4, cx + 4.0, cy, cx, cy + 2.8);
    ctx.fill();
  } else if (emblem === 'pizza') {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 3.4);
    ctx.lineTo(cx - 2.8, cy - 2.6);
    ctx.lineTo(cx + 2.8, cy - 2.6);
    ctx.closePath();
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy - 0.5, 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (emblem === 'crown') {
    ctx.beginPath();
    ctx.moveTo(cx - 3.2, cy + 2.2);
    ctx.lineTo(cx - 3.2, cy - 2.0);
    ctx.lineTo(cx - 1.2, cy);
    ctx.lineTo(cx, cy - 2.8);
    ctx.lineTo(cx + 1.2, cy);
    ctx.lineTo(cx + 3.2, cy - 2.0);
    ctx.lineTo(cx + 3.2, cy + 2.2);
    ctx.closePath();
    ctx.fill();
  } else {
    // 'star'
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const b = a + Math.PI / 5;
      const ox = cx + Math.cos(a) * 3.6;
      const oy = cy + Math.sin(a) * 3.6;
      const ix = cx + Math.cos(b) * 1.6;
      const iy = cy + Math.sin(b) * 1.6;
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawArm(ctx, shoulderX, shoulderY, angle, skin, topColor, topAccent, topStyle, prop, isFront, anim) {
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(angle);
  ctx.lineWidth = 1.75;
  ctx.strokeStyle = INK;

  const longSleeve = topStyle === 'hoodie' || topStyle === 'buttonShirt';
  // Sleeve
  roundRect(ctx, -2.5, -1, 5.0, longSleeve ? 8.6 : 5.0, 2.2);
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.stroke();

  if (!longSleeve) {
    roundRect(ctx, -2.1, 3.3, 4.2, 5.8, 1.9);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.stroke();

    if (prop === 'wristbands') {
      ctx.fillStyle = topAccent || '#facc15';
      ctx.fillRect(-2.2, 6.2, 4.4, 2.1);
      ctx.strokeRect(-2.2, 6.2, 4.4, 2.1);
    } else if (prop === 'watch' && isFront) {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-2.3, 6.3, 4.6, 1.9);
      ctx.strokeRect(-2.3, 6.3, 4.6, 1.9);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-1.1, 6.5, 2.2, 1.5);
    }
  }

  // Hand
  ctx.beginPath();
  ctx.arc(0, 10.0, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.stroke();

  // Coach / Umpire clipboard prop when idle
  if (isFront && prop === 'clipboard' && (anim === 'idle' || anim === 'callSafe')) {
    ctx.save();
    ctx.translate(1.5, 9.5);
    ctx.rotate(-0.35);
    roundRect(ctx, -3.5, -4.5, 7.0, 9.5, 1.2);
    ctx.fillStyle = '#b45309';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-2.4, -3.0, 4.8, 6.8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-1.5, -5.0, 3.0, 1.8);
    ctx.restore();
  }

  ctx.restore();
}

function drawBackHair(ctx, appearance, headY, r, animTime, anim, prop) {
  const style = appearance.hairStyle || 'short';
  const color = appearance.hairColor || '#2a1d15';
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  const swing = anim === 'run' ? Math.sin(animTime * 15) * 2.5 : 0;

  if (style === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(-r + 1, headY - 2.5);
    ctx.quadraticCurveTo(-r - 9.5, headY - 5 + swing, -r - 6.8, headY + 8.5 + swing);
    ctx.quadraticCurveTo(-r - 1.5, headY + 5.5, -r + 2.5, headY + 1.5);
    ctx.fill();
    ctx.stroke();
    if (prop === 'scrunchies') {
      ctx.fillStyle = appearance.hatColor || '#f43f5e';
      ctx.beginPath();
      ctx.ellipse(-r + 0.5, headY - 1.2, 2.0, 3.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'messyPonytail') {
    // Full, bouncy messy/frizzy ponytail with fluffy tufts & flyaway strands
    ctx.beginPath();
    ctx.moveTo(-r + 1.4, headY - 3.0);
    ctx.quadraticCurveTo(-r - 4.5, headY - 8.2 + swing * 0.4, -r - 7.8, headY - 4.2 + swing * 0.6);
    ctx.quadraticCurveTo(-r - 11.4, headY - 2.4 + swing * 0.75, -r - 9.2, headY + 1.4 + swing * 0.85);
    ctx.quadraticCurveTo(-r - 11.6, headY + 5.4 + swing, -r - 7.6, headY + 7.2 + swing);
    ctx.quadraticCurveTo(-r - 7.0, headY + 10.6 + swing, -r - 3.6, headY + 8.6 + swing * 0.85);
    ctx.quadraticCurveTo(-r - 1.2, headY + 9.2 + swing * 0.6, -r - 0.6, headY + 4.8 + swing * 0.4);
    ctx.quadraticCurveTo(-r + 1.6, headY + 3.4, -r + 2.4, headY + 1.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stray frizzy flyaway wisps around the ponytail
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r - 6.2, headY - 5.2 + swing * 0.5);
    ctx.quadraticCurveTo(-r - 9.6, headY - 7.8 + swing * 0.6, -r - 11.2, headY - 5.8 + swing * 0.7);
    ctx.moveTo(-r - 8.8, headY + 3.8 + swing * 0.9);
    ctx.quadraticCurveTo(-r - 12.2, headY + 5.2 + swing, -r - 11.8, headY + 7.8 + swing);
    ctx.moveTo(-r - 4.2, headY + 8.4 + swing * 0.85);
    ctx.quadraticCurveTo(-r - 2.6, headY + 11.4 + swing * 0.9, -r - 0.8, headY + 10.2 + swing * 0.8);
    ctx.stroke();
    ctx.restore();

    // Hair tie / scrunchie at base
    ctx.fillStyle = appearance.hatColor || '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(-r + 0.6, headY - 1.0, prop === 'scrunchies' ? 2.2 : 1.5, prop === 'scrunchies' ? 3.5 : 2.7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'pigtails') {
    ctx.beginPath();
    ctx.arc(-r - 3.2, headY + 1.2 + swing * 0.5, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (prop === 'scrunchies') {
      ctx.fillStyle = appearance.hatColor || '#ec4899';
      ctx.beginPath();
      ctx.ellipse(-r + 0.4, headY + 0.6, 1.8, 3.2, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'afroPuffs') {
    ctx.beginPath();
    ctx.arc(-r - 1.8, headY - 6.8, 6.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1.6, headY - r - 3.6, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (prop === 'scrunchies') {
      ctx.fillStyle = appearance.hatColor || '#eab308';
      ctx.beginPath();
      ctx.ellipse(-r + 1.8, headY - 4.4, 2.2, 3.6, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0.6, headY - r + 0.5, 3.5, 2.0, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'braids') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-r - 2.6 + i * 2.8, headY - 1 + swing * 0.3, 3.2, 12.2, 1.6);
      ctx.fill();
      ctx.stroke();
      // Colorful bead at tip
      ctx.beginPath();
      ctx.arc(-r - 1.0 + i * 2.8, headY + 11.2 + swing * 0.3, 1.45, 0, Math.PI * 2);
      ctx.fillStyle = appearance.hatColor || '#f43f5e';
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'bob') {
    ctx.beginPath();
    ctx.arc(-1.8, headY + 1.2, r + 2.0, Math.PI * 0.52, Math.PI * 1.48);
    ctx.lineTo(-1.8, headY + 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'longMessy') {
    // Shaggy, longish tousled back hair reaching the collar/nape
    ctx.beginPath();
    ctx.moveTo(-r + 1.0, headY - 3.6);
    ctx.quadraticCurveTo(-r - 4.4, headY + 0.4, -r - 3.2, headY + 5.6 + swing * 0.3);
    ctx.lineTo(-r - 5.2, headY + 8.6 + swing * 0.45);
    ctx.lineTo(-r - 1.6, headY + 9.4 + swing * 0.45);
    ctx.lineTo(-r - 2.4, headY + 12.2 + swing * 0.55);
    ctx.lineTo(-r + 2.2, headY + 10.6 + swing * 0.4);
    ctx.lineTo(-1.4, headY + 11.4 + swing * 0.3);
    ctx.lineTo(0.8, headY + 7.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'longWavy') {
    // Medium-length flowing wavy hair resting just past the shoulders
    ctx.beginPath();
    ctx.moveTo(-r + 1.5, headY - 4.2);
    ctx.bezierCurveTo(
      -r - 4.6, headY + 0.4,
      -r - 1.2, headY + 4.8 + swing * 0.4,
      -r - 3.8, headY + 9.2 + swing * 0.65
    );
    ctx.quadraticCurveTo(-r - 4.4, headY + 12.4 + swing * 0.8, -r - 1.0, headY + 14.2 + swing * 0.8);
    ctx.quadraticCurveTo(-r + 2.8, headY + 15.2 + swing * 0.7, -3.0, headY + 13.6 + swing * 0.55);
    ctx.quadraticCurveTo(-0.2, headY + 14.6 + swing * 0.45, 2.0, headY + 12.6 + swing * 0.35);
    ctx.bezierCurveTo(
      3.0, headY + 9.6 + swing * 0.2,
      1.0, headY + 6.4 + swing * 0.12,
      2.2, headY + 3.0
    );
    ctx.lineTo(-r + 1.5, headY - 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft S-wave flow lines inside the hair
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r - 0.6, headY + 1.4);
    ctx.bezierCurveTo(-r - 2.4, headY + 4.8 + swing * 0.3, -r + 0.4, headY + 8.2 + swing * 0.5, -r - 1.2, headY + 12.0 + swing * 0.7);
    ctx.moveTo(-r + 3.4, headY + 2.8);
    ctx.bezierCurveTo(-r + 1.8, headY + 6.0 + swing * 0.25, -r + 4.4, headY + 9.0 + swing * 0.4, -r + 2.8, headY + 12.2 + swing * 0.55);
    ctx.stroke();
    ctx.restore();
  }
}

function drawTopHair(ctx, appearance, headY, r) {
  const style = appearance.hairStyle || 'short';
  const color = appearance.hairColor || '#2a1d15';
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  if (style === 'coachSaltPepper') {
    const traceSaltPepperPath = () => {
      ctx.beginPath();
      ctx.arc(-0.8, headY - 1.5, r + 1.0, Math.PI * 0.70, Math.PI * 2.02);
      ctx.quadraticCurveTo(2.4, headY - 5.2, -1.8, headY - 2.2);
      ctx.lineTo(-2.2, headY + 2.6);
      ctx.lineTo(-5.0, headY + 2.8);
      ctx.quadraticCurveTo(-7.8, headY + 4.8, -0.8 + Math.cos(Math.PI * 0.70) * (r + 1.0), headY - 1.5 + Math.sin(Math.PI * 0.70) * (r + 1.0));
      ctx.closePath();
    };

    // Dark base hair ("pepper")
    traceSaltPepperPath();
    ctx.fillStyle = color;
    ctx.fill();

    // Subtle silver-grey wisps & flecks ("salt") — mostly dark hair with light greying at temples
    ctx.save();
    traceSaltPepperPath();
    ctx.clip();
    const salt = appearance.hairHighlight || '#cbd5e1';
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = salt;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.75;
    const streaks = [
      // Subtle temple & sideburn wisps (visible under cap)
      [-3.5, -0.4, -3.2, 1.4],
      [-6.2, 0.8, -5.8, 2.2],
      [-8.5, 0.2, -8.1, 1.5],
      // Subtle crown wisps (visible without cap)
      [-5.6, -5.6, -4.1, -6.5],
      [-1.5, -7.8, 0.3, -8.2],
      [2.6, -6.8, 4.1, -6.0]
    ];
    for (const [x1, y1, x2, y2] of streaks) {
      ctx.beginPath();
      ctx.moveTo(x1, headY + y1);
      ctx.lineTo(x2, headY + y2);
      ctx.stroke();
    }
    ctx.fillStyle = salt;
    const flecks = [
      [-4.6, 1.8], [-7.5, 2.4], [-3.2, -6.8]
    ];
    for (const [fx, fy] of flecks) {
      ctx.beginPath();
      ctx.arc(fx, headY + fy, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Crisp outer ink stroke
    traceSaltPepperPath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    return;
  }

  if (style === 'buzz') {
    ctx.beginPath();
    ctx.arc(-0.5, headY - 1.5, r + 0.3, Math.PI * 0.94, Math.PI * 2.02);
    ctx.fill();
    return;
  }

  if (style === 'curls') {
    const puffs = [[-7.2, -4.5], [-4.2, -8.8], [0.4, -10.0], [5.0, -8.2], [-8.5, 0.2], [7.8, -4.8]];
    for (const [px, py] of puffs) {
      ctx.beginPath();
      ctx.arc(px, headY + py, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (style === 'spiky') {
    // Sharp, energetic upright spikes across the crown
    ctx.beginPath();
    ctx.moveTo(-r - 0.5, headY + 0.5);
    ctx.lineTo(-r - 2.6, headY - 6.8);
    ctx.lineTo(-6.8, headY - 7.8);
    ctx.lineTo(-5.2, headY - r - 5.2);
    ctx.lineTo(-1.4, headY - r - 0.6);
    ctx.lineTo(1.2, headY - r - 5.8);
    ctx.lineTo(4.2, headY - r - 0.8);
    ctx.lineTo(7.4, headY - r - 3.6);
    ctx.lineTo(9.2, headY - 3.8);
    ctx.quadraticCurveTo(2.0, headY - 5.2, -r - 0.5, headY + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (style === 'messy' || style === 'longMessy') {
    // Tousled, shaggy mop with floppy bangs & loose stray tufts
    ctx.beginPath();
    ctx.moveTo(-r - 1.2, headY + 2.8);
    ctx.quadraticCurveTo(-r - 3.4, headY - 1.8, -r + 0.4, headY - 5.4);
    ctx.quadraticCurveTo(-r - 1.8, headY - 9.8, -4.4, headY - r - 1.2);
    ctx.quadraticCurveTo(-2.4, headY - r - 4.4, 0.4, headY - r - 1.6);
    ctx.quadraticCurveTo(4.6, headY - r - 3.2, 8.2, headY - 7.0);
    ctx.quadraticCurveTo(r + 1.8, headY - 3.2, 7.6, headY - 1.2);
    // Floppy shaggy bangs swooping across the forehead
    ctx.quadraticCurveTo(5.2, headY - 4.2, 3.0, headY - 1.4);
    ctx.quadraticCurveTo(1.0, headY - 4.6, -1.6, headY - 1.6);
    ctx.quadraticCurveTo(-5.2, headY - 3.0, -7.2, headY + 2.2);
    ctx.quadraticCurveTo(-9.5, headY + 4.2, -r - 1.2, headY + 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (style === 'longWavy') {
    // Full crown with soft side-swept bangs & wavy face-framing side lock
    ctx.beginPath();
    ctx.arc(-0.8, headY - 1.5, r + 1.2, Math.PI * 0.84, Math.PI * 2.04);
    ctx.quadraticCurveTo(3.8, headY - 5.4, -0.8, headY - 3.2);
    ctx.quadraticCurveTo(-4.0, headY - 1.6, -4.4, headY + 2.4);
    ctx.quadraticCurveTo(-5.0, headY + 5.8, -3.4, headY + 9.2);
    ctx.quadraticCurveTo(-6.8, headY + 8.8, -8.2, headY + 5.8);
    ctx.quadraticCurveTo(-r - 1.8, headY + 3.6, -0.8 + Math.cos(Math.PI * 0.84) * (r + 1.2), headY - 1.5 + Math.sin(Math.PI * 0.84) * (r + 1.2));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft cel shine wave on crown
    ctx.beginPath();
    ctx.arc(-0.6, headY - 2.0, r - 2.2, Math.PI * 1.15, Math.PI * 1.78);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    return;
  }

  if (style === 'messyPonytail') {
    // Tousled, slightly frizzy crown pulled back into ponytail with loose flyaways
    ctx.beginPath();
    ctx.moveTo(-r - 0.8, headY + 1.8);
    ctx.quadraticCurveTo(-r - 2.4, headY - 2.4, -r + 0.2, headY - 5.6);
    ctx.quadraticCurveTo(-r - 1.2, headY - 9.6, -4.6, headY - r - 1.2);
    ctx.quadraticCurveTo(-1.8, headY - r - 3.6, 1.2, headY - r - 1.2);
    ctx.quadraticCurveTo(5.2, headY - r - 2.6, 8.0, headY - 6.6);
    ctx.quadraticCurveTo(r + 1.2, headY - 3.4, 7.6, headY - 1.4);
    ctx.quadraticCurveTo(4.6, headY - 4.8, 0.4, headY - 3.2);
    ctx.quadraticCurveTo(-3.4, headY - 2.6, -5.8, headY + 0.6);
    ctx.quadraticCurveTo(-8.4, headY + 2.8, -r - 0.8, headY + 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Loose frizzy crown wisps & forehead flyaway
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.4, headY - r - 1.0);
    ctx.quadraticCurveTo(-2.2, headY - r - 4.6, 0.4, headY - r - 3.8);
    ctx.moveTo(3.8, headY - r - 0.4);
    ctx.quadraticCurveTo(6.6, headY - r - 2.6, 8.4, headY - r + 0.2);
    ctx.moveTo(-6.2, headY + 0.8);
    ctx.quadraticCurveTo(-7.0, headY + 4.2, -5.2, headY + 5.6);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Voluminous neat cap of hair + subtle cel shine arc
  ctx.beginPath();
  ctx.arc(-0.8, headY - 1.5, r + 1.0, Math.PI * 0.86, Math.PI * 2.05);
  ctx.quadraticCurveTo(2.0, headY - 5.5, -r + 0.5, headY + 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-1.0, headY - 2.2, r * 0.72, Math.PI * 1.15, Math.PI * 1.55);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawHeadwear(ctx, appearance, headY, r) {
  const hat = appearance.hat || 'none';
  if (hat === 'none') return;
  const hatColor = appearance.hatColor || '#2563eb';
  ctx.fillStyle = hatColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  if (hat === 'capForward') {
    ctx.beginPath();
    ctx.arc(-0.5, headY - 2.4, r + 1.2, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front emblem dot
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(4.8, headY - 6.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hatColor;
    // Visor pointing forward (+X)
    ctx.beginPath();
    ctx.moveTo(3.2, headY - 3.0);
    ctx.quadraticCurveTo(r + 8.8, headY - 3.2, r + 7.8, headY - 0.6);
    ctx.lineTo(1.8, headY - 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'capBackward') {
    ctx.beginPath();
    ctx.arc(-0.2, headY - 2.4, r + 1.2, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor pointing backward (-X)
    ctx.beginPath();
    ctx.moveTo(-3.8, headY - 3.0);
    ctx.quadraticCurveTo(-r - 8.5, headY - 2.8, -r - 7.5, headY - 0.2);
    ctx.lineTo(-2.5, headY - 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'beanie') {
    ctx.beginPath();
    ctx.arc(-0.5, headY - 3.0, r + 1.5, Math.PI * 0.94, Math.PI * 2.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ribbed cuff
    roundRect(ctx, -r - 1.8, headY - 5.2, (r + 1.8) * 2, 3.8, 1.8);
    ctx.fill();
    ctx.stroke();
    // Pom-pom
    ctx.beginPath();
    ctx.arc(-1.0, headY - r - 5.2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'headband') {
    roundRect(ctx, -r - 0.6, headY - 6.6, r * 2 + 1.2, 3.4, 1.4);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'bucket') {
    ctx.beginPath();
    ctx.arc(-0.4, headY - 3.2, r + 0.8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-0.2, headY - 3.0, r + 5.6, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'bikeHelmet') {
    // Chin strap looping under jaw
    ctx.save();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.35;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.8, headY - 1.2);
    ctx.lineTo(-2.6, headY + 3.2);
    ctx.lineTo(1.2, headY - 1.8);
    ctx.moveTo(-2.6, headY + 3.2);
    ctx.quadraticCurveTo(0.2, headY + r + 0.6, 3.6, headY + r - 1.0);
    ctx.stroke();
    ctx.restore();

    // Protective dome shell with slight aero tail and brow visor
    ctx.beginPath();
    ctx.moveTo(-r - 2.6, headY - 0.6);
    ctx.quadraticCurveTo(-r - 3.4, headY - r - 2.6, -0.8, headY - r - 3.2);
    ctx.quadraticCurveTo(r + 2.8, headY - r - 2.4, r + 3.4, headY - 2.2);
    ctx.quadraticCurveTo(r + 2.0, headY - 0.2, 2.2, headY - 1.4);
    ctx.quadraticCurveTo(-3.8, headY - 2.2, -r - 2.6, headY - 0.6);
    ctx.closePath();
    ctx.fillStyle = hatColor;
    ctx.fill();
    ctx.stroke();

    // Dark inner foam rim along bottom edge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-r - 1.8, headY - 0.5);
    ctx.quadraticCurveTo(-3.5, headY - 1.8, r + 2.4, headY - 1.2);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Vent slots on side of helmet
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-4.6, headY - 6.6, 2.2, 1.05, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(1.6, headY - 7.6, 2.4, 1.05, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6.2, headY - 5.2, 1.7, 0.9, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glossy shell highlight
    ctx.save();
    ctx.beginPath();
    ctx.arc(-0.8, headY - 2.8, r - 0.4, Math.PI * 1.18, Math.PI * 1.66);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
}

function drawScooter(ctx, dir, t) {
  ctx.save();
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(10, 1);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8.5, 1);
  ctx.lineTo(6.5, -21);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(-8.5, 2.5, 3.2, 0, Math.PI * 2);
  ctx.arc(9.5, 2.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKidsBike(ctx, dir, t) {
  ctx.save();
  ctx.scale(dir, 1);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(-10, -1, 5.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(10, -1, 5.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -1);
  ctx.lineTo(-1, -10);
  ctx.lineTo(8, -9);
  ctx.lineTo(0, -1);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, -1);
  ctx.lineTo(6.5, -18);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw the iconic textured red rubber playground kickball + ground shadow + optional carom halo!
 */
export function drawKickball(ctx, ball, shadowStretch = 1.0, shadowAngle = 0.45) {
  if (!ball.visible) return;
  const { x, y, z, radius = 7.8, isCaromCatchable = false, trail = [], squishTimer = 0 } = ball;

  // Color-coded arcade motion trail (Gold crushed kick, Cyan spin curve, Orange live carom!)
  if (trail && trail.length > 1) {
    ctx.save();
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const frac = (i + 1) / trail.length;
      ctx.globalAlpha = frac * 0.46;
      ctx.fillStyle = pt.color || '#ffffff';
      const tr = radius * (0.32 + 0.65 * frac);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - pt.z - radius * 0.55, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Landing / ground shadow (essential visual cue for judging fly balls & bouncies!)
  ctx.save();
  const shadowScale = Math.max(0.38, 1 - z / 280);
  const sx = x + Math.cos(shadowAngle) * (z * 0.22 * shadowStretch);
  const sy = y + Math.sin(shadowAngle) * (z * 0.11 * shadowStretch);
  ctx.beginPath();
  ctx.ellipse(sx, sy, radius * 1.15 * shadowScale, radius * 0.62 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fillStyle = z > 18 ? 'rgba(15, 23, 42, 0.36)' : 'rgba(15, 23, 42, 0.28)';
  ctx.fill();

  if (z > 24) {
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.5, radius * 0.85, 0, 0, Math.PI * 2);
    ctx.strokeStyle = isCaromCatchable ? '#fde047cc' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = isCaromCatchable ? 2.4 : 1.4;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
  }
  ctx.restore();

  // Elevated ball body with rubber squish deformation on big kicks!
  ctx.save();
  ctx.translate(x, y - z - radius * 0.55);
  if (squishTimer > 0) {
    const s = Math.sin((squishTimer / 0.16) * Math.PI);
    ctx.scale(1 + 0.32 * s, 1 - 0.24 * s);
  }
  const visualR = radius * (1 + Math.min(0.42, z / 240));

  if (isCaromCatchable) {
    ctx.beginPath();
    ctx.arc(0, 0, visualR + 4.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(0, 0, visualR, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(-visualR * 0.3, -visualR * 0.35, visualR * 0.15, 0, 0, visualR);
  grad.addColorStop(0, '#ff6b6b');
  grad.addColorStop(0.55, '#dc2626');
  grad.addColorStop(1, '#991b1b');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Subtle crosshatch seam lines rotating with ball spin
  const rot = ball.rollPhase || 0;
  ctx.beginPath();
  ctx.arc(0, 0, visualR * 0.72, rot, rot + 1.4);
  ctx.strokeStyle = 'rgba(255, 220, 220, 0.35)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
