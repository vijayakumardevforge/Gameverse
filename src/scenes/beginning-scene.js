import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  createCanvasScreen,
  createPedestal,
  createParticleField,
  animateParticleField,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createBeginningScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-beginning';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  const pedestal = createPedestal(2.35, 0x0a1c12, 0x4ade80);
  stage.add(pedestal);

  // Realistic Curved-Glass DEC PDP-1 Type 30 Vector Oscilloscope Unit
  const oscGroup = new THREE.Group();
  oscGroup.position.set(-0.78, 0, 0.35);
  oscGroup.rotation.y = 0.28;

  const casing = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.08, 0.92),
    new THREE.MeshPhysicalMaterial({
      color: 0x24382d,
      roughness: 0.42,
      metalness: 0.65,
      clearcoat: 0.25
    })
  );
  casing.position.y = 0.54;
  oscGroup.add(casing);

  // Chamfered brushed aluminum bezel
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.46, 0.1, 40),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 })
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, 0.6, 0.46);
  oscGroup.add(bezel);

  // Live animated oscilloscope screen cycling OXO / Tennis for Two / Spacewar!
  const screenCanvas = createCanvasScreen(256, 256, (ctx, w, h, t) => {
    ctx.fillStyle = '#021208';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(74, 222, 128, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 102, 0, Math.PI * 2);
    ctx.moveTo(w / 2, 14);
    ctx.lineTo(w / 2, h - 14);
    ctx.moveTo(14, h / 2);
    ctx.lineTo(w - 14, h / 2);
    ctx.stroke();

    const phase = Math.floor((t * 0.28) % 3);
    ctx.strokeStyle = '#4ade80';
    ctx.fillStyle = '#bbf7d0';
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.6;

    if (phase === 0) {
      ctx.beginPath();
      ctx.moveTo(28, 196);
      ctx.lineTo(228, 196);
      ctx.moveTo(128, 196);
      ctx.lineTo(128, 160);
      ctx.stroke();

      const u = (t * 0.72) % 2;
      const x = u <= 1 ? 42 + u * 172 : 214 - (u - 1) * 172;
      const arc = Math.abs(Math.sin(u * Math.PI)) * 96;
      const y = 186 - arc;

      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 13px monospace';
      ctx.fillText('1958 // TENNIS FOR TWO', 36, 36);
    } else if (phase === 1) {
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillRect(cx - 2, cy - 10, 4, 20);
      ctx.fillRect(cx - 10, cy - 2, 20, 4);

      const a1 = t * 1.1;
      const a2 = a1 + Math.PI;
      const drawShip = (ang, r) => {
        const sx = cx + Math.cos(ang) * r;
        const sy = cy + Math.sin(ang) * r;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(7, 9);
        ctx.lineTo(-7, 9);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      };
      drawShip(a1, 66);
      drawShip(a2, 66);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('1962 // SPACEWAR! PDP-1', 34, 36);
    } else {
      ctx.beginPath();
      ctx.moveTo(96, 68); ctx.lineTo(96, 198);
      ctx.moveTo(160, 68); ctx.lineTo(160, 198);
      ctx.moveTo(54, 112); ctx.lineTo(202, 112);
      ctx.moveTo(54, 156); ctx.lineTo(202, 156);
      ctx.stroke();
      ctx.font = 'bold 28px monospace';
      ctx.fillText('X', 66, 98);
      ctx.fillText('O', 118, 144);
      ctx.fillText('X', 171, 188);
      ctx.font = 'bold 13px monospace';
      ctx.fillText('1952 // OXO (EDSAC)', 44, 36);
    }
  });

  const crtFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.39, 36),
    new THREE.MeshBasicMaterial({ map: screenCanvas.texture })
  );
  crtFace.position.set(0, 0.6, 0.515);
  oscGroup.add(crtFace);

  // Subtle rim highlight ring around CRT glass without clouding phosphor trace
  const crtGlass = new THREE.Mesh(
    new THREE.RingGeometry(0.37, 0.395, 36),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide
    })
  );
  crtGlass.position.set(0, 0.6, 0.52);
  oscGroup.add(crtGlass);

  // Brass/steel rotary laboratory dials
  for (let i = 0; i < 3; i++) {
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.07, 20),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
    );
    knob.rotation.x = Math.PI / 2;
    knob.position.set(-0.3 + i * 0.3, 0.14, 0.48);
    oscGroup.add(knob);
  }

  tagInteractable(oscGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(oscGroup);

  // Load high-detail Poly Haven CC0 1K PBR models: Analog Instrument + Articulated Lamp + Multimeter + CRT Monitor
  const [instModel, lampModel, meterModel, crtGlb] = await Promise.all([
    assetLoader.loadModel('/assets/3d/beginning/vintage_spacecraft_instrument/vintage_spacecraft_instrument_1k.gltf'),
    assetLoader.loadModel('/assets/3d/beginning/desk_lamp_arm_01/desk_lamp_arm_01_1k.gltf'),
    assetLoader.loadModel('/assets/3d/beginning/retro_multimeter/retro_multimeter_1k.gltf'),
    assetLoader.loadModel('/assets/3d/beginning/crt_monitor.glb')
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
  } else if (crtGlb) {
    assetLoader.normalizeAndCenter(crtGlb, 1.1);
    placeOnSurface(crtGlb, 0);
    rightCluster.add(crtGlb);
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

  const pCount = Math.round(130 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x4ade80, 4.8, 0.048);
  group.add(particles);

  // Cinematic warm tungsten lab lamp + phosphor green glow
  const amb = new THREE.AmbientLight(0x1b3a28, 1.6);
  const key = new THREE.PointLight(0x4ade80, 5.5, 11);
  key.position.set(0.5, 2.0, 2.8);
  const tungsten = new THREE.SpotLight(0xfef3c7, 14, 10, Math.PI / 4, 0.55);
  tungsten.position.set(2.4, 3.2, 2.2);
  tungsten.target.position.set(1.55, 0.2, 0);
  const rim = new THREE.DirectionalLight(0x86efac, 1.4);
  rim.position.set(-2.5, 2.8, -1.5);
  group.add(amb, key, tungsten, tungsten.target, rim);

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
