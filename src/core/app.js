import historyData from '../data/gaming-history.json';
import assetManifest from '../data/asset-manifest.json';
import { PerformanceManager } from './performance-manager.js';
import { AudioManager } from './audio-manager.js';
import { AssetLoader } from './asset-loader.js';
import { SceneManager } from './scene-manager.js';
import { AnimationController } from './animation-controller.js';
import { PixelWorld } from '../scenes/pixel-world.js';
import { LoadingScreen } from '../components/loading-screen.js';
import { NavigationHUD } from '../components/navigation.js';
import { TimelineRail } from '../components/timeline.js';
import { InfoPanel } from '../components/info-panel.js';
import { ComparisonSlider } from '../components/comparison-slider.js';
import { GamingQuiz } from '../components/quiz.js';
import { EraCursor } from '../components/cursor.js';

const STORAGE_KEY = 'gameverse_progress_v1';

export class GameverseApp {
  constructor() {
    this.chapters = historyData.chapters;
    this.visitedChapters = new Set();
    this.discoveredEggs = new Set();
    this.quizCorrect = 0;

    this._loadSessionProgress();

    this.loadingScreen = new LoadingScreen();
    this.perf = new PerformanceManager();
    this.audio = new AudioManager();
    this.assetLoader = new AssetLoader();
    this.cursor = new EraCursor();
    this.cursor.reducedMotion = this.perf.reducedMotion;

    this.tooltipEl = document.getElementById('object-hover-tooltip');
    this.tooltipNameEl = document.getElementById('hover-tooltip-name');
    this.toastEl = document.getElementById('discovery-toast');
    this.toastTitleEl = document.getElementById('discovery-toast-title');
    this.toastFactEl = document.getElementById('discovery-toast-fact');
    this._toastTimer = null;
  }

