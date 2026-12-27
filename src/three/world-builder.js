import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../config/experience.js';
import { createHeroShield } from './objects/hero-shield.js';
import { createDigitalWorldNodes } from './objects/digital-world-nodes.js';
import { createPhishingScene } from './objects/phishing-scene.js';
import { createUpiQrScene } from './objects/upi-qr-scene.js';
import { createScamLabPrism } from './objects/scam-lab-prism.js';

function createSoftBokehTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.45)');
  grad.addColorStop(1, 'rgba(5, 10, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Continuous 3D World Builder
 * ---------------------------------------------------------------------------
 * Assembles the unified architectural digital universe, distant cyber
 * skyline, subtle atmospheric depth particles, and all storytelling zones
 * along the continuous -Z travel corridor.
 */
export function buildWorld(scene, qualityPreset) {
  const worldGroup = new THREE.Group();
  const radialSegments = qualityPreset.radialSegments;

  // 1. Unified Dark Reflective Horizon Floor
  const floorGeo = new THREE.PlaneGeometry(76, 160);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x050b18,
    metalness: 0.78,
    roughness: 0.28,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -2.58, -54);
  worldGroup.add(floor);

  // 2. Refined Perspective Grid
  const gridHelper = new THREE.GridHelper(
    140,
    Math.round(56 * qualityPreset.gridComplexity),
    0x155e75,
    0x09162b
  );
  gridHelper.position.set(0, -2.56, -54);
  if (Array.isArray(gridHelper.material)) {
    gridHelper.material.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.22;
    });
  } else {
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.22;
  }
  worldGroup.add(gridHelper);

  // 3. Distant Architectural Skyline Silhouettes (Hero backdrop & depth cues)
  const skylineGroup = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x081224,
    metalness: 0.7,
    roughness: 0.4,
  });
  const towerEdgeMat = new THREE.MeshBasicMaterial({
    color: 0x1e6091,
    transparent: true,
    opacity: 0.35,
  });

  const skylineLayout = [
    [-9.8, 7.5, -18, 1.3],
    [-7.6, 10.2, -22, 1.5],
    [-5.2, 6.4, -20, 1.1],
    [-3.1, 8.8, -25, 1.4],
    [3.4, 9.0, -24, 1.3],
    [5.8, 6.8, -21, 1.1],
    [8.2, 11.0, -23, 1.6],
    [10.8, 7.2, -19, 1.2],
  ];

  skylineLayout.forEach(([x, h, z, w], idx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), towerMat);
    tower.position.set(x, -2.58 + h / 2, z);
    skylineGroup.add(tower);

    if (idx % 2 === 0) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.75, 0.05), towerEdgeMat);
      strip.position.set(x + (x < 0 ? w * 0.48 : -w * 0.48), -2.58 + h * 0.45, z + w * 0.5);
      skylineGroup.add(strip);
    }
  });
  worldGroup.add(skylineGroup);

  // 4. Fine Atmospheric Bokeh Depth Particles (restrained so Hero video shines cleanly)
  const particleCount = qualityPreset.id === 'low' ? 18 : qualityPreset.id === 'balanced' ? 32 : 44;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = ((i * 37) % 24) - 12;
    positions[i * 3 + 1] = (((i * 53) % 100) / 100) * 7.5 - 2.0;
    positions[i * 3 + 2] = -(((i * 71) % 120) - 4);
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    map: createSoftBokehTexture(),
    size: 0.2,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const bokehPoints = new THREE.Points(particleGeo, particleMat);
  worldGroup.add(bokehPoints);

  // 5. Zone A — Hero Shield Monument (Z = 0, positioned cleanly on the right to balance left Hero copy)
  const heroShield = createHeroShield({ radialSegments, verifiedMode: false });
  heroShield.group.position.set(2.2, 0.08, 0);
  worldGroup.add(heroShield.group);

  // 6. Zone B — Enter the Digital World (Z = -12 to -28.5)
  const digitalNodes = createDigitalWorldNodes({ radialSegments });
  worldGroup.add(digitalNodes.group);

  // 7. Zone C1 — Phishing & Suspicious Links (Z = -43)
  const phishingScene = createPhishingScene({ radialSegments });
  worldGroup.add(phishingScene.group);

  // 8. Zone C2 — UPI & QR Payment Fraud (Z = -65)
  const upiScene = createUpiQrScene({ radialSegments });
  worldGroup.add(upiScene.group);

  // 9. Zone D — Scam Lab Diagnostic Prism (Z = -85)
  const scamLabPrism = createScamLabPrism({ radialSegments });
  worldGroup.add(scamLabPrism.group);

  // 10. Zone E — Safety Promise Sanctuary Shield (Z = -106, centered left for right-column closing copy)
  const sanctuaryShield = createHeroShield({ radialSegments, verifiedMode: true });
  sanctuaryShield.group.position.set(-2.15, 0.12, -106);
  worldGroup.add(sanctuaryShield.group);

  scene.add(worldGroup);

  // Keep floor, grid, and skyline strictly in deep non-video transitions or hidden so background videos stay vibrant
  floor.visible = false;
  gridHelper.visible = false;
  skylineGroup.visible = false;

  return {
    worldGroup,
    scamLabPrism,
    update(elapsed, scrollT, reducedMotion) {
      if (!reducedMotion) {
        bokehPoints.position.y = Math.sin(elapsed * 0.25) * 0.1;
      }

      // Show Hero Shield in Hero, Phishing 3D in Ch 01, Scam Lab Prism in Scam Lab, and Verified Shield in Closing
      heroShield.group.visible = scrollT < 0.14;
      if (heroShield.group.visible) {
        heroShield.update(elapsed, reducedMotion);
      }
      digitalNodes.group.visible = false;
      phishingScene.group.visible = scrollT > 0.24 && scrollT < 0.48;
      if (phishingScene.group.visible) {
        phishingScene.update(elapsed, reducedMotion);
      }
      upiScene.group.visible = false;
      scamLabPrism.group.visible = scrollT > 0.82 && scrollT < 0.92;
      if (scamLabPrism.group.visible) {
        scamLabPrism.update(elapsed, reducedMotion);
      }
      sanctuaryShield.group.visible = scrollT > 0.955;
      if (sanctuaryShield.group.visible) {
        sanctuaryShield.update(elapsed, reducedMotion);
      }
    },
  };
}

