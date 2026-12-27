/**
 * Hero Background Video Controller
 * ---------------------------------------------------------------------------
 * Manages muted continuous Google Flow hero video playback with poster
 * fallback, reduced-motion pause, and save-data / 2G network awareness.
 */

const BASE_URL = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export function initHeroVideo({ getReducedMotion }) {
  const video = document.getElementById('hero-bg-video');
  const heroMedia = document.getElementById('hero-media');
  if (!video || !heroMedia) {
    return {
      syncMotionState() {},
    };
  }

  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(connection?.saveData);
  const slowConnection = connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g';

  let videoFailed = false;

  function markFallback() {
    videoFailed = true;
    heroMedia.classList.add('is-poster-only');
  }

  video.addEventListener('error', markFallback);

  function syncMotionState() {
    const reduced = getReducedMotion();
    if (reduced || saveData || slowConnection || videoFailed) {
      video.pause();
      if (saveData || slowConnection || videoFailed) {
        heroMedia.classList.add('is-poster-only');
      }
      return;
    }

    heroMedia.classList.remove('is-poster-only');
    if (!video.getAttribute('src')) {
      video.setAttribute('src', `${BASE_URL}media/hero-flow.mp4`);
      video.load();
    }
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser blocked autoplay; poster remains cleanly visible beneath overlay
      });
    }
  }

  syncMotionState();

  return {
    syncMotionState,
  };
}
