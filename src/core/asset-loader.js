import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export class AssetLoader {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.rgbeLoader = new HDRLoader();
    this.textureLoader = new THREE.TextureLoader();

    this.modelCache = new Map();
    this.pendingModels = new Map();
    this.textureCache = new Map();
    this.hdrCache = new Map();
    this.failedPaths = new Set();
  }

  resolveUrl(path) {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('./')) {
      return path;
    }
    const clean = path.startsWith('/') ? path.slice(1) : path;
    const base = import.meta.env.BASE_URL || './';
    return `${base}${clean}`;
  }

  async loadModel(path) {
    const url = this.resolveUrl(path);
    if (this.modelCache.has(url)) {
      return this.cloneModel(this.modelCache.get(url));
    }
    if (this.pendingModels.has(url)) {
      const original = await this.pendingModels.get(url);
      return original ? this.cloneModel(original) : null;
    }

    const promise = new Promise((resolve) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          const root = gltf.scene || gltf.scenes[0];
          this._tagSharedResources(root);
          this.modelCache.set(url, root);
          this.pendingModels.delete(url);
          resolve(root);
        },
        undefined,
        (err) => {
          console.warn(`[GAMEVERSE] Asset load fallback triggered for ${url}:`, err?.message || err);
          this.failedPaths.add(url);
          this.pendingModels.delete(url);
          resolve(null);
        }
      );
    });

    this.pendingModels.set(url, promise);
    const loaded = await promise;
    return loaded ? this.cloneModel(loaded) : null;
  }

  _tagSharedResources(root) {
    root.traverse((child) => {
      if (child.geometry) {
        child.geometry.userData._sharedAsset = true;
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (!mat) continue;
          for (const key of Object.keys(mat)) {
            const val = mat[key];
            if (val && typeof val === 'object' && val.isTexture) {
              val.userData._sharedAsset = true;
            }
          }
        }
      }
    });
  }

  cloneModel(root) {
    const clone = root.clone(true);
    // Clone material instances so per-chapter shaders/maps never mutate cached originals
    clone.traverse((child) => {
      if (child.isMesh && child.material) {
        if (Array.isArray(child.material)) {
          child.material = child.material.map((m) => (m ? m.clone() : m));
        } else {
          child.material = child.material.clone();
        }
      }
    });
    return clone;
  }

  normalizeAndCenter(object, targetMaxSize = 1.6) {
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return object;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = targetMaxSize / maxDim;
    object.scale.multiplyScalar(scale);

    // Recompute bounds after scaling so resting Y=0 sits cleanly on pedestals
    const scaledBox = new THREE.Box3().setFromObject(object);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    object.position.x -= scaledCenter.x;
    object.position.z -= scaledCenter.z;
    object.position.y -= scaledBox.min.y;
    return object;
  }

  async loadHDRI(path) {
    const url = this.resolveUrl(path);
    if (this.hdrCache.has(url)) return this.hdrCache.get(url);
    return new Promise((resolve) => {
      this.rgbeLoader.load(
        url,
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          this.hdrCache.set(url, tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  async loadTexture(path) {
    const url = this.resolveUrl(path);
    if (this.textureCache.has(url)) return this.textureCache.get(url);
    return new Promise((resolve) => {
      this.textureLoader.load(
        url,
        (tex) => {
          tex.userData._sharedAsset = true;
          this.textureCache.set(url, tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  disposeGroup(group) {
    if (!group) return;
    group.traverse((child) => {
      if (child.isMesh || child.isPoints || child.isLine || child.isSprite) {
        if (child.geometry && !child.geometry.userData?._sharedAsset) {
          child.geometry.dispose();
        }
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (!mat) continue;
          for (const key of Object.keys(mat)) {
            const val = mat[key];
            if (val && typeof val === 'object' && val.isTexture && !val.userData?._sharedAsset) {
              val.dispose();
            }
          }
          if (!mat.userData?._sharedAsset) {
            mat.dispose();
          }
        }
      }
    });
  }
}
