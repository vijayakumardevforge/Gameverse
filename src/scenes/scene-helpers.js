import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PBR_MAP_CACHE = new Map();
let GLOW_SPRITE_TEX = null;
let CONTACT_SHADOW_TEX = null;
let PEDESTAL_DIAL_TEX = null;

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
  const heightField = new Float32Array(size * size);
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(size, size);
  const bData = bImg.data;

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const nData = nImg.data;

  // Deterministic pseudo-random noise so textures never flicker
  let seed = type === 'brushed' ? 1337 : type === 'carbon' ? 4242 : 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const rowStreak = type === 'brushed' ? (rand() - 0.5) * 46 : 0;
    for (let x = 0; x < size; x++) {
      let v = 128;
      if (type === 'brushed') {
        v = 128 + rowStreak + (rand() - 0.5) * 14;
      } else if (type === 'carbon') {
        const checker = ((x >> 2) + (y >> 2)) & 1;
        const diag = ((x + (checker ? 2 : 0)) % 4 === 0 || (y + (checker ? 0 : 2)) % 4 === 0) ? -22 : 20;
        v = 128 + diag + (rand() - 0.5) * 10;
      } else {
        // Subtle injection-molded micro-pebble ABS finish
        v = 128 + (rand() - 0.5) * 38;
      }
      const c = Math.max(0, Math.min(255, Math.round(v)));
      heightField[y * size + x] = c / 255;
      const idx = (y * size + x) * 4;
      bData[idx] = c;
      bData[idx + 1] = c;
      bData[idx + 2] = c;
      bData[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);

  // Convert heightfield to tangent-space normal map via toroidal central differences
  const strength = type === 'carbon' ? 2.4 : type === 'brushed' ? 1.85 : 1.45;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const invLen = 1.0 / Math.hypot(-dx, -dy, 1.0);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = 1.0 * invLen;
      const idx = (y * size + x) * 4;
      nData[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nData[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const repeat = type === 'carbon' ? 6 : 4;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeat, repeat);
  bumpMap.userData._sharedAsset = true;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeat, repeat);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.userData._sharedAsset = true;

  const entry = { bumpMap, normalMap };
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
  const { bumpMap, normalMap } = getProceduralPBRMaps(surfaceType);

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
        mat.roughness = Math.min(0.78, Math.max(0.16, mat.roughness));
        mat.normalMap = normalMap;
        mat.normalScale?.set(
          surfaceType === 'brushed' ? 0.16 : surfaceType === 'carbon' ? 0.36 : 0.2,
          surfaceType === 'brushed' ? 0.3 : surfaceType === 'carbon' ? 0.36 : 0.2
        );
        mat.bumpMap = bumpMap;
        mat.bumpScale = surfaceType === 'brushed' ? 0.003 : 0.0022;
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

export function createContactShadow(radiusX = 0.65, radiusZ = 0.55, opacity = 0.62) {
  if (!CONTACT_SHADOW_TEX) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.12)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    CONTACT_SHADOW_TEX = new THREE.CanvasTexture(c);
    CONTACT_SHADOW_TEX.userData._sharedAsset = true;
  }

  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: CONTACT_SHADOW_TEX,
    transparent: true,
    opacity,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

export function attachContactShadow(targetObj, parentGroup, surfaceY = 0.017, opacity = 0.62) {
  if (!targetObj || !parentGroup) return null;
  targetObj.updateMatrixWorld(true);
  parentGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(targetObj);
  if (box.isEmpty()) return null;

  const size = new THREE.Vector3();
  const centerWorld = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(centerWorld);
  const centerLocal = parentGroup.worldToLocal(centerWorld);

  const rx = Math.max(0.24, size.x * 0.62);
  const rz = Math.max(0.24, size.z * 0.62);
  const shadow = createContactShadow(rx, rz, opacity);
  shadow.position.set(centerLocal.x, surfaceY, centerLocal.z);
  parentGroup.add(shadow);
  return shadow;
}

function getPedestalDialTexture() {
  if (PEDESTAL_DIAL_TEX) return PEDESTAL_DIAL_TEX;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, cx);
  bg.addColorStop(0.0, '#162137');
  bg.addColorStop(0.55, '#0c1426');
  bg.addColorStop(0.9, '#070b15');
  bg.addColorStop(1.0, '#04060d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle lathe-turned studio concentric rings
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  for (let r = 38; r < cx - 12; r += 26) {
    ctx.lineWidth = r % 52 === 0 ? 1.5 : 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Precision radial degree tick marks around outer deck chamfer
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const r0 = isMajor ? cx - 28 : cx - 18;
    const r1 = cx - 8;
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  PEDESTAL_DIAL_TEX = new THREE.CanvasTexture(c);
  PEDESTAL_DIAL_TEX.colorSpace = THREE.SRGBColorSpace;
  PEDESTAL_DIAL_TEX.anisotropy = 4;
  PEDESTAL_DIAL_TEX.userData._sharedAsset = true;
  return PEDESTAL_DIAL_TEX;
}

export function createPedestal(radius = 2.1, baseColor = 0x0b101b, ringColor = 0x38bdf8) {
  const group = new THREE.Group();
  const { bumpMap, normalMap } = getProceduralPBRMaps('brushed');
  const dialTex = getPedestalDialTexture();

  // Stepped machined obsidian lower skirt
  const skirtGeo = new THREE.CylinderGeometry(radius * 1.03, radius * 1.11, 0.08, 64);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.3,
    metalness: 0.78,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    normalMap,
    normalScale: new THREE.Vector2(0.14, 0.24),
    bumpMap,
    bumpScale: 0.002,
    envMapIntensity: 0.68
  });
  const skirt = new THREE.Mesh(skirtGeo, baseMat);
  skirt.position.y = -0.14;
  group.add(skirt);

  // Upper chamfered anodized drum
  const baseGeo = new THREE.CylinderGeometry(radius * 0.99, radius * 1.03, 0.1, 64);
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = -0.05;
  group.add(base);

  // Machined metallic bevel channel trim
  const trimGeo = new THREE.TorusGeometry(radius * 0.985, 0.014, 12, 72);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 1.0
  });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.006;
  group.add(trim);

  // Brushed radial exhibition deck surface
  const topGeo = new THREE.CylinderGeometry(radius * 0.945, radius * 0.945, 0.02, 64);
  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: dialTex,
    roughness: 0.48,
    metalness: 0.38,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    normalMap,
    normalScale: new THREE.Vector2(0.12, 0.2),
    envMapIntensity: 0.48
  });
  const topDisc = new THREE.Mesh(topGeo, topMat);
  topDisc.position.y = 0.005;
  group.add(topDisc);

  // Recessed emissive optical accent ring
  const ringGeo = new THREE.TorusGeometry(radius * 0.96, 0.02, 14, 72);
  const ringMat = new THREE.MeshStandardMaterial({
    color: ringColor,
    emissive: ringColor,
    emissiveIntensity: 1.65,
    roughness: 0.18
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.015;
  group.add(ring);

  // Soft floor AO vignette beneath entire plinth
  const floorAo = createContactShadow(radius * 1.24, radius * 1.24, 0.56);
  floorAo.position.y = -0.178;
  group.add(floorAo);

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
