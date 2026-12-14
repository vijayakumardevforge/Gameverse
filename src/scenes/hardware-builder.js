import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getProceduralPBRMaps,
  createCanvasScreen,
  createGlowHalo
} from './scene-helpers.js';

function createGamepadShellShape(width = 1.0, height = 0.68, gripDrop = 0.24) {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const s = new THREE.Shape();
  // Smooth symmetric dual-wing ergonomic contour (centered near X=0, Y=0)
  s.moveTo(-hw * 0.42, hh * 0.82);
  s.bezierCurveTo(-hw * 0.14, hh * 0.96, hw * 0.14, hh * 0.96, hw * 0.42, hh * 0.82);
  s.bezierCurveTo(hw * 0.72, hh * 0.84, hw * 0.95, hh * 0.48, hw * 1.02, -hh * 0.15);
  s.bezierCurveTo(hw * 1.1, -hh * 0.85, hw * 0.98, -hh * 1.18 - gripDrop, hw * 0.72, -hh * 1.12 - gripDrop);
  s.bezierCurveTo(hw * 0.5, -hh * 1.06 - gripDrop, hw * 0.4, -hh * 0.52, hw * 0.26, -hh * 0.44);
  s.bezierCurveTo(hw * 0.1, -hh * 0.36, -hw * 0.1, -hh * 0.36, -hw * 0.26, -hh * 0.44);
  s.bezierCurveTo(-hw * 0.4, -hh * 0.52, -hw * 0.5, -hh * 1.06 - gripDrop, -hw * 0.72, -hh * 1.12 - gripDrop);
  s.bezierCurveTo(-hw * 0.98, -hh * 1.18 - gripDrop, -hw * 1.1, -hh * 0.85, -hw * 1.02, -hh * 0.15);
  s.bezierCurveTo(-hw * 0.95, hh * 0.48, -hw * 0.72, hh * 0.84, -hw * 0.42, hh * 0.82);
  return s;
}

function buildThumbstick(capColor = 0x1e293b, rimColor = 0x94a3b8) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.024, 0.0),
    new THREE.Vector2(0.022, 0.036),
    new THREE.Vector2(0.056, 0.048),
    new THREE.Vector2(0.058, 0.062),
    new THREE.Vector2(0.046, 0.066),
    new THREE.Vector2(0.0, 0.056)
  ];
  const stickGeo = new THREE.LatheGeometry(pts, 28);
  const stickMat = new THREE.MeshStandardMaterial({
    color: capColor,
    roughness: 0.72,
    metalness: 0.08
  });
  const mesh = new THREE.Mesh(stickGeo, stickMat);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.008, 10, 28),
    new THREE.MeshStandardMaterial({ color: rimColor, metalness: 0.85, roughness: 0.22 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.004;
  mesh.add(collar);
  return mesh;
}

function buildCrossDPad(color = 0x1e293b) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.28,
    metalness: 0.15,
    clearcoat: 0.55
  });
  const hBar = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.026, 0.044, 3, 0.008), mat);
  const vBar = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.026, 0.145, 3, 0.008), mat);
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.078, 0.084, 0.012, 28),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.2 })
  );
  dish.position.y = -0.006;
  group.add(dish, hBar, vBar);
  return group;
}

/**
 * Chapter 01 (1950-1969): Museum-grade DEC PDP-1 / Brookhaven Oscilloscope Console
 */
