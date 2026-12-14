import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../config/experience.js';

/**
 * Continuous Lighting & Atmosphere Controller
 * ---------------------------------------------------------------------------
 * Smoothly transitions key, fill, rim, and zone-accent lighting along scroll
 * progress t in [0, 1] without harsh point hotspots or heavy shadow maps.
 */
export function createLightingRig(scene) {
  const { colors } = EXPERIENCE_CONFIG;

  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x040814, 0.95);
  scene.add(hemiLight);

  // Primary studio key light from left-front illuminating left crystalline shield facet
  const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.5);
  keyLight.position.set(-7.5, 4.5, 6.0);
  scene.add(keyLight);

  // Soft cool fill light so right metallic bevel details remain crisp
  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
  fillLight.position.set(3.5, 5.5, 5.5);
  scene.add(fillLight);

  // Warm amber/copper right-rear rim highlight matching crystalline shield photography
  const warmRimLight = new THREE.DirectionalLight(0xf59e0b, 1.9);
  warmRimLight.position.set(7.0, 2.0, -3.5);
  scene.add(warmRimLight);

  // Rear cyan/indigo rim light sculpting silhouette edges
  const rimLight = new THREE.DirectionalLight(colors.shieldAccentCyanHex, 1.85);
  rimLight.position.set(-6.0, 4.5, -5.5);
  scene.add(rimLight);

  // Moving focal accent light placed behind/below active subject
  const zoneLight = new THREE.PointLight(colors.shieldHighlightBlueHex, 3.0, 22, 1.6);
  zoneLight.position.set(2.2, -1.8, -1.2);
  scene.add(zoneLight);

  // Lighting mood stops along scroll t
  const moodStops = [
    { t: 0.0, rim: 0x06b6d4, zone: 0x2563eb, fog: 0x0f172a, z: -1.2, x: 2.2 }, // Hero Shield (Right)
    { t: 0.24, rim: 0x38bdf8, zone: 0x0f766e, fog: 0x0f172a, z: -18, x: 1.8 }, // Digital World
    { t: 0.49, rim: 0xdc2626, zone: 0xd97706, fog: 0x0f172a, z: -41, x: -1.9 }, // Chapter 1: Phishing
    { t: 0.69, rim: 0x0f766e, zone: 0x10b981, fog: 0x0f172a, z: -63, x: 1.9 }, // Chapter 2: UPI & QR
    { t: 0.85, rim: 0x2563eb, zone: 0x06b6d4, fog: 0x0f172a, z: -83, x: -2.0 }, // Scam Lab
    { t: 1.0, rim: 0x06b6d4, zone: 0x0f766e, fog: 0x0f172a, z: -104, x: 2.2 }, // Safety Promise
  ];

  const cRimA = new THREE.Color();
  const cRimB = new THREE.Color();
  const cZoneA = new THREE.Color();
  const cZoneB = new THREE.Color();
  const cFogA = new THREE.Color();
  const cFogB = new THREE.Color();

  return {
    update(scrollT) {
      const clamped = THREE.MathUtils.clamp(scrollT, 0, 1);

      let a = moodStops[0];
      let b = moodStops[moodStops.length - 1];
      for (let i = 0; i < moodStops.length - 1; i++) {
        if (clamped >= moodStops[i].t && clamped <= moodStops[i + 1].t) {
          a = moodStops[i];
          b = moodStops[i + 1];
          break;
        }
      }

      const span = Math.max(0.0001, b.t - a.t);
      const alpha = THREE.MathUtils.smoothstep((clamped - a.t) / span, 0, 1);

      cRimA.setHex(a.rim);
      cRimB.setHex(b.rim);
      rimLight.color.copy(cRimA).lerp(cRimB, alpha);

      cZoneA.setHex(a.zone);
      cZoneB.setHex(b.zone);
      zoneLight.color.copy(cZoneA).lerp(cZoneB, alpha);
      zoneLight.position.x = THREE.MathUtils.lerp(a.x, b.x, alpha);
      zoneLight.position.z = THREE.MathUtils.lerp(a.z, b.z, alpha);

      if (scene.fog) {
        cFogA.setHex(a.fog);
        cFogB.setHex(b.fog);
        scene.fog.color.copy(cFogA).lerp(cFogB, alpha);
      }
    },
  };
}