/**
 * Multi-band Studio Reflection Environment
 * Gives brushed titanium, smoked glass, and dark metal authentic specular gradients.
 */
export function createEnvironmentMap(renderer, resolution = 128) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x071022);

  const softboxGeo = new THREE.PlaneGeometry(18, 7);

  const overheadSoftbox = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  overheadSoftbox.position.set(0, 9, 2);
  overheadSoftbox.rotation.x = Math.PI / 2;

  const leftStrip = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  leftStrip.position.set(-10, 3, 2);
  leftStrip.rotation.y = Math.PI / 2;

  const rightFill = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0x1e3a8a })
  );
  rightFill.position.set(10, 2, 1);
  rightFill.rotation.y = -Math.PI / 2;

  const frontHighlight = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 3),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  frontHighlight.position.set(-2, 4.5, 11);
  frontHighlight.rotation.y = Math.PI;

  const floorBounce = new THREE.Mesh(
    softboxGeo,
    new THREE.MeshBasicMaterial({ color: 0x0f2942 })
  );
  floorBounce.position.set(0, -6, 0);
  floorBounce.rotation.x = -Math.PI / 2;

  envScene.add(overheadSoftbox, leftStrip, rightFill, frontHighlight, floorBounce);
  const renderTarget = pmrem.fromScene(envScene, 0.04, 0.1, 100);
  void resolution;

  pmrem.dispose();
  softboxGeo.dispose();
  frontHighlight.geometry.dispose();
  [overheadSoftbox, leftStrip, rightFill, frontHighlight, floorBounce].forEach((m) =>
    m.material.dispose()
  );

  return renderTarget;
}
