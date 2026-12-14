import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  tagInteractable,
  getProceduralPBRMaps,
  attachContactShadow,
  createCanvasScreen,
  createPedestal,
  createParticleField,
  animateParticleField,
  createGlowHalo
} from './scene-helpers.js';
import { createCurvedVisorGeometry } from './hardware-builder.js';

function createFutureShaders() {
  const holoUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1.0 },
    uExpand: { value: 1.0 },
    uColorA: { value: new THREE.Color(0x22d3ee) },
    uColorB: { value: new THREE.Color(0xa855f7) }
  };

  // Floor holographic projection matrix (hex cells + sweeping pulse rings)
  const deckMat = new THREE.ShaderMaterial({
    uniforms: holoUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float safeX = (abs(p.x) + abs(p.y)) < 1e-4 ? 1e-4 : p.x;
        float ang = atan(p.y, safeX);

        // Crisp concentric orbital telemetry rings (always edge0 < edge1 in GLSL)
        float rings = 1.0 - smoothstep(0.0, 0.018, abs(fract(r * 4.5 - uTime * 0.14) - 0.5));
        float fineGrid = (1.0 - smoothstep(0.0, 0.015, abs(fract(p.x * 9.0) - 0.5)))
                       + (1.0 - smoothstep(0.0, 0.015, abs(fract(p.y * 9.0) - 0.5)));
        fineGrid *= (1.0 - smoothstep(0.15, 0.88, r)) * 0.25;

        // Rotating radar sector sweep
        float sweep = smoothstep(0.92, 1.0, sin(ang * 2.0 - uTime * 1.15) * 0.5 + 0.5);
        float edgeFade = (1.0 - smoothstep(0.24, 0.98, r)) * smoothstep(0.08, 0.26, r);

        vec3 col = mix(uColorA, uColorB, clamp(r * 0.9 + sin(uTime + ang) * 0.2, 0.0, 1.0));
        float alpha = clamp((rings * 0.22 + fineGrid * 0.65 + sweep * 0.08) * edgeFade * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Upward volumetric hologram emitter cone
  const beamMat = new THREE.ShaderMaterial({
    uniforms: holoUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        float verticalFade = smoothstep(0.0, 0.18, vUv.y) * pow(max(0.0001, 1.0 - vUv.y), 1.45);
        vec3 n = normalize(vNormal + vec3(0.0, 0.0, 1e-5));
        vec3 v = normalize(vViewPos + vec3(0.0, 0.0, 1e-5));
        float fresnel = 0.25 + 0.75 * (1.0 - min(1.0, abs(dot(n, v))));
        float scan = 0.8 + 0.2 * sin(vUv.y * 95.0 - uTime * 5.0);
        float stream = 0.75 + 0.25 * sin(vUv.x * 25.13 + uTime * 2.4);

        vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 0.75, 0.0, 1.0));
        float alpha = clamp(verticalFade * fresnel * scan * stream * 0.14 * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  // Fresnel holographic wireframe core lattice
  const latticeMat = new THREE.ShaderMaterial({
    uniforms: holoUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vElev;
      void main() {
        vec3 p = position;
        float pulse = sin(p.y * 8.0 - uTime * 2.8) * 0.012;
        p += normal * pulse;
        vElev = p.y;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vElev;

      void main() {
        vec3 n = normalize(vNormal + vec3(0.0, 0.0, 1e-5));
        vec3 v = normalize(vViewPos + vec3(0.0, 0.0, 1e-5));
        float ndv = min(1.0, abs(dot(n, v)));
        float fresnel = pow(max(0.0001, 1.0 - ndv), 1.35);
        float scan = 0.78 + 0.22 * sin(vElev * 36.0 - uTime * 4.5);
        vec3 col = mix(uColorA, uColorB, sin(vElev * 3.0 + uTime * 0.9) * 0.5 + 0.5);
        gl_FragColor = vec4(col, clamp((0.22 + fresnel * 0.44) * scan * uOpacity, 0.0, 1.0));
      }
    `,
    wireframe: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  // Living generative adaptive world terrain ring
  const terrainMat = new THREE.ShaderMaterial({
    uniforms: holoUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uExpand;
      varying float vHeight;
      varying float vRadius;
      void main() {
        vec3 p = position;
        float r = length(p.xy);
        float safeX = (abs(p.x) + abs(p.y)) < 1e-4 ? 1e-4 : p.x;
        float angle = atan(p.y, safeX);
        float wave = sin(r * 13.0 - uTime * 1.9 + angle * 3.0) * 0.045
                   + cos(angle * 6.0 + uTime * 1.3) * 0.032;
        float ridge = smoothstep(0.42, 0.72, r) * (1.0 - smoothstep(0.72, 0.88, r));
        p.z += (wave + ridge * 0.065) * uExpand;
        vHeight = clamp(p.z * 8.5 + 0.4, 0.0, 1.0);
        vRadius = r;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vHeight;
      varying float vRadius;

      void main() {
        float ringFade = smoothstep(0.38, 0.48, vRadius) * (1.0 - smoothstep(0.78, 0.89, vRadius));
        vec3 col = mix(uColorB, uColorA, vHeight);
        gl_FragColor = vec4(col, clamp(ringFade * (0.2 + vHeight * 0.36) * uOpacity, 0.0, 1.0));
      }
    `,
    wireframe: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  return { holoUniforms, deckMat, beamMat, latticeMat, terrainMat };
}

function buildAdaptiveWorldCore(chapterData, { carbonBump, brushedBump, beamMat, latticeMat, terrainMat }) {
  const coreGroup = new THREE.Group();
  coreGroup.name = 'future-adaptive-world-core';
  coreGroup.position.set(-0.08, 0.015, -0.04);

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1020,
    roughness: 0.34,
    metalness: 0.45,
    clearcoat: 0.55,
    bumpMap: carbonBump,
    bumpScale: 0.004
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.3,
    envMapIntensity: 0.68,
    bumpMap: brushedBump,
    bumpScale: 0.0025
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.66,
    roughness: 0.18
  });

  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x9333ea,
    emissiveIntensity: 0.62,
    roughness: 0.18
  });

  // Precision machined magnetic levitation emitter pad
  const emitterPad = new THREE.Group();
  const outerShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.65, 0.085, 16), carbonMat);
  outerShroud.position.y = 0.042;
  const alloyCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.49, 0.036, 32), titaniumMat);
  alloyCollar.position.y = 0.095;
  const emitterAperture = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.016, 12, 48), cyanGlowMat);
  emitterAperture.rotation.x = Math.PI / 2;
  emitterAperture.position.y = 0.114;
  const emitterMirror = new THREE.Mesh(
    new THREE.CylinderGeometry(0.30, 0.30, 0.02, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0x020817,
      roughness: 0.05,
      metalness: 0.9,
      clearcoat: 1.0
    })
  );
  emitterMirror.position.y = 0.106;
  emitterPad.add(outerShroud, alloyCollar, emitterAperture, emitterMirror);

  // 4 perimeter stabilizing wing fins around emitter
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.068, 0.24, 3, 0.012), titaniumMat);
    fin.position.set(Math.cos(angle) * 0.56, 0.042, Math.sin(angle) * 0.56);
    fin.rotation.y = -angle + Math.PI / 2;
    fin.rotation.x = -0.22;
    emitterPad.add(fin);
  }
  coreGroup.add(emitterPad);
  attachContactShadow(emitterPad, coreGroup, 0.004, 0.68);

  // Volumetric hologram projection beam rising from emitter mirror
  const beamCone = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.30, 1.38, 48, 1, true), beamMat);
  beamCone.position.y = 0.80;
  coreGroup.add(beamCone);

  // Floating Adaptive AI Neural World Core
  const floatingCore = new THREE.Group();
  floatingCore.position.y = 1.12;

  // Obsidian mirror quantum singularity nucleus
  const obsidianHeart = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.21, 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x030712,
      roughness: 0.06,
      metalness: 0.88,
      clearcoat: 1.0,
      iridescence: 0.85,
      iridescenceIOR: 1.38
    })
  );
  floatingCore.add(obsidianHeart);

  // Dual counter-rotating geodesic holographic lattices
  const innerLattice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), latticeMat);
  const outerLattice = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), latticeMat);
  outerLattice.rotation.set(0.4, 0.6, 0.2);
  floatingCore.add(innerLattice, outerLattice);

  // Living generative voxel/topographic terrain ring orbiting equator
  const terrainRing = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.76, 44, 7), terrainMat);
  terrainRing.rotation.x = -Math.PI / 2;
  floatingCore.add(terrainRing);

  // Three nested aerospace titanium + energy gyroscope gimbals
  const ringOuter = new THREE.Group();
  const ringOuterMetal = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.016, 12, 72), titaniumMat);
  const ringOuterGlow = new THREE.Mesh(new THREE.TorusGeometry(0.822, 0.007, 8, 72), cyanGlowMat);
  ringOuter.add(ringOuterMetal, ringOuterGlow);
  ringOuter.rotation.set(0.48, 0.25, 0.12);

  const ringMid = new THREE.Group();
  const ringMidMetal = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.013, 12, 64), titaniumMat);
  const ringMidGlow = new THREE.Mesh(new THREE.TorusGeometry(0.664, 0.006, 8, 64), violetGlowMat);
  ringMid.add(ringMidMetal, ringMidGlow);
  ringMid.rotation.set(-0.62, 0.45, 0.35);

  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.008, 10, 56), cyanGlowMat);
  ringInner.rotation.set(1.18, -0.3, 0.0);

  floatingCore.add(ringOuter, ringMid, ringInner);

  // Instanced photonic satellite telemetry nodes orbiting the core (single draw call)
  const satCount = 16;
  const satGeo = new THREE.OctahedronGeometry(0.024, 0);
  const satInst = new THREE.InstancedMesh(satGeo, cyanGlowMat, satCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < satCount; i++) {
    const phi = (i / satCount) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.84 : 0.68;
    dummy.position.set(Math.cos(phi) * rad, Math.sin(phi * 2) * 0.11, Math.sin(phi) * rad);
    dummy.rotation.set(phi, phi * 0.5, 0);
    dummy.updateMatrix();
    satInst.setMatrixAt(i, dummy.matrix);
  }
  satInst.instanceMatrix.needsUpdate = true;
  floatingCore.add(satInst);

  const coreHalo = createGlowHalo(0x22d3ee, 2.0, 0.11);
  coreHalo.position.set(0, 0, -0.35);
  floatingCore.add(coreHalo);

  coreGroup.add(floatingCore);

  tagInteractable(coreGroup, {
    ...(chapterData?.interactiveObjects?.[0] || {
      id: 'holo-ai-core',
      title: 'Speculative Adaptive World Core'
    }),
    chapterId: chapterData?.id || 'future'
  });

  return {
    coreGroup,
    floatingCore,
    innerLattice,
    outerLattice,
    ringOuter,
    ringMid,
    ringInner,
    satInst
  };
}

