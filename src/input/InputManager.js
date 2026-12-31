/**
 * Sol Bloom Kickball — Unified Cross-Platform Input Manager
 *
 * Bridges Touchscreen (Virtual Stick + Action Buttons + Direct Canvas Base/Runner Taps),
 * Handheld Gaming Consoles (HTML5 Gamepad API), and Laptop (Keyboard + Mouse).
 */

export class InputManager {
  constructor(canvas, logicalWidth = 1920, logicalHeight = 1080) {
    this.canvas = canvas;
    this.logicalWidth = logicalWidth;
    this.logicalHeight = logicalHeight;

    this.keys = new Set();
    this.prevA = false;
    this.prevB = false;
    this.prevX = false;
    this.prevPause = false;
    this.prevAdv = false;
    this.prevRet = false;
    this.prevReadyKey = false;

    // Touch virtual controls state
    this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.showTouchControls = this.isTouchDevice;
    this.touchStick = { active: false, id: null, startX: 0, startY: 0, dx: 0, dy: 0 };
    this.touchButtons = { a: false, b: false, cancelA: false, adv: false, ret: false, pitchNext: false };

    // Canvas pointer / tap / slingshot drag state (in normalized 0..1 coordinates)
    this.pointer = { x: 960, y: 540, down: false, justTapped: false, rightDown: false, movedRecently: false };
    this._pendingTap = null;
    this._pendingDigitPitch = null;
    this._pendingUnlockCallback = null;

    // Unified Mouse + Touch canvas drag state for Slingshot Pitching & Kicking!
    this._drag = {
      active: false,
      pointerId: null,
      pointerType: null,
      startNorm: { x: 0.5, y: 0.5 },
      currNorm: { x: 0.5, y: 0.5 },
      justStarted: false,
      justReleased: false,
      canceled: false
    };

    this.activeInputDevice = this.isTouchDevice ? 'touch' : 'keyboard';

    // Frame snapshot consumed by gameplay systems
    this.frame = this._emptyFrame();

    this._bindEvents();
  }

  onFirstInteraction(cb) {
    this._pendingUnlockCallback = cb;
  }

  _notifyInteraction(device) {
    if (device) this.activeInputDevice = device;
    if (device === 'touch') this.showTouchControls = true;
    if (this._pendingUnlockCallback) {
      this._pendingUnlockCallback();
    }
  }

