import { createElement, Sparkles, Volume2, VolumeX, SlidersHorizontal } from 'lucide';

const ICON_MAP = {
  sparkles: Sparkles,
  'volume-2': Volume2,
  'volume-x': VolumeX,
  sliders: SlidersHorizontal
};

export function renderLucideIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((host) => {
    const key = host.dataset.icon;
    const iconDef = ICON_MAP[key];
    if (!iconDef) return;
    host.innerHTML = '';
    host.appendChild(createElement(iconDef));
  });
}

export class NavigationHUD {
  constructor({ performanceManager, audioManager, onQualityApplied, onMotionChanged }) {
    this.perf = performanceManager;
    this.audio = audioManager;
    this.onQualityApplied = onQualityApplied;
    this.onMotionChanged = onMotionChanged;

    this.yearEl = document.getElementById('hud-era-year');
    this.nameEl = document.getElementById('hud-era-name');
    this.progressBadge = document.getElementById('hud-progress-badge');
    this.eggBadge = document.getElementById('hud-egg-badge');
    this.audioBtn = document.getElementById('audio-toggle-btn');
    this.qualityBtn = document.getElementById('quality-menu-btn');
    this.qualityLabel = document.getElementById('quality-label');
    this.qualityPopover = document.getElementById('quality-popover');
    this.motionToggle = document.getElementById('reduced-motion-toggle');
    this.perfReadout = document.getElementById('perf-readout');

    this._init();
  }

  _init() {
    renderLucideIcons();
    this.perf.attachReadout(this.perfReadout);

    if (this.motionToggle) {
      this.motionToggle.checked = this.perf.reducedMotion;
      this.motionToggle.addEventListener('change', () => {
        this.perf.setReducedMotion(this.motionToggle.checked);
        if (this.onMotionChanged) this.onMotionChanged();
      });
    }

    if (this.audioBtn) {
      this.audioBtn.addEventListener('click', async () => {
        const enabled = await this.audio.toggle();
        this.audioBtn.setAttribute('aria-pressed', String(enabled));
        const iconSpan = this.audioBtn.querySelector('.hud-icon');
        const labelSpan = this.audioBtn.querySelector('.hud-btn-label');
        if (iconSpan) iconSpan.dataset.icon = enabled ? 'volume-2' : 'volume-x';
        if (labelSpan) labelSpan.textContent = enabled ? 'SOUND: ON' : 'SOUND: OFF';
        renderLucideIcons(this.audioBtn);
      });
    }

    if (this.qualityBtn && this.qualityPopover) {
      this.qualityBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !this.qualityPopover.classList.contains('hidden');
        this.qualityPopover.classList.toggle('hidden', isOpen);
        this.qualityBtn.setAttribute('aria-expanded', String(!isOpen));
      });

      document.addEventListener('click', (e) => {
        if (!this.qualityPopover.contains(e.target) && e.target !== this.qualityBtn) {
          this.qualityPopover.classList.add('hidden');
          this.qualityBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    this._syncQualityButtons();
    document.querySelectorAll('[data-quality-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.qualityMode;
        this.perf.setMode(mode);
        this._syncQualityButtons();
        if (this.onQualityApplied) this.onQualityApplied(mode);
      });
    });
  }

  _syncQualityButtons() {
    const preset = this.perf.getPreset();
    if (this.qualityLabel) this.qualityLabel.textContent = preset.label;
    document.querySelectorAll('[data-quality-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.qualityMode === preset.id);
    });
  }

  updateEra(yearText, titleText) {
    if (this.yearEl) this.yearEl.textContent = yearText;
    if (this.nameEl) this.nameEl.textContent = titleText;
  }

  updateCounters(visitedCount, totalChapters, foundEggs, totalEggs) {
    if (this.progressBadge) {
      this.progressBadge.textContent = `${visitedCount}/${totalChapters} ERAS`;
    }
    if (this.eggBadge) {
      this.eggBadge.textContent = `${foundEggs}/${totalEggs} SECRETS`;
    }
  }
}
