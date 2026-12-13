import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo,
  buildProceduralFallbackBox
} from './scene-helpers.js';
import {
  buildStudioTechDeskAndDisplay,
  buildSpatialVRHeadset
} from './hardware-builder.js';

export async function createModernScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-modern-era';

  const stage = new THREE.Group();
  stage.position.set(2.08, -0.45, 0);
  group.add(stage);

  stage.add(createPedestal(2.55, 0x0b0f18, 0x38bdf8));

  const consoleModel = await assetLoader.loadModel('/assets/3d/modern-era/gaming_console/gaming_console_1k.gltf');

  // Architectural Titanium & Carbon Studio Desk + Live 4K Ultrawide Display on right-rear
  const { group: deskModel, topY: deskTopY, screenCanvas: monitorScreen } = buildStudioTechDeskAndDisplay();
  deskModel.position.set(0.68, 0.015, -0.42);
  deskModel.rotation.y = -0.26;
  stage.add(deskModel);

  // Poly Haven AAA 1K PBR Modern Console placed cleanly on front-left of pedestal
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-0.76, 0.015, 0.62);
  consoleGroup.rotation.y = 0.38;
  if (consoleModel) {
    enhanceMaterialsForRealism(consoleModel, 1.3);
    assetLoader.normalizeAndCenter(consoleModel, 1.42);
    placeOnSurface(consoleModel, 0);
    consoleGroup.add(consoleModel);
  } else {
    consoleGroup.add(buildProceduralFallbackBox(0x1e293b, 0.85, 1.2, 0.45));
  }
  tagInteractable(consoleGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(consoleGroup);

  // Flagship Curved-Glass Spatial VR Headset resting cleanly on front-right desktop surface
  const vrGroup = buildSpatialVRHeadset();
  const vrBaseY = 0.015 + deskTopY;
  vrGroup.scale.setScalar(1.05);
  vrGroup.position.set(0.9, vrBaseY, -0.2);
  vrGroup.rotation.y = -0.44;
  placeOnSurface(vrGroup, vrBaseY);
  tagInteractable(vrGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(vrGroup);

  // Cinematic Halo Ring & Subtle Backlight Aura
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.98, 0.024, 16, 72),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.8,
      roughness: 0.14
    })
  );
  haloRing.position.set(0.0, 1.35, -1.18);
  const backdropHalo = createGlowHalo(0x0ea5e9, 3.8, 0.2);
  backdropHalo.position.set(0.0, 1.35, -1.25);
  stage.add(haloRing, backdropHalo);

  const pCount = Math.round(160 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x7dd3fc, 5.8, 0.045);
  group.add(particles);

  return {
    group,
    interactables: [vrGroup, consoleGroup],
    update(dt, elapsed, reducedMotion) {
      monitorScreen.update(dt, elapsed);
      if (reducedMotion) return;
      haloRing.rotation.z = elapsed * 0.18;
      animateParticleField(particles, elapsed, 0.2);
    },
    dispose() {
      monitorScreen.dispose();
    }
  };
}
