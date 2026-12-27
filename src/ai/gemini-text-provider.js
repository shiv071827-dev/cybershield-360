import {
  createLisaGenerativeModel,
  getFirebaseAIStatus,
  isFirebaseConfigured,
} from '../utils/firebase.js';

/**
 * Gemini Developer API Text Provider (via Firebase AI Logic)
 * ---------------------------------------------------------------------------
 * Manages multi-turn chat sessions using getGenerativeModel(), startChat(),
 * and sendMessage() with bounded output tokens and honest error classification.
 */

const GENERATION_CONFIG = {
  maxOutputTokens: 450,
  temperature: 0.45,
  topP: 0.9,
};

export function classifyGeminiError(error, lang = 'en') {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();

  if (
    code.includes('app-check') ||
    msg.includes('app-check') ||
    msg.includes('appcheck') ||
    msg.includes('app check') ||
    msg.includes('403') ||
    msg.includes('unauthenticated') ||
    msg.includes('permission-denied')
  ) {
    return {
      kind: 'app_check',
      message:
        lang === 'kn'
          ? 'Firebase App Check ದೃಢೀಕರಣ ವಿಫಲವಾಗಿದೆ. localhost ನಲ್ಲಿರುವಾಗ, ಬ್ರೌಸರ್ ಕನ್ಸೋಲ್‌ನಿಂದ App Check debug token ಅನ್ನು Firebase Console ನಲ್ಲಿ ನೋಂದಾಯಿಸಿ.'
          : lang === 'hi'
          ? 'Firebase App Check सत्यापन विफल हुआ। localhost पर होने पर ब्राउज़र कंसोल का App Check debug token Firebase Console में रजिस्टर करें।'
          : 'Firebase App Check verification failed. On localhost, register the console debug token under Firebase Console > App Check > Apps > Manage debug tokens.',
    };
  }

  if (
    code.includes('resource-exhausted') ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  ) {
    return {
      kind: 'quota',
      message:
        lang === 'kn'
          ? 'ಉಚಿತ ಮಿತಿ (Free-tier quota) ತಾತ್ಕಾಲಿಕವಾಗಿ ಪೂರ್ಣಗೊಂಡಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : lang === 'hi'
          ? 'मुफ़्त उपयोग सीमा (Free-tier quota) अभी पूरी हो गई है। कृपया थोड़ी देर बाद फिर से प्रयास करें।'
          : 'Gemini free-tier rate limit or quota has been reached. Please wait a moment and try again.',
    };
  }

  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    code.includes('unavailable')
  ) {
    return {
      kind: 'offline',
      message:
        lang === 'kn'
          ? 'ನೆಟ್‌ವರ್ಕ್ ಸಂಪರ್ಕವಿಲ್ಲ ಅಥವಾ AI ಸೇವೆ ತಲುಪಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ.'
          : lang === 'hi'
          ? 'नेटवर्क उपलब्ध नहीं है या AI सेवा से संपर्क नहीं हो पा रहा है।'
          : 'Network offline or unable to reach Firebase AI Logic right now.',
    };
  }

  if (msg.includes('404') || msg.includes('not found') || msg.includes('model')) {
    return {
      kind: 'model',
      message:
        lang === 'kn'
          ? 'ಆಯ್ಕೆ ಮಾಡಿದ Gemini ಮಾದರಿ ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು VITE_GEMINI_MODEL ಸೆಟ್ಟಿಂಗ್ ಪರಿಶೀಲಿಸಿ.'
          : lang === 'hi'
          ? 'कॉन्फ़िगर किया गया Gemini मॉडल अभी उपलब्ध नहीं है। कृपया VITE_GEMINI_MODEL जांचें।'
          : `Configured Gemini model (${getFirebaseAIStatus().modelName}) returned an error or is unavailable on this backend.`,
    };
  }

  return {
    kind: 'error',
    message:
      error?.message ||
      (lang === 'kn'
        ? 'LISA ಪ್ರತಿಕ್ರಿಯೆ ಪಡೆಯುವಾಗ ದೋಷ ಸಂಭವಿಸಿದೆ.'
        : lang === 'hi'
        ? 'LISA से उत्तर प्राप्त करने में त्रुटि हुई।'
        : 'Unable to get a response from Gemini right now.'),
  };
}

function toSdkHistory(entries) {
  return entries.map((entry) => ({
    role: entry.role,
    parts: [{ text: entry.text }],
  }));
}

