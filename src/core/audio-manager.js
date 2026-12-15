// Spatial Motion-Synced Web Audio Transition SFX Engine (Zero background music).
// Synchronizes stereo-panned particle voices, ring crossings, and continuous filter sweeps
// directly to live object movement inside every chapter transition.
// Muted by default until the user toggles SOUND: ON.

const ERA_ARPS = {
  opening: { arp: [523.25, 659.25, 783.99, 987.77], wave: 'triangle', cutoff: 1300 },
  beginning: { arp: [220.0, 293.66, 440.0], wave: 'sine', cutoff: 900 },
  arcade: { arp: [392.0, 493.88, 587.33, 783.99], wave: 'triangle', cutoff: 1400 },
  'pixel-era': { arp: [523.25, 659.25, 783.99, 1046.5], wave: 'triangle', cutoff: 1800 },
  '3d-revolution': { arp: [293.66, 440.0, 523.25, 659.25], wave: 'sine', cutoff: 1600 },
  'online-era': { arp: [493.88, 739.99, 987.77, 1479.98], wave: 'sine', cutoff: 2100 },
  'modern-era': { arp: [261.63, 329.63, 392.0, 493.88], wave: 'triangle', cutoff: 980 },
  future: { arp: [369.99, 554.37, 739.99, 1108.73], wave: 'sawtooth', cutoff: 2600 }
};

// Continuous scroll-bed synthesis profile matched 1:1 with TransitionFX visuals
const TRANSITION_BEDS = {
  'opening->beginning': { baseHz: 73.42, endHz: 164.81, filterMin: 180, filterMax: 920, q: 2.4, wave: 'triangle', harmWave: 'sine', harmRatio: 2.0, harmGain: 0.014, lfoMin: 0, lfoMax: 0, lfoDepth: 0, noiseGain: 0.085, oscGain: 0.048, subGain: 0.036, ringSteps: 4 },
  'beginning->arcade': { baseHz: 110.0, endHz: 293.66, filterMin: 260, filterMax: 2100, q: 2.0, wave: 'sawtooth', harmWave: 'triangle', harmRatio: 1.5, harmGain: 0.018, lfoMin: 4, lfoMax: 9, lfoDepth: 110, noiseGain: 0.11, oscGain: 0.045, subGain: 0.036, ringSteps: 6 },
  'arcade->pixel-era': { baseHz: 196.0, endHz: 523.25, filterMin: 420, filterMax: 2200, q: 2.8, wave: 'triangle', harmWave: 'square', harmRatio: 2.0, harmGain: 0.012, lfoMin: 0, lfoMax: 0, lfoDepth: 0, noiseGain: 0.072, oscGain: 0.042, subGain: 0.032, ringSteps: 8 },
  'pixel-era->3d-revolution': { baseHz: 146.83, endHz: 587.33, filterMin: 280, filterMax: 2900, q: 2.2, wave: 'sawtooth', harmWave: 'triangle', harmRatio: 1.5, harmGain: 0.022, lfoMin: 3, lfoMax: 10, lfoDepth: 140, noiseGain: 0.095, oscGain: 0.048, subGain: 0.04, ringSteps: 9 },
  '3d-revolution->online-era': { baseHz: 164.81, endHz: 659.25, filterMin: 520, filterMax: 3400, q: 3.0, wave: 'sine', harmWave: 'triangle', harmRatio: 2.0, harmGain: 0.018, lfoMin: 8, lfoMax: 18, lfoDepth: 180, noiseGain: 0.09, oscGain: 0.045, subGain: 0.034, ringSteps: 8 },
  // Chapter 5 -> Chapter 6: Warm anamorphic cinema lens focus pull + acoustic glass bokeh (NO sci-fi rotor, velvety lowpass)
  'online-era->modern-era': { baseHz: 65.41, endHz: 130.81, filterMin: 160, filterMax: 720, q: 1.15, wave: 'triangle', harmWave: 'sine', harmRatio: 0.5, harmGain: 0.036, lfoMin: 0, lfoMax: 0, lfoDepth: 0, noiseGain: 0.036, oscGain: 0.044, subGain: 0.056, ringSteps: 6 },
  // Chapter 6 -> Chapter 7: Spinning 3-axis Fresnel Quantum Gyroscope + Holographic FM matrix (bright resonant turbine + rotor flutter)
  'modern-era->future': { baseHz: 110.0, endHz: 440.0, filterMin: 340, filterMax: 3400, q: 4.2, wave: 'sawtooth', harmWave: 'square', harmRatio: 1.498, harmGain: 0.028, lfoMin: 6.5, lfoMax: 17.5, lfoDepth: 340, noiseGain: 0.068, oscGain: 0.052, subGain: 0.032, ringSteps: 7 },
  // Chapter 7 -> Finale: Top Rocket / Stardrive Hyper-Launch (seismic thruster rumble + accelerating turbine roar + warp ignition)
  'future->finale': { baseHz: 49.0, endHz: 440.0, filterMin: 160, filterMax: 4400, q: 1.55, wave: 'sawtooth', harmWave: 'sawtooth', harmRatio: 1.5, harmGain: 0.048, lfoMin: 14.0, lfoMax: 28.0, lfoDepth: 420, noiseGain: 0.14, oscGain: 0.062, subGain: 0.078, ringSteps: 6 }
};

export class AudioManager {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.masterGain = null;
    this.reverbBus = null;
    this.dryBus = null;
    this.noiseBuffer = null;
    this.currentEra = 'opening';

    // Real-time transition spatial engine state
    this._activeCuePair = null;
    this._pairCooldowns = new Map();
    this._lastTransitionCueAt = -10;
    this._lastLaunchBoomAt = -10;
    this._launchPeakArmed = false;
    this._lastFrameTime = 0;
    this._lastPair = null;
    this._lastProgress = 0;
    this._lastRingStep = -1;
    this._grainAccum = 0;
    this._grainIndex = 0;
    this._activeGrainCount = 0;
    this._glideIdleTimer = null;

