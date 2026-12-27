import './styles/base.css';
import './styles/themes.css';
import './styles/layout.css';
import './styles/responsive.css';
import './styles/motion.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { CHAPTERS } from './data/chapters.js';
import {
  loadProgressState,
  saveProgressState,
  resetProgressState,
} from './utils/storage.js';
import { createProgressSyncController } from './utils/progress-sync.js';
import {
  detectRecommendedQuality,
  isWebGLAvailable,
} from './utils/performance.js';
import {
  getSystemReducedMotion,
  watchSystemReducedMotion,
  applyAccessibilityAttributes,
} from './utils/accessibility.js';
import { soundEngine } from './utils/soundEngine.js';
import { SceneManager } from './three/scene-manager.js';
import { SECTION_WAYPOINTS } from './three/camera-controller.js';
import { initNavigation } from './components/navigation.js';
import { initMediaController } from './components/media-controller.js';
import { initProgressIndicator } from './components/progress-indicator.js';
import { initChapterContent } from './components/chapter-content.js';
import { initScamLab } from './components/scam-lab.js';
import { initAccessibilityControls } from './components/accessibility-controls.js';
import { initUiSoundControls } from './components/ui-sound-controls.js';
import { initAuthModal } from './components/auth-modal.js';
import { initLisaVoiceAgent } from './voice-agent/lisa-studio.js';
import { resetLisaMemory, saveLisaMemory } from './voice-agent/lisaMemory.js';

gsap.registerPlugin(ScrollTrigger);

