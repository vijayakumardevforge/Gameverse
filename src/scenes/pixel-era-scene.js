import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  createPedestal,
  createParticleField,
  animateParticleField,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createPixelEraScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-pixel-era';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.5, 0x172554, 0xfacc15);
  stage.add(pedestal);

  const [gamepadModel, tvModel, boomboxModel] = await Promise.all([
    assetLoader.loadModel('/assets/3d/pixel-era/gamepad/gamepad_1k.gltf'),
    assetLoader.loadModel('/assets/3d/pixel-era/television_02/television_02_1k.gltf'),
    assetLoader.loadModel('/assets/3d/pixel-era/boombox/boombox_1k.gltf')
  ]);

  // Front-center Rotating 8-Bit Gamepad (clear of TV & boombox behind it)
  const padGroup = new THREE.Group();
  padGroup.position.set(-0.08, 0.62, 0.78);
  if (gamepadModel) {
    enhanceMaterialsForRealism(gamepadModel, 1.15);
    assetLoader.normalizeAndCenter(gamepadModel, 1.38);
    gamepadModel.rotation.x = 0.45;
    padGroup.add(gamepadModel);
  } else {
    padGroup.add(buildProceduralFallbackBox(0xfacc15, 1.2, 0.25, 0.6));
  }
  tagInteractable(padGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(padGroup);

  // Rear: Retro CRT TV (Right) + 1980s Boombox (Left) cleanly separated
  const retroCluster = new THREE.Group();
  retroCluster.position.set(0.0, 0.015, -0.35);

  if (tvModel) {
    enhanceMaterialsForRealism(tvModel, 1.15);
    assetLoader.normalizeAndCenter(tvModel, 1.32);
    tvModel.position.set(0.82, 0, -0.05);
    tvModel.rotation.y = -0.32;
    placeOnSurface(tvModel, 0);
    retroCluster.add(tvModel);
  }
  if (boomboxModel) {
    enhanceMaterialsForRealism(boomboxModel, 1.15);
    assetLoader.normalizeAndCenter(boomboxModel, 1.15);
    boomboxModel.position.set(-0.88, 0, -0.08);
    boomboxModel.rotation.y = 0.36;
    placeOnSurface(boomboxModel, 0);
    retroCluster.add(boomboxModel);
  }
  tagInteractable(retroCluster, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(retroCluster);

  // Glossy Instanced Pixel Cubes spiraling outward as scroll advances
  const cubeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const cubeMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.75
  });
  const blockCount = 36;
  const pixelCubes = new THREE.InstancedMesh(cubeGeo, cubeMat, blockCount);
  const palette = [0xfacc15, 0xef4444, 0x22d3ee, 0x4ade80, 0xa855f7];
  const dummy = new THREE.Object3D();
  const blockSeeds = [];

  for (let i = 0; i < blockCount; i++) {
    const ang = (i / blockCount) * Math.PI * 2;
    const rad = 1.9 + (i % 3) * 0.35;
    const baseY = 0.28 + (i % 6) * 0.34;
    blockSeeds.push({ ang, rad, baseY, speed: 0.4 + (i % 4) * 0.15 });
    dummy.position.set(Math.cos(ang) * rad, baseY, Math.sin(ang) * rad);
    dummy.updateMatrix();
    pixelCubes.setMatrixAt(i, dummy.matrix);
    pixelCubes.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  }
  pixelCubes.instanceMatrix.needsUpdate = true;
  if (pixelCubes.instanceColor) pixelCubes.instanceColor.needsUpdate = true;
  stage.add(pixelCubes);

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0xfacc15, 5.2, 0.06);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x4f64a8, 1.5);
  const sun = new THREE.DirectionalLight(0xfffbeb, 2.3);
  sun.position.set(2.5, 4.5, 3.5);
  const redRim = new THREE.PointLight(0xef4444, 4.2, 10);
  redRim.position.set(-1.5, 1.5, 2.5);
  group.add(amb, sun, redRim);

  let localProgress = 0.5;

  return {
    group,
    interactables: [padGroup, retroCluster],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      padGroup.rotation.y = elapsed * 0.55;
      padGroup.position.y = 0.62 + Math.sin(elapsed * 1.8) * 0.08;

      const spiralFactor = 0.85 + localProgress * 0.35;
      for (let i = 0; i < blockCount; i++) {
        const s = blockSeeds[i];
        const a = s.ang + elapsed * 0.25 * s.speed + localProgress * 1.4;
        dummy.position.set(
          Math.cos(a) * s.rad * spiralFactor,
          s.baseY + Math.sin(elapsed * 2.0 + i) * 0.12 + localProgress * 0.2,
          Math.sin(a) * s.rad * spiralFactor
        );
        dummy.rotation.set(elapsed * 0.5, elapsed * 0.7, 0);
        dummy.updateMatrix();
        pixelCubes.setMatrixAt(i, dummy.matrix);
      }
      pixelCubes.instanceMatrix.needsUpdate = true;
      animateParticleField(particles, elapsed, 0.25);
    },
    dispose() {}
  };
}
