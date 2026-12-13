import * as THREE from 'three';
import {
  tagInteractable,
  enhanceMaterialsForRealism,
  placeOnSurface,
  createPedestal,
  createParticleField,
  animateParticleField,
  buildProceduralFallbackBox
} from './scene-helpers.js';

export async function createFutureScene({ assetLoader, qualityPreset, chapterData }) {
  const group = new THREE.Group();
  group.name = 'chapter-future';

  const stage = new THREE.Group();
  stage.position.set(1.55, -0.45, 0);
  group.add(stage);

  stage.add(createPedestal(2.5, 0x050a1c, 0x22d3ee));

  // Custom GLSL Holographic Fresnel Shader Material (supports uOpacity for smooth scroll transitions)
  const holoUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 1.0 },
    uColorA: { value: new THREE.Color(0x22d3ee) },
    uColorB: { value: new THREE.Color(0xa855f7) }
  };

  const holoShaderMat = new THREE.ShaderMaterial({
    uniforms: holoUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - abs(dot(n, v)), 2.1);
        float scan = 0.5 + 0.5 * sin(vLocalPos.y * 24.0 - uTime * 4.5);
        vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(uTime + vLocalPos.x * 3.0));
        float alpha = clamp(fresnel * 0.88 + scan * 0.24, 0.16, 0.94) * uOpacity;
        gl_FragColor = vec4(col * (1.05 + scan * 0.45), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const [podGlb, holoVisionGlb] = await Promise.all([
    assetLoader.loadModel('/assets/3d/future/scifi_pod.glb'),
    assetLoader.loadModel('/assets/3d/future/holovision.glb')
  ]);

  // Centerpiece Holographic AI Adaptive World Core (cleanly suspended above stage center with zero intersection)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0.0, 1.55, 0.15);

  const innerGeo = new THREE.TorusKnotGeometry(0.4, 0.1, 96, 16);
  const innerHolo = new THREE.Mesh(innerGeo, holoShaderMat);
  coreGroup.add(innerHolo);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.015, 12, 72), holoShaderMat);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.014, 12, 72), holoShaderMat);
  ringB.rotation.x = Math.PI / 3;
  coreGroup.add(ringA, ringB);

  // Subtle holographic projector emitter disc resting cleanly on pedestal center below the torus knot
  const emitterDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.56, 0.08, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0891b2,
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.25
    })
  );
  emitterDisc.position.set(0, 0.04, 0.15);
  stage.add(emitterDisc);

  tagInteractable(coreGroup, { ...chapterData.interactiveObjects[0], chapterId: chapterData.id });
  stage.add(coreGroup);

  // Left-front: HoloVision Spatial Terminal (well clear of central rings)
  const visorGroup = new THREE.Group();
  visorGroup.position.set(-1.18, 0.015, 0.35);
  visorGroup.rotation.y = 0.42;
  if (holoVisionGlb) {
    enhanceMaterialsForRealism(holoVisionGlb, 1.1);
    assetLoader.normalizeAndCenter(holoVisionGlb, 1.05);
    placeOnSurface(holoVisionGlb, 0);
    visorGroup.add(holoVisionGlb);
  } else {
    visorGroup.add(buildProceduralFallbackBox(0xa855f7, 0.8, 1.0, 0.45));
  }
  tagInteractable(visorGroup, { ...chapterData.interactiveObjects[1], chapterId: chapterData.id });
  stage.add(visorGroup);

  // Right-rear: Sci-Fi Immersive Spatial Pod (well clear of central rings)
  if (podGlb) {
    enhanceMaterialsForRealism(podGlb, 1.15);
    assetLoader.normalizeAndCenter(podGlb, 1.38);
    podGlb.position.set(1.22, 0.015, -0.35);
    podGlb.rotation.y = -0.38;
    placeOnSurface(podGlb, 0.015);
    stage.add(podGlb);
  }

  const pCount = Math.round(200 * qualityPreset.particleScale);
  const particles = createParticleField(pCount, 0x22d3ee, 6.2, 0.055);
  group.add(particles);

  const amb = new THREE.AmbientLight(0x1e1b4b, 1.7);
  const key = new THREE.DirectionalLight(0xbae6fd, 2.2);
  key.position.set(2, 4, 3);
  const cyanLight = new THREE.PointLight(0x22d3ee, 5.5, 12);
  cyanLight.position.set(0.5, 2.8, 2.5);
  const violetLight = new THREE.PointLight(0xa855f7, 4.8, 12);
  violetLight.position.set(-1.8, 1.4, -0.5);
  group.add(amb, key, cyanLight, violetLight);

  let localProgress = 0.5;

  return {
    group,
    interactables: [coreGroup, visorGroup],
    setProgress(p) {
      localProgress = Math.max(0, Math.min(1, p));
    },
    update(dt, elapsed, reducedMotion) {
      holoUniforms.uTime.value = elapsed;
      if (reducedMotion) return;
      const expand = 0.88 + localProgress * 0.22;
      coreGroup.scale.setScalar(expand);
      innerHolo.rotation.y = elapsed * 0.45;
      innerHolo.rotation.x = elapsed * 0.22;
      ringA.rotation.x = elapsed * 0.35;
      ringA.rotation.y = elapsed * 0.25;
      ringB.rotation.y = -elapsed * 0.4;
      coreGroup.position.y = 1.55 + Math.sin(elapsed * 1.2) * 0.08;
      animateParticleField(particles, elapsed, 0.3);
    },
    dispose() {}
  };
}
