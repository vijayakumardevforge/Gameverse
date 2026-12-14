import * as THREE from 'three';

function createSoftBokehTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.25, 'rgba(255, 255, 255, 0.72)');
  g.addColorStop(0.6, 'rgba(255, 255, 255, 0.18)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.userData._sharedAsset = true;
  return tex;
}

// Tapered volumetric beam mesh with longitudinal tail-fade shader (no blunt blocky cube ends)
function createTaperedStreakMesh(count, paletteHex) {
  const geo = new THREE.CylinderGeometry(0.004, 0.022, 2.6, 6, 1, true);
  geo.rotateX(Math.PI / 2); // Align along Z axis so leading tip faces +Z

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        // vUv.y = 1 near tip (+Z), 0 at trailing tail (-Z): crisp bright head, velvety tail fade
        float tail = smoothstep(0.0, 0.72, vUv.y);
        float tipSoft = 1.0 - smoothstep(0.92, 1.0, vUv.y);
        float alpha = tail * tipSoft * uOpacity;
        vec3 col = mix(vColor, vec3(1.0), tail * 0.42);
        gl_FragColor = vec4(col * 1.35, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, new THREE.Color(paletteHex[i % paletteHex.length]));
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return { mesh, mat };
}

function createFresnelRingMaterial(colorHex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float core = pow(max(0.0, abs(dot(vNormal, vView))), 1.4);
        float rim = 1.0 - core;
        float alpha = (core * 0.85 + rim * 0.35) * uOpacity;
        vec3 col = mix(uColor, vec3(1.0), core * 0.55);
        gl_FragColor = vec4(col * 1.4, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

export class TransitionFX {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'transition-fx-bridge';
    this.group.visible = false;
    scene.add(this.group);

    this.dummy = new THREE.Object3D();
    this.bokehTex = createSoftBokehTexture();

    // 1. Opening -> Chapter 01: 3D Oscilloscope Cathode Phosphor Rings
    this.phosphorGroup = new THREE.Group();
    this.phosphorMats = [];
    this.phosphorRings = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 1 ? 0x22d3ee : 0x4ade80,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.95 + i * 0.42, 0.022, 12, 64),
        mat
      );
      ring.rotation.x = Math.PI * 0.42;
      this.phosphorMats.push(mat);
      this.phosphorRings.push(ring);
      this.phosphorGroup.add(ring);
    }
    this.group.add(this.phosphorGroup);

    // 2. Chapter 01 -> Chapter 02: 5-Ring Synthwave Arcade Hyperspace Warp Portals
    this.portalGroup = new THREE.Group();
    this.portalMats = [];
    this.portalFrames = [];
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xec4899 : 0x22d3ee,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const frame = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.24, 4), mat);
      frame.rotation.z = Math.PI / 4 + i * 0.14;
      this.portalMats.push(mat);
      this.portalFrames.push(frame);
      this.portalGroup.add(frame);
    }
    this.group.add(this.portalGroup);

    // 3. Pixel / Polygon Vortex Burst (Arcade -> Pixel -> 3D Revolution)
    const cubeGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.vortexMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.vortexCount = 48;
    this.vortexMesh = new THREE.InstancedMesh(cubeGeo, this.vortexMat, this.vortexCount);
    const palette = [0xfacc15, 0xec4899, 0x22d3ee, 0x38bdf8, 0xc084fc];
    this.vortexSeeds = [];
    for (let i = 0; i < this.vortexCount; i++) {
      this.vortexSeeds.push({
        ang: (i / this.vortexCount) * Math.PI * 4,
        rad: 0.4 + (i % 8) * 0.28,
        y: ((i % 9) - 4) * 0.32,
        z: ((i % 6) - 2.5) * 0.5
      });
      this.vortexMesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
      this.vortexMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (this.vortexMesh.instanceColor) this.vortexMesh.instanceColor.needsUpdate = true;
    this.group.add(this.vortexMesh);

    // 4. Chapter 04 -> Chapter 05: Silky GLSL Fiber-Optic S-Curve Particle Stream (zero clunky wireframe)
    const fiberCount = 150;
    const fiberPos = new Float32Array(fiberCount * 3);
    const fiberCol = new Float32Array(fiberCount * 3);
    const fiberSeed = new Float32Array(fiberCount);
    const cEmer = new THREE.Color(0x10b981);
    const cCyan = new THREE.Color(0x38bdf8);
    for (let i = 0; i < fiberCount; i++) {
      const t = i / fiberCount;
      fiberPos[i * 3] = (t - 0.5) * 5.2 + Math.sin(t * Math.PI * 3) * 0.55;
      fiberPos[i * 3 + 1] = ((i % 7) - 3) * 0.22 + Math.cos(t * Math.PI * 2) * 0.35;
      fiberPos[i * 3 + 2] = (t - 0.5) * -5.0;
      const col = i % 2 === 0 ? cEmer : cCyan;
      fiberCol[i * 3] = col.r;
      fiberCol[i * 3 + 1] = col.g;
      fiberCol[i * 3 + 2] = col.b;
      fiberSeed[i] = t * Math.PI * 2;
    }
    const fiberGeo = new THREE.BufferGeometry();
    fiberGeo.setAttribute('position', new THREE.BufferAttribute(fiberPos, 3));
    fiberGeo.setAttribute('color', new THREE.BufferAttribute(fiberCol, 3));
    fiberGeo.setAttribute('aSeed', new THREE.BufferAttribute(fiberSeed, 1));
    this.fiberUniforms = { uProgress: { value: 0 }, uOpacity: { value: 0 } };
    this.fiberMat = new THREE.ShaderMaterial({
      uniforms: this.fiberUniforms,
      vertexShader: `
        attribute vec3 color;
        attribute float aSeed;
        uniform float uProgress;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vCol = color;
          vec3 p = position;
          float flow = fract(aSeed / 6.28318 + uProgress * 1.25);
          p.x = (flow - 0.5) * 6.0;
          p.y += sin(flow * 6.28318 + aSeed) * 0.45;
          p.z = -3.5 + flow * 5.5;
          vAlpha = sin(flow * 3.14159);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 18.0 / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.04, d) * vAlpha * uOpacity;
          gl_FragColor = vec4(vCol * 1.4, a);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.fiberParticles = new THREE.Points(fiberGeo, this.fiberMat);
    this.group.add(this.fiberParticles);

    // 5. Chapter 05 -> Chapter 06: Soft Luminous HDR Bokeh Rack-Focus Sweep
    const bokehCount = 72;
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCol = new Float32Array(bokehCount * 3);
    const bokehSize = new Float32Array(bokehCount);
    const cWarm = new THREE.Color(0xfb7185);
    const cIce = new THREE.Color(0x38bdf8);
    const cWhite = new THREE.Color(0xffffff);
    for (let i = 0; i < bokehCount; i++) {
      const a = (i / bokehCount) * Math.PI * 2;
      const r = 0.8 + (i % 6) * 0.62;
      bokehPos[i * 3] = Math.cos(a) * r;
      bokehPos[i * 3 + 1] = Math.sin(a) * r * 0.65;
      bokehPos[i * 3 + 2] = ((i % 9) - 4) * 0.7;
      const c = i % 3 === 0 ? cWarm : i % 3 === 1 ? cIce : cWhite;
      bokehCol[i * 3] = c.r;
      bokehCol[i * 3 + 1] = c.g;
      bokehCol[i * 3 + 2] = c.b;
      bokehSize[i] = 32 + (i % 5) * 16;
    }
    const bokehGeo = new THREE.BufferGeometry();
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCol, 3));
    bokehGeo.setAttribute('aSize', new THREE.BufferAttribute(bokehSize, 1));
    this.bokehUniforms = { uProgress: { value: 0 }, uOpacity: { value: 0 } };
    this.bokehMat = new THREE.ShaderMaterial({
      uniforms: this.bokehUniforms,
      vertexShader: `
        attribute vec3 color;
        attribute float aSize;
        uniform float uProgress;
        varying vec3 vCol;
        void main() {
          vCol = color;
          vec3 p = position;
          float sweep = (uProgress - 0.5) * 3.8;
          p.x -= sweep;
          p.z += sin(uProgress * 3.14159 + p.y) * 1.4;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSize * (3.6 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vCol;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          // Soft ethereal Gaussian outer halo + warm glowing center
          float outerGlow = exp(-d * d * 16.0);
          float orbBody = smoothstep(0.49, 0.14, d) * 0.42;
          float hotCore = smoothstep(0.24, 0.0, d);
          vec3 col = mix(vCol * 1.35, vec3(1.0), hotCore * 0.52);
          float alpha = clamp(outerGlow * 0.78 + orbBody * 0.55, 0.0, 1.0) * uOpacity;
          gl_FragColor = vec4(col * (1.28 + hotCore * 0.95), alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.bokehSweep = new THREE.Points(bokehGeo, this.bokehMat);
    this.group.add(this.bokehSweep);

    // 6. Chapter 06 -> Chapter 07: Fresnel Volumetric Quantum Gyroscope + Fine DNA Stardust Helix
    this.quantumGroup = new THREE.Group();
    this.gyroMats = [];
    this.gyroRings = [];
    const gyroColors = [0x22d3ee, 0xa855f7, 0x38bdf8];
    for (let i = 0; i < 3; i++) {
      const gMat = createFresnelRingMaterial(gyroColors[i]);
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(1.12 + i * 0.28, 0.024, 14, 72), gMat);
      this.gyroMats.push(gMat);
      this.gyroRings.push(gRing);
      this.quantumGroup.add(gRing);
    }

    const qCount = 140;
    const qPos = new Float32Array(qCount * 3);
    const qCol = new Float32Array(qCount * 3);
    const qSeed = new Float32Array(qCount);
    const qCyan = new THREE.Color(0x22d3ee);
    const qViol = new THREE.Color(0xc084fc);
    const qGlow = new THREE.Color(0xf8fafc);
    for (let i = 0; i < qCount; i++) {
      qPos[i * 3] = 0;
      qPos[i * 3 + 1] = 0;
      qPos[i * 3 + 2] = 0;
      const c = i % 5 === 0 ? qGlow : i % 2 === 0 ? qCyan : qViol;
      qCol[i * 3] = c.r;
      qCol[i * 3 + 1] = c.g;
      qCol[i * 3 + 2] = c.b;
      qSeed[i] = i / qCount;
    }
    const qGeo = new THREE.BufferGeometry();
    qGeo.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
    qGeo.setAttribute('color', new THREE.BufferAttribute(qCol, 3));
    qGeo.setAttribute('aSeed', new THREE.BufferAttribute(qSeed, 1));
    this.qHelixUniforms = { uProgress: { value: 0 }, uOpacity: { value: 0 } };
    this.qHelixMat = new THREE.ShaderMaterial({
      uniforms: this.qHelixUniforms,
      vertexShader: `
        attribute vec3 color;
        attribute float aSeed;
        uniform float uProgress;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vCol = color;
          float phase = fract(aSeed + uProgress * 1.15);
          float strand = mod(floor(aSeed * 140.0), 2.0) * 3.14159;
          float ang = strand + phase * 12.566;
          float rad = (0.7 + sin(phase * 3.14159) * 0.75);
          vec3 p = vec3(cos(ang) * rad, (phase - 0.5) * 3.2, sin(ang) * rad);
          vAlpha = sin(phase * 3.14159);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 15.0 / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vCol * 1.45, glow * vAlpha * uOpacity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.qHelixPoints = new THREE.Points(qGeo, this.qHelixMat);
    this.quantumGroup.add(this.qHelixPoints);
    this.group.add(this.quantumGroup);

    // 7. After Chapter 07 Grand Finale Launch: Cinema-Grade Volumetric Stardrive Warp Needles + Nova Aura
    this.finaleGroup = new THREE.Group();
    this.starWarpCount = 72;
    const finaleColors = [0xfacc15, 0x22d3ee, 0xc084fc, 0xf8fafc, 0x38bdf8];
    const { mesh: warpMesh, mat: warpMat } = createTaperedStreakMesh(this.starWarpCount, finaleColors);
    this.starWarpMesh = warpMesh;
    this.starWarpMat = warpMat;
    this.starWarpSeeds = [];
    for (let i = 0; i < this.starWarpCount; i++) {
      const ang = (i / this.starWarpCount) * Math.PI * 2 + (i % 5) * 0.14;
      const rad = 0.85 + (i % 7) * 0.54;
      this.starWarpSeeds.push({
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad * 0.76,
        zOffset: (i % 11) * 0.85
      });
    }
    this.finaleGroup.add(this.starWarpMesh);

    // Soft Fresnel shockwave rings + central golden/cyan starflare aura
    this.novaMats = [];
    this.novaRings = [];
    for (let i = 0; i < 2; i++) {
      const nMat = createFresnelRingMaterial(i === 0 ? 0x22d3ee : 0xfacc15);
      const nRing = new THREE.Mesh(new THREE.TorusGeometry(1.15 + i * 0.42, 0.036, 16, 72), nMat);
      this.novaMats.push(nMat);
      this.novaRings.push(nRing);
      this.finaleGroup.add(nRing);
    }
    this.novaCoreMat = new THREE.SpriteMaterial({
      map: this.bokehTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.novaCore = new THREE.Sprite(this.novaCoreMat);
    this.novaCore.scale.set(4.5, 4.5, 1);
    this.finaleGroup.add(this.novaCore);

    this.group.add(this.finaleGroup);
  }

  update(activeTransition, intensity, progress, isMobile = false) {
    if (!activeTransition || intensity <= 0.02) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const cx = isMobile ? 0 : 1.75;
    const cy = isMobile ? 0.75 : 0.25;

    this.phosphorGroup.visible = false;
    this.portalGroup.visible = false;
    this.vortexMesh.visible = false;
    this.fiberParticles.visible = false;
    this.bokehSweep.visible = false;
    this.quantumGroup.visible = false;
    this.finaleGroup.visible = false;

    if (activeTransition === 'opening->beginning') {
      this.phosphorGroup.visible = true;
      this.phosphorGroup.position.set(cx, cy - 0.15, 0);
      for (let i = 0; i < this.phosphorRings.length; i++) {
        const ring = this.phosphorRings[i];
        const phase = (progress * 1.4 + i * 0.24) % 1;
        ring.position.y = -0.75 + phase * 1.6;
        ring.rotation.z = progress * Math.PI * (i % 2 === 0 ? 1 : -1);
        ring.scale.setScalar(0.38 + Math.sin(phase * Math.PI) * 0.95);
        this.phosphorMats[i].opacity = intensity * (1 - phase * 0.45) * 0.78;
      }
    } else if (activeTransition === 'beginning->arcade') {
      this.portalGroup.visible = true;
      this.portalGroup.position.set(cx - 0.15, cy + 0.15, 0);
      for (let i = 0; i < this.portalFrames.length; i++) {
        const frame = this.portalFrames[i];
        const travel = (progress * 1.8 + i / this.portalFrames.length) % 1;
        frame.position.z = -12 + travel * 13.5;
        frame.rotation.z = Math.PI / 4 + progress * 0.8 + i * 0.16;
        frame.scale.setScalar(0.45 + travel * 1.45);
        this.portalMats[i].opacity = intensity * Math.sin(travel * Math.PI) * 0.72;
      }
    } else if (activeTransition === 'arcade->pixel-era' || activeTransition === 'pixel-era->3d-revolution') {
      this.vortexMesh.visible = true;
      this.vortexMesh.position.set(cx, cy + 0.15, 0.4);
      this.vortexMat.opacity = intensity * 0.9;
      const spin = progress * Math.PI * 2.5;
      for (let i = 0; i < this.vortexCount; i++) {
        const s = this.vortexSeeds[i];
        const a = s.ang + spin;
        const r = s.rad * (0.45 + intensity * 1.15);
        this.dummy.position.set(Math.cos(a) * r, s.y * intensity, Math.sin(a) * r + s.z);
        this.dummy.rotation.set(spin, a, spin * 0.5);
        this.dummy.scale.setScalar(0.5 + intensity * 0.9);
        this.dummy.updateMatrix();
        this.vortexMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.vortexMesh.instanceMatrix.needsUpdate = true;
    } else if (activeTransition === '3d-revolution->online-era') {
      this.fiberParticles.visible = true;
      this.fiberParticles.position.set(cx, cy + 0.1, 0);
      this.fiberUniforms.uProgress.value = progress;
      this.fiberUniforms.uOpacity.value = intensity * 0.85;
    } else if (activeTransition === 'online-era->modern-era') {
      this.bokehSweep.visible = true;
      this.bokehSweep.position.set(cx, cy + 0.15, 0.4);
      this.bokehUniforms.uProgress.value = progress;
      this.bokehUniforms.uOpacity.value = intensity * 0.78;
    } else if (activeTransition === 'modern-era->future') {
      this.quantumGroup.visible = true;
      this.quantumGroup.position.set(cx, cy + 0.22, 0.15);
      for (let i = 0; i < this.gyroRings.length; i++) {
        const gRing = this.gyroRings[i];
        gRing.scale.setScalar(0.35 + intensity * (0.88 + i * 0.2));
        gRing.rotation.set(
          progress * Math.PI * (i + 1) * 0.6,
          progress * Math.PI * (i % 2 === 0 ? 1.4 : -1.4),
          progress * Math.PI * 0.7
        );
        this.gyroMats[i].uniforms.uOpacity.value = intensity * 0.75;
      }
      this.qHelixUniforms.uProgress.value = progress;
      this.qHelixUniforms.uOpacity.value = intensity * 0.92;
    } else if (activeTransition === 'future->finale') {
      this.finaleGroup.visible = true;
      this.finaleGroup.position.set(cx - 0.25, cy + 0.2, 0);
      this.starWarpMat.uniforms.uOpacity.value = intensity * 0.95;

      for (let i = 0; i < this.starWarpCount; i++) {
        const s = this.starWarpSeeds[i];
        const z = ((progress * 18 + s.zOffset) % 14) - 9.5;
        const spread = 1 + Math.max(0, (z + 4) * 0.085);
        this.dummy.position.set(s.x * spread, s.y * spread, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 0.85 + intensity * 1.65);
        this.dummy.updateMatrix();
        this.starWarpMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.starWarpMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.novaRings.length; i++) {
        const nRing = this.novaRings[i];
        const wave = (progress * 1.45 + i * 0.38) % 1;
        nRing.position.z = -4.5 + wave * 9.5;
        nRing.scale.setScalar(0.4 + wave * 3.0);
        this.novaMats[i].uniforms.uOpacity.value = intensity * Math.sin(wave * Math.PI) * 0.78;
      }

      this.novaCoreMat.opacity = intensity * Math.sin(progress * Math.PI) * 0.42;
      this.novaCore.scale.setScalar(2.6 + intensity * 3.4);
    }
  }

  dispose() {
    for (let i = 0; i < this.phosphorRings.length; i++) {
      this.phosphorRings[i].geometry.dispose();
      this.phosphorMats[i].dispose();
    }
    for (let i = 0; i < this.portalFrames.length; i++) {
      this.portalFrames[i].geometry.dispose();
      this.portalMats[i].dispose();
    }
    this.vortexMesh.geometry.dispose();
    this.vortexMat.dispose();
    this.fiberParticles.geometry.dispose();
    this.fiberMat.dispose();
    this.bokehSweep.geometry.dispose();
    this.bokehMat.dispose();
    for (let i = 0; i < this.gyroRings.length; i++) {
      this.gyroRings[i].geometry.dispose();
      this.gyroMats[i].dispose();
    }
    this.qHelixPoints.geometry.dispose();
    this.qHelixMat.dispose();
    this.starWarpMesh.geometry.dispose();
    this.starWarpMat.dispose();
    for (let i = 0; i < this.novaRings.length; i++) {
      this.novaRings[i].geometry.dispose();
      this.novaMats[i].dispose();
    }
    this.novaCoreMat.dispose();
  }
}
