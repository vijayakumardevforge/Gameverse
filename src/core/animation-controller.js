import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export class AnimationController {
  constructor({
    pixelWorld,
    sceneManager,
    performanceManager,
    audioManager,
    eraCursor,
    onEraChange,
    onProgressChange,
    onHudCompactChange
  }) {
    this.pixelWorld = pixelWorld;
    this.sceneManager = sceneManager;
    this.perf = performanceManager;
    this.audio = audioManager;
    this.cursor = eraCursor;
    this.onEraChange = onEraChange;
    this.onProgressChange = onProgressChange;
    this.onHudCompactChange = onHudCompactChange;

    this.lenis = null;
    this.currentEra = 'opening';
    this.clockStart = performance.now();
    this.lastFrame = performance.now();
    this._wheelBucket = 34;
    this._wheelLastTime = performance.now();
    this._heldArrowDir = 0;
    this._freeScrollStartY = Infinity;
    this._lastHudCompact = null;
  }

  init() {
    this._initLenis();
    this._initSectionTriggers();
    this._cacheChapterAnchors();
    this._initKeyboardScroll();
    ScrollTrigger.refresh();
    this._syncRestoredScrollState();
    this._syncTimelineCursor();
    this._startMainLoop();
  }

  /**
   * Immediately restores canvas visibility, active chapter, and scroll progress on boot
   * (especially critical when refreshing the browser while scrolled partway down the page).
   */
  _syncRestoredScrollState() {
    const vh = Math.max(1, window.innerHeight);
    const sections = gsap.utils.toArray('.story-section');
    let activeSec = sections[0];
    let bestOverlap = -1;

    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      const chId = sec.dataset.chapterId;
      if (chId) {
        const totalDist = vh + Math.max(1, r.height);
        const p = Math.max(0, Math.min(1, (vh - r.top) / totalDist));
        if (p > 0.01 && p < 0.99) {
          this.sceneManager.updateChapterScroll(chId, p);
        }
      }
      const overlap = Math.max(0, Math.min(r.bottom, vh * 0.6) - Math.max(r.top, vh * 0.35));
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        activeSec = sec;
      }
    }

    if (activeSec && window.scrollY > 40) {
      const era = activeSec.dataset.era || 'opening';
      const chapterId = activeSec.dataset.chapterId || null;
      const chapterIndex = Number(activeSec.dataset.chapterIndex || 0);
      this._activateSection(era, chapterId, chapterIndex);
    }
  }

  _isNormalScrollRegion() {
    return window.scrollY >= this._freeScrollStartY;
  }

  _initLenis() {
    this.lenis = new Lenis({
      lerp: 0.052,
      smoothWheel: !this.perf.reducedMotion,
      syncTouch: !this.perf.reducedMotion,
      syncTouchLerp: 0.052,
      touchInertiaExponent: 0.88,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.0,
      prevent: (node) =>
        Boolean(node?.closest?.('#info-panel, #credits-modal, .comp-slider-handle, input, textarea, select')),
      virtualScroll: (data) => {
        const evType = data.event?.type;
        if (evType !== 'wheel' && evType !== 'touchmove' && evType !== 'touchend') {
          return true;
        }

        const inNormalRegion = this._isNormalScrollRegion();
        if (evType === 'touchend') {
          this.lenis.options.syncTouchLerp = inNormalRegion ? 0.11 : 0.052;
          this.lenis.options.touchInertiaExponent = inNormalRegion ? 1.25 : 0.88;
          return true;
        }

        if (evType === 'touchmove' && Math.abs(data.deltaX) > Math.abs(data.deltaY)) {
          return true;
        }

        if (inNormalRegion) {
          this.lenis.options.lerp = 0.11;
          this.lenis.options.syncTouchLerp = 0.11;
          this.lenis.options.touchInertiaExponent = 1.25;
          return true;
        }

        this.lenis.options.lerp = 0.052;
        this.lenis.options.syncTouchLerp = 0.052;
        this.lenis.options.touchInertiaExponent = 0.88;

        const isTouch = evType === 'touchmove';
        data.deltaY *= isTouch ? 0.52 : 0.56;

        const now = performance.now();
        const dtSec = Math.min(0.18, Math.max(0.002, (now - this._wheelLastTime) / 1000));
        this._wheelLastTime = now;

        // Precision trackpads fire rapid sub-64px micro bursts; gently soften before speed limiting
        const rawAbs = Math.abs(data.event.deltaY ?? data.deltaY);
        if (!isTouch && data.event.deltaMode === 0 && rawAbs < 64) {
          data.deltaY *= 0.65;
        }

        // Strict leaky-bucket speed ceiling so fast mobile swipes, trackpad flicks, or spinning wheels
        // all travel smoothly at the same controlled cruise speed
        const maxCruisePxPerSec = Math.max(310, window.innerHeight * 0.38);
        this._wheelBucket = Math.min(34, this._wheelBucket + dtSec * maxCruisePxPerSec);
        const allowed = Math.min(Math.abs(data.deltaY), this._wheelBucket);
        this._wheelBucket -= allowed;
        data.deltaY = Math.sign(data.deltaY) * allowed;

        // Lead-ahead cap prevents momentum inertia tails from stacking targetScroll pages ahead
        if (this.lenis) {
          const maxLead = 120;
          const projectedLead = (this.lenis.targetScroll + data.deltaY) - this.lenis.animatedScroll;
          if (Math.abs(projectedLead) > maxLead) {
            const clampedTarget = this.lenis.animatedScroll + Math.sign(projectedLead) * maxLead;
            data.deltaY = clampedTarget - this.lenis.targetScroll;
          }
        }

        if (Math.abs(data.deltaY) < 0.05) {
          return false;
        }
        return true;
      }
    });

    this.lenis.on('scroll', () => {
      ScrollTrigger.update();
      this.sceneManager.setScrollVelocity(this.lenis.velocity || 0);
      this._syncTimelineCursor();
    });

    window.addEventListener(
      'scroll',
      () => {
        if (!this.lenis || this.perf.reducedMotion || !this.lenis.isScrolling) {
          ScrollTrigger.update();
          this._syncTimelineCursor();
        }
      },
      { passive: true }
    );

    ScrollTrigger.addEventListener('refresh', () => {
      this._cacheChapterAnchors();
      this._syncTimelineCursor();
    });
  }

  _cacheChapterAnchors() {
    const sections = Array.from(document.querySelectorAll('.story-section[data-chapter-id]'));
    this._chapterCenters = sections.map((sec) => {
      const rect = sec.getBoundingClientRect();
      return rect.top + window.scrollY + rect.height * 0.5;
    });

    const thenVsNow = document.getElementById('then-vs-now');
    if (thenVsNow) {
      const rect = thenVsNow.getBoundingClientRect();
      this._freeScrollStartY = Math.max(0, rect.top + window.scrollY - window.innerHeight * 0.6);
    } else {
      this._freeScrollStartY = Infinity;
    }
  }

  _syncTimelineCursor() {
    if (!this._chapterCenters || !this._chapterCenters.length || !this.sceneManager.setTimelineCursor) {
      return;
    }
    const centers = this._chapterCenters;
    const scrollPos = this.lenis && !this.perf.reducedMotion && this.lenis.isScrolling
      ? this.lenis.scroll
      : window.scrollY;
    const viewCenter = scrollPos + window.innerHeight * 0.5;
    const avgSpan = centers.length > 1
      ? (centers[centers.length - 1] - centers[0]) / (centers.length - 1)
      : window.innerHeight * 1.2;

    let cursor = 0;
    if (viewCenter <= centers[0]) {
      cursor = (viewCenter - centers[0]) / Math.max(1, avgSpan);
    } else if (viewCenter >= centers[centers.length - 1]) {
      cursor = (centers.length - 1) + (viewCenter - centers[centers.length - 1]) / Math.max(1, avgSpan);
    } else {
      for (let i = 0; i < centers.length - 1; i++) {
        if (viewCenter >= centers[i] && viewCenter <= centers[i + 1]) {
          const span = Math.max(1, centers[i + 1] - centers[i]);
          cursor = i + (viewCenter - centers[i]) / span;
          break;
        }
      }
    }
    this.sceneManager.setTimelineCursor(cursor);

    const compact = scrollPos > 80 && scrollPos < this._freeScrollStartY;
    if (this._lastHudCompact !== compact) {
      this._lastHudCompact = compact;
      if (this.onHudCompactChange) {
        this.onHudCompactChange(compact);
      }
    }
  }

  _isKeyboardScrollBlocked() {
    const active = document.activeElement;
    if (
      active &&
      (active.matches('input, textarea, select, [contenteditable], [role="slider"], .comparison-slider') ||
        active.closest('.info-panel, .credits-dialog'))
    ) {
      return true;
    }

    const infoPanel = document.getElementById('info-panel');
    const creditsModal = document.getElementById('credits-modal');
    return Boolean(
      (infoPanel && !infoPanel.classList.contains('hidden')) ||
        (creditsModal && !creditsModal.classList.contains('hidden'))
    );
  }

  _initKeyboardScroll() {
    this._heldArrowDir = 0;

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key;
      if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'PageDown' && key !== 'PageUp') {
        return;
      }
      if (this._isKeyboardScrollBlocked()) {
        this._heldArrowDir = 0;
        return;
      }

      e.preventDefault();

      if (key === 'ArrowDown' || key === 'ArrowUp') {
        const dir = key === 'ArrowDown' ? 1 : -1;
        // Ignore OS key-repeat events so holding the arrow key uses frame-rate smooth speed below
        if (e.repeat) {
          this._heldArrowDir = dir;
          return;
        }
        this._heldArrowDir = dir;
        const maxScroll = Math.max(
          0,
          this.lenis?.limit ?? (document.documentElement.scrollHeight - window.innerHeight)
        );
        const cur = this.lenis ? (this.lenis.targetScroll ?? this.lenis.scroll) : window.scrollY;
        const tapStep = this._isNormalScrollRegion() ? 170 : 85;
        const nextY = Math.max(0, Math.min(maxScroll, cur + dir * tapStep));
        if (this.lenis && !this.perf.reducedMotion) {
          this.lenis.scrollTo(nextY, { programmatic: false, lerp: this._isNormalScrollRegion() ? 0.12 : 0.065 });
        } else {
          window.scrollTo({ top: nextY, behavior: 'auto' });
        }
        return;
      }

      // PageDown / PageUp smooth jump
      const maxScroll = Math.max(
        0,
        this.lenis?.limit ?? (document.documentElement.scrollHeight - window.innerHeight)
      );
      const cur = this.lenis ? (this.lenis.targetScroll ?? this.lenis.scroll) : window.scrollY;
      const dir = key === 'PageDown' ? 1 : -1;
      const stepPx = Math.round(window.innerHeight * 0.68);
      const nextY = Math.max(0, Math.min(maxScroll, cur + dir * stepPx));
      if (this.lenis && !this.perf.reducedMotion) {
        this.lenis.scrollTo(nextY, { programmatic: false, lerp: 0.065 });
      } else {
        window.scrollTo({ top: nextY, behavior: 'auto' });
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowDown' && this._heldArrowDir > 0) this._heldArrowDir = 0;
      if (e.key === 'ArrowUp' && this._heldArrowDir < 0) this._heldArrowDir = 0;
    });

    window.addEventListener('blur', () => {
      this._heldArrowDir = 0;
    });
  }

  _tickHeldKeyboardScroll(dt) {
    if (!this._heldArrowDir) return;
    if (this._isKeyboardScrollBlocked()) {
      this._heldArrowDir = 0;
      return;
    }

    const maxScroll = Math.max(
      0,
      this.lenis?.limit ?? (document.documentElement.scrollHeight - window.innerHeight)
    );
    const inNormalRegion = this._isNormalScrollRegion();
    const cruisePxPerSec = inNormalRegion
      ? Math.max(960, window.innerHeight * 1.15)
      : Math.max(300, window.innerHeight * 0.35);

    if (this.lenis && !this.perf.reducedMotion) {
      const curTarget = this.lenis.targetScroll ?? this.lenis.animatedScroll ?? window.scrollY;
      let nextY = curTarget + this._heldArrowDir * cruisePxPerSec * dt;
      // Keep lead tightly capped in 3D era chapters; allow brisker responsiveness below
      const maxLead = inNormalRegion ? 260 : 110;
      const lead = nextY - this.lenis.animatedScroll;
      if (Math.abs(lead) > maxLead) {
        nextY = this.lenis.animatedScroll + Math.sign(lead) * maxLead;
      }
      nextY = Math.max(0, Math.min(maxScroll, nextY));
      this.lenis.scrollTo(nextY, { programmatic: false, lerp: inNormalRegion ? 0.12 : 0.068 });
    } else {
      const nextY = Math.max(0, Math.min(maxScroll, window.scrollY + this._heldArrowDir * cruisePxPerSec * dt));
      window.scrollTo({ top: nextY, behavior: 'auto' });
    }
  }

  _initSectionTriggers() {
    const sections = gsap.utils.toArray('.story-section');

    // Global progress bar trigger
    ScrollTrigger.create({
      trigger: '#story-root',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        if (this.onProgressChange) {
          this.onProgressChange(self.progress);
        }
      }
    });

    // Opening -> Chapter 01 crossfade between PixelWorld and WebGL stage
    ScrollTrigger.create({
      trigger: '#opening',
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        const pixelOpacity = Math.max(0, 1 - Math.max(0, p - 0.1) / 0.52);
        const webglOpacity = Math.min(1, Math.max(0, p - 0.14) / 0.48);
        this.pixelWorld.setOpacity(pixelOpacity);
        this.pixelWorld.setEvolution(p);
        this.sceneManager.setOpacity(webglOpacity);
      }
    });

    // Continuous scroll-linked choreography across every chapter
    sections.forEach((sec) => {
      const era = sec.dataset.era || 'opening';
      const chapterId = sec.dataset.chapterId || null;
      const chapterIndex = Number(sec.dataset.chapterIndex || 0);

      ScrollTrigger.create({
        trigger: sec,
        start: 'top 46%',
        end: 'bottom 46%',
        onEnter: () => this._activateSection(era, chapterId, chapterIndex),
        onEnterBack: () => this._activateSection(era, chapterId, chapterIndex)
      });

      if (chapterId) {
        ScrollTrigger.create({
          trigger: sec,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => this.sceneManager.updateChapterScroll(chapterId, self.progress),
          onLeave: () => this.sceneManager.updateChapterScroll(chapterId, 1),
          onLeaveBack: () => this.sceneManager.updateChapterScroll(chapterId, 0)
        });
      }

      const panel = sec.querySelector('.chapter-panel');
      if (panel && !this.perf.reducedMotion) {
        gsap.fromTo(
          panel,
          { y: 22 },
          {
            y: -6,
            ease: 'none',
            scrollTrigger: {
              trigger: sec,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.6
            }
          }
        );
      }
    });

    // Grand Finale Launch transition from Chapter 07 Stardrive into Interactive Evolution Lab
    ScrollTrigger.create({
      trigger: '#then-vs-now',
      start: 'top 72%',
      end: 'top 14%',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        this.sceneManager.setOpacity(1 - p * 0.82);
      }
    });

    const tvnCard = document.querySelector('#then-vs-now .feature-container');
    if (tvnCard && !this.perf.reducedMotion) {
      gsap.fromTo(
        tvnCard,
        { y: 58, scale: 0.93, opacity: 0.2 },
        {
          y: 0,
          scale: 1,
          opacity: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '#then-vs-now',
            start: 'top 86%',
            end: 'top 34%',
            scrub: 0.7
          }
        }
      );
    }
  }

  _activateSection(era, chapterId, chapterIndex) {
    if (era !== this.currentEra) {
      this.currentEra = era;
      document.body.dataset.era = era;
      this.audio.setEra(era);

      if (era === 'opening') {
        this.pixelWorld.setOpacity(1);
        this.sceneManager.setOpacity(0);
      } else {
        this.pixelWorld.setOpacity(0);
        if (chapterIndex < 8) {
          this.sceneManager.setOpacity(1);
        }
      }
    }

    if (chapterId) {
      this.sceneManager.activateChapter(chapterId);
      if (chapterId === 'beginning') this.audio.playSfx('crt');
      else if (chapterId === 'future') this.audio.playSfx('future');
    } else if (chapterIndex >= 8) {
      this.sceneManager.activateChapter(chapterIndex === 8 ? 'modern-era' : 'future');
    }

    if (this.onEraChange) {
      this.onEraChange({ era, chapterId, chapterIndex });
    }
  }

  scrollToTarget(selectorOrEl) {
    const el = typeof selectorOrEl === 'string' ? document.querySelector(selectorOrEl) : selectorOrEl;
    if (!el) return;
    if (el.dataset?.chapterId) {
      this.sceneManager.ensureChapterLoaded(el.dataset.chapterId);
    }
    if (this.lenis && !this.perf.reducedMotion) {
      this.lenis.scrollTo(el, { offset: 0, duration: 1.25 });
    } else {
      el.scrollIntoView({ behavior: this.perf.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  refreshMotionPreference() {
    if (this.lenis) {
      this.lenis.options.smoothWheel = !this.perf.reducedMotion;
      this.lenis.options.syncTouch = !this.perf.reducedMotion;
    }
    if (this.cursor) {
      this.cursor.reducedMotion = this.perf.reducedMotion;
    }
    ScrollTrigger.refresh();
  }

  _startMainLoop() {
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      const elapsed = (now - this.clockStart) / 1000;
      this.lastFrame = now;

      if (!this.perf.isTabHidden) {
        this._tickHeldKeyboardScroll(dt);
      }

      if (this.lenis && !this.perf.reducedMotion) {
        this.lenis.raf(now);
      }

      if (this.perf.isTabHidden) {
        return;
      }

      this.perf.recordFrame(now);
      this.pixelWorld.reducedMotion = this.perf.reducedMotion;
      this.pixelWorld.update(dt);
      this.sceneManager.update(dt, elapsed);
      if (this.cursor) {
        this.cursor.update(dt);
      }
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(500, 33);
  }
}
