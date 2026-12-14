import * as THREE from 'three';
import { EXPERIENCE_CONFIG } from '../config/experience.js';

/**
 * Exact normalized spline waypoints corresponding to each DOM section.
 * Used by main.js to map scrollY across actual section offsets so nav jumps
 * always frame the matching 3D scene cleanly on both desktop and mobile.
 */
export const SECTION_WAYPOINTS = {
  hero: 0.0,
  explore: 0.14,
  'chapter-phishing': 0.36,
  'chapter-upi': 0.52,
  'chapter-care': 0.62,
  'chapter-job': 0.68,
  'chapter-otp': 0.74,
  'chapter-impersonation': 0.78,
  'chapter-investment': 0.82,
  'chapter-ai': 0.84,
  'scam-lab': 0.88,
  'safety-guide': 0.94,
  surakshanet: 0.96,
  community: 0.98,
  'safety-promise': 1.0,
};

/**
 * Continuous Spline Camera Controller
 * ---------------------------------------------------------------------------
 * Guides one PerspectiveCamera along a unified CatmullRomCurve3 path across
 * all sections, smoothly adapting framing between Desktop (split left/right)
 * and Mobile/Tablet (upper-stage 3D subject above lower educational content).
 */
export function createCameraController(camera) {
  const desktopPosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.1, 0.18, 8.6), // Hero (Shield cleanly framed on right)
    new THREE.Vector3(0.1, 0.32, -9.5), // Explore
    new THREE.Vector3(0.1, 0.3, -21.5), // Mid
    new THREE.Vector3(-0.15, 0.4, -35.8), // Phishing (3D Laptop framed cleanly on right)
    new THREE.Vector3(-0.15, 0.35, -57.8), // UPI & QR
    new THREE.Vector3(0.2, 0.3, -78.2), // Scam Lab
    new THREE.Vector3(-0.08, 0.22, -97.7), // Safety Promise (Verified Shield on left)
  ]);

  const desktopLookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.12, 0.02, 0.0),
    new THREE.Vector3(-0.05, 0.05, -17.0),
    new THREE.Vector3(-0.05, 0.05, -28.0),
    new THREE.Vector3(-0.2, -0.08, -43.0),
    new THREE.Vector3(-0.25, -0.05, -65.0),
    new THREE.Vector3(0.25, -0.05, -85.0),
    new THREE.Vector3(0.08, 0.05, -106.0),
  ]);

  const mobilePosCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.2, 0.05, 15.2), // Hero Shield scaled cleanly into upper stage above pill
    new THREE.Vector3(1.85, 0.45, -6.5), // Explore
    new THREE.Vector3(1.85, 0.45, -18.5), // Mid
    new THREE.Vector3(2.15, 0.65, -30.8), // Phishing
    new THREE.Vector3(1.95, 0.55, -52.8), // UPI & QR
    new THREE.Vector3(-2.0, 0.4, -74.6), // Scam Lab
    new THREE.Vector3(-2.15, 0.22, -94.8), // Safety Promise
  ]);

  const mobileLookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.2, -3.25, 0.0), // Shifts Hero shield completely above mobile pill & headline
    new THREE.Vector3(1.9, -1.45, -17.0),
    new THREE.Vector3(1.9, -1.45, -28.0),
    new THREE.Vector3(2.15, -1.75, -43.0),
    new THREE.Vector3(1.95, -1.75, -65.0),
    new THREE.Vector3(-2.0, -1.65, -85.0),
    new THREE.Vector3(-2.15, -2.15, -106.0),
  ]);

  let targetProgress = 0;
  let currentProgress = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;
  let isMobileLayout = window.innerWidth < 1024;

  const finalPos = new THREE.Vector3();
  const finalLook = new THREE.Vector3();

  function onPointerMove(event) {
    if (isMobileLayout) return;
    pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });

  return {
    setTargetProgress(t) {
      targetProgress = THREE.MathUtils.clamp(t, 0, 1);
    },

    snapToProgress(t) {
      targetProgress = THREE.MathUtils.clamp(t, 0, 1);
      currentProgress = targetProgress;
    },

    handleResize(width) {
      isMobileLayout = width < 1024;
      const targetFov = isMobileLayout
        ? EXPERIENCE_CONFIG.camera.fovMobile
        : EXPERIENCE_CONFIG.camera.fovDesktop;
      if (camera.fov !== targetFov) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    },

    update(dt, reducedMotion) {
      const clampedDt = Math.min(dt, 0.05);
      if (reducedMotion) {
        currentProgress = targetProgress;
        smoothPointerX = 0;
        smoothPointerY = 0;
      } else {
        const damp = 1 - Math.exp(-EXPERIENCE_CONFIG.camera.scrollDamping * clampedDt);
        currentProgress = THREE.MathUtils.lerp(currentProgress, targetProgress, damp);

        const pDamp = 1 - Math.exp(-EXPERIENCE_CONFIG.camera.pointerDamping * clampedDt);
        smoothPointerX = THREE.MathUtils.lerp(smoothPointerX, pointerX, pDamp);
        smoothPointerY = THREE.MathUtils.lerp(smoothPointerY, pointerY, pDamp);
      }

      const t = THREE.MathUtils.clamp(currentProgress, 0, 1);

      if (isMobileLayout) {
        mobilePosCurve.getPointAt(t, finalPos);
        mobileLookCurve.getPointAt(t, finalLook);
      } else {
        desktopPosCurve.getPointAt(t, finalPos);
        desktopLookCurve.getPointAt(t, finalLook);

        const parallax = EXPERIENCE_CONFIG.camera.pointerParallaxStrength;
        finalPos.x += smoothPointerX * parallax;
        finalPos.y -= smoothPointerY * (parallax * 0.5);
      }

      camera.position.copy(finalPos);
      camera.lookAt(finalLook);

      return currentProgress;
    },

    dispose() {
      window.removeEventListener('pointermove', onPointerMove);
    },
  };
}
