import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../../config/experience.js';
import { createPhishingScreenTexture, createFakePortalTexture } from '../textures.js';

/**
 * Chapter 1 — Phishing & Suspicious Links (Z ≈ -43)
 * Central 3D metaphor: A dark-metal laptop showing an urgent alert message,
 * an incoming deceptive envelope, and a branching warning link leading to a
 * counterfeit login destination.
 */
export function createPhishingScene({ radialSegments = 32 } = {}) {
  const group = new THREE.Group();
  group.position.set(2.15, -0.15, -43);

  const { colors, materials } = EXPERIENCE_CONFIG;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: materials.metalnessArmor,
    roughness: 0.32,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x090e1a,
    metalness: 0.5,
    roughness: 0.4,
  });

  const alertGlowMat = new THREE.MeshStandardMaterial({
    color: colors.phishingAlertHex,
    emissive: colors.phishingAlertHex,
    emissiveIntensity: 1.05,
    metalness: 0.2,
    roughness: 0.3,
  });

  const cautionGlowMat = new THREE.MeshStandardMaterial({
    color: colors.phishingCautionHex,
    emissive: colors.phishingCautionHex,
    emissiveIntensity: 0.85,
    metalness: 0.2,
    roughness: 0.3,
  });

  const cyanTrimMat = new THREE.MeshStandardMaterial({
    color: colors.shieldAccentCyanHex,
    emissive: colors.shieldAccentCyanHex,
    emissiveIntensity: 0.6,
  });

  // 1. Precision Laptop Assembly
  const laptop = new THREE.Group();
  laptop.rotation.y = 0.28;

  const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 1.85), darkMetal);
  baseDeck.position.set(0, -0.75, 0.35);

  const keyboardRecess = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.02, 1.1), bezelMat);
  keyboardRecess.position.set(0, -0.695, 0.15);

  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, -0.7, -0.55);
  lidGroup.rotation.x = -0.18;

  const lidBack = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.72, 0.08), darkMetal);
  lidBack.position.set(0, 0.86, 0);

  const screenTex = createPhishingScreenTexture();
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.48, 1.54), screenMat);
  screenPlane.position.set(0, 0.86, 0.045);

  lidGroup.add(lidBack, screenPlane);
  laptop.add(baseDeck, keyboardRecess, lidGroup);
  group.add(laptop);

  // 2. Incoming Message Envelope Floating Upper-Right of Laptop
  const envelope = new THREE.Group();
  envelope.position.set(1.55, 1.15, 0.45);
  envelope.rotation.set(0.08, -0.28, -0.08);

  const envBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.06), darkMetal);
  const envBorder = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.66, 0.04), cautionGlowMat);
  const envBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 20), alertGlowMat);
  envBadge.rotation.x = Math.PI / 2;
  envBadge.position.set(0.32, 0.2, 0.02);
  envelope.add(envBorder, envBody, envBadge);
  group.add(envelope);

  // 3. Deceptive Redirect Beam & Hook Arc -> Counterfeit Login Portal (routed cleanly ABOVE screen so URL stays 100% readable)
  const redirectCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.38, 1.12, 0.45),
    new THREE.Vector3(0.55, 1.62, 0.35),
    new THREE.Vector3(-0.55, 1.72, 0.55),
    new THREE.Vector3(-1.35, 1.48, 0.8),
  ]);
  const beamGeo = new THREE.TubeGeometry(redirectCurve, 36, 0.024, 8, false);
  const beamMesh = new THREE.Mesh(beamGeo, alertGlowMat);
  group.add(beamMesh);

  // Moving warning signal pulse along the deceptive redirect arc
  const pulseDot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), cautionGlowMat);
  group.add(pulseDot);

  // 4. Counterfeit Login Destination Panel (Upper-Left)
  const fakePortal = new THREE.Group();
  fakePortal.position.set(-1.65, 1.25, 0.85);
  fakePortal.rotation.y = 0.42;

  const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.04, 0.06), darkMetal);
  const portalScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 0.92),
    new THREE.MeshBasicMaterial({ map: createFakePortalTexture() })
  );
  portalScreen.position.z = 0.036;

  const portalRim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.08, 0.03), alertGlowMat);
  portalRim.position.z = -0.01;
  fakePortal.add(portalRim, portalFrame, portalScreen);
  group.add(fakePortal);

  // 5. Architectural Floor Ring
  const floorRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.016, 10, radialSegments * 2),
    cyanTrimMat
  );
  floorRing.rotation.x = Math.PI / 2;
  floorRing.position.set(0, -1.0, 0.25);
  group.add(floorRing);

  const pulsePos = new THREE.Vector3();

  return {
    group,
    update(elapsed, reducedMotion) {
      if (reducedMotion) {
        redirectCurve.getPointAt(0.5, pulsePos);
        pulseDot.position.copy(pulsePos);
        return;
      }
      const speed = EXPERIENCE_CONFIG.animation.globalSpeed;
      envelope.position.y = 1.15 + Math.sin(elapsed * 1.1 * speed) * 0.08;
      fakePortal.position.y = 1.25 + Math.cos(elapsed * 0.95 * speed) * 0.07;

      // Packet travels from trusted-looking envelope to counterfeit portal
      const u = (elapsed * 0.28 * speed) % 1;
      redirectCurve.getPointAt(u, pulsePos);
      pulseDot.position.copy(pulsePos);
    },
  };
}