  _emptyFrame() {
    return {
      moveX: 0,
      moveY: 0,
      isDownA: false,
      justPressedA: false,
      justReleasedA: false,
      canceledA: false,
      isDownB: false,
      justPressedB: false,
      justPressedPitchCycle: false,
      directPitchIndex: null,
      justPressedPause: false,
      justPressedAdvance: false,
      justPressedRetreat: false,
      justPressedReady: false,
      canvasTap: null, // { screenNormX, screenNormY }
      drag: {
        active: false,
        justStarted: false,
        justReleased: false,
        canceled: false,
        startNorm: { x: 0.5, y: 0.5 },
        currNorm: { x: 0.5, y: 0.5 }
      },
      device: this.activeInputDevice
    };
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        // Don't hijack typing if user is inside an input element
        if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
          return;
        }
        e.preventDefault();
      }
      this._notifyInteraction('keyboard');
      this.keys.add(e.code);

      if (e.code === 'Digit1') this._pendingDigitPitch = 0;
      if (e.code === 'Digit2') this._pendingDigitPitch = 1;
      if (e.code === 'Digit3') this._pendingDigitPitch = 2;
      if (e.code === 'Digit4') this._pendingDigitPitch = 3;
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.down = false;
      this.pointer.rightDown = false;
      if (this._drag.active) {
        this._drag.active = false;
        this._drag.canceled = true;
        this._drag.pointerId = null;
      }
    });

    // Canvas mouse / touch tap & slingshot drag events
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        this._notifyInteraction('touch');
      } else {
        this._notifyInteraction('keyboard');
      }
      const norm = this._clientToNorm(e.clientX, e.clientY);
      if (e.button === 2) {
        this.pointer.rightDown = true;
        if (this._drag.active) {
          this._drag.active = false;
          this._drag.canceled = true;
          this._drag.pointerId = null;
        }
      } else {
        if (e.pointerType !== 'touch') {
          this.pointer.down = true;
        }
        this._pendingTap = norm;

        // Begin canvas slingshot drag!
        if (!this._drag.active) {
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
          this._drag.active = true;
          this._drag.pointerId = e.pointerId;
          this._drag.pointerType = e.pointerType;
          this._drag.startNorm = { x: norm.x, y: norm.y };
          this._drag.currNorm = { x: norm.x, y: norm.y };
          this._drag.justStarted = true;
          this._drag.justReleased = false;
          this._drag.canceled = false;
        }
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) {
        this.pointer.rightDown = false;
      } else {
        this.pointer.down = false;
        if (this._drag.active && e.pointerId === this._drag.pointerId) {
          const norm = this._clientToNorm(e.clientX, e.clientY);
          this._drag.currNorm = { x: norm.x, y: norm.y };
          this._drag.active = false;
          this._drag.pointerId = null;
          this._drag.justReleased = true;
        }
      }
    });

    window.addEventListener('pointercancel', (e) => {
      if (this._drag.active && e.pointerId === this._drag.pointerId) {
        this._drag.active = false;
        this._drag.pointerId = null;
        this._drag.canceled = true;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const norm = this._clientToNorm(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') {
        this.pointer.x = norm.x * this.logicalWidth;
        this.pointer.y = norm.y * this.logicalHeight;
        this.pointer.movedRecently = true;
      }
      if (this._drag.active && e.pointerId === this._drag.pointerId) {
        this._drag.currNorm = { x: norm.x, y: norm.y };
      }
    });

    window.addEventListener('gamepadconnected', () => {
      this._notifyInteraction('gamepad');
    });
  }

  /**
   * Binds DOM touch HUD elements (virtual thumbstick, A/B buttons, Run/Back pills).
   */
  bindTouchHUD({ stickZone, stickKnob, btnA, btnB, btnRun, btnBack, btnPitch }) {
    if (stickZone && stickKnob) {
      const maxR = 44;
      stickZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._notifyInteraction('touch');
        stickZone.setPointerCapture(e.pointerId);
        const rect = stickZone.getBoundingClientRect();
        this.touchStick.active = true;
        this.touchStick.id = e.pointerId;
        this.touchStick.startX = rect.left + rect.width / 2;
        this.touchStick.startY = rect.top + rect.height / 2;
        this._updateStick(e.clientX, e.clientY, maxR, stickKnob);
      });

      stickZone.addEventListener('pointermove', (e) => {
        if (!this.touchStick.active || e.pointerId !== this.touchStick.id) return;
        this._updateStick(e.clientX, e.clientY, maxR, stickKnob);
      });

      const endStick = (e) => {
        if (!this.touchStick.active || e.pointerId !== this.touchStick.id) return;
        this.touchStick.active = false;
        this.touchStick.dx = 0;
        this.touchStick.dy = 0;
        stickKnob.style.transform = 'translate(-50%, -50%)';
      };
      stickZone.addEventListener('pointerup', endStick);
      stickZone.addEventListener('pointercancel', endStick);
    }

    const bindHoldBtn = (el, key, allowSlideOffCancel = false) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._notifyInteraction('touch');
        el.setPointerCapture(e.pointerId);
        this.touchButtons[key] = true;
        el.classList.add('pressed');
      });
      if (allowSlideOffCancel) {
        el.addEventListener('pointermove', (e) => {
          if (!this.touchButtons[key]) return;
          const rect = el.getBoundingClientRect();
          const out = e.clientX < rect.left - 24 || e.clientX > rect.right + 24 ||
                      e.clientY < rect.top - 24 || e.clientY > rect.bottom + 24;
          if (out) {
            // Sliding thumb off Kick button cancels kick cleanly!
            this.touchButtons.cancelA = true;
            this.touchButtons[key] = false;
            el.classList.remove('pressed');
          }
        });
      }
      const release = (e) => {
        e.preventDefault();
        this.touchButtons[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
    };

    bindHoldBtn(btnA, 'a', true);
    bindHoldBtn(btnB, 'b', false);
    bindHoldBtn(btnRun, 'adv', false);
    bindHoldBtn(btnBack, 'ret', false);
    bindHoldBtn(btnPitch, 'pitchNext', false);
  }

  _updateStick(clientX, clientY, maxR, knob) {
    let dx = clientX - this.touchStick.startX;
    let dy = clientY - this.touchStick.startY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.touchStick.dx = dx / maxR;
    this.touchStick.dy = dy / maxR;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  _clientToNorm(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)))
    };
  }

  /**
   * Poll keyboard, mouse, touch HUD, and connected gamepads once per frame.
   */
  poll() {
    let mx = 0;
    let my = 0;

    // 1. Keyboard directional
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

    let downA = this.keys.has('Space') || this.keys.has('Enter') || this.pointer.down || this.touchButtons.a;
    let downReadyKey = this.keys.has('Space') || this.keys.has('Enter') || this.keys.has('KeyR') || this.touchButtons.a;
    let downB = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyF') || this.pointer.rightDown || this.touchButtons.b;
    let downPitchCycle = this.keys.has('Tab') || this.keys.has('KeyR') || this.touchButtons.pitchNext;
    let downPause = this.keys.has('Escape') || this.keys.has('KeyP');
    let downAdv = this.keys.has('KeyE') || this.touchButtons.adv;
    let downRet = this.keys.has('KeyQ') || this.touchButtons.ret;

    // 2. Touch virtual stick
    if (this.touchStick.active) {
      mx += this.touchStick.dx;
      my += this.touchStick.dy;
    }

    // 3. Gamepad API (handheld consoles & controllers)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp || !gp.connected) continue;
      const deadzone = 0.18;
      const gx = Math.abs(gp.axes[0] || 0) > deadzone ? gp.axes[0] : 0;
      const gy = Math.abs(gp.axes[1] || 0) > deadzone ? gp.axes[1] : 0;
      const dpadX = (gp.buttons[15]?.pressed ? 1 : 0) - (gp.buttons[14]?.pressed ? 1 : 0);
      const dpadY = (gp.buttons[13]?.pressed ? 1 : 0) - (gp.buttons[12]?.pressed ? 1 : 0);

      if (gx !== 0 || gy !== 0 || dpadX !== 0 || dpadY !== 0) {
        this.activeInputDevice = 'gamepad';
        mx += gx + dpadX;
        my += gy + dpadY;
      }

      if (gp.buttons[0]?.pressed) { downA = true; downReadyKey = true; this.activeInputDevice = 'gamepad'; }
      if (gp.buttons[1]?.pressed) { downB = true; this.activeInputDevice = 'gamepad'; }
      if (gp.buttons[2]?.pressed || gp.buttons[3]?.pressed) { downPitchCycle = true; this.activeInputDevice = 'gamepad'; }
      if (gp.buttons[4]?.pressed) { downRet = true; this.activeInputDevice = 'gamepad'; } // L1
      if (gp.buttons[5]?.pressed) { downAdv = true; this.activeInputDevice = 'gamepad'; } // R1
      if (gp.buttons[9]?.pressed) { downPause = true; this.activeInputDevice = 'gamepad'; } // Start
      break;
    }

    // Clamp movement vector magnitude to 1
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    let canceledA = false;
    if (this.touchButtons.cancelA) {
      canceledA = true;
      this.touchButtons.cancelA = false;
    }

    const dragSnapshot = {
      active: this._drag.active,
      justStarted: this._drag.justStarted,
      justReleased: this._drag.justReleased,
      canceled: this._drag.canceled,
      startNorm: { x: this._drag.startNorm.x, y: this._drag.startNorm.y },
      currNorm: { x: this._drag.currNorm.x, y: this._drag.currNorm.y }
    };

    this.frame = {
      moveX: mx,
      moveY: my,
      isDownA: downA,
      justPressedA: downA && !this.prevA,
      justReleasedA: !downA && this.prevA && !canceledA,
      canceledA,
      isDownB: downB,
      justPressedB: downB && !this.prevB,
      justPressedPitchCycle: downPitchCycle && !this.prevX,
      directPitchIndex: this._pendingDigitPitch,
      justPressedPause: downPause && !this.prevPause,
      justPressedAdvance: downAdv && !this.prevAdv,
      justPressedRetreat: downRet && !this.prevRet,
      justPressedReady: downReadyKey && !this.prevReadyKey,
      canvasTap: this._pendingTap,
      drag: dragSnapshot,
      device: this.activeInputDevice
    };

    this.prevA = downA;
    this.prevB = downB;
    this.prevX = downPitchCycle;
    this.prevPause = downPause;
    this.prevAdv = downAdv;
    this.prevRet = downRet;
    this.prevReadyKey = downReadyKey;
    this._pendingTap = null;
    this._pendingDigitPitch = null;
    this._drag.justStarted = false;
    this._drag.justReleased = false;
    this._drag.canceled = false;

    return this.frame;
  }

  /**
   * Subtle controller vibration on handheld consoles / gamepads!
   */
  rumble(durationMs = 90, strong = 0.35, weak = 0.2) {
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const gp of pads) {
        if (gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
          gp.vibrationActuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: durationMs,
            weakMagnitude: weak,
            strongMagnitude: strong
          }).catch(() => {});
          break;
        }
      }
    } catch (_) {}
  }
}