export function buildOscilloscopePDP1() {
  const { bumpMap: brushedBump, normalMap: brushedNorm } = getProceduralPBRMaps('brushed');
  const { bumpMap: absBump, normalMap: absNorm } = getProceduralPBRMaps('abs');
  const oscGroup = new THREE.Group();

  const casingMat = new THREE.MeshPhysicalMaterial({
    color: 0x263b2f,
    roughness: 0.4,
    metalness: 0.64,
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
    normalMap: brushedNorm,
    normalScale: new THREE.Vector2(0.16, 0.28),
    bumpMap: brushedBump,
    bumpScale: 0.003,
    envMapIntensity: 1.05
  });
  const casing = new THREE.Mesh(new RoundedBoxGeometry(1.22, 1.12, 0.96, 4, 0.045), casingMat);
  casing.position.y = 0.56;
  oscGroup.add(casing);

  // Subtle recessed top face frame & rack rails
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0x14221b,
    roughness: 0.45,
    metalness: 0.68,
    normalMap: brushedNorm,
    normalScale: new THREE.Vector2(0.14, 0.24),
    bumpMap: brushedBump,
    bumpScale: 0.0025,
    envMapIntensity: 0.92
  });
  const facePlate = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.98, 0.04, 3, 0.015), facePlateMat);
  facePlate.position.set(0, 0.56, 0.475);
  oscGroup.add(facePlate);

  // Chrome lab pull handles & molded rubber chassis feet
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.35
  });
  for (const sx of [-0.52, 0.52]) {
    const hGeo = new THREE.TorusGeometry(0.11, 0.016, 10, 24, Math.PI);
    const handle = new THREE.Mesh(hGeo, chromeMat);
    handle.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    handle.rotation.y = Math.PI / 2;
    handle.position.set(sx, 0.56, 0.49);
    oscGroup.add(handle);
  }
  const footGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.036, 16);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85, metalness: 0.1 });
  for (const [fx, fz] of [[-0.48, 0.36], [0.48, 0.36], [-0.48, -0.36], [0.48, -0.36]]) {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.018, fz);
    oscGroup.add(foot);
  }
  casing.position.y = 0.59;
  facePlate.position.y = 0.59;

  // Machined side cooling louvers (looks ultra-crisp when camera sweeps past chassis flanks)
  const louverGeo = new THREE.BoxGeometry(0.022, 0.028, 0.54);
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x0e1913, roughness: 0.55, metalness: 0.72 });
  for (const side of [-1, 1]) {
    for (let v = 0; v < 7; v++) {
      const vent = new THREE.Mesh(louverGeo, louverMat);
      vent.position.set(side * 0.612, 0.32 + v * 0.088, -0.02);
      oscGroup.add(vent);
    }
  }

  // Engraved metallic laboratory serial nameplate on upper-left bezel
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const pCtx = plateCanvas.getContext('2d');
  pCtx.fillStyle = '#cbd5e1';
  pCtx.fillRect(0, 0, 256, 64);
  pCtx.fillStyle = '#0f172a';
  pCtx.fillRect(5, 5, 246, 54);
  pCtx.fillStyle = '#e2e8f0';
  pCtx.font = 'bold 17px monospace';
  pCtx.fillText('BROOKHAVEN LABS', 18, 28);
  pCtx.fillStyle = '#4ade80';
  pCtx.font = '14px monospace';
  pCtx.fillText('ANALOG CRT // 1958', 18, 48);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.075, 0.014),
    new THREE.MeshStandardMaterial({ map: plateTex, metalness: 0.75, roughness: 0.28 })
  );
  badge.position.set(-0.37, 0.99, 0.5);
  oscGroup.add(badge);

  // Flared machined aluminum CRT shroud
  const bezelPts = [
    new THREE.Vector2(0.38, 0.0),
    new THREE.Vector2(0.45, 0.0),
    new THREE.Vector2(0.44, 0.075),
    new THREE.Vector2(0.41, 0.115),
    new THREE.Vector2(0.375, 0.09),
    new THREE.Vector2(0.375, 0.01)
  ];
  const bezel = new THREE.Mesh(new THREE.LatheGeometry(bezelPts, 48), chromeMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, 0.63, 0.465);
  oscGroup.add(bezel);

  // 512x512 crisp live phosphor vector CRT
  const screenCanvas = createCanvasScreen(512, 512, (ctx, w, h, t) => {
    ctx.fillStyle = '#021208';
    ctx.fillRect(0, 0, w, h);

    const radGrad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 240);
    radGrad.addColorStop(0, 'rgba(34, 197, 94, 0.12)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 212, 0, Math.PI * 2);
    for (let g = 96; g < w; g += 64) {
      ctx.moveTo(g, 28);
      ctx.lineTo(g, h - 28);
      ctx.moveTo(28, g);
      ctx.lineTo(w - 28, g);
    }
    ctx.stroke();

    const phase = Math.floor((t * 0.28) % 3);
    ctx.strokeStyle = '#4ade80';
    ctx.fillStyle = '#dcfce7';
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 4;

    if (phase === 0) {
      ctx.beginPath();
      ctx.moveTo(56, 392);
      ctx.lineTo(456, 392);
      ctx.moveTo(256, 392);
      ctx.lineTo(256, 320);
      ctx.stroke();

      const u = (t * 0.72) % 2;
      const x = u <= 1 ? 84 + u * 344 : 428 - (u - 1) * 344;
      const arc = Math.abs(Math.sin(u * Math.PI)) * 190;
      const y = 372 - arc;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 24px monospace';
      ctx.fillText('1958 // TENNIS FOR TWO', 82, 76);
    } else if (phase === 1) {
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillRect(cx - 4, cy - 18, 8, 36);
      ctx.fillRect(cx - 18, cy - 4, 36, 8);
      const a1 = t * 1.1;
      const a2 = a1 + Math.PI;
      const drawShip = (ang, r) => {
        const sx = cx + Math.cos(ang) * r;
        const sy = cy + Math.sin(ang) * r;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -20);
        ctx.lineTo(13, 16);
        ctx.lineTo(-13, 16);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      };
      drawShip(a1, 134);
      drawShip(a2, 134);
      ctx.font = 'bold 24px monospace';
      ctx.fillText('1962 // SPACEWAR! PDP-1', 74, 76);
    } else {
      ctx.beginPath();
      ctx.moveTo(192, 136); ctx.lineTo(192, 396);
      ctx.moveTo(320, 136); ctx.lineTo(320, 396);
      ctx.moveTo(108, 224); ctx.lineTo(404, 224);
      ctx.moveTo(108, 312); ctx.lineTo(404, 312);
      ctx.stroke();
      ctx.font = 'bold 54px monospace';
      ctx.fillText('X', 132, 198);
      ctx.fillText('O', 238, 286);
      ctx.fillText('X', 342, 374);
      ctx.font = 'bold 24px monospace';
      ctx.fillText('1952 // OXO (EDSAC)', 98, 76);
    }
  });

  const crtFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.382, 48),
    new THREE.MeshBasicMaterial({ map: screenCanvas.texture })
  );
  crtFace.position.set(0, 0.63, 0.505);
  oscGroup.add(crtFace);

  // Subtle curved transparent glass lens with crisp specular highlight
  const domeGeo = new THREE.SphereGeometry(0.38, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.24);
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xa7f3d0,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  });
  const glassDome = new THREE.Mesh(domeGeo, domeMat);
  glassDome.rotation.x = Math.PI / 2;
  glassDome.position.set(0, 0.63, 0.2);
  oscGroup.add(glassDome);

  // Phenolic rotary knobs with machined pointer bars + chrome toggle + BNC probe lead + pilot lamp
  const knobMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.22,
    normalMap: absNorm,
    normalScale: new THREE.Vector2(0.18, 0.18),
    bumpMap: absBump,
    bumpScale: 0.0022
  });
  const pointerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const knobAngles = [-0.65, 0.42, 0.95];
  for (let i = 0; i < 3; i++) {
    const kGroup = new THREE.Group();
    kGroup.position.set(-0.34 + i * 0.23, 0.19, 0.495);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.06, 0.018, 28), chromeMat);
    skirt.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.052, 24), knobMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.024;
    const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.03, 0.012), pointerMat);
    ptr.position.set(Math.sin(knobAngles[i]) * 0.016, Math.cos(knobAngles[i]) * 0.016, 0.052);
    ptr.rotation.z = -knobAngles[i];
    kGroup.add(skirt, cap, ptr);
    oscGroup.add(kGroup);
  }

  // Brass toggle switch + stainless BNC probe socket + rubber coaxial cable
  const toggleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.02, 16), chromeMat);
  toggleCollar.rotation.x = Math.PI / 2;
  toggleCollar.position.set(0.32, 0.22, 0.5);
  const toggleLever = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.055, 12), chromeMat);
  toggleLever.rotation.x = Math.PI / 3;
  toggleLever.position.set(0.32, 0.235, 0.522);
  oscGroup.add(toggleCollar, toggleLever);

  const bncSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.045, 20), chromeMat);
  bncSocket.rotation.x = Math.PI / 2;
  bncSocket.position.set(0.42, 0.14, 0.505);
  oscGroup.add(bncSocket);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 0.14, 0.525),
    new THREE.Vector3(0.46, 0.09, 0.62),
    new THREE.Vector3(0.32, 0.025, 0.69),
    new THREE.Vector3(0.05, 0.022, 0.65),
    new THREE.Vector3(-0.26, 0.022, 0.58)
  ]);
  const cableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 28, 0.014, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x0b1019, roughness: 0.68, metalness: 0.15 })
  );
  oscGroup.add(cableMesh);

  const jewel = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 2.1,
      roughness: 0.12
    })
  );
  jewel.position.set(0.41, 0.25, 0.5);
  oscGroup.add(jewel);

  const glow = createGlowHalo(0x4ade80, 1.35, 0.32);
  glow.position.set(0, 0.63, 0.6);
  oscGroup.add(glow);

  return { group: oscGroup, screenCanvas };
}

