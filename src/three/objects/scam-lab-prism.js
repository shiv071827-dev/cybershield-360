import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../../config/experience.js';

/**
 * Section D — Scam Lab Diagnostic Prism (Z ≈ -85)
 * Responds visually when the user selects a verdict in the interactive Scam Lab.
 */
export function createScamLabPrism({ radialSegments = 32 } = {}) {
  const group = new THREE.Group();
  group.position.set(-2.0, 0.05, -85);

  const { colors, materials } = EXPERIENCE_CONFIG;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x111a2d,
    metalness: materials.metalnessArmor,
    roughness: 0.25,
  });

  const coreGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0a213b,
    metalness: 0.18,
    roughness: 0.12,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
  });

  const statusGlowMat = new THREE.MeshStandardMaterial({
    color: colors.shieldAccentCyanHex,
    emissive: colors.shieldAccentCyanHex,
    emissiveIntensity: 0.95,
  });

  // Diagnostic Core Octahedron
  const prismCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), coreGlass);
  const prismFrame = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.12, 0),
    new THREE.MeshBasicMaterial({
      color: colors.shieldAccentCyanHex,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    })
  );

  // Outer Gimbal Rings
  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(1.65, 0.025, 12, radialSegments * 2),
    statusGlowMat
  );
  ringA.rotation.x = Math.PI * 0.35;

  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(1.98, 0.018, 12, radialSegments * 2),
    darkMetal
  );
  ringB.rotation.y = Math.PI * 0.28;

  // Base pedestal
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.75, 0.12, radialSegments), darkMetal);
  base.position.y = -1.75;

  group.add(prismCore, prismFrame, ringA, ringB, base);

  let targetColor = new THREE.Color(colors.shieldAccentCyanHex);

  return {
    group,
    setDiagnosticState(verdictState) {
      if (verdictState === 'correct') {
        targetColor.setHex(colors.upiVerifiedHex);
      } else if (verdictState === 'incorrect') {
        targetColor.setHex(colors.phishingAlertHex);
      } else {
        targetColor.setHex(colors.shieldAccentCyanHex);
      }
    },
    update(elapsed, reducedMotion) {
      statusGlowMat.color.lerp(targetColor, 0.08);
      statusGlowMat.emissive.lerp(targetColor, 0.08);
      prismFrame.material.color.lerp(targetColor, 0.08);

      if (reducedMotion) return;
      const speed = EXPERIENCE_CONFIG.animation.globalSpeed;
      prismCore.rotation.y = elapsed * 0.26 * speed;
      prismFrame.rotation.y = elapsed * 0.26 * speed;
      ringA.rotation.z = elapsed * 0.22 * speed;
      ringB.rotation.x = elapsed * 0.16 * speed;
    },
  };
}
