import { SUPPORTED_LANGUAGES, t } from '../data/translations.js';
import { QUALITY_PRESETS } from '../utils/performance.js';
import { announceToScreenReader } from '../utils/accessibility.js';

/**
 * Display, Theme, Sound & Accessibility Controls Drawer
 * ---------------------------------------------------------------------------
 * Exposes Theme Mode (Light / Dark), Sound (Off / On), 3D Quality (High /
 * Balanced / Low), Reduced Motion, Larger Text, English / Kannada, and Reset.
 */
export function initAccessibilityControls({
  state,
  effectiveQuality,
  effectiveReducedMotion,
  onThemeModeChange,
  onSoundChange,
  onQualityChange,
  onReducedMotionChange,
  onLargeTextChange,
  onLanguageChange,
  onResetProgress,
}) {
  const triggerBtn = document.getElementById('a11y-trigger');
  const panel = document.getElementById('a11y-panel');
  const closeBtn = document.getElementById('a11y-close');

  const headerSoundBtn = document.getElementById('sound-toggle-btn');
  const themeContainer = document.getElementById('a11y-theme-options');
  const soundBtn = document.getElementById('a11y-sound-toggle');
  const qualityContainer = document.getElementById('a11y-quality-options');
  const reducedMotionBtn = document.getElementById('a11y-reduced-motion');
  const largeTextBtn = document.getElementById('a11y-large-text');
  const languageContainer = document.getElementById('a11y-language-options');
  const langNoticeEl = document.getElementById('a11y-lang-notice');
  const resetBtn = document.getElementById('a11y-reset-progress');

  function togglePanel(open) {
    if (!panel || !triggerBtn) return;
    const next = typeof open === 'boolean' ? open : panel.hasAttribute('hidden');
    if (next) {
      panel.removeAttribute('hidden');
      triggerBtn.setAttribute('aria-expanded', 'true');
      closeBtn?.focus();
    } else {
      panel.setAttribute('hidden', '');
      triggerBtn.setAttribute('aria-expanded', 'false');
    }
  }

  triggerBtn?.addEventListener('click', () => togglePanel());
  closeBtn?.addEventListener('click', () => {
    togglePanel(false);
    triggerBtn?.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel && !panel.hasAttribute('hidden')) {
      togglePanel(false);
      triggerBtn?.focus();
    }
  });

  function renderThemeOptions(activeTheme, lang) {
    if (!themeContainer) return;
    const options = [
      { id: 'light', label: t('a11y.themeLight', lang) },
      { id: 'dark', label: t('a11y.themeDark', lang) },
    ];
    themeContainer.innerHTML = options
      .map(
        (opt) => `
      <button
        type="button"
        class="seg-btn"
        data-theme-opt="${opt.id}"
        aria-pressed="${activeTheme === opt.id ? 'true' : 'false'}"
      >
        ${opt.label}
      </button>`
      )
      .join('');

    themeContainer.querySelectorAll('[data-theme-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-theme-opt');
        onThemeModeChange(nextTheme);
        renderThemeOptions(nextTheme, state.language);
        announceToScreenReader(`${nextTheme === 'dark' ? 'Dark' : 'Light'} mode enabled.`);
      });
    });
  }

  function renderQualityOptions(activeQuality) {
    if (!qualityContainer) return;
    qualityContainer.innerHTML = ['high', 'balanced', 'low']
      .map((qId) => {
        const preset = QUALITY_PRESETS[qId];
        return `
        <button
          type="button"
          class="seg-btn"
          data-quality="${qId}"
          aria-pressed="${activeQuality === qId ? 'true' : 'false'}"
        >
          ${t(`a11y.quality.${qId}`, state.language, preset.label)}
        </button>`;
      })
      .join('');

    qualityContainer.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-quality');
        onQualityChange(q);
        renderQualityOptions(q);
        announceToScreenReader(`Graphics quality set to ${QUALITY_PRESETS[q].label}.`);
      });
    });
  }

  function renderLanguageOptions(activeLang) {
    if (!languageContainer) return;
    languageContainer.innerHTML = SUPPORTED_LANGUAGES.map(
      (lang) => `
      <button
        type="button"
        class="seg-btn"
        data-lang="${lang.code}"
        aria-pressed="${activeLang === lang.code ? 'true' : 'false'}"
      >
        ${lang.nativeLabel}
      </button>`
    ).join('');

    if (langNoticeEl) {
      langNoticeEl.textContent = t('lang.notice', activeLang);
    }

    languageContainer.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang');
        onLanguageChange(lang);
        renderLanguageOptions(lang);
        renderThemeOptions(state.themeMode, lang);
        renderQualityOptions(state.quality || effectiveQuality);
        syncToggleButtons(
          reducedMotionBtn?.getAttribute('aria-pressed') === 'true',
          largeTextBtn?.getAttribute('aria-pressed') === 'true',
          state.soundEnabled
        );
        announceToScreenReader(
          lang === 'kn' ? 'Kannada language enabled.' : 'English language enabled.'
        );
      });
    });
  }

  function syncToggleButtons(isReduced, isLarge, isSound) {
    const lang = state.language;
    const onLabel = t('a11y.on', lang, 'On');
    const offLabel = t('a11y.off', lang, 'Off');

    if (reducedMotionBtn) {
      reducedMotionBtn.setAttribute('aria-pressed', isReduced ? 'true' : 'false');
      reducedMotionBtn.querySelector('[data-toggle-state]').textContent = isReduced ? onLabel : offLabel;
    }
    if (largeTextBtn) {
      largeTextBtn.setAttribute('aria-pressed', isLarge ? 'true' : 'false');
      largeTextBtn.querySelector('[data-toggle-state]').textContent = isLarge ? onLabel : offLabel;
    }
    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', isSound ? 'true' : 'false');
      soundBtn.querySelector('[data-toggle-state]').textContent = isSound ? onLabel : offLabel;
    }
    if (headerSoundBtn) {
      headerSoundBtn.setAttribute('aria-pressed', isSound ? 'true' : 'false');
      headerSoundBtn.setAttribute(
        'aria-label',
        isSound
          ? t('nav.soundMuteLabel', lang, 'Mute background video sound')
          : t('nav.soundUnmuteLabel', lang, 'Unmute background video sound')
      );
      const iconEl = headerSoundBtn.querySelector('[data-sound-icon]');
      const textEl = headerSoundBtn.querySelector('[data-sound-label]');
      if (iconEl) iconEl.textContent = isSound ? '🔊' : '🔇';
      if (textEl) {
        textEl.textContent = isSound
          ? t('nav.soundOn', lang, 'Sound On')
          : t('nav.soundOff', lang, 'Sound Off');
      }
    }
  }

  renderThemeOptions(state.themeMode, state.language);
  renderQualityOptions(effectiveQuality);
  renderLanguageOptions(state.language);
  syncToggleButtons(effectiveReducedMotion, state.largeText, state.soundEnabled);

  const handleSoundToggle = () => {
    const next = !state.soundEnabled;
    onSoundChange(next);
    syncToggleButtons(
      reducedMotionBtn?.getAttribute('aria-pressed') === 'true',
      largeTextBtn?.getAttribute('aria-pressed') === 'true',
      next
    );
    announceToScreenReader(`Sound ${next ? 'on' : 'off'}.`);
  };

  soundBtn?.addEventListener('click', handleSoundToggle);
  headerSoundBtn?.addEventListener('click', handleSoundToggle);

  reducedMotionBtn?.addEventListener('click', () => {
    const next = reducedMotionBtn.getAttribute('aria-pressed') !== 'true';
    onReducedMotionChange(next);
    syncToggleButtons(next, state.largeText, state.soundEnabled);
    announceToScreenReader(`Reduced motion ${next ? 'enabled' : 'disabled'}.`);
  });

  largeTextBtn?.addEventListener('click', () => {
    const next = largeTextBtn.getAttribute('aria-pressed') !== 'true';
    onLargeTextChange(next);
    syncToggleButtons(
      reducedMotionBtn?.getAttribute('aria-pressed') === 'true',
      next,
      state.soundEnabled
    );
    announceToScreenReader(`Larger text ${next ? 'enabled' : 'disabled'}.`);
  });

  resetBtn?.addEventListener('click', () => {
    onResetProgress();
    announceToScreenReader('Learning progress has been reset.');
  });

  return {
    sync({ quality, reducedMotion, largeText, language, themeMode, soundEnabled }) {
      renderThemeOptions(themeMode, language);
      renderQualityOptions(quality);
      renderLanguageOptions(language);
      syncToggleButtons(reducedMotion, largeText, soundEnabled);
    },
  };
}
