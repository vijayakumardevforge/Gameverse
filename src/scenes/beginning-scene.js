import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  attachContactShadow,
  createPedestal,
  createParticleField,
  animateParticleField,
  buildProceduralFallbackBox
} from './scene-helpers.js';
import { buildOscilloscopePDP1 } from './hardware-builder.js';

export async function createBeginningScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-beginning';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.35, 0x0a1c12, 0x4ade80);
  stage.add(pedestal);

  // Museum-grade beveled steel DEC PDP-1 / Brookhaven Oscilloscope Unit
  const { group: oscGroup, screenCanvas } = buildOscilloscopePDP1();
  oscGroup.position.set(-0.78, 0.015, 0.35);
  oscGroup.rotation.y = 0.28;
  tagInteractable(oscGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(oscGroup);
  attachContactShadow(oscGroup, stage, 0.017, 0.68);

  // Poly Haven CC0 1K PBR Models: Analog Lab Instrument + Articulated Lamp + Multimeter
  const [instModel, lampModel, meterModel] = await Promise.all([
    assetLoader.loadModel('/assets/3d/beginning/vintage_spacecraft_instrument/vintage_spacecraft_instrument_1k.gltf'),
    assetLoader.loadModel('/assets/3d/beginning/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf'),
    assetLoader.loadModel('/assets/3d/beginning/retro_multimeter/retro_multimeter_1k.gltf')
  ]);

  const rightCluster = new THREE.Group();
  rightCluster.position.set(0.85, 0.015, -0.15);
  rightCluster.rotation.y = -0.32;

  if (instModel) {
    enhanceMaterialsForRealism(instModel, 1.15);
    assetLoader.normalizeAndCenter(instModel, 1.32);
    instModel.position.set(0.05, 0, -0.05);
    placeOnSurface(instModel, 0);
    rightCluster.add(instModel);
  } else {
    rightCluster.add(buildProceduralFallbackBox(0x22c55e, 0.85, 0.85, 0.85));
  }

  if (meterModel) {
    enhanceMaterialsForRealism(meterModel, 1.15);
    assetLoader.normalizeAndCenter(meterModel, 0.56);
    meterModel.position.set(-0.62, 0, 0.65);
    meterModel.rotation.y = 0.42;
    placeOnSurface(meterModel, 0);
    rightCluster.add(meterModel);
  }

  if (lampModel) {
    enhanceMaterialsForRealism(lampModel, 1.1);
    assetLoader.normalizeAndCenter(lampModel, 1.42);
    lampModel.position.set(0.78, 0, -0.58);
    lampModel.rotation.y = -0.75;
    placeOnSurface(lampModel, 0);
    rightCluster.add(lampModel);
  }

  tagInteractable(rightCluster, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(rightCluster);
  if (instModel) attachContactShadow(instModel, rightCluster, 0.004, 0.6);
  if (meterModel) attachContactShadow(meterModel, rightCluster, 0.004, 0.58);
  if (lampModel) attachContactShadow(lampModel, rightCluster, 0.004, 0.56);

  const pCount = Math.round(130 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x4ade80, 4.8, 0.048);
  group.add(particles);

  return {
    group,
    interactables: [oscGroup, rightCluster],
    update(dt, elapsed, reducedMotion) {
      screenCanvas.update(dt, elapsed);
      if (!reducedMotion) {
        animateParticleField(particles, elapsed, 0.16);
      }
    },
    dispose() {
      screenCanvas.dispose();
    }
  };
}
