// Studio-quality procedural Web Audio soundscape + soft tactile SFX engine.
// Muted by default until the user toggles SOUND: ON.

const ERA_SCALES = {
  opening: {
    chord: [261.63, 329.63, 392.0, 493.88], // Cmaj7
    arp: [523.25, 659.25, 783.99, 987.77],
    wave: 'triangle',
    cutoff: 1100,
    tempoMs: 1400,
    padGain: 0.045
  },
  beginning: {
    chord: [146.83, 220.0, 293.66, 349.23], // Dm7 warm lab
    arp: [587.33, 880.0, 1046.5],
    wave: 'sine',
    cutoff: 720,
    tempoMs: 2100,
    padGain: 0.05
  },
  arcade: {
    chord: [130.81, 196.0, 246.94, 329.63], // Cmaj7 synthwave
    arp: [392.0, 493.88, 587.33, 783.99],
    wave: 'triangle',
    cutoff: 950,
    tempoMs: 1150,
    padGain: 0.048
  },
  'pixel-era': {
    chord: [174.61, 261.63, 329.63, 440.0], // Fmaj7
    arp: [523.25, 659.25, 783.99, 1046.5],
    wave: 'triangle',
    cutoff: 1250,
    tempoMs: 950,
    padGain: 0.045
  },
  '3d-revolution': {
    chord: [146.83, 220.0, 261.63, 329.63], // Dm9
    arp: [440.0, 523.25, 659.25, 880.0],
    wave: 'sine',
    cutoff: 900,
    tempoMs: 1500,
    padGain: 0.055
  },
  'online-era': {
    chord: [164.81, 246.94, 293.66, 369.99], // Em9
    arp: [493.88, 587.33, 739.99, 987.77],
    wave: 'sine',
    cutoff: 1300,
    tempoMs: 1300,
    padGain: 0.052
  },
  'modern-era': {
    chord: [110.0, 164.81, 220.0, 277.18], // Aadd9 cinematic
    arp: [440.0, 554.37, 659.25, 880.0],
    wave: 'sine',
    cutoff: 1050,
    tempoMs: 1700,
    padGain: 0.06
  },
  future: {
    chord: [130.81, 196.0, 293.66, 369.99], // C Lydian shimmer
    arp: [587.33, 739.99, 987.77, 1174.66],
    wave: 'sine',
    cutoff: 1700,
    tempoMs: 1550,
    padGain: 0.055
  }
};

