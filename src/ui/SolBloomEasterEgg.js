/**
 * Sol Bloom Kickball — Sol Bloom Easter Egg System
 *
 * Combines:
 * 1. Arcade "Toasty!" Portrait Pop-In (with synthesized 1893 "Streets of Cairo" riff & quips)
 * 3. World-space NYC Parks Historical Plaque on the bottom sidewalk fence (clickable -> Bio Modal)
 * 5. Secret "1893 Showman / Congressman Mode" (sepia newsreel grade, gavel bangs & Congress puns)
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../world/PlaygroundMap.js';

const STORAGE_KEY_1893 = 'sol_bloom_1893_mode_v1';

const CAMEO_QUIPS = [
  'SPLENDID!!',
  'BULLY KICK!!',
  'THAT\'S SHOWMANSHIP!!',
  'ORDER IN THE PLAYGROUND!!',
  'THE MUSIC MAN APPROVES!!',
  'CALL IT THE MIDWAY PLAISANCE!!',
  'HEAR, HEAR!!'
];

// Mounted at eye-level on the chain-link fence panel just west of the Open Sidewalk Gate
// (top rail y≈862, bottom rail y≈944), naturally off-screen during zoomed-in pitch/kick duels!
export const SOL_PLAQUE_RECT = {
  x: 526,
  y: 878,
  w: 50,
  h: 30
};

export class SolBloomEasterEgg {
  constructor({ sound = null } = {}) {
    this.sound = sound;
    this.congressmanMode = false;
    try {
      this.congressmanMode = window.localStorage.getItem(STORAGE_KEY_1893) === '1';
    } catch (_) {}

    if (this.sound) {
      this.sound.congressmanMode = this.congressmanMode;
    }

    // Load Sol Bloom's 1923 public-domain Wikipedia portrait
    this.portraitImg = new Image();
    this.portraitLoaded = false;
    this.portraitImg.onload = () => {
      this.portraitLoaded = this.portraitImg.naturalWidth > 0;
    };
    this.portraitImg.src = 'assets/sol-bloom.jpg';

    // Active "Toasty!" pop-in cameo state
    this.cameo = null; // { quip, elapsed, duration }
    this.cameoCooldown = 0;
    this.lastQuipIdx = -1;
    this.landslideAnnouncedForTeam = null;
  }

  resetMatchTracking() {
    this.landslideAnnouncedForTeam = null;
  }

  setCongressmanMode(enabled, banners = null, { announce = true } = {}) {
    this.congressmanMode = !!enabled;
    if (this.sound) {
      this.sound.congressmanMode = this.congressmanMode;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_1893, this.congressmanMode ? '1' : '0');
    } catch (_) {}

    if (announce) {
      if (this.congressmanMode) {
        if (this.sound) this.sound.playGavel('double');
        this.triggerCameo('1893 SHOWMAN MODE!!', { playRiff: true, force: true });
        if (banners) {
          banners.showBanner(
            '🏛️ 1893 CONGRESSMAN MODE!',
            'Sepia newsreel tint, gavel calls & Midway Plaisance flair unlocked!',
            'homeRun',
            3.0
          );
        }
      } else {
        if (this.sound) this.sound.playWhistle('short');
        this.triggerCameo('BACK TO MODERN UWS!', { playRiff: false, force: true });
        if (banners) {
          banners.showBanner(
            'MODERN PLAYGROUND MODE',
            'Back to full-color Upper West Side kickball!',
            'info',
            2.2
          );
        }
      }
    }
    return this.congressmanMode;
  }

  toggleCongressmanMode(banners = null) {
    return this.setCongressmanMode(!this.congressmanMode, banners, { announce: true });
  }

  /**
   * Triggers the classic arcade "Toasty!" corner pop-in with Sol Bloom's portrait & 1893 melody.
   */
  triggerCameo(quipOverride = null, { playRiff = true, force = false } = {}) {
    if (!force && this.cameoCooldown > 0) return false;

    let quip = quipOverride;
    if (!quip) {
      let idx = Math.floor(Math.random() * CAMEO_QUIPS.length);
      if (idx === this.lastQuipIdx) idx = (idx + 1) % CAMEO_QUIPS.length;
      this.lastQuipIdx = idx;
      quip = CAMEO_QUIPS[idx];
    }

    this.cameo = {
      quip,
      elapsed: 0,
      duration: 2.85
    };
    this.cameoCooldown = 3.2;

    if (playRiff && this.sound) {
      this.sound.playStreetsOfCairo(false);
    }
    return true;
  }

  update(dt) {
    if (this.cameoCooldown > 0) {
      this.cameoCooldown = Math.max(0, this.cameoCooldown - dt);
    }
    if (this.cameo) {
      this.cameo.elapsed += dt;
      if (this.cameo.elapsed >= this.cameo.duration) {
        this.cameo = null;
      }
    }
  }

  hitTestPlaque(wx, wy) {
    const pad = 16;
    return (
      wx >= SOL_PLAQUE_RECT.x - pad &&
      wx <= SOL_PLAQUE_RECT.x + SOL_PLAQUE_RECT.w + pad &&
      wy >= SOL_PLAQUE_RECT.y - pad &&
      wy <= SOL_PLAQUE_RECT.y + SOL_PLAQUE_RECT.h + pad
    );
  }

  /**
   * Draws the iconic NYC Parks green-and-gold historical plaque mounted flush on the bottom chain-link fence.
   * Matches the 1-point perspective lean of the fence posts west of the open gate; muted during live play,
   * crisp with a gentle shimmer on Water Breaks.
   */
  renderWorldPlaque(ctx, animTime = 0, { isWaterBreak = false, isLivePlay = false } = {}) {
    const { x, y, w, h } = SOL_PLAQUE_RECT;
    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const hw = w * 0.5;
    const hh = h * 0.5;

    ctx.save();
    ctx.globalAlpha = isWaterBreak ? 1.0 : (isLivePlay ? 0.62 : 0.86);

    // Match the 1-point perspective lean of the chain-link fence posts at x≈550 (top leans slightly left)
    ctx.translate(cx, cy);
    ctx.transform(1, 0, 0.11, 1, 0, 0);

    // Subtle cast shadow onto the chain-link mesh behind the sign
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.roundRect(-hw + 1.8, -hh + 2.2, w, h, 3);
    ctx.fill();

    // NYC Parks deep green sign body
    ctx.fillStyle = isLivePlay ? '#1b4332' : '#14532d';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, w, h, 3);
    ctx.fill();

    // Gold outer & inner trim (weathered during live play, bright on Water Breaks)
    ctx.strokeStyle = isWaterBreak ? '#facc15' : (isLivePlay ? '#a89652' : '#d4b445');
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = isWaterBreak ? 'rgba(254, 240, 138, 0.5)' : 'rgba(254, 240, 138, 0.25)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.roundRect(-hw + 2.3, -hh + 2.3, w - 4.6, h - 4.6, 1.8);
    ctx.stroke();

    // Four tiny steel fence-wire fasteners in the corners so it reads as bolted to the chain-link
    ctx.fillStyle = '#cbd5e1';
    for (const [bx, by] of [[-hw + 4, -hh + 4], [hw - 4, -hh + 4], [-hw + 4, hh - 4], [hw - 4, hh - 4]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny NYC Parks leaf / crest dot at top center
    ctx.fillStyle = isWaterBreak ? '#fde047' : '#cbb45c';
    ctx.beginPath();
    ctx.arc(0, -hh + 6.5, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Plaque lettering
    ctx.fillStyle = isWaterBreak ? '#fef9c3' : '#e5e0c8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 6.2px system-ui, -apple-system, sans-serif';
    ctx.fillText('SOL BLOOM', 0, -0.5);
    ctx.font = '700 4.6px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isWaterBreak ? '#fde68a' : '#d4c68c';
    ctx.fillText('PLAYGROUND', 0, 6.2);

    // Gentle gold shimmer ONLY during Water Breaks so it draws curious eyes when paused
    if (isWaterBreak) {
      const shimmerCycle = (animTime * 0.45) % 4.0;
      if (shimmerCycle < 0.85) {
        const u = shimmerCycle / 0.85;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, w, h, 3);
        ctx.clip();
        const sx = -hw - 14 + u * (w + 28);
        const grad = ctx.createLinearGradient(sx - 8, -hh, sx + 8, hh);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
        grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.45)');
        grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-hw, -hh, w, h);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /**
   * Draws the screen-space "Toasty!" Sol Bloom portrait pop-in in the bottom-right corner
   * plus a subtle 1893 sepia badge in the bottom-left when Congressman Mode is active.
   */
  renderScreenOverlay(ctx, isTitle = false) {
    if (this.congressmanMode && !isTitle) {
      this._renderCongressmanBadge(ctx);
    }
    if (this.cameo) {
      this._renderCameoPopIn(ctx);
    }
  }

  _renderCongressmanBadge(ctx) {
    ctx.save();
    const x = 18;
    const y = LOGICAL_HEIGHT - 44;
    const w = 212;
    const h = 30;
    ctx.fillStyle = 'rgba(41, 28, 16, 0.78)';
    ctx.strokeStyle = 'rgba(245, 208, 128, 0.82)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = '800 13px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏛️ 1893 CONGRESSMAN MODE', x + w * 0.5, y + h * 0.5 + 0.5);
    ctx.restore();
  }

  _renderCameoPopIn(ctx) {
    const { quip, elapsed, duration } = this.cameo;
    const enterDur = 0.24;
    const exitDur = 0.28;

    let slideT = 1;
    if (elapsed < enterDur) {
      const u = elapsed / enterDur;
      // Snappy arcade spring overshoot
      slideT = 1 - Math.pow(1 - u, 3) * Math.cos(u * Math.PI * 0.75);
    } else if (elapsed > duration - exitDur) {
      const u = Math.max(0, (duration - elapsed) / exitDur);
      slideT = u * u;
    }

    const baseX = LOGICAL_WIDTH - 118 + (1 - slideT) * 260;
    const baseY = LOGICAL_HEIGHT - 122 + (1 - slideT) * 185;
    const bob = Math.sin(elapsed * 9) * 3;

    ctx.save();

    // 1. Speech bubble to the upper-left of the portrait
    if (slideT > 0.45) {
      const bubbleAlpha = Math.min(1, (slideT - 0.45) / 0.35);
      ctx.save();
      ctx.globalAlpha = bubbleAlpha;
      ctx.font = '900 22px "Trebuchet MS", Impact, system-ui, sans-serif';
      const tw = ctx.measureText(quip).width;
      const bw = Math.max(190, tw + 38);
      const bh = 52;
      const bx = baseX - 118 - bw * 0.5;
      const by = baseY - 68 + bob * 0.5;

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5 + 4, by - bh * 0.5 + 5, bw, bh, 14);
      ctx.fill();

      // Warm vintage parchment bubble
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 14);
      ctx.fill();
      ctx.stroke();

      // Pointer tail toward Sol
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.5 - 2, by + 2);
      ctx.lineTo(bx + bw * 0.5 + 22, by + 16);
      ctx.lineTo(bx + bw * 0.5 - 4, by + 17);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.stroke();

      // Music note flourish + quip text
      ctx.fillStyle = '#451a03';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(quip, bx, by + 1);

      ctx.font = '700 11px "Georgia", serif';
      ctx.fillStyle = '#92400e';
      ctx.fillText('— REP. SOL BLOOM ♪', bx, by + 18);
      ctx.restore();
    }

    // 2. Jaunty tilted sepia medallion portrait
    ctx.translate(baseX, baseY + bob);
    ctx.rotate(-0.15);

    const rx = 82;
    const ry = 102;

    // Drop shadow
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.beginPath();
    ctx.ellipse(7, 9, rx + 7, ry + 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clipped oval portrait
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#d6c3a5';
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

    if (this.portraitLoaded) {
      // Frame Sol's head & pince-nez cleanly inside the oval
      ctx.filter = 'sepia(0.58) contrast(1.08)';
      ctx.drawImage(this.portraitImg, -rx * 1.06, -ry * 1.02, rx * 2.12, ry * 2.22);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = '#451a03';
      ctx.font = '900 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SB', 0, 0);
    }

    // Subtle vintage radial edge shading inside oval
    const innerVig = ctx.createRadialGradient(0, -10, rx * 0.45, 0, 0, ry * 1.05);
    innerVig.addColorStop(0, 'rgba(0,0,0,0)');
    innerVig.addColorStop(1, 'rgba(41, 24, 10, 0.42)');
    ctx.fillStyle = innerVig;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

    // Signature pince-nez twinkle glint!
    const glintPhase = (elapsed - 0.32) * 3.8;
    if (glintPhase > 0 && glintPhase < 1.0) {
      const gAlpha = Math.sin(glintPhase * Math.PI);
      ctx.save();
      ctx.translate(14, -22);
      ctx.globalAlpha = gAlpha * 0.95;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.6;
      const r = 12 * gAlpha;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Ornate gold & dark-bronze vintage frame
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 2, ry + 2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 1, ry - 1, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
