import * as THREE from 'three';

// Dedicated 3D VFX transition bridge rendered exclusively in the seam between chapters
// so outgoing and incoming 3D scenes never overlap while transitions look unique and dynamic.

export class TransitionFX {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'transition-fx-bridge';
    this.group.visible = false;
    scene.add(this.group);

    // 1. CRT Phosphor Horizontal Beam (for Beginning / Arcade)
    const beamGeo = new THREE.PlaneGeometry(7.5, 0.09);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.crtBeam = new THREE.Mesh(beamGeo, this.beamMat);
    this.crtBeam.position.set(1.2, 0.35, 1.4);
    this.group.add(this.crtBeam);

    // 2. Pixel / Polygon Vortex Burst (for Arcade -> Pixel -> 3D)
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
    this.vortexMesh.position.set(1.4, 0.4, 0.5);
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
    }
    if (this.vortexMesh.instanceColor) this.vortexMesh.instanceColor.needsUpdate = true;
    this.group.add(this.vortexMesh);

    // 3. Fiber-Optic Warp Streaks (for 3D -> Online -> Modern)
    const streakGeo = new THREE.BoxGeometry(0.028, 0.028, 1.8);
    this.streakMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.streakCount = 28;
    this.streakMesh = new THREE.InstancedMesh(streakGeo, this.streakMat, this.streakCount);
    this.streakMesh.position.set(1.4, 0.4, 0);
    this.streakSeeds = [];
    for (let i = 0; i < this.streakCount; i++) {
      const a = (i / this.streakCount) * Math.PI * 2;
      const r = 0.65 + (i % 5) * 0.45;
      this.streakSeeds.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r * 0.72,
        zOffset: (i % 7) * 0.65
      });
    }
    this.group.add(this.streakMesh);

    // 4. Expanding Holographic Shockwave Ring (for Modern -> Future)
    const ringGeo = new THREE.RingGeometry(0.85, 0.96, 64);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.holoRing = new THREE.Mesh(ringGeo, this.ringMat);
    this.holoRing.position.set(1.45, 0.45, 0.8);
    this.group.add(this.holoRing);

    this.dummy = new THREE.Object3D();
  }

  /**
   * @param {string} activeTransition - e.g. 'beginning->arcade', '3d-revolution->online-era'
   * @param {number} intensity - 0..1 peak at the exact chapter seam
   * @param {number} progress - 0..1 directional progress across the seam
   */
  update(activeTransition, intensity, progress) {
    if (!activeTransition || intensity <= 0.02) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    const isMobile = window.innerWidth <= 960;
    const cx = isMobile ? 0 : 1.45;
    const cy = isMobile ? 0.75 : 0.4;

    this.crtBeam.visible = false;
    this.vortexMesh.visible = false;
    this.streakMesh.visible = false;
    this.holoRing.visible = false;

    if (activeTransition === 'opening->beginning' || activeTransition === 'beginning->arcade') {
      this.crtBeam.visible = true;
      this.crtBeam.position.set(cx, cy, 1.4);
      this.beamMat.color.setHex(activeTransition === 'beginning->arcade' ? 0xec4899 : 0x4ade80);
      this.beamMat.opacity = intensity * 0.92;
      this.crtBeam.scale.set(0.35 + intensity * 0.95, 0.4 + Math.sin(progress * Math.PI) * 2.4, 1);
    } else if (activeTransition === 'arcade->pixel-era' || activeTransition === 'pixel-era->3d-revolution') {
      this.vortexMesh.visible = true;
      this.vortexMesh.position.set(cx, cy, 0.4);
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
    } else if (activeTransition === '3d-revolution->online-era' || activeTransition === 'online-era->modern-era') {
      this.streakMesh.visible = true;
      this.streakMesh.position.set(cx, cy, 0);
      this.streakMat.color.setHex(activeTransition === '3d-revolution->online-era' ? 0x10b981 : 0x38bdf8);
      this.streakMat.opacity = intensity * 0.85;
      for (let i = 0; i < this.streakCount; i++) {
        const s = this.streakSeeds[i];
        const z = ((progress * 9 + s.zOffset) % 6) - 3;
        this.dummy.position.set(s.x, s.y, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(1, 1, 0.6 + intensity * 1.4);
        this.dummy.updateMatrix();
        this.streakMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.streakMesh.instanceMatrix.needsUpdate = true;
    } else if (activeTransition === 'modern-era->future') {
      this.holoRing.visible = true;
      this.holoRing.position.set(cx, cy, 0.8);
      this.ringMat.color.setHex(progress < 0.5 ? 0x38bdf8 : 0xa855f7);
      this.ringMat.opacity = intensity * 0.9;
      this.holoRing.scale.setScalar(0.25 + progress * 2.4);
      this.holoRing.rotation.z = progress * Math.PI;
    }
  }

  dispose() {
    this.crtBeam.geometry.dispose();
    this.beamMat.dispose();
    this.vortexMesh.geometry.dispose();
    this.vortexMat.dispose();
    this.streakMesh.geometry.dispose();
    this.streakMat.dispose();
    this.holoRing.geometry.dispose();
    this.ringMat.dispose();
  }
}
