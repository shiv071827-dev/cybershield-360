/**
 * Accessibility & Inclusive Design Utilities
 * ---------------------------------------------------------------------------
 * Handles system reduced-motion detection, text scaling, live-region
 * announcements for screen readers, and smooth focus transitions.
 */

export function getSystemReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

export function watchSystemReducedMotion(callback) {
  const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (!mql) return () => {};
  const handler = (event) => callback(event.matches);
  if (mql.addEventListener) {
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }
  return () => {};
}

export function applyAccessibilityAttributes({ reducedMotion, largeText, language, themeMode = 'light' }) {
  const root = document.documentElement;
  root.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
  root.dataset.textScale = largeText ? 'large' : 'standard';
  root.dataset.themeMode = themeMode === 'dark' ? 'dark' : 'light';
  root.lang = language === 'kn' ? 'kn' : 'en';
}

export function announceToScreenReader(message) {
  const liveEl = document.getElementById('sr-announcer');
  if (!liveEl) return;
  liveEl.textContent = '';
  window.requestAnimationFrame(() => {
    liveEl.textContent = message;
  });
}

export function scrollToSection(sectionId, { reducedMotion = false } = {}) {
  const target = document.getElementById(sectionId);
  if (!target) return;
  target.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  });
}
