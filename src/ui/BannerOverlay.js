/**
 * Sol Bloom Kickball — Event Splash Graphics & Coach Speech Bubbles
 *
 * Renders nostalgic playground comic-style banners ("LAST LICKS!", "WATER BREAK!",
 * "IT'S GETTING DARK!", "STREETLIGHTS ARE ON!", "CAROM CATCH!", "NOTHING BUT NET!", etc.)
 * and Coach's crisp world-space speech bubble.
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../world/PlaygroundMap.js';

const BANNER_THEMES = {
  lastLicks: { bg1: '#f97316', bg2: '#dc2626', border: '#fde047', text: '#ffffff', badge: 'FINAL CHANCE AT BAT!' },
  waterBreak: { bg1: '#0284c7', bg2: '#0369a1', border: '#7dd3fc', text: '#ffffff', badge: 'EVERYBODY HIT THE BENCHES!' },
  gettingDark: { bg1: '#4f46e5', bg2: '#312e81', border: '#fbbf24', text: '#fef9c3', badge: '2 OUTS PER SIDE NOW!' },
  streetlights: { bg1: '#1e1b4b', bg2: '#0f172a', border: '#fde047', text: '#fde047', badge: 'GAME ENDS AFTER THIS INNING!' },
  homeRun: { bg1: '#eab308', bg2: '#ca8a04', border: '#ffffff', text: '#1e1b4b', badge: 'AUTOMATIC HOME RUN!' },
  swishHR: { bg1: '#ec4899', bg2: '#7c3aed', border: '#fde047', text: '#ffffff', badge: 'BASKETBALL HOOP BONUS HR!' },
  carom: { bg1: '#10b981', bg2: '#047857', border: '#fef08a', text: '#ffffff', badge: 'SOL BLOOM CAROM RULE!' },
  overthrow: { bg1: '#f59e0b', bg2: '#ea580c', border: '#fef08a', text: '#ffffff', badge: 'SOL BLOOM OVERTHROW RULE!' },
  newKid: { bg1: '#14b8a6', bg2: '#0f766e', border: '#ffffff', text: '#ffffff', badge: 'JOINING THE SMALLER TEAM!' },
  goingHome: { bg1: '#6366f1', bg2: '#4338ca', border: '#fbcfe8', text: '#ffffff', badge: 'CALLED HOME AT THE GATE!' },
  upToKick: { bg1: '#ea580c', bg2: '#c2410c', border: '#fde047', text: '#ffffff', badge: 'SWITCH SIDES • OFFENSE' },
  takeTheField: { bg1: '#0284c7', bg2: '#0369a1', border: '#bae6fd', text: '#ffffff', badge: 'SWITCH SIDES • DEFENSE' },
  info: { bg1: '#1e293b', bg2: '#0f172a', border: '#38bdf8', text: '#f8fafc', badge: 'SOL BLOOM KICKBALL' }
};

export class BannerOverlay {
  constructor() {
    this.activeBanner = null;
    this.queue = [];
    this.coachBubble = null; // { text, timer, maxTimer }
  }

  showBanner(title, subtitle = '', themeKey = 'info', duration = 2.3) {
    const item = {
      title,
      subtitle,
      themeKey,
      theme: BANNER_THEMES[themeKey] || BANNER_THEMES.info,
      duration,
      elapsed: 0
    };
    if (!this.activeBanner || themeKey === 'waterBreak' || themeKey === 'lastLicks' || themeKey === 'swishHR' || themeKey === 'overthrow') {
      this.activeBanner = item;
    } else {
      this.queue.push(item);
    }
  }

  showCoachBubble(text, duration = 2.4) {
    this.coachBubble = { text, timer: duration, maxTimer: duration };
  }

  update(dt) {
    if (this.coachBubble) {
      this.coachBubble.timer -= dt;
      if (this.coachBubble.timer <= 0) this.coachBubble = null;
    }

    if (this.activeBanner) {
      this.activeBanner.elapsed += dt;
      if (this.activeBanner.elapsed >= this.activeBanner.duration) {
        this.activeBanner = this.queue.shift() || null;
      }
    }
  }

  /**
   * Draw Coach's speech bubble in world coordinates right above Coach!
   */
  renderCoachBubble(ctx, coachX, coachY, viewportBounds = null) {
    if (!this.coachBubble) return;
    const { text, timer } = this.coachBubble;
    const alpha = Math.min(1, timer * 4);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    const textW = ctx.measureText(text).width;
    const boxW = Math.max(140, textW + 32);
    const boxH = 38;
    const minX = (viewportBounds ? viewportBounds.left : 0) + boxW * 0.5 + 16;
    const maxX = (viewportBounds ? viewportBounds.right : LOGICAL_WIDTH) - boxW * 0.5 - 16;
    const minY = (viewportBounds ? viewportBounds.top : 0) + boxH * 0.5 + 14;
    const maxY = (viewportBounds ? viewportBounds.bottom : LOGICAL_HEIGHT) - boxH * 0.5 - 14;
    const bx = Math.min(maxX, Math.max(minX, coachX - 24));
    const by = Math.min(maxY, Math.max(minY, coachY - 108));

    ctx.translate(bx, by);
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 10);
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    // Pointer triangle pointing down toward Coach
    const tipX = Math.max(-boxW * 0.35, Math.min(boxW * 0.35, coachX - bx));
    ctx.beginPath();
    ctx.moveTo(tipX - 6, boxH / 2 - 1);
    ctx.lineTo(tipX + 2, boxH / 2 + 9);
    ctx.lineTo(tipX + 8, boxH / 2 - 1);
    ctx.closePath();
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 1);
    ctx.restore();
  }

  /**
   * Draw screen-space animated splash banner (e.g. "LAST LICKS!", "WATER BREAK!", "STREETLIGHTS!")
   */
  renderScreenBanner(ctx, persistentWaterBreak = false) {
    const b = persistentWaterBreak
      ? {
          title: 'WATER BREAK!!',
          subtitle: 'Players at the benches grabbing water & snacks — Press Resume / P / Start to play on!',
          theme: BANNER_THEMES.waterBreak,
          elapsed: 0.35,
          duration: 999
        }
      : this.activeBanner;

    if (!b) return;

    const { title, subtitle, theme, elapsed, duration } = b;
    let popScale = 1;
    let alpha = 1;
    if (elapsed < 0.16) {
      const u = elapsed / 0.16;
      popScale = 0.88 + 0.16 * Math.sin(u * Math.PI * 0.65);
      alpha = 0.92 + 0.08 * u;
    } else if (!persistentWaterBreak && elapsed > duration - 0.25) {
      alpha = Math.max(0, (duration - elapsed) / 0.25);
    }

    const isWaterBreakBanner = persistentWaterBreak || b.themeKey === 'waterBreak';

    ctx.save();
    ctx.globalAlpha = alpha;
    // Place Water Break banners in the outfield just above the diamond so the north benches, parents, strollers, and Sammy stay completely unobstructed!
    ctx.translate(LOGICAL_WIDTH * 0.5, isWaterBreakBanner ? 350 : 178);
    ctx.scale(popScale, popScale);

    ctx.font = '900 46px "Trebuchet MS", Impact, system-ui, sans-serif';
    const titleW = ctx.measureText(title).width;
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    const subW = subtitle ? ctx.measureText(subtitle).width : 0;

    const w = Math.max(460, titleW + 96, subW + 86);
    const h = subtitle ? 122 : 96;

    // Comic drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 7, -h / 2 + 8, w, h, 18);
    ctx.fill();

    // Vibrant gradient card
    const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 18);
    ctx.fill();

    ctx.lineWidth = 4.5;
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    // Top mini-badge pill
    if (theme.badge) {
      ctx.font = '800 15px system-ui, sans-serif';
      const bw = ctx.measureText(theme.badge).width + 28;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -h / 2 - 15, bw, 27, 13);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = theme.border;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(theme.badge, 0, -h / 2 - 1.5);
    }

    // Main comic title
    ctx.font = '900 45px "Trebuchet MS", Impact, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    const titleY = subtitle ? -13 : 2;
    ctx.strokeText(title, 0, titleY);
    ctx.fillStyle = theme.text;
    ctx.fillText(title, 0, titleY);

    if (subtitle) {
      ctx.font = '700 20px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(subtitle, 0, 30);
    }

    ctx.restore();
  }
}
