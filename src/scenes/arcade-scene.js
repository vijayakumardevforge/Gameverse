import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  createCanvasScreen,
  createPedestal,
  createParticleField,
  animateParticleField,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createArcadeScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-arcade';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.48, 0);
  group.add(stage);

  const grid = new THREE.GridHelper(12, 24, 0xec4899, 0x22d3ee);
  grid.position.y = -0.16;
  grid.material.transparent = true;
  grid.material.opacity = 0.4;
  stage.add(grid);

  const pedestal = createPedestal(2.5, 0x1a0830, 0xec4899);
  stage.add(pedestal);

  const [arcadeDetailed, crtTv] = await Promise.all([
    assetLoader.loadModel('/assets/3d/arcade/arcade_detailed.glb'),
    assetLoader.loadModel('/assets/3d/arcade/television_01/Television_01_1k.gltf')
  ]);

  // Left-center: Camera-facing detailed arcade cabinet with glowing Pong billboard above
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(-0.55, 0.015, 0.28);
  cabinetGroup.rotation.y = 0.24;

  if (arcadeDetailed) {
    enhanceMaterialsForRealism(arcadeDetailed, 0.9);
    assetLoader.normalizeAndCenter(arcadeDetailed, 1.95);
    arcadeDetailed.rotation.y = Math.PI / 2;
    placeOnSurface(arcadeDetailed, 0);
    cabinetGroup.add(arcadeDetailed);
  } else {
    cabinetGroup.add(buildProceduralFallbackBox(0xec4899, 0.9, 1.7, 0.9));
  }

  const pongScreen = createCanvasScreen(256, 160, (ctx, w, h, t) => {
    ctx.fillStyle = '#080316';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.fillStyle = 'rgba(236, 72, 153, 0.35)';
    for (let y = 16; y < h - 16; y += 16) {
      ctx.fillRect(w / 2 - 2, y, 4, 8);
    }

    const p1Y = 58 + Math.sin(t * 2.2) * 38;
    const p2Y = 58 + Math.cos(t * 2.0) * 38;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(20, p1Y, 8, 36);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(w - 28, p2Y, 8, 36);

    const bx = w / 2 + Math.sin(t * 2.8) * 86;
    const by = h / 2 + Math.cos(t * 3.7) * 52;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx - 5, by - 5, 10, 10);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('PONG // 1972', 78, 24);
  });

  const marqueeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 0.74),
    new THREE.MeshBasicMaterial({ map: pongScreen.texture, side: THREE.DoubleSide })
  );
  marqueeMesh.position.set(0.0, 2.38, 0);
  cabinetGroup.add(marqueeMesh);

  tagInteractable(cabinetGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(cabinetGroup);

  // Right: 1970s Wood CRT TV cleanly spaced away from arcade cabinet
  const tvGroup = new THREE.Group();
  tvGroup.position.set(0.95, 0.015, 0.05);
  tvGroup.rotation.y = -0.36;
  if (crtTv) {
    enhanceMaterialsForRealism(crtTv, 1.2);
    assetLoader.normalizeAndCenter(crtTv, 1.32);
    placeOnSurface(crtTv, 0);
    tvGroup.add(crtTv);
  } else {
    tvGroup.add(buildProceduralFallbackBox(0x92400e, 1.0, 0.9, 0.8));
  }
  tagInteractable(tvGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(tvGroup);

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x22d3ee, 5.4, 0.06);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x4c1d6e, 1.6);
  const key = new THREE.DirectionalLight(0xfdf4ff, 2.1);
  key.position.set(1.8, 3.6, 4.2);
  const neonPink = new THREE.PointLight(0xec4899, 6.4, 12);
  neonPink.position.set(-1.2, 2.4, 2.8);
  const neonCyan = new THREE.PointLight(0x22d3ee, 6.4, 12);
  neonCyan.position.set(3.4, 2.2, 2.8);
  group.add(amb, key, neonPink, neonCyan);

  let localProgress = 0.5;

  return {
    group,
    interactables: [cabinetGroup, tvGroup],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      pongScreen.update(dt, elapsed);
      if (!reducedMotion) {
        grid.position.z = ((localProgress * 2.5) % 1.0) - 0.5;
        marqueeMesh.position.y = 2.35 + Math.sin(elapsed * 2.0) * 0.07;
        animateParticleField(particles, elapsed, 0.25);
      }
    },
    dispose() {
      pongScreen.dispose();
    }
  };
}
