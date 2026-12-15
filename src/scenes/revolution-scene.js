import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  attachContactShadow,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo
} from './scene-helpers.js';
import {
  buildPlayStationEraConsole,
  buildDualAnalogGamepad,
  attachLaptopLiveScreen
} from './hardware-builder.js';

export async function createRevolutionScene({ assetLoader, qualityPreset, chapterData, sceneManager }) {
  const group = new THREE.Group();
  group.name = 'chapter-3d-revolution';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  // Wireframe geometric polygonal landscape horizon
  const terrainGeo = new THREE.PlaneGeometry(10, 10, 16, 16);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const dist = Math.hypot(x, y);
    const h = dist > 2.4 ? Math.sin(x * 1.3) * Math.cos(y * 1.3) * 0.55 : -0.16;
    pos.setZ(i, h);
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x4f46e5,
    roughness: 0.65,
    metalness: 0.35,
    flatShading: true,
    wireframe: true,
    transparent: true,
    opacity: 0.4
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.18;
  stage.add(terrain);

  const pedestal = createPedestal(2.5, 0x161c38, 0x38bdf8);
  stage.add(pedestal);

  // Left: Museum-grade 1995 Optical CD Console + Smooth Sculpted Dual-Analog Gamepad!
  const consoleCluster = new THREE.Group();
  consoleCluster.position.set(-0.76, 0.015, 0.24);

  const { group: psConsole, opticalDisc: innerCdDisc } = buildPlayStationEraConsole();
  psConsole.position.set(-0.08, 0, -0.12);
  psConsole.rotation.y = 0.28;
  consoleCluster.add(psConsole);
  attachContactShadow(psConsole, consoleCluster, 0.004, 0.65);

  const dualGamepad = buildDualAnalogGamepad();
  dualGamepad.position.set(0.68, 0, 0.62);
  dualGamepad.rotation.y = -0.32;
  dualGamepad.rotation.x = 0.14;
  placeOnSurface(dualGamepad, 0);
  consoleCluster.add(dualGamepad);
  attachContactShadow(dualGamepad, consoleCluster, 0.004, 0.56);

  // Floating Iridescent Spinning CD-ROM Optical Disc showcase
  const cdDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.34, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      metalness: 0.9,
      roughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.48,
      clearcoat: 1.0,
      side: THREE.DoubleSide
    })
  );
  cdDisc.position.set(-0.1, 1.02, -0.08);
  cdDisc.rotation.x = 0.42;
  const cdHalo = createGlowHalo(0x38bdf8, 1.15, 0.26);
  cdHalo.position.copy(cdDisc.position);
  consoleCluster.add(cdDisc, cdHalo);

  tagInteractable(consoleCluster, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(consoleCluster);

  // Right: Hydrate Classic 1990s Laptop non-blocking so PS1, DualShock & Crystal appear at 0ms
  const chapterId = chapterData?.id || '3d-revolution';
  let disposed = false;
  let laptopScreen = null;
  assetLoader.loadModel('/assets/3d/3d-revolution/classic_laptop/classic_laptop_1k.gltf').then((laptopModel) => {
    if (!laptopModel) return;
    if (disposed) {
      assetLoader.disposeGroup(laptopModel);
      return;
    }
    const setupLaptop = (m) => {
      enhanceMaterialsForRealism(m, 1.1);
      laptopScreen = attachLaptopLiveScreen(m);
      assetLoader.normalizeAndCenter(m, 1.24);
      m.position.set(0.95, 0.015, -0.3);
      m.rotation.y = -0.44;
      placeOnSurface(m, 0.015);
      attachContactShadow(m, stage, 0.017, 0.62);
    };
    if (sceneManager) {
      sceneManager.hydrateModel(chapterId, stage, laptopModel, setupLaptop);
    } else {
      setupLaptop(laptopModel);
      stage.add(laptopModel);
    }
  });

  // CENTERPIECE: PIXEL-TO-3D MORPH VOXEL CLOUD -> FACETED SAPPHIRE CRYSTAL
  const gridN = 14;
  const count = gridN * gridN;
  const voxelGeo = new THREE.OctahedronGeometry(0.056, 0);
  const voxelMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.2,
    metalness: 0.72,
    clearcoat: 0.6,
    flatShading: true
  });
  const morphMesh = new THREE.InstancedMesh(voxelGeo, voxelMat, count);
  morphMesh.position.set(0.08, 2.12, 0.05);

  const startPos = [];
  const midPos = [];
  const endPos = [];
  const colors = [0x38bdf8, 0x818cf8, 0xc084fc, 0xfacc15, 0x22d3ee];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const gx = (i % gridN) - (gridN - 1) / 2;
    const gy = Math.floor(i / gridN) - (gridN - 1) / 2;
    startPos.push(new THREE.Vector3(gx * 0.12, gy * 0.12, 0));

    const angle = (i / count) * Math.PI * 6;
    midPos.push(new THREE.Vector3(
      gx * 0.18 + Math.cos(angle) * 0.42,
      gy * 0.16 + Math.sin(angle) * 0.42,
      Math.sin(i * 1.7) * 1.1
    ));

    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const rad = 0.56;
    endPos.push(new THREE.Vector3(
      rad * Math.sin(phi) * Math.cos(theta),
      rad * Math.cos(phi),
      rad * Math.sin(phi) * Math.sin(theta)
    ));

    morphMesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  if (morphMesh.instanceColor) morphMesh.instanceColor.needsUpdate = true;

  const polyCrystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.36, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.88,
      clearcoat: 1.0,
      flatShading: true
    })
  );
  polyCrystal.position.copy(morphMesh.position);
  const crystalHalo = createGlowHalo(0x818cf8, 1.9, 0.3);
  crystalHalo.position.copy(morphMesh.position);
  tagInteractable(polyCrystal, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  tagInteractable(morphMesh, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });

  stage.add(morphMesh, polyCrystal, crystalHalo);

  const pCount = Math.round(150 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x818cf8, 5.5, 0.052);
  group.add(particles);

  let morphValue = 0.5;
  let lastBuiltMorph = -1;
  let morphSpinAngle = 0;
  const tempVec = new THREE.Vector3();

  const updateMorphPositions = (m) => {
    for (let i = 0; i < count; i++) {
      if (m < 0.5) {
        tempVec.lerpVectors(startPos[i], midPos[i], m * 2);
      } else {
        tempVec.lerpVectors(midPos[i], endPos[i], (m - 0.5) * 2);
      }
      dummy.position.copy(tempVec);
      dummy.scale.setScalar(0.75 + m * 0.42);
      dummy.rotation.set(m * 1.4 + i * 0.04, m * 1.1, 0);
      dummy.updateMatrix();
      morphMesh.setMatrixAt(i, dummy.matrix);
    }
    morphMesh.instanceMatrix.needsUpdate = true;
    lastBuiltMorph = m;
  };
  updateMorphPositions(0.5);

  return {
    group,
    interactables: [consoleCluster, polyCrystal, morphMesh],
    setProgress(localProgress) {
      morphValue = Math.max(0, Math.min(1, localProgress));
    },
    update(dt, elapsed, reducedMotion) {
      if (laptopScreen) laptopScreen.update(dt, elapsed);

      const m = reducedMotion ? 1.0 : morphValue;
      // Only rebuild & upload instance buffer when scroll morph actually moves!
      if (Math.abs(m - lastBuiltMorph) > 0.002) {
        updateMorphPositions(m);
      }

      const crystalScale = Math.max(0.01, (m - 0.35) / 0.65);
      polyCrystal.scale.setScalar(Math.min(1, crystalScale));
      if (!reducedMotion) {
        innerCdDisc.rotation.z = elapsed * 2.2;
        cdDisc.rotation.z = elapsed * 1.4;
        cdDisc.position.y = 1.02 + Math.sin(elapsed * 1.5) * 0.045;
        cdHalo.position.y = cdDisc.position.y;
        morphSpinAngle += dt * 0.32 * (0.2 + m);
        morphMesh.rotation.y = morphSpinAngle;
        polyCrystal.rotation.y = -elapsed * 0.55;
        polyCrystal.rotation.x = elapsed * 0.25;
        animateParticleField(particles, elapsed, 0.22);
      }
    },
    dispose() {
      disposed = true;
      if (laptopScreen) laptopScreen.dispose();
    }
  };
}
