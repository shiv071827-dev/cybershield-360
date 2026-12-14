/**
 * Viewport-Aware Background Video & Audio Controller
 * ---------------------------------------------------------------------------
 * Plays muted looping Google Flow background videos only while visible in the
 * viewport, pauses offscreen videos to protect Intel Iris Xe & mobile battery,
 * and allows user-initiated Sound On / Sound Off across the active video.
 */

export function initMediaController({ getReducedMotion, getSoundEnabled }) {
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = Boolean(connection?.saveData);
  const slowConnection = connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g';

  const managedVideos = [];
  const visibleMap = new WeakMap();

  function isInViewport(el) {
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  }

  function registerVideos() {
    managedVideos.length = 0;
    const videos = Array.from(document.querySelectorAll('video[data-bg-video]'));
    videos.forEach((video) => {
      const wrapper = video.closest('[data-media-wrap]');
      if (!video.dataset.mediaBound) {
        video.dataset.mediaBound = '1';
        video.addEventListener('error', () => {
          wrapper?.classList.add('is-poster-only');
        });
      }
      managedVideos.push(video);
      visibleMap.set(video, video.id === 'hero-bg-video' || isInViewport(video));
    });
  }

  function syncVideo(video) {
    const wrapper = video.closest('[data-media-wrap]');
    const reduced = getReducedMotion();
    const soundOn = Boolean(getSoundEnabled?.());
    const isVisible = Boolean(visibleMap.get(video)) || isInViewport(video);

    if (reduced || saveData || slowConnection) {
      video.muted = true;
      video.pause();
      if (saveData || slowConnection) {
        wrapper?.classList.add('is-poster-only');
      }
      return;
    }

    wrapper?.classList.remove('is-poster-only');
    if (isVisible) {
      // Keep video tracks muted so the section & Scam Lab MP3 audio plays cleanly
      video.muted = true;
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else {
      video.muted = true;
      video.pause();
    }
  }

  let io = null;
  function observeAll() {
    registerVideos();
    managedVideos.forEach(syncVideo);
    if (io) io.disconnect();

    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            visibleMap.set(entry.target, entry.isIntersecting);
            syncVideo(entry.target);
          });
        },
        { threshold: 0.05 }
      );
      managedVideos.forEach((v) => io.observe(v));
    }
  }

  observeAll();

  return {
    refresh: observeAll,
    syncAll() {
      managedVideos.forEach(syncVideo);
    },
  };
}
