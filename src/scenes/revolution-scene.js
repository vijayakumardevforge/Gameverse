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

export async function createRevolutionScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-3d-revolution';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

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
    color: 0x4338ca,
    roughness: 0.65,
    metalness: 0.35,
    flatShading: true,
    wireframe: true,
    transparent: true,
    opacity: 0.45
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -0.18;
  stage.add(terrain);

  const pedestal = createPedestal(2.5, 0x161c38, 0x38bdf8);
  stage.add(pedestal);

  const [consoleGlb, ctrlGlb, laptopModel] = await Promise.all([
    assetLoader.loadModel('/assets/3d/3d-revolution/retro_3d_console.glb'),
    assetLoader.loadModel('/assets/3d/3d-revolution/retro_3d_controller.glb'),
    assetLoader.loadModel('/assets/3d/3d-revolution/classic_laptop/classic_laptop_1k.gltf')
  ]);

  // Left: 90s Console + Front-center 3D Controller cleanly separated
  const consoleCluster = new THREE.Group();
  consoleCluster.position.set(-0.78, 0.015, 0.25);
  if (consoleGlb) {
    enhanceMaterialsForRealism(consoleGlb, 1.0);
    assetLoader.normalizeAndCenter(consoleGlb, 1.15);
    placeOnSurface(consoleGlb, 0);
    consoleCluster.add(consoleGlb);
  } else {
    consoleCluster.add(buildProceduralFallbackBox(0x818cf8, 1.0, 0.35, 0.9));
  }
  if (ctrlGlb) {
    enhanceMaterialsForRealism(ctrlGlb, 1.0);
    assetLoader.normalizeAndCenter(ctrlGlb, 0.78);
    ctrlGlb.position.set(0.88, 0, 0.65);
    ctrlGlb.rotation.y = -0.25;
    placeOnSurface(ctrlGlb, 0);
    consoleCluster.add(ctrlGlb);
  }

  // Iridescent Spinning CD-ROM Optical Disc floating cleanly above console
  const cdDisc = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.38, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      metalness: 0.88,
      roughness: 0.1,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
      clearcoat: 1.0,
      side: THREE.DoubleSide
    })
  );
  cdDisc.position.set(-0.1, 1.25, 0.05);
  cdDisc.rotation.x = 0.45;
  consoleCluster.add(cdDisc);

  tagInteractable(consoleCluster, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(consoleCluster);

  // Right: 1990s Classic Laptop cleanly separated
  if (laptopModel) {
    enhanceMaterialsForRealism(laptopModel, 1.05);
    assetLoader.normalizeAndCenter(laptopModel, 1.18);
    laptopModel.position.set(0.95, 0.015, -0.32);
    laptopModel.rotation.y = -0.45;
    placeOnSurface(laptopModel, 0.015);
    stage.add(laptopModel);
  }

  // CENTERPIECE: PIXEL-TO-3D MORPH VOXEL CLOUD -> FACETED CRYSTAL floating cleanly above hardware
  const gridN = 16;
  const count = gridN * gridN;
  const voxelGeo = new THREE.OctahedronGeometry(0.055, 0);
  const voxelMat = new THREE.MeshPhysicalMaterial({
    roughness: 0.22,
    metalness: 0.7,
    clearcoat: 0.55,
    flatShading: true
  });
  const morphMesh = new THREE.InstancedMesh(voxelGeo, voxelMat, count);
  morphMesh.position.set(0.05, 1.92, 0.05);

  const startPos = [];
  const midPos = [];
  const endPos = [];
  const colors = [0x38bdf8, 0x818cf8, 0xc084fc, 0xfacc15, 0x22d3ee];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < count; i++) {
    const gx = (i % gridN) - (gridN - 1) / 2;
    const gy = Math.floor(i / gridN) - (gridN - 1) / 2;
    startPos.push(new THREE.Vector3(gx * 0.11, gy * 0.11, 0));

    const angle = (i / count) * Math.PI * 6;
    midPos.push(new THREE.Vector3(
      gx * 0.18 + Math.cos(angle) * 0.42,
      gy * 0.16 + Math.sin(angle) * 0.42,
      Math.sin(i * 1.7) * 1.2
    ));

    const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const rad = 0.68;
    endPos.push(new THREE.Vector3(
      rad * Math.sin(phi) * Math.cos(theta),
      rad * Math.cos(phi),
      rad * Math.sin(phi) * Math.sin(theta)
    ));

    morphMesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  if (morphMesh.instanceColor) morphMesh.instanceColor.needsUpdate = true;

  const polyCrystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x4f46e5,
      emissiveIntensity: 0.65,
      roughness: 0.14,
      metalness: 0.85,
      clearcoat: 0.9,
      flatShading: true
    })
  );
  polyCrystal.position.copy(morphMesh.position);
  tagInteractable(polyCrystal, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  tagInteractable(morphMesh, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });

  stage.add(morphMesh, polyCrystal);

  const pCount = Math.round(160 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x818cf8, 5.5, 0.055);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x312e81, 1.5);
  const dir = new THREE.DirectionalLight(0x7dd3fc, 2.5);
  dir.position.set(2, 4, 3.5);
  const purple = new THREE.PointLight(0xc084fc, 4.8, 11);
  purple.position.set(-1.5, 2.2, 2.2);
  group.add(amb, dir, purple);

  let morphValue = 0.5;
  const tempVec = new THREE.Vector3();

  return {
    group,
    interactables: [consoleCluster, polyCrystal, morphMesh],
    setProgress(localProgress) {
      morphValue = Math.max(0, Math.min(1, localProgress));
    },
    update(dt, elapsed, reducedMotion) {
      const m = reducedMotion ? 1.0 : morphValue;
      for (let i = 0; i < count; i++) {
        if (m < 0.5) {
          tempVec.lerpVectors(startPos[i], midPos[i], m * 2);
        } else {
          tempVec.lerpVectors(midPos[i], endPos[i], (m - 0.5) * 2);
        }
        dummy.position.copy(tempVec);
        dummy.scale.setScalar(0.72 + m * 0.42);
        dummy.rotation.set(elapsed * m * 0.8 + i * 0.02, elapsed * m * 0.6, 0);
        dummy.updateMatrix();
        morphMesh.setMatrixAt(i, dummy.matrix);
      }
      morphMesh.instanceMatrix.needsUpdate = true;

      const crystalScale = Math.max(0.01, (m - 0.35) / 0.65);
      polyCrystal.scale.setScalar(Math.min(1, crystalScale));
      if (!reducedMotion) {
        cdDisc.rotation.z = elapsed * 1.4;
        cdDisc.position.y = 1.25 + Math.sin(elapsed * 1.5) * 0.05;
        morphMesh.rotation.y = elapsed * 0.32 * (0.2 + m);
        polyCrystal.rotation.y = -elapsed * 0.55;
        polyCrystal.rotation.x = elapsed * 0.25;
        animateParticleField(particles, elapsed, 0.22);
      }
    },
    dispose() {}
  };
}
