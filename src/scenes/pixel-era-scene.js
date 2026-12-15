import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  attachContactShadow,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createPixelEraScene({ assetLoader, qualityPreset, chapterData, sceneManager }) {
  const group = new THREE.Group();
  group.name = 'chapter-pixel-era';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.5, 0x172554, 0xfacc15);
  stage.add(pedestal);

  const padGroup = new THREE.Group();
  padGroup.position.set(-0.08, 0.62, 0.78);
  const padHalo = createGlowHalo(0xfacc15, 1.75, 0.22);
  padGroup.add(padHalo);
  tagInteractable(padGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(padGroup);

  const retroCluster = new THREE.Group();
  retroCluster.position.set(0.0, 0.015, -0.35);
  tagInteractable(retroCluster, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(retroCluster);

  const chapterId = chapterData?.id || 'pixel-era';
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

  assetLoader.loadModel('/assets/3d/pixel-era/gamepad/gamepad_1k.gltf').then((gamepadModel) => {
    if (!gamepadModel) {
      attachModel(padGroup, buildProceduralFallbackBox(0xfacc15, 1.2, 0.25, 0.6), () => {});
      return;
    }
    attachModel(padGroup, gamepadModel, (m) => {
      enhanceMaterialsForRealism(m, 1.2);
      assetLoader.normalizeAndCenter(m, 1.38);
      m.rotation.x = 0.45;
    });
  });

  assetLoader.loadModel('/assets/3d/pixel-era/television_02/television_02_1k.gltf').then((tvModel) => {
    if (!tvModel) return;
    attachModel(retroCluster, tvModel, (m) => {
      enhanceMaterialsForRealism(m, 1.15);
      assetLoader.normalizeAndCenter(m, 1.32);
      m.position.set(0.82, 0, -0.05);
      m.rotation.y = -0.32;
      placeOnSurface(m, 0);
      attachContactShadow(m, retroCluster, 0.004, 0.64);
    });
  });

  assetLoader.loadModel('/assets/3d/pixel-era/boombox/boombox_1k.gltf').then((boomboxModel) => {
    if (!boomboxModel) return;
    attachModel(retroCluster, boomboxModel, (m) => {
      enhanceMaterialsForRealism(m, 1.15);
      assetLoader.normalizeAndCenter(m, 1.15);
      m.position.set(-0.88, 0, -0.08);
      m.rotation.y = 0.36;
      placeOnSurface(m, 0);
      attachContactShadow(m, retroCluster, 0.004, 0.62);
    });
  });

  // Glossy beveled Instanced Pixel Blocks pivoting cleanly as a group (ready at 0ms!)
  const cubeGeo = new RoundedBoxGeometry(0.145, 0.145, 0.145, 2, 0.018);
  const cubeMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.2,
    metalness: 0.38,
    clearcoat: 0.8
  });
  const blockCount = 32;
  const pixelCubes = new THREE.InstancedMesh(cubeGeo, cubeMat, blockCount);
  const palette = [0xfacc15, 0xef4444, 0x22d3ee, 0x4ade80, 0xa855f7];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < blockCount; i++) {
    const ang = (i / blockCount) * Math.PI * 2;
    const rad = 1.92 + (i % 3) * 0.32;
    const baseY = 0.3 + (i % 6) * 0.32;
    dummy.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    dummy.rotation.set(i * 0.4, ang, i * 0.25);
    dummy.updateMatrix();
    pixelCubes.setMatrixAt(i, dummy.matrix);
    pixelCubes.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  }
  pixelCubes.instanceMatrix.needsUpdate = true;
  if (pixelCubes.instanceColor) pixelCubes.instanceColor.needsUpdate = true;
  stage.add(pixelCubes);

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0xfacc15, 5.2, 0.055);
  group.add(particles);

  let localProgress = 0.5;
  let cubeOrbitAngle = 0;

  return {
    group,
    interactables: [padGroup, retroCluster],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      padGroup.position.y = 0.62 + Math.sin(elapsed * 1.4) * 0.05;
      padGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.25;
      cubeOrbitAngle += dt * (0.28 + localProgress * 0.25);
      pixelCubes.rotation.y = cubeOrbitAngle;
      pixelCubes.position.y = Math.sin(elapsed * 0.9) * 0.1;
      animateParticleField(particles, elapsed, 0.22);
    },
    dispose() {
      disposed = true;
    }
  };
}
