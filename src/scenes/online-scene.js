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

export async function createOnlineScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-online-era';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const [diffMap, roughMap, pcGlb, pcbModel, headsetGlb, kbGlb, ctrlGlb] = await Promise.all([
    assetLoader.loadTexture('/assets/textures/metal_plate_02/metal_plate_02_diff_1k.jpg'),
    assetLoader.loadTexture('/assets/textures/metal_plate_02/metal_plate_02_rough_1k.jpg'),
    assetLoader.loadModel('/assets/3d/online-era/gaming_computer.glb'),
    assetLoader.loadModel('/assets/3d/online-era/circuit_board/circuit_board_1k.gltf'),
    assetLoader.loadModel('/assets/3d/online-era/gaming_headset.glb'),
    assetLoader.loadModel('/assets/3d/online-era/mechanical_keyboard.glb'),
    assetLoader.loadModel('/assets/3d/online-era/controller_2000s.glb')
  ]);

  const deckGeo = new THREE.CylinderGeometry(2.5, 2.6, 0.14, 48);
  if (diffMap) diffMap.colorSpace = THREE.SRGBColorSpace;
  const deckMat = new THREE.MeshStandardMaterial({
    color: diffMap ? 0xffffff : 0x0f2740,
    map: diffMap || null,
    roughnessMap: roughMap || null,
    roughness: 0.44,
    metalness: 0.7
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.07;
  stage.add(deck);
  stage.add(createPedestal(2.52, 0x07131f, 0x10b981));

  // Left: 2000s Gaming PC Rig + Keyboard + Headset + Controller clearly laid out in front
  const pcStation = new THREE.Group();
  pcStation.position.set(-0.92, 0.015, 0.15);
  pcStation.rotation.y = 0.28;
  if (pcGlb) {
    enhanceMaterialsForRealism(pcGlb, 1.15);
    assetLoader.normalizeAndCenter(pcGlb, 1.25);
    placeOnSurface(pcGlb, 0);
    pcStation.add(pcGlb);
  } else {
    pcStation.add(buildProceduralFallbackBox(0x0ea5e9, 0.7, 1.1, 0.7));
  }
  if (kbGlb) {
    enhanceMaterialsForRealism(kbGlb, 1.1);
    assetLoader.normalizeAndCenter(kbGlb, 0.78);
    kbGlb.position.set(0.32, 0, 0.88);
    kbGlb.rotation.y = -0.15;
    placeOnSurface(kbGlb, 0);
    pcStation.add(kbGlb);
  }
  if (headsetGlb) {
    enhanceMaterialsForRealism(headsetGlb, 1.15);
    assetLoader.normalizeAndCenter(headsetGlb, 0.52);
    headsetGlb.position.set(-0.42, 0, 0.88);
    headsetGlb.rotation.y = 0.45;
    placeOnSurface(headsetGlb, 0);
    pcStation.add(headsetGlb);
  }
  if (ctrlGlb) {
    enhanceMaterialsForRealism(ctrlGlb, 1.1);
    assetLoader.normalizeAndCenter(ctrlGlb, 0.48);
    ctrlGlb.position.set(0.95, 0, 0.72);
    placeOnSurface(ctrlGlb, 0);
    pcStation.add(ctrlGlb);
  }
  tagInteractable(pcStation, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(pcStation);

  // Right: Custom Broadband Server Rack + Detailed Motherboard Display cleanly separated
  const serverNode = new THREE.Group();
  serverNode.position.set(0.98, 0.015, -0.35);
  serverNode.rotation.y = -0.38;

  const rackFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 1.44, 0.66),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.85 })
  );
  rackFrame.position.y = 0.72;
  serverNode.add(rackFrame);

  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.14, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 })
    );
    blade.position.set(0, 0.22 + b * 0.2, 0.33);
    serverNode.add(blade);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.025, 0.02),
      new THREE.MeshStandardMaterial({
        color: b % 2 === 0 ? 0x10b981 : 0x38bdf8,
        emissive: b % 2 === 0 ? 0x10b981 : 0x38bdf8,
        emissiveIntensity: 1.8
      })
    );
    led.position.set(-0.18, 0.22 + b * 0.2, 0.355);
    serverNode.add(led);
  }

  if (pcbModel) {
    enhanceMaterialsForRealism(pcbModel, 1.1);
    assetLoader.normalizeAndCenter(pcbModel, 0.82);
    pcbModel.position.set(-0.72, 0.05, 0.68);
    pcbModel.rotation.x = -0.32;
    placeOnSurface(pcbModel, 0);
    serverNode.add(pcbModel);
  }

  tagInteractable(serverNode, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(serverNode);

  // Global Multiplayer Network Arcs & Packets suspended cleanly above the PC & server
  const netGroup = new THREE.Group();
  netGroup.position.set(0.05, 1.92, -0.15);

  const globeWire = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, wireframe: true, transparent: true, opacity: 0.34 })
  );
  netGroup.add(globeWire);

  const nodeGeo = new THREE.SphereGeometry(0.044, 12, 12);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const nodeDirs = [
    new THREE.Vector3(1, 0.4, 0.2).normalize(),
    new THREE.Vector3(-0.9, 0.5, 0.4).normalize(),
    new THREE.Vector3(0.2, -0.7, 0.8).normalize(),
    new THREE.Vector3(-0.3, 0.85, -0.5).normalize(),
    new THREE.Vector3(0.6, -0.3, -0.8).normalize()
  ];

  const packets = [];
  const packetGeo = new THREE.SphereGeometry(0.034, 10, 10);
  const packetMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

  for (let i = 0; i < nodeDirs.length; i++) {
    const p = nodeDirs[i].clone().multiplyScalar(0.64);
    const nMesh = new THREE.Mesh(nodeGeo, nodeMat);
    nMesh.position.copy(p);
    netGroup.add(nMesh);

    const nextP = nodeDirs[(i + 1) % nodeDirs.length].clone().multiplyScalar(0.64);
    const mid = p.clone().add(nextP).multiplyScalar(0.5).normalize().multiplyScalar(0.92);
    const curve = new THREE.QuadraticBezierCurve3(p, mid, nextP);
    const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
    const arcMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    netGroup.add(new THREE.Line(arcGeo, arcMat));

    const packet = new THREE.Mesh(packetGeo, packetMat);
    netGroup.add(packet);
    packets.push({ mesh: packet, curve, offset: i * 0.22 });
  }
  stage.add(netGroup);

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x10b981, 5.4, 0.055);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x22687e, 1.8);
  const key = new THREE.DirectionalLight(0xe0f2fe, 2.3);
  key.position.set(2.0, 3.4, 4.2);
  const netCyan = new THREE.PointLight(0x0ea5e9, 6.0, 12);
  netCyan.position.set(1.5, 2.8, 2.8);
  const emerald = new THREE.PointLight(0x10b981, 4.8, 10);
  emerald.position.set(-1.5, 1.6, 2.2);
  group.add(amb, key, netCyan, emerald);

  const tmpPos = new THREE.Vector3();
  let localProgress = 0.5;

  return {
    group,
    interactables: [pcStation, serverNode],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      netGroup.scale.setScalar(0.85 + localProgress * 0.25);
      netGroup.rotation.y = elapsed * 0.25;
      for (const pk of packets) {
        const u = (elapsed * (0.4 + localProgress * 0.3) + pk.offset) % 1;
        pk.curve.getPoint(u, tmpPos);
        pk.mesh.position.copy(tmpPos);
      }
      animateParticleField(particles, elapsed, 0.2);
    },
    dispose() {}
  };
}
