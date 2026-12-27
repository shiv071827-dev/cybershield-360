import { normalizeAudienceMode, normalizeLisaLanguage } from './lisa-personality.js';
import {
  createMithiTtsProvider,
  isMithiBrowserSupported,
  MITHI_ATTRIBUTION,
} from './mithi-tts-provider.js';

/**
 * Browser Voice Fallback Provider (Oomni Mithi v1 Edge ONNX + Web Speech API)
 * ---------------------------------------------------------------------------
 * Used ONLY when Gemini Live API is unavailable, declined, or hits free-tier
 * limits. Uses:
 *   - SpeechRecognition / webkitSpeechRecognition (browser online service)
 *   - Local Oomni Mithi v1 Edge (Ahana, Apache-2.0) ONNX TTS with Web Audio
 *     AnalyserNode lip-sync, automatically falling back to window.speechSynthesis
 *     using strictly installed OS/browser voices if Mithi cannot initialize.
 *   - Existing LISA text controller (Gemini Helium + Offline CyberShield Guide)
 */

const LOCALE_BY_LANG = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

function sanitizeTextForSpeech(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>]+/g, ' ')
    .replace(/https?:\/\/\S+/gi, (url) => {
      try {
        return new URL(url).hostname;
      } catch {
        return '';
      }
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function getBrowserVoiceCapabilities() {
  if (typeof window === 'undefined') {
    return {
      hasRecognition: false,
      hasSynthesis: false,
      voices: [],
    };
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const synthesis = window.speechSynthesis || null;
  const voices = synthesis && typeof synthesis.getVoices === 'function' ? synthesis.getVoices() : [];

  return {
    hasRecognition: Boolean(Recognition),
    hasSynthesis: Boolean(synthesis && typeof window.SpeechSynthesisUtterance === 'function'),
    voices: voices.map((v) => ({
      name: v.name,
      lang: v.lang,
      localService: Boolean(v.localService),
      voiceURI: v.voiceURI,
    })),
  };
}

export function getInstalledVoicesForLanguage(language = 'en') {
  const targetPrefix = normalizeLisaLanguage(language);
  const caps = getBrowserVoiceCapabilities();
  const matching = caps.voices.filter((v) =>
    String(v.lang || '').toLowerCase().startsWith(targetPrefix)
  );
  if (matching.length > 0) return matching;

  if (targetPrefix !== 'en') {
    return [];
  }
  return caps.voices.filter((v) => String(v.lang || '').toLowerCase().startsWith('en'));
}

export function createBrowserSpeechFallback({
  textController,
  onStateChange = () => {},
  onMicLevel = () => {},
  onSpeakingLevel = () => {},
  onTtsProgress = () => {},
  onCaption = () => {},
  onMessagesUpdated = () => {},
  onError = () => {},
  preferMithi = true,
  createMithi = createMithiTtsProvider,
} = {}) {
  let state = 'idle'; // 'idle' | 'listening' | 'thinking' | 'speaking' | 'interrupted' | 'error'
  let activeRecognition = null;
  let activeUtterance = null;
  let activeSpeechEngine = 'none'; // 'mithi' | 'synthesis' | 'none'
  let mithiProvider = null;
  let speakAttemptId = 0;
  let continuousMode = false;
  let isMuted = false;
  let volume = 0.9;
  let rate = 1.0;
  let preferredVoiceURI = '';
  let lastSpokenText = '';
  let lastAudience = 'student';
  let lastLang = 'en';
  let noSpeechRetries = 0;
  let localeFallbackStep = 0;
  let micPulseTimer = null;
  let boundaryDecayTimer = null;
  let cadenceInterval = null;
  let sawBoundaryEvent = false;
  let sessionGeneration = 0;
  let spokenCharIndex = 0;
  let speakingStartMs = 0;
  let turnStartMs = 0;
  let lastTurnMetrics = null;

  function truncateSpokenPrefix(text, elapsedMs) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    if (spokenCharIndex > 0 && spokenCharIndex < clean.length) {
      const nextSpace = clean.indexOf(' ', spokenCharIndex);
      return clean.slice(0, nextSpace > 0 ? nextSpace : spokenCharIndex).trim();
    }
    const approxChars = Math.max(12, Math.round((Math.max(250, elapsedMs) / 1000) * 14 * rate));
    if (approxChars >= clean.length) return clean;
    const cut = clean.lastIndexOf(' ', approxChars);
    return clean.slice(0, cut > 12 ? cut : approxChars).trim();
  }

  function ensureMithiProvider() {
    if (mithiProvider || !preferMithi || !isMithiBrowserSupported()) return mithiProvider;
    mithiProvider = createMithi({
      onStateChange(nextMithiState) {
        if (activeSpeechEngine !== 'mithi') return;
        if (nextMithiState === 'loading') {
          setState('thinking');
        } else if (nextMithiState === 'speaking') {
          if (!speakingStartMs) speakingStartMs = Date.now();
          if (turnStartMs && lastTurnMetrics && lastTurnMetrics.firstAudioMs == null) {
            lastTurnMetrics.firstAudioMs = Date.now() - turnStartMs;
          }
          setState('speaking');
        } else if (nextMithiState === 'interrupted') {
          setState('interrupted');
        } else if (nextMithiState === 'idle' && state !== 'listening' && state !== 'interrupted') {
          if (!continuousMode || isMuted) {
            setState('idle');
          }
        }
      },
      onOutputLevel(level) {
        if (activeSpeechEngine === 'mithi') {
          onSpeakingLevel(level);
        }
      },
      onProgress(prog) {
        onTtsProgress(prog);
      },
      onPlaybackEnded({ interrupted }) {
        if (activeSpeechEngine !== 'mithi') return;
        onSpeakingLevel(0);
        if (!interrupted && turnStartMs && lastTurnMetrics) {
          lastTurnMetrics.completeTurnMs = Date.now() - turnStartMs;
        }
        if (!interrupted && continuousMode && !isMuted) {
          noSpeechRetries = 0;
          startListening({
            hasConsent: true,
            audienceMode: lastAudience,
            language: lastLang,
            continuous: true,
          });
        } else {
          setState('idle');
        }
      },
      onError() {
        // Non-fatal here; speakText automatically falls back to browser speechSynthesis
      },
    });
    mithiProvider.setVolume(volume);
    return mithiProvider;
  }

  function stopMicLevelPulse() {
    if (micPulseTimer) {
      clearTimeout(micPulseTimer);
      micPulseTimer = null;
    }
    onMicLevel(0);
  }

  function pulseMicLevel(level, decayMs = 260) {
    if (micPulseTimer) {
      clearTimeout(micPulseTimer);
      micPulseTimer = null;
    }
    onMicLevel(level);
    if (decayMs > 0) {
      micPulseTimer = setTimeout(() => {
        if (state === 'listening' && !isMuted) {
          onMicLevel(0.18);
        } else {
          onMicLevel(0);
        }
      }, decayMs);
    }
  }

  function clearBoundaryPulse() {
    if (boundaryDecayTimer) {
      clearTimeout(boundaryDecayTimer);
      boundaryDecayTimer = null;
    }
    if (cadenceInterval) {
      clearInterval(cadenceInterval);
      cadenceInterval = null;
    }
    onSpeakingLevel(0);
  }

  function pulseWordArticulation(peak = 0.68) {
    if (boundaryDecayTimer) {
      clearTimeout(boundaryDecayTimer);
      boundaryDecayTimer = null;
    }
    onSpeakingLevel(peak);
    boundaryDecayTimer = setTimeout(() => {
      onSpeakingLevel(0.24);
      boundaryDecayTimer = setTimeout(() => {
        onSpeakingLevel(0.08);
      }, 95);
    }, 110);
  }

  function setState(nextState) {
    if (state === nextState) return;
    state = nextState;
    if (state !== 'speaking') {
      clearBoundaryPulse();
    }
    if (state !== 'listening') {
      stopMicLevelPulse();
    }
    onStateChange(state);
  }

  function stopSpeaking({ recordInterrupt = false } = {}) {
    speakAttemptId += 1;
    clearBoundaryPulse();
    activeUtterance = null;
    if (mithiProvider) {
      mithiProvider.stop({ recordInterrupt });
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // noop
      }
    }
    if (recordInterrupt && state === 'speaking') {
      if (lastSpokenText) {
        const partial = truncateSpokenPrefix(lastSpokenText, speakingStartMs ? Date.now() - speakingStartMs : 0);
        textController?.recordInterruptedTurn?.(partial || lastSpokenText);
      }
      setState('interrupted');
    }
    spokenCharIndex = 0;
    speakingStartMs = 0;
  }

  function speakWithBrowserSynthesis(clean, safeAudience, safeLang) {
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      setState('idle');
      return false;
    }

    activeSpeechEngine = 'synthesis';
    const installed = getInstalledVoicesForLanguage(safeLang);
    const allVoices = window.speechSynthesis.getVoices();

    const utterance = new SpeechSynthesisUtterance(clean);
    activeUtterance = utterance;
    utterance.lang = LOCALE_BY_LANG[safeLang] || 'en-IN';
    utterance.volume = Math.min(1, Math.max(0, Number(volume) || 0.9));
    utterance.rate = Math.min(
      1.35,
      Math.max(0.75, safeAudience === 'senior' && rate === 1.0 ? 0.85 : Number(rate) || 1.0)
    );

    const chosenMeta =
      installed.find((v) => v.voiceURI === preferredVoiceURI) || installed[0] || null;
    if (chosenMeta) {
      const realVoice = allVoices.find((v) => v.voiceURI === chosenMeta.voiceURI);
      if (realVoice) {
        utterance.voice = realVoice;
      }
    }

    utterance.onstart = () => {
      sawBoundaryEvent = false;
      spokenCharIndex = 0;
      speakingStartMs = Date.now();
      if (turnStartMs && lastTurnMetrics && lastTurnMetrics.firstAudioMs == null) {
        lastTurnMetrics.firstAudioMs = Date.now() - turnStartMs;
      }
      setState('speaking');
      pulseWordArticulation(0.55);

      // Only if OS engine omits onboundary events while actively speaking
      if (cadenceInterval) clearInterval(cadenceInterval);
      cadenceInterval = setInterval(() => {
        if (
          state !== 'speaking' ||
          typeof window === 'undefined' ||
          !window.speechSynthesis?.speaking
        ) {
          clearBoundaryPulse();
          return;
        }
        if (!sawBoundaryEvent) {
          pulseWordArticulation(0.35 + Math.random() * 0.5);
        }
      }, 220);
    };

    utterance.onboundary = (event) => {
      sawBoundaryEvent = true;
      if (typeof event?.charIndex === 'number' && event.charIndex > spokenCharIndex) {
        spokenCharIndex = event.charIndex;
      }
      if (state === 'speaking') {
        pulseWordArticulation(0.45 + Math.random() * 0.45);
      }
    };

    utterance.onend = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      if (turnStartMs && lastTurnMetrics) {
        lastTurnMetrics.completeTurnMs = Date.now() - turnStartMs;
      }
      clearBoundaryPulse();
      if (continuousMode && !isMuted) {
        noSpeechRetries = 0;
        startListening({
          hasConsent: true,
          audienceMode: safeAudience,
          language: safeLang,
          continuous: true,
        });
      } else {
        setState('idle');
      }
    };

    utterance.onerror = () => {
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      clearBoundaryPulse();
      if (state === 'speaking') {
        setState('idle');
      }
    };

    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // noop
    }
    window.speechSynthesis.speak(utterance);
    return true;
  }

  async function speakText(text, { audienceMode = lastAudience, language = lastLang } = {}) {
    const clean = sanitizeTextForSpeech(text);
    if (!clean) {
      setState('idle');
      return false;
    }

    stopSpeaking({ recordInterrupt: false });
    const myAttemptId = ++speakAttemptId;

    const safeAudience = normalizeAudienceMode(audienceMode);
    const safeLang = normalizeLisaLanguage(language);
    lastSpokenText = clean;
    lastAudience = safeAudience;
    lastLang = safeLang;
    if (!turnStartMs) {
      turnStartMs = Date.now();
    }
    if (!lastTurnMetrics) {
      lastTurnMetrics = {
        language: safeLang,
        audienceMode: safeAudience,
        llmMs: 0,
        firstAudioMs: null,
        completeTurnMs: null,
        speechEngine: 'pending',
      };
    }

    const mithi = ensureMithiProvider();
    if (mithi && !mithi.hasFailedInit()) {
      activeSpeechEngine = 'mithi';
      mithi.setVolume(volume);
      const res = await mithi.speak(clean, {
        audienceMode: safeAudience,
        language: safeLang,
        rate,
      });
      if (myAttemptId !== speakAttemptId || res?.cancelled) {
        return false;
      }
      if (res?.ok) {
        return true;
      }
      activeSpeechEngine = 'none';
    }

    if (myAttemptId !== speakAttemptId) return false;
    return speakWithBrowserSynthesis(clean, safeAudience, safeLang);
  }

  function startListening({
    hasConsent = false,
    audienceMode = 'student',
    language = 'en',
    continuous = true,
  } = {}) {
    lastAudience = normalizeAudienceMode(audienceMode);
    lastLang = normalizeLisaLanguage(language);
    continuousMode = Boolean(continuous);

    if (!hasConsent) {
      onError({
        kind: 'consent_required',
        message: 'Explicit microphone consent is required before listening.',
      });
      return { ok: false };
    }

    const Recognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition || null
        : null;

    if (!Recognition) {
      onError({
        kind: 'unsupported',
        message:
          lastLang === 'kn'
            ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಕೇಳಿ.'
            : lastLang === 'hi'
            ? 'इस ब्राउज़र में स्पीच रिकग्निशन उपलब्ध नहीं है। कृपया नीचे टाइप करके पूछें।'
            : 'Browser SpeechRecognition is not available here. You can continue typing questions below.',
      });
      setState('idle');
      return { ok: false };
    }

    // Client-side barge-in: stop active speech before opening recognition
    stopSpeaking({ recordInterrupt: false });

    if (activeRecognition) {
      try {
        activeRecognition.abort();
      } catch {
        // noop
      }
      activeRecognition = null;
    }

    const rec = new Recognition();
    const recognitionLang =
      localeFallbackStep === 1
        ? lastLang
        : localeFallbackStep >= 2
        ? 'en-IN'
        : LOCALE_BY_LANG[lastLang] || 'en-IN';
    rec.lang = recognitionLang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.continuous = false;

    const myGeneration = sessionGeneration;
    let finalTranscript = '';
    let latestInterim = '';
    let pendingErrorCode = '';
    let shouldRestartAfterEnd = false;

    rec.onstart = () => {
      isMuted = false;
      setState('listening');
      pulseMicLevel(0.18, 0);
    };

    rec.onaudiostart = () => {
      if (state === 'listening') {
        pulseMicLevel(0.24, 300);
      }
    };

    rec.onsoundstart = () => {
      if (state === 'listening') {
        pulseMicLevel(0.58, 320);
      }
    };

    rec.onspeechstart = () => {
      noSpeechRetries = 0;
      if (state === 'listening') {
        pulseMicLevel(0.82, 360);
      }
    };

    rec.onresult = (event) => {
      noSpeechRetries = 0;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalTranscript += `${piece} `;
        } else {
          interim += piece;
        }
      }
      latestInterim = interim.trim();
      const display = `${finalTranscript}${latestInterim}`.trim();
      if (display) {
        pulseMicLevel(0.75, 280);
        onCaption({ role: 'user', text: display, isFinal: false });
      }
    };

    rec.onerror = (event) => {
      pendingErrorCode = String(event?.error || '');

      if (pendingErrorCode === 'not-allowed' || pendingErrorCode === 'service-not-allowed') {
        activeRecognition = null;
        continuousMode = false;
        setState('error');
        onError({
          kind: 'mic_denied',
          message:
            lastLang === 'kn'
              ? 'ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಪಠ್ಯ ಚಾಟ್ ಲಭ್ಯವಿದೆ.'
              : lastLang === 'hi'
              ? 'माइक्रोफ़ोन की अनुमति नहीं मिली। टेक्स्ट चैट उपलब्ध है।'
              : 'Microphone access was denied. Typed conversation remains available.',
        });
        return;
      }

      if (pendingErrorCode === 'audio-capture') {
        activeRecognition = null;
        continuousMode = false;
        setState('error');
        onError({
          kind: 'mic_unavailable',
          message:
            lastLang === 'kn'
              ? 'ಮೈಕ್ರೋಫೋನ್‌ನಿಂದ ಧ್ವನಿ ಸಿಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೈಕ್ ಸಂಪರ್ಕ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್ ಪರಿಶೀಲಿಸಿ.'
              : lastLang === 'hi'
              ? 'माइक्रोफ़ोन से आवाज़ नहीं मिल रही है। कृपया जांचें कि माइक जुड़ा है और म्यूट नहीं है।'
              : 'No voice audio detected from your microphone. Check that a working microphone is selected and unmuted.',
        });
        return;
      }

      if (pendingErrorCode === 'network') {
        activeRecognition = null;
        continuousMode = false;
        setState('error');
        onError({
          kind: 'offline',
          message: 'Browser speech recognition requires an active internet connection.',
        });
        return;
      }

      if (pendingErrorCode === 'language-not-supported' && localeFallbackStep < 2) {
        localeFallbackStep += 1;
        shouldRestartAfterEnd = continuousMode && !isMuted;
        return;
      }

      if (pendingErrorCode === 'no-speech' && continuousMode && !isMuted) {
        noSpeechRetries += 1;
        if (noSpeechRetries <= 4) {
          shouldRestartAfterEnd = true;
          onCaption({
            role: 'user',
            text:
              lastLang === 'kn'
                ? 'ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ — ಇನ್ನೂ ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ, ದಯವಿಟ್ಟು ಮೈಕ್ ಬಳಿ ಮಾತನಾಡಿ…'
                : lastLang === 'hi'
                ? 'कोई आवाज़ नहीं सुनी — अभी भी सुन रही हूँ, कृपया माइक के पास बोलें…'
                : 'No voice detected yet — still listening, please speak near your microphone…',
            isFinal: false,
          });
          return;
        }
        continuousMode = false;
        onError({
          kind: 'no_speech',
          message:
            lastLang === 'kn'
              ? 'ಯಾವುದೇ ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ನಿಮ್ಮ ಮೈಕ್ ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಕೇಳಿ.'
              : lastLang === 'hi'
              ? 'कोई आवाज़ नहीं मिली। कृपया माइक जांचें या नीचे टाइप करके पूछें।'
              : 'No speech was detected from the microphone. Check your mic input and press Start Conversation, or type below.',
        });
      }
    };

    rec.onend = async () => {
      if (myGeneration !== sessionGeneration) {
        return;
      }
      activeRecognition = null;
      const spoken = (finalTranscript.trim() || latestInterim.trim()).trim();

      if (!spoken) {
        if (shouldRestartAfterEnd && continuousMode && !isMuted && myGeneration === sessionGeneration) {
          shouldRestartAfterEnd = false;
          startListening({
            hasConsent: true,
            audienceMode: lastAudience,
            language: lastLang,
            continuous: true,
          });
          return;
        }
        if (state === 'listening') setState('idle');
        return;
      }

      noSpeechRetries = 0;
      turnStartMs = Date.now();
      lastTurnMetrics = {
        language: lastLang,
        audienceMode: lastAudience,
        llmMs: null,
        firstAudioMs: null,
        completeTurnMs: null,
        speechEngine: activeSpeechEngine,
      };
      onCaption({ role: 'user', text: spoken, isFinal: true });
      setState('thinking');

      const result = await textController.sendMessage(spoken, {
        audienceMode: lastAudience,
        language: lastLang,
      });

      if (myGeneration !== sessionGeneration) {
        return;
      }

      if (lastTurnMetrics) {
        lastTurnMetrics.llmMs = Date.now() - turnStartMs;
      }
      onMessagesUpdated(result);
      const latest = result?.messages?.at(-1);
      if (latest?.role === 'assistant' && latest.text) {
        onCaption({ role: 'assistant', text: latest.text, isFinal: true });
        await speakText(latest.text, { audienceMode: lastAudience, language: lastLang });
        if (lastTurnMetrics) {
          lastTurnMetrics.speechEngine = activeSpeechEngine;
        }
      } else if (continuousMode && !isMuted && myGeneration === sessionGeneration) {
        startListening({
          hasConsent: true,
          audienceMode: lastAudience,
          language: lastLang,
          continuous: true,
        });
      } else {
        setState('idle');
      }
    };

    activeRecognition = rec;
    try {
      rec.start();
      return { ok: true };
    } catch (err) {
      activeRecognition = null;
      setState('error');
      onError({ kind: 'error', message: err?.message || 'Unable to start browser recognition.' });
      return { ok: false };
    }
  }

  function stop() {
    sessionGeneration += 1;
    continuousMode = false;
    noSpeechRetries = 0;
    localeFallbackStep = 0;
    stopSpeaking({ recordInterrupt: false });
    stopMicLevelPulse();
    if (activeRecognition) {
      try {
        activeRecognition.stop();
      } catch {
        // noop
      }
      activeRecognition = null;
    }
    setState('idle');
  }

  function interrupt() {
    stopSpeaking({ recordInterrupt: true });
    if (continuousMode && !isMuted) {
      return startListening({
        hasConsent: true,
        audienceMode: lastAudience,
        language: lastLang,
        continuous: true,
      }).ok;
    }
    setState('idle');
    return true;
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (isMuted) {
      stopMicLevelPulse();
      if (activeRecognition) {
        try {
          activeRecognition.stop();
        } catch {
          // noop
        }
      }
      if (state === 'listening') {
        setState('idle');
      }
    } else if (continuousMode && state === 'idle') {
      startListening({
        hasConsent: true,
        audienceMode: lastAudience,
        language: lastLang,
        continuous: true,
      });
    }
    return isMuted;
  }

  async function repeatLastResponse() {
    if (!lastSpokenText) return false;
    if (activeSpeechEngine === 'mithi' && mithiProvider?.hasRepeatableAudio()) {
      stopSpeaking({ recordInterrupt: false });
      activeSpeechEngine = 'mithi';
      const ok = await mithiProvider.repeat();
      if (ok) return true;
    }
    return speakText(lastSpokenText, { audienceMode: lastAudience, language: lastLang });
  }

  function clearMemory() {
    stop();
    lastSpokenText = '';
    mithiProvider?.clearMemory();
  }

  function dispose() {
    clearMemory();
    mithiProvider?.dispose();
    mithiProvider = null;
  }

  return {
    startListening,
    stop,
    interrupt,
    speakText,
    repeatLastResponse,
    clearMemory,
    dispose,
    setMuted,
    isMuted: () => isMuted,
    setVolume: (v) => {
      volume = Math.min(1, Math.max(0, Number(v) || 0.9));
      mithiProvider?.setVolume(volume);
    },
    setPlaybackRate: (r) => {
      rate = Math.min(1.35, Math.max(0.75, Number(r) || 1.0));
    },
    setVoiceURI: (uri) => {
      preferredVoiceURI = String(uri || '');
    },
    getState: () => state,
    getSpeechEngine: () => activeSpeechEngine,
    getLastMetrics: () => (lastTurnMetrics ? { ...lastTurnMetrics } : null),
    getMithiAttribution: () => MITHI_ATTRIBUTION,
    hasRepeatableResponse: () => Boolean(lastSpokenText) || Boolean(mithiProvider?.hasRepeatableAudio()),
  };
}