function buildTurnSummary(turns) {
  if (!Array.isArray(turns) || turns.length === 0) return '';
  return turns
    .slice(-8)
    .map((t) => {
      const role = t.role === 'model' ? 'LISA' : 'User';
      const txt = String(t.parts?.[0]?.text ?? t.text ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);
      return `${role}: ${txt}`;
    })
    .join(' | ');
}

export function createGeminiTextProvider({
  createModel = createLisaGenerativeModel,
  getStatus = getFirebaseAIStatus,
} = {}) {
  let chatSession = null;
  let activeInstruction = '';
  let turnEntries = []; // Bounded recent dialogue [{ role: 'user'|'model', text, turnId, eventId }]
  let conversationSummary = '';
  let providerSessionGeneration = 1;
  let syncedEventIds = new Set();
  let scopedTurnMap = new Map(); // `${turnId}:${role}` -> entry reference for interrupt-safe updates

  function ensureChat(systemInstruction) {
    const status = getStatus();
    if (!status?.isConfigured && !isFirebaseConfigured) return null;
    if (chatSession && activeInstruction === systemInstruction) {
      return chatSession;
    }

    const model = createModel({
      systemInstruction,
      generationConfig: GENERATION_CONFIG,
    });

    if (!model) return null;

    activeInstruction = systemInstruction;
    const recentSdkTurns = toSdkHistory(turnEntries.slice(-10));
    const historySeed = conversationSummary
      ? [
          {
            role: 'user',
            parts: [{ text: `Earlier conversation context: ${conversationSummary}` }],
          },
          {
            role: 'model',
            parts: [{ text: 'Understood. I will keep all mentioned amounts, platforms, and earlier context in mind.' }],
          },
          ...recentSdkTurns,
        ]
      : recentSdkTurns;

    chatSession = model.startChat({
      history: historySeed,
    });
    return chatSession;
  }

  async function sendTurn({ promptText, userVisibleText, systemInstruction, lang = 'en', turnId = '' } = {}) {
    const requestGeneration = providerSessionGeneration;
    const status = getStatus();
    if (!status.isConfigured || !status.isAIReady) {
      return {
        ok: false,
        errorKind: 'unconfigured',
        errorMessage:
          lang === 'kn'
            ? 'Firebase AI Logic ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ.'
            : lang === 'hi'
            ? 'Firebase AI Logic कॉन्फ़िगर नहीं है।'
            : 'Firebase AI Logic is not configured in this environment.',
      };
    }

    if (status.appCheckStatus === 'unconfigured') {
      return {
        ok: false,
        errorKind: 'app_check',
        errorMessage:
          lang === 'kn'
            ? 'ಪ್ರೊಡಕ್ಷನ್‌ನಲ್ಲಿ Firebase App Check reCAPTCHA Enterprise ಕೀ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ.'
            : lang === 'hi'
            ? 'प्रोडक्शन के लिए Firebase App Check reCAPTCHA Enterprise कुंजी कॉन्फ़िगर नहीं है।'
            : 'Production App Check site key is not configured (VITE_FIREBASE_APPCHECK_SITE_KEY).',
      };
    }

    try {
      const chat = ensureChat(systemInstruction);
      if (!chat) {
        return {
          ok: false,
          errorKind: 'unconfigured',
          errorMessage: 'Unable to initialize Gemini chat session.',
        };
      }

      // Send clean user utterance so SDK chat history does not bloat or leak RAG prompt wrappers
      const cleanUserMsg = String(userVisibleText || promptText || '').trim();
      const result = await chat.sendMessage(cleanUserMsg);

      // Guard against resetSession() occurring while await chat.sendMessage() was in flight
      if (providerSessionGeneration !== requestGeneration || chatSession !== chat) {
        return {
          ok: false,
          staleSession: true,
          errorKind: 'cancelled',
          errorMessage: '',
        };
      }

      const replyText = result?.response?.text?.()?.trim() || '';

      if (!replyText) {
        return {
          ok: false,
          errorKind: 'empty',
          errorMessage:
            lang === 'kn'
              ? 'AI ನಿಂದ ಖಾಲಿ ಪ್ರತಿಕ್ರಿಯೆ ಬಂದಿದೆ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಮರುರಚಿಸಿ ಕೇಳಿ.'
              : lang === 'hi'
              ? 'AI से कोई उत्तर प्राप्त नहीं हुआ। कृपया अपना प्रश्न दोबारा लिखकर पूछें।'
              : 'No text response was returned by Gemini. Please rephrase your question and try again.',
        };
      }

      pushTurnPair(cleanUserMsg, replyText, { turnId });

      return {
        ok: true,
        text: replyText,
        modelName: status.modelName,
      };
    } catch (err) {
      if (providerSessionGeneration !== requestGeneration) {
        return {
          ok: false,
          staleSession: true,
          errorKind: 'cancelled',
          errorMessage: '',
        };
      }
      const classified = classifyGeminiError(err, lang);
      if (classified.kind === 'app_check' || classified.kind === 'model') {
        chatSession = null;
      }
      return {
        ok: false,
        errorKind: classified.kind,
        errorMessage: classified.message,
      };
    }
  }

  function pushTurnPair(userText, modelText, { turnId = '', userEventId = '', assistantEventId = '' } = {}) {
    if (userText) {
      const uEntry = { role: 'user', text: userText, turnId, eventId: userEventId };
      turnEntries.push(uEntry);
      if (userEventId) syncedEventIds.add(userEventId);
      if (turnId) scopedTurnMap.set(`${turnId}:user`, uEntry);
    }
    if (modelText) {
      const mEntry = { role: 'model', text: modelText, turnId, eventId: assistantEventId };
      turnEntries.push(mEntry);
      if (assistantEventId) syncedEventIds.add(assistantEventId);
      if (turnId) scopedTurnMap.set(`${turnId}:model`, mEntry);
    }
    trimAndSummarize();
  }

  function trimAndSummarize() {
    if (turnEntries.length > 10) {
      const overflow = turnEntries.slice(0, turnEntries.length - 10);
      const condensed = buildTurnSummary(overflow);
      conversationSummary = [conversationSummary, condensed]
        .filter(Boolean)
        .join(' || ')
        .slice(-700);
      turnEntries = turnEntries.slice(-10);
    }
  }

  function syncExternalTurn({ role = 'user', text = '', interrupted = false, eventId = '', turnId = '' } = {}) {
    const clean = String(text || '').trim();
    if (!clean) return { synced: false };

    if (eventId && syncedEventIds.has(eventId)) {
      return { synced: false, duplicate: true };
    }

    const sdkRole = role === 'user' ? 'user' : 'model';
    const finalText = interrupted ? `${clean} [Interrupted by user before completion]` : clean;

    if (turnId) {
      const scopeKey = `${turnId}:${sdkRole}`;
      const existing = scopedTurnMap.get(scopeKey);
      if (existing) {
        if (interrupted && !existing.text.includes('[Interrupted by user before completion')) {
          existing.text = finalText;
          if (eventId) syncedEventIds.add(eventId);
          chatSession = null;
          return { synced: true, updated: true };
        }
        return { synced: false, duplicate: true };
      }
    }

    const entry = { role: sdkRole, text: finalText, turnId, eventId };
    turnEntries.push(entry);
    if (eventId) syncedEventIds.add(eventId);
    if (turnId) scopedTurnMap.set(`${turnId}:${sdkRole}`, entry);
    trimAndSummarize();
    chatSession = null;
    return { synced: true };
  }

  function recordInterruptedTurn(spokenPartial = '', { turnId = '', eventId = '' } = {}) {
    const snippet = String(spokenPartial || '').trim();
    if (!snippet) return { recorded: false };

    if (eventId && syncedEventIds.has(eventId)) {
      return { recorded: false, duplicate: true };
    }

    const markerText = `${snippet} [Interrupted by user before completion — treat as incomplete]`;

    if (turnId) {
      const scopedEntry = scopedTurnMap.get(`${turnId}:model`);
      if (scopedEntry) {
        scopedEntry.text = markerText;
        if (eventId) syncedEventIds.add(eventId);
        chatSession = null;
        return { recorded: true, updated: true };
      }
    }

    const last = turnEntries.at(-1);
    if (last && last.role === 'model' && (!turnId || !last.turnId || last.turnId === turnId)) {
      last.text = markerText;
      if (eventId) syncedEventIds.add(eventId);
      chatSession = null;
      return { recorded: true, updated: true };
    }

    return syncExternalTurn({ role: 'model', text: snippet, interrupted: true, eventId, turnId });
  }

  function getSummary() {
    return conversationSummary;
  }

  function getSessionTurns() {
    return turnEntries.map((t) => ({ role: t.role, text: t.text }));
  }

  function resetSession() {
    providerSessionGeneration += 1;
    chatSession = null;
    activeInstruction = '';
    turnEntries = [];
    conversationSummary = '';
    syncedEventIds.clear();
    scopedTurnMap.clear();
  }

  return {
    sendTurn,
    syncExternalTurn,
    recordInterruptedTurn,
    getSummary,
    getSessionTurns,
    resetSession,
    getStatus,
  };
}
