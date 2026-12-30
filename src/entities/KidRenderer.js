/**
 * Sol Bloom Kickball — Cel-Shaded Cartoon Character & Prop Renderer
 *
 * Matches the hand-inked, warm cel-shaded 3/4 top-down style of `sol bloom playround.jpeg`.
 * Scale reference in 1920×1080 logical space:
 * - Basketball hoop rim height: ~94px
 * - Park bench length: ~76px
 * - Adult (Coach / Parent): ~52px tall
 * - 8–10yo Kid: ~37–43px tall
 * - 3–4yo Toddler: ~24px tall
 */

const INK = '#1d2228';

/**
 * Maps kid age (6–11) to relative height/build scale (0.80 for a 6yo up to 1.15 for an 11yo).
 */
export function getKidAgeScale(age = 9) {
  const clamped = Math.max(6, Math.min(11, Number(age) || 9));
  return 0.80 + (clamped - 6) * 0.07;
}

/**
 * Draw a cel-shaded character (Kid, Coach, Parent, or Toddler).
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
  anim = 'idle', // 'idle' | 'run' | 'kickWindup' | 'kickFollow' | 'pitch' | 'dive' | 'waterBreak' | 'whistle' | 'callOut' | 'callSafe' | 'scooter' | 'bike'
  animTime = 0,
  teamColor = null,
  isSelected = false,
  hasBall = false,
  shadowStretch = 1.0,
  shadowAngle = 0.45,
  label = null
}) {
  ctx.save();

  let roleScale = 1.28 * scale;
  if (kind === 'coach' || kind === 'parent') roleScale = 1.56 * scale;
  else if (kind === 'toddler') roleScale = 0.76 * scale;

  // Ground team indicator ring & active selection halo
  if (teamColor) {
    ctx.save();
    ctx.translate(x, y + 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 * roleScale, 6.5 * roleScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = teamColor + '44';
    ctx.fill();
    ctx.lineWidth = isSelected ? 2.8 : 1.8;
    ctx.strokeStyle = isSelected ? '#fde047' : teamColor;
    ctx.stroke();

    if (isSelected) {
      const pulse = 1 + 0.14 * Math.sin(animTime * 9);
      ctx.beginPath();
      ctx.ellipse(0, 0, 18.5 * roleScale * pulse, 8.5 * roleScale * pulse, 0, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffffcc';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Directional sun ground shadow
  ctx.save();
  ctx.translate(x + Math.cos(shadowAngle) * 5 * shadowStretch, y + 2 + Math.sin(shadowAngle) * 2.5 * shadowStretch);
  ctx.beginPath();
  ctx.ellipse(0, 0, 11 * roleScale * (0.85 + 0.35 * shadowStretch), 5 * roleScale, shadowAngle * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18, 26, 34, 0.28)';
  ctx.fill();
  ctx.restore();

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
  const runStride = anim === 'run' ? Math.sin(animTime * 15) : (anim === 'toddlerRun' ? Math.sin(animTime * 18) * 0.8 : 0);
  const bob = anim === 'run'
    ? Math.abs(Math.cos(animTime * 15)) * 2.2
    : Math.sin(animTime * 3.5) * 0.8;

  const skin = appearance.skin || '#e8be9e';
  const topColor = appearance.topColor || '#3b82f6';
  const topAccent = appearance.topAccent || '#ffffff';
  const bottomColor = appearance.bottomColor || '#1e293b';
  const shoeColor = appearance.shoeColor || '#dc2626';
  const socksColor = appearance.socksColor || '#ffffff';

  ctx.save();
  ctx.translate(0, -bob);
  ctx.scale(dir, 1); // Local +X always points in character's facing direction

  // --- 1. LEGS, SOCKS & SNEAKERS ---
  let leftLegAngle = runStride * 0.55;
  let rightLegAngle = -runStride * 0.55;
  if (anim === 'kickWindup') {
    rightLegAngle = -0.85;
    leftLegAngle = 0.15;
  } else if (anim === 'kickFollow') {
    rightLegAngle = 1.05;
    leftLegAngle = -0.15;
  } else if (anim === 'pitch') {
    leftLegAngle = 0.45;
    rightLegAngle = -0.35;
  }

  const isLongPants = appearance.bottomStyle === 'jeans' || appearance.bottomStyle === 'joggers';
  const hipY = -14;

  const drawLeg = (hipX, angle) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(angle);

    // Upper leg / pants or shorts leg
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = INK;
    if (isLongPants) {
      roundRect(ctx, -3.2, 0, 6.4, 11.5, 2.5);
      ctx.fillStyle = bottomColor;
      ctx.fill();
      ctx.stroke();
    } else {
      // Bare lower leg + sock
      roundRect(ctx, -2.6, 4.5, 5.2, 5.0, 2);
      ctx.fillStyle = skin;
      ctx.fill();
      ctx.stroke();

      roundRect(ctx, -2.7, 8.2, 5.4, 3.6, 1.5);
      ctx.fillStyle = socksColor;
      ctx.fill();
      ctx.stroke();

      if (appearance.bottomStyle !== 'athleticSkirt') {
        roundRect(ctx, -3.4, -0.5, 6.8, 6.2, 2);
        ctx.fillStyle = bottomColor;
        ctx.fill();
        ctx.stroke();
      }
    }

    // Sneaker
    ctx.beginPath();
    ctx.ellipse(1.4, 12.4, 4.8, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = shoeColor;
    ctx.fill();
    ctx.stroke();
    // White sneaker sole highlight
    ctx.beginPath();
    ctx.moveTo(-3.0, 13.4);
    ctx.lineTo(5.6, 13.4);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();

    ctx.restore();
  };

  // Back leg first
  drawLeg(-2.5, leftLegAngle);

  // Pelvic shorts/skirt bridge
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  if (appearance.bottomStyle === 'athleticSkirt') {
    ctx.beginPath();
    ctx.moveTo(-6.2, -16);
    ctx.lineTo(6.2, -16);
    ctx.lineTo(7.8, -9.5);
    ctx.lineTo(-7.8, -9.5);
    ctx.closePath();
    ctx.fillStyle = bottomColor;
    ctx.fill();
    ctx.stroke();
  } else {
    roundRect(ctx, -6.2, -16.5, 12.4, 5.5, 2.5);
    ctx.fillStyle = bottomColor;
    ctx.fill();
    ctx.stroke();
  }

  // Front leg
  drawLeg(2.5, rightLegAngle);

  // --- 2. BACK ARM ---
  let backArmAngle = -runStride * 0.6;
  let frontArmAngle = runStride * 0.6;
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
    backArmAngle = -0.5;
  }

  drawArm(ctx, -5.2, -26.5, backArmAngle, skin, topColor, appearance.topStyle);

  // --- 3. TORSO / SHIRT ---
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = INK;
  roundRect(ctx, -6.8, -29.5, 13.6, 14.5, 4);
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.stroke();

  // Shirt style details
  if (appearance.topStyle === 'striped') {
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, -6.5, -29.2, 13, 13.9, 3.8);
    ctx.clip();
    ctx.fillStyle = topAccent;
    ctx.fillRect(-7, -25.5, 14, 2.4);
    ctx.fillRect(-7, -20.5, 14, 2.4);
    ctx.restore();
    roundRect(ctx, -6.8, -29.5, 13.6, 14.5, 4);
    ctx.stroke();
  } else if (appearance.topStyle === 'graphicTee' || appearance.topStyle === 'jersey') {
    ctx.fillStyle = topAccent;
    ctx.beginPath();
    ctx.arc(1.2, -22.5, 2.9, 0, Math.PI * 2);
    ctx.fill();
  } else if (appearance.topStyle === 'hoodie') {
    // Hoodie pocket & hood collar
    ctx.beginPath();
    ctx.arc(0, -28.8, 4.5, 0, Math.PI);
    ctx.fillStyle = topAccent;
    ctx.fill();
    ctx.stroke();
  } else if (appearance.topStyle === 'buttonShirt') {
    // Coach's collared button-down shirt + placket + silver lanyard whistle!
    ctx.fillStyle = topAccent;
    ctx.fillRect(0.6, -29, 2.0, 13.5);
    // Collar flaps
    ctx.beginPath();
    ctx.moveTo(-3.2, -29.5);
    ctx.lineTo(0.8, -26.5);
    ctx.lineTo(4.2, -29.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (appearance.hasWhistle) {
      // Lanyard cord
      ctx.beginPath();
      ctx.moveTo(-2.5, -29);
      ctx.quadraticCurveTo(1.8, -22, 3.2, -22.5);
      ctx.lineTo(2.4, -29);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Silver pea-whistle
      const wy = anim === 'whistle' ? -33.5 : -21.8;
      const wx = anim === 'whistle' ? 6.8 : 3.2;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = '#cbd5e1';
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // --- 4. HEAD, FACE, HAIR, GLASSES & HAT ---
  const headRadius = kind === 'toddler' ? 8.4 : (kind === 'coach' || kind === 'parent' ? 7.0 : 7.6);
  const headY = -36.2;

  // Back hair layer (ponytail / braids / pigtails)
  drawBackHair(ctx, appearance, headY, headRadius, animTime, anim);

  // Head circle
  ctx.beginPath();
  ctx.arc(0, headY, headRadius, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Rosy playground cheek
  ctx.beginPath();
  ctx.arc(3.6, headY + 1.8, 1.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
  ctx.fill();

  // Eyes & Mouth
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(2.2, headY - 0.8, 1.1, 0, Math.PI * 2);
  ctx.arc(5.3, headY - 0.8, 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Expressive mouth
  ctx.beginPath();
  if (anim === 'whistle' || anim === 'callOut' || anim === 'kickFollow') {
    ctx.arc(4.0, headY + 2.8, 1.5, 0, Math.PI * 2);
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
  } else {
    ctx.arc(3.6, headY + 2.0, 2.0, 0.15, Math.PI - 0.35);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // Glasses
  if (appearance.glasses && appearance.glasses !== 'none') {
    ctx.save();
    ctx.strokeStyle = appearance.glassesColor || '#1e293b';
    ctx.lineWidth = 1.35;
    if (appearance.glasses === 'square' || appearance.glasses === 'sport') {
      ctx.fillStyle = appearance.glasses === 'sport' ? 'rgba(14, 165, 233, 0.32)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(0.4, headY - 2.6, 3.3, 2.8);
      ctx.strokeRect(0.4, headY - 2.6, 3.3, 2.8);
      ctx.fillRect(4.1, headY - 2.6, 3.1, 2.8);
      ctx.strokeRect(4.1, headY - 2.6, 3.1, 2.8);
    } else {
      ctx.beginPath();
      ctx.arc(2.1, headY - 1.0, 1.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5.4, headY - 1.0, 1.7, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Front / Top Hair
  drawTopHair(ctx, appearance, headY, headRadius);

  // Hat / Headband / Beanie
  drawHeadwear(ctx, appearance, headY, headRadius);

  // --- 5. FRONT ARM & HELD PROPS (Kickball / Water Bottle) ---
  drawArm(ctx, 4.6, -26.5, frontArmAngle, skin, topColor, appearance.topStyle);

  if (hasBall) {
    ctx.beginPath();
    ctx.arc(8.5, -20.5, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7.2, -22.2, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = '#fca5a5';
    ctx.fill();
  } else if (anim === 'waterBreak') {
    // Colorful water bottle held up for a drink!
    ctx.save();
    ctx.translate(8.4, -33.5);
    ctx.rotate(-0.45);
    roundRect(ctx, -2.2, -4.5, 4.4, 8.5, 1.5);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-1.6, -6.0, 3.2, 1.8);
    ctx.restore();
  }

  ctx.restore(); // End dir flip & bob
  ctx.restore(); // End roleScale so name pill renders at crisp uniform font size

  // Optional player name pill above active character
  if (label) {
    ctx.save();
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    const w = ctx.measureText(label).width + 18;
    ctx.translate(0, -(46 * roleScale + 12));
    roundRect(ctx, -w / 2, -12, w, 23, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -0.5);
    ctx.restore();
  }

  ctx.restore();
}

function drawArm(ctx, shoulderX, shoulderY, angle, skin, topColor, topStyle) {
  ctx.save();
  ctx.translate(shoulderX, shoulderY);
  ctx.rotate(angle);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;

  const longSleeve = topStyle === 'hoodie' || topStyle === 'buttonShirt';
  // Sleeve
  roundRect(ctx, -2.2, -1, 4.4, longSleeve ? 8.2 : 4.8, 2);
  ctx.fillStyle = topColor;
  ctx.fill();
  ctx.stroke();

  if (!longSleeve) {
    roundRect(ctx, -2.0, 3.2, 4.0, 5.5, 1.8);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.stroke();
  }

  // Hand
  ctx.beginPath();
  ctx.arc(0, 9.6, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBackHair(ctx, appearance, headY, r, animTime, anim) {
  const style = appearance.hairStyle || 'short';
  const color = appearance.hairColor || '#2a1d15';
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;

  const swing = anim === 'run' ? Math.sin(animTime * 15) * 2.2 : 0;

  if (style === 'ponytail') {
    ctx.beginPath();
    ctx.moveTo(-r + 1, headY - 2);
    ctx.quadraticCurveTo(-r - 7, headY - 4 + swing, -r - 5, headY + 6 + swing);
    ctx.quadraticCurveTo(-r - 1, headY + 4, -r + 2, headY + 1);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'pigtails') {
    ctx.beginPath();
    ctx.arc(-r - 2.5, headY + 1 + swing * 0.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'afroPuffs') {
    ctx.beginPath();
    ctx.arc(-r - 1.5, headY - 5.5, 4.6, 0, Math.PI * 2);
    ctx.arc(1.5, headY - r - 2.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (style === 'braids') {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.roundRect(-r - 2 + i * 2.2, headY - 1, 2.6, 8.5, 1.3);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'bob') {
    ctx.beginPath();
    ctx.arc(-1.5, headY + 1, r + 1.2, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();
    ctx.stroke();
  }
}

function drawTopHair(ctx, appearance, headY, r) {
  const style = appearance.hairStyle || 'short';
  const color = appearance.hairColor || '#2a1d15';
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;

  if (style === 'coachSaltPepper') {
    // Black hair around sides/back + distinct greying temple highlights!
    ctx.beginPath();
    ctx.arc(-1, headY - 1, r + 0.4, Math.PI * 0.82, Math.PI * 1.95);
    ctx.fill();
    ctx.stroke();
    // Greying highlights at temple & sideburns
    ctx.fillStyle = appearance.hairHighlight || '#9ea6b2';
    ctx.beginPath();
    ctx.ellipse(-2.2, headY - 0.5, 2.4, 3.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-5.8, headY + 0.8, 1.6, 2.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'buzz') {
    ctx.beginPath();
    ctx.arc(-0.4, headY - 1.2, r + 0.2, Math.PI * 0.95, Math.PI * 2.02);
    ctx.fill();
    return;
  }

  if (style === 'curls') {
    const puffs = [[-5.5, -3.5], [-3.2, -6.5], [0.2, -7.4], [3.5, -6.4], [-6.4, 0]];
    for (const [px, py] of puffs) {
      ctx.beginPath();
      ctx.arc(px, headY + py, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  if (style === 'spiky' || style === 'messy') {
    ctx.beginPath();
    ctx.moveTo(-r, headY - 1);
    ctx.lineTo(-r - 1.5, headY - 6);
    ctx.lineTo(-3.5, headY - r - 3.5);
    ctx.lineTo(0, headY - r - 1);
    ctx.lineTo(2.8, headY - r - 3.5);
    ctx.lineTo(5.8, headY - r + 1);
    ctx.quadraticCurveTo(0, headY - 3.5, -r, headY - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  // Default neat cap of hair ('short', 'sidePart', 'ponytail', 'braids', 'bob', 'pigtails', 'afroPuffs')
  ctx.beginPath();
  ctx.arc(-0.6, headY - 1.2, r + 0.6, Math.PI * 0.88, Math.PI * 2.04);
  ctx.quadraticCurveTo(1.5, headY - 4.2, -r + 0.5, headY + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawHeadwear(ctx, appearance, headY, r) {
  const hat = appearance.hat || 'none';
  if (hat === 'none') return;
  const hatColor = appearance.hatColor || '#2563eb';
  ctx.fillStyle = hatColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;

  if (hat === 'capForward') {
    // Crown
    ctx.beginPath();
    ctx.arc(-0.4, headY - 1.8, r + 0.8, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor pointing forward (+X)
    ctx.beginPath();
    ctx.moveTo(2.5, headY - 2.2);
    ctx.quadraticCurveTo(r + 6.5, headY - 2.4, r + 5.8, headY - 0.5);
    ctx.lineTo(1.5, headY - 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'capBackward') {
    ctx.beginPath();
    ctx.arc(-0.2, headY - 1.8, r + 0.8, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor pointing backward (-X)
    ctx.beginPath();
    ctx.moveTo(-3.0, headY - 2.2);
    ctx.quadraticCurveTo(-r - 6.2, headY - 2.0, -r - 5.5, headY - 0.2);
    ctx.lineTo(-2.0, headY - 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'beanie') {
    ctx.beginPath();
    ctx.arc(-0.4, headY - 2.2, r + 1.0, Math.PI * 0.96, Math.PI * 2.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.8, headY - r - 3.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'headband') {
    ctx.save();
    ctx.fillRect(-r - 0.3, headY - 4.8, r * 2 + 0.8, 2.6);
    ctx.strokeRect(-r - 0.3, headY - 4.8, r * 2 + 0.8, 2.6);
    ctx.restore();
  } else if (hat === 'bucket') {
    ctx.beginPath();
    ctx.arc(-0.3, headY - 2.5, r + 0.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-0.2, headY - 2.4, r + 4.2, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawScooter(ctx, dir, t) {
  ctx.save();
  ctx.scale(dir, 1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  // Deck
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(10, 1);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Stem & handlebar
  ctx.beginPath();
  ctx.moveTo(8.5, 1);
  ctx.lineTo(6.5, -21);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Wheels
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
  // Wheels
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(-10, -1, 5.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(10, -1, 5.8, 0, Math.PI * 2);
  ctx.stroke();
  // Frame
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

  // If high fly ball, also draw subtle target ring directly beneath (x, y)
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
