import * as THREE from 'three';
import gsap from 'gsap';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { tagInteractable, cacheBaseMaterials, setGroupOpacity } from '../scenes/scene-helpers.js';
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
  beginning: {
    pos: [0.7, 0.96, 5.4],
    look: [1.5, 0.36, 0],
    fogColor: 0x031008,
    envIntensity: 0.54,
    hemiSky: 0x4ade80,
    hemiGround: 0x05140c,
    keyColor: 0xfef3c7,
    keyPos: [2.4, 3.6, 3.2],
    fillAColor: 0x4ade80,
    fillAPos: [-1.4, 2.0, 2.8],
    fillBColor: 0x86efac,
    fillBPos: [2.8, 2.2, -1.6]
  },
  arcade: {
    pos: [0.7, 1.05, 5.6],
    look: [1.5, 0.45, 0],
    fogColor: 0x130620,
    envIntensity: 0.64,
    hemiSky: 0x9333ea,
    hemiGround: 0x130620,
    keyColor: 0xfdf4ff,
    keyPos: [1.8, 3.6, 4.2],
    fillAColor: 0xec4899,
    fillAPos: [-1.2, 2.4, 2.8],
    fillBColor: 0x22d3ee,
    fillBPos: [3.4, 2.2, 2.8]
  },
  'pixel-era': {
    pos: [0.7, 1.02, 5.45],
    look: [1.5, 0.42, 0],
    fogColor: 0x0e183b,
    envIntensity: 0.7,
    hemiSky: 0x60a5fa,
    hemiGround: 0x0e183b,
    keyColor: 0xfffbeb,
    keyPos: [2.5, 4.5, 3.5],
    fillAColor: 0xfacc15,
    fillAPos: [-1.5, 1.8, 2.6],
    fillBColor: 0xef4444,
    fillBPos: [2.8, 2.0, 2.0]
  },
  '3d-revolution': {
    pos: [0.7, 1.24, 5.5],
    look: [1.5, 0.46, 0],
    fogColor: 0x0b1224,
    envIntensity: 0.74,
    hemiSky: 0x818cf8,
    hemiGround: 0x0b1224,
    keyColor: 0xe0f2fe,
    keyPos: [2.2, 4.2, 3.8],
    fillAColor: 0x38bdf8,
    fillAPos: [-1.5, 2.2, 2.6],
    fillBColor: 0xc084fc,
    fillBPos: [3.0, 2.4, -0.8]
  },
  'online-era': {
    pos: [0.7, 1.14, 5.6],
    look: [1.5, 0.48, 0],
    fogColor: 0x05101c,
    envIntensity: 0.76,
    hemiSky: 0x38bdf8,
    hemiGround: 0x05101c,
    keyColor: 0xe0f2fe,
    keyPos: [2.0, 3.6, 4.2],
    fillAColor: 0x0ea5e9,
    fillAPos: [1.8, 2.8, 2.8],
    fillBColor: 0x10b981,
    fillBPos: [-1.6, 1.8, 2.2]
  },
  'modern-era': {
    pos: [0.7, 1.0, 5.3],
    look: [1.5, 0.45, 0],
    fogColor: 0x07090e,
    envIntensity: 0.92,
    hemiSky: 0x94a3b8,
    hemiGround: 0x07090e,
    keyColor: 0xf8fafc,
    keyPos: [2.8, 4.2, 3.6],
    fillAColor: 0xf97316,
    fillAPos: [-2.2, 2.2, -1.0],
    fillBColor: 0x38bdf8,
    fillBPos: [2.8, 1.8, 2.8]
  },
  future: {
    pos: [0.7, 1.08, 5.55],
    look: [1.5, 0.5, 0],
    fogColor: 0x030612,
    envIntensity: 0.8,
    hemiSky: 0x67e8f9,
    hemiGround: 0x030612,
    keyColor: 0xbae6fd,
    keyPos: [2.0, 4.0, 3.2],
    fillAColor: 0x22d3ee,
    fillAPos: [0.8, 2.8, 2.6],
    fillBColor: 0xa855f7,
    fillBPos: [-1.8, 1.6, 1.2]
  }
};

