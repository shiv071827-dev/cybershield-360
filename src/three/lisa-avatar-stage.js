/**
 * LISA Still-Portrait Real-Time Lip-Sync Stage
 * ---------------------------------------------------------------------------
 * Replaces the procedural 3D mesh with a high-craft still human portrait of
 * LISA (`lisa-avatar-closed.jpg`, `lisa-avatar-mid.jpg`, `lisa-avatar-open.jpg`)
 * composited with smooth, real-time lip-sync crossfading driven strictly by
 * genuine Web Audio output levels (Gemini Live) or SpeechSynthesis word
 * boundaries (Browser Voice Fallback).
 *
 * Keeps face, eyes, hair, headset, jacket, and background pixel-locked to the
 * still image while only the mouth opens and closes during speech.
 */

const BASE_URL = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

const AVATAR_SOURCES = {
  closed: `${BASE_URL}media/lisa-avatar-closed.jpg`,
  mid: `${BASE_URL}media/lisa-avatar-mid.jpg`,
  open: `${BASE_URL}media/lisa-avatar-open.jpg`,
};

export function createLisaAvatarStage({
  stageEl,
  fallbackEl,
  getReducedMotion = () => false,
} = {}) {
  let active = false;
  let phase = 'idle';
  let targetAudioLevel = 0;
  let smoothedAudio = 0;
  let rafId = null;
  let midImg = null;
  let openImg = null;
  let ringEl = null;

  const showFallback = (visible) => {
    if (!fallbackEl) return;
    if (visible) {
      fallbackEl.removeAttribute('hidden');
      fallbackEl.setAttribute('data-phase', phase);
    } else {
      fallbackEl.setAttribute('hidden', '');
    }
  };

  if (!stageEl || typeof document === 'undefined') {
    showFallback(true);
    return {
      start() {},
      pause() {},
      setPhase(nextPhase) {
        phase = nextPhase || 'idle';
        fallbackEl?.setAttribute('data-phase', phase);
      },
      setAudioLevel(level) {
        targetAudioLevel = Math.min(1, Math.max(0, Number(level) || 0));
      },
      getMouthWeights() {
        return computeMouthWeights(phase, targetAudioLevel);
      },
      resize() {},
      dispose() {},
    };
  }

  stageEl.replaceChildren();

  const frame = document.createElement('div');
  frame.className = 'lisa-portrait-frame';

  ringEl = document.createElement('div');
  ringEl.className = 'lisa-portrait-halo';
  ringEl.setAttribute('aria-hidden', 'true');

  const baseImg = document.createElement('img');
  baseImg.className = 'lisa-portrait__img lisa-portrait__img--base';
  baseImg.src = AVATAR_SOURCES.closed;
  baseImg.alt = 'LISA, CYBERSHIELD 360 human cyber-safety companion';
  baseImg.decoding = 'async';

  midImg = document.createElement('img');
  midImg.className = 'lisa-portrait__img lisa-portrait__img--mouth lisa-portrait__img--mid';
  midImg.src = AVATAR_SOURCES.mid;
  midImg.alt = '';
  midImg.setAttribute('aria-hidden', 'true');
  midImg.decoding = 'async';

  openImg = document.createElement('img');
  openImg.className = 'lisa-portrait__img lisa-portrait__img--mouth lisa-portrait__img--open';
  openImg.src = AVATAR_SOURCES.open;
  openImg.alt = '';
  openImg.setAttribute('aria-hidden', 'true');
  openImg.decoding = 'async';

  baseImg.addEventListener('error', () => {
    stageEl.hidden = true;
    showFallback(true);
  });

  frame.append(ringEl, baseImg, midImg, openImg);
  stageEl.append(frame);
  stageEl.hidden = false;
  showFallback(false);

  function applyVisuals(level) {
    const weights = computeMouthWeights(phase, level);
    if (midImg) midImg.style.opacity = String(weights.midOpacity);
    if (openImg) openImg.style.opacity = String(weights.openOpacity);
    stageEl.setAttribute('data-phase', phase);

    const haloBoost =
      phase === 'speaking' || phase === 'listening' ? 1 + level * 0.08 : 1;
    if (ringEl) {
      ringEl.style.transform = getReducedMotion() ? 'scale(1)' : `scale(${haloBoost.toFixed(3)})`;
    }
  }

  function tick() {
    if (!active) {
      rafId = null;
      return;
    }

    const desired = phase === 'speaking' || phase === 'listening' ? targetAudioLevel : 0;
    const rate = desired > smoothedAudio ? 0.48 : 0.24;
    smoothedAudio += (desired - smoothedAudio) * rate;
    if (desired === 0 && smoothedAudio < 0.005) {
      smoothedAudio = 0;
    }

    applyVisuals(smoothedAudio);

    if (active && (smoothedAudio > 0 || phase === 'speaking' || phase === 'listening')) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function ensureLoopRunning() {
    if (active && rafId === null && typeof window !== 'undefined') {
      rafId = window.requestAnimationFrame(tick);
    }
  }

  return {
    start() {
      active = true;
      applyVisuals(0);
      ensureLoopRunning();
    },
    pause() {
      active = false;
      targetAudioLevel = 0;
      smoothedAudio = 0;
      applyVisuals(0);
      if (rafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    setPhase(nextPhase) {
      phase = nextPhase || 'idle';
      fallbackEl?.setAttribute('data-phase', phase);
      if (phase !== 'speaking' && phase !== 'listening') {
        targetAudioLevel = 0;
        smoothedAudio = 0;
        applyVisuals(0);
      } else {
        ensureLoopRunning();
      }
    },
    setAudioLevel(level) {
      targetAudioLevel = Math.min(1, Math.max(0, Number(level) || 0));
      if (getReducedMotion()) {
        // Under reduced motion, step gently without continuous RAF flicker
        applyVisuals(targetAudioLevel);
      } else {
        ensureLoopRunning();
      }
    },
    getMouthWeights() {
      return computeMouthWeights(phase, smoothedAudio);
    },
    resize() {},
    dispose() {
      this.pause();
    },
  };
}

export function computeMouthWeights(phase, audioLevel = 0) {
  if (phase !== 'speaking') {
    return { midOpacity: 0, openOpacity: 0 };
  }
  const v = Math.min(1, Math.max(0, Number(audioLevel) || 0) * 1.9);
  if (v < 0.06) {
    return { midOpacity: 0, openOpacity: 0 };
  }
  const midOpacity = Math.min(1, Math.max(0, 1 - Math.abs(v - 0.34) * 2.1));
  const openOpacity = Math.min(1, Math.max(0, (v - 0.32) / 0.56));
  return {
    midOpacity: Number(midOpacity.toFixed(3)),
    openOpacity: Number(openOpacity.toFixed(3)),
  };
}
