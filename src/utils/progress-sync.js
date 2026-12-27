import { supabase, isSupabaseConfigured } from './supabase.js';

/**
 * Supabase Cloud Progress & Preferences Synchronization
 * ---------------------------------------------------------------------------
 * Synchronizes `public.learning_progress` and `public.user_preferences` for
 * authenticated users while preserving `localStorage` as the immediate local
 * persistence layer and keeping Guest Mode completely local-only.
 */

const VALID_AUDIENCE_MODES = ['junior', 'student', 'senior'];
const VALID_THEME_MODES = ['light', 'dark'];
const VALID_QUALITIES = ['high', 'balanced', 'low'];
const VALID_LANGUAGES = ['en', 'kn'];
const DEBOUNCE_MS = 350;

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function uniqueStrings(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item === 'string' && item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeLabAnswers(raw) {
  if (!isPlainObject(raw)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k === 'string' && k && typeof v === 'string' && v) {
      clean[k] = v;
    }
  }
  return clean;
}

function areStringArraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areRecordsEqual(a, b) {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

export function mergeLearningProgress(localState, cloudProgress) {
  const localChapters = uniqueStrings(localState?.completedChapters);
  const cloudChapters = uniqueStrings(cloudProgress?.completed_chapters);
  const mergedChapters = uniqueStrings([...cloudChapters, ...localChapters]);

  const localLab = sanitizeLabAnswers(localState?.labAnswers);
  const cloudLab = sanitizeLabAnswers(cloudProgress?.lab_answers);
  // Prefer current local answers when the same scenario exists in both
  const mergedLab = { ...cloudLab, ...localLab };

  const needsCloudUpload =
    !cloudProgress ||
    !areStringArraysEqual(mergedChapters, cloudChapters) ||
    !areRecordsEqual(mergedLab, cloudLab);

  return {
    completedChapters: mergedChapters,
    labAnswers: mergedLab,
    needsCloudUpload,
  };
}

export function resolvePreferences(localState, cloudPrefs) {
  if (!cloudPrefs) {
    return {
      audienceMode: VALID_AUDIENCE_MODES.includes(localState?.audienceMode)
        ? localState.audienceMode
        : 'student',
      themeMode: VALID_THEME_MODES.includes(localState?.themeMode)
        ? localState.themeMode
        : 'light',
      soundEnabled: Boolean(localState?.soundEnabled),
      quality: VALID_QUALITIES.includes(localState?.quality) ? localState.quality : null,
      reducedMotion: Boolean(localState?.reducedMotion),
      largeText: Boolean(localState?.largeText),
      language: VALID_LANGUAGES.includes(localState?.language) ? localState.language : 'en',
      needsCloudUpload: true,
    };
  }

  return {
    audienceMode: VALID_AUDIENCE_MODES.includes(cloudPrefs.audience_mode)
      ? cloudPrefs.audience_mode
      : localState.audienceMode,
    themeMode: VALID_THEME_MODES.includes(cloudPrefs.theme_mode)
      ? cloudPrefs.theme_mode
      : localState.themeMode,
    soundEnabled:
      typeof cloudPrefs.sound_enabled === 'boolean'
        ? cloudPrefs.sound_enabled
        : Boolean(localState.soundEnabled),
    quality: VALID_QUALITIES.includes(cloudPrefs.quality) ? cloudPrefs.quality : null,
    reducedMotion:
      typeof cloudPrefs.reduced_motion === 'boolean'
        ? cloudPrefs.reduced_motion
        : Boolean(localState.reducedMotion),
    largeText:
      typeof cloudPrefs.large_text === 'boolean'
        ? cloudPrefs.large_text
        : Boolean(localState.largeText),
    language: VALID_LANGUAGES.includes(cloudPrefs.language)
      ? cloudPrefs.language
      : localState.language,
    needsCloudUpload: false,
  };
}

function buildProgressPayload(userId, state) {
  return {
    user_id: userId,
    completed_chapters: uniqueStrings(state?.completedChapters),
    lab_answers: sanitizeLabAnswers(state?.labAnswers),
    updated_at: new Date().toISOString(),
  };
}

function buildPreferencesPayload(userId, state) {
  return {
    user_id: userId,
    audience_mode: VALID_AUDIENCE_MODES.includes(state?.audienceMode)
      ? state.audienceMode
      : 'student',
    theme_mode: VALID_THEME_MODES.includes(state?.themeMode) ? state.themeMode : 'light',
    sound_enabled: Boolean(state?.soundEnabled),
    quality: VALID_QUALITIES.includes(state?.quality) ? state.quality : null,
    reduced_motion: Boolean(state?.reducedMotion),
    large_text: Boolean(state?.largeText),
    language: VALID_LANGUAGES.includes(state?.language) ? state.language : 'en',
    updated_at: new Date().toISOString(),
  };
}

export function createProgressSyncController({ onStatusChange } = {}) {
  let activeUserId = null;
  let syncStatus = 'guest'; // 'guest' | 'syncing' | 'synced' | 'offline'
  let lastError = null;
  let lastSyncedAt = null;

  let progressTimer = null;
  let prefsTimer = null;
  let latestProgressSnapshot = null;
  let latestPrefsSnapshot = null;

  let pendingProgressWrite = false;
  let pendingPrefsWrite = false;
  let isFlushing = false;
  let sessionGeneration = 0;

  function emitStatus(nextStatus, error = null) {
    syncStatus = nextStatus;
    lastError = error;
    if (nextStatus === 'synced') {
      lastSyncedAt = new Date().toISOString();
    }
    if (typeof onStatusChange === 'function') {
      onStatusChange({
        status: syncStatus,
        userId: activeUserId,
        error: lastError,
        lastSyncedAt,
      });
    }
  }

  function clearPendingTimers() {
    if (progressTimer !== null) {
      window.clearTimeout(progressTimer);
      progressTimer = null;
    }
    if (prefsTimer !== null) {
      window.clearTimeout(prefsTimer);
      prefsTimer = null;
    }
  }

  async function upsertProgress(userId, state) {
    const payload = buildProgressPayload(userId, state);
    const { error } = await supabase
      .from('learning_progress')
      .upsert(payload, { onConflict: 'user_id' });
    return { error };
  }

  async function upsertPreferences(userId, state) {
    const payload = buildPreferencesPayload(userId, state);
    const { error } = await supabase
      .from('user_preferences')
      .upsert(payload, { onConflict: 'user_id' });
    return { error };
  }

  async function flushWrites() {
    if (isFlushing || !activeUserId || !isSupabaseConfigured || !supabase) {
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      emitStatus('offline', 'Browser is offline');
      return;
    }

    isFlushing = true;
    const targetUserId = activeUserId;
    const genAtStart = sessionGeneration;

    try {
      while (
        (pendingProgressWrite || pendingPrefsWrite) &&
        activeUserId === targetUserId &&
        genAtStart === sessionGeneration
      ) {
        emitStatus('syncing');

        const writeProgress = pendingProgressWrite;
        const writePrefs = pendingPrefsWrite;
        const progressState = latestProgressSnapshot;
        const prefsState = latestPrefsSnapshot;

        // Clear flags before await so edits made mid-flight re-queue another iteration
        pendingProgressWrite = false;
        pendingPrefsWrite = false;

        if (writeProgress && progressState) {
          const { error } = await upsertProgress(targetUserId, progressState);
          if (error) {
            pendingProgressWrite = true;
            throw error;
          }
        }

        if (writePrefs && prefsState) {
          const { error } = await upsertPreferences(targetUserId, prefsState);
          if (error) {
            pendingPrefsWrite = true;
            throw error;
          }
        }
      }

      if (activeUserId === targetUserId && genAtStart === sessionGeneration) {
        emitStatus('synced');
      }
    } catch (err) {
      if (activeUserId === targetUserId && genAtStart === sessionGeneration) {
        emitStatus('offline', err?.message || 'Sync failed');
      }
    } finally {
      isFlushing = false;
    }
  }

  async function handleSignIn(user, localState, getLatestLocalState) {
    clearPendingTimers();
    sessionGeneration += 1;
    const gen = sessionGeneration;

    if (!user?.id) {
      handleSignOut();
      return { state: localState, updatedFromCloud: false, error: null };
    }

    activeUserId = user.id;

    if (!isSupabaseConfigured || !supabase) {
      emitStatus('offline', 'Supabase is not configured');
      return { state: localState, updatedFromCloud: false, error: null };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      emitStatus('offline', 'Browser is offline');
      return { state: localState, updatedFromCloud: false, error: null };
    }

    emitStatus('syncing');

    try {
      const [progressRes, prefsRes] = await Promise.all([
        supabase
          .from('learning_progress')
          .select('user_id, completed_chapters, lab_answers, updated_at')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('user_preferences')
          .select(
            'user_id, audience_mode, theme_mode, sound_enabled, quality, reduced_motion, large_text, language, updated_at'
          )
          .eq('user_id', user.id)
          .maybeSingle(),
      ]);

      // Abort safely if user signed out or changed accounts while request was in flight
      if (gen !== sessionGeneration || activeUserId !== user.id) {
        return { state: localState, updatedFromCloud: false, error: null };
      }

      if (progressRes.error || prefsRes.error) {
        const err = progressRes.error || prefsRes.error;
        emitStatus('offline', err.message || 'Failed to read cloud records');
        return { state: localState, updatedFromCloud: false, error: err };
      }

      const latestLocal =
        typeof getLatestLocalState === 'function' ? getLatestLocalState() : localState;
      const mergedProgress = mergeLearningProgress(latestLocal, progressRes.data);
      const resolvedPrefs = resolvePreferences(latestLocal, prefsRes.data);

      const mergedState = {
        ...latestLocal,
        completedChapters: mergedProgress.completedChapters,
        labAnswers: mergedProgress.labAnswers,
        audienceMode: resolvedPrefs.audienceMode,
        themeMode: resolvedPrefs.themeMode,
        soundEnabled: resolvedPrefs.soundEnabled,
        quality: resolvedPrefs.quality,
        reducedMotion: resolvedPrefs.reducedMotion,
        largeText: resolvedPrefs.largeText,
        language: resolvedPrefs.language,
      };

      if (mergedProgress.needsCloudUpload) {
        const { error: upProgErr } = await upsertProgress(user.id, mergedState);
        if (upProgErr) {
          latestProgressSnapshot = mergedState;
          pendingProgressWrite = true;
          emitStatus('offline', upProgErr.message || 'Failed to upload merged progress');
          return { state: mergedState, updatedFromCloud: true, error: upProgErr };
        }
      }

      if (resolvedPrefs.needsCloudUpload) {
        const { error: upPrefsErr } = await upsertPreferences(user.id, mergedState);
        if (upPrefsErr) {
          latestPrefsSnapshot = mergedState;
          pendingPrefsWrite = true;
          emitStatus('offline', upPrefsErr.message || 'Failed to upload initial preferences');
          return { state: mergedState, updatedFromCloud: true, error: upPrefsErr };
        }
      }

      if (gen !== sessionGeneration || activeUserId !== user.id) {
        return { state: localState, updatedFromCloud: false, error: null };
      }

      emitStatus('synced');
      return { state: mergedState, updatedFromCloud: true, error: null };
    } catch (err) {
      if (gen === sessionGeneration && activeUserId === user.id) {
        emitStatus('offline', err?.message || 'Unable to sync with cloud');
      }
      return { state: localState, updatedFromCloud: false, error: err };
    }
  }

  function handleSignOut() {
    clearPendingTimers();
    sessionGeneration += 1;
    activeUserId = null;
    latestProgressSnapshot = null;
    latestPrefsSnapshot = null;
    pendingProgressWrite = false;
    pendingPrefsWrite = false;
    emitStatus('guest');
  }

  function syncProgress(state) {
    if (!activeUserId) return;
    latestProgressSnapshot = {
      completedChapters: uniqueStrings(state?.completedChapters),
      labAnswers: sanitizeLabAnswers(state?.labAnswers),
    };
    pendingProgressWrite = true;

    if (progressTimer !== null) {
      window.clearTimeout(progressTimer);
    }
    emitStatus('syncing');
    progressTimer = window.setTimeout(() => {
      progressTimer = null;
      flushWrites();
    }, DEBOUNCE_MS);
  }

  function syncPreferences(state) {
    if (!activeUserId) return;
    latestPrefsSnapshot = {
      audienceMode: state?.audienceMode,
      themeMode: state?.themeMode,
      soundEnabled: state?.soundEnabled,
      quality: state?.quality,
      reducedMotion: state?.reducedMotion,
      largeText: state?.largeText,
      language: state?.language,
    };
    pendingPrefsWrite = true;

    if (prefsTimer !== null) {
      window.clearTimeout(prefsTimer);
    }
    emitStatus('syncing');
    prefsTimer = window.setTimeout(() => {
      prefsTimer = null;
      flushWrites();
    }, DEBOUNCE_MS);
  }

  function syncReset(freshState) {
    if (!activeUserId) return;
    clearPendingTimers();
    latestProgressSnapshot = {
      completedChapters: uniqueStrings(freshState?.completedChapters),
      labAnswers: sanitizeLabAnswers(freshState?.labAnswers),
    };
    latestPrefsSnapshot = {
      audienceMode: freshState?.audienceMode,
      themeMode: freshState?.themeMode,
      soundEnabled: freshState?.soundEnabled,
      quality: freshState?.quality,
      reducedMotion: freshState?.reducedMotion,
      largeText: freshState?.largeText,
      language: freshState?.language,
    };
    pendingProgressWrite = true;
    pendingPrefsWrite = true;
    flushWrites();
  }

  function retryPending() {
    if (!activeUserId) return;
    if (pendingProgressWrite || pendingPrefsWrite || syncStatus === 'offline') {
      flushWrites();
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', retryPending);
    window.addEventListener('offline', () => {
      if (activeUserId) {
        emitStatus('offline', 'Browser is offline');
      }
    });
  }

  return {
    handleSignIn,
    handleSignOut,
    syncProgress,
    syncPreferences,
    syncReset,
    retryPending,
    getStatus: () => ({ status: syncStatus, userId: activeUserId, error: lastError, lastSyncedAt }),
  };
}