function buildSpatialARVisorStation(chapterData, { carbonBump, brushedBump }) {
  const visorGroup = new THREE.Group();
  visorGroup.name = 'future-spatial-ar-visor';
  visorGroup.position.set(-0.92, 0.015, 0.78);
  visorGroup.rotation.y = 0.52;

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1020,
    roughness: 0.32,
    metalness: 0.42,
    clearcoat: 0.6,
    bumpMap: carbonBump,
    bumpScale: 0.003
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.35,
    envMapIntensity: 0.68,
    bumpMap: brushedBump,
    bumpScale: 0.002
  });

  const cyanTrimMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.62,
    roughness: 0.16
  });

  // Obsidian beveled inductive dock (ultra-low profile sculpted plinth + slim neck)
  const dockGroup = new THREE.Group();
  const dockBase = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.036, 0.34, 4, 0.014), carbonMat);
  dockBase.position.y = 0.018;
  const dockCoil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 10, 40), cyanTrimMat);
  dockCoil.rotation.x = Math.PI / 2;
  dockCoil.position.y = 0.038;
  const cradleNeck = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.135, 0.065, 3, 0.014), carbonMat);
  cradleNeck.position.set(0, 0.095, -0.065);
  cradleNeck.rotation.x = 0.28;
  dockGroup.add(dockBase, dockCoil, cradleNeck);
  visorGroup.add(dockGroup);
  attachContactShadow(dockGroup, visorGroup, 0.004, 0.65);

  // Ultra-sleek 2030s Spatial AR Glasses perched on inductive cradle
  const glasses = new THREE.Group();
  glasses.position.set(0, 0.23, 0.04);
  glasses.rotation.x = -0.14;

  // Smoked sapphire iridescent wrap-around visor lens
  const lensGeo = createCurvedVisorGeometry(0.74, 0.21, 0.022, 0.02, 0.29);
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x040d21,
    metalness: 0.25,
    roughness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 1.0,
    iridescenceIOR: 1.48,
    transparent: true,
    opacity: 0.86
  });
  const frontLens = new THREE.Mesh(lensGeo, lensMat);
  glasses.add(frontLens);

  // Dual glowing micro-OLED photonic waveguide optics behind curved lens (sleek slim rings)
  const opticMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.46,
    roughness: 0.14,
    transparent: true,
    opacity: 0.36
  });
  for (const sx of [-0.14, 0.14]) {
    const opticRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 10, 28), opticMat);
    opticRim.position.set(sx, 0.006, -0.026);
    opticRim.rotation.y = sx > 0 ? -0.24 : 0.24;
    const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.048, 24), opticMat);
    opticLens.position.copy(opticRim.position);
    opticLens.rotation.y = opticRim.rotation.y;
    glasses.add(opticRim, opticLens);
  }

  // Sculpted titanium brow rail + nose frame bridge
  const browGeo = createCurvedVisorGeometry(0.76, 0.032, 0.03, 0.01, 0.29);
  const browBar = new THREE.Mesh(browGeo, titaniumMat);
  browBar.position.set(0, 0.096, -0.004);
  glasses.add(browBar);

  // Swept aerodynamic temples with embedded glowing telemetry bars
  for (const side of [-1, 1]) {
    const temple = new THREE.Group();
    temple.position.set(side * 0.34, 0.036, -0.08);
    temple.rotation.y = side * -0.12;

    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.024, 0.038, 0.42, 3, 0.008), titaniumMat);
    arm.position.z = -0.19;
    const sensorStrip = new THREE.Mesh(new RoundedBoxGeometry(0.008, 0.012, 0.24, 2, 0.003), cyanTrimMat);
    sensorStrip.position.set(side * 0.012, 0, -0.16);
    const neuralPod = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.048, 0.11, 3, 0.012), carbonMat);
    neuralPod.position.z = -0.37;

    temple.add(arm, sensorStrip, neuralPod);
    glasses.add(temple);
  }
  visorGroup.add(glasses);

  // Dual Neural Haptic Finger Rings resting right beside dock
  for (let i = 0; i < 2; i++) {
    const ringGrp = new THREE.Group();
    ringGrp.position.set(0.42 + i * 0.14, 0.058, 0.14 - i * 0.10);
    ringGrp.rotation.set(-0.35, 0.4 * (i === 0 ? 1 : -1), 0.18);
    const outerBand = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 12, 32), carbonMat);
    const innerBand = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 8, 32), cyanTrimMat);
    ringGrp.add(outerBand, innerBand);
    visorGroup.add(ringGrp);
  }

  // Live Curved Holographic Spatial AR HUD floating gracefully above the glasses
  const holoHudCanvas = createCanvasScreen(
    512,
    256,
    (ctx, w, h, t) => {
      // Pure black pixels become 100% transparent under AdditiveBlending
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Holographic frame brackets & subtle scan grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, w - 28, h - 28);

      ctx.strokeStyle = 'rgba(168, 85, 247, 0.22)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w - 24; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 22);
        ctx.lineTo(gx, h - 22);
        ctx.stroke();
      }
      for (let gy = 36; gy < h - 22; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(22, gy);
        ctx.lineTo(w - 22, gy);
        ctx.stroke();
      }

      // Live rotating spatial radar reticle (left)
      const cx = 112;
      const cy = 128;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, t * 0.9, t * 0.9 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(cx, cy, 31, -t * 1.3, -t * 1.3 + Math.PI * 1.2);
      ctx.stroke();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(t * 2.1) * 14, cy + Math.sin(t * 2.1) * 10, 4, 0, Math.PI * 2);
      ctx.fill();

      // Adaptive neural wave telemetry (right)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let x = 200; x <= 474; x += 6) {
        const phase = (x - 200) * 0.045 - t * 4.5;
        const y = 120 + Math.sin(phase) * 22 * Math.cos(phase * 0.35) + Math.cos(phase * 2.2) * 8;
        if (x === 200) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Telemetry header & status readouts
      ctx.fillStyle = '#67e8f9';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('SPATIAL MR // NEURAL LINK ACTIVE', 34, 46);
      ctx.fillStyle = '#c084fc';
      ctx.font = '15px monospace';
      ctx.fillText('LATENCY 0.3ms  |  AI WORLD GEN: LIVE', 200, 198);
    },
    0.05
  );

  // Gently concave curved plane facing viewer (+Z) -> upright, readable text, zero mirroring
  const hudGeo = new THREE.PlaneGeometry(0.92, 0.44, 20, 4);
  const pos = hudGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, 0.13 * Math.pow(x / 0.46, 2));
  }
  hudGeo.computeVertexNormals();

  const hudMat = new THREE.MeshBasicMaterial({
    map: holoHudCanvas.texture,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const hudScreen = new THREE.Mesh(hudGeo, hudMat);
  hudScreen.scale.setScalar(0.84);
  hudScreen.position.set(0.08, 0.54, -0.14);
  visorGroup.add(hudScreen);

  tagInteractable(visorGroup, {
    ...(chapterData?.interactiveObjects?.[1] || {
      id: 'spatial-visor',
      title: 'Speculative Spatial Mixed-Reality Concept'
    }),
    chapterId: chapterData?.id || 'future'
  });

  return { visorGroup, glasses, hudScreen, holoHudCanvas };
}

function buildQuantumNeuralTower({ carbonBump, brushedBump }) {
  const tower = new THREE.Group();
  tower.name = 'future-quantum-console-tower';
  tower.position.set(1.36, 0.015, 0.14);
  tower.rotation.y = -0.62;

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1222,
    roughness: 0.28,
    metalness: 0.48,
    clearcoat: 0.65,
    bumpMap: carbonBump,
    bumpScale: 0.004
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x475569,
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.35,
    envMapIntensity: 0.72,
    bumpMap: brushedBump,
    bumpScale: 0.0025
  });

  const copperMat = new THREE.MeshPhysicalMaterial({
    color: 0xe09f5a,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.3,
    envMapIntensity: 0.88
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.58,
    roughness: 0.16
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c1e38,
    roughness: 0.04,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });

  // Anchored heavy titanium base plinth with restrained cyan perimeter channel
  const foot = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.065, 0.54, 4, 0.018), titaniumMat);
  foot.position.y = 0.032;
  const footGlow = new THREE.Mesh(new RoundedBoxGeometry(0.688, 0.008, 0.548, 2, 0.003), cyanGlowMat);
  footGlow.position.y = 0.012;
  tower.add(foot, footGlow);
  attachContactShadow(foot, tower, 0.004, 0.7);

  // Twin angled matte-carbon + brushed-titanium split monolith chassis blades
  for (const side of [-1, 1]) {
    const blade = new THREE.Group();
    blade.position.set(side * 0.175, 0.64, 0);
    blade.rotation.z = side * 0.045;

    const shell = new THREE.Mesh(new RoundedBoxGeometry(0.155, 1.16, 0.44, 5, 0.028), carbonMat);
    const trimRib = new THREE.Mesh(new RoundedBoxGeometry(0.025, 1.10, 0.455, 3, 0.008), titaniumMat);
    trimRib.position.x = side * 0.072;

    const innerLightPipe = new THREE.Mesh(new RoundedBoxGeometry(0.01, 0.98, 0.32, 2, 0.003), cyanGlowMat);
    innerLightPipe.position.x = side * -0.078;

    // Sculpted upper thermal louver fins
    for (let f = 0; f < 4; f++) {
      const fin = new THREE.Mesh(new RoundedBoxGeometry(0.165, 0.016, 0.18, 2, 0.004), titaniumMat);
      fin.position.set(side * 0.006, 0.34 + f * 0.055, 0.14);
      fin.rotation.x = 0.25;
      blade.add(fin);
    }

    blade.add(shell, trimRib, innerLightPipe);
    tower.add(blade);
  }

  // Exposed central glass cavity revealing floating photonics qubit processor
  const glassCore = new THREE.Mesh(new RoundedBoxGeometry(0.13, 1.04, 0.34, 3, 0.014), glassMat);
  glassCore.position.set(0, 0.62, 0);
  tower.add(glassCore);

  const qubitSpindle = new THREE.Group();
  qubitSpindle.position.set(0, 0.62, 0);
  const centralBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.94, 16), cyanGlowMat);
  qubitSpindle.add(centralBeam);

  // 4 floating copper-gold cryo-resonator rings around photonics beam
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.013, 12, 32), copperMat);
    ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
    ring.position.y = -0.30 + i * 0.20;
    qubitSpindle.add(ring);
  }

  const qubitDiamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.058, 0),
    new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 0.74,
      roughness: 0.14
    })
  );
  qubitDiamond.position.y = 0.02;
  qubitSpindle.add(qubitDiamond);
  tower.add(qubitSpindle);

  return { tower, qubitSpindle, qubitDiamond };
}

