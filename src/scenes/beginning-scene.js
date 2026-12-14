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

export async function createBeginningScene({ assetLoader, qualityPreset, chapterData, sceneManager }) {
  const group = new THREE.Group();
  group.name = 'chapter-beginning';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.35, 0x0a1c12, 0x4ade80);
  stage.add(pedestal);

  // Museum-grade beveled steel DEC PDP-1 / Brookhaven Oscilloscope Unit (ready on frame 0!)
  const { group: oscGroup, screenCanvas } = buildOscilloscopePDP1();
  oscGroup.position.set(-0.78, 0.015, 0.35);
  oscGroup.rotation.y = 0.28;
  tagInteractable(oscGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(oscGroup);
  attachContactShadow(oscGroup, stage, 0.017, 0.68);

  const rightCluster = new THREE.Group();
  rightCluster.position.set(0.85, 0.015, -0.15);
  rightCluster.rotation.y = -0.32;
  tagInteractable(rightCluster, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(rightCluster);

  const chapterId = chapterData?.id || 'beginning';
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

  // Non-blocking background hydration so CRT & pedestal render at 0ms
  assetLoader
    .loadModel('/assets/3d/beginning/vintage_spacecraft_instrument/vintage_spacecraft_instrument_1k.gltf')
    .then((instModel) => {
      if (!instModel) {
        attachModel(rightCluster, buildProceduralFallbackBox(0x22c55e, 0.85, 0.85, 0.85), () => {});
        return;
      }
      attachModel(rightCluster, instModel, (m) => {
        enhanceMaterialsForRealism(m, 1.15);
        assetLoader.normalizeAndCenter(m, 1.32);
        m.position.set(0.05, 0, -0.05);
        placeOnSurface(m, 0);
        attachContactShadow(m, rightCluster, 0.004, 0.6);
      });
    });

  assetLoader
    .loadModel('/assets/3d/beginning/retro_multimeter/retro_multimeter_1k.gltf')
    .then((meterModel) => {
      if (!meterModel) return;
      attachModel(rightCluster, meterModel, (m) => {
        enhanceMaterialsForRealism(m, 1.15);
        assetLoader.normalizeAndCenter(m, 0.56);
        m.position.set(-0.62, 0, 0.65);
        m.rotation.y = 0.42;
        placeOnSurface(m, 0);
        attachContactShadow(m, rightCluster, 0.004, 0.58);
      });
    });

  assetLoader
    .loadModel('/assets/3d/beginning/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf')
    .then((lampModel) => {
      if (!lampModel) return;
      attachModel(rightCluster, lampModel, (m) => {
        enhanceMaterialsForRealism(m, 1.1);
        assetLoader.normalizeAndCenter(m, 1.42);
        m.position.set(0.78, 0, -0.58);
        m.rotation.y = -0.75;
        placeOnSurface(m, 0);
        attachContactShadow(m, rightCluster, 0.004, 0.56);
      });
    });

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
      disposed = true;
      screenCanvas.dispose();
    }
  };
}
