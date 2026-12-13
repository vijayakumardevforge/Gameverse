import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PBR_MAP_CACHE = new Map();
let GLOW_SPRITE_TEX = null;

export function tagInteractable(root, meta) {
  if (!root) return;
  root.userData.interactable = meta;
  root.traverse((child) => {
    child.userData.interactable = meta;
  });
}

export function getProceduralPBRMaps(type = 'abs') {
  if (PBR_MAP_CACHE.has(type)) return PBR_MAP_CACHE.get(type);

  const size = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const img = bCtx.createImageData(size, size);
  const data = img.data;

  // Deterministic pseudo-random noise so textures never flicker
  let seed = type === 'brushed' ? 1337 : type === 'carbon' ? 4242 : 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const rowStreak = type === 'brushed' ? (rand() - 0.5) * 42 : 0;
    for (let x = 0; x < size; x++) {
      let v = 128;
      if (type === 'brushed') {
        v = 128 + rowStreak + (rand() - 0.5) * 14;
      } else if (type === 'carbon') {
        const checker = ((x >> 2) + (y >> 2)) & 1;
        const diag = ((x + (checker ? 2 : 0)) % 4 === 0 || (y + (checker ? 0 : 2)) % 4 === 0) ? -20 : 18;
        v = 128 + diag + (rand() - 0.5) * 10;
      } else {
        // Subtle injection-molded micro-pebble ABS finish
        v = 128 + (rand() - 0.5) * 38;
      }
      const c = Math.max(0, Math.min(255, Math.round(v)));
      const idx = (y * size + x) * 4;
      data[idx] = c;
      data[idx + 1] = c;
      data[idx + 2] = c;
      data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(img, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(type === 'carbon' ? 6 : 4, type === 'carbon' ? 6 : 4);
  bumpMap.userData._sharedAsset = true;

  const entry = { bumpMap };
  PBR_MAP_CACHE.set(type, entry);
  return entry;
}

/**
 * Collapses high-draw-call static GLBs by material into clean merged meshes and optionally
 * welds smooth normals on gentle curves while keeping sharp mechanical edges crisp.
 */
export function optimizeStaticModel(root, { smoothAngle = Math.PI / 5, mergeByMaterial = true } = {}) {
  if (!root) return root;
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const buckets = new Map();
  const nonMergeable = [];

  root.traverse((child) => {
    if (!child.isMesh || !child.geometry || !child.material) return;
    if (child.isSkinnedMesh || child.isInstancedMesh || Array.isArray(child.material)) {
      nonMergeable.push(child);
      return;
    }

    const mat = child.material;
    const key = mat.uuid;
    if (!buckets.has(key)) {
      buckets.set(key, { material: mat, geos: [] });
    }

    let g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    const relMatrix = new THREE.Matrix4().multiplyMatrices(rootInv, child.matrixWorld);
    g.applyMatrix4(relMatrix);

    // Ensure consistent attributes before merging
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    // Keep only position, normal, uv so differing extra attrs (tangent/color) never break mergeGeometries
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        g.deleteAttribute(attrName);
      }
    }

    buckets.get(key).geos.push(g);
  });

  if (!mergeByMaterial || buckets.size === 0 || nonMergeable.length > 0) {
    // Still smooth split-facet curved geometry in place cleanly
    root.traverse((child) => {
      if (child.isMesh && child.geometry && !child.geometry.userData._sharedAsset) {
        try {
          child.geometry = toCreasedNormals(child.geometry, smoothAngle);
        } catch {
          // Safe skip
        }
      }
    });
    return root;
  }

  // Replace deeply nested multi-node static meshes with a single flat merged hierarchy
  const optimizedGroup = new THREE.Group();
  optimizedGroup.name = root.name || 'optimized-model';

  for (const { material, geos } of buckets.values()) {
    try {
      let merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) continue;
      if (smoothAngle > 0) {
        const smooth = toCreasedNormals(merged, smoothAngle);
        merged.dispose();
        merged = smooth;
      }
      if (geos.length > 1) {
        geos.forEach((g) => g.dispose());
      }
      const mesh = new THREE.Mesh(merged, material);
      optimizedGroup.add(mesh);
    } catch {
      for (const g of geos) {
        optimizedGroup.add(new THREE.Mesh(g, material));
      }
    }
  }

  root.clear();
  while (optimizedGroup.children.length > 0) {
    root.add(optimizedGroup.children[0]);
  }
  return root;
}

export function enhanceMaterialsForRealism(root, envIntensity = 1.0, surfaceType = 'abs') {
  if (!root) return root;
  const { bumpMap } = getProceduralPBRMaps(surfaceType);

  root.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (!mat) continue;
      if ('envMapIntensity' in mat) {
        mat.envMapIntensity = envIntensity;
      }
      if (mat.map && !mat.map.userData._anisoSet) {
        mat.map.anisotropy = 4;
        mat.map.userData._anisoSet = true;
      }
      if ('roughness' in mat && !mat.roughnessMap && !mat.normalMap) {
        mat.roughness = Math.min(0.82, Math.max(0.18, mat.roughness));
        mat.bumpMap = bumpMap;
        mat.bumpScale = surfaceType === 'brushed' ? 0.0045 : 0.003;
      }
      mat.needsUpdate = true;
    }
  });
  return root;
}

