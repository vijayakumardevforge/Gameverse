import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { cacheBaseMaterials, setGroupOpacity } from '../scenes/scene-helpers.js';
import { TransitionFX } from '../scenes/transition-fx.js';
import { createBeginningScene } from '../scenes/beginning-scene.js';
import { createArcadeScene } from '../scenes/arcade-scene.js';
import { createPixelEraScene } from '../scenes/pixel-era-scene.js';
import { createRevolutionScene } from '../scenes/revolution-scene.js';
import { createOnlineScene } from '../scenes/online-scene.js';
import { createModernScene } from '../scenes/modern-scene.js';
import { createFutureScene } from '../scenes/future-scene.js';

const SCENE_BUILDERS = {
  beginning: createBeginningScene,
  arcade: createArcadeScene,
  'pixel-era': createPixelEraScene,
  '3d-revolution': createRevolutionScene,
  'online-era': createOnlineScene,
  'modern-era': createModernScene,
  future: createFutureScene
};

const CHAPTER_CAMERA_POSES = {
  beginning: { pos: [0.25, 0.95, 5.1], look: [1.15, 0.35, 0], fogColor: 0x031008, envIntensity: 0.48 },
  arcade: { pos: [0.35, 1.05, 5.35], look: [1.15, 0.45, 0], fogColor: 0x130620, envIntensity: 0.58 },
  'pixel-era': { pos: [0.45, 1.0, 5.15], look: [1.15, 0.42, 0], fogColor: 0x0e183b, envIntensity: 0.62 },
  '3d-revolution': { pos: [0.1, 1.25, 5.3], look: [1.1, 0.48, 0], fogColor: 0x0b1224, envIntensity: 0.62 },
  'online-era': { pos: [0.3, 1.12, 5.35], look: [1.15, 0.48, 0], fogColor: 0x05101c, envIntensity: 0.68 },
  'modern-era': { pos: [0.2, 0.98, 4.95], look: [1.1, 0.45, 0], fogColor: 0x07090e, envIntensity: 0.85 },
  future: { pos: [0.0, 1.08, 5.2], look: [1.1, 0.5, 0], fogColor: 0x030612, envIntensity: 0.72 }
};

