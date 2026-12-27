import { MITHI_ATTRIBUTION } from './mithi-frontend.js';
import { normalizeAudienceMode, normalizeLisaLanguage } from './lisa-personality.js';

/**
 * CYBERSHIELD 360 — Mithi v1 Edge Browser TTS Provider
 * ---------------------------------------------------------------------------
 * Lazy-loads the Mithi ONNX Web Worker only when requested, streams 24 kHz
 * mono Web Audio chunks seamlessly, feeds real AnalyserNode amplitude into
 * LISA's still-portrait lip-sync engine, and preserves instant interrupt,
 * mute, repeat, volume, and Kids/Student/Senior speaking speed & prosody.
 */

export const MITHI_SAMPLE_RATE = 24000;
export const MITHI_SELECTED_VOICE = 'ahana';
export const MITHI_FEMALE_VOICES = ['ahana', 'charvi', 'vaidehi', 'malini', 'jahnavi'];

export function getMithiProsodyConfig(audienceMode = 'student', speedRate = 1.0) {
  const mode = normalizeAudienceMode(audienceMode);
  const clampedRate = Math.min(1.35, Math.max(0.75, Number(speedRate) || 1.0));

  if (mode === 'junior') {
    return {
      voice: MITHI_SELECTED_VOICE,
      pitch_shift: 0.85,
      writer_temp: 0.65,
      speed: clampedRate === 1.0 ? 0.98 : clampedRate,
      seed: 7,
    };
  }
  if (mode === 'senior') {
    return {
      voice: MITHI_SELECTED_VOICE,
      pitch_shift: 0.45,
      writer_temp: 0.55,
      speed: clampedRate === 1.0 ? 0.85 : clampedRate,
      seed: 7,
    };
  }
  return {
    voice: MITHI_SELECTED_VOICE,
    pitch_shift: 0.6,
    writer_temp: 0.65,
    speed: clampedRate,
    seed: 7,
  };
}

export function isMithiBrowserSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined' &&
    Boolean(window.AudioContext || window.webkitAudioContext)
  );
}

export { MITHI_ATTRIBUTION };