export class AudioManager {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.masterGain = null;
    this.reverbBus = null;
    this.noiseBuffer = null;
    this.currentEra = 'opening';
    this._schedulerTimer = null;
    this._stepIndex = 0;
  }

  async toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      await this._ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.75, this.ctx.currentTime, 0.18);
      }
      this._startAmbienceLoop();
      this.playSfx('coin');
    } else {
      this._stopAmbienceLoop();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.14);
      }
    }
    return this.enabled;
  }

  async _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Master dynamics compressor prevents clipping & smooths polyphony
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 18;
    comp.ratio.value = 4;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;

    comp.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.dryBus = comp;

    // Warm stereo-like delay space bus
    const delayL = this.ctx.createDelay(1.0);
    const delayR = this.ctx.createDelay(1.0);
    delayL.delayTime.value = 0.29;
    delayR.delayTime.value = 0.43;

    const fbFilter = this.ctx.createBiquadFilter();
    fbFilter.type = 'lowpass';
    fbFilter.frequency.value = 1650;

    const fbGain = this.ctx.createGain();
    fbGain.gain.value = 0.34;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.38;

    this.reverbBus = this.ctx.createGain();
    this.reverbBus.gain.value = 1.0;

    this.reverbBus.connect(delayL);
    this.reverbBus.connect(delayR);
    delayL.connect(fbFilter);
    delayR.connect(fbFilter);
    fbFilter.connect(fbGain);
    fbGain.connect(delayL);
    fbFilter.connect(wetGain);
    wetGain.connect(comp);

    // Pre-generate soft pink-ish noise buffer for gentle air whooshes & mechanical clicks
    const len = this.ctx.sampleRate * 1.2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.5;
    }
  }

  _startAmbienceLoop() {
    this._stopAmbienceLoop();
    if (!this.enabled || !this.ctx) return;

    this._triggerPadChord();
    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      const cfg = ERA_SCALES[this.currentEra] || ERA_SCALES.opening;
      this._triggerSoftNote(cfg);
      if (this._stepIndex % 4 === 0) {
        this._triggerPadChord();
      }
      this._stepIndex += 1;
      this._schedulerTimer = setTimeout(tick, cfg.tempoMs);
    };
    this._schedulerTimer = setTimeout(tick, 650);
  }

  _stopAmbienceLoop() {
    if (this._schedulerTimer) {
      clearTimeout(this._schedulerTimer);
      this._schedulerTimer = null;
    }
  }

  _triggerPadChord() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const cfg = ERA_SCALES[this.currentEra] || ERA_SCALES.opening;
    const now = this.ctx.currentTime;
    const dur = (cfg.tempoMs * 4.2) / 1000;

    cfg.chord.forEach((freq, idx) => {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.value = freq;
      oscB.frequency.value = freq * (idx % 2 === 0 ? 1.003 : 0.997);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cfg.cutoff * 0.65, now);
      filter.frequency.linearRampToValueAtTime(cfg.cutoff, now + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(cfg.cutoff * 0.6, now + dur);

      const peak = cfg.padGain / cfg.chord.length;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + Math.min(1.4, dur * 0.35));
      env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(this.dryBus);
      env.connect(this.reverbBus);

      oscA.start(now);
      oscB.start(now);
      oscA.stop(now + dur + 0.05);
      oscB.stop(now + dur + 0.05);
    });
  }

  _triggerSoftNote(cfg) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq = cfg.arp[this._stepIndex % cfg.arp.length];

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = cfg.wave;
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.value = cfg.cutoff * 1.4;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.028, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.reverbBus);

    osc.start(now);
    osc.stop(now + 1.2);
  }

  setEra(eraId) {
    if (this.currentEra === eraId) return;
    this.currentEra = eraId;
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    this._playEraAirTransition();
    this._triggerPadChord();
  }

  _playEraAirTransition() {
    if (!this.noiseBuffer || !this.ctx) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.75);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.06, now + 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.reverbBus);
    src.start(now);
    src.stop(now + 0.85);
  }

  playSfx(name) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (name === 'click') {
      // Soft tactile mechanical switch click
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.045);
      env.gain.setValueAtTime(0.11, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(env);
      env.connect(this.dryBus);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    if (name === 'blip') {
      // Soft marimba chime
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.08, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(env);
      env.connect(this.dryBus);
      env.connect(this.reverbBus);
      osc.start(now);
      osc.stop(now + 0.24);
      return;
    }

    if (name === 'coin') {
      // Warm harmonic 2-note crystalline bell
      [659.25, 987.77].forEach((freq, idx) => {
        const t = now + idx * 0.075;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.09, t + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        osc.connect(env);
        env.connect(this.dryBus);
        env.connect(this.reverbBus);
        osc.start(t);
        osc.stop(t + 0.48);
      });
      return;
    }

    if (name === 'crt') {
      // Soft warm vacuum-tube swell (no harsh high whine)
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.35);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.07, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(env);
      env.connect(this.reverbBus);
      osc.start(now);
      osc.stop(now + 0.65);
      return;
    }

    if (name === 'future') {
      // Crystalline Lydian shimmer chord
      [523.25, 659.25, 783.99, 1174.66].forEach((freq, idx) => {
        const t = now + idx * 0.045;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.045, t + 0.06);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
        osc.connect(env);
        env.connect(this.reverbBus);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    }
  }
}