  _loadSessionProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      (parsed.visited || []).forEach((id) => this.visitedChapters.add(id));
      (parsed.eggs || []).forEach((id) => this.discoveredEggs.add(id));
    } catch {
      // Ignore storage failures in strict private browsing
    }
  }

  _saveSessionProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          visited: Array.from(this.visitedChapters),
          eggs: Array.from(this.discoveredEggs)
        })
      );
    } catch {
      // Ignore
    }
  }

  async boot() {
    this.loadingScreen.setProgress(25, 'BUILDING 8-BIT WORLD...');

    this._renderChapterSections();
    this._renderCredits();

    const pixelCanvas = document.getElementById('pixel-stage');
    const webglCanvas = document.getElementById('webgl-stage');

    this.pixelWorld = new PixelWorld(pixelCanvas, (kind) => {
      if (kind === 'mascot') {
        this.audio.playSfx('blip');
        this._showMascotInfo();
      } else if (kind === 'coin') {
        this._discoverSecret(
          'egg-pixel-coin',
          'Secret Pixel Coin Found!',
          'You spotted the hidden 8-bit coin hovering over the retro hills—a nod to classic platformer collectibles.'
        );
      }
    });

    this.loadingScreen.setProgress(55, 'INITIALIZING 3D TIMELINE ENGINE...');

    this.infoPanel = new InfoPanel({
      onClose: () => {
        this.audio.playSfx('click');
        this.sceneManager.resetFocus();
      }
    });

    this.sceneManager = new SceneManager({
      canvas: webglCanvas,
      assetLoader: this.assetLoader,
      performanceManager: this.perf,
      chapters: this.chapters,
      onObjectHover: (meta, x, y) => this._handleHover(meta, x, y),
      onObjectSelect: (meta) => this._handleInspectObject(meta),
      onTransitionFrame: (pair, intensity, progress, vel) => this.audio.updateTransition(pair, intensity, progress, vel),
      onChapterScrollFrame: (chapterId, p, inner, vel) => this.audio.updateChapterMotion(chapterId, p, inner, vel)
    });

    this.hud = new NavigationHUD({
      performanceManager: this.perf,
      audioManager: this.audio,
      onQualityApplied: () => this.sceneManager.applyQuality(),
      onMotionChanged: () => this.animationController.refreshMotionPreference()
    });

    this.timeline = new TimelineRail({
      chapters: this.chapters,
      onJump: (target) => {
        this.audio.playSfx('click');
        this.animationController.scrollToTarget(target);
      }
    });

    this.comparison = new ComparisonSlider({
      mountEl: document.getElementById('comparison-mount'),
      comparisons: historyData.comparisons,
      onInteract: () => this.audio.playSfx('click')
    });

    this.quiz = new GamingQuiz({
      mountEl: document.getElementById('quiz-mount'),
      chapters: this.chapters,
      onAnswer: (correct) => {
        this.audio.playSfx(correct ? 'coin' : 'blip');
        this._renderSummaryStats();
      }
    });

    this.animationController = new AnimationController({
      pixelWorld: this.pixelWorld,
      sceneManager: this.sceneManager,
      performanceManager: this.perf,
      audioManager: this.audio,
      eraCursor: this.cursor,
      onEraChange: (payload) => this._handleEraChange(payload),
      onProgressChange: (p) => this.timeline.setProgress(p),
      onHudCompactChange: (compact) => this.hud.setCompactMode(compact)
    });

    this.animationController.init();
    this._bindGlobalControls();
    this._syncProgressUI();

    // Start warming active/opening chapters immediately at 0ms so scrolling right after refresh is instant
    this.sceneManager.warmupAllChapters(this.sceneManager.activeChapterId);
    this.loadingScreen.setProgress(100, 'PIXEL WORLD READY');
    if (window.scrollY > 40) {
      this.loadingScreen.finish(true);
    } else {
      this.loadingScreen.finish();
    }
  }

  _renderChapterSections() {
    const container = document.getElementById('chapters-container');
    if (!container) return;

    container.innerHTML = this.chapters
      .map((ch, idx) => {
        const chNumber = idx + 1;
        return `
          <section
            id="chapter-${ch.id}"
            class="story-section chapter-section"
            data-chapter-index="${chNumber}"
            data-chapter-id="${ch.id}"
            data-era="${ch.id}"
          >
            <article class="chapter-panel">
              <div class="chapter-header-row">
                <span class="chapter-era-tag">${ch.eraTag}</span>
                <span class="chapter-period-pill">${ch.period}</span>
              </div>

              ${
                ch.isSpeculative
                  ? `<div class="speculative-banner">${ch.speculativeDisclaimer}</div>`
                  : ''
              }

              <h2 class="chapter-title">${ch.title}</h2>
              <p class="chapter-summary">${ch.summary}</p>

              <div class="chapter-milestones">
                ${ch.milestones
                  .map(
                    (m) => `
                  <div class="milestone-row">
                    <div class="milestone-head">
                      <span class="milestone-title">${m.title}</span>
                      <span class="milestone-year">${m.year}</span>
                    </div>
                    <p class="milestone-detail">${m.detail}</p>
                  </div>
                `
                  )
                  .join('')}
              </div>

              <div class="chapter-fact-box">
                <strong>ARCHIVE NOTE:</strong> ${ch.interestingFact}
              </div>

              <div class="chapter-interact-bar">
                ${ch.interactiveObjects
                  .map(
                    (obj) => `
                  <button
                    type="button"
                    class="inspect-chip-btn"
                    data-inspect-chapter="${ch.id}"
                    data-inspect-id="${obj.id}"
                  >
                    <span>🔍 ${obj.name}</span>
                  </button>
                `
                  )
                  .join('')}

                ${
                  ch.easterEgg
                    ? `<button
                        type="button"
                        class="secret-egg-btn ${this.discoveredEggs.has(ch.easterEgg.id) ? 'is-found' : ''}"
                        data-egg-id="${ch.easterEgg.id}"
                        data-egg-title="${ch.easterEgg.title}"
                        data-egg-fact="${ch.easterEgg.fact}"
                      >★ ${this.discoveredEggs.has(ch.easterEgg.id) ? 'SECRET FOUND' : 'HIDDEN SIGNAL'}</button>`
                    : ''
                }
              </div>
            </article>
          </section>
        `;
      })
      .join('');

    container.querySelectorAll('[data-inspect-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chId = btn.dataset.inspectChapter;
        const objId = btn.dataset.inspectId;
        const ch = this.chapters.find((c) => c.id === chId);
        const obj = ch?.interactiveObjects.find((o) => o.id === objId);
        if (obj) {
          this._handleInspectObject({ ...obj, chapterId: chId });
        }
      });
    });

    container.querySelectorAll('[data-egg-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._discoverSecret(btn.dataset.eggId, btn.dataset.eggTitle, btn.dataset.eggFact);
        btn.classList.add('is-found');
        btn.textContent = '★ SECRET FOUND';
      });
    });
  }

  _bindGlobalControls() {
    const startBtn = document.getElementById('start-journey-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        this.audio.playSfx('coin');
        this.animationController.scrollToTarget('#chapter-beginning');
      });
    }

    const mascotBtn = document.getElementById('open-secret-hero-btn');
    if (mascotBtn) {
      mascotBtn.addEventListener('click', () => {
        this.audio.playSfx('blip');
        this._showMascotInfo();
      });
    }

    const backBtn = document.getElementById('back-to-start-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        this.audio.playSfx('rewind');
        this.animationController.scrollToTarget('#opening');
      });
    }

    const openCreditsBtn = document.getElementById('open-credits-btn');
    const creditsModal = document.getElementById('credits-modal');
    const closeCreditsBtn = document.getElementById('credits-modal-close');
    const creditsBackdrop = document.getElementById('credits-modal-backdrop');
    if (openCreditsBtn && creditsModal) {
      const closeModal = () => creditsModal.classList.add('hidden');
      openCreditsBtn.addEventListener('click', () => {
        this.audio.playSfx('click');
        creditsModal.classList.remove('hidden');
      });
      if (closeCreditsBtn) closeCreditsBtn.addEventListener('click', closeModal);
      if (creditsBackdrop) creditsBackdrop.addEventListener('click', closeModal);
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !creditsModal.classList.contains('hidden')) {
          closeModal();
        }
      });
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        this.pixelWorld.resize();
        this.sceneManager.resize();
      }, 120);
    });
  }

  _showMascotInfo() {
    this.infoPanel.open({
      name: 'BIT — 8-Bit Time Traveler',
      year: '1980s Pixel Guide',
      manufacturer: 'GAMEVERSE Original Pixel Sprite',
      category: 'PIXEL MASCOT',
      importance:
        'Before photorealistic character rigs existed, artists built unforgettable personalities out of 16×16 pixel grids and 4-color palettes.',
      facts: [
        'Rendered live on a low-resolution retro canvas with nearest-neighbor scaling so every pixel edge stays razor sharp.',
        'Click the floating golden pixel coin in the hills behind Bit to claim your first secret discovery!'
      ],
      relatedGames: ['Classic Arcade & 8-Bit Platformers']
    });
  }

  _handleHover(meta, x, y) {
    if (this.cursor) {
      this.cursor.set3DHover(Boolean(meta), meta ? 'INSPECT' : '');
    }
    if (!this.tooltipEl) return;
    if (meta) {
      this.tooltipNameEl.textContent = meta.name;
      this.tooltipEl.style.left = `${x}px`;
      this.tooltipEl.style.top = `${y}px`;
      this.tooltipEl.classList.remove('hidden');
    } else {
      this.tooltipEl.classList.add('hidden');
    }
  }

  _handleInspectObject(meta) {
    this.audio.playSfx('click');
    if (meta.id && meta.chapterId === this.sceneManager.activeChapterId) {
      this.sceneManager.focusOnObject(meta.id);
    }
    this.infoPanel.open(meta);
  }

  _handleEraChange({ era, chapterId, chapterIndex }) {
    if (chapterId) {
      this.visitedChapters.add(chapterId);
      this._saveSessionProgress();
    }

    if (era === 'opening') {
      this.hud.updateEra('198X', 'PIXEL GENESIS');
      this.timeline.setActive('opening');
    } else if (chapterId) {
      const ch = this.chapters.find((c) => c.id === chapterId);
      if (ch) {
        this.hud.updateEra(ch.period, ch.title);
        this.timeline.setActive(ch.id);
      }
    } else if (chapterIndex === 8) {
      this.hud.updateEra('1972 → 2026', 'THEN VS NOW');
      this.timeline.setActive('then-vs-now');
    } else {
      this.hud.updateEra('ARCHIVE', 'QUIZ & CREDITS');
      this.timeline.setActive('knowledge-quiz');
    }

    this._syncProgressUI();
  }

  _discoverSecret(id, title, fact) {
    this.audio.playSfx('coin');
    this.discoveredEggs.add(id);
    this._saveSessionProgress();
    this._syncProgressUI();

    if (this.toastEl && this.toastTitleEl && this.toastFactEl) {
      this.toastTitleEl.textContent = title;
      this.toastFactEl.textContent = fact;
      this.toastEl.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.toastEl.classList.add('hidden');
      }, 5200);
    }
  }

  _syncProgressUI() {
    const totalChapters = this.chapters.length;
    const totalEggs = this.chapters.filter((c) => c.easterEgg).length + 1; // +1 for opening coin
    this.hud.updateCounters(this.visitedChapters.size, totalChapters, this.discoveredEggs.size, totalEggs);
    this.timeline.markVisited(this.visitedChapters);
    this._renderSummaryStats();
  }

  _renderSummaryStats() {
    const mount = document.getElementById('journey-summary-mount');
    if (!mount) return;
    const totalEggs = this.chapters.filter((c) => c.easterEgg).length + 1;
    const quizAnswered = this.quiz ? this.quiz.answers.size : 0;
    const quizScore = this.quiz
      ? Array.from(this.quiz.answers.values()).filter((v) => v.correct).length
      : 0;

    mount.innerHTML = `
      <div class="summary-stat-card">
        <div class="summary-stat-value">${this.visitedChapters.size} / ${this.chapters.length}</div>
        <div class="summary-stat-label">Historical Chapters Explored</div>
      </div>
      <div class="summary-stat-card">
        <div class="summary-stat-value">${this.discoveredEggs.size} / ${totalEggs}</div>
        <div class="summary-stat-label">Hidden Secrets Discovered</div>
      </div>
      <div class="summary-stat-card">
        <div class="summary-stat-value">${quizScore} / ${this.chapters.length}</div>
        <div class="summary-stat-label">Quiz Accuracy (${quizAnswered} answered)</div>
      </div>
      <div class="summary-stat-card">
        <div class="summary-stat-value">${assetManifest.assets.length}</div>
        <div class="summary-stat-label">Verified Local CC0 / CC-BY Assets</div>
      </div>
    `;
  }

  _renderCredits() {
    const mount = document.getElementById('credits-mount');
    if (!mount) return;
    // Show required CC-BY 3.0 attributions first, followed by CC0 sources
    const sorted = [...assetManifest.assets].sort(
      (a, b) => Number(b.attributionRequired) - Number(a.attributionRequired)
    );
    mount.innerHTML = sorted
      .map(
        (a) => `
        <div class="credit-item">
          <strong>${a.name}</strong>
          <div>${a.creator} • ${a.license} (${a.sourcePlatform})</div>
          <a href="${a.sourceUrl}" target="_blank" rel="noopener noreferrer">Source ↗</a>
        </div>
      `
      )
      .join('');
  }
}