// Distinct arrival & departure motion profiles for every chapter (zero "always from back" repetition)
const CHAPTER_TRANSITION_PROFILES = {
  beginning: {
    // Electron-beam vertical tube unfold -> flattens back onto CRT scan line
    enter: (u) => ({ dx: 0, dy: (1 - u) * 0.3, dz: 0, sx: 1 + (1 - u) * 0.35, sy: 0.04 + u * 0.96, sz: 1, rx: 0, ry: 0, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: u * 0.35, dz: 0, sx: 1 + u * 0.4, sy: Math.max(0.03, 1 - u * 0.97), sz: 1, rx: 0, ry: 0, rz: 0 })
  },
  arcade: {
    // Rises like a glowing arcade elevator from below -> banks and slides left
    enter: (u) => ({ dx: 0, dy: (1 - u) * -2.3, dz: 0, sx: 0.85 + u * 0.15, sy: 0.85 + u * 0.15, sz: 0.85 + u * 0.15, rx: (1 - u) * 0.28, ry: (1 - u) * 0.35, rz: 0 }),
    exit: (u) => ({ dx: u * -2.8, dy: u * 0.2, dz: u * -0.8, sx: 1 - u * 0.25, sy: 1 - u * 0.25, sz: 1 - u * 0.25, rx: 0, ry: u * -0.75, rz: u * 0.12 })
  },
  'pixel-era': {
    // Gravity cartridge drop from above -> flattens along Z into 2D pixel sheet
    enter: (u) => ({ dx: 0, dy: (1 - u) * 2.5, dz: 0, sx: 1.15 - u * 0.15, sy: 1.15 - u * 0.15, sz: 1, rx: (1 - u) * -0.2, ry: (1 - u) * -0.45, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: 0, dz: 0, sx: 1 + u * 0.2, sy: 1 + u * 0.2, sz: Math.max(0.04, 1 - u * 0.96), rx: 0, ry: u * 0.5, rz: 0 })
  },
  '3d-revolution': {
    // 2D flat plane extrudes along Z into 3D -> expands radially like geometric burst
    enter: (u) => ({ dx: 0, dy: 0, dz: (1 - u) * 0.9, sx: 0.9 + u * 0.1, sy: 0.9 + u * 0.1, sz: 0.05 + u * 0.95, rx: (1 - u) * -0.3, ry: (1 - u) * -0.95, rz: 0 }),
    exit: (u) => ({ dx: u * 0.6, dy: u * 0.3, dz: u * -1.4, sx: 1 + u * 0.45, sy: 1 + u * 0.45, sz: 1 + u * 0.45, rx: 0, ry: u * 1.4, rz: 0 })
  },
  'online-era': {
    // Sweeps horizontally from right broadband stream -> sinks cleanly into cyber floor
    enter: (u) => ({ dx: (1 - u) * 2.9, dy: 0, dz: (1 - u) * -0.6, sx: 0.55 + u * 0.45, sy: 0.55 + u * 0.45, sz: 0.55 + u * 0.45, rx: 0, ry: (1 - u) * 0.65, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: u * -2.2, dz: 0, sx: 1 - u * 0.4, sy: 1 - u * 0.4, sz: 1 - u * 0.4, rx: u * 0.25, ry: u * -0.9, rz: 0 })
  },
  'modern-era': {
    // Steadycam left orbital sweep reveal -> anti-gravity upward light-field dissolve
    enter: (u) => ({ dx: (1 - u) * -2.2, dy: (1 - u) * 0.4, dz: (1 - u) * 0.8, sx: 0.78 + u * 0.22, sy: 0.78 + u * 0.22, sz: 0.78 + u * 0.22, rx: 0, ry: (1 - u) * 1.15, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: u * 2.1, dz: 0, sx: 1 - u * 0.3, sy: 1 + u * 0.25, sz: 1 - u * 0.3, rx: 0, ry: u * 0.7, rz: 0 })
  },
  future: {
    // Singularity spin-unwind expansion -> cosmic dispersion
    enter: (u) => ({ dx: 0, dy: (1 - u) * 0.45, dz: 0, sx: 0.05 + u * 0.95, sy: 0.05 + u * 0.95, sz: 0.05 + u * 0.95, rx: 0, ry: (1 - u) * -2.6, rz: (1 - u) * 0.5 }),
    exit: (u) => ({ dx: 0, dy: u * 0.9, dz: u * -1.8, sx: 1 + u * 0.4, sy: 1 + u * 0.4, sz: 1 + u * 0.4, rx: 0, ry: u * 1.1, rz: 0 })
  }
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class SceneManager {
  constructor({ canvas, assetLoader, performanceManager, chapters, onObjectHover, onObjectSelect }) {
    this.canvas = canvas;
    this.assetLoader = assetLoader;
    this.perf = performanceManager;
    this.chapters = chapters;
    this.onObjectHover = onObjectHover;
    this.onObjectSelect = onObjectSelect;

    this.webglSupported = true;
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(0x050814);
    this.targetFogColor = new THREE.Color(0x050814);
    this.scene.fog = new THREE.FogExp2(this.fogColor.getHex(), 0.042);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 70);
    this.cameraTarget = new THREE.Vector3(1.15, 0.4, 0);
    this.baseCamPos = new THREE.Vector3(0.25, 1.0, 5.15);
    this.camera.position.copy(this.baseCamPos);

    this.loadedChapters = new Map();
    this.loadingPromises = new Map();
    this.chapterScrollMap = new Map();
    this.activeChapterId = null;
    this.chapterProgress = 0.5;
    this.smoothProgress = 0.5;
    this.scrollVelocity = 0;
    this.isFocused = false;
    this.opacity = 0;
    this.globalEnvMap = null;
    this.transitionFX = null;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.hoveredMeta = null;

    this._initRenderer();
    if (this.webglSupported) {
      this._initDepthTunnel();
      this.transitionFX = new TransitionFX(this.scene);
      this._initComposer();
      this._initGlobalHDRI();
      this._bindEvents();
    }
  }

  _initRenderer() {
    try {
      const preset = this.perf.getPreset();
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: preset.antialias,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(this.perf.getPixelRatio());
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.0;
    } catch (err) {
      console.warn('[GAMEVERSE] WebGL initialization failed, enabling fallback mode:', err);
      this.webglSupported = false;
      const fb = document.getElementById('webgl-fallback');
      if (fb) fb.classList.remove('hidden');
    }
  }

  _initComposer() {
    const preset = this.perf.getPreset();
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.perf.getPixelRatio());
    this.composer.setSize(w, h);

    const renderPass = new RenderPass(this.scene, this.camera);
    renderPass.clearAlpha = 0;
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      preset.id === 'high' ? 0.32 : 0.24,
      0.45,
      1.06
    );
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  async _initGlobalHDRI() {
    if (!this.perf.getPreset().hdr) return;
    const hdr = await this.assetLoader.loadHDRI('/assets/environments/studio_small_09_1k.hdr');
    if (!hdr || !this.renderer) return;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.globalEnvMap = pmrem.fromEquirectangular(hdr).texture;
    pmrem.dispose();
    this.scene.environment = this.globalEnvMap;
    this.scene.environmentIntensity = 0.62;
  }

  _initDepthTunnel() {
    const count = 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.6 + Math.random() * 7.5;
      positions[i * 3] = Math.cos(ang) * rad + 0.8;
      positions[i * 3 + 1] = Math.sin(ang) * rad * 0.65;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 22;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa5f3fc,
      size: 0.045,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.depthTunnel = new THREE.Points(geo, mat);
    this.scene.add(this.depthTunnel);
  }

  _bindEvents() {
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.opacity < 0.25) return;
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this._checkHover(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.opacity < 0.25) return;
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      const hit = this._raycastInteractables();
      if (hit && this.onObjectSelect) {
        this.onObjectSelect(hit.meta, hit.object);
      }
    });
  }

  _raycastInteractables() {
    if (!this.activeChapterId) return null;
    const entry = this.loadedChapters.get(this.activeChapterId);
    if (!entry || !entry.interactables || !entry.interactables.length) return null;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(entry.interactables, true);
    for (const h of hits) {
      if (h.object?.userData?.interactable) {
        return { object: h.object, meta: h.object.userData.interactable };
      }
    }
    return null;
  }

  _checkHover(clientX, clientY) {
    const hit = this._raycastInteractables();
    if (hit) {
      this.hoveredMeta = hit.meta;
      if (this.onObjectHover) this.onObjectHover(hit.meta, clientX, clientY);
    } else if (this.hoveredMeta) {
      this.hoveredMeta = null;
      if (this.onObjectHover) this.onObjectHover(null, clientX, clientY);
    }
  }

  setOpacity(val) {
    this.opacity = Math.max(0, Math.min(1, val));
    this.canvas.style.opacity = String(this.opacity);
    this.canvas.style.pointerEvents = this.opacity > 0.25 ? 'auto' : 'none';
  }

  setScrollVelocity(v) {
    this.scrollVelocity = v || 0;
  }

  resize() {
    if (!this.webglSupported || !this.renderer) return;
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const dpr = this.perf.getPixelRatio();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
    this._applyResponsiveStageOffset();
  }

  _applyResponsiveStageOffset() {
    const mobile = window.innerWidth <= 960;
    for (const entry of this.loadedChapters.values()) {
      const stage = entry.group.children[0];
      if (!stage) continue;
      stage.userData.baseX = mobile ? 0 : 1.55;
      stage.userData.baseY = mobile ? 0.78 : -0.45;
      stage.userData.baseScale = mobile ? 0.68 : 1.0;
    }
  }

  applyQuality() {
    if (!this.webglSupported || !this.renderer) return;
    const preset = this.perf.getPreset();
    const dpr = this.perf.getPixelRatio();
    this.renderer.setPixelRatio(dpr);
    if (this.composer) this.composer.setPixelRatio(dpr);
    if (this.bloomPass) {
      this.bloomPass.enabled = preset.id !== 'performance';
      this.bloomPass.strength = preset.id === 'high' ? 0.32 : 0.24;
    }
    if (preset.hdr && !this.globalEnvMap) {
      this._initGlobalHDRI();
    } else if (!preset.hdr) {
      this.scene.environment = null;
    } else if (this.globalEnvMap) {
      this.scene.environment = this.globalEnvMap;
    }
  }

  async ensureChapterLoaded(chapterId) {
    if (!this.webglSupported) return null;
    if (this.loadedChapters.has(chapterId)) return this.loadedChapters.get(chapterId);
    if (this.loadingPromises.has(chapterId)) return this.loadingPromises.get(chapterId);

    const builder = SCENE_BUILDERS[chapterId];
    const chapterData = this.chapters.find((c) => c.id === chapterId);
    if (!builder || !chapterData) return null;

    const p = builder({
      assetLoader: this.assetLoader,
      qualityPreset: this.perf.getPreset(),
      chapterData,
      renderer: this.renderer
    }).then((sceneInstance) => {
      cacheBaseMaterials(sceneInstance.group);
      this.scene.add(sceneInstance.group);
      this.loadedChapters.set(chapterId, sceneInstance);
      this.loadingPromises.delete(chapterId);
      this._applyResponsiveStageOffset();
      this._applyChapterTransform(chapterId, sceneInstance);
      return sceneInstance;
    });

    this.loadingPromises.set(chapterId, p);
    return p;
  }

  async activateChapter(chapterId) {
    if (!this.webglSupported || !SCENE_BUILDERS[chapterId]) return;
    this.activeChapterId = chapterId;

    const pose = CHAPTER_CAMERA_POSES[chapterId] || CHAPTER_CAMERA_POSES.beginning;
    this.targetFogColor.setHex(pose.fogColor);
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = pose.envIntensity;
    }

    await this.ensureChapterLoaded(chapterId);
    if (this.activeChapterId !== chapterId) return;

    // Ensure every loaded chapter reflects current scroll visibility cleanly
    for (const [id, entry] of this.loadedChapters.entries()) {
      this._applyChapterTransform(id, entry);
    }

    if (!this.isFocused) {
      const mobile = window.innerWidth <= 960;
      const targetLookX = mobile ? 0 : pose.look[0];
      const targetCamX = mobile ? 0 : pose.pos[0];
      const targetCamZ = mobile ? pose.pos[2] + 0.9 : pose.pos[2];

      if (this.perf.reducedMotion) {
        this.baseCamPos.set(targetCamX, pose.pos[1], targetCamZ);
        this.cameraTarget.set(targetLookX, pose.look[1], pose.look[2]);
      } else {
        gsap.to(this.baseCamPos, {
          x: targetCamX,
          y: pose.pos[1],
          z: targetCamZ,
          duration: 1.05,
          ease: 'power3.out',
          overwrite: 'auto'
        });
        gsap.to(this.cameraTarget, {
          x: targetLookX,
          y: pose.look[1],
          z: pose.look[2],
          duration: 1.05,
          ease: 'power3.out',
          overwrite: 'auto'
        });
      }
    }

    // Preload adjacent chapters and dispose distant ones
    const idx = this.chapters.findIndex((c) => c.id === chapterId);
    if (idx !== -1) {
      const prev = this.chapters[idx - 1];
      const next = this.chapters[idx + 1];
      if (prev) this.ensureChapterLoaded(prev.id);
      if (next) this.ensureChapterLoaded(next.id);

      for (const [id] of this.loadedChapters) {
        const otherIdx = this.chapters.findIndex((c) => c.id === id);
        if (otherIdx !== -1 && Math.abs(otherIdx - idx) > 2) {
          this.disposeChapter(id);
        }
      }
    }
  }

  updateChapterScroll(chapterId, sectionProgress) {
    const p = Math.max(0, Math.min(1, sectionProgress));
    this.chapterScrollMap.set(chapterId, p);

    if (chapterId === this.activeChapterId) {
      const inner = Math.max(0, Math.min(1, (p - 0.36) / 0.28));
      this.chapterProgress = inner;
    }

    const entry = this.loadedChapters.get(chapterId);
    if (entry) {
      const inner = Math.max(0, Math.min(1, (p - 0.36) / 0.28));
      if (typeof entry.setProgress === 'function') {
        entry.setProgress(inner);
      }
      this._applyChapterTransform(chapterId, entry);
    }

    this._updateTransitionBridge();
  }

  _updateTransitionBridge() {
    if (!this.transitionFX || this.perf.reducedMotion) return;

    // Check every adjacent chapter pair for active seam transition
    // Remember: with 120vh sections, boundary crosses screen center at p_A = 0.773 and p_B = 0.227
    let bestPair = null;
    let bestIntensity = 0;
    let bestProgress = 0;

    for (let i = 0; i < this.chapters.length - 1; i++) {
      const aId = this.chapters[i].id;
      const bId = this.chapters[i + 1].id;
      const pA = this.chapterScrollMap.get(aId) ?? 0;
      const pB = this.chapterScrollMap.get(bId) ?? 0;

      // Seam window spans pA in [0.62 .. 0.89] (equivalently pB in [0.08 .. 0.35])
      if (pA > 0.62 && pA < 0.89 && pB > 0.06 && pB < 0.36) {
        const progress = Math.max(0, Math.min(1, (pA - 0.62) / 0.27));
        const bell = Math.sin(progress * Math.PI);
        if (bell > bestIntensity) {
          bestIntensity = bell;
          bestProgress = progress;
          bestPair = `${aId}->${bId}`;
        }
      }
    }

    // Also handle Opening -> Beginning seam when beginning is entering [0.16..0.38]
    const pBeg = this.chapterScrollMap.get('beginning') ?? 0;
    if (pBeg > 0.14 && pBeg < 0.36 && bestIntensity < 0.1) {
      const progress = (pBeg - 0.14) / 0.22;
      bestIntensity = Math.sin(progress * Math.PI) * 0.85;
      bestProgress = progress;
      bestPair = 'opening->beginning';
    }

    this.transitionFX.update(bestPair, bestIntensity, bestProgress);
  }

  _applyChapterTransform(chapterId, entry) {
    let p = this.chapterScrollMap.get(chapterId);
    if (p === undefined) {
      p = chapterId === this.activeChapterId ? 0.5 : 0.0;
    }

    // Strict non-overlapping timing math for 120vh sections:
    // Outgoing finishes cleanly at p = 0.755; Incoming starts cleanly at p = 0.245!
    // At the exact boundary seam (p_out = 0.773, p_in = 0.227), NEITHER overlaps the other!
    const enter = smoothstep(0.245, 0.395, p);
    const exit = 1.0 - smoothstep(0.605, 0.755, p);
    const weight = enter * exit;

    entry.group.visible = weight > 0.01;
    if (!entry.group.visible) return;

    const stage = entry.group.children[0];
    if (stage) {
      const baseX = stage.userData.baseX ?? 1.55;
      const baseY = stage.userData.baseY ?? -0.45;
      const baseScale = stage.userData.baseScale ?? 1.0;

      if (this.perf.reducedMotion) {
        stage.position.set(baseX, baseY, 0);
        stage.scale.setScalar(baseScale);
        stage.rotation.set(0, 0, 0);
      } else {
        const profile = CHAPTER_TRANSITION_PROFILES[chapterId] || CHAPTER_TRANSITION_PROFILES.beginning;
        const eIn = profile.enter(enter);
        const eOut = profile.exit(1 - exit);

        const isEntering = enter < 0.999;
        const isExiting = exit < 0.999;

        let dx = 0, dy = 0, dz = 0;
        let sx = 1, sy = 1, sz = 1;
        let rx = 0, ry = 0, rz = 0;

        if (isEntering) {
          dx += eIn.dx; dy += eIn.dy; dz += eIn.dz;
          sx *= eIn.sx; sy *= eIn.sy; sz *= eIn.sz;
          rx += eIn.rx; ry += eIn.ry; rz += eIn.rz;
        }
        if (isExiting) {
          dx += eOut.dx; dy += eOut.dy; dz += eOut.dz;
          sx *= eOut.sx; sy *= eOut.sy; sz *= eOut.sz;
          rx += eOut.rx; ry += eOut.ry; rz += eOut.rz;
        }

        const gentlePivot = (p - 0.5) * 0.26;
        stage.position.set(baseX + dx, baseY + dy, dz);
        stage.scale.set(baseScale * sx, baseScale * sy, baseScale * sz);
        stage.rotation.set(rx, ry + gentlePivot, rz);
      }
    }

    setGroupOpacity(entry.group, weight);
  }

  focusOnObject(objectId) {
    if (!this.webglSupported || !this.activeChapterId) return;
    const entry = this.loadedChapters.get(this.activeChapterId);
    if (!entry) return;

    const targetObj = entry.interactables?.find(
      (obj) => obj.userData?.interactable?.id === objectId
    );
    if (!targetObj) return;

    const box = new THREE.Box3().setFromObject(targetObj);
    const center = new THREE.Vector3();
    box.getCenter(center);

    this.isFocused = true;
    gsap.to(this.cameraTarget, {
      x: center.x,
      y: center.y,
      z: center.z,
      duration: 0.85,
      ease: 'power3.out'
    });
    gsap.to(this.baseCamPos, {
      x: center.x - 0.55,
      y: center.y + 0.52,
      z: center.z + 2.75,
      duration: 0.85,
      ease: 'power3.out'
    });
  }

  resetFocus() {
    if (!this.isFocused) return;
    this.isFocused = false;
    if (this.activeChapterId) {
      const pose = CHAPTER_CAMERA_POSES[this.activeChapterId] || CHAPTER_CAMERA_POSES.beginning;
      const mobile = window.innerWidth <= 960;
      gsap.to(this.baseCamPos, {
        x: mobile ? 0 : pose.pos[0],
        y: pose.pos[1],
        z: mobile ? pose.pos[2] + 0.9 : pose.pos[2],
        duration: 0.85,
        ease: 'power3.out'
      });
      gsap.to(this.cameraTarget, {
        x: mobile ? 0 : pose.look[0],
        y: pose.look[1],
        z: pose.look[2],
        duration: 0.85,
        ease: 'power3.out'
      });
    }
  }

  disposeChapter(chapterId) {
    const entry = this.loadedChapters.get(chapterId);
    if (!entry) return;
    if (typeof entry.dispose === 'function') entry.dispose();
    this.scene.remove(entry.group);
    this.assetLoader.disposeGroup(entry.group);
    this.loadedChapters.delete(chapterId);
  }

  update(dt, elapsed) {
    if (!this.webglSupported || !this.renderer || this.opacity <= 0.01) return;

    this.fogColor.lerp(this.targetFogColor, Math.min(1, dt * 3.5));
    this.scene.fog.color.copy(this.fogColor);

    this.smoothProgress += (this.chapterProgress - this.smoothProgress) * Math.min(1, dt * 6);

    for (const entry of this.loadedChapters.values()) {
      if (entry.group.visible && typeof entry.update === 'function') {
        entry.update(dt, elapsed, this.perf.reducedMotion);
      }
    }

    if (this.depthTunnel && !this.perf.reducedMotion) {
      const posAttr = this.depthTunnel.geometry.attributes.position;
      const speed = 0.55 + Math.min(9, Math.abs(this.scrollVelocity) * 0.16);
      const dir = this.scrollVelocity < -0.5 ? -1 : 1;
      for (let i = 0; i < posAttr.count; i++) {
        let z = posAttr.getZ(i) + dt * speed * dir;
        if (z > 8) z = -14;
        if (z < -14) z = 8;
        posAttr.setZ(i, z);
      }
      posAttr.needsUpdate = true;
    }

    const px = !this.perf.reducedMotion && !this.isFocused && this.pointer.x > -2 ? this.pointer.x * 0.26 : 0;
    const py = !this.perf.reducedMotion && !this.isFocused && this.pointer.y > -2 ? this.pointer.y * 0.13 : 0;
    const scrollArcX = !this.perf.reducedMotion && !this.isFocused ? Math.sin((this.smoothProgress - 0.5) * Math.PI) * 0.45 : 0;
    const scrollDollyZ = !this.perf.reducedMotion && !this.isFocused ? Math.cos((this.smoothProgress - 0.5) * Math.PI) * -0.4 : 0;
    const breathY = !this.perf.reducedMotion && !this.isFocused ? Math.sin(elapsed * 0.85) * 0.04 : 0;

    this.camera.position.set(
      this.baseCamPos.x + px + scrollArcX,
      this.baseCamPos.y + py + breathY,
      this.baseCamPos.z + scrollDollyZ
    );
    this.camera.lookAt(this.cameraTarget);

    const preset = this.perf.getPreset();
    if (this.composer && preset.id !== 'performance') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
