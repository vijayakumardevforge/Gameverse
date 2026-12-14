import * as THREE from 'three';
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
import {
  buildStudioTechDeskAndDisplay,
  buildSpatialVRHeadset,
  buildModernGamingPCTower,
  buildModernHybridHandheld,
  buildModernWirelessGamepad
} from './hardware-builder.js';

function tunePedestalContrast(pedestal, ringIntensity = 2.45, topHex = 0x4b586e) {
  pedestal.traverse((c) => {
    if (!c.isMesh || !c.material) return;
    if (c.material.emissive && c.material.emissive.getHex() > 0) {
      c.material.color.setHex(0x0f2744);
      c.material.emissive.setHex(0x38bdf8);
      c.material.emissiveIntensity = ringIntensity;
    } else if (c.geometry?.type === 'CylinderGeometry' && c.position.y > 0) {
      c.material.color.setHex(topHex);
      c.material.envMapIntensity = 0.28;
    }
  });
}

export async function createModernScene({ assetLoader, qualityPreset, chapterData, sceneManager }) {
  const group = new THREE.Group();
  group.name = 'chapter-modern-era';

  const stage = new THREE.Group();
  stage.position.set(2.08, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.55, 0x0b0f18, 0x38bdf8);
  tunePedestalContrast(pedestal, 2.45, 0x4b586e);
  stage.add(pedestal);

  // Delicate outer LED rim bleed strip hugging the stage perimeter cleanly
  const outerRimBleed = new THREE.Mesh(
    new THREE.RingGeometry(2.36, 2.52, 72),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  outerRimBleed.rotation.x = -Math.PI / 2;
  outerRimBleed.position.y = 0.017;
  stage.add(outerRimBleed);

  // 1) Architectural Studio Desk + 4K Ultrawide Display + Mechanical KB & Mouse + VR Wing (ready at 0ms!)
  const { group: deskModel, topY: deskTopY, screenCanvas: monitorScreen } = buildStudioTechDeskAndDisplay();
  deskModel.position.set(-0.18, 0.015, -0.56);
  deskModel.rotation.y = 0.06;
  stage.add(deskModel);
  attachContactShadow(deskModel, stage, 0.017, 0.54);

  // VR Headset mounted on right wing of the desk, clear of monitor screen (Interactable #0)
  const vrGroup = buildSpatialVRHeadset();
  vrGroup.scale.setScalar(1.06);
  vrGroup.position.set(0.56, deskTopY, 0.16);
  vrGroup.rotation.y = -0.68;
  placeOnSurface(vrGroup, deskTopY);
  tagInteractable(vrGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  deskModel.add(vrGroup);
  attachContactShadow(vrGroup, deskModel, deskTopY + 0.002, 0.48);

  // 2) Poly Haven Modern Console on front-left (hydrates non-blocking so desk, VR, PC & handheld appear at 0ms!)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-0.88, 0.015, 0.58);
  consoleGroup.rotation.y = 0.44;
  tagInteractable(consoleGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(consoleGroup);

  const chapterId = chapterData?.id || 'modern-era';
  let disposed = false;
  assetLoader.loadModel('/assets/3d/modern-era/gaming_console/gaming_console_1k.gltf').then((consoleModel) => {
    if (disposed) {
      if (consoleModel) assetLoader.disposeGroup(consoleModel);
      return;
    }
    const targetObj = consoleModel || buildProceduralFallbackBox(0x1e293b, 0.85, 1.2, 0.45);
    const setupConsole = (m) => {
      if (consoleModel) {
        enhanceMaterialsForRealism(m, 0.82);
        m.traverse((c) => {
          if (c.isMesh && c.material?.emissive && c.material.emissive.getHex() > 0) {
            c.material.emissiveIntensity = Math.min(c.material.emissiveIntensity || 0.9, 1.05);
          }
        });
        assetLoader.normalizeAndCenter(m, 1.38);
        placeOnSurface(m, 0);
        attachContactShadow(m, consoleGroup, 0.004, 0.66);
      }
    };
    if (sceneManager) {
      sceneManager.hydrateModel(chapterId, consoleGroup, targetObj, setupConsole);
    } else {
      setupConsole(targetObj);
      consoleGroup.add(targetObj);
    }
  });

  // 3) Next-Gen Dual-Tone Wireless Controller Dock right beside console
  const gamepadDock = buildModernWirelessGamepad();
  gamepadDock.position.set(-0.22, 0.015, 0.96);
  gamepadDock.rotation.y = 0.34;
  stage.add(gamepadDock);
  attachContactShadow(gamepadDock, stage, 0.017, 0.52);

  // 4) Tempered-Glass Liquid-Cooled Modern PC Gaming Tower angled so both front intake & GPU interior face viewer
  const pcTower = buildModernGamingPCTower();
  pcTower.scale.setScalar(1.08);
  pcTower.position.set(1.26, 0.015, -0.06);
  pcTower.rotation.y = 0.52;
  stage.add(pcTower);
  attachContactShadow(pcTower, stage, 0.017, 0.62);

  // 5) Docked Hybrid Handheld Gaming Console on front-right
  const { group: handheldDock, screenCanvas: handheldScreen } = buildModernHybridHandheld();
  handheldDock.scale.setScalar(1.12);
  handheldDock.position.set(0.86, 0.015, 0.82);
  handheldDock.rotation.y = -0.36;
  stage.add(handheldDock);
  attachContactShadow(handheldDock, stage, 0.017, 0.56);

  // Architectural brushed-titanium backdrop ring with restrained subtle outer/inner glow
  const archFrame = new THREE.Group();
  archFrame.position.set(0.0, 1.32, -1.24);
  const archMetal = new THREE.Mesh(
    new THREE.TorusGeometry(1.94, 0.022, 14, 72),
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.88,
      envMapIntensity: 0.75
    })
  );
  const archAccent = new THREE.Mesh(
    new THREE.TorusGeometry(1.916, 0.009, 10, 72),
    new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.35,
      roughness: 0.2
    })
  );
  const archSoftHalo = createGlowHalo(0x0ea5e9, 3.6, 0.12);
  archSoftHalo.position.set(0, 0, -0.06);
  archFrame.add(archMetal, archAccent, archSoftHalo);
  stage.add(archFrame);

  const pCount = Math.round(130 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x7dd3fc, 5.8, 0.042);
  group.add(particles);

  return {
    group,
    interactables: [vrGroup, consoleGroup],
    update(dt, elapsed, reducedMotion) {
      monitorScreen.update(dt, elapsed);
      handheldScreen.update(dt, elapsed);
      if (reducedMotion) return;
      archFrame.rotation.z = elapsed * 0.14;
      animateParticleField(particles, elapsed, 0.18);
    },
    dispose() {
      disposed = true;
      monitorScreen.dispose();
      handheldScreen.dispose();
    }
  };
}
