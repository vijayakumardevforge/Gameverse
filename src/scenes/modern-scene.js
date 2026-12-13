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

export async function createModernScene({ assetLoader, qualityPreset, chapterData, renderer }) {
  const group = new THREE.Group();
  group.name = 'chapter-modern-era';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  stage.add(createPedestal(2.55, 0x0b0f18, 0x38bdf8));

  const [consoleModel, vrModel, deskModel, hdrTex] = await Promise.all([
    assetLoader.loadModel('/assets/3d/modern-era/gaming_console/gaming_console_1k.gltf'),
    assetLoader.loadModel('/assets/3d/modern-era/vr_headset_detailed.glb'),
    assetLoader.loadModel('/assets/3d/modern-era/modern_desk.glb'),
    qualityPreset.hdr ? assetLoader.loadHDRI('/assets/environments/neon_photostudio_1k.hdr') : Promise.resolve(null)
  ]);

  let pmremEnv = null;
  if (hdrTex && renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmremEnv = pmrem.fromEquirectangular(hdrTex).texture;
    pmrem.dispose();
  }

  // Modern Desk placed cleanly at back-right, strictly separated from the console
  let deskTopY = 0.85;
  if (deskModel) {
    enhanceMaterialsForRealism(deskModel, 1.05);
    assetLoader.normalizeAndCenter(deskModel, 1.85);
    deskModel.position.set(0.65, 0, -0.55);
    deskModel.rotation.y = -0.25;
    placeOnSurface(deskModel, 0.015);
    stage.add(deskModel);

    deskModel.updateMatrixWorld(true);
    const deskBox = new THREE.Box3().setFromObject(deskModel);
    if (!deskBox.isEmpty()) {
      deskTopY = deskBox.max.y;
    }
  }

  // Hero Modern Console placed cleanly on the front-left of the pedestal (zero leg collision)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-0.92, 0.015, 0.55);
  consoleGroup.rotation.y = 0.38;
  if (consoleModel) {
    assetLoader.normalizeAndCenter(consoleModel, 1.38);
    consoleModel.traverse((c) => {
      if (c.isMesh && c.material && pmremEnv) {
        c.material.envMap = pmremEnv;
        c.material.envMapIntensity = 1.25;
      }
    });
    placeOnSurface(consoleModel, 0);
    consoleGroup.add(consoleModel);
  } else {
    consoleGroup.add(buildProceduralFallbackBox(0x1e293b, 0.85, 1.2, 0.45));
  }
  tagInteractable(consoleGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(consoleGroup);

  // Sleek VR Headset resting cleanly ON TOP of the desk surface (or floating smoothly above it)
  const vrGroup = new THREE.Group();
  const vrBaseY = deskTopY + 0.015;
  vrGroup.position.set(0.68, vrBaseY, -0.45);
  vrGroup.rotation.y = -0.35;
  if (vrModel) {
    enhanceMaterialsForRealism(vrModel, 0.55);
    assetLoader.normalizeAndCenter(vrModel, 0.82);
    vrModel.traverse((c) => {
      if (c.isMesh && c.material) {
        if ('emissiveIntensity' in c.material) c.material.emissiveIntensity = 0.25;
        if ('color' in c.material) c.material.color.multiplyScalar(0.62);
        if (pmremEnv) {
          c.material.envMap = pmremEnv;
          c.material.envMapIntensity = 0.55;
        }
      }
    });
    placeOnSurface(vrModel, 0);
    vrGroup.add(vrModel);
  } else {
    vrGroup.add(buildProceduralFallbackBox(0x38bdf8, 0.7, 0.4, 0.45));
  }
  tagInteractable(vrGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(vrGroup);

  // Cinematic glowing halo ring framed cleanly behind the setup
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.025, 16, 64),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.7,
      roughness: 0.15
    })
  );
  haloRing.position.set(0.0, 1.35, -1.15);
  stage.add(haloRing);

  const pCount = Math.round(160 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x7dd3fc, 5.8, 0.045);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x1e293b, 1.3);
  const key = new THREE.DirectionalLight(0xe0f2fe, 2.7);
  key.position.set(2.8, 4.2, 3.4);
  const warmRim = new THREE.PointLight(0xf97316, 4.4, 12);
  warmRim.position.set(-2.2, 2.2, -1.2);
  const coolFill = new THREE.PointLight(0x38bdf8, 4.0, 12);
  coolFill.position.set(2.5, 1.6, 2.8);
  group.add(amb, key, warmRim, coolFill);

  return {
    group,
    interactables: [vrGroup, consoleGroup],
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      vrGroup.position.y = vrBaseY + 0.08 + Math.sin(elapsed * 1.4) * 0.05;
      vrGroup.rotation.y = -0.35 + Math.sin(elapsed * 0.55) * 0.25;
      haloRing.rotation.z = elapsed * 0.18;
      animateParticleField(particles, elapsed, 0.2);
    },
    dispose() {
      if (pmremEnv) pmremEnv.dispose();
    }
  };
}
