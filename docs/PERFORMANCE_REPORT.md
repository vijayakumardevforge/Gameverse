# GAMEVERSE — Performance & Optimization Report

## 1. Production Build Metrics (`vite build`)

Measured from `npm run build` (`vite v8.4.2`, target `es2020`):

- `dist/index.html`: `11.70 kB` (`3.78 kB` gzip)
- `dist/assets/index-*.css`: `29.77 kB` (`6.79 kB` gzip)
- `dist/assets/index-*.js`: `128.28 kB` (`39.59 kB` gzip)
- `dist/assets/motion-*.js` (GSAP + ScrollTrigger + Lenis): `137.18 kB` (`50.71 kB` gzip)
- `dist/assets/three-*.js` (Three.js + Loaders + Postprocessing): `655.81 kB` (`164.84 kB` gzip)

## 2. Asset Footprint & Lazy Loading Strategy

- **Total Local 3D/HDR/Texture Asset Repository:** `33.06 MB` across `37` curated CC0 / CC-BY 3.0 assets (`public/assets/3d/`, `public/assets/environments/`, `public/assets/textures/`), plus `8` bespoke comparison artworks (`public/assets/comparisons/*.jpg`, `5.1 MB` total, loaded per active tab).
- **Initial Load Efficiency:** The opening viewport (`#opening`) renders on a lightweight 2D logical pixel canvas (`320×180` desktop / `220×135` mobile) without blocking on 3D model downloads.
  - Observed initial ready time in headless Playwright Chromium (`vite preview` on `localhost:4173`): **`1425 ms`** (`1757.4 KB` initial local payload including background Chapter 01 warmup).
  - Full-tour transfer visiting all 7 chapters, comparison images, HDRIs, and textures measured **`27.06 MB`**; JS heap after visiting all sections and mobile resize measured **`28.04 MB`**.

## 3. Runtime Optimizations

1. **Per-Chapter Lazy Loading & Adjacent Preload (`src/core/scene-manager.js`):** Only the active chapter and immediate neighbors (`±1`) stay loaded in the Three.js scene graph, and only visible transitioning chapters are updated each frame.
2. **Explicit GPU Memory Disposal (`AssetLoader.disposeGroup` & `SceneManager.disposeChapter`):** Distant chapters (`> 2` steps away) are disposed cleanly.
3. **Instanced Rendering (`InstancedMesh` & `Points`):** Repeated pixel cubes (`36` instances in Chapter 03) and the Pixel-to-3D voxel morph cloud (`256` instances in Chapter 04) render in single-draw-call batches.
4. **Quality Mode Presets (`src/core/performance-manager.js`):**
   - `Performance`: DPR capped at `1.0`, `0.45×` particle scale, HDR reflections off, postprocessing Bloom off, antialias off (auto-selected on mobile/touch).
   - `Balanced` (Default on desktop): DPR capped at `1.5`, `0.8×` particle scale, HDR reflections on, selective HDR `UnrealBloomPass` (`threshold: 1.06`) on.
   - `High`: DPR capped at `2.0`, `1.25×` particle scale, HDR reflections and Bloom on.
5. **Visibility Tab Pause & Throttled Offscreen Displays:** Rendering pauses when hidden; procedural CRT displays redraw at ~25 FPS.

## 4. Measurement Caveats

- Automated browser verification ran inside headless Playwright Chromium using ANGLE SwiftShader (CPU software WebGL rasterization), where `#perf-readout` reported **`4 FPS`** (or `13 FPS` depending on active scene) under CPU software rendering. Hardware GPU frame rate (e.g., AMD Ryzen 7 5825U Radeon integrated graphics) was not benchmarked directly in this headless environment; visitors on low-power GPUs can switch to `Performance` mode to bypass postprocessing passes.
