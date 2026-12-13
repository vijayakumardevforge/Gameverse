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
    onProgressChange
  }) {
    this.pixelWorld = pixelWorld;
    this.sceneManager = sceneManager;
    this.perf = performanceManager;
    this.audio = audioManager;
    this.cursor = eraCursor;
    this.onEraChange = onEraChange;
    this.onProgressChange = onProgressChange;

    this.lenis = null;
    this.currentEra = 'opening';
    this.clockStart = performance.now();
    this.lastFrame = performance.now();
  }

  init() {
    this._initLenis();
    this._initSectionTriggers();
    this._startMainLoop();
  }

  _initLenis() {
    this.lenis = new Lenis({
      lerp: 0.072,
      smoothWheel: !this.perf.reducedMotion,
      wheelMultiplier: 0.88,
      touchMultiplier: 1.25
    });

    this.lenis.on('scroll', () => {
      ScrollTrigger.update();
      this.sceneManager.setScrollVelocity(this.lenis.velocity || 0);
    });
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
        start: 'top 62%',
        end: 'bottom 38%',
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

    // Fade WebGL gracefully during final comparison/quiz/credits sections
    ScrollTrigger.create({
      trigger: '#then-vs-now',
      start: 'top 75%',
      end: 'top 25%',
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        this.sceneManager.setOpacity(1 - p * 0.82);
      }
    });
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
        this.sceneManager.setOpacity(chapterIndex >= 8 ? 0.18 : 1);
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
    if (this.lenis && !this.perf.reducedMotion) {
      this.lenis.scrollTo(el, { offset: 0, duration: 1.25 });
    } else {
      el.scrollIntoView({ behavior: this.perf.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  refreshMotionPreference() {
    if (this.lenis) {
      this.lenis.options.smoothWheel = !this.perf.reducedMotion;
    }
    if (this.cursor) {
      this.cursor.reducedMotion = this.perf.reducedMotion;
    }
    ScrollTrigger.refresh();
  }

  _startMainLoop() {
    const tick = () => {
      const now = performance.now();

      if (this.lenis && !this.perf.reducedMotion) {
        this.lenis.raf(now);
      }

      if (this.perf.isTabHidden) {
        this.lastFrame = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      const elapsed = (now - this.clockStart) / 1000;
      this.lastFrame = now;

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