function bootstrap() {
  let state = loadProgressState();

  const savedTheme = localStorage.getItem('cs_theme') || state.themeMode || 'light';
  const initialTheme = savedTheme === 'dark' ? 'dark' : 'light';
  state.themeMode = initialTheme;
  document.documentElement.setAttribute('data-theme', initialTheme);
  document.documentElement.setAttribute('data-mode', state.audienceMode || 'student');
  document.documentElement.setAttribute('data-theme-mode', initialTheme);
  initUiSoundControls();

  let effectiveQuality = state.quality || detectRecommendedQuality();
  let effectiveReducedMotion = Boolean(state.reducedMotion);

  applyAccessibilityAttributes({
    reducedMotion: effectiveReducedMotion,
    largeText: state.largeText,
    language: state.language,
    themeMode: state.themeMode,
  });

  // 1. Initialize Continuous 3D World (with graceful WebGL fallback)
  const canvas = document.getElementById('world-canvas');
  const fallbackEl = document.getElementById('webgl-fallback');
  let sceneManager = null;

  if (canvas && isWebGLAvailable()) {
    try {
      sceneManager = new SceneManager(canvas, {
        quality: effectiveQuality,
        reducedMotion: effectiveReducedMotion,
      });
      sceneManager.start();
    } catch {
      fallbackEl?.removeAttribute('hidden');
    }
  } else {
    fallbackEl?.removeAttribute('hidden');
  }

  // 2. Initialize UI & Media Controllers
  const nav = initNavigation({
    getReducedMotion: () => effectiveReducedMotion,
  });

  const progressRail = initProgressIndicator({
    getReducedMotion: () => effectiveReducedMotion,
  });
  progressRail.syncCompletedChapters(state.completedChapters);

  let mediaController = null;
  let authModal = null;
  let lisaChat = null;

  const progressSync = createProgressSyncController({
    onStatusChange(syncInfo) {
      authModal?.setSyncState(syncInfo);
    },
  });

  const chapterUI = initChapterContent({
    state,
    getReducedMotion: () => effectiveReducedMotion,
    onAudienceModeChange(nextMode) {
      state.audienceMode = nextMode;
      document.documentElement.setAttribute('data-mode', nextMode);
      saveProgressState(state);
      progressSync.syncPreferences(state);
      chapterUI.rerenderForMode();
      mediaController?.refresh();
      observeRevealTargets();
      lisaChat?.syncContext();
      ScrollTrigger.refresh();
    },
    onToggleChapterComplete(chapterId) {
      const exists = state.completedChapters.includes(chapterId);
      state.completedChapters = exists
        ? state.completedChapters.filter((id) => id !== chapterId)
        : [...state.completedChapters, chapterId];
      saveProgressState(state);
      saveLisaMemory({ completedChapters: state.completedChapters });
      lisaChat?.syncContext();
      progressSync.syncProgress(state);
      progressRail.syncCompletedChapters(state.completedChapters);
      if (!exists) soundEngine.alertPop();
      else soundEngine.click();
      return !exists;
    },
    onExplainChapterWithLisa(chapterInfo) {
      lisaChat?.explainChapter(chapterInfo);
    },
  });

  mediaController = initMediaController({
    getReducedMotion: () => effectiveReducedMotion,
    getSoundEnabled: () => state.soundEnabled,
  });

  const scamLab = initScamLab({
    state,
    onAnswerSaved(scenarioId, verdict) {
      const nextAnswers = { ...state.labAnswers };
      if (!verdict) {
        delete nextAnswers[scenarioId];
      } else {
        nextAnswers[scenarioId] = verdict;
      }
      state.labAnswers = nextAnswers;
      saveProgressState(state);
      progressSync.syncProgress(state);
    },
    onDiagnosticStateChange(diagnosticState) {
      sceneManager?.setScamLabDiagnosticState(diagnosticState);
    },
  });

  const a11yControls = initAccessibilityControls({
    state,
    effectiveQuality,
    effectiveReducedMotion,
    onThemeModeChange(nextTheme) {
      state.themeMode = nextTheme;
      const theme = nextTheme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('data-theme-mode', theme);
      localStorage.setItem('cs_theme', theme);
      saveProgressState(state);
      progressSync.syncPreferences(state);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
    },
    onQualityChange(nextQuality) {
      effectiveQuality = nextQuality;
      state.quality = nextQuality;
      saveProgressState(state);
      progressSync.syncPreferences(state);
      sceneManager?.setQuality(nextQuality);
    },
    onReducedMotionChange(nextReduced) {
      effectiveReducedMotion = nextReduced;
      state.reducedMotion = nextReduced;
      saveProgressState(state);
      progressSync.syncPreferences(state);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
      sceneManager?.setReducedMotion(effectiveReducedMotion);
      mediaController.syncAll();
    },
    onLargeTextChange(nextLarge) {
      state.largeText = nextLarge;
      saveProgressState(state);
      progressSync.syncPreferences(state);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
      ScrollTrigger.refresh();
    },
    onLanguageChange(nextLang) {
      state.language = nextLang;
      saveProgressState(state);
      progressSync.syncPreferences(state);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
      nav.updateLanguage(nextLang);
      chapterUI.syncLanguage();
      mediaController?.refresh();
      observeRevealTargets();
      scamLab?.rerender();
      authModal?.syncLanguage();
      lisaChat?.syncContext();
      ScrollTrigger.refresh();
    },
    onResetProgress() {
      Object.assign(state, resetProgressState());
      effectiveQuality = detectRecommendedQuality();
      effectiveReducedMotion = Boolean(state.reducedMotion);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
      sceneManager?.setQuality(effectiveQuality);
      sceneManager?.setReducedMotion(effectiveReducedMotion);
      mediaController.syncAll();
      progressRail.syncCompletedChapters(state.completedChapters);
      nav.updateLanguage(state.language);
      chapterUI.rerenderForMode();
      chapterUI.syncLanguage();
      mediaController.refresh();
      observeRevealTargets();
      scamLab?.rerender();
      a11yControls.sync({
        quality: effectiveQuality,
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
        soundEnabled: state.soundEnabled,
      });
      authModal?.syncLanguage();
      lisaChat?.syncContext();
      ScrollTrigger.refresh();
      progressSync.syncReset(state);
    },
    onResetLisaMemory() {
      resetLisaMemory();
      lisaChat?.syncContext();
    },
  });

  function applyCloudMergedState(mergedState) {
    Object.assign(state, mergedState);
    saveProgressState(state);

    effectiveQuality = state.quality || detectRecommendedQuality();
    effectiveReducedMotion = Boolean(state.reducedMotion);

    applyAccessibilityAttributes({
      reducedMotion: effectiveReducedMotion,
      largeText: state.largeText,
      language: state.language,
      themeMode: state.themeMode,
    });

    sceneManager?.setQuality(effectiveQuality);
    sceneManager?.setReducedMotion(effectiveReducedMotion);
    mediaController?.syncAll();
    progressRail.syncCompletedChapters(state.completedChapters);
    nav.updateLanguage(state.language);
    chapterUI.rerenderForMode();
    chapterUI.syncLanguage();
    mediaController?.refresh();
    observeRevealTargets();
    scamLab?.rerender();
    a11yControls.sync({
      quality: effectiveQuality,
      reducedMotion: effectiveReducedMotion,
      largeText: state.largeText,
      language: state.language,
      themeMode: state.themeMode,
      soundEnabled: state.soundEnabled,
    });
    authModal?.syncLanguage();
    lisaChat?.syncContext();
    ScrollTrigger.refresh();
  }

  lisaChat = initLisaVoiceAgent({
    getAudienceMode: () => state.audienceMode,
    getLanguage: () => state.language,
    onAudienceModeChange(nextMode) {
      if (nextMode === state.audienceMode) return;
      state.audienceMode = nextMode;
      document.documentElement.setAttribute('data-mode', nextMode);
      saveProgressState(state);
      progressSync.syncPreferences(state);
      chapterUI.rerenderForMode();
      mediaController?.refresh();
      observeRevealTargets();
      ScrollTrigger.refresh();
    },
    onLanguageChange(nextLang) {
      if (nextLang !== 'en' && nextLang !== 'kn') return;
      if (nextLang === state.language) return;
      state.language = nextLang;
      saveProgressState(state);
      progressSync.syncPreferences(state);
      applyAccessibilityAttributes({
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
      });
      nav.updateLanguage(nextLang);
      chapterUI.syncLanguage();
      mediaController?.refresh();
      observeRevealTargets();
      scamLab?.rerender();
      a11yControls.sync({
        quality: effectiveQuality,
        reducedMotion: effectiveReducedMotion,
        largeText: state.largeText,
        language: state.language,
        themeMode: state.themeMode,
        soundEnabled: state.soundEnabled,
      });
      authModal?.syncLanguage();
      ScrollTrigger.refresh();
    },
    onOpenChange(isOpen) {
      if (isOpen) {
        sceneManager?.pause();
      } else {
        sceneManager?.resume();
      }
    },
  });

  authModal = initAuthModal({
    getLanguage: () => state.language,
    onRetrySync() {
      progressSync.retryPending();
    },
    async onAuthStateChanged({ user }) {
      if (user) {
        const result = await progressSync.handleSignIn(
          user,
          {
            ...state,
            completedChapters: [...state.completedChapters],
            labAnswers: { ...state.labAnswers },
          },
          () => state
        );
        if (result?.updatedFromCloud && result.state) {
          applyCloudMergedState(result.state);
        }
      } else {
        progressSync.handleSignOut();
      }
    },
  });

  watchSystemReducedMotion((matches) => {
    if (state.reducedMotion !== null) return;
    effectiveReducedMotion = matches;
    applyAccessibilityAttributes({
      reducedMotion: effectiveReducedMotion,
      largeText: state.largeText,
      language: state.language,
      themeMode: state.themeMode,
    });
    sceneManager?.setReducedMotion(effectiveReducedMotion);
    mediaController.syncAll();
  });

  // 3. Scroll-Linked Continuous 3D Camera & Adaptive Light/Dark Header
  const siteHeader = document.getElementById('site-header');
  const mainEl = document.getElementById('main-content');

  function getSections() {
    return Array.from(document.querySelectorAll('[data-section]'));
  }

  function getAnchoredProgress(scrollY) {
    const sections = getSections();
    if (sections.length < 2) return 0;
    const anchors = sections.map((sec) => {
      const id = sec.getAttribute('data-section');
      return {
        y: sec.offsetTop,
        t: SECTION_WAYPOINTS[id] ?? 0,
      };
    });

    if (scrollY <= anchors[0].y) return anchors[0].t;
    const last = anchors[anchors.length - 1];
    if (scrollY >= last.y) return last.t;

    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (scrollY >= a.y && scrollY <= b.y) {
        const span = Math.max(1, b.y - a.y);
        const alpha = (scrollY - a.y) / span;
        return a.t + (b.t - a.t) * alpha;
      }
    }
    return 0;
  }

  if (mainEl) {
    const syncFromScroll = () => {
      const anchoredT = getAnchoredProgress(window.scrollY);
      sceneManager?.setScrollProgress(anchoredT);
    };

    ScrollTrigger.create({
      trigger: mainEl,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: syncFromScroll,
      onRefresh: syncFromScroll,
    });

    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => {
        ScrollTrigger.refresh();
        syncFromScroll();
      });
      ro.observe(mainEl);
    }
  }

  // Active Section Tracking & Adaptive Header Contrast (switches right at the fixed 76px header line)
  getSections().forEach((sec) => {
    const id = sec.getAttribute('data-section');
    const theme = sec.getAttribute('data-theme');
    const activate = () => {
      document.body.dataset.activeSection = id;
      nav.setActiveSection(id);
      progressRail.setActiveSection(id);
      if (siteHeader) {
        siteHeader.classList.toggle('is-light', theme === 'light');
      }
    };
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 76px',
      end: 'bottom 76px',
      onEnter: activate,
      onEnterBack: activate,
    });
  });

  function observeRevealTargets() {
    const revealTargets = Array.from(document.querySelectorAll('.reveal-target'));
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      revealTargets.forEach((el) => io.observe(el));
    } else {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
    }
  }

  observeRevealTargets();
  nav.updateLanguage(state.language);
  document.documentElement.dataset.topicsConfigured = String(CHAPTERS.length);
}

bootstrap();

