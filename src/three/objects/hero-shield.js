import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../../config/experience.js';

/**
 * Outer sculptural heraldic shield contour (matching uploaded crystalline glass/chrome shield).
 */
function createShieldShape(scale = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 1.98 * scale);
  s.bezierCurveTo(
    0.45 * scale,
    1.76 * scale,
    1.05 * scale,
    1.56 * scale,
    1.46 * scale,
    1.42 * scale
  );
  s.bezierCurveTo(
    1.48 * scale,
    0.24 * scale,
    1.15 * scale,
    -1.08 * scale,
    0,
    -1.98 * scale
  );
  s.bezierCurveTo(
    -1.15 * scale,
    -1.08 * scale,
    -1.48 * scale,
    0.24 * scale,
    -1.46 * scale,
    1.42 * scale
  );
  s.bezierCurveTo(
    -1.05 * scale,
    1.56 * scale,
    -0.45 * scale,
    1.76 * scale,
    0,
    1.98 * scale
  );
  s.closePath();
  return s;
}

/**
 * Builds a custom faceted 3D shield surface with a crisp central vertical ridge
 * along X = 0 so left and right halves naturally catch contrasting studio light
 * (bright cyan left facet vs deep midnight-sapphire right facet).
 */
function createFacetedShieldCore(scale = 0.85, ridgeDepth = 0.24, samples = 36) {
  // Sample exact contour of createShieldShape(scale) so zero corner gaps appear against the inner bezel
  const shape = createShieldShape(scale);
  const pts = shape.getPoints(samples);
  const rightPts = [];
  const leftPts = [];

  for (const p of pts) {
    if (p.x >= -0.0001) rightPts.push(p);
    if (p.x <= 0.0001) leftPts.push(p);
  }

  // Sort top-to-bottom by Y
  rightPts.sort((a, b) => b.y - a.y);
  leftPts.sort((a, b) => b.y - a.y);

  const positions = [];
  const normals = [];
  const uvs = [];

  const leftNormal = new THREE.Vector3(-0.34, 0.06, 0.94).normalize();
  const rightNormal = new THREE.Vector3(0.34, 0.06, 0.94).normalize();

  const pushTri = (a, b, c, n) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    normals.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uvs.push(
      (a.x / (1.5 * scale) + 1) * 0.5,
      (a.y / (2.0 * scale) + 1) * 0.5,
      (b.x / (1.5 * scale) + 1) * 0.5,
      (b.y / (2.0 * scale) + 1) * 0.5,
      (c.x / (1.5 * scale) + 1) * 0.5,
      (c.y / (2.0 * scale) + 1) * 0.5
    );
  };

  const count = Math.min(rightPts.length, leftPts.length) - 1;
  for (let i = 0; i < count; i++) {
    const r0p = rightPts[i];
    const r1p = rightPts[i + 1];
    const l0p = leftPts[i];
    const l1p = leftPts[i + 1];

    const y0 = r0p.y;
    const y1 = r1p.y;
    const t0 = THREE.MathUtils.clamp((1.98 * scale - y0) / (3.96 * scale), 0, 1);
    const t1 = THREE.MathUtils.clamp((1.98 * scale - y1) / (3.96 * scale), 0, 1);
    const s0 = new THREE.Vector3(0, y0, ridgeDepth * Math.sin(t0 * Math.PI));
    const s1 = new THREE.Vector3(0, y1, ridgeDepth * Math.sin(t1 * Math.PI));

    const r0 = new THREE.Vector3(r0p.x, r0p.y, 0.02);
    const r1 = new THREE.Vector3(r1p.x, r1p.y, 0.02);
    pushTri(s0, s1, r1, rightNormal);
    pushTri(s0, r1, r0, rightNormal);

    const ly0 = l0p.y;
    const ly1 = l1p.y;
    const lt0 = THREE.MathUtils.clamp((1.98 * scale - ly0) / (3.96 * scale), 0, 1);
    const lt1 = THREE.MathUtils.clamp((1.98 * scale - ly1) / (3.96 * scale), 0, 1);
    const ls0 = new THREE.Vector3(0, ly0, ridgeDepth * Math.sin(lt0 * Math.PI));
    const ls1 = new THREE.Vector3(0, ly1, ridgeDepth * Math.sin(lt1 * Math.PI));

    const l0 = new THREE.Vector3(l0p.x, l0p.y, 0.02);
    const l1 = new THREE.Vector3(l1p.x, l1p.y, 0.02);
    pushTri(ls0, l1, ls1, leftNormal);
    pushTri(ls0, l0, l1, leftNormal);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Custom-Engineered Crystalline Sapphire & Brushed-Chrome 3D Shield
 * Inspired directly by the uploaded crystalline bevel shield reference.
 */
export function createHeroShield({ radialSegments = 40, verifiedMode = false } = {}) {
  const group = new THREE.Group();
  const shieldAssembly = new THREE.Group();
  const { colors } = EXPERIENCE_CONFIG;

  // 1. Brushed Chrome / Titanium Outer Bevel Frame
  const chromeBevelMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8d4f0,
    metalness: 0.88,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  // 2. Translucent Crystal Inner Rim
  const crystalRimMat = new THREE.MeshPhysicalMaterial({
    color: verifiedMode ? 0x14b8a6 : 0x38bdf8,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });

  // 3. Faceted Two-Tone Sapphire Glass Core (catches cyan left light & midnight navy right)
  const facetedGlassMat = new THREE.MeshPhysicalMaterial({
    color: verifiedMode ? 0x0f766e : 0x0ea5e9,
    emissive: new THREE.Color(verifiedMode ? 0x064e3b : 0x082f49),
    emissiveIntensity: 0.55,
    metalness: 0.32,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.92,
  });

  // 4. Deep Indigo Backing Shell
  const backShellMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    metalness: 0.82,
    roughness: 0.28,
  });

  const accentGlowMat = new THREE.MeshStandardMaterial({
    color: verifiedMode ? 0x14b8a6 : colors.shieldAccentCyanHex,
    emissive: verifiedMode ? 0x14b8a6 : colors.shieldAccentCyanHex,
    emissiveIntensity: 0.95,
    metalness: 0.3,
    roughness: 0.2,
  });

  // Back protective shell
  const backGeo = new THREE.ExtrudeGeometry(createShieldShape(0.96), {
    depth: 0.14,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    curveSegments: radialSegments,
  });
  backGeo.center();
  const backMesh = new THREE.Mesh(backGeo, backShellMat);
  backMesh.position.z = -0.09;
  shieldAssembly.add(backMesh);

  // Outer Sculpted Chrome Bevel Rim
  const outerRimShape = createShieldShape(1.0);
  outerRimShape.holes.push(createShieldShape(0.9));
  const outerRimGeo = new THREE.ExtrudeGeometry(outerRimShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.032,
    bevelThickness: 0.035,
    curveSegments: radialSegments,
  });
  outerRimGeo.center();
  const outerRimMesh = new THREE.Mesh(outerRimGeo, chromeBevelMat);
  outerRimMesh.position.z = 0.01;
  shieldAssembly.add(outerRimMesh);

  // Secondary Translucent Crystal Inner Bevel
  const innerRimShape = createShieldShape(0.9);
  innerRimShape.holes.push(createShieldShape(0.84));
  const innerRimGeo = new THREE.ExtrudeGeometry(innerRimShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    curveSegments: radialSegments,
  });
  innerRimGeo.center();
  const innerRimMesh = new THREE.Mesh(innerRimGeo, crystalRimMat);
  innerRimMesh.position.z = 0.04;
  shieldAssembly.add(innerRimMesh);

  // Faceted Two-Tone Sapphire Glass Surface
  const facetedGeo = createFacetedShieldCore(0.84, 0.26, radialSegments);
  const facetedCore = new THREE.Mesh(facetedGeo, facetedGlassMat);
  facetedCore.position.z = 0.03;
  shieldAssembly.add(facetedCore);

  // Delicate Etched Protective Lock Emblem cleanly proud of the faceted ridge
  const lockGroup = new THREE.Group();
  lockGroup.position.set(0, 0.04, 0.27);

  const lockBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.26, 0.05),
    chromeBevelMat
  );
  lockBody.position.y = -0.08;

  const lockShackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.022, 12, 24, Math.PI),
    chromeBevelMat
  );
  lockShackle.position.y = 0.06;

  const lockCoreDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.06, 16),
    accentGlowMat
  );
  lockCoreDot.rotation.x = Math.PI / 2;
  lockCoreDot.position.set(0, -0.08, 0.01);

  if (verifiedMode) {
    // Verified Checkmark inside Closing Shield
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.05), accentGlowMat);
    leg1.rotation.z = -Math.PI / 4;
    leg1.position.set(-0.08, -0.06, 0.04);
    const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.05), accentGlowMat);
    leg2.rotation.z = Math.PI / 4;
    leg2.position.set(0.09, 0.02, 0.04);
    lockGroup.add(leg1, leg2);
  } else {
    lockGroup.add(lockBody, lockShackle, lockCoreDot);
  }

  shieldAssembly.add(lockGroup);

  // Delicate Floating Crystalline Shards around the Shield Perimeter (matching reference)
  const shardGroup = new THREE.Group();
  const shardGeo = new THREE.OctahedronGeometry(0.07, 0);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    metalness: 0.35,
    roughness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.85,
  });

  const shardCoords = [
    [1.72, 1.15, -0.25, 1.2],
    [1.88, 0.45, 0.15, 0.85],
    [1.62, -0.65, -0.18, 1.05],
    [1.22, -1.48, 0.2, 0.75],
    [-1.65, 0.92, -0.2, 0.9],
    [-1.78, -0.35, 0.12, 0.8],
    [-1.18, -1.55, -0.15, 0.7],
    [0.65, 1.98, -0.3, 0.75],
    [1.95, 0.02, -0.35, 1.1],
    [-1.45, 1.55, -0.22, 0.68],
  ];

  const shards = shardCoords.map(([x, y, z, s], idx) => {
    const shard = new THREE.Mesh(shardGeo, shardMat);
    shard.position.set(x, y, z);
    shard.scale.set(s * 0.65, s * 1.35, s * 0.45);
    shard.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);
    shardGroup.add(shard);
    return { mesh: shard, baseY: y, phase: idx * 0.8 };
  });

  shieldAssembly.add(shardGroup);

  // Subtle initial studio 3/4 angle matching uploaded crystalline shield reference
  shieldAssembly.rotation.y = -0.28;
  shieldAssembly.rotation.x = 0.04;
  group.add(shieldAssembly);

  // Soft radial light mist behind shield (replaces wire ring so mobile copy never crosses a bright hoop)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mctx = mistCanvas.getContext('2d');
  const mGrad = mctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  mGrad.addColorStop(0, verifiedMode ? 'rgba(20, 184, 166, 0.28)' : 'rgba(6, 182, 212, 0.26)');
  mGrad.addColorStop(0.55, 'rgba(37, 99, 235, 0.08)');
  mGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  mctx.fillStyle = mGrad;
  mctx.fillRect(0, 0, 256, 256);

  const mistPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(mistCanvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mistPlane.position.z = -0.6;
  group.add(mistPlane);

  return {
    group,
    update(elapsed, reducedMotion) {
      if (reducedMotion) return;
      const speed = EXPERIENCE_CONFIG.animation.globalSpeed;
      const amp = EXPERIENCE_CONFIG.animation.shieldFloatAmplitude * 0.85;
      const floatSpeed = EXPERIENCE_CONFIG.animation.shieldFloatSpeed;

      shieldAssembly.position.y = Math.sin(elapsed * floatSpeed * speed) * amp;
      shieldAssembly.rotation.y = -0.28 + Math.sin(elapsed * 0.55 * speed) * 0.24;
      shieldAssembly.rotation.x = 0.04 + Math.cos(elapsed * 0.4 * speed) * 0.05;

      shards.forEach((item) => {
        item.mesh.position.y = item.baseY + Math.sin(elapsed * 0.9 * speed + item.phase) * 0.07;
        item.mesh.rotation.z += 0.003 * speed;
      });
    },
  };
}
