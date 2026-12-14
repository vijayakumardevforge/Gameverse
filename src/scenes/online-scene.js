import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  optimizeStaticModel,
  placeOnSurface,
  attachContactShadow,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo,
  getProceduralPBRMaps,
  buildProceduralFallbackBox
} from './scene-helpers.js';
import {
  buildOnlineController2000s,
  buildOnlineWidescreenMonitor
} from './hardware-builder.js';

export async function createOnlineScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-online-era';

  const stage = new THREE.Group();
  stage.position.set(2.08, -0.45, 0);
  group.add(stage);

  const [diffMap, roughMap, pcGlb, pcbModel, headsetGlb, kbGlb] = await Promise.all([
    assetLoader.loadTexture('/assets/textures/metal_plate_02/metal_plate_02_diff_1k.jpg'),
    assetLoader.loadTexture('/assets/textures/metal_plate_02/metal_plate_02_rough_1k.jpg'),
    assetLoader.loadModel('/assets/3d/online-era/gaming_computer.glb'),
    assetLoader.loadModel('/assets/3d/online-era/circuit_board/circuit_board_1k.gltf'),
    assetLoader.loadModel('/assets/3d/online-era/gaming_headset.glb'),
    assetLoader.loadModel('/assets/3d/online-era/mechanical_keyboard.glb')
  ]);

  const deckGeo = new THREE.CylinderGeometry(2.5, 2.6, 0.14, 64);
  if (diffMap) diffMap.colorSpace = THREE.SRGBColorSpace;
  const deckMat = new THREE.MeshStandardMaterial({
    color: diffMap ? 0xffffff : 0x0f2740,
    map: diffMap || null,
    roughnessMap: roughMap || null,
    roughness: 0.42,
    metalness: 0.72
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.07;
  stage.add(deck);
  stage.add(createPedestal(2.52, 0x07131f, 0x10b981));

  // Interactive Cluster 1: Gaming PC Rig (Transparent Glass Side Facing Viewer!), Widescreen Monitor, Keyboard, Headset & Controller
  const pcStation = new THREE.Group();
  pcStation.position.set(0, 0.015, 0);

  if (pcGlb) {
    optimizeStaticModel(pcGlb, { smoothAngle: 0, mergeByMaterial: true });
    enhanceMaterialsForRealism(pcGlb, 1.15, 'brushed');
    pcGlb.traverse((c) => {
      if (!c.isMesh || !c.material) return;
      const name = c.material.name;
      if (name === 'mat24') {
        // Crystal-clear tempered glass side panel showing internal components
        c.material.color.setHex(0xbae6fd);
        c.material.roughness = 0.05;
        c.material.clearcoat = 1.0;
        c.material.opacity = 0.16;
        c.material.transparent = true;
        c.material.depthWrite = false;
      } else if (name === 'mat8' || name === 'mat3') {
        // Illuminated internal RGB fans and coolant/trim accents
        c.material.emissive = c.material.color.clone();
        c.material.emissiveIntensity = 1.45;
      } else if (name === 'mat10' || name === 'mat9' || name === 'mat11') {
        // Subtle emerald/cyan glow on internal motherboard & GPU hardware
        c.material.emissive = new THREE.Color(0x059669);
        c.material.emissiveIntensity = 0.48;
      }
    });
    assetLoader.normalizeAndCenter(pcGlb, 1.18);
    // Rotate +2.48 rad so the -Z glass window faces left-front and the -X triple RGB front fans face right-front
    pcGlb.position.set(-0.94, 0, -0.02);
    pcGlb.rotation.y = 2.48;
    placeOnSurface(pcGlb, 0);
    pcStation.add(pcGlb);
    attachContactShadow(pcGlb, pcStation, 0.004, 0.68);

    // Subtle interior illumination glow inside case bay
    const caseGlow = createGlowHalo(0x10b981, 0.95, 0.34);
    caseGlow.position.set(-0.9, 0.56, 0.08);
    pcStation.add(caseGlow);
  } else {
    pcStation.add(buildProceduralFallbackBox(0x0ea5e9, 0.7, 1.1, 0.7));
  }

  // Back-center: 64P Dedicated Arena Widescreen Monitor (cleanly separated from PC tower)
  const { group: widescreenMonitor, screenCanvas: monitorScreen } = buildOnlineWidescreenMonitor();
  widescreenMonitor.position.set(0.06, 0, -0.48);
  widescreenMonitor.rotation.y = 0.04;
  pcStation.add(widescreenMonitor);
  attachContactShadow(widescreenMonitor, pcStation, 0.004, 0.56);

  // Mid-center: Mechanical Keyboard cleanly laid directly in front of monitor (100% visible)
  if (kbGlb) {
    optimizeStaticModel(kbGlb, { smoothAngle: 0, mergeByMaterial: true });
    enhanceMaterialsForRealism(kbGlb, 1.0, 'abs');
    assetLoader.normalizeAndCenter(kbGlb, 0.78);
    kbGlb.position.set(0.06, 0, 0.34);
    kbGlb.rotation.y = 0.04;
    placeOnSurface(kbGlb, 0);
    pcStation.add(kbGlb);
    attachContactShadow(kbGlb, pcStation, 0.004, 0.55);
  }

  // Front-left: Voice Multiplayer Headset neatly placed ahead of PC tower
  if (headsetGlb) {
    optimizeStaticModel(headsetGlb, { smoothAngle: Math.PI / 4, mergeByMaterial: true });
    enhanceMaterialsForRealism(headsetGlb, 1.1, 'abs');
    assetLoader.normalizeAndCenter(headsetGlb, 0.46);
    headsetGlb.position.set(-0.74, 0, 0.92);
    headsetGlb.rotation.y = 0.52;
    placeOnSurface(headsetGlb, 0);
    pcStation.add(headsetGlb);
    attachContactShadow(headsetGlb, pcStation, 0.004, 0.55);
  }

  // Front-center: Sleek Pearl-Slate 2000s Controller (completely clear ahead of keyboard & PCB)
  const onlinePad = buildOnlineController2000s();
  onlinePad.scale.setScalar(0.64);
  onlinePad.position.set(0.08, 0, 1.05);
  onlinePad.rotation.y = -0.14;
  placeOnSurface(onlinePad, 0);
  pcStation.add(onlinePad);
  attachContactShadow(onlinePad, pcStation, 0.004, 0.54);

  tagInteractable(pcStation, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(pcStation);

  // Interactive Cluster 2 (Right): Brushed-Steel Broadband Server Rack + Exposed PCB Motherboard Display
  const { bumpMap: brushedBump, normalMap: brushedNorm } = getProceduralPBRMaps('brushed');
  const serverNode = new THREE.Group();
  serverNode.position.set(1.22, 0.015, -0.34);
  serverNode.rotation.y = -0.44;

  const rackFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 1.46, 0.66, 3, 0.02),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.86,
      clearcoat: 0.35,
      normalMap: brushedNorm,
      normalScale: new THREE.Vector2(0.16, 0.28),
      bumpMap: brushedBump,
      bumpScale: 0.0025
    })
  );
  rackFrame.position.y = 0.73;
  serverNode.add(rackFrame);
  attachContactShadow(rackFrame, serverNode, 0.004, 0.66);

  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 0.145, 0.045, 2, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 })
    );
    blade.position.set(0, 0.22 + b * 0.2, 0.33);
    serverNode.add(blade);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.024, 0.02),
      new THREE.MeshStandardMaterial({
        color: b % 2 === 0 ? 0x10b981 : 0x38bdf8,
        emissive: b % 2 === 0 ? 0x10b981 : 0x38bdf8,
        emissiveIntensity: 2.1
      })
    );
    led.position.set(-0.17, 0.22 + b * 0.2, 0.356);
    serverNode.add(led);
  }

  const rackGlass = new THREE.Mesh(
    new RoundedBoxGeometry(0.68, 1.32, 0.016, 2, 0.006),
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    })
  );
  rackGlass.position.set(0, 0.73, 0.372);
  serverNode.add(rackGlass);

  // Poly Haven 1K Motherboard neatly showcased in front-right zone (completely clear of keyboard & controller)
  if (pcbModel) {
    enhanceMaterialsForRealism(pcbModel, 1.15);
    assetLoader.normalizeAndCenter(pcbModel, 0.76);
    pcbModel.position.set(0.16, 0.04, 1.08);
    pcbModel.rotation.x = -0.48;
    pcbModel.rotation.y = 0.05;
    placeOnSurface(pcbModel, 0);
    serverNode.add(pcbModel);
  }

  tagInteractable(serverNode, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(serverNode);

  // Overhead Global Multiplayer Network Globe cleanly above monitor & rack
  const netGroup = new THREE.Group();
  netGroup.position.set(0.1, 2.02, -0.25);

  const globeWire = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, wireframe: true, transparent: true, opacity: 0.34 })
  );
  const netHalo = createGlowHalo(0x0ea5e9, 2.0, 0.28);
  netGroup.add(globeWire, netHalo);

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
    const p = nodeDirs[i].clone().multiplyScalar(0.62);
    const nMesh = new THREE.Mesh(nodeGeo, nodeMat);
    nMesh.position.copy(p);
    netGroup.add(nMesh);

    const nextP = nodeDirs[(i + 1) % nodeDirs.length].clone().multiplyScalar(0.62);
    const mid = p.clone().add(nextP).multiplyScalar(0.5).normalize().multiplyScalar(0.9);
    const curve = new THREE.QuadraticBezierCurve3(p, mid, nextP);
    const arcGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
    const arcMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
    netGroup.add(new THREE.Line(arcGeo, arcMat));

    const packet = new THREE.Mesh(packetGeo, packetMat);
    netGroup.add(packet);
    packets.push({ mesh: packet, curve, offset: i * 0.22 });
  }
  stage.add(netGroup);

  const pCount = Math.round(140 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x10b981, 5.4, 0.052);
  group.add(particles);

  const tmpPos = new THREE.Vector3();
  let localProgress = 0.5;

  return {
    group,
    interactables: [pcStation, serverNode],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      monitorScreen.update(dt, elapsed);
      if (reducedMotion) return;
      netGroup.scale.setScalar(0.85 + localProgress * 0.24);
      netGroup.rotation.y = elapsed * 0.25;
      for (const pk of packets) {
        const u = (elapsed * (0.4 + localProgress * 0.3) + pk.offset) % 1;
        pk.curve.getPoint(u, tmpPos);
        pk.mesh.position.copy(tmpPos);
      }
      animateParticleField(particles, elapsed, 0.2);
    },
    dispose() {
      monitorScreen.dispose();
    }
  };
}
