import * as THREE from 'three';

export function tagInteractable(root, meta) {
  if (!root) return;
  root.userData.interactable = meta;
  root.traverse((child) => {
    child.userData.interactable = meta;
  });
}

export function enhanceMaterialsForRealism(root, envIntensity = 1.0) {
  if (!root) return root;
  root.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if ('envMapIntensity' in mat) {
        mat.envMapIntensity = envIntensity;
      }
      if ('roughness' in mat && !mat.roughnessMap) {
        mat.roughness = Math.min(0.85, Math.max(0.18, mat.roughness));
      }
      mat.needsUpdate = true;
    }
  });
  return root;
}

export function cacheBaseMaterials(group) {
  if (!group) return;
  group.traverse((child) => {
    if (child.isMesh || child.isPoints || child.isLine) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat || mat.userData._cachedOpacity !== undefined) continue;
        mat.userData._cachedOpacity = mat.opacity !== undefined ? mat.opacity : 1.0;
        mat.userData._cachedTransparent = Boolean(mat.transparent);
      }
    }
  });
}

export function setGroupOpacity(group, alpha) {
  if (!group) return;
  const clamped = Math.max(0, Math.min(1, alpha));
  group.traverse((child) => {
    if (child.isMesh || child.isPoints || child.isLine) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat) continue;
        const baseOp = mat.userData._cachedOpacity !== undefined ? mat.userData._cachedOpacity : 1.0;
        const baseTr = mat.userData._cachedTransparent !== undefined ? mat.userData._cachedTransparent : false;
        if (mat.uniforms && mat.uniforms.uOpacity) {
          mat.uniforms.uOpacity.value = clamped;
        }
        mat.opacity = baseOp * clamped;
        mat.transparent = clamped < 0.995 || baseTr;
      }
    }
  });
}

export function placeOnSurface(object, surfaceY = 0) {
  if (!object) return object;
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (!box.isEmpty()) {
    object.position.y += surfaceY - box.min.y;
  }
  return object;
}

export function createCanvasScreen(width, height, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.colorSpace = THREE.SRGBColorSpace;

  let accum = 0;
  drawFn(ctx, width, height, 0);
  texture.needsUpdate = true;

  return {
    texture,
    update(dt, t) {
      accum += dt;
      if (accum < 0.04) return;
      accum = 0;
      drawFn(ctx, width, height, t);
      texture.needsUpdate = true;
    },
    dispose() {
      texture.dispose();
    }
  };
}

export function createPedestal(radius = 2.1, baseColor = 0x0b101b, ringColor = 0x38bdf8) {
  const group = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(radius, radius * 1.07, 0.16, 48);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.36,
    metalness: 0.72,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.45
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.08;
  group.add(base);

  const topGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.02, 48);
  const topMat = new THREE.MeshStandardMaterial({
    color: 0x060913,
    roughness: 0.62,
    metalness: 0.28,
    envMapIntensity: 0.25
  });
  const topDisc = new THREE.Mesh(topGeo, topMat);
  topDisc.position.y = 0.005;
  group.add(topDisc);

  const ringGeo = new THREE.TorusGeometry(radius * 0.96, 0.024, 12, 64);
  const ringMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    emissive: ringColor,
    emissiveIntensity: 1.7,
    roughness: 0.2
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.015;
  group.add(ring);

  return group;
}

export function createParticleField(count = 160, color = 0x38bdf8, radius = 6.0, size = 0.048) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.random() * radius;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = (Math.random() - 0.35) * 4.2;
    positions[i * 3 + 2] = Math.sin(angle) * r - 1.5;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const points = new THREE.Points(geo, mat);
  points.userData.seeds = seeds;
  points.userData.baseY = positions.filter((_, idx) => idx % 3 === 1);
  return points;
}

export function animateParticleField(points, time, amplitude = 0.22) {
  if (!points || !points.geometry) return;
  const posAttr = points.geometry.attributes.position;
  const seeds = points.userData.seeds;
  const baseY = points.userData.baseY;
  if (!posAttr || !seeds || !baseY) return;

  for (let i = 0; i < seeds.length; i++) {
    posAttr.setY(i, baseY[i] + Math.sin(time * 0.85 + seeds[i]) * amplitude);
  }
  posAttr.needsUpdate = true;
}

export function buildProceduralFallbackBox(color = 0x38bdf8, width = 1, height = 1, depth = 1) {
  const geo = new THREE.BoxGeometry(width, height, depth);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.55
  });
  return new THREE.Mesh(geo, mat);
}
