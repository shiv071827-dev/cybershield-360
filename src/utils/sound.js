/**
 * Section & Scam Lab Audio Engine (Web Audio API + MP3 Buffer Decoding)
 * ---------------------------------------------------------------------------
 * Pre-fetches and decodes the user's three uploaded MP3 files so that once
 * the user clicks "Sound On" (unlocking AudioContext), every section switch
 * during scrolling and every Scam Lab verdict plays reliably with zero delay:
 *   - cybershield : /media/audio-cybershield.mp3  (8s  — Hero, Sanctuary, SAFE)
 *   - digitalData : /media/audio-digital-data.mp3 (5s  — Explore, Phishing, SUSPICIOUS)
 *   - alarm       : /media/audio-alarm.mp3       (12s — Alert chapters, FRAUDULENT)
 */

const BASE_URL = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const AUDIO_TRACKS = {
  cybershield: `${BASE_URL}media/audio-cybershield.mp3`,
  digitalData: `${BASE_URL}media/audio-digital-data.mp3`,
  alarm: `${BASE_URL}media/audio-alarm.mp3`,
};

const SECTION_AUDIO_MAP = {
  hero: 'cybershield',
  explore: 'digitalData',
  'chapter-phishing': 'digitalData',
  'chapter-upi': 'alarm',
  'chapter-care': 'alarm',
  'chapter-job': 'digitalData',
  'chapter-otp': 'alarm',
  'chapter-impersonation': 'digitalData',
  'chapter-investment': 'alarm',
  'chapter-ai': 'digitalData',
  'scam-lab': 'digitalData',
  'safety-guide': 'cybershield',
  surakshanet: 'cybershield',
  community: 'cybershield',
  'safety-promise': 'cybershield',
};

const VERDICT_AUDIO_MAP = {
  safe: 'cybershield',
  suspicious: 'digitalData',
  fraudulent: 'alarm',
};

let soundEnabled = false;
let currentSectionId = 'hero';
let currentBgTrackKey = null;

let audioCtx = null;
let bgSource = null;
let bgGain = null;
let cueSource = null;
let cueGain = null;
let duckRestoreTimer = null;

const rawBufferCache = new Map();
const decodedBufferCache = new Map();
const fallbackAudioEls = new Map();

function getTrackVolume(trackKey, isCue = false) {
  if (trackKey === 'alarm') {
    return isCue ? 0.85 : 0.42;
  }
  if (trackKey === 'digitalData') {
    return isCue ? 0.92 : 0.52;
  }
  return isCue ? 0.95 : 0.72;
}

function ensureAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

async function fetchRawAudio(trackKey) {
  if (rawBufferCache.has(trackKey)) {
    return rawBufferCache.get(trackKey);
  }
  const src = AUDIO_TRACKS[trackKey];
  if (!src) return null;
  const promise = fetch(src)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .catch(() => null);
  rawBufferCache.set(trackKey, promise);
  return promise;
}

async function getDecodedBuffer(trackKey) {
  if (decodedBufferCache.has(trackKey)) {
    return decodedBufferCache.get(trackKey);
  }
  const ctx = ensureAudioContext();
  if (!ctx) return null;
  const raw = await fetchRawAudio(trackKey);
  if (!raw) return null;
  try {
    // Copy buffer so decodeAudioData never detaches cached ArrayBuffer
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    decodedBufferCache.set(trackKey, decoded);
    return decoded;
  } catch {
    return null;
  }
}

// Preload all 3 MP3 payloads quietly in the background
if (typeof window !== 'undefined') {
  Object.keys(AUDIO_TRACKS).forEach((k) => {
    fetchRawAudio(k);
  });
}

function getFallbackAudio(trackKey) {
  if (fallbackAudioEls.has(trackKey)) {
    return fallbackAudioEls.get(trackKey);
  }
  const el = new Audio(AUDIO_TRACKS[trackKey]);
  el.preload = 'auto';
  fallbackAudioEls.set(trackKey, el);
  return el;
}

function stopFallbackAudios() {
  fallbackAudioEls.forEach((el) => {
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // Ignore
    }
  });
}