// Distinct arrival & departure motion profiles per chapter — pure GPU transform choreography
const CHAPTER_TRANSITION_PROFILES = {
  beginning: {
    // Rises spinning gently from beneath glowing cathode rings without squashing geometry
    enter: (u) => ({ dx: 0, dy: (1 - u) * -2.6, dz: (1 - u) * -1.8, sx: 0.06 + u * 0.94, sy: 0.06 + u * 0.94, sz: 0.06 + u * 0.94, rx: (1 - u) * 0.16, ry: (1 - u) * 0.72, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: u * 0.3, dz: 0, sx: 1, sy: 1, sz: 1, rx: 0, ry: 0, rz: 0 })
  },
  arcade: {
    // Warps smoothly forward from tiny neon pinpoint down the synthwave grid portal
    enter: (u) => ({ dx: (1 - u) * -0.45, dy: (1 - u) * -0.95, dz: (1 - u) * -14.5, sx: 0.05 + u * 0.95, sy: 0.05 + u * 0.95, sz: 0.05 + u * 0.95, rx: (1 - u) * 0.24, ry: (1 - u) * 0.38, rz: 0 }),
    exit: (u) => ({ dx: u * -2.6, dy: u * 0.15, dz: u * -0.7, sx: Math.max(0.08, 1 - u * 0.92), sy: Math.max(0.08, 1 - u * 0.92), sz: Math.max(0.08, 1 - u * 0.92), rx: 0, ry: u * -0.7, rz: u * 0.1 })
  },
  'pixel-era': {
    // Glides smoothly DOWN from off-screen top (y = +4.05 clears top frustum completely -> zero pop-in)
    enter: (u) => ({ dx: 0, dy: (1 - u) * 4.5, dz: 0, sx: 0.72 + u * 0.28, sy: 0.72 + u * 0.28, sz: 0.72 + u * 0.28, rx: (1 - u) * -0.18, ry: (1 - u) * -0.4, rz: 0 }),
    // Smooth centered turntable spin-out shrinking uniformly into the voxel vortex (no Z-squeeze!)
    exit: (u) => ({ dx: 0, dy: u * -0.3, dz: u * -3.2, sx: Math.max(0.02, 1 - u * 0.98), sy: Math.max(0.02, 1 - u * 0.98), sz: Math.max(0.02, 1 - u * 0.98), rx: 0, ry: u * 0.95, rz: 0 })
  },
  '3d-revolution': {
    // Clean 3D orbital emergence from voxel vortex without flat Z-squeezing
    enter: (u) => ({ dx: 0, dy: (1 - u) * 0.2, dz: (1 - u) * -4.2, sx: 0.04 + u * 0.96, sy: 0.04 + u * 0.96, sz: 0.04 + u * 0.96, rx: (1 - u) * -0.22, ry: (1 - u) * -0.95, rz: 0 }),
    exit: (u) => ({ dx: u * -1.45, dy: u * 0.25, dz: u * -11.5, sx: Math.max(0.02, 1 - u * 0.98), sy: Math.max(0.02, 1 - u * 0.98), sz: Math.max(0.02, 1 - u * 0.98), rx: 0, ry: u * 1.2, rz: 0 })
  },
  'online-era': {
    // Grows smoothly from 0.02 pinpoint in right-rear deep space (zero sudden mid-air pop)
    enter: (u) => ({ dx: (1 - u) * 2.2, dy: (1 - u) * -0.35, dz: (1 - u) * -9.5, sx: 0.02 + u * 0.98, sy: 0.02 + u * 0.98, sz: 0.02 + u * 0.98, rx: 0, ry: (1 - u) * 1.05, rz: 0 }),
    exit: (u) => ({ dx: u * u * -3.2, dy: u * -0.45, dz: u * -3.5, sx: Math.max(0.02, 1 - u * 0.98), sy: Math.max(0.02, 1 - u * 0.98), sz: Math.max(0.02, 1 - u * 0.98), rx: 0, ry: u * -0.55, rz: 0 })
  },
  'modern-era': {
    // Smoothly zooms & scales from 0.02 tiny seed out of bokeh horizon (never pops in at 58% scale)
    enter: (u) => ({ dx: (1 - u) * 0.85, dy: (1 - u) * 0.2, dz: (1 - u) * -10.5, sx: 0.02 + u * 0.98, sy: 0.02 + u * 0.98, sz: 0.02 + u * 0.98, rx: (1 - u) * -0.1, ry: (1 - u) * -0.82, rz: 0 }),
    exit: (u) => ({ dx: 0, dy: u * 1.05, dz: u * -6.5, sx: Math.max(0.02, 1 - u * 0.98), sy: Math.max(0.02, 1 - u * 0.98), sz: Math.max(0.02, 1 - u * 0.98), rx: u * -0.12, ry: u * 1.05, rz: 0 })
  },
  future: {
    // Materializes seamlessly from 0.02 point inside Fresnel quantum helix
    enter: (u) => ({ dx: 0, dy: (1 - u) * -0.45, dz: (1 - u) * -6.8, sx: 0.02 + u * 0.98, sy: 0.02 + u * 0.98, sz: 0.02 + u * 0.98, rx: 0, ry: (1 - u) * -2.1, rz: (1 - u) * 0.25 }),
    // Cinema Stardrive hyper-warp cosmic ascension launch past Chapter 07 into Evolution Lab
    exit: (u) => ({ dx: 0, dy: u * 2.4, dz: u * u * -18.5, sx: Math.max(0.05, 1 - u * 0.95), sy: Math.max(0.05, 1 - u * 0.95), sz: Math.max(0.05, 1 - u * 0.95), rx: u * -0.16, ry: u * 2.6, rz: 0 })
  }
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class SceneManager {
  constructor({ canvas, assetLoader, performanceManager, chapters, onObjectHover, onObjectSelect, onTransitionFrame, onChapterScrollFrame }) {
    this.canvas = canvas;
    this.assetLoader = assetLoader;
    this.perf = performanceManager;
    this.chapters = chapters;
    this.onObjectHover = onObjectHover;
    this.onObjectSelect = onObjectSelect;
    this.onTransitionFrame = onTransitionFrame;
    this.onChapterScrollFrame = onChapterScrollFrame;

    this.webglSupported = true;
    this.renderer = null;
    this.composer = null;
    this.bloomPass = null;
    this.scene = new THREE.Scene();
    this.fogColor = new THREE.Color(0x050814);
    this.targetFogColor = new THREE.Color(0x050814);
    this.scene.fog = new THREE.FogExp2(this.fogColor.getHex(), 0.038);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 70);
    this.cameraTarget = new THREE.Vector3(1.15, 0.4, 0);
    this.baseCamPos = new THREE.Vector3(0.25, 1.0, 5.15);
    this.camera.position.copy(this.baseCamPos);

    this.isMobileViewport = window.innerWidth <= 960;
    this.loadedChapters = new Map();
    this.loadingPromises = new Map();
    this.chapterScrollMap = new Map();
    this.chapterIndexMap = new Map(this.chapters.map((c, idx) => [c.id, idx]));
    this.activeChapterId = null;
    this.timelineCursor = -1;
    this.chapterProgress = 0.5;
    this.smoothProgress = 0.5;
    this.scrollVelocity = 0;
    this.smoothVelDollyZ = 0;
    this.lastScrollAt = 0;
    this.isFocused = false;
    this.opacity = 0;
    this.globalEnvMap = null;
    this.neonEnvMap = null;
    this.transitionFX = null;
    this._tunnelTravel = 0;
    this._warmupStarted = false;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.hoveredMeta = null;

    this._initRenderer();
    if (this.webglSupported) {
      this._warmupTarget = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
      this._initGlobalLightingRig();
      this._initDepthTunnel();
      this.transitionFX = new TransitionFX(this.scene);
      this._initComposer();
      this._prewarmTransitionFX();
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
        powerPreference: 'high-performance',
        stencil: false
      });
      this.renderer.setPixelRatio(this.perf.getPixelRatio());
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
    } catch (err) {
      console.warn('[GAMEVERSE] WebGL initialization failed, enabling fallback mode:', err);
      this.webglSupported = false;
      const fb = document.getElementById('webgl-fallback');
      if (fb) fb.classList.remove('hidden');
    }
  }

  /**
   * Permanent constant-count lighting rig on this.scene so showing/hiding chapters
   * never changes light uniform counts and never triggers mid-scroll shader recompilation.
   */
  _initGlobalLightingRig() {
    // Studio-sculpted lighting contrast: crisp key, cyan-violet rim separation, rich shadow depth
    this.hemiLight = new THREE.HemisphereLight(0x60a5fa, 0x050814, 1.08);
    this.keyLight = new THREE.DirectionalLight(0xf8fafc, 2.75);
    this.keyLight.position.set(2.4, 4.0, 3.6);

    this.fillLightA = new THREE.PointLight(0x38bdf8, 5.8, 15, 1.75);
    this.fillLightA.position.set(-1.5, 2.2, 2.6);

    this.fillLightB = new THREE.PointLight(0xa855f7, 6.8, 16, 1.7);
    this.fillLightB.position.set(3.2, 2.2, -1.6);

    this._targetLightColors = {
      hemiSky: new THREE.Color(0x60a5fa),
      hemiGround: new THREE.Color(0x050814),
      keyColor: new THREE.Color(0xf8fafc),
      keyPos: new THREE.Vector3(2.4, 4.0, 3.6),
      fillAColor: new THREE.Color(0x38bdf8),
      fillAPos: new THREE.Vector3(-1.5, 2.2, 2.6),
      fillBColor: new THREE.Color(0xa855f7),
      fillBPos: new THREE.Vector3(2.8, 2.0, 2.2)
    };

    this.scene.add(this.hemiLight, this.keyLight, this.fillLightA, this.fillLightB);
  }

  _initComposer() {
    const preset = this.perf.getPreset();
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const dpr = this.perf.getPixelRatio();

    // WebGL2 multisampled HalfFloat target preserves crisp MSAA edges alongside HDR Bloom
    const rt = new THREE.WebGLRenderTarget(Math.round(w * dpr), Math.round(h * dpr), {
      type: THREE.HalfFloatType,
      samples: preset.antialias ? 4 : 0
    });

    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);

    const renderPass = new RenderPass(this.scene, this.camera);
    renderPass.clearAlpha = 0;
    this.composer.addPass(renderPass);

    // Half-res bloom target keeps blur smooth & velvet while threshold targets true emissive accents cleanly
    const bloomW = Math.max(2, Math.floor(w * 0.5));
    const bloomH = Math.max(2, Math.floor(h * 0.5));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      preset.id === 'high' ? 0.4 : 0.32,
      preset.id === 'high' ? 0.58 : 0.5,
      preset.id === 'high' ? 0.92 : 0.96
    );
    this.bloomPass.enabled = preset.id !== 'performance';
    this.composer.addPass(this.bloomPass);
    this.bloomPass.setSize(bloomW, bloomH);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  _prewarmTransitionFX() {
    if (!this.renderer || !this.transitionFX || !this._warmupTarget) return;
    const fx = this.transitionFX;
    const prev = fx.group.visible;
    fx.group.visible = true;
    fx.phosphorGroup.visible = true;
    fx.portalGroup.visible = true;
    fx.vortexMesh.visible = true;
    fx.fiberParticles.visible = true;
    fx.bokehSweep.visible = true;
    fx.quantumGroup.visible = true;
    fx.finaleGroup.visible = true;
    this.renderer.setRenderTarget(this._warmupTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    if (this.composer && this.perf.getPreset().id !== 'performance') {
      // Pre-compile UnrealBloomPass + OutputPass shaders silently during boot
      this.composer.render();
      this.renderer.clear();
    }
    fx.group.visible = prev;
  }

  async _initGlobalHDRI() {
    if (!this.perf.getPreset().hdr || this.globalEnvMap) return;
    const hdr = await this.assetLoader.loadHDRI('/assets/environments/studio_small_09_1k.hdr');
    if (!hdr || !this.renderer) return;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.globalEnvMap = pmrem.fromEquirectangular(hdr).texture;
    pmrem.dispose();
    this.scene.environment = this.globalEnvMap;
    this.scene.environmentIntensity = 0.72;
  }

  /**
   * Zero-CPU GPU shader depth field — scrolls smoothly without uploading vertex buffers per frame.
   */
  _initDepthTunnel() {
    const count = 170;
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

    this.tunnelUniforms = {
      uTravel: { value: 0 },
      uColor: { value: new THREE.Color(0xa5f3fc) },
      uOpacity: { value: 0.45 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.tunnelUniforms,
      vertexShader: `
        uniform float uTravel;
        varying float vFade;
        void main() {
          vec3 p = position;
          float span = 22.0;
          p.z = mod(p.z + uTravel + 14.0, span) - 14.0;
          vFade = smoothstep(-14.0, -7.0, p.z) * (1.0 - smoothstep(4.5, 8.0, p.z));
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 11.0 / max(1.0, -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vFade;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float d = length(c);
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.05, d) * uOpacity * vFade;
          gl_FragColor = vec4(uColor, a);
        }
      `,
      transparent: true,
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
    if (Math.abs(this.scrollVelocity) > 0.05) {
      this.lastScrollAt = performance.now();
    }
  }

  resize() {
    if (!this.webglSupported || !this.renderer) return;
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.isMobileViewport = w <= 960;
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
      this.bloomPass.setSize(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5)));
    }
    this._applyResponsiveStageOffset();
  }

  _applyResponsiveStageOffset() {
    const mobile = this.isMobileViewport;
    for (const entry of this.loadedChapters.values()) {
      const stage = entry.group.children[0];
      if (!stage) continue;
      stage.userData.baseX = mobile ? 0 : 2.08;
      stage.userData.baseY = mobile ? 0.78 : -0.45;
      stage.userData.baseScale = mobile ? 0.68 : 0.94;
    }
  }

  applyQuality() {
    if (!this.webglSupported || !this.renderer) return;
    const preset = this.perf.getPreset();
    const dpr = this.perf.getPixelRatio();
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.renderer.setPixelRatio(dpr);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = preset.id !== 'performance';
      this.bloomPass.strength = preset.id === 'high' ? 0.4 : 0.32;
      this.bloomPass.radius = preset.id === 'high' ? 0.58 : 0.5;
      this.bloomPass.threshold = preset.id === 'high' ? 0.92 : 0.96;
      this.bloomPass.setSize(Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5)));
    }
    if (preset.hdr && !this.globalEnvMap) {
      this._initGlobalHDRI();
    } else if (!preset.hdr) {
      this.scene.environment = null;
    } else if (this.globalEnvMap) {
      this.scene.environment = this.globalEnvMap;
    }
  }

  _waitUntilScrollCalm() {
    return new Promise((resolve) => {
      const check = () => {
        const idleMs = performance.now() - this.lastScrollAt;
        if (Math.abs(this.scrollVelocity) < 0.12 && (this.lastScrollAt === 0 || idleMs > 520)) {
          resolve();
        } else {
          setTimeout(check, 160);
        }
      };
      check();
    });
  }

  /**
   * Immediately loads the active/nearest chapters on boot (no scroll-idle stalls),
   * then preloads the remaining chapters concurrently in nearest-first waves.
   */
  warmupAllChapters(priorityChapterId = null) {
    if (this._warmupStarted || !this.webglSupported) return;
    this._warmupStarted = true;
    const ids = this.chapters.map((c) => c.id);
    const startId = priorityChapterId || this.activeChapterId || ids[0];
    const centerIdx = Math.max(0, ids.indexOf(startId));

    // Order chapters outward from the visitor's current scroll location
    const ordered = [];
    const seen = new Set();
    for (let offset = 0; offset < ids.length; offset++) {
      for (const candidateIdx of [centerIdx + offset, centerIdx - offset]) {
        if (candidateIdx >= 0 && candidateIdx < ids.length && !seen.has(ids[candidateIdx])) {
          seen.add(ids[candidateIdx]);
          ordered.push(ids[candidateIdx]);
        }
      }
    }

    // Boot wave: immediately fetch & build the visible chapter + immediate next chapter in parallel
    const immediatePair = ordered.slice(0, 2);
    const remaining = ordered.slice(2);
    const bootLoads = immediatePair.map((id) => this.ensureChapterLoaded(id));

    Promise.all(bootLoads).then(() => {
      // Load remaining chapters in parallel pairs staggered cleanly across frames (never waiting on scroll idle)
      let idx = 0;
      const loadWave = () => {
        if (idx >= remaining.length) return;
        const batch = remaining.slice(idx, idx + 2);
        idx += batch.length;
        Promise.all(batch.map((id) => this.ensureChapterLoaded(id))).then(() => {
          if (idx < remaining.length) {
            requestAnimationFrame(() => setTimeout(loadWave, 24));
          }
        });
      };
      requestAnimationFrame(loadWave);
    });
  }

  async _prewarmChapterTexturesAndShaders(sceneInstance, { yieldFrames = true } = {}) {
    if (!this.renderer || !sceneInstance?.group) return;
    const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
    const seenTextures = [];
    const seenSet = new Set();

    sceneInstance.group.traverse((child) => {
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (!mat) continue;
          for (const key of Object.keys(mat)) {
            const val = mat[key];
            if (val && val.isTexture && !seenSet.has(val)) {
              seenSet.add(val);
              seenTextures.push(val);
            }
          }
        }
      }
    });

    for (let i = 0; i < seenTextures.length; i++) {
      this.renderer.initTexture(seenTextures[i]);
      if (yieldFrames && i % 2 === 1 && i < seenTextures.length - 1) {
        await nextFrame();
      }
    }

    if (typeof this.renderer.compileAsync === 'function') {
      await this.renderer.compileAsync(sceneInstance.group, this.camera, this.scene).catch(() => {});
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
      renderer: this.renderer,
      sceneManager: this
    }).then(async (sceneInstance) => {
      cacheBaseMaterials(sceneInstance.group);
      sceneInstance.group.visible = false;
      this.scene.add(sceneInstance.group);

      // Register & position immediately at latest scroll progress so objects appear on the very next frame
      this.loadedChapters.set(chapterId, sceneInstance);
      this.loadingPromises.delete(chapterId);
      this._applyResponsiveStageOffset();

      const latestP = this.chapterScrollMap.get(chapterId);
      if (latestP !== undefined && typeof sceneInstance.setProgress === 'function') {
        sceneInstance.setProgress(Math.max(0, Math.min(1, (latestP - 0.36) / 0.28)));
      }
      this._applyChapterTransform(chapterId, sceneInstance);

      const isVisibleNow =
        chapterId === this.activeChapterId ||
        (latestP !== undefined && latestP > 0.02 && latestP < 0.96);
      if (isVisibleNow) {
        this._prewarmChapterTexturesAndShaders(sceneInstance, { yieldFrames: false });
      } else {
        await this._prewarmChapterTexturesAndShaders(sceneInstance, { yieldFrames: true });
      }
      return sceneInstance;
    });

    this.loadingPromises.set(chapterId, p);
    return p;
  }

  async activateChapter(chapterId) {
    if (!this.webglSupported || !SCENE_BUILDERS[chapterId]) return;
    this.activeChapterId = chapterId;
    const curScrollP = this.chapterScrollMap.get(chapterId) ?? 0;
    this.chapterProgress = Math.max(0, Math.min(1, (curScrollP - 0.36) / 0.28));

    const pose = CHAPTER_CAMERA_POSES[chapterId] || CHAPTER_CAMERA_POSES.beginning;
    this.targetFogColor.setHex(pose.fogColor);
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = pose.envIntensity;
    }

    if (this._targetLightColors) {
      this._targetLightColors.hemiSky.setHex(pose.hemiSky);
      this._targetLightColors.hemiGround.setHex(pose.hemiGround);
      this._targetLightColors.keyColor.setHex(pose.keyColor);
      this._targetLightColors.keyPos.set(...pose.keyPos);
      this._targetLightColors.fillAColor.setHex(pose.fillAColor);
      this._targetLightColors.fillAPos.set(...pose.fillAPos);
      this._targetLightColors.fillBColor.setHex(pose.fillBColor);
      this._targetLightColors.fillBPos.set(...pose.fillBPos);
    }

    await this.ensureChapterLoaded(chapterId);
    if (this.activeChapterId !== chapterId) return;

    // Immediately queue the next chapter down the corridor so it renders visibly ahead in -Z
    const curIdx = this.chapterIndexMap.get(chapterId) ?? 0;
    const nextChapter = this.chapters[curIdx + 1];
    if (nextChapter && !this.loadedChapters.has(nextChapter.id)) {
      this.ensureChapterLoaded(nextChapter.id);
    }

    for (const [id, entry] of this.loadedChapters.entries()) {
      this._applyChapterTransform(id, entry);
    }

    if (!this.isFocused) {
      const mobile = this.isMobileViewport;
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
          duration: 1.0,
          ease: 'power3.out',
          overwrite: 'auto'
        });
        gsap.to(this.cameraTarget, {
          x: targetLookX,
          y: pose.look[1],
          z: pose.look[2],
          duration: 1.0,
          ease: 'power3.out',
          overwrite: 'auto'
        });
      }
    }

    // Prioritize adjacent chapters once active scroll pauses; on mobile free distant GPU chapters
    const idx = this.chapters.findIndex((c) => c.id === chapterId);
    if (idx !== -1) {
      clearTimeout(this._adjPreloadTimer);
      this._adjPreloadTimer = setTimeout(async () => {
        if (this.activeChapterId !== chapterId) return;
        await this._waitUntilScrollCalm();
        if (this.activeChapterId !== chapterId) return;
        const prev = this.chapters[idx - 1];
        const next = this.chapters[idx + 1];
        if (prev && !this.loadedChapters.has(prev.id)) await this.ensureChapterLoaded(prev.id);
        if (next && !this.loadedChapters.has(next.id)) await this.ensureChapterLoaded(next.id);
      }, 360);

      if (this.perf.isMobile) {
        for (const [id] of this.loadedChapters) {
          const otherIdx = this.chapters.findIndex((c) => c.id === id);
          if (otherIdx !== -1 && Math.abs(otherIdx - idx) > 2) {
            this.disposeChapter(id);
          }
        }
      }
    }
  }

  updateChapterScroll(chapterId, sectionProgress) {
    this.lastScrollAt = performance.now();
    const p = Math.max(0, Math.min(1, sectionProgress));
    this.chapterScrollMap.set(chapterId, p);

    if (p > 0.01 && p < 0.96 && !this.loadedChapters.has(chapterId)) {
      this.ensureChapterLoaded(chapterId);
      const curIdx = this.chapterIndexMap.get(chapterId) ?? 0;
      const nextCh = this.chapters[curIdx + 1];
      if (nextCh && !this.loadedChapters.has(nextCh.id)) {
        this.ensureChapterLoaded(nextCh.id);
      }
    }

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

    let bestPair = null;
    let bestIntensity = 0;
    let bestProgress = 0;

    for (let i = 0; i < this.chapters.length - 1; i++) {
      const aId = this.chapters[i].id;
      const bId = this.chapters[i + 1].id;
      const pA = this.chapterScrollMap.get(aId) ?? 0;
      const pB = this.chapterScrollMap.get(bId) ?? 0;

      const minA = aId === 'beginning' ? 0.56 : 0.62;
      const minB = aId === 'beginning' ? 0.02 : 0.06;
      if (pA > minA && pA < 0.89 && pB > minB && pB < 0.38) {
        const progress = Math.max(0, Math.min(1, (pA - minA) / (0.89 - minA)));
        const bell = Math.sin(progress * Math.PI);
        if (bell > bestIntensity) {
          bestIntensity = bell;
          bestProgress = progress;
          bestPair = `${aId}->${bId}`;
        }
      }
    }

    const pBeg = this.chapterScrollMap.get('beginning') ?? 0;
    if (pBeg > 0.14 && pBeg < 0.36 && bestIntensity < 0.1) {
      const progress = (pBeg - 0.14) / 0.22;
      bestIntensity = Math.sin(progress * Math.PI) * 0.85;
      bestProgress = progress;
      bestPair = 'opening->beginning';
    }

    this._finaleIntensity = 0;

    const pFut = this.chapterScrollMap.get('future') ?? 0;
    if (pFut > 0.56 && pFut < 0.96 && bestIntensity < 0.1) {
      const progress = Math.max(0, Math.min(1, (pFut - 0.56) / 0.4));
      bestIntensity = Math.sin(progress * Math.PI) * 0.98;
      bestProgress = progress;
      bestPair = 'future->finale';
      this._finaleIntensity = bestIntensity;
    }

    this._activeBridgeIntensity = bestIntensity;
    this.transitionFX.update(bestPair, bestIntensity, bestProgress, this.isMobileViewport);
    if (this.onTransitionFrame) {
      this.onTransitionFrame(bestPair, bestIntensity, bestProgress, this.scrollVelocity);
    }
    if (this.onChapterScrollFrame && (!bestPair || bestIntensity <= 0.03) && this.activeChapterId) {
      const activeP = this.chapterScrollMap.get(this.activeChapterId) ?? 0;
      const activeInner = Math.max(0, Math.min(1, (activeP - 0.36) / 0.28));
      this.onChapterScrollFrame(this.activeChapterId, activeP, activeInner, this.scrollVelocity);
    }
  }

  setTimelineCursor(cursor) {
    this.timelineCursor = cursor;
    for (const [id, entry] of this.loadedChapters.entries()) {
      this._applyChapterTransform(id, entry);
    }
    this._updateTransitionBridge();
  }

  _applyChapterTransform(chapterId, entry) {
    const idx = this.chapterIndexMap.get(chapterId) ?? 0;
    const cursor = this.timelineCursor >= -2
      ? this.timelineCursor
      : (this.chapterIndexMap.get(this.activeChapterId) ?? 0);
    const delta = idx - cursor;

    let p = this.chapterScrollMap.get(chapterId);
    if (p === undefined) {
      p = chapterId === this.activeChapterId ? 0.5 : 0.0;
    }

    const stage = entry.group.children[0];
    const mobile = this.isMobileViewport;
    const baseX = stage ? (stage.userData.baseX ?? (mobile ? 0 : 2.08)) : 2.08;
    const baseY = stage ? (stage.userData.baseY ?? (mobile ? 0.78 : -0.45)) : -0.45;
    const baseScale = stage ? (stage.userData.baseScale ?? (mobile ? 0.68 : 0.94)) : 0.94;

    // 1) CHAPTER 01 ("The Beginning") exiting into Chapter 02: close-up Z fly-past past camera lens
    if (chapterId === 'beginning' && delta < 0 && !this.perf.reducedMotion) {
      const isVisible = delta >= -0.78;
      entry.group.visible = isVisible;
      if (!isVisible) return;

      const weight = delta < -0.42 ? 1.0 - smoothstep(0.42, 0.76, -delta) : 1.0;
      if (stage) {
        const pass = smoothstep(0.0, 0.76, -delta);
        const dz = pass * 6.5;
        const dx = (mobile ? 1.32 : 2.15) * Math.pow(pass, 1.25);
        const dy = -0.14 * pass;
        const scaleMult = 1.0 + pass * 0.08;
        const gentlePivot = (p - 0.5) * 0.24;
        stage.position.set(baseX + dx, baseY + dy, dz);
        stage.scale.setScalar(Math.max(0.02, baseScale * scaleMult));
        stage.rotation.set(0, pass * 0.22 + gentlePivot, 0);
      }

      if (Math.abs((entry._lastWeight ?? -1) - weight) > 0.004) {
        entry._lastWeight = weight;
        setGroupOpacity(entry.group, weight);
      }
      return;
    }

    // 2) ALL OTHER CHAPTERS & ENTRANCES (tight continuity with zero empty black voids!)
    const enterStart = chapterId === 'beginning' ? 0.19 : (chapterId === 'arcade' ? 0.245 : 0.22);
    const enterEnd = chapterId === 'beginning' ? 0.40 : 0.42;
    const exitStart = chapterId === 'future' ? 0.58 : 0.58;
    const exitEnd = chapterId === 'future' ? 0.88 : 0.79;
    const enter = smoothstep(enterStart, enterEnd, p);
    const exit = 1.0 - smoothstep(exitStart, exitEnd, p);
    const weight = enter * exit;

    entry.group.visible = weight > 0.01;
    if (!entry.group.visible) return;

    if (stage) {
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

        let dx = 0;
        let dy = 0;
        let dz = 0;
        let sx = 1;
        let sy = 1;
        let sz = 1;
        let rx = 0;
        let ry = 0;
        let rz = 0;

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
        stage.scale.set(
          Math.max(0.002, baseScale * sx),
          Math.max(0.002, baseScale * sy),
          Math.max(0.002, baseScale * sz)
        );
        stage.rotation.set(rx, ry + gentlePivot, rz);
      }
    }

    if (Math.abs((entry._lastWeight ?? -1) - weight) > 0.004) {
      entry._lastWeight = weight;
      setGroupOpacity(entry.group, weight);
    }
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
      const mobile = this.isMobileViewport;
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

  /**
   * Attaches an asynchronously loaded GLTF/GLB model directly into an already-live chapter
   * container with material opacity/emissive sync and zero blocking on scene appearance.
   */
  hydrateModel(chapterId, parentGroup, modelObj, setupFn) {
    if (!modelObj || !parentGroup) return;
    const entry = this.loadedChapters.get(chapterId);
    if (entry?._disposed) {
      this.assetLoader.disposeGroup(modelObj);
      return;
    }

    if (typeof setupFn === 'function') {
      setupFn(modelObj);
    }
    if (parentGroup.userData?.interactable) {
      tagInteractable(modelObj, parentGroup.userData.interactable);
    }

    cacheBaseMaterials(modelObj);
    parentGroup.add(modelObj);

    if (entry) {
      cacheBaseMaterials(entry.group);
      if (entry._lastWeight !== undefined) {
        setGroupOpacity(modelObj, entry._lastWeight);
      }
    }

    this._prewarmChapterTexturesAndShaders(
      { group: modelObj },
      { yieldFrames: chapterId !== this.activeChapterId }
    );
  }

  disposeChapter(chapterId) {
    const entry = this.loadedChapters.get(chapterId);
    if (!entry) return;
    entry._disposed = true;
    if (typeof entry.dispose === 'function') entry.dispose();
    this.scene.remove(entry.group);
    this.assetLoader.disposeGroup(entry.group);
    this.loadedChapters.delete(chapterId);
  }

  update(dt, elapsed) {
    if (!this.webglSupported || !this.renderer || this.opacity <= 0.01) return;

    const lightLerp = Math.min(1, dt * 4.2);
    this.fogColor.lerp(this.targetFogColor, lightLerp);
    this.scene.fog.color.copy(this.fogColor);

    if (this._targetLightColors) {
      this.hemiLight.color.lerp(this._targetLightColors.hemiSky, lightLerp);
      this.hemiLight.groundColor.lerp(this._targetLightColors.hemiGround, lightLerp);
      this.keyLight.color.lerp(this._targetLightColors.keyColor, lightLerp);
      this.keyLight.position.lerp(this._targetLightColors.keyPos, lightLerp);
      this.fillLightA.color.lerp(this._targetLightColors.fillAColor, lightLerp);
      this.fillLightA.position.lerp(this._targetLightColors.fillAPos, lightLerp);
      this.fillLightB.color.lerp(this._targetLightColors.fillBColor, lightLerp);
      this.fillLightB.position.lerp(this._targetLightColors.fillBPos, lightLerp);
    }

    this.smoothProgress += (this.chapterProgress - this.smoothProgress) * Math.min(1, dt * 6);

    for (const entry of this.loadedChapters.values()) {
      if (entry.group.visible && typeof entry.update === 'function') {
        entry.update(dt, elapsed, this.perf.reducedMotion);
      }
    }

    if (this.tunnelUniforms && !this.perf.reducedMotion) {
      const warpBoost = (this._finaleIntensity || 0) * 4.8;
      const speed = 0.55 + Math.min(9, Math.abs(this.scrollVelocity) * 0.16) + warpBoost;
      const dir = this.scrollVelocity < -0.5 ? -1 : 1;
      this._tunnelTravel += dt * speed * dir;
      this.tunnelUniforms.uTravel.value = this._tunnelTravel;
    }

    const targetFov = 42 + (!this.perf.reducedMotion && !this.isFocused ? (this._finaleIntensity || 0) * 5.2 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    const px = !this.perf.reducedMotion && !this.isFocused && this.pointer.x > -2 ? this.pointer.x * 0.24 : 0;
    const py = !this.perf.reducedMotion && !this.isFocused && this.pointer.y > -2 ? this.pointer.y * 0.12 : 0;
    // Boundary-zero sinusoidal arc smoothed to 0 across transitions so camera never jerks sideways between chapters
    const bridgeDamp = 1 - Math.min(1, (this._activeBridgeIntensity || 0) * 1.45);
    const scrollArcX = !this.perf.reducedMotion && !this.isFocused
      ? Math.sin(this.smoothProgress * Math.PI * 2.0) * 0.14 * bridgeDamp
      : 0;
    const scrollDollyZ = !this.perf.reducedMotion && !this.isFocused ? Math.cos((this.smoothProgress - 0.5) * Math.PI) * -0.32 : 0;
    const targetVelDolly = !this.perf.reducedMotion && !this.isFocused
      ? Math.max(-0.42, Math.min(0.42, -this.scrollVelocity * 0.018))
      : 0;
    this.smoothVelDollyZ += (targetVelDolly - this.smoothVelDollyZ) * Math.min(1, dt * 5.2);
    const breathY = !this.perf.reducedMotion && !this.isFocused ? Math.sin(elapsed * 0.85) * 0.032 : 0;

    this.camera.position.set(
      this.baseCamPos.x + px + scrollArcX,
      this.baseCamPos.y + py + breathY,
      this.baseCamPos.z + scrollDollyZ + this.smoothVelDollyZ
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
