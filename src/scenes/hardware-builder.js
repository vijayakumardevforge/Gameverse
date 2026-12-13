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
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const oscGroup = new THREE.Group();

  const casingMat = new THREE.MeshPhysicalMaterial({
    color: 0x263b2f,
    roughness: 0.44,
    metalness: 0.58,
    clearcoat: 0.28,
    bumpMap: brushedBump,
    bumpScale: 0.004,
    envMapIntensity: 0.9
  });
  const casing = new THREE.Mesh(new RoundedBoxGeometry(1.22, 1.12, 0.96, 4, 0.045), casingMat);
  casing.position.y = 0.56;
  oscGroup.add(casing);

  // Subtle recessed top face frame & rack rails
  const facePlateMat = new THREE.MeshStandardMaterial({
    color: 0x14221b,
    roughness: 0.5,
    metalness: 0.65,
    bumpMap: brushedBump,
    bumpScale: 0.003
  });
  const facePlate = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.98, 0.04, 3, 0.015), facePlateMat);
  facePlate.position.set(0, 0.56, 0.475);
  oscGroup.add(facePlate);

  // Chrome lab pull handles
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.2
  });
  for (const sx of [-0.52, 0.52]) {
    const hGeo = new THREE.TorusGeometry(0.11, 0.016, 10, 24, Math.PI);
    const handle = new THREE.Mesh(hGeo, chromeMat);
    handle.rotation.z = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    handle.rotation.y = Math.PI / 2;
    handle.position.set(sx, 0.56, 0.49);
    oscGroup.add(handle);
  }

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

  // Phenolic rotary knobs + aluminum skirts + amber pilot lamp
  const knobMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.2,
    bumpMap: absBump,
    bumpScale: 0.0025
  });
  for (let i = 0; i < 3; i++) {
    const kGroup = new THREE.Group();
    kGroup.position.set(-0.3 + i * 0.28, 0.17, 0.495);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.018, 28), chromeMat);
    skirt.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.055, 24), knobMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.025;
    kGroup.add(skirt, cap);
    oscGroup.add(kGroup);
  }

  const jewel = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: 0x22c55e,
      emissiveIntensity: 2.0,
      roughness: 0.15
    })
  );
  jewel.position.set(0.4, 0.17, 0.5);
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
    color: 0xf1f5f9,
    roughness: 0.26,
    metalness: 0.08,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
    bumpMap: absBump,
    bumpScale: 0.002,
    envMapIntensity: 1.15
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

  // Subtle brushed aluminum perimeter accent + cyan edge light bar
  const cyanEdge = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.012, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.8 })
  );
  cyanEdge.position.set(0, topY - 0.026, -0.462);
  desk.add(cyanEdge);

  // Geometric brushed titanium legs & feet
  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.69, 0.08, 3, 0.014), titaniumMat);
    leg.position.set(sx, 0.345, -0.02);
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.032, 0.76, 3, 0.01), titaniumMat);
    foot.position.set(sx, 0.016, 0);
    desk.add(leg, foot);
  }

  // Smoked Glass Studio Riser Shelf (rear left/center)
  const riserTopY = topY + 0.095;
  const riserGlass = new THREE.Mesh(new RoundedBoxGeometry(1.18, 0.022, 0.36, 3, 0.008), smokedGlassMat);
  riserGlass.position.set(-0.08, riserTopY - 0.011, -0.22);
  desk.add(riserGlass);
  for (const rx of [-0.56, 0.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.085, 18), titaniumMat);
    post.position.set(rx, topY + 0.042, -0.22);
    desk.add(post);
  }

  // Sleek Curved Ultrawide 4K HDR Monitor mounted on rear-left riser
  const monStandFoot = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.02, 0.2, 3, 0.006), titaniumMat);
  monStandFoot.position.set(-0.22, riserTopY + 0.01, -0.24);
  const monNeck = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.32, 0.035, 3, 0.008), titaniumMat);
  monNeck.position.set(-0.22, riserTopY + 0.16, -0.29);
  desk.add(monStandFoot, monNeck);

  const monPanel = new THREE.Mesh(
    new RoundedBoxGeometry(1.08, 0.46, 0.026, 4, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.22, metalness: 0.85 })
  );
  monPanel.position.set(-0.22, riserTopY + 0.34, -0.24);
  monPanel.rotation.y = 0.08;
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
  scrMesh.position.set(-0.22, riserTopY + 0.34, -0.225);
  scrMesh.rotation.y = 0.08;
  desk.add(scrMesh);

  return { group: desk, topY, screenCanvas };
}

/**
 * Chapter 06 (2010-2026): Flagship Sculpted Curved-Glass Spatial VR Headset on Charging Cradle
 */