function stopBgNode() {
  if (bgSource) {
    try {
      bgSource.stop();
      bgSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    bgSource = null;
  }
  if (bgGain) {
    try {
      bgGain.disconnect();
    } catch {
      // Ignore
    }
    bgGain = null;
  }
}

function stopCueNode() {
  if (cueSource) {
    try {
      cueSource.stop();
      cueSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    cueSource = null;
  }
  if (cueGain) {
    try {
      cueGain.disconnect();
    } catch {
      // Ignore
    }
    cueGain = null;
  }
}

async function playBackgroundForSection(sectionId) {
  if (!soundEnabled) return;
  const trackKey = SECTION_AUDIO_MAP[sectionId] || 'cybershield';
  if (bgSource && currentBgTrackKey === trackKey) return;

  currentBgTrackKey = trackKey;
  const ctx = ensureAudioContext();

  if (ctx) {
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const buffer = await getDecodedBuffer(trackKey);
    if (!soundEnabled || currentBgTrackKey !== trackKey) return;

    if (buffer) {
      stopBgNode();
      stopFallbackAudios();
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(getTrackVolume(trackKey, false), ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      bgSource = source;
      bgGain = gain;
      document.documentElement.dataset.audioState = `playing:${ctx.state}`;
      document.documentElement.dataset.audioTrack = trackKey;
      return;
    }
  }

  // Fallback to HTMLAudioElement if Web Audio decoding is unavailable
  stopFallbackAudios();
  const el = getFallbackAudio(trackKey);
  el.loop = true;
  el.volume = getTrackVolume(trackKey, false);
  el.play().catch(() => {});
}

export function setAmbientSoundEnabled(enabled) {
  soundEnabled = Boolean(enabled);
  if (!soundEnabled) {
    stopAmbientSound();
    return;
  }
  ensureAudioContext();
  playBackgroundForSection(currentSectionId);
}

export function setActiveAudioSection(sectionId) {
  if (!sectionId) return;
  currentSectionId = sectionId;
  if (soundEnabled) {
    playBackgroundForSection(sectionId);
  }
}

export function startAmbientSound() {
  setAmbientSoundEnabled(true);
}

export function stopAmbientSound() {
  if (duckRestoreTimer !== null) {
    window.clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  stopBgNode();
  stopCueNode();
  stopFallbackAudios();
  document.documentElement.dataset.audioState = 'stopped';
  delete document.documentElement.dataset.audioTrack;
  currentBgTrackKey = null;
}

/**
 * Plays one of the three uploaded MP3 files for Scam Lab verdicts
 * ('safe' -> audio-cybershield, 'suspicious' -> audio-digital-data,
 *  'fraudulent' -> audio-alarm).
 */
export async function playVerdictAudio(verdictId, enabled = soundEnabled) {
  if (!enabled) return;
  const trackKey = VERDICT_AUDIO_MAP[verdictId] || 'cybershield';
  const ctx = ensureAudioContext();

  if (duckRestoreTimer !== null) {
    window.clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }

  const restoreBg = () => {
    if (soundEnabled && bgGain && audioCtx && currentBgTrackKey) {
      bgGain.gain.setValueAtTime(getTrackVolume(currentBgTrackKey, false), audioCtx.currentTime);
    }
  };

  if (ctx) {
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    const buffer = await getDecodedBuffer(trackKey);
    if (!soundEnabled) return;

    if (buffer) {
      stopCueNode();
      if (bgGain) {
        bgGain.gain.setValueAtTime(0.1, ctx.currentTime);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = false;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(getTrackVolume(trackKey, true), ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.onended = restoreBg;
      source.start(0);
      cueSource = source;
      cueGain = gain;
      document.documentElement.dataset.audioState = `playing-cue:${ctx.state}`;
      document.documentElement.dataset.audioTrack = trackKey;
      duckRestoreTimer = window.setTimeout(restoreBg, Math.ceil(buffer.duration * 1000) + 250);
      return;
    }
  }

  // Fallback to HTMLAudioElement
  const el = getFallbackAudio(trackKey);
  el.loop = false;
  el.currentTime = 0;
  el.volume = getTrackVolume(trackKey, true);
  el.play().catch(() => {});
}

export function stopVerdictAudio() {
  if (duckRestoreTimer !== null) {
    window.clearTimeout(duckRestoreTimer);
    duckRestoreTimer = null;
  }
  stopCueNode();
  if (soundEnabled && bgGain && audioCtx && currentBgTrackKey) {
    bgGain.gain.setValueAtTime(getTrackVolume(currentBgTrackKey, false), audioCtx.currentTime);
  }
}

export function playFeedbackTone(type = 'neutral', enabled = soundEnabled) {
  if (!enabled) return;
  if (type === 'correct') {
    playVerdictAudio('safe', true);
  } else if (type === 'incorrect') {
    playVerdictAudio('fraudulent', true);
  } else {
    playVerdictAudio('suspicious', true);
  }
}