/**
 * Chapter 04 (1990-1999): Museum-Grade 1995 Optical CD Console (PlayStation-era)
 */
export function buildPlayStationEraConsole() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');
  const consoleGroup = new THREE.Group();

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xbac0ca,
    roughness: 0.42,
    metalness: 0.14,
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
    bumpMap: absBump,
    bumpScale: 0.0032,
    envMapIntensity: 1.05
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.46,
    metalness: 0.35,
    bumpMap: absBump,
    bumpScale: 0.0025
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.88,
    bumpMap: brushedBump,
    bumpScale: 0.002
  });

  // Lower plinth deck + tapered main upper shell
  const lowerDeck = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.09, 0.86, 4, 0.025), trimMat);
  lowerDeck.position.y = 0.045;
  const upperDeck = new THREE.Mesh(new RoundedBoxGeometry(1.14, 0.115, 0.82, 5, 0.032), shellMat);
  upperDeck.position.y = 0.135;
  consoleGroup.add(lowerDeck, upperDeck);

  // Side sculpted shoulder ribs (4 vents each side)
  for (let i = 0; i < 4; i++) {
    for (const sx of [-0.55, 0.55]) {
      const vent = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.02, 0.54, 2, 0.004), trimMat);
      vent.position.set(sx, 0.1 + i * 0.018, -0.02);
      consoleGroup.add(vent);
    }
  }

  // Central Circular Optical Drive Well + Smoked Glass Top Window revealing iridescent CD-ROM!
  const lidWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.325, 0.335, 0.035, 48),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.3, metalness: 0.5 })
  );
  lidWell.position.set(0, 0.184, -0.03);
  consoleGroup.add(lidWell);

  // Spinning iridescent optical CD-ROM platter visible inside the smoked tray window!
  const cdMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    metalness: 0.92,
    roughness: 0.12,
    iridescence: 1.0,
    iridescenceIOR: 1.5,
    clearcoat: 1.0,
    envMapIntensity: 1.4
  });
  const opticalDisc = new THREE.Mesh(new THREE.RingGeometry(0.065, 0.275, 48), cdMat);
  opticalDisc.rotation.x = -Math.PI / 2;
  opticalDisc.position.set(0, 0.203, -0.03);
  consoleGroup.add(opticalDisc);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.02, 24), chromeMat);
  spindle.position.set(0, 0.205, -0.03);
  consoleGroup.add(spindle);

  // Smoked polycarbonate translucent CD lid frame & glass top
  const lidBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.315, 0.02, 12, 48),
    shellMat
  );
  lidBezel.rotation.x = Math.PI / 2;
  lidBezel.position.set(0, 0.205, -0.03);
  consoleGroup.add(lidBezel);

  const smokedLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.305, 0.008, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    })
  );
  smokedLid.position.set(0, 0.215, -0.03);
  consoleGroup.add(smokedLid);

  // Tactile POWER, RESET & OPEN buttons + LED
  const powerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.058, 0.03, 28), shellMat);
  powerBtn.position.set(-0.42, 0.195, 0.24);
  const resetBtn = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.025, 0.045, 2, 0.006), chromeMat);
  resetBtn.position.set(-0.42, 0.195, 0.08);
  const openBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.03, 28), shellMat);
  openBtn.position.set(0.42, 0.195, 0.24);

  const powerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.015, 0.016),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x4ade80, emissiveIntensity: 2.2 })
  );
  powerLed.position.set(-0.34, 0.195, 0.31);
  consoleGroup.add(powerBtn, resetBtn, openBtn, powerLed);

  // Front controller port bays & seated translucent memory cards
  for (const px of [-0.28, 0.28]) {
    const slotRecess = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.085, 0.04, 2, 0.006), trimMat);
    slotRecess.position.set(px, 0.09, 0.41);
    const memCard = new THREE.Mesh(
      new RoundedBoxGeometry(0.14, 0.026, 0.065, 2, 0.006),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, clearcoat: 0.7, transparent: true, opacity: 0.85 })
    );
    memCard.position.set(px, 0.125, 0.415);
    consoleGroup.add(slotRecess, memCard);
  }

  return { group: consoleGroup, opticalDisc };
}

/**
 * Chapter 04 (1990-1999): Smooth Sculpted Dual-Analog PlayStation-Era Controller
 */
export function buildDualAnalogGamepad() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const pad = new THREE.Group();

  const bodyShape = createGamepadShellShape(0.86, 0.42, 0.14);
  const extrudeGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 2,
    bevelSize: 0.042,
    bevelThickness: 0.045,
    curveSegments: 24
  });
  extrudeGeo.center();
  extrudeGeo.rotateX(-Math.PI / 2);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2c8d2,
    roughness: 0.36,
    metalness: 0.14,
    clearcoat: 0.28,
    bumpMap: absBump,
    bumpScale: 0.003,
    envMapIntensity: 1.05
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.25,
    bumpMap: absBump,
    bumpScale: 0.0025
  });

  const mainShell = new THREE.Mesh(extrudeGeo, shellMat);
  mainShell.position.y = 0.085;
  pad.add(mainShell);

  // Smooth lower palm grip tapers on left & right wings
  for (const sx of [-1, 1]) {
    const gripTip = new THREE.Mesh(new THREE.SphereGeometry(0.102, 24, 18), shellMat);
    gripTip.scale.set(0.95, 0.85, 1.45);
    gripTip.position.set(sx * 0.36, 0.07, 0.22);
    gripTip.rotation.y = sx * -0.22;
    pad.add(gripTip);
  }

  // Twin circular raised button plateaus (left D-pad + right face buttons)
  for (const px of [-0.26, 0.26]) {
    const plateau = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.022, 32), darkMat);
    plateau.position.set(px, 0.172, -0.02);
    pad.add(plateau);
  }

  // D-pad left
  const dpad = buildCrossDPad(0x0f172a);
  dpad.position.set(-0.26, 0.188, -0.02);
  pad.add(dpad);

  // Glossy translucent face buttons (4-diamond)
  const btnColors = [
    { dx: 0, dz: -0.075, col: 0x10b981 },
    { dx: 0.075, dz: 0, col: 0xf43f5e },
    { dx: 0, dz: 0.075, col: 0x38bdf8 },
    { dx: -0.075, dz: 0, col: 0xa855f7 }
  ];
  for (const b of btnColors) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.034, 0.02, 24),
      new THREE.MeshPhysicalMaterial({
        color: b.col,
        roughness: 0.14,
        metalness: 0.1,
        clearcoat: 1.0,
        emissive: b.col,
        emissiveIntensity: 0.22
      })
    );
    cap.position.set(0.26 + b.dx, 0.19, -0.02 + b.dz);
    pad.add(cap);
  }

  // Twin recessed analog stick bridge
  const analogBridge = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.045, 0.16, 4, 0.018), darkMat);
  analogBridge.position.set(0, 0.16, 0.11);
  pad.add(analogBridge);

  const leftStick = buildThumbstick(0x111827, 0x64748b);
  leftStick.position.set(-0.105, 0.18, 0.11);
  const rightStick = buildThumbstick(0x111827, 0x64748b);
  rightStick.position.set(0.105, 0.18, 0.11);
  pad.add(leftStick, rightStick);

  // Center ANALOG glow LED + START/SELECT pills
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 })
  );
  led.position.set(0, 0.185, 0.08);
  pad.add(led);

  // Sculpted shoulder bumpers L1 / R1
  for (const sx of [-0.26, 0.26]) {
    const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.045, 0.06, 3, 0.014), darkMat);
    bumper.position.set(sx, 0.13, -0.25);
    pad.add(bumper);
  }

  return pad;
}

