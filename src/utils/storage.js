/**
 * LocalStorage Persistence Utility
 * ---------------------------------------------------------------------------
 * Persists completed chapters, Scam Lab answers, audience mode, theme mode
 * (light / dark), sound toggle, graphics quality, reduced motion, text scale,
 * and language preference.
 */

const STORAGE_KEY = 'cybershield360_v2';

const DEFAULT_STATE = {
  completedChapters: [],
  labAnswers: {},
  audienceMode: 'student', // 'junior' | 'student' | 'senior'
  themeMode: 'light', // 'light' | 'dark'
  soundEnabled: false, // Muted by default per browser autoplay & a11y best practices
  quality: null,
  reducedMotion: false,
  largeText: false,
  language: 'en',
};

export function loadProgressState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
      labAnswers: parsed.labAnswers && typeof parsed.labAnswers === 'object' ? parsed.labAnswers : {},
      audienceMode: ['junior', 'student', 'senior'].includes(parsed.audienceMode)
        ? parsed.audienceMode
        : 'student',
      themeMode: parsed.themeMode === 'dark' ? 'dark' : 'light',
      soundEnabled: Boolean(parsed.soundEnabled),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveProgressState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Graceful no-op when storage is blocked
  }
}

export function resetProgressState() {
  const fresh = { ...DEFAULT_STATE };
  saveProgressState(fresh);
  return fresh;
}