    // In-chapter scroll element-motion state (silent whenever stationary)
    this._lastMotionChapter = null;
    this._lastChapterP = 0;
    this._lastMorphP = 0;
    this._chapterMotionAccum = 0;
    this._chapterMotionIndex = 0;

    // Persistent continuous bed nodes (zero gain when idle)
    this._glideReady = false;
    this._glideLastPair = null;
    this._glideNoiseGain = null;
    this._glideFilter = null;
    this._glideOsc = null;
    this._glideOscFilter = null;
    this._glideOscGain = null;
    this._glideHarmOsc = null;
    this._glideHarmFilter = null;
    this._glideHarmGain = null;
    this._glideLfo = null;
    this._glideLfoGain = null;
    this._glideSubOsc = null;
    this._glideSubGain = null;
  }

  async toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this._ensureContext();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.92, this.ctx.currentTime, 0.12);
      }
      const confirmEnable = () => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
        this.playSfx('coin');
      };
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().then(confirmEnable).catch(() => {});
      } else {
        confirmEnable();
      }
    } else {
      this._silenceTransitionGlide();
      this._activeCuePair = null;
      this._lastPair = null;
      this._lastMotionChapter = null;
      this._chapterMotionAccum = 0;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.1);
      }
    }
    return this.enabled;
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 14;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;

    comp.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.dryBus = comp;

    // Wide stereo spatial echo bus so moving 3D objects shimmer across L/R depth
    const delayL = this.ctx.createDelay(1.0);
    const delayR = this.ctx.createDelay(1.0);
    delayL.delayTime.value = 0.21;
    delayR.delayTime.value = 0.34;

    const panL = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const panR = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panL && panR) {
      panL.pan.value = -0.62;
      panR.pan.value = 0.62;
    }

    const fbFilter = this.ctx.createBiquadFilter();
    fbFilter.type = 'lowpass';
    fbFilter.frequency.value = 2300;

    const fbGain = this.ctx.createGain();
    fbGain.gain.value = 0.28;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.36;

    this.reverbBus = this.ctx.createGain();
    this.reverbBus.gain.value = 1.0;

    this.reverbBus.connect(delayL);
    this.reverbBus.connect(delayR);
    if (panL && panR) {
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(fbFilter);
      panR.connect(fbFilter);
    } else {
      delayL.connect(fbFilter);
      delayR.connect(fbFilter);
    }
    fbFilter.connect(fbGain);
    fbGain.connect(delayL);
    fbFilter.connect(wetGain);
    wetGain.connect(comp);

    // Rich pink-brown textured noise buffer for whooshes, cathode hum & star-warp wind
    const len = this.ctx.sampleRate * 1.4;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.032;
      b1 = 0.985 * b1 + white * 0.036;
      b2 = 0.950 * b2 + white * 0.052;
      data[i] = Math.max(-0.95, Math.min(0.95, (b0 + b1 + b2 + white * 0.018) * 0.55));
    }

    this._initTransitionGlideBed();
  }

  _initTransitionGlideBed() {
    if (this._glideReady || !this.ctx || !this.noiseBuffer) return;

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    this._glideFilter = this.ctx.createBiquadFilter();
    this._glideFilter.type = 'bandpass';
    this._glideFilter.Q.value = 2.2;
    this._glideFilter.frequency.value = 420;

    this._glideNoiseGain = this.ctx.createGain();
    this._glideNoiseGain.gain.value = 0;

    noiseSrc.connect(this._glideFilter);
    this._glideFilter.connect(this._glideNoiseGain);
    this._glideNoiseGain.connect(this.dryBus);
    this._glideNoiseGain.connect(this.reverbBus);

    this._glideOsc = this.ctx.createOscillator();
    this._glideOsc.type = 'sine';
    this._glideOsc.frequency.value = 180;

    this._glideOscFilter = this.ctx.createBiquadFilter();
    this._glideOscFilter.type = 'lowpass';
    this._glideOscFilter.frequency.value = 1400;

    this._glideOscGain = this.ctx.createGain();
    this._glideOscGain.gain.value = 0;

    this._glideOsc.connect(this._glideOscFilter);
    this._glideOscFilter.connect(this._glideOscGain);
    this._glideOscGain.connect(this.reverbBus);

    this._glideHarmOsc = this.ctx.createOscillator();
    this._glideHarmOsc.type = 'sine';
    this._glideHarmOsc.frequency.value = 90;

    this._glideHarmFilter = this.ctx.createBiquadFilter();
    this._glideHarmFilter.type = 'lowpass';
    this._glideHarmFilter.frequency.value = 1400;

    this._glideHarmGain = this.ctx.createGain();
    this._glideHarmGain.gain.value = 0;

    this._glideHarmOsc.connect(this._glideHarmFilter);
    this._glideHarmFilter.connect(this._glideHarmGain);
    this._glideHarmGain.connect(this.dryBus);
    this._glideHarmGain.connect(this.reverbBus);
    this._glideOscGain.connect(this.dryBus);

    // Rotor / Afterburner filter LFO (0 depth in bokeh era, active spinning pulse in Quantum Gyro & Top Launch)
    this._glideLfo = this.ctx.createOscillator();
    this._glideLfo.type = 'sine';
    this._glideLfo.frequency.value = 8;

    this._glideLfoGain = this.ctx.createGain();
    this._glideLfoGain.gain.value = 0;

    this._glideLfo.connect(this._glideLfoGain);
    this._glideLfoGain.connect(this._glideOscFilter.frequency);
    this._glideLfoGain.connect(this._glideHarmFilter.frequency);
    this._glideLfoGain.connect(this._glideFilter.frequency);

    // Subtle sub-harmonic motion layer for camera dolly weight & rocket rumble
    this._glideSubOsc = this.ctx.createOscillator();
    this._glideSubOsc.type = 'sine';
    this._glideSubOsc.frequency.value = 65;

    this._glideSubGain = this.ctx.createGain();
    this._glideSubGain.gain.value = 0;

    this._glideSubOsc.connect(this._glideSubGain);
    this._glideSubGain.connect(this.dryBus);

    noiseSrc.start();
    this._glideOsc.start();
    this._glideHarmOsc.start();
    this._glideLfo.start();
    this._glideSubOsc.start();
    this._glideReady = true;
  }

  _silenceTransitionGlide() {
    if (this._glideIdleTimer) {
      clearTimeout(this._glideIdleTimer);
      this._glideIdleTimer = null;
    }
    if (!this._glideReady || !this.ctx) return;
    const now = this.ctx.currentTime;
    this._glideNoiseGain.gain.setTargetAtTime(0, now, 0.07);
    this._glideOscGain.gain.setTargetAtTime(0, now, 0.07);
    this._glideHarmGain.gain.setTargetAtTime(0, now, 0.07);
    this._glideLfoGain.gain.setTargetAtTime(0, now, 0.06);
    this._glideSubGain.gain.setTargetAtTime(0, now, 0.08);
  }

  /**
   * Drives spatial particle swarms, object crossing rings, and continuous scroll modulation
   * in tight synchronization with TransitionFX and moving 3D geometry.
   */
  updateTransition(pair, intensity, progress, scrollVelocity = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') {
      if (!pair || intensity <= 0.02) {
        this._activeCuePair = null;
        this._lastPair = null;
      }
      return;
    }

    if (!pair || intensity <= 0.03) {
      this._silenceTransitionGlide();
      if (!pair || intensity <= 0.02) {
        this._activeCuePair = null;
        this._lastPair = null;
        this._lastRingStep = -1;
      }
      return;
    }

    this._lastMotionChapter = null;
    this._chapterMotionAccum = 0;

    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress));
    const bed = TRANSITION_BEDS[pair] || TRANSITION_BEDS['online-era->modern-era'];

    // Measure actual visual progress delta so even slow wheel/touch/scrollbar drags animate audio!
    const deltaP = this._lastPair === pair ? p - this._lastProgress : 0;
    const absDeltaP = Math.abs(deltaP);
    const dt = Math.max(0.012, Math.min(0.1, now - (this._lastFrameTime || now)));
    this._lastFrameTime = now;
    const dir = deltaP < -0.0005 || scrollVelocity < -0.25 ? -1 : 1;

    const motionSpeed = Math.min(1.35, Math.abs(scrollVelocity) * 0.085 + (absDeltaP / dt) * 0.85);
    const activeMotion = Math.max(0.22, motionSpeed);

    // 1) Bridge entry signature swoosh + thematic sting
    if (pair !== this._activeCuePair && intensity > 0.12) {
      const lastFired = this._pairCooldowns.get(pair) ?? -99;
      if (now - lastFired > 1.1) {
        this._pairCooldowns.set(pair, now);
        this._lastTransitionCueAt = now;
        this._playBridgeEntranceCue(pair, dir);
      }
      this._activeCuePair = pair;
      this._lastRingStep = Math.floor(p * bed.ringSteps);
      if (pair === 'future->finale') {
        this._launchPeakArmed = true;
      }
    }

    // Re-arm sonic-boom breakthrough whenever rewinding before mid-launch, and trigger cleanly at orbital threshold
    if (pair === 'future->finale' && p < 0.25) {
      this._launchPeakArmed = true;
    }
    if (pair === 'future->finale' && dir > 0 && p >= 0.36 && this._launchPeakArmed && now - this._lastLaunchBoomAt > 2.4) {
      this._launchPeakArmed = false;
      this._lastLaunchBoomAt = now;
      const boomDelay = now - this._lastTransitionCueAt < 0.25 ? 0.24 : 0;
      this._triggerLaunchBreakthrough(now + boomDelay, intensity);
    }

    // 2) Continuous spatial particle/object swarm synced directly to moving visual elements
    // (e.g., dozens of spinning voxel cubes, bokeh bubbles, portal frames, telemetry pings, star streaks)
    const travelIncrement = absDeltaP * 38 + (motionSpeed > 0.18 ? dt * motionSpeed * 6.5 : 0);
    if (this._lastPair === pair && travelIncrement > 0.001) {
      this._grainAccum += travelIncrement;
      let grainsToSpawn = Math.min(2, Math.floor(this._grainAccum));
      if (grainsToSpawn > 0) {
        this._grainAccum -= grainsToSpawn;
        while (grainsToSpawn-- > 0) {
          this._emitMovingObjectGrain(pair, p, intensity, dir, activeMotion);
        }
      }
    }

    // 3) Distinct synchronized pulse whenever a ring / portal frame / nova wave passes camera plane
    const ringStep = Math.floor(p * bed.ringSteps);
    if (this._lastPair === pair && ringStep !== this._lastRingStep && intensity > 0.15) {
      this._lastRingStep = ringStep;
      this._emitRingPassCue(pair, p, intensity, dir, ringStep);
    }

    this._lastPair = pair;
    this._lastProgress = p;

    // 4) Continuous modulated Doppler wind & harmonic carrier bed (fades cleanly 120ms after stopping)
    if (this._glideReady) {
      if (this._glideLastPair !== pair) {
        this._glideOsc.type = bed.wave;
        this._glideHarmOsc.type = bed.harmWave || 'sine';
        this._glideFilter.Q.setTargetAtTime(bed.q, now, 0.04);
        this._glideLastPair = pair;
      }

      const curveP = pair === 'future->finale' ? Math.pow(p, 1.35) : p;
      const freq = bed.baseHz + (bed.endHz - bed.baseHz) * curveP;
      const cutoff = bed.filterMin + (bed.filterMax - bed.filterMin) * curveP;
      const energy = intensity * Math.min(1.22, 0.35 + motionSpeed * 0.72);

      this._glideFilter.frequency.setTargetAtTime(Math.max(80, cutoff), now, 0.04);
      this._glideOscFilter.frequency.setTargetAtTime(Math.max(180, cutoff * 1.15), now, 0.04);
      this._glideHarmFilter.frequency.setTargetAtTime(Math.max(160, cutoff * 1.15), now, 0.04);
      this._glideOsc.frequency.setTargetAtTime(Math.max(32, freq), now, 0.04);
      this._glideHarmOsc.frequency.setTargetAtTime(Math.max(32, freq * (bed.harmRatio || 1.5)), now, 0.04);

      const subFreq = pair === 'future->finale' ? 40 + curveP * 68 : 48 + p * 46;
      this._glideSubOsc.frequency.setTargetAtTime(Math.max(32, subFreq), now, 0.05);

      const lfoHz = (bed.lfoMin || 0) + ((bed.lfoMax || 0) - (bed.lfoMin || 0)) * p;
      this._glideLfo.frequency.setTargetAtTime(Math.max(0.5, lfoHz), now, 0.05);
      this._glideLfoGain.gain.setTargetAtTime((bed.lfoDepth || 0) * energy, now, 0.05);

      this._glideNoiseGain.gain.setTargetAtTime(bed.noiseGain * energy, now, 0.045);
      this._glideOscGain.gain.setTargetAtTime(bed.oscGain * energy, now, 0.045);
      this._glideHarmGain.gain.setTargetAtTime((bed.harmGain || 0) * energy, now, 0.045);
      this._glideSubGain.gain.setTargetAtTime((bed.subGain || 0.036) * energy, now, 0.055);

      if (this._glideIdleTimer) clearTimeout(this._glideIdleTimer);
      this._glideIdleTimer = setTimeout(() => this._silenceTransitionGlide(), 125);
    }
  }

  /**
   * Emits scroll-reactive stereo micro-SFX whenever in-chapter 3D elements move on scroll
   * (e.g., Chapter 04's 196 morphing polygon shards, orbiting voxels, network nodes, gimbal pivots).
   * Fires strictly on live scroll deltas — produces zero sound when scroll stops.
   */
  updateChapterMotion(chapterId, sectionP, morphP, scrollVelocity = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || !chapterId) {
      this._lastMotionChapter = null;
      this._chapterMotionAccum = 0;
      return;
    }

    if (this._lastMotionChapter !== chapterId) {
      this._lastMotionChapter = chapterId;
      this._lastChapterP = sectionP;
      this._lastMorphP = morphP;
      this._chapterMotionAccum = 0;
      return;
    }

    const deltaP = sectionP - this._lastChapterP;
    const deltaMorph = morphP - this._lastMorphP;
    this._lastChapterP = sectionP;
    this._lastMorphP = morphP;

    const absDeltaP = Math.abs(deltaP);
    const absDeltaMorph = Math.abs(deltaMorph);
    if (absDeltaP < 0.00035 && absDeltaMorph < 0.0008) return;

    const dir = (deltaMorph < -0.0004 || deltaP < -0.00035 || scrollVelocity < -0.25) ? -1 : 1;
    const motionSpeed = Math.min(1.25, Math.abs(scrollVelocity) * 0.075 + absDeltaP * 28 + absDeltaMorph * 24);
    const gainScale = Math.max(0.32, Math.min(1.0, 0.35 + motionSpeed * 0.65));

    // Chapter 04's 196-octahedron crystal morph has intense multi-object visual motion -> richer swarm rate
    const travel = chapterId === '3d-revolution' && absDeltaMorph > 0.0005
      ? absDeltaMorph * 42 + absDeltaP * 14
      : absDeltaP * 22 + absDeltaMorph * 16;

    this._chapterMotionAccum += travel;
    let count = Math.min(chapterId === '3d-revolution' ? 2 : 1, Math.floor(this._chapterMotionAccum));
    if (count <= 0) return;
    this._chapterMotionAccum -= count;

    while (count-- > 0) {
      this._emitChapterElementGrain(chapterId, sectionP, morphP, dir, gainScale, absDeltaMorph > 0.0005);
    }
  }

  _emitChapterElementGrain(chapterId, sectionP, morphP, dir, gainScale, isMorphActive) {
    if (this._activeGrainCount >= 18 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const idx = this._chapterMotionIndex++;
    const pan = Math.max(-0.82, Math.min(0.82, Math.sin(idx * 1.618 + sectionP * Math.PI * 2.5) * 0.78));

    if (chapterId === '3d-revolution') {
      // 196 low-poly crystal octahedrons swirling & snapping between 2D grid and 3D geodesic sphere
      const shardPool = [392.0, 493.88, 587.33, 739.99, 880.0, 1174.66];
      const baseIdx = (idx + Math.floor(morphP * shardPool.length)) % shardPool.length;
      const f = shardPool[dir > 0 ? baseIdx : shardPool.length - 1 - baseIdx];
      const amp = (isMorphActive ? 0.042 : 0.024) * gainScale;
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 0.92 : f * 1.08,
        freqEnd: dir > 0 ? f * 1.06 : f * 0.94,
        duration: isMorphActive ? 0.095 : 0.11,
        wave: 'triangle',
        peakGain: amp,
        cutoff: isMorphActive ? 2900 : 1900,
        pan,
        wetMix: 0.75
      });
      if (isMorphActive && idx % 2 === 0) {
        // Crystalline geometric facet snap click
        this._spawnSpatialNoiseTick(now, 0.018, 2400 + (idx % 4) * 420, 0.022 * gainScale, -pan * 0.7, 6.2);
      }
      return;
    }

    if (chapterId === 'beginning') {
      const labNotes = [220.0, 293.66, 440.0];
      const f = labNotes[idx % labNotes.length];
      if (idx % 2 === 0) {
        this._spawnSpatialNoiseTick(now, 0.016, 1350 + (idx % 3) * 280, 0.022 * gainScale, pan, 5.5);
      }
      this._spawnSpatialTone({
        freqStart: f,
        freqEnd: f * 0.985,
        duration: 0.07,
        wave: 'sine',
        peakGain: 0.024 * gainScale,
        cutoff: 1050,
        pan,
        wetMix: 0.45
      });
      return;
    }

    if (chapterId === 'arcade') {
      const arcNotes = [392.0, 493.88, 587.33, 783.99];
      const f = arcNotes[idx % arcNotes.length];
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 0.94 : f * 1.06,
        freqEnd: f,
        duration: 0.06,
        wave: 'triangle',
        peakGain: 0.026 * gainScale,
        cutoff: 1750,
        pan,
        wetMix: 0.55
      });
      return;
    }

    if (chapterId === 'pixel-era') {
      const pixNotes = [523.25, 659.25, 783.99, 1046.5];
      const f = pixNotes[dir > 0 ? idx % pixNotes.length : pixNotes.length - 1 - (idx % pixNotes.length)];
      this._spawnSpatialTone({
        freqStart: f,
        freqEnd: f * (idx % 2 === 0 ? 1.05 : 0.96),
        duration: 0.055,
        wave: idx % 3 === 0 ? 'square' : 'triangle',
        peakGain: 0.025 * gainScale,
        cutoff: 1650,
        pan,
        wetMix: 0.5
      });
      return;
    }

    if (chapterId === 'online-era') {
      const netNotes = [739.99, 987.77, 1174.66, 1479.98];
      const f = netNotes[idx % netNotes.length];
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 0.9 : f * 1.1,
        freqEnd: f,
        duration: 0.055,
        wave: 'sine',
        peakGain: 0.024 * gainScale,
        cutoff: 3100,
        pan,
        wetMix: 0.72
      });
      if (idx % 2 === 0) {
        this._spawnSpatialNoiseTick(now, 0.012, 2600, 0.016 * gainScale, -pan * 0.6, 6.0);
      }
      return;
    }

    if (chapterId === 'modern-era') {
      const modNotes = [261.63, 329.63, 440.0];
      const f = modNotes[idx % modNotes.length];
      this._spawnSpatialTone({
        freqStart: f * 1.05,
        freqEnd: f * 0.96,
        duration: 0.09,
        wave: 'triangle',
        peakGain: 0.026 * gainScale,
        cutoff: 920,
        pan,
        wetMix: 0.65
      });
      if (idx % 3 === 0) {
        this._spawnSpatialNoiseTick(now, 0.012, 2400, 0.018 * gainScale, pan, 7.0);
      }
      return;
    }

    if (chapterId === 'future') {
      const futNotes = [587.33, 739.99, 987.77, 1318.51];
      const f = futNotes[idx % futNotes.length];
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 0.94 : f * 1.06,
        freqEnd: f,
        duration: 0.11,
        wave: 'triangle',
        peakGain: 0.028 * gainScale,
        cutoff: 3000,
        pan,
        wetMix: 0.85
      });
    }
  }

  /**
   * Emits individual spatial stereo sounds representing the many moving objects on screen
   * (spinning voxel blocks, neon bokeh spheres, data packets, gyro orbs, star streaks).
   */
  _emitMovingObjectGrain(pair, progress, intensity, dir, motion) {
    if (this._activeGrainCount >= 18 || !this.ctx) return;
    const now = this.ctx.currentTime;
    const idx = this._grainIndex++;
    // Smooth wide stereo orbit matching moving objects swirling left <-> right around stage
    const pan = Math.max(-0.85, Math.min(0.85, Math.sin(idx * 1.618 + progress * Math.PI * 3.0) * 0.8));
    const gainScale = Math.min(1.0, 0.48 + motion * 0.52) * Math.max(0.3, intensity);

    if (pair === 'arcade->pixel-era' || pair === 'pixel-era->3d-revolution') {
      // MANY MOVING PIXEL CUBES & VOXEL BLOCKS!
      // Morphs from retro 8-bit chiptune blips + tactile woodblock pops into shimmering 3D crystal chimes
      const chiptuneScale = [523.25, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
      const crystalScale = [440.0, 523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51];
      const isVoxelPhase = pair === 'arcade->pixel-era' || progress < 0.52;
      const pool = isVoxelPhase ? chiptuneScale : crystalScale;
      const noteIdx = dir > 0
        ? (idx + Math.floor(progress * 5)) % pool.length
        : (pool.length - 1 - ((idx + Math.floor(progress * 5)) % pool.length));
      const freq = pool[noteIdx];

      // Crisp retro pixel block pop + swirling stereo tone
      this._spawnSpatialTone({
        freqStart: freq,
        freqEnd: isVoxelPhase ? freq * (idx % 2 === 0 ? 1.06 : 0.96) : freq,
        duration: isVoxelPhase ? 0.085 : 0.19,
        wave: isVoxelPhase ? (idx % 3 === 0 ? 'square' : 'triangle') : 'sine',
        peakGain: (isVoxelPhase ? 0.052 : 0.048) * gainScale,
        cutoff: isVoxelPhase ? 1750 : 3200,
        pan,
        wetMix: 0.72
      });
      if (idx % 2 === 0) {
        // Tactile micro pixel-block flutter click (gives distinct multi-object texture!)
        this._spawnSpatialNoiseTick(now, 0.038, 1200 + (idx % 5) * 320, 0.036 * gainScale, pan, 4.5);
      }
      return;
    }

    if (pair === 'beginning->arcade') {
      // Flying neon portal edges + arcade laser synth ticks
      const synthPool = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      const f = synthPool[(idx * 3 + Math.floor(progress * 6)) % synthPool.length];
      this._spawnSpatialTone({
        freqStart: f * (dir > 0 ? 0.92 : 1.08),
        freqEnd: f,
        duration: 0.11,
        wave: 'triangle',
        peakGain: 0.052 * gainScale,
        cutoff: 2100,
        pan,
        wetMix: 0.8
      });
      return;
    }

    if (pair === 'opening->beginning') {
      // Vintage computer relay switches + green CRT phosphor speckles
      const labPool = [220.0, 293.66, 440.0, 587.33, 880.0];
      const f = labPool[idx % labPool.length];
      if (idx % 2 === 0) {
        this._spawnSpatialNoiseTick(now, 0.025, 1600 + (idx % 3) * 400, 0.034 * gainScale, pan, 6.0);
      }
      this._spawnSpatialTone({
        freqStart: f,
        freqEnd: f * 0.985,
        duration: 0.11,
        wave: 'sine',
        peakGain: 0.04 * gainScale,
        cutoff: 1200,
        pan,
        wetMix: 0.55
      });
      return;
    }

    if (pair === '3d-revolution->online-era') {
      // High-speed fiber-optic data packets zipping down the tunnel
      const cyberPool = [739.99, 987.77, 1174.66, 1479.98, 1760.0, 1975.53];
      const f = cyberPool[(idx * 2) % cyberPool.length];
      this._spawnSpatialTone({
        freqStart: f * (dir > 0 ? 0.85 : 1.15),
        freqEnd: f * (dir > 0 ? 1.18 : 0.85),
        duration: 0.075,
        wave: 'sine',
        peakGain: 0.048 * gainScale,
        cutoff: 3600,
        pan,
        wetMix: 0.85
      });
      return;
    }

    if (pair === 'online-era->modern-era') {
      // Chapter 5 -> Chapter 6: Warm acoustic cinema glass-marimba bokeh drops + crisp telephoto lens shutter clicks!
      const warmBokehPool = [261.63, 329.63, 392.0, 493.88, 587.33];
      const f = warmBokehPool[idx % warmBokehPool.length];
      // Woody/liquid downward bokeh bloom (distinct octave lower & rounder than sci-fi grains)
      this._spawnSpatialTone({
        freqStart: f * 1.09,
        freqEnd: f * 0.94,
        duration: 0.21,
        wave: 'triangle',
        peakGain: 0.058 * gainScale,
        cutoff: 1150,
        pan,
        wetMix: 0.85
      });
      if (idx % 3 === 0) {
        // Tactile DSLR / Cinema camera aperture focus micro-click
        this._spawnSpatialNoiseTick(now, 0.014, 2900 + (idx % 4) * 350, 0.032 * gainScale, pan, 7.5);
      }
      return;
    }

    if (pair === 'modern-era->future') {
      // Chapter 6 -> Chapter 7: Spinning Quantum Gyroscope FM holographic sparks & laser helix glints!
      const quantumPool = [587.33, 739.99, 880.0, 1108.73, 1318.51, 1760.0];
      const f = quantumPool[(idx + Math.floor(progress * 5)) % quantumPool.length];
      // Crisp bright futuristic hologram zap / FM harmonic shimmer (unmistakably sci-fi vs Ch 5->6)
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 0.76 : f * 1.38,
        freqEnd: dir > 0 ? f * 1.24 : f * 0.72,
        duration: 0.13,
        wave: idx % 2 === 0 ? 'sawtooth' : 'square',
        peakGain: 0.038 * gainScale,
        cutoff: 3800,
        pan,
        wetMix: 0.92
      });
      if (idx % 2 === 0) {
        // High-Q metallic resonant gyroscope phase ping
        this._spawnSpatialNoiseTick(now, 0.042, 2200 + progress * 2100, 0.034 * gainScale, -pan * 0.85, 5.2);
      }
      return;
    }

    if (pair === 'future->finale') {
      // Chapter 7 -> Finale TOP LAUNCH: Hypersonic Doppler stardrive needles + blazing rocket plasma exhaust!
      const launchHarmonics = [261.63, 392.0, 523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98];
      const f = launchHarmonics[(idx + Math.floor(progress * launchHarmonics.length)) % launchHarmonics.length];
      // Wide hypersonic plasma exhaust roar grain panning L/R as 72 star needles rocket past hull
      this._spawnSpatialNoiseTick(
        now,
        0.13,
        dir > 0 ? 750 + progress * 3400 : 3200 - progress * 2200,
        0.056 * gainScale,
        pan,
        1.7
      );
      this._spawnSpatialTone({
        freqStart: dir > 0 ? f * 1.48 : f * 0.72,
        freqEnd: dir > 0 ? f * 0.62 : f * 1.32,
        duration: 0.12,
        wave: progress > 0.25 ? 'sawtooth' : 'triangle',
        peakGain: 0.046 * gainScale,
        cutoff: 3600,
        pan: -pan * 0.9,
        wetMix: 0.88
      });
    }
  }

  /**
   * Fires a resonant multi-layered audio accent whenever major visual rings / portals
   * cross the viewer plane inside TransitionFX.
   */
  _emitRingPassCue(pair, progress, intensity, dir, stepIdx) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const pan = (stepIdx % 2 === 0 ? -0.35 : 0.35);

    if (pair === 'opening->beginning') {
      this._spawnSpatialTone({ freqStart: 146.83, freqEnd: 220.0, duration: 0.24, wave: 'triangle', peakGain: 0.055 * intensity, cutoff: 800, pan });
    } else if (pair === 'beginning->arcade') {
      // Neon diamond portal rush past camera!
      this._playNoiseBurst(now, 0.22, dir > 0 ? 1300 : 420, dir > 0 ? 340 : 1300, 0.065 * intensity, 2.2, pan);
      this._spawnSpatialTone({ freqStart: 587.33, freqEnd: 783.99, duration: 0.16, wave: 'triangle', peakGain: 0.05 * intensity, cutoff: 2100, pan });
    } else if (pair === 'arcade->pixel-era' || pair === 'pixel-era->3d-revolution') {
      const chordNote = pair === 'pixel-era->3d-revolution' && progress > 0.5 ? [293.66, 440.0, 659.25] : [523.25, 783.99, 1046.5];
      this._spawnSpatialTone({
        freqStart: chordNote[stepIdx % chordNote.length],
        freqEnd: chordNote[stepIdx % chordNote.length] * 1.02,
        duration: 0.28,
        wave: 'triangle',
        peakGain: 0.055 * intensity,
        cutoff: 2400,
        pan
      });
    } else if (pair === '3d-revolution->online-era') {
      this._playNoiseBurst(now, 0.18, 600, 2600, 0.05 * intensity, 2.8, pan);
    } else if (pair === 'online-era->modern-era') {
      // Warm cinema theatrical sub-thump + velvety acoustic open-fourth lens bloom
      this._spawnSpatialTone({ freqStart: 98.0, freqEnd: 55.0, duration: 0.36, wave: 'sine', peakGain: 0.072 * intensity, cutoff: 380, pan: 0 });
      this._playChimeNotes(now, [196.0, 293.66], 0.035, 0.42, 'triangle', 0.042 * intensity, 1100);
    } else if (pair === 'modern-era->future') {
      // Sci-Fi Quantum Gyroscope magnetic ring lock sweep + double hologram ping
      this._spawnSpatialTone({ freqStart: 220.0, freqEnd: 659.25, duration: 0.22, wave: 'sawtooth', peakGain: 0.048 * intensity, cutoff: 2800, pan });
      this._playChimeNotes(now + 0.03, [1108.73, 1479.98], 0.045, 0.28, 'triangle', 0.044 * intensity, 3400);
    } else if (pair === 'future->finale') {
      // TOP LAUNCH Nova Shockwave Rings: Seismic Mach-cone boom + pressurized thruster air rip!
      this._spawnSpatialTone({ freqStart: 155.0, freqEnd: 34.0, duration: 0.52, wave: 'sine', peakGain: 0.115 * intensity, cutoff: 760, pan: 0 });
      this._spawnSpatialTone({ freqStart: 78.0, freqEnd: 39.0, duration: 0.46, wave: 'triangle', peakGain: 0.07 * intensity, cutoff: 480, pan: pan * 0.4 });
      this._playNoiseBurst(now, 0.44, 3400, 190, 0.088 * intensity, 1.35, pan);
    }
  }

  _playBridgeEntranceCue(pair, dir = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (pair === 'opening->beginning') {
      this._playNoiseBurst(now, 0.18, 950, 280, 0.07, 2.0);
      this._playToneSweep(now + 0.02, 0.62, dir > 0 ? 73.42 : 146.83, dir > 0 ? 146.83 : 73.42, 'triangle', 0.08, 640);
      this._playChimeNotes(now, dir > 0 ? [659.25, 440.0] : [440.0, 659.25], 0.075, 0.3, 'triangle', 0.055);
      return;
    }

    if (pair === 'beginning->arcade') {
      // Heavy close fly-past pedestal Doppler whoosh + coin-insert chime
      this._playNoiseBurst(now, 0.72, dir > 0 ? 1650 : 240, dir > 0 ? 240 : 1650, 0.095, 1.7);
      this._playChimeNotes(now + 0.05, dir > 0 ? [987.77, 1318.51] : [1318.51, 987.77], 0.07, 0.44, 'triangle', 0.078);
      return;
    }

    if (pair === 'arcade->pixel-era') {
      const notes = dir > 0 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [1318.51, 1046.5, 783.99, 659.25, 523.25];
      this._playChimeNotes(now, notes, 0.055, 0.24, 'triangle', 0.068, 2100);
      return;
    }

    if (pair === 'pixel-era->3d-revolution') {
      this._playNoiseBurst(now, 0.42, 1800, 380, 0.085, 1.9);
      this._playChimeNotes(now, dir > 0 ? [783.99, 587.33, 659.25, 440.0] : [440.0, 659.25, 587.33, 783.99], 0.04, 0.18, 'triangle', 0.06);
      this._playFilteredChordSwell(now + 0.14, 1.1, [146.83, 220.0, 293.66, 440.0, 659.25], 360, 2600, 0.078);
      return;
    }

    if (pair === '3d-revolution->online-era') {
      this._playNoiseBurst(now, 0.62, dir > 0 ? 440 : 2400, dir > 0 ? 2400 : 440, 0.075, 2.4);
      this._playChimeNotes(now + 0.03, dir > 0 ? [739.99, 987.77, 1174.66, 1479.98, 1975.53] : [1975.53, 1479.98, 1174.66, 987.77, 739.99], 0.048, 0.24, 'sine', 0.06);
      return;
    }

    if (pair === 'online-era->modern-era') {
      // Chapter 5 -> Chapter 6 Entrance: Cinema IMAX warm sub bloom + twin DSLR focus shutter clicks + plush Cmaj9 strings
      this._playToneSweep(now, 0.78, dir > 0 ? 98.0 : 55.0, dir > 0 ? 55.0 : 98.0, 'sine', 0.105, 360);
      this._spawnSpatialNoiseTick(now + 0.02, 0.016, 2200, 0.052, -0.25, 6.5);
      this._spawnSpatialNoiseTick(now + 0.065, 0.016, 3100, 0.048, 0.25, 6.5);
      this._playFilteredChordSwell(now + 0.08, 0.95, [130.81, 196.0, 261.63, 329.63, 493.88], 240, 1250, 0.082);
      return;
    }

    if (pair === 'modern-era->future') {
      // Chapter 6 -> Chapter 7 Entrance: Quantum Gyroscope Boot-Up (EMP pull + rising sawtooth rotor + AI crystal chord)
      this._playToneSweep(now, 0.42, 220.0, 58.0, 'sine', 0.085, 900);
      this._playToneSweep(now + 0.08, 0.68, dir > 0 ? 146.83 : 587.33, dir > 0 ? 587.33 : 146.83, 'sawtooth', 0.065, 3200);
      this._playChimeNotes(now + 0.06, dir > 0 ? [369.99, 554.37, 739.99, 1108.73, 1479.98] : [1479.98, 1108.73, 739.99, 554.37, 369.99], 0.045, 0.68, 'triangle', 0.056, 3600);
      return;
    }

    if (pair === 'future->finale') {
      // TOP LAUNCH ENTRANCE: Launch Arm Telemetry Lock -> Heavy Rocket Main Engine Ignition Roar!
      if (dir > 0) {
        this._playChimeNotes(now, [783.99, 1046.5, 1567.98], 0.052, 0.18, 'triangle', 0.065, 3400);
        this._playToneSweep(now + 0.14, 0.92, 118.0, 32.0, 'sine', 0.135, 620);
        this._playToneSweep(now + 0.16, 1.05, 65.41, 261.63, 'sawtooth', 0.082, 2800);
        this._playNoiseBurst(now + 0.14, 1.15, 160, 3800, 0.12, 1.25);
      } else {
        this._playNoiseBurst(now, 0.8, 3400, 220, 0.095, 1.5);
        this._playToneSweep(now, 0.72, 261.63, 55.0, 'sawtooth', 0.078, 1800);
      }
    }
  }

  _triggerLaunchBreakthrough(now, intensity = 1) {
    // Hypersonic orbital sonic boom + victorious cosmic Major-9 spacecraft launch fanfare
    const amp = Math.max(0.55, Math.min(1.0, intensity));
    this._playToneSweep(now, 0.68, 145.0, 31.0, 'sine', 0.14 * amp, 540);
    this._playNoiseBurst(now, 0.75, 4200, 210, 0.115 * amp, 1.3, 0);
    this._playNoiseBurst(now + 0.04, 0.65, 280, 4400, 0.085 * amp, 1.6, 0.45);
    this._playFilteredChordSwell(
      now + 0.09,
      1.65,
      [130.81, 196.0, 261.63, 392.0, 523.25, 659.25, 987.77],
      380,
      3600,
      0.11 * amp
    );
  }

  _spawnSpatialTone({ freqStart, freqEnd, duration, wave = 'sine', peakGain = 0.05, cutoff = 2600, pan = 0, wetMix = 0.7 }) {
    if (!this.ctx || this._activeGrainCount >= 18) return;
    this._activeGrainCount += 1;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(35, freqStart), now);
    if (Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, freqEnd), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(120, cutoff), now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.015, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);

    const out = panner || env;
    if (panner) {
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      env.connect(panner);
    }
    out.connect(this.dryBus);
    if (wetMix > 0) {
      out.connect(this.reverbBus);
    }

    osc.onended = () => {
      this._activeGrainCount = Math.max(0, this._activeGrainCount - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  _spawnSpatialNoiseTick(startTime, duration, freq, peakGain, pan = 0, q = 3.5) {
    if (!this.ctx || !this.noiseBuffer || this._activeGrainCount >= 18) return;
    this._activeGrainCount += 1;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(80, freq), startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.008, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      env.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.reverbBus);
    } else {
      env.connect(this.dryBus);
    }

    src.onended = () => {
      this._activeGrainCount = Math.max(0, this._activeGrainCount - 1);
    };
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  _playNoiseBurst(startTime, duration, freqStart, freqEnd, peakGain, q = 1.8, pan = 0) {
    if (!this.noiseBuffer || !this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(60, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + duration * 0.22);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);

    if (this.ctx.createStereoPanner && Math.abs(pan) > 0.01) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      env.connect(panner);
      panner.connect(this.reverbBus);
      panner.connect(this.dryBus);
    } else {
      env.connect(this.reverbBus);
      env.connect(this.dryBus);
    }

    src.start(startTime);
    src.stop(startTime + duration + 0.04);
  }

  _playToneSweep(startTime, duration, freqStart, freqEnd, wave, peakGain, cutoff = 1800) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.12, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.reverbBus);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  _playChimeNotes(startTime, freqs, stepSec, noteDur, wave, peakGain, cutoff = 2800) {
    if (!this.ctx) return;
    freqs.forEach((freq, idx) => {
      const t = startTime + idx * stepSec;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, t);

      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peakGain, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + noteDur);

      osc.connect(filter);
      filter.connect(env);

      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.7, Math.min(0.7, (idx - (freqs.length - 1) * 0.5) * 0.35));
        env.connect(panner);
        panner.connect(this.dryBus);
        panner.connect(this.reverbBus);
      } else {
        env.connect(this.dryBus);
        env.connect(this.reverbBus);
      }

      osc.start(t);
      osc.stop(t + noteDur + 0.04);
    });
  }

  _playFilteredChordSwell(startTime, duration, freqs, cutoffStart, cutoffEnd, totalPeak) {
    if (!this.ctx) return;
    const perNote = totalPeak / Math.max(1, freqs.length);
    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoffStart, startTime);
      filter.frequency.exponentialRampToValueAtTime(cutoffEnd, startTime + duration * 0.55);

      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(perNote, startTime + duration * 0.26);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.dryBus);
      env.connect(this.reverbBus);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.06);
    });
  }

  setEra(eraId) {
    if (this.currentEra === eraId) return;
    this.currentEra = eraId;
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    if (now - this._lastTransitionCueAt > 1.1) {
      const cfg = ERA_ARPS[eraId] || ERA_ARPS.opening;
      this._playChimeNotes(now, cfg.arp.slice(0, 3), 0.065, 0.36, cfg.wave, 0.045, cfg.cutoff * 1.5);
    }
  }

  playSfx(name) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (name === 'coin') {
      this._playChimeNotes(now, [659.25, 987.77], 0.075, 0.45, 'sine', 0.095);
      return;
    }

    if (name === 'crt') {
      if (now - this._lastTransitionCueAt > 0.85) {
        this._playToneSweep(now, 0.55, 110, 220, 'triangle', 0.075, 720);
      }
      return;
    }

    if (name === 'future') {
      if (now - this._lastTransitionCueAt > 0.85) {
        this._playToneSweep(now, 0.55, 146.83, 440.0, 'sawtooth', 0.048, 2600);
        this._playChimeNotes(now + 0.04, [369.99, 554.37, 739.99, 1108.73], 0.045, 0.75, 'triangle', 0.052, 3200);
      }
      return;
    }

    if (name === 'launch') {
      this._playBridgeEntranceCue('future->finale', 1);
      this._triggerLaunchBreakthrough(now + 0.25, 1);
      return;
    }

    if (name === 'rewind') {
      this._playNoiseBurst(now, 0.52, 2400, 320, 0.075, 1.8);
      this._playChimeNotes(now, [987.77, 783.99, 659.25, 523.25], 0.06, 0.28, 'triangle', 0.065);
    }
  }
}