/**
 * Chapter 05 (2000-2009): Sleek Pearl-White & Emerald 2000s Online Controller
 */
export function buildOnlineController2000s() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const pad = new THREE.Group();

  const bodyShape = createGamepadShellShape(0.88, 0.45, 0.13);
  const geo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelSegments: 10,
    steps: 2,
    bevelSize: 0.048,
    bevelThickness: 0.052,
    curveSegments: 28
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);

  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3ec,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.32,
    clearcoatRoughness: 0.24,
    bumpMap: absBump,
    bumpScale: 0.0025,
    envMapIntensity: 0.95
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.4
  });

  const shell = new THREE.Mesh(geo, pearlMat);
  shell.position.y = 0.095;
  pad.add(shell);

  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.108, 24, 18), pearlMat);
    tip.scale.set(0.95, 0.88, 1.4);
    tip.position.set(sx * 0.37, 0.08, 0.21);
    tip.rotation.y = sx * -0.24;
    pad.add(tip);
  }

  // Central Satin Chrome Sphere + Emerald Guide Ring of Light!
  const guideDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.056, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18 })
  );
  guideDome.scale.y = 0.45;
  guideDome.position.set(0, 0.195, -0.05);
  const guideRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.009, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x22c55e, emissiveIntensity: 2.3 })
  );
  guideRing.rotation.x = Math.PI / 2;
  guideRing.position.set(0, 0.203, -0.05);
  pad.add(guideDome, guideRing);

  // Asymmetric Dual Analog Thumbsticks + D-Pad
  const stickL = buildThumbstick(0x1e293b, 0x94a3b8);
  stickL.position.set(-0.23, 0.19, -0.055);
  const dpad = buildCrossDPad(0x475569);
  dpad.position.set(-0.125, 0.195, 0.105);
  const stickR = buildThumbstick(0x1e293b, 0x94a3b8);
  stickR.position.set(0.135, 0.19, 0.105);
  pad.add(stickL, dpad, stickR);

  // Jewel acrylic ABXY buttons
  const abxy = [
    { dx: 0, dz: -0.068, col: 0xfacc15 },
    { dx: 0.068, dz: 0, col: 0xef4444 },
    { dx: 0, dz: 0.068, col: 0x22c55e },
    { dx: -0.068, dz: 0, col: 0x38bdf8 }
  ];
  for (const b of abxy) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 20, 14),
      new THREE.MeshPhysicalMaterial({
        color: b.col,
        roughness: 0.08,
        clearcoat: 1.0,
        emissive: b.col,
        emissiveIntensity: 0.2
      })
    );
    dome.scale.y = 0.65;
    dome.position.set(0.25 + b.dx, 0.198, -0.045 + b.dz);
    pad.add(dome);
  }

  for (const sx of [-0.25, 0.25]) {
    const bumper = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.04, 0.055, 3, 0.015), slateMat);
    bumper.position.set(sx, 0.145, -0.25);
    pad.add(bumper);
  }

  return pad;
}

/**
 * Chapter 05 (2000-2009): Widescreen Arena LCD Monitor alongside Gaming PC Tower
 */
export function buildOnlineWidescreenMonitor() {
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');
  const mon = new THREE.Group();

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.26,
    metalness: 0.72,
    clearcoat: 0.4,
    bumpMap: brushedBump,
    bumpScale: 0.0025
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88
  });

  const base = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.028, 0.3, 3, 0.008), alloyMat);
  base.position.y = 0.014;
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.34, 0.045, 3, 0.01), alloyMat);
  neck.position.set(0, 0.18, -0.05);
  neck.rotation.x = -0.14;

  const panelBezel = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.64, 0.042, 4, 0.015), frameMat);
  panelBezel.position.set(0, 0.56, 0.0);
  mon.add(base, neck, panelBezel);

  const screen = createCanvasScreen(512, 320, (ctx, w, h, t) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#041222');
    bg.addColorStop(1, '#092438');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Arena perspective wireframe floor
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.lineWidth = 1.2;
    for (let x = -4; x <= 4; x++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + x * 24, 150);
      ctx.lineTo(w / 2 + x * 88, h);
      ctx.stroke();
    }
    for (let y = 0; y < 5; y++) {
      const yy = 160 + y * 36;
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(w, yy);
      ctx.stroke();
    }

    // Center crosshair & moving squad nodes
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 12, 26, 0, Math.PI * 2);
    ctx.moveTo(w / 2 - 38, h / 2 - 12);
    ctx.lineTo(w / 2 - 16, h / 2 - 12);
    ctx.moveTo(w / 2 + 16, h / 2 - 12);
    ctx.lineTo(w / 2 + 38, h / 2 - 12);
    ctx.stroke();

    // Header + Server Ping Telemetry
    ctx.fillStyle = 'rgba(8, 22, 40, 0.88)';
    ctx.fillRect(14, 14, w - 28, 34);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    const ping = 14 + Math.round(Math.sin(t * 2.4) * 3);
    ctx.fillText(`ONLINE LOBBY // 64P DEDICATED SERVER // PING ${ping}ms`, 26, 36);

    // Corner radar minimap
    ctx.fillStyle = 'rgba(6, 18, 30, 0.85)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.fillRect(20, h - 102, 86, 86);
    ctx.strokeRect(20, h - 102, 86, 86);
    ctx.fillStyle = '#10b981';
    for (let i = 0; i < 4; i++) {
      const rx = 63 + Math.cos(t * 0.9 + i * 1.5) * 24;
      const ry = h - 59 + Math.sin(t * 1.1 + i * 1.5) * 24;
      ctx.fillRect(rx - 3, ry - 3, 6, 6);
    }
  });

  const displayPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.99, 0.56),
    new THREE.MeshBasicMaterial({ map: screen.texture })
  );
  displayPlane.position.set(0, 0.56, 0.023);
  mon.add(displayPlane);

  return { group: mon, screenCanvas: screen };
}