export async function createFutureScene({ qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-future';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  // Obsidian Quantum Stage + Matte Deep-Space Mirror Plate + Holographic Hex Radar Deck
  const pedestal = createPedestal(2.55, 0x040712, 0x22d3ee);
  pedestal.traverse((c) => {
    if (c.isMesh && c.material?.emissive && c.material.emissive.getHex() > 0) {
      c.material.color.setHex(0x0b3650);
      c.material.emissive.setHex(0x22d3ee);
      c.material.emissiveIntensity = 2.35;
    }
  });
  stage.add(pedestal);

  const outerRimBleed = new THREE.Mesh(
    new THREE.RingGeometry(2.36, 2.52, 72),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  outerRimBleed.rotation.x = -Math.PI / 2;
  outerRimBleed.position.y = 0.0172;
  stage.add(outerRimBleed);

  const { holoUniforms, deckMat, beamMat, latticeMat, terrainMat } = createFutureShaders();
  const { bumpMap: carbonBump } = getProceduralPBRMaps('carbon');
  const { bumpMap: brushedBump } = getProceduralPBRMaps('brushed');

  const obsidianDeckPlate = new THREE.Mesh(
    new THREE.CircleGeometry(2.43, 64),
    new THREE.MeshStandardMaterial({
      color: 0x020612,
      roughness: 0.85,
      metalness: 0.08
    })
  );
  obsidianDeckPlate.rotation.x = -Math.PI / 2;
  obsidianDeckPlate.position.y = 0.0162;
  stage.add(obsidianDeckPlate);

  const holoDeckDisc = new THREE.Mesh(new THREE.CircleGeometry(2.38, 64), deckMat);
  holoDeckDisc.rotation.x = -Math.PI / 2;
  holoDeckDisc.position.y = 0.0178;
  stage.add(holoDeckDisc);

  // Build 3 signature futuristic gaming pieces
  const {
    coreGroup,
    floatingCore,
    innerLattice,
    outerLattice,
    ringOuter,
    ringMid,
    ringInner,
    satInst
  } = buildAdaptiveWorldCore(chapterData, {
    carbonBump,
    brushedBump,
    beamMat,
    latticeMat,
    terrainMat
  });
  stage.add(coreGroup);

  const { visorGroup, glasses, hudScreen, holoHudCanvas } = buildSpatialARVisorStation(chapterData, {
    carbonBump,
    brushedBump
  });
  stage.add(visorGroup);

  const { tower, qubitSpindle, qubitDiamond } = buildQuantumNeuralTower({
    carbonBump,
    brushedBump
  });
  stage.add(tower);

  // Lightweight unshadowed upward cyan core fill light for crisp metallic catchlights (zero floor washout)
  const coreGlowLight = new THREE.PointLight(0x22d3ee, 0.68, 3.6, 2);
  coreGlowLight.position.set(0.05, 0.95, 0.35);
  stage.add(coreGlowLight);

  const pCount = Math.round(160 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x38bdf8, 6.2, 0.052);
  group.add(particles);

  let localProgress = 0;

  return {
    group,
    interactables: [coreGroup, visorGroup],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      holoUniforms.uTime.value = elapsed;
      holoUniforms.uExpand.value = 0.9 + localProgress * 0.25;
      holoHudCanvas.update(dt, elapsed);

      if (reducedMotion) return;

      // Adaptive World Core subtle hover & precision gimbal choreography
      floatingCore.position.y = 1.12 + Math.sin(elapsed * 1.45) * 0.065;
      innerLattice.rotation.y = elapsed * 0.45;
      innerLattice.rotation.x = Math.sin(elapsed * 0.6) * 0.25;
      outerLattice.rotation.y = -elapsed * 0.32;
      ringOuter.rotation.z = 0.12 + elapsed * 0.34;
      ringMid.rotation.x = -0.62 + elapsed * 0.42;
      ringInner.rotation.y = -0.3 - elapsed * 0.56;
      satInst.rotation.y = elapsed * 0.38;

      // Spatial HUD gentle breath hover & glasses micro-parallax
      hudScreen.position.y = 0.54 + Math.sin(elapsed * 1.6 + 0.8) * 0.016;
      glasses.rotation.y = Math.sin(elapsed * 0.85) * 0.04;

      // Quantum console core pulse & slow spindle rotation
      qubitSpindle.rotation.y = elapsed * 0.52;
      qubitDiamond.rotation.y = -elapsed * 1.4;
      qubitDiamond.position.y = 0.02 + Math.sin(elapsed * 2.2) * 0.035;

      animateParticleField(particles, elapsed, 0.26);
    },
    dispose() {
      holoHudCanvas.dispose();
    }
  };
}