export function createMithiTtsProvider({
  onStateChange = () => {},
  onOutputLevel = () => {},
  onProgress = () => {},
  onPlaybackEnded = () => {},
  onError = () => {},
} = {}) {
  let state = 'idle'; // 'idle' | 'loading' | 'speaking' | 'interrupted' | 'error'
  let worker = null;
  let audioContext = null;
  let gainNode = null;
  let outputAnalyser = null;
  let outputAnalyserData = null;
  let meterRaf = null;

  let scheduledSources = [];
  let nextStartTime = 0;
  let volume = 0.9;
  let isMuted = false;

  let currentSynthId = 0;
  let streamFinished = true;
  let isDisposed = false;
  let isWorkerReady = false;
  let hasFailedInit = false;

  let lastSpokenText = '';
  let lastLanguage = 'en';
  let lastAudience = 'student';
  let lastAudioChunks = []; // Volatile in-RAM replay chunks only (zero disk storage)

  const pendingSynths = new Map();

  function setState(nextState) {
    if (state === nextState) return;
    state = nextState;
    if (state !== 'speaking') {
      stopMeter();
    }
    onStateChange(state);
  }

  function startMeter() {
    if (!outputAnalyser || !outputAnalyserData || meterRaf !== null || typeof window === 'undefined') return;
    const sample = () => {
      if (!outputAnalyser || state !== 'speaking') {
        meterRaf = null;
        onOutputLevel(0);
        return;
      }
      outputAnalyser.getByteTimeDomainData(outputAnalyserData);
      let sum = 0;
      for (let i = 0; i < outputAnalyserData.length; i++) {
        const c = (outputAnalyserData[i] - 128) / 128;
        sum += c * c;
      }
      const rms = Math.sqrt(sum / outputAnalyserData.length);
      onOutputLevel(Math.min(1, rms * 3.6));
      meterRaf = window.requestAnimationFrame(sample);
    };
    meterRaf = window.requestAnimationFrame(sample);
  }

  function stopMeter() {
    if (meterRaf !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(meterRaf);
      meterRaf = null;
    }
    onOutputLevel(0);
  }

  async function ensureAudioGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Web Audio API is unavailable in this browser.');
    }
    if (!audioContext || audioContext.state === 'closed') {
      audioContext = new AudioCtx({ sampleRate: MITHI_SAMPLE_RATE });
    }
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }
    if (!gainNode) {
      gainNode = audioContext.createGain();
      gainNode.gain.value = isMuted ? 0 : volume;
      outputAnalyser = audioContext.createAnalyser();
      outputAnalyser.fftSize = 256;
      outputAnalyserData = new Uint8Array(outputAnalyser.frequencyBinCount);
      gainNode.connect(outputAnalyser);
      outputAnalyser.connect(audioContext.destination);
    }
  }

  function ensureWorker() {
    if (worker) return worker;
    worker = new Worker(new URL('./mithi-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => {
      const msg = event.data || {};
      if (msg.type === 'progress') {
        onProgress({
          stage: msg.stage,
          percent: msg.percent,
          loadedBytes: msg.loadedBytes,
          totalBytes: msg.totalBytes,
        });
        return;
      }
      if (msg.type === 'ready') {
        isWorkerReady = true;
        hasFailedInit = false;
        return;
      }

      const pending = msg.id ? pendingSynths.get(msg.id) : null;
      if (msg.type === 'chunk') {
        if (!pending || msg.id !== currentSynthId) return;
        if (msg.audio && msg.audio.length > 0) {
          lastAudioChunks.push(msg.audio);
          enqueueAudioChunk(msg.audio, msg.id);
        }
        return;
      }

      if (msg.type === 'done') {
        if (msg.id === currentSynthId) {
          streamFinished = true;
          checkPlaybackCompletion();
        }
        if (pending) {
          pendingSynths.delete(msg.id);
          pending.resolve({ ok: true });
        }
        return;
      }

      if (msg.type === 'cancelled') {
        if (pending) {
          pendingSynths.delete(msg.id);
          pending.resolve({ ok: false, cancelled: true });
        }
        return;
      }

      if (msg.type === 'error') {
        hasFailedInit = !isWorkerReady;
        if (msg.id && pending) {
          pendingSynths.delete(msg.id);
          pending.resolve({ ok: false, error: msg.message || 'Mithi inference error' });
        }
        onError({ message: msg.message || 'Unable to synthesize speech locally with Mithi.' });
      }
    };

    worker.onerror = (err) => {
      hasFailedInit = !isWorkerReady;
      const errMsg = err?.message || 'Mithi worker failed to start.';
      for (const [, p] of pendingSynths) {
        p.resolve({ ok: false, error: errMsg });
      }
      pendingSynths.clear();
      onError({ message: errMsg });
    };

    return worker;
  }

  function enqueueAudioChunk(samples, synthId) {
    if (isDisposed || synthId !== currentSynthId || !audioContext || !gainNode || audioContext.state === 'closed') {
      return;
    }
    const audioBuffer = audioContext.createBuffer(1, samples.length, MITHI_SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(samples);

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(gainNode);
    scheduledSources.push(source);

    setState('speaking');
    startMeter();

    source.onended = () => {
      scheduledSources = scheduledSources.filter((s) => s !== source);
      if (synthId === currentSynthId) {
        checkPlaybackCompletion();
      }
    };

    nextStartTime = Math.max(audioContext.currentTime, nextStartTime);
    source.start(nextStartTime);
    nextStartTime += audioBuffer.duration;
  }

  function checkPlaybackCompletion() {
    if (streamFinished && scheduledSources.length === 0 && state === 'speaking') {
      setState('idle');
      onPlaybackEnded({ interrupted: false });
    }
  }

  function stopScheduledAudio({ recordInterrupt = false } = {}) {
    const copy = [...scheduledSources];
    scheduledSources = [];
    for (const src of copy) {
      try {
        src.stop(0);
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    nextStartTime = audioContext && audioContext.state !== 'closed' ? audioContext.currentTime : 0;
    stopMeter();
    if (recordInterrupt && (state === 'speaking' || state === 'loading')) {
      setState('interrupted');
    } else if (state !== 'idle') {
      setState('idle');
    }
  }

  function stop({ recordInterrupt = false } = {}) {
    currentSynthId += 1;
    streamFinished = true;
    if (worker) {
      try {
        worker.postMessage({ type: 'stop' });
      } catch {
        // noop
      }
    }
    for (const [id, p] of pendingSynths) {
      pendingSynths.delete(id);
      p.resolve({ ok: false, cancelled: true });
    }
    stopScheduledAudio({ recordInterrupt });
  }

  async function speak(text, { audienceMode = 'student', language = 'en', rate = 1.0 } = {}) {
    const clean = String(text || '').trim();
    if (!clean || isDisposed || !isMithiBrowserSupported()) {
      return { ok: false, fallbackRecommended: true };
    }

    stop({ recordInterrupt: false });

    const safeLang = normalizeLisaLanguage(language);
    const safeAudience = normalizeAudienceMode(audienceMode);
    const prosody = getMithiProsodyConfig(safeAudience, rate);

    lastSpokenText = clean;
    lastLanguage = safeLang;
    lastAudience = safeAudience;
    lastAudioChunks = [];

    try {
      await ensureAudioGraph();
    } catch {
      return { ok: false, fallbackRecommended: true };
    }

    const id = ++currentSynthId;
    streamFinished = false;
    setState(isWorkerReady ? 'speaking' : 'loading');

    const w = ensureWorker();
    const result = await new Promise((resolve) => {
      pendingSynths.set(id, { resolve });
      w.postMessage({
        type: 'synth',
        id,
        text: clean,
        lang: safeLang,
        voice: prosody.voice,
        opts: {
          speed: prosody.speed,
          pitch_shift: prosody.pitch_shift,
          writer_temp: prosody.writer_temp,
          seed: prosody.seed,
        },
      });
    });

    if (!result.ok && !result.cancelled) {
      stop({ recordInterrupt: false });
      return { ok: false, fallbackRecommended: true, error: result.error };
    }
    return { ok: true, cancelled: Boolean(result.cancelled) };
  }

  async function repeat() {
    if (lastAudioChunks.length === 0) {
      if (!lastSpokenText) return false;
      const res = await speak(lastSpokenText, { audienceMode: lastAudience, language: lastLanguage });
      return res.ok;
    }

    stop({ recordInterrupt: false });
    await ensureAudioGraph();

    const replayId = ++currentSynthId;
    streamFinished = true;
    for (const chunk of lastAudioChunks) {
      enqueueAudioChunk(chunk, replayId);
    }
    return true;
  }

  function setVolume(nextVol) {
    const num = Number(nextVol);
    volume = Number.isFinite(num) ? Math.min(1, Math.max(0, num)) : 0.9;
    if (gainNode && audioContext && audioContext.state !== 'closed') {
      gainNode.gain.setValueAtTime(isMuted ? 0 : volume, audioContext.currentTime);
    }
    return volume;
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (gainNode && audioContext && audioContext.state !== 'closed') {
      gainNode.gain.setValueAtTime(isMuted ? 0 : volume, audioContext.currentTime);
    }
    return isMuted;
  }

  function clearMemory() {
    stop({ recordInterrupt: false });
    lastSpokenText = '';
    lastAudioChunks = [];
  }

  function dispose() {
    isDisposed = true;
    clearMemory();
    if (worker) {
      try {
        worker.terminate();
      } catch {
        // noop
      }
      worker = null;
    }
    if (audioContext && audioContext.state !== 'closed') {
      try {
        void audioContext.close();
      } catch {
        // noop
      }
    }
    audioContext = null;
    gainNode = null;
    outputAnalyser = null;
    outputAnalyserData = null;
  }

  return {
    speak,
    repeat,
    stop,
    clearMemory,
    dispose,
    setVolume,
    setMuted,
    getState: () => state,
    isReady: () => isWorkerReady,
    hasFailedInit: () => hasFailedInit,
    hasRepeatableAudio: () => lastAudioChunks.length > 0 || Boolean(lastSpokenText),
    getAttribution: () => MITHI_ATTRIBUTION,
  };
}
