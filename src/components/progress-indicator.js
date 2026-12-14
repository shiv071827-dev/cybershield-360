import { scrollToSection } from '../utils/accessibility.js';

/**
 * Vertical Scroll Journey Progress Indicator
 */
export function initProgressIndicator({ getReducedMotion }) {
  const railItems = Array.from(document.querySelectorAll('.journey-rail__item'));

  railItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      if (targetId) {
        scrollToSection(targetId, { reducedMotion: getReducedMotion() });
      }
    });
  });

  return {
    setActiveSection(sectionId) {
      railItems.forEach((btn) => {
        const isActive = btn.getAttribute('data-target') === sectionId;
        if (isActive) {
          btn.setAttribute('aria-current', 'true');
        } else {
          btn.removeAttribute('aria-current');
        }
      });
    },
    syncCompletedChapters(completedIds) {
      railItems.forEach((btn) => {
        const target = btn.getAttribute('data-target');
        btn.classList.toggle('is-completed', completedIds.includes(target));
      });
    },
  };
}
