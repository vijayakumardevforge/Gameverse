# GAMEVERSE — From Pixels to Reality

An interactive, scroll-driven 3D storytelling museum showcasing the evolution of video games from 1950s laboratory oscilloscopes and 8-bit pixel kingdoms to polygonal worlds, broadband multiplayer arenas, modern ray-traced consoles, and speculative futures.

## Features

- **Evolving Visual Identity:** Opens in a crisp low-resolution 8-bit pixel-art world with an animated mascot ("Bit") and transitions dynamically through CRT phosphor, neon arcade, 16-bit pixels, polygonal 3D, broadband cyber networks, cinematic PBR hardware, and holographic future aesthetics.
- **Pixel-to-3D Morph Transition (Chapter 04):** Scroll-driven instanced particle/voxel burst transforming a 2D pixel grid into a faceted 3D polyhedron.
- **22 Locally Hosted CC0 / CC-BY 3D Assets:** Real GLB/GLTF models, PBR textures, and HDRI lighting lazy-loaded per chapter with automatic disposal of distant chapters.
- **Interactive 3D Inspection & Curator Info Panels:** Click 3D objects or hardware inspect chips to focus the camera and explore release dates, makers, facts, and notable games.
- **Then vs Now Comparison Lab:** Draggable split-screen comparison across graphics, controllers, hardware, and 2D vs 3D worlds.
- **Gaming Knowledge Quiz & Hidden Secrets:** Chapter trivia with score tracking and hidden discovery Easter eggs.
- **Performance & Accessibility:** Performance / Balanced / High Quality modes, hidden-tab render pausing, mobile optimization, Reduced Motion mode, muted-by-default Web Audio soundscapes, and a 2D fallback if WebGL is unavailable.

## Running Locally

### Prerequisites
- Node.js 18+ and npm

### Install & Run Development Server
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Build & Preview
```bash
npm run build
npm run preview
```
Open `http://localhost:4173` in your browser.

## Documentation
- [Asset Credits & Licensing](./ASSET_CREDITS.md) & [Detailed Asset Manifest Docs](./docs/ASSET_CREDITS.md)
- [Historical Sources](./docs/HISTORICAL_SOURCES.md)
- [Performance Report](./docs/PERFORMANCE_REPORT.md)
- [Test Report](./docs/TEST_REPORT.md)

## License
© 2026 **vijayakumardevforge** — **All Rights Reserved** ([LICENSE](./LICENSE)).  
Source code is publicly visible for portfolio inspection and review only; copying, modifying, redistributing, or deploying the original project without written permission is prohibited. Third-party CC0 / CC-BY 3.0 assets retain their respective creator licenses ([ASSET_CREDITS.md](./ASSET_CREDITS.md)).