/**
 * Chapter 04: Drive classic_laptop_1k.gltf built-in screen material live!
 */
export function attachLaptopLiveScreen(laptopRoot) {
  let screenMat = null;
  laptopRoot.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (m && m.name === 'classic_laptop_screen') {
        screenMat = m;
      }
    }
  });

  const screenCanvas = createCanvasScreen(512, 384, (ctx, w, h, t) => {
    ctx.fillStyle = '#070c1c';
    ctx.fillRect(0, 0, w, h);

    // 1990s Gouraud / Wireframe 3D Engine Viewport
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    for (let x = -5; x <= 5; x++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + x * 24, 210);
      ctx.lineTo(w / 2 + x * 92, h);
      ctx.stroke();
    }
    for (let y = 0; y < 5; y++) {
      ctx.beginPath();
      ctx.moveTo(0, 218 + y * 38);
      ctx.lineTo(w, 218 + y * 38);
      ctx.stroke();
    }

    // Rotating 3D wireframe pyramid/prism projected onto canvas
    const cx = w / 2;
    const cy = 148;
    const r = 74;
    const pts = [];
    for (let i = 0; i < 4; i++) {
      const a = t * 1.15 + (i * Math.PI) / 2;
      pts.push([cx + Math.cos(a) * r, cy + 32 + Math.sin(a) * 26]);
    }
    const apex = [cx, cy - 68 + Math.sin(t * 2) * 8];
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(129, 140, 248, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const [x, y] of pts) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(apex[0], apex[1]);
      ctx.stroke();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('1995 // POLYGON RASTERIZER 3D', 102, 36);
  });

  if (screenMat) {
    // classic_laptop UV coordinates span u: [1..2] so RepeatWrapping is essential!
    screenCanvas.texture.wrapS = THREE.RepeatWrapping;
    screenCanvas.texture.wrapT = THREE.RepeatWrapping;
    screenMat.map = screenCanvas.texture;
    screenMat.emissive = new THREE.Color(0xffffff);
    screenMat.emissiveMap = screenCanvas.texture;
    screenMat.emissiveIntensity = 0.72;
    screenMat.roughness = 0.22;
    screenMat.needsUpdate = true;
  }

  return screenCanvas;
}

/**
 * Chapter 06 (2010-2026): Architectural Titanium/Glass Studio Desk + Curved Ultrawide 4K OLED
 */
export function buildStudioTechDeskAndDisplay() {
  const { bumpMap: carbonBump } = getProceduralPBRMaps('carbon');
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');
  const desk = new THREE.Group();

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.35,
    clearcoat: 0.3,
    bumpMap: carbonBump,
    bumpScale: 0.004,
    envMapIntensity: 0.9
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.9,
    bumpMap: brushedBump,
    bumpScale: 0.0025,
    envMapIntensity: 1.25
  });
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.38
  });

  // Tabletop @ Y=0.72
  const topY = 0.72;
  const tabletop = new THREE.Mesh(new RoundedBoxGeometry(1.76, 0.052, 0.92, 4, 0.018), carbonMat);
  tabletop.position.y = topY - 0.026;
  desk.add(tabletop);

  // Subtle brushed aluminum perimeter accent + delicate teal hairline glow (crosses bloom threshold cleanly without wash)
  const cyanEdge = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.008, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, emissive: 0x38bdf8, emissiveIntensity: 2.25 })
  );
  cyanEdge.position.set(0, topY - 0.026, -0.462);
  desk.add(cyanEdge);

  // Extended woven desk mat, mechanical TKL keyboard & wireless esports mouse
  const deskMat = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 0.006, 0.42, 2, 0.003),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.04 })
  );
  deskMat.position.set(-0.24, topY + 0.003, 0.21);
  desk.add(deskMat);

  const kbFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.46, 0.02, 0.16, 3, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.65 })
  );
  kbFrame.position.set(-0.34, topY + 0.015, 0.21);
  kbFrame.rotation.x = 0.08;
  const kbKeys = new THREE.Mesh(
    new RoundedBoxGeometry(0.42, 0.012, 0.13, 2, 0.003),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.15 })
  );
  kbKeys.position.set(-0.34, topY + 0.024, 0.21);
  kbKeys.rotation.x = 0.08;
  const kbStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.004, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x0c4a6e, emissive: 0x38bdf8, emissiveIntensity: 2.2 })
  );
  kbStrip.position.set(-0.34, topY + 0.011, 0.292);
  desk.add(kbFrame, kbKeys, kbStrip);

  const mouseBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.068, 0.032, 0.118, 4, 0.015),
    new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.18, clearcoat: 0.35 })
  );
  mouseBody.position.set(0.06, topY + 0.018, 0.23);
  mouseBody.rotation.y = -0.14;
  const mouseWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.012, 12),
    titaniumMat
  );
  mouseWheel.rotation.z = Math.PI / 2;
  mouseWheel.position.set(0.056, topY + 0.033, 0.195);
  desk.add(mouseBody, mouseWheel);

  // Geometric brushed titanium legs & feet
  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.69, 0.08, 3, 0.014), titaniumMat);
    leg.position.set(sx, 0.345, -0.02);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.032, 0.76, 3, 0.01), titaniumMat);
    foot.position.set(sx, 0.016, 0);
    desk.add(leg, foot);
  }

  // Smoked Glass Studio Riser Shelf (shifted left so front-right VR wing stays unobstructed)
  const riserTopY = topY + 0.095;
  const riserGlass = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.022, 0.36, 3, 0.008), smokedGlassMat);
  riserGlass.position.set(-0.22, riserTopY - 0.011, -0.22);
  desk.add(riserGlass);
  for (const rx of [-0.7, 0.26]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.085, 18), titaniumMat);
    post.position.set(rx, topY + 0.042, -0.22);
    desk.add(post);
  }

  // Sleek Curved Ultrawide 4K HDR Monitor mounted on rear-left riser (completely clear of right VR station)
  const monStandFoot = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.02, 0.2, 3, 0.006), titaniumMat);
  monStandFoot.position.set(-0.28, riserTopY + 0.01, -0.24);
  const monNeck = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.32, 0.035, 3, 0.008), titaniumMat);
  monNeck.position.set(-0.28, riserTopY + 0.16, -0.29);
  desk.add(monStandFoot, monNeck);

  const monPanel = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 0.46, 0.026, 4, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.22, metalness: 0.85 })
  );
  monPanel.position.set(-0.28, riserTopY + 0.34, -0.24);
  monPanel.rotation.y = 0.09;
  desk.add(monPanel);

  const screenCanvas = createCanvasScreen(512, 256, (ctx, w, h, t) => {
    // Atmospheric ray-traced sunset horizon & specular ocean showcase
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#081229');
    sky.addColorStop(0.55, '#1e3a5f');
    sky.addColorStop(1, '#f97316');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.62);

    const sunY = h * 0.56 + Math.sin(t * 0.6) * 6;
    const sunGrad = ctx.createRadialGradient(w * 0.62, sunY, 4, w * 0.62, sunY, 56);
    sunGrad.addColorStop(0, '#fff7ed');
    sunGrad.addColorStop(0.35, '#fb923c');
    sunGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(w * 0.62, sunY, 56, 0, Math.PI * 2);
    ctx.fill();

    // Distant volumetric mountain silhouettes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(80, h * 0.44);
    ctx.lineTo(175, h * 0.55);
    ctx.lineTo(275, h * 0.38);
    ctx.lineTo(395, h * 0.54);
    ctx.lineTo(w, h * 0.42);
    ctx.lineTo(w, h * 0.62);
    ctx.closePath();
    ctx.fill();

    // Ocean specular shimmer
    const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
    sea.addColorStop(0, '#1e293b');
    sea.addColorStop(1, '#020617');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    ctx.fillStyle = 'rgba(251, 146, 60, 0.48)';
    for (let i = 0; i < 10; i++) {
      const ry = h * 0.64 + i * 9;
      const rw = 88 - i * 4 + Math.sin(t * 2.5 + i) * 16;
      ctx.fillRect(w * 0.62 - rw / 2, ry, rw, 3);
    }

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('REAL-TIME 4K RAY TRACING • UNREAL-CLASS LIGHTING', 20, 26);
  });

  const scrMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.03, 0.42),
    new THREE.MeshBasicMaterial({ map: screenCanvas.texture })
  );
  scrMesh.position.set(-0.28, riserTopY + 0.34, -0.225);
  scrMesh.rotation.y = 0.09;
  desk.add(scrMesh);

  return { group: desk, topY, screenCanvas };
}

