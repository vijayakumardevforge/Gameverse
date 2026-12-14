import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  optimizeStaticModel,
  placeOnSurface,
  attachContactShadow,
  createCanvasScreen,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createArcadeScene({ assetLoader, qualityPreset, chapterData, sceneManager }) {
  const group = new THREE.Group();
  group.name = 'chapter-arcade';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.48, 0);
  group.add(stage);

  const grid = new THREE.GridHelper(12, 24, 0xec4899, 0x22d3ee);
  grid.position.y = -0.16;
  grid.material.transparent = true;
  grid.material.opacity = 0.36;
  stage.add(grid);

  const pedestal = createPedestal(2.5, 0x1a0830, 0xec4899);
  stage.add(pedestal);

  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(-0.55, 0.015, 0.28);
  cabinetGroup.rotation.y = 0.24;

  const pongScreen = createCanvasScreen(512, 320, (ctx, w, h, t) => {
    ctx.fillStyle = '#080316';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = 'rgba(236, 72, 153, 0.4)';
    for (let y = 32; y < h - 32; y += 28) {
      ctx.fillRect(w / 2 - 4, y, 8, 16);
    }

    const p1Y = 116 + Math.sin(t * 2.2) * 76;
    const p2Y = 116 + Math.cos(t * 2.0) * 76;
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(40, p1Y, 16, 72);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(w - 56, p2Y, 16, 72);

    const bx = w / 2 + Math.sin(t * 2.8) * 172;
    const by = h / 2 + Math.cos(t * 3.7) * 104;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx - 9, by - 9, 18, 18);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('PONG // 1972', 162, 46);
  });

  const marqueeFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.78, 0.05),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.75, clearcoat: 0.6 })
  );
  marqueeFrame.position.set(0.0, 2.38, -0.03);
  const marqueeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.14, 0.7),
    new THREE.MeshBasicMaterial({ map: pongScreen.texture })
  );
  marqueeMesh.position.set(0.0, 2.38, 0.0);
  const marqueeHalo = createGlowHalo(0xec4899, 2.1, 0.28);
  marqueeHalo.position.set(0.0, 2.38, -0.1);
  cabinetGroup.add(marqueeFrame, marqueeMesh, marqueeHalo);

  tagInteractable(cabinetGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(cabinetGroup);

  const tvGroup = new THREE.Group();
  tvGroup.position.set(0.95, 0.015, 0.05);
  tvGroup.rotation.y = -0.36;
  tagInteractable(tvGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(tvGroup);

  const chapterId = chapterData?.id || 'arcade';
  let disposed = false;

  const attachModel = (parent, model, setupFn) => {
    if (disposed) {
      if (model) assetLoader.disposeGroup(model);
      return;
    }
    if (sceneManager) {
      sceneManager.hydrateModel(chapterId, parent, model, setupFn);
    } else if (model) {
      setupFn(model);
      parent.add(model);
    }
  };

  assetLoader.loadModel('/assets/3d/arcade/arcade_detailed.glb').then((arcadeDetailed) => {
    if (!arcadeDetailed) {
      attachModel(cabinetGroup, buildProceduralFallbackBox(0xec4899, 0.9, 1.7, 0.9), () => {});
      return;
    }
    attachModel(cabinetGroup, arcadeDetailed, (m) => {
      optimizeStaticModel(m, { smoothAngle: Math.PI / 5, mergeByMaterial: true });
      enhanceMaterialsForRealism(m, 1.05, 'abs');
      m.traverse((child) => {
        if (child.isMesh && child.material && 'clearcoat' in child.material) {
          child.material.clearcoat = 0.45;
          child.material.clearcoatRoughness = 0.22;
        }
      });
      assetLoader.normalizeAndCenter(m, 1.95);
      m.rotation.y = Math.PI / 2;
      placeOnSurface(m, 0);
      attachContactShadow(m, cabinetGroup, 0.004, 0.66);
    });
  });

  assetLoader.loadModel('/assets/3d/arcade/television_01/Television_01_1k.gltf').then((crtTv) => {
    if (!crtTv) {
      attachModel(tvGroup, buildProceduralFallbackBox(0x92400e, 1.0, 0.9, 0.8), () => {});
      return;
    }
    attachModel(tvGroup, crtTv, (m) => {
      enhanceMaterialsForRealism(m, 1.2);
      assetLoader.normalizeAndCenter(m, 1.32);
      placeOnSurface(m, 0);
      attachContactShadow(m, tvGroup, 0.004, 0.62);
    });
  });

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x22d3ee, 5.4, 0.055);
  group.add(particles);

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
        const bob = 2.35 + Math.sin(elapsed * 2.0) * 0.07;
        marqueeMesh.position.y = bob;
        marqueeFrame.position.y = bob;
        marqueeHalo.position.y = bob;
        animateParticleField(particles, elapsed, 0.25);
      }
    },
    dispose() {
      disposed = true;
      pongScreen.dispose();
    }
  };
}