export function cacheBaseMaterials(group) {
  if (!group) return;
  group.traverse((child) => {
    if (child.isMesh || child.isPoints || child.isLine || child.isSprite) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat || mat.userData._cachedOpacity !== undefined) continue;
        mat.userData._cachedOpacity = mat.opacity !== undefined ? mat.opacity : 1.0;
        mat.userData._cachedTransparent = Boolean(mat.transparent);
        if ('emissiveIntensity' in mat) {
          mat.userData._cachedEmissiveIntensity = mat.emissiveIntensity;
        }
      }
    }
  });
}

/**
 * Transitions chapter particles, custom shaders, and native transparents smoothly WITHOUT
 * flipping solid opaque PBR hardware into alpha-sorted transparency (eliminates 9-30 FPS transition hitch).
 */
export function setGroupOpacity(group, alpha) {
  if (!group) return;
  const clamped = Math.max(0, Math.min(1, alpha));
  group.traverse((child) => {
    if (child.isMesh || child.isPoints || child.isLine || child.isSprite) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat) continue;
        const baseOp = mat.userData._cachedOpacity !== undefined ? mat.userData._cachedOpacity : 1.0;
        const baseTr = mat.userData._cachedTransparent !== undefined ? mat.userData._cachedTransparent : false;

        if (mat.uniforms && mat.uniforms.uOpacity) {
          mat.uniforms.uOpacity.value = clamped;
        }
        if (baseTr || child.isPoints || child.isLine || child.isSprite) {
          mat.opacity = baseOp * clamped;
        }
        if (mat.userData._cachedEmissiveIntensity !== undefined) {
          mat.emissiveIntensity = mat.userData._cachedEmissiveIntensity * (0.25 + clamped * 0.75);
        }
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

export function createGlowHalo(color = 0x38bdf8, scale = 2.4, opacity = 0.55) {
  if (!GLOW_SPRITE_TEX) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    GLOW_SPRITE_TEX = new THREE.CanvasTexture(c);
    GLOW_SPRITE_TEX.userData._sharedAsset = true;
  }

  const mat = new THREE.SpriteMaterial({
    map: GLOW_SPRITE_TEX,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

export function createCanvasScreen(width, height, drawFn, interval = 0.045) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;

  let accum = 0;
  drawFn(ctx, width, height, 0);
  texture.needsUpdate = true;

  return {
    texture,
    update(dt, t) {
      accum += dt;
      if (accum < interval) return;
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
  const { bumpMap } = getProceduralPBRMaps('brushed');

  const baseGeo = new THREE.CylinderGeometry(radius, radius * 1.07, 0.16, 64);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.34,
    metalness: 0.74,
    clearcoat: 0.4,
    clearcoatRoughness: 0.22,
    bumpMap,
    bumpScale: 0.0025,
    envMapIntensity: 0.52
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.08;
  group.add(base);

  const topGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.02, 64);
  const topMat = new THREE.MeshStandardMaterial({
    color: 0x060913,
    roughness: 0.56,
    metalness: 0.34,
    bumpMap,
    bumpScale: 0.002,
    envMapIntensity: 0.32
  });
  const topDisc = new THREE.Mesh(topGeo, topMat);
  topDisc.position.y = 0.005;
  group.add(topDisc);

  const ringGeo = new THREE.TorusGeometry(radius * 0.96, 0.024, 14, 72);
  const ringMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    emissive: ringColor,
    emissiveIntensity: 1.75,
    roughness: 0.18
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.015;
  group.add(ring);

  return group;
}

/**
 * GPU-animated floating particle field — zero CPU per-frame vertex loops or buffer uploads.
 */
export function createParticleField(count = 160, color = 0x38bdf8, radius = 6.0, size = 0.05) {
  const safeCount = Math.max(8, count);
  const positions = new Float32Array(safeCount * 3);
  const seeds = new Float32Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.random() * radius;
    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = (Math.random() - 0.35) * 4.2;
    positions[i * 3 + 2] = Math.sin(angle) * r - 1.5;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAmplitude: { value: 0.22 },
      uOpacity: { value: 0.72 },
      uSize: { value: size * 240.0 },
      uColor: { value: new THREE.Color(color) }
    },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      uniform float uAmplitude;
      uniform float uSize;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.85 + aSeed) * uAmplitude;
        vTwinkle = 0.65 + 0.35 * sin(uTime * 1.4 + aSeed * 2.0);
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize / max(1.0, -mvPos.z);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(uColor, glow * uOpacity * vTwinkle);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const points = new THREE.Points(geo, mat);
  return points;
}

export function animateParticleField(points, time, amplitude = 0.22) {
  if (!points || !points.material || !points.material.uniforms) return;
  points.material.uniforms.uTime.value = time;
  points.material.uniforms.uAmplitude.value = amplitude;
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
