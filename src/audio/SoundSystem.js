/**
 * Sol Bloom Kickball — Web Audio Synthesizer & Custom Voice-Clip Hook System
 */

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.audioCache = new Map();
    this.decodedBuffers = new Map();
    this.activeVoiceSource = null;
    this.activeHtmlAudio = null;
    this.pendingVoiceTimeout = null;
    this.cricketsTimer = 0;
    this.congressmanMode = false;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  resumeIfSuspended() {
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopActiveVoice();
    return this.muted;
  }

  stopActiveVoice() {
    if (this.pendingVoiceTimeout) {
      clearTimeout(this.pendingVoiceTimeout);
      this.pendingVoiceTimeout = null;
    }
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch (_) {}
      this.activeVoiceSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch (_) {}
      this.activeHtmlAudio = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  /**
   * Plays Coach's synthesized voice sample (after a brief whistle delay if a whistle just blew),
   * falling back to browser SpeechSynthesis if a custom un-recorded key is ever triggered.
   */
  playCoachCall(key, voiceClips = {}, delayMs = 0, fallbackText = '') {
    if (this.muted) return false;
    this.unlock();
    this.stopActiveVoice();

    const trigger = () => {
      this.pendingVoiceTimeout = null;
      if (this.muted) return;
      const played = this.playVoiceClipIfConfigured(key, voiceClips, fallbackText);
      if (!played) {
        this._speakFallback(fallbackText);
      }
    };

    if (delayMs > 0) {
      this.pendingVoiceTimeout = setTimeout(trigger, delayMs);
    } else {
      trigger();
    }
    return true;
  }

  _speakFallback(fallbackText = '') {
    if (this.muted || !fallbackText || !window.speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(fallbackText);
      u.pitch = 0.85;
      u.rate = 1.05;
      u.volume = 0.95;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  /**
   * Plays a voice clip configured in `roster.js` (`COACH_CONFIG.voiceClips`),
   * preferring low-latency Web Audio buffer playback with HTMLAudioElement / SpeechSynthesis fallback.
   */
  playVoiceClipIfConfigured(key, voiceClips = {}, fallbackText = '') {
    if (this.muted || !voiceClips || !voiceClips[key]) return false;
    const url = voiceClips[key];

    if (this.ctx) {
      if (this.decodedBuffers.has(url)) {
        this._playDecodedVoiceBuffer(this.decodedBuffers.get(url));
        return true;
      }
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('404'))))
        .then((ab) => this.ctx.decodeAudioData(ab))
        .then((buf) => {
          this.decodedBuffers.set(url, buf);
          if (!this.muted) this._playDecodedVoiceBuffer(buf);
        })
        .catch(() => {
          this._playHtmlAudioFallback(url, fallbackText);
        });
      return true;
    }

    return this._playHtmlAudioFallback(url, fallbackText);
  }

  _playDecodedVoiceBuffer(buffer) {
    if (!this.ctx || !buffer) return;
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch (_) {}
    }
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    gain.gain.setValueAtTime(0.92, this.ctx.currentTime);
    src.connect(gain).connect(this.ctx.destination);
    src.onended = () => {
      if (this.activeVoiceSource === src) this.activeVoiceSource = null;
    };
    this.activeVoiceSource = src;
    src.start(0);
  }

  _playHtmlAudioFallback(url, fallbackText = '') {
    try {
      let audio = this.audioCache.get(url);
      if (!audio) {
        audio = new Audio(url);
        this.audioCache.set(url, audio);
      }
      audio.currentTime = 0;
      this.activeHtmlAudio = audio;
      audio.play().catch(() => {
        this._speakFallback(fallbackText);
      });
      return true;
    } catch (_) {
      this._speakFallback(fallbackText);
      return false;
    }
  }

  /**
   * Iconic hollow red rubber playground kickball PONG!
   */
  playKick(power = 0.75) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const p = Math.max(0.25, Math.min(1.2, power));

    // 1. Punchy foot-to-rubber thump
    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(165 * (0.85 + 0.25 * p), now);
    thump.frequency.exponentialRampToValueAtTime(62, now + 0.14);
    thumpGain.gain.setValueAtTime(0.36 * p, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thump.connect(thumpGain).connect(this.ctx.destination);
    thump.start(now);
    thump.stop(now + 0.16);

    // 2. Hollow rubber resonant ring ("PONG!")
    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'triangle';
    const baseRing = 455 + p * 65;
    ring.frequency.setValueAtTime(baseRing, now);
    ring.frequency.exponentialRampToValueAtTime(baseRing * 0.86, now + 0.24);
    ringGain.gain.setValueAtTime(0.22 * p, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    ring.connect(ringGain).connect(this.ctx.destination);
    ring.start(now);
    ring.stop(now + 0.26);
  }

  /**
   * Coach's metal pea-whistle ('short' | 'double' | 'long'),
   * or a wooden Congressional Gavel in 1893 Congressman Mode!
   */
  playWhistle(pattern = 'short') {
    if (this.muted) return;
    if (this.congressmanMode) {
      this.playGavel(pattern);
      return;
    }
    this.unlock();
    if (!this.ctx) return;

    const blasts = pattern === 'long'
      ? [[0, 0.58]]
      : pattern === 'double'
        ? [[0, 0.14], [0.19, 0.24]]
        : [[0, 0.20]];

    for (const [delay, dur] of blasts) {
      this._whistleBlast(this.ctx.currentTime + delay, dur);
    }
  }

  /**
   * Wooden Congressional Gavel strike ('short' = 1 tap, 'double' = 2 taps, 'long' = 3 rapid "ORDER!" strikes)
   */
  playGavel(pattern = 'short') {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const strikes = pattern === 'long'
      ? [0, 0.15, 0.30]
      : pattern === 'double'
        ? [0, 0.16]
        : [0];

    const now = this.ctx.currentTime;
    for (const delay of strikes) {
      const t = now + delay;
      // Resonant mahogany wood-block body
      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(340, t);
      body.frequency.exponentialRampToValueAtTime(125, t + 0.085);
      bodyGain.gain.setValueAtTime(0.32, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      body.connect(bodyGain).connect(this.ctx.destination);
      body.start(t);
      body.stop(t + 0.10);

      // Sharp woody knock transient
      const click = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(1180, t);
      click.frequency.exponentialRampToValueAtTime(420, t + 0.028);
      clickGain.gain.setValueAtTime(0.11, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      click.connect(clickGain).connect(this.ctx.destination);
      click.start(t);
      click.stop(t + 0.035);
    }
  }

  /**
   * Sol Bloom's iconic 1893 World's Fair tune: "The Streets of Cairo" (calliope/organ synth).
   * `full = false` plays the punchy 1-bar arcade hook; `full = true` plays the full 2-bar phrase.
   */
  playStreetsOfCairo(full = false) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    // Classic melody in C minor / Hijaz-inflected ragtime bounce:
    // Bar 1: C5 D5 Eb5 D5 C5 | Bar 2: C5 D5 Eb5 D5 C5 | Bar 3-4: Eb5 F5 G5 F5 Eb5 D5 C5
    const shortNotes = [
      [523.25, 0.00, 0.11], // C5
      [587.33, 0.11, 0.11], // D5
      [622.25, 0.22, 0.11], // Eb5
      [587.33, 0.33, 0.11], // D5
      [523.25, 0.44, 0.19], // C5
      [622.25, 0.65, 0.10], // Eb5
      [698.46, 0.75, 0.10], // F5
      [783.99, 0.85, 0.14], // G5
      [622.25, 1.00, 0.11], // Eb5
      [587.33, 1.11, 0.11], // D5
      [523.25, 1.22, 0.24]  // C5
    ];

    const fullNotes = [
      [523.25, 0.00, 0.12], // C5
      [587.33, 0.12, 0.12], // D5
      [622.25, 0.24, 0.12], // Eb5
      [587.33, 0.36, 0.12], // D5
      [523.25, 0.48, 0.22], // C5
      [523.25, 0.72, 0.12], // C5
      [587.33, 0.84, 0.12], // D5
      [622.25, 0.96, 0.12], // Eb5
      [587.33, 1.08, 0.12], // D5
      [523.25, 1.20, 0.22], // C5
      [622.25, 1.44, 0.12], // Eb5
      [698.46, 1.56, 0.12], // F5
      [783.99, 1.68, 0.18], // G5
      [698.46, 1.88, 0.11], // F5
      [622.25, 1.99, 0.12], // Eb5
      [587.33, 2.11, 0.12], // D5
      [523.25, 2.23, 0.34]  // C5
    ];

    const notes = full ? fullNotes : shortNotes;
    const now = this.ctx.currentTime;

    for (const [freq, offset, dur] of notes) {
      const t = now + offset;
      // Warm calliope reed (triangle + soft octave harmonic)
      const osc = this.ctx.createOscillator();
      const harm = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const hg = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      harm.type = 'sine';
      harm.frequency.setValueAtTime(freq * 2, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      hg.gain.setValueAtTime(0.001, t);
      hg.gain.linearRampToValueAtTime(0.038, t + 0.015);
      hg.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.9);

      osc.connect(g).connect(this.ctx.destination);
      harm.connect(hg).connect(this.ctx.destination);
      osc.start(t);
      harm.start(t);
      osc.stop(t + dur + 0.02);
      harm.stop(t + dur + 0.02);
    }
  }

  _whistleBlast(start, dur) {
    const carrier = this.ctx.createOscillator();
    const peaLfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const amp = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(2760, start);
    carrier.frequency.linearRampToValueAtTime(2840, start + dur * 0.25);
    carrier.frequency.linearRampToValueAtTime(2710, start + dur);

    // Cork pea rattle modulation (~42 Hz)
    peaLfo.type = 'sine';
    peaLfo.frequency.setValueAtTime(42, start);
    lfoGain.gain.setValueAtTime(145, start);
    peaLfo.connect(lfoGain).connect(carrier.frequency);

    amp.gain.setValueAtTime(0.001, start);
    amp.gain.linearRampToValueAtTime(0.14, start + 0.02);
    amp.gain.setValueAtTime(0.13, start + Math.max(0.03, dur - 0.04));
    amp.gain.exponentialRampToValueAtTime(0.001, start + dur);

    carrier.connect(amp).connect(this.ctx.destination);
    carrier.start(start);
    peaLfo.start(start);
    carrier.stop(start + dur + 0.02);
    peaLfo.stop(start + dur + 0.02);
  }

  playBounce(surface = 'turf', intensity = 0.5) {
    if (this.muted || intensity < 0.08) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const hard = surface === 'asphalt' || surface === 'track';
    osc.type = hard ? 'triangle' : 'sine';
    const freq = hard ? 340 : 230;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.09);
    gain.gain.setValueAtTime(Math.min(0.22, 0.18 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playFenceClang() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freqs = [620, 945, 1380];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.24);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }
  }

  playPeg() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playCatch() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.08);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playSwish() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    // White-noise net swish + joyful playground home-run triad!
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.22;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.22, now);
    noise.connect(filter).connect(ng).connect(this.ctx.destination);
    noise.start(now);

    this.playFanfare();
  }

  playFanfare() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  updateEveningCrickets(dt, isDark) {
    if (this.muted || !isDark || !this.ctx || this.ctx.state !== 'running') return;
    this.cricketsTimer -= dt;
    if (this.cricketsTimer <= 0) {
      this.cricketsTimer = 2.8 + Math.random() * 3.5;
      const now = this.ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const t = now + i * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(4150, t);
        g.gain.setValueAtTime(0.014, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.038);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.042);
      }
    }
  }
}