export function createCurvedVisorGeometry(width, height, depth, radius = 0.036, bendRadius = 0.24) {
  const geo = new RoundedBoxGeometry(width, height, depth, 10, radius);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Subtle contoured nose-bridge recess along bottom-center edge
    const noseMask = Math.exp(-Math.pow(x / 0.075, 2));
    const bottomMask = Math.max(0, (-y - height * 0.14) / (height * 0.36));
    const ny = y + noseMask * bottomMask * 0.034;

    // Wrap smoothly around head curvature (convex front visor facing +Z)
    const angle = x / bendRadius;
    const rLocal = bendRadius + z;
    pos.setXYZ(i, Math.sin(angle) * rLocal, ny, Math.cos(angle) * rLocal - bendRadius);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chapter 06 (2010-2026): Sculpted Wrap-Around VR Headset + Elite Strap & Dual Ring Controllers
 */
export function buildSpatialVRHeadset() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const { bumpMap: carbonBump } = getProceduralPBRMaps('carbon');
  const vrGroup = new THREE.Group();

  const pearlShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa6b8,
    roughness: 0.46,
    metalness: 0.06,
    clearcoat: 0.14,
    clearcoatRoughness: 0.32,
    bumpMap: absBump,
    bumpScale: 0.0025,
    envMapIntensity: 0.36
  });
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050811,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
    reflectivity: 0.4,
    envMapIntensity: 0.32
  });
  const darkSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.52,
    metalness: 0.22,
    bumpMap: absBump,
    bumpScale: 0.0025
  });
  const plushFoamMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.9,
    metalness: 0.02,
    bumpMap: carbonBump,
    bumpScale: 0.006
  });
  const trimGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.25,
    roughness: 0.2
  });

  // Grounded headset assembly resting naturally on the desk surface (rear strap & lower facial frame at Y=0)
  const hmd = new THREE.Group();
  hmd.position.set(0, 0.125, 0.06);
  hmd.rotation.x = 0.08;

  // Main curved matte-white/titanium HMD body shell wrapped around head curvature
  const bodyGeo = createCurvedVisorGeometry(0.42, 0.20, 0.145, 0.038, 0.22);
  const bodyMesh = new THREE.Mesh(bodyGeo, pearlShellMat);
  hmd.add(bodyMesh);

  // Curved obsidian smoked-glass ski-goggle front face plate sitting clearly proud of pearl bezel
  const glassGeo = createCurvedVisorGeometry(0.385, 0.148, 0.045, 0.022, 0.228);
  const glassMesh = new THREE.Mesh(glassGeo, smokedGlassMat);
  glassMesh.position.z = 0.072;
  hmd.add(glassMesh);

  // Subtle cyan PSVR2-inspired optical brow accent hairline wrapped across top seam
  const browTrimGeo = createCurvedVisorGeometry(0.37, 0.012, 0.024, 0.004, 0.232);
  const browTrim = new THREE.Mesh(browTrimGeo, trimGlowMat);
  browTrim.position.set(0, 0.068, 0.088);
  hmd.add(browTrim);

  // Dark contoured plush foam facial interface cushion behind the housing
  const foamGeo = createCurvedVisorGeometry(0.395, 0.185, 0.11, 0.032, 0.205);
  const foamMesh = new THREE.Mesh(foamGeo, plushFoamMat);
  foamMesh.position.z = -0.075;
  hmd.add(foamMesh);

  // Side temple swivel hinges + rigid sculpted Elite headband arms arcing back cleanly
  for (const sx of [-1, 1]) {
    const hinge = new THREE.Mesh(
      new RoundedBoxGeometry(0.032, 0.075, 0.095, 3, 0.012),
      pearlShellMat
    );
    hinge.position.set(sx * 0.202, 0.012, -0.08);
    hinge.rotation.y = sx * -0.18;
    hmd.add(hinge);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.202, 0.015, -0.11),
      new THREE.Vector3(sx * 0.215, 0.02, -0.26),
      new THREE.Vector3(sx * 0.165, 0.005, -0.41),
      new THREE.Vector3(sx * 0.07, -0.022, -0.475)
    ]);
    const arm = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 28, 0.022, 12, false),
      pearlShellMat
    );
    arm.scale.set(0.65, 1.35, 1.0);
    hmd.add(arm);
  }

  // Rear cushioned occipital cradle + ratcheting fit dial wheel
  const rearPadGeo = createCurvedVisorGeometry(0.24, 0.11, 0.055, 0.022, -0.18);
  const rearPad = new THREE.Mesh(rearPadGeo, plushFoamMat);
  rearPad.position.set(0, -0.015, -0.475);
  const dialWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.026, 24),
    darkSlateMat
  );
  dialWheel.rotation.x = Math.PI / 2;
  dialWheel.position.set(0, -0.015, -0.51);
  hmd.add(rearPad, dialWheel);

  // Flexible soft-weave overhead top comfort strap curving over the crown
  const topStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.095, -0.04),
    new THREE.Vector3(0, 0.185, -0.24),
    new THREE.Vector3(0, 0.025, -0.47)
  ]);
  const topStrap = new THREE.Mesh(
    new THREE.TubeGeometry(topStrapCurve, 24, 0.02, 10, false),
    darkSlateMat
  );
  topStrap.scale.set(1.75, 0.42, 1.0);
  hmd.add(topStrap);

  // Subtle internal dual fresnel optical pancake lenses glimpsed inside the facial cavity
  for (const lx of [-0.072, 0.072]) {
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.014, 24),
      smokedGlassMat
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(lx, 0, -0.095);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.0035, 8, 24), trimGlowMat);
    ring.position.set(lx, 0, -0.102);
    hmd.add(lens, ring);
  }

  vrGroup.add(hmd);

  // Dual ergonomic Sense / Touch VR controllers resting naturally on the desk beside the HMD
  for (const sx of [-0.36, 0.36]) {
    const ctrl = new THREE.Group();
    ctrl.position.set(sx, 0.068, -0.06);
    ctrl.rotation.z = sx * -0.18;
    ctrl.rotation.x = 0.25;

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.021, 0.16, 20), darkSlateMat);
    const thumbCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.022, 24), darkSlateMat);
    thumbCap.position.set(0, 0.072, 0.01);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 12), pearlShellMat);
    stick.position.set(sx * -0.01, 0.088, 0.015);

    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 10, 28), pearlShellMat);
    haloRing.position.set(0, 0.085, 0.035);
    haloRing.rotation.x = Math.PI * 0.34;
    const haloGlow = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0035, 8, 28), trimGlowMat);
    haloGlow.position.set(0, 0.087, 0.036);
    haloGlow.rotation.x = Math.PI * 0.34;

    ctrl.add(grip, thumbCap, stick, haloRing, haloGlow);
    vrGroup.add(ctrl);
  }

  return vrGroup;
}