export function buildSpatialVRHeadset() {
  const { bumpMap: absBump } = getProceduralPBRMaps('abs');
  const { bumpMap: carbonBump } = getProceduralPBRMaps('carbon');
  const vrGroup = new THREE.Group();

  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xb0bac8,
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.3
  });
  const glassVisorMat = new THREE.MeshPhysicalMaterial({
    color: 0x050914,
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    envMapIntensity: 1.6
  });
  const weaveMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.05,
    bumpMap: carbonBump,
    bumpScale: 0.005
  });
  const lensRimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.15
  });

  // Charging stand pillar (grounded cleanly on Y=0)
  const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.025, 36), titaniumMat);
  standBase.position.y = 0.0125;
  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.24, 24), titaniumMat);
  standStem.position.y = 0.13;
  standStem.rotation.x = -0.1;
  vrGroup.add(standBase, standStem);

  // Floating headset shell centered cleanly on stand cradle
  const hmd = new THREE.Group();
  hmd.position.set(0, 0.28, 0.02);

  // Contoured curved pill silhouette for chassis + visor
  const visorShape = new THREE.Shape();
  const hw = 0.26;
  const hh = 0.125;
  visorShape.moveTo(-hw + 0.09, hh);
  visorShape.lineTo(hw - 0.09, hh);
  visorShape.absarc(hw - 0.09, 0, hh, Math.PI / 2, -Math.PI / 2, true);
  visorShape.quadraticCurveTo(0, -hh * 0.55, -hw + 0.09, -hh);
  visorShape.absarc(-hw + 0.09, 0, hh, -Math.PI / 2, Math.PI / 2, true);

  const frameGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.022,
    bevelThickness: 0.025,
    curveSegments: 28
  });
  frameGeo.center();
  const frameMesh = new THREE.Mesh(frameGeo, titaniumMat);
  hmd.add(frameMesh);

  // Glossy curved smoked obsidian front glass shield
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.016,
    bevelThickness: 0.024,
    curveSegments: 28
  });
  visorGeo.center();
  const visorMesh = new THREE.Mesh(visorGeo, glassVisorMat);
  visorMesh.position.z = 0.068;
  hmd.add(visorMesh);

  // Twin spatial passthrough camera rings on front-left & right corners
  for (const sx of [-0.155, 0.155]) {
    const camBezel = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 10, 24), titaniumMat);
    camBezel.position.set(sx, 0.01, 0.112);
    const camLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 18, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.04, clearcoat: 1.0 })
    );
    camLens.scale.z = 0.45;
    camLens.position.set(sx, 0.01, 0.106);
    hmd.add(camBezel, camLens);
  }

  // Subtle cyan spatial light trace rim & soft facial cushion + halo strap
  const gasket = new THREE.Mesh(visorGeo, weaveMat);
  gasket.scale.set(0.94, 0.94, 1.3);
  gasket.position.z = -0.075;
  hmd.add(gasket);

  const strapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, 0.01, -0.04),
    new THREE.Vector3(-0.27, 0.03, -0.24),
    new THREE.Vector3(0, 0.05, -0.37),
    new THREE.Vector3(0.27, 0.03, -0.24),
    new THREE.Vector3(0.26, 0.01, -0.04)
  ]);
  const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 36, 0.024, 12, false), weaveMat);
  const topStrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.125, -0.02),
    new THREE.Vector3(0, 0.19, -0.18),
    new THREE.Vector3(0, 0.05, -0.37)
  ]);
  const topStrap = new THREE.Mesh(new THREE.TubeGeometry(topStrapCurve, 24, 0.016, 10, false), weaveMat);
  hmd.add(strap, topStrap);

  // Subtle internal lens rings glow
  for (const lx of [-0.085, 0.085]) {
    const eyeGlow = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.004, 8, 24), lensRimMat);
    eyeGlow.position.set(lx, 0, -0.06);
    hmd.add(eyeGlow);
  }

  vrGroup.add(hmd);

  // Dual ergonomic haptic ring controllers flanking the stand
  const ctrlMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.25,
    bumpMap: absBump,
    bumpScale: 0.0025
  });
  for (const sx of [-0.34, 0.34]) {
    const c = new THREE.Group();
    c.position.set(sx, 0.08, 0.12);
    c.rotation.z = sx * -0.2;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.15, 20), ctrlMat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.01, 10, 28), ctrlMat);
    halo.position.y = 0.075;
    halo.rotation.x = Math.PI * 0.35;
    const haloGlow = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.004, 8, 28), lensRimMat);
    haloGlow.position.y = 0.077;
    haloGlow.rotation.x = Math.PI * 0.35;
    c.add(grip, halo, haloGlow);
    vrGroup.add(c);
  }

  return vrGroup;
}
