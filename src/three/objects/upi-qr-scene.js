import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../../config/experience.js';
import { createUpiPhoneTexture, createQrMatrixTexture } from '../textures.js';

/**
 * Chapter 2 — UPI & QR Payment Fraud (Z ≈ -65)
 * Central 3D metaphor: A precision smartphone showing Receive vs Send/PIN flow,
 * a floating 3D QR slab, and directional payment rings with a protective PIN barrier.
 */
export function createUpiQrScene({ radialSegments = 32 } = {}) {
  const group = new THREE.Group();
  group.position.set(1.95, -0.15, -65);

  const { colors, materials } = EXPERIENCE_CONFIG;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x111a2c,
    metalness: materials.metalnessArmor,
    roughness: 0.24,
  });

  const tealGlowMat = new THREE.MeshStandardMaterial({
    color: colors.upiVerifiedHex,
    emissive: colors.upiVerifiedHex,
    emissiveIntensity: 0.9,
  });

  const warningGlowMat = new THREE.MeshStandardMaterial({
    color: colors.upiWarningHex,
    emissive: colors.upiWarningHex,
    emissiveIntensity: 0.95,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: colors.shieldAccentCyanHex,
    emissive: colors.shieldAccentCyanHex,
    emissiveIntensity: 0.85,
  });

  // 1. Precision Smartphone
  const phone = new THREE.Group();
  phone.rotation.y = -0.32;

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.74, 0.12), darkMetal);
  const bezelGlow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.78, 0.08), cyanGlowMat);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 2.54),
    new THREE.MeshBasicMaterial({ map: createUpiPhoneTexture() })
  );
  screenMesh.position.z = 0.065;

  phone.add(bezelGlow, chassis, screenMesh);
  group.add(phone);

  // 2. Floating 3D QR Code Slab (Left of Smartphone)
  const qrSlab = new THREE.Group();
  qrSlab.position.set(-1.55, 0.25, 0.55);
  qrSlab.rotation.y = 0.38;

  const qrBacking = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.22, 0.07), darkMetal);
  const qrRim = new THREE.Mesh(new THREE.BoxGeometry(1.27, 1.27, 0.04), warningGlowMat);
  const qrPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({ map: createQrMatrixTexture() })
  );
  qrPlane.position.z = 0.04;
  qrSlab.add(qrRim, qrBacking, qrPlane);
  group.add(qrSlab);

  // 3. Directional Payment Conduits routed cleanly BELOW smartphone screen so "ENTERING PIN SENDS MONEY" is never obscured
  const outgoingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, -1.45, 0.15),
    new THREE.Vector3(-0.92, -1.55, 0.45),
    new THREE.Vector3(-1.55, -0.42, 0.55),
  ]);
  const outgoingTube = new THREE.Mesh(
    new THREE.TubeGeometry(outgoingCurve, 28, 0.022, 8, false),
    warningGlowMat
  );
  group.add(outgoingTube);

  const outgoingPulse = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), warningGlowMat);
  group.add(outgoingPulse);

  // 4. Verified Receive Badge (emerald protection check arc on right)
  const safeBadge = new THREE.Group();
  safeBadge.position.set(1.45, 0.45, 0.35);
  const safeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.032, 12, radialSegments),
    tealGlowMat
  );
  const checkLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.048, 0.06), tealGlowMat);
  checkLeg1.rotation.z = -Math.PI / 4;
  checkLeg1.position.set(-0.06, -0.04, 0.03);
  const checkLeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.048, 0.06), tealGlowMat);
  checkLeg2.rotation.z = Math.PI / 4;
  checkLeg2.position.set(0.07, 0.02, 0.03);
  safeBadge.add(safeRing, checkLeg1, checkLeg2);
  group.add(safeBadge);

  // Architectural floor ring
  const floorRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.016, 10, radialSegments * 2),
    cyanGlowMat
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(-0.2, -1.55, 0.15);
  group.add(floorRing);

  const pulsePos = new THREE.Vector3();

  return {
    group,
    update(elapsed, reducedMotion) {
      if (reducedMotion) {
        outgoingCurve.getPointAt(0.5, pulsePos);
        outgoingPulse.position.copy(pulsePos);
        return;
      }
      const speed = EXPERIENCE_CONFIG.animation.globalSpeed;
      qrSlab.position.y = 0.25 + Math.sin(elapsed * 0.9 * speed) * 0.09;
      safeBadge.position.y = 0.45 + Math.cos(elapsed * 0.85 * speed) * 0.08;
      safeRing.rotation.z = elapsed * 0.35 * speed;

      const u = (elapsed * 0.32 * speed) % 1;
      outgoingCurve.getPointAt(u, pulsePos);
      outgoingPulse.position.copy(pulsePos);
    },
  };
}