/**
 * Chapter 06 (2010-2026): Architectural Tempered-Glass PC Gaming Tower with Visible GPU & AIO Cooler
 */
export function buildModernGamingPCTower() {
  const { bumpMap: carbonBump } = getProceduralPBRMaps('carbon');
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');
  const pc = new THREE.Group();
  pc.name = 'modern-pc-gaming-tower';

  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.42,
    metalness: 0.55,
    clearcoat: 0.25,
    bumpMap: carbonBump,
    bumpScale: 0.003
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.28,
    metalness: 0.86,
    bumpMap: brushedBump,
    bumpScale: 0.0025
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.1,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });
  const softAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.35,
    roughness: 0.18
  });
  const gpuTrimMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    emissive: 0xfb923c,
    emissiveIntensity: 2.15,
    roughness: 0.2
  });

  // Main structural frame & rear/top/right walls (open left side so interior GPU & AIO shine cleanly)
  const floorPlate = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.04, 0.64, 3, 0.012), chassisMat);
  floorPlate.position.y = 0.03;
  const roofPlate = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.045, 0.64, 3, 0.012), chassisMat);
  roofPlate.position.y = 0.72;
  const rightWall = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.66, 0.63, 3, 0.01), chassisMat);
  rightWall.position.set(0.165, 0.375, 0);
  const rearWall = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.66, 0.035, 3, 0.01), chassisMat);
  rearWall.position.set(0, 0.375, -0.3);
  const psuShroud = new THREE.Mesh(new RoundedBoxGeometry(0.33, 0.14, 0.58, 3, 0.01), alloyMat);
  psuShroud.position.set(0.005, 0.12, -0.01);
  pc.add(floorPlate, roofPlate, rightWall, rearWall, psuShroud);

  // Machined aluminum chassis feet
  for (const fx of [-0.14, 0.14]) {
    for (const fz of [-0.24, 0.24]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.022, 16), alloyMat);
      foot.position.set(fx, 0.011, fz);
      pc.add(foot);
    }
  }

  // Front perforated mesh intake + 3 dual-ring fans (crisp subtle teal halo rings, zero blowout)
  const frontBezel = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.66, 0.045, 3, 0.012), chassisMat);
  frontBezel.position.set(0, 0.375, 0.3);
  pc.add(frontBezel);
  for (let i = 0; i < 3; i++) {
    const fy = 0.21 + i * 0.17;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 20), alloyMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, fy, 0.312);
    const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0055, 8, 28), softAccentMat);
    fanRing.position.set(0, fy, 0.318);
    pc.add(hub, fanRing);
  }

  // Motherboard plate + VRM heatsink + twin DDR5 RAM blades + GPU card + AIO liquid pump
  const moboPlate = new THREE.Mesh(new RoundedBoxGeometry(0.016, 0.42, 0.36, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.65 }));
  moboPlate.position.set(0.11, 0.43, -0.06);
  const aioPump = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.042, 24), alloyMat);
  aioPump.rotation.z = Math.PI / 2;
  aioPump.position.set(0.075, 0.47, -0.07);
  const aioRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0045, 8, 24), softAccentMat);
  aioRing.rotation.y = Math.PI / 2;
  aioRing.position.set(0.053, 0.47, -0.07);
  pc.add(moboPlate, aioPump, aioRing);

  for (let r = 0; r < 2; r++) {
    const ram = new THREE.Mesh(new RoundedBoxGeometry(0.022, 0.125, 0.012, 2, 0.002), alloyMat);
    ram.position.set(0.088, 0.47, 0.015 + r * 0.022);
    pc.add(ram);
  }

  // Twin curved braided liquid cooler tubes up toward top radiator
  for (const offset of [-0.014, 0.014]) {
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.07, 0.50, -0.07 + offset),
      new THREE.Vector3(0.01, 0.58, -0.02 + offset),
      new THREE.Vector3(0.02, 0.66, 0.08 + offset)
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 16, 0.0085, 8, false), chassisMat);
    pc.add(tube);
  }

  // Prominent triple-slot RTX-style ray-tracing GPU mounted horizontally
  const gpuShroud = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.065, 0.34, 3, 0.012), alloyMat);
  gpuShroud.position.set(0.035, 0.31, -0.04);
  const gpuAccent = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.24), gpuTrimMat);
  gpuAccent.position.set(-0.038, 0.322, -0.03);
  pc.add(gpuShroud, gpuAccent);

  // Tempered glass left window & sleek perimeter border
  const leftGlass = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.63, 0.61, 2, 0.004), glassMat);
  leftGlass.position.set(-0.175, 0.375, 0);
  pc.add(leftGlass);

  return pc;
}

