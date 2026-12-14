/**
 * Performance & Device Capability Tiering
 * ---------------------------------------------------------------------------
 * Defines three explicit quality levels (high, balanced, low) tuned for
 * desktop GPUs, integrated graphics (e.g., Intel Iris Xe), and mobile devices.
 */

export const QUALITY_PRESETS = {
  high: {
    id: 'high',
    label: 'High',
    maxPixelRatio: 2.0,
    antialias: true,
    envMapResolution: 256,
    radialSegments: 48,
    gridComplexity: 1.0,
    enableShadows: false, // Controlled lighting & contact rings instead of heavy shadow maps
    targetFps: 60,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    maxPixelRatio: 1.5,
    antialias: true,
    envMapResolution: 128,
    radialSegments: 32,
    gridComplexity: 0.7,
    enableShadows: false,
    targetFps: 60,
  },
  low: {
    id: 'low',
    label: 'Low',
    maxPixelRatio: 1.0,
    antialias: false,
    envMapResolution: 64,
    radialSegments: 20,
    gridComplexity: 0.4,
    enableShadows: false,
    targetFps: 30,
  },
};

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function detectRecommendedQuality() {
  const isSmallScreen = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  if (prefersReduced || memory <= 2 || cores <= 2) {
    return 'low';
  }
  if (isSmallScreen || memory <= 4 || cores <= 6) {
    return 'balanced';
  }
  return 'balanced'; // Safe default for Intel Iris Xe; user can switch to High anytime
}

/**
 * Recursively disposes geometries, materials, and textures on a Three.js subtree.
 */
export function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value && typeof value.dispose === 'function') {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
