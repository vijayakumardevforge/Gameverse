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
    this.topHud = document.getElementById('top-hud');

    this.isCompact = false;
    this.isTopHover = false;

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
        this._syncHudVisibility();
      });

      document.addEventListener('click', (e) => {
        if (!this.qualityPopover.contains(e.target) && e.target !== this.qualityBtn) {
          this.qualityPopover.classList.add('hidden');
          this.qualityBtn.setAttribute('aria-expanded', 'false');
          this._syncHudVisibility();
        }
      });
    }

    this._bindHudAutoHide();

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

  _bindHudAutoHide() {
    if (!this.topHud) return;

    document.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        const enterZone = e.clientY <= 74;
        const exitZone = e.clientY > 114 && !this.topHud.matches(':hover');
        if (!this.isTopHover && enterZone) {
          this.isTopHover = true;
          this._syncHudVisibility();
        } else if (this.isTopHover && exitZone) {
          this.isTopHover = false;
          this._syncHudVisibility();
        }
      },
      { passive: true }
    );

    this.topHud.addEventListener('mouseenter', () => {
      if (!this.isTopHover) {
        this.isTopHover = true;
        this._syncHudVisibility();
      }
    });

    this.topHud.addEventListener('mouseleave', (e) => {
      if (e.clientY > 80 && this.isTopHover) {
        this.isTopHover = false;
        this._syncHudVisibility();
      }
    });

    this.topHud.addEventListener('focusin', () => this._syncHudVisibility());
    this.topHud.addEventListener('focusout', () => {
      requestAnimationFrame(() => this._syncHudVisibility());
    });

    window.addEventListener('blur', () => {
      if (this.isTopHover) {
        this.isTopHover = false;
        this._syncHudVisibility();
      }
    });
  }

  setCompactMode(isCompact) {
    const next = Boolean(isCompact);
    if (this.isCompact === next) return;
    this.isCompact = next;
    this._syncHudVisibility();
  }

  _syncHudVisibility() {
    if (!this.topHud) return;
    const popoverOpen = Boolean(this.qualityPopover && !this.qualityPopover.classList.contains('hidden'));
    const hasFocus = this.topHud.matches(':focus-within');
    const revealed = this.isTopHover || popoverOpen || hasFocus;

    this.topHud.classList.toggle('is-compact', this.isCompact);
    this.topHud.classList.toggle('is-revealed', this.isCompact && revealed);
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