/**
 * Chapter 06 (2010-2026): Docked Hybrid Handheld Gaming Console (Switch / Portable Era)
 */
export function buildModernHybridHandheld() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const hh = new THREE.Group();
  hh.name = 'modern-hybrid-handheld';

  const dockMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.44,
    metalness: 0.25,
    bumpMap: absBump,
    bumpScale: 0.003
  });
  const blueGripMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.22,
    bumpMap: absBump,
    bumpScale: 0.002
  });
  const coralGripMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.22,
    bumpMap: absBump,
    bumpScale: 0.002
  });
  const btnMat = new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.32, metalness: 0.2 });

  // Matte angled charging cradle base + rear tablet support fin
  const cradleBase = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.04, 0.18, 4, 0.012), dockMat);
  cradleBase.position.y = 0.02;
  const cradleLip = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.08, 0.032, 3, 0.008), dockMat);
  cradleLip.position.set(0, 0.06, -0.02);
  cradleLip.rotation.x = -0.18;
  hh.add(cradleBase, cradleLip);

  const body = new THREE.Group();
  body.position.set(0, 0.165, 0.01);
  body.rotation.x = -0.16;

  // Central tablet screen chassis
  const tablet = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.22, 0.022, 3, 0.008), dockMat);
  body.add(tablet);

  // Live portable console gameplay canvas display (horizon mountain open world)
  const screenCanvas = createCanvasScreen(
    256,
    144,
    (ctx, w, h, t) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.58, '#bae6fd');
      grad.addColorStop(0.58, '#15803d');
      grad.addColorStop(1, '#14532d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#0f766e';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.58);
      ctx.lineTo(52, h * 0.34);
      ctx.lineTo(114, h * 0.52);
      ctx.lineTo(176, h * 0.28);
      ctx.lineTo(w, h * 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(w * 0.24 + Math.sin(t * 0.8) * 6, h * 0.22, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(8, 8, 126, 20);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('HYBRID HANDHELD // 60FPS', 14, 21);
    },
    0.08
  );

  const scrMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.325, 0.185),
    new THREE.MeshBasicMaterial({ map: screenCanvas.texture })
  );
  scrMesh.position.z = 0.012;
  body.add(scrMesh);

  // Left Cobalt & Right Coral detachable ergonomic grips
  for (const [side, mat] of [
    [-1, blueGripMat],
    [1, coralGripMat]
  ]) {
    const rail = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.22, 0.032, 4, 0.022), mat);
    rail.position.set(side * 0.222, 0, 0);
    body.add(rail);

    const stick = buildThumbstick(0x0f172a, 0x64748b);
    stick.scale.setScalar(0.34);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(side * 0.222, side < 0 ? 0.044 : -0.022, 0.017);
    body.add(stick);

    for (let b = 0; b < 4; b++) {
      const ang = (b * Math.PI) / 2;
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.008, 12), btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(
        side * 0.222 + Math.cos(ang) * 0.019,
        (side < 0 ? -0.028 : 0.044) + Math.sin(ang) * 0.019,
        0.017
      );
      body.add(btn);
    }
  }

  hh.add(body);
  return { group: hh, screenCanvas };
}

/**
 * Chapter 06 (2010-2026): Next-Gen Two-Tone Wireless Controller on Sculpted Charging Dock
 */
export function buildModernWirelessGamepad() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const root = new THREE.Group();
  root.name = 'modern-wireless-controller';

  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.22,
    bumpMap: absBump,
    bumpScale: 0.003
  });
  const whiteShellMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    roughness: 0.52,
    metalness: 0.1,
    clearcoat: 0.1,
    envMapIntensity: 0.32,
    bumpMap: absBump,
    bumpScale: 0.0025
  });
  const accentStripMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.2,
    roughness: 0.2
  });

  // Compact dark charging cradle base
  const dock = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.04, 0.2, 4, 0.014), darkMat);
  dock.position.y = 0.02;
  const riser = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.09, 0.08, 3, 0.012), darkMat);
  riser.position.set(0, 0.075, -0.02);
  root.add(dock, riser);

  const pad = new THREE.Group();
  pad.scale.setScalar(0.52);
  pad.position.set(0, 0.16, 0.02);
  pad.rotation.x = -0.78;

  const shellGeo = new THREE.ExtrudeGeometry(createGamepadShellShape(0.86, 0.44, 0.13), {
    depth: 0.115,
    bevelEnabled: true,
    bevelSegments: 6,
    steps: 2,
    bevelSize: 0.026,
    bevelThickness: 0.026
  });
  shellGeo.center();
  const shell = new THREE.Mesh(shellGeo, whiteShellMat);
  pad.add(shell);

  const gripTrim = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.2, 0.135, 3, 0.025), darkMat);
  gripTrim.position.set(0, -0.08, 0);
  pad.add(gripTrim);

  // Adaptive touchpad bar + crisp subtle teal light outline
  const touchpad = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.13, 0.025, 2, 0.006), darkMat);
  touchpad.position.set(0, 0.1, 0.068);
  const touchGlow = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.01, 0.008), accentStripMat);
  touchGlow.position.set(0, 0.162, 0.082);
  pad.add(touchpad, touchGlow);

  for (const sx of [-0.14, 0.14]) {
    const stick = buildThumbstick(0x0b101b, 0x64748b);
    stick.scale.setScalar(0.86);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(sx, -0.04, 0.082);
    pad.add(stick);
  }

  const dpad = buildCrossDPad(0x1e293b);
  dpad.rotation.x = Math.PI / 2;
  dpad.position.set(-0.24, 0.075, 0.078);
  pad.add(dpad);

  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI) / 2;
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14), darkMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0.24 + Math.cos(ang) * 0.055, 0.075 + Math.sin(ang) * 0.055, 0.076);
    pad.add(btn);
  }

  root.add(pad);
  return root;
}
