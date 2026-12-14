import { scrollToSection } from '../utils/accessibility.js';
import { t } from '../data/translations.js';

/**
 * Top Navigation & Mobile Drawer Controller
 */
export function initNavigation({ getReducedMotion }) {
  const nav = document.getElementById('primary-nav');
  const menuToggle = document.getElementById('mobile-menu-toggle');
  const links = Array.from(document.querySelectorAll('[data-nav-target]'));

  function closeMenu() {
    if (!nav || !menuToggle) return;
    nav.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }

  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => {
      const nextOpen = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', nextOpen);
      menuToggle.setAttribute('aria-expanded', String(nextOpen));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeMenu();
        menuToggle.focus();
      }
    });
  }

  links.forEach((el) => {
    el.addEventListener('click', (event) => {
      const targetId = el.getAttribute('data-nav-target');
      if (!targetId) return;
      event.preventDefault();
      closeMenu();
      scrollToSection(targetId, { reducedMotion: getReducedMotion() });
    });
  });

  return {
    setActiveSection(sectionId) {
      links.forEach((el) => {
        if (el.tagName !== 'A') return;
        const match = el.getAttribute('data-nav-target') === sectionId;
        if (match) {
          el.setAttribute('aria-current', 'true');
        } else {
          el.removeAttribute('aria-current');
        }
      });
    },
    updateLanguage(lang) {
      document.title = t('page.title', lang, document.title);
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const i18nKey = el.getAttribute('data-i18n');
        if (i18nKey) {
          el.textContent = t(i18nKey, lang, el.textContent);
        }
      });
    },
  };
}
