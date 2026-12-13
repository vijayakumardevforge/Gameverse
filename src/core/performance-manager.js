const PRESETS = {
  performance: {
    id: 'performance',
    label: 'PERFORMANCE',
    maxDpr: 1.0,
    particleScale: 0.45,
    shadows: false,
    hdr: false,
    antialias: false
  },
  balanced: {
    id: 'balanced',
    label: 'BALANCED',
    maxDpr: 1.5,
    particleScale: 0.8,
    shadows: false,
    hdr: true,
    antialias: true
  },
  high: {
    id: 'high',
    label: 'HIGH',
    maxDpr: 2.0,
    particleScale: 1.25,
    shadows: true,
    hdr: true,
    antialias: true
  }
};

export class PerformanceManager {
  constructor() {
    this.isMobile = window.innerWidth <= 900 || 'ontouchstart' in window;
    this.mode = this.isMobile ? 'performance' : 'balanced';
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isTabHidden = document.visibilityState === 'hidden';

    this.listeners = new Set();
    this.fps = 60;
    this._frameCount = 0;
    this._lastFpsSample = performance.now();
    this._readoutEl = null;

    document.body.dataset.quality = this.mode;
    if (this.reducedMotion) {
      document.body.classList.add('reduced-motion');
    }

    document.addEventListener('visibilitychange', () => {
      this.isTabHidden = document.visibilityState === 'hidden';
      this.emit();
    });
  }

  attachReadout(el) {
    this._readoutEl = el;
  }

  getPreset() {
    return PRESETS[this.mode] || PRESETS.balanced;
  }

  getPixelRatio() {
    const preset = this.getPreset();
    return Math.min(window.devicePixelRatio || 1, preset.maxDpr);
  }

  setMode(nextMode) {
    if (!PRESETS[nextMode] || nextMode === this.mode) return;
    this.mode = nextMode;
    document.body.dataset.quality = nextMode;
    this.emit();
  }

  setReducedMotion(enabled) {
    this.reducedMotion = Boolean(enabled);
    document.body.classList.toggle('reduced-motion', this.reducedMotion);
    this.emit();
  }

  recordFrame(now) {
    this._frameCount += 1;
    const elapsed = now - this._lastFpsSample;
    if (elapsed >= 1000) {
      this.fps = Math.round((this._frameCount * 1000) / elapsed);
      this._frameCount = 0;
      this._lastFpsSample = now;
      if (this._readoutEl) {
        const tier = this.isMobile ? 'MOBILE' : 'DESKTOP';
        this._readoutEl.textContent = `FPS: ${this.fps} • ${tier} • DPR ${this.getPixelRatio().toFixed(2)}`;
      }
    }
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) {
      fn(this);
    }
  }
}
