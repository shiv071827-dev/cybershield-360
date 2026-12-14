import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../../config/experience.js';

/**
 * Section B — Enter the Digital World
 * Introduces staggered 3D representations of everyday digital activities
 * along the continuous corridor: Smartphone, Messages, Payments, Identity, Signal.
 */
export function createDigitalWorldNodes({ radialSegments = 32 } = {}) {
  const group = new THREE.Group();
  const { colors, materials } = EXPERIENCE_CONFIG;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x131e33,
    metalness: materials.metalnessArmor,
    roughness: 0.3,
  });

  const smokedGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0b1f38,
    metalness: 0.2,
    roughness: 0.14,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.88,
  });

  const cyanAccent = new THREE.MeshStandardMaterial({
    color: colors.shieldAccentCyanHex,
    emissive: colors.shieldAccentCyanHex,
    emissiveIntensity: 0.9,
    metalness: 0.3,
    roughness: 0.25,
  });

  const tealAccent = new THREE.MeshStandardMaterial({
    color: colors.shieldAccentTealHex,
    emissive: colors.shieldAccentTealHex,
    emissiveIntensity: 0.8,
    metalness: 0.3,
    roughness: 0.25,
  });

  // Helper to build a clean pedestal ring beneath each staggered station
  function wrapStation(child, x, y, z) {
    const station = new THREE.Group();
    station.position.set(x, y, z);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.015, 10, radialSegments),
      tealAccent
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.25;

    station.add(ring, child);
    group.add(station);
    return station;
  }

  // 1. Smartphone Node (z = -12)
  const phoneNode = new THREE.Group();
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.09), darkMetal);
  const phoneScreen = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.68, 0.02), smokedGlass);
  phoneScreen.position.z = 0.048;
  const signalArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.018, 10, radialSegments, Math.PI * 0.7),
    cyanAccent
  );
  signalArc.position.set(0.25, 0.7, 0.1);
  signalArc.rotation.z = Math.PI * 0.15;
  phoneNode.add(phoneBody, phoneScreen, signalArc);
  const s1 = wrapStation(phoneNode, 2.2, 0.1, -12);

  // 2. Message Packet Node (z = -17.5)
  const msgNode = new THREE.Group();
  const envBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.96, 0.1), darkMetal);
  const envCore = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.82, 0.11), smokedGlass);
  const envFlapBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.13), cyanAccent);
  envFlapBar.position.y = 0.16;
  msgNode.add(envBase, envCore, envFlapBar);
  const s2 = wrapStation(msgNode, 1.7, 0.35, -17.5);

  // 3. Payment Token Ring (z = -23)
  const payNode = new THREE.Group();
  const coinOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.09, 14, radialSegments),
    darkMetal
  );
  const coinInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 0.08, radialSegments),
    smokedGlass
  );
  coinInner.rotation.x = Math.PI / 2;
  const coinOrbit = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.016, 10, radialSegments),
    cyanAccent
  );
  payNode.add(coinOuter, coinInner, coinOrbit);
  const s3 = wrapStation(payNode, 2.3, -0.05, -23);

  // 4. Digital Identity & Security Signal Node (z = -28.5)
  const idNode = new THREE.Group();
  const cardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.08), darkMetal);
  const cardFace = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.86, 0.09), smokedGlass);
  const idBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.11, 20), tealAccent);
  idBadge.rotation.x = Math.PI / 2;
  idBadge.position.set(-0.38, 0.05, 0);
  const idLine = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.11), cyanAccent);
  idLine.position.set(0.24, 0.1, 0);
  const idLine2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.11), tealAccent);
  idLine2.position.set(0.18, -0.08, 0);
  idNode.add(cardFrame, cardFace, idBadge, idLine, idLine2);
  const s4 = wrapStation(idNode, 1.85, 0.2, -28.5);

  // Connecting fiber conduit spline passing smoothly through the stations
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.2, -1.15, -10),
    new THREE.Vector3(1.7, -0.9, -17.5),
    new THREE.Vector3(2.3, -1.25, -23),
    new THREE.Vector3(1.85, -1.0, -28.5),
    new THREE.Vector3(-1.4, -1.1, -36),
  ]);
  const conduitGeo = new THREE.TubeGeometry(conduitCurve, 48, 0.022, 8, false);
  const conduitMat = new THREE.MeshBasicMaterial({
    color: colors.shieldAccentCyanHex,
    transparent: true,
    opacity: 0.45,
  });
  const conduit = new THREE.Mesh(conduitGeo, conduitMat);
  group.add(conduit);

  const stations = [s1, s2, s3, s4];

  return {
    group,
    update(elapsed, scrollT, reducedMotion) {
      // Stagger visibility & subtle floating per node based on camera scroll proximity
      stations.forEach((station, index) => {
        const targetT = 0.16 + index * 0.052;
        const dist = Math.abs(scrollT - targetT);
        const prominence = THREE.MathUtils.clamp(1.2 - dist * 4.5, 0.2, 1.0);
        station.scale.setScalar(0.86 + prominence * 0.14);

        if (!reducedMotion) {
          const speed = EXPERIENCE_CONFIG.animation.globalSpeed;
          station.children[1].position.y = Math.sin(elapsed * 0.9 * speed + index * 1.3) * 0.11;
          station.children[1].rotation.y = Math.sin(elapsed * 0.55 * speed + index) * 0.22;
        }
      });
    },
  };
}
