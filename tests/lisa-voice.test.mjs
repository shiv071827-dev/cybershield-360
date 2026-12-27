import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

let server;

test.before(async () => {
  server = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
});

test.after(async () => {
  await server?.close();
});

test('1. Firebase text and Live API SDK signatures are preserved cleanly', async () => {
  const fb = await server.ssrLoadModule('/src/utils/firebase.js');
  assert.equal(fb.geminiModelName, 'gemini-helium');
  assert.ok(fb.geminiLiveModelName.length > 0);
  assert.equal(typeof fb.createLisaGenerativeModel, 'function');
  assert.equal(typeof fb.createLisaLiveModel, 'function');
  const status = fb.getFirebaseAIStatus();
  assert.equal(status.modelName, 'gemini-helium');
  assert.equal(typeof status.liveModelName, 'string');
});

test('2. Research provider returns curated public portals with dates and zero billed Google Search tool', async () => {
  const resMod = await server.ssrLoadModule('/src/ai/lisa-research.js');
  const tools = resMod.getLisaLiveTools();
  assert.equal(tools.length, 1);
  assert.ok(!tools[0].googleSearch, 'Must not enable billed googleSearch tool on Spark plan');
  const declNames = tools[0].functionDeclarations.map((d) => d.name);
  assert.deepEqual(declNames, [
    'lookup_cybershield_knowledge',
    'get_official_reporting_channels',
  ]);
  const categorySchema = tools[0].functionDeclarations[1].parameters.properties.category;
  assert.ok(Array.isArray(categorySchema.enum), 'category schema must define enum array');
  assert.equal(Object.prototype.hasOwnProperty.call(categorySchema, '0'), false);

  const provider = resMod.createResearchProvider();
  const lookup = await provider.searchVerifiedSources('UPI QR refund trap', {
    audienceMode: 'senior',
    language: 'en',
  });
  assert.equal(lookup.ok, true);
  assert.equal(lookup.isLiveWebSearch, false);
  assert.ok(lookup.sources.length > 0);
  assert.ok(lookup.sources[0].url.startsWith('https://'));
  assert.ok(lookup.sources[0].reviewedDate);

  const toolResp = await resMod.executeLisaLiveToolCalls(
    [{ id: 'tc-1', name: 'get_official_reporting_channels', args: { category: 'upi' } }],
    { researchProvider: provider, audienceMode: 'senior', language: 'en' }
  );
  assert.equal(toolResp.length, 1);
  assert.equal(toolResp[0].name, 'get_official_reporting_channels');
  assert.equal(toolResp[0].response.isLiveWebSearch, false);
  assert.ok(toolResp[0].response.officialChannels.length > 0);
});

test('3. Live personality instructions adapt to Kids, Student, Senior & EN/KN/HI', async () => {
  const pers = await server.ssrLoadModule('/src/ai/lisa-personality.js');
  const kidsEn = pers.buildLisaLiveSystemInstruction({
    audienceMode: 'junior',
    language: 'en',
    speakingSpeed: 'normal',
  });
  assert.match(kidsEn, /KIDS \/ JUNIOR/i);
  assert.match(kidsEn, /NOT a robot/i);

  const seniorKn = pers.buildLisaLiveSystemInstruction({
    audienceMode: 'senior',
    language: 'kn',
    speakingSpeed: 'slow',
    currentSectionTitle: 'UPI & QR Fraud',
  });
  assert.match(seniorKn, /SENIOR CITIZEN/i);
  assert.match(seniorKn, /Kannada/i);
  assert.match(seniorKn, /unhurriedly/i);
  assert.match(seniorKn, /UPI & QR Fraud/);

  const studentHi = pers.buildLisaLiveSystemInstruction({
    audienceMode: 'student',
    language: 'hi',
    speakingSpeed: 'brisk',
  });
  assert.match(studentHi, /STUDENT/i);
  assert.match(studentHi, /Hindi/i);
});

test('4. Safety guard blocks spoken/typed OTPs, PINs, Aadhaar, and Kids PII', async () => {
  const safety = await server.ssrLoadModule('/src/ai/lisa-safety.js');
  const otpCheck = safety.inspectUserInput('My OTP is 482910 should I tell them?', {
    audienceMode: 'senior',
    language: 'en',
  });
  assert.equal(otpCheck.allowed, false);
  assert.equal(otpCheck.reason, 'otp_or_pin');

  const kidsCheck = safety.inspectUserInput('My school is St Marys and call me at 9876543210', {
    audienceMode: 'junior',
    language: 'en',
  });
  assert.equal(kidsCheck.allowed, false);
  assert.equal(kidsCheck.reason, 'kids_pii');

  const safeKn = safety.inspectUserInput('ಕ್ಯೂಆರ್ ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಸುರಕ್ಷಿತವೇ?', {
    audienceMode: 'student',
    language: 'en',
  });
  assert.equal(safeKn.allowed, true);
  assert.equal(safeKn.detectedLanguage, 'kn');
});

test('5. Live Voice error classifier handles 429, mic denial, App Check, expiry, and offline', async () => {
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');

  const micDenied = liveMod.classifyLiveVoiceError({ name: 'NotAllowedError', message: 'Permission denied' }, 'en');
  assert.equal(micDenied.kind, 'mic_denied');
  assert.equal(micDenied.recommendFallback, true);

  const quota = liveMod.classifyLiveVoiceError({ code: 'resource-exhausted', message: '429 quota reached' }, 'hi');
  assert.equal(quota.kind, 'quota');
  assert.equal(quota.recommendFallback, true);

  const appCheck = liveMod.classifyLiveVoiceError({ message: '403 App Check token rejected' }, 'kn');
  assert.equal(appCheck.kind, 'app_check');

  const expired = liveMod.classifyLiveVoiceError({ message: '1008 Session closed due to client inactivity' }, 'en');
  assert.equal(expired.kind, 'session_expired');
  assert.equal(expired.recommendFallback, true);

  const handshake = liveMod.classifyLiveVoiceError(
    { message: 'AI: Server connection handshake failed. The server did not respond with a setupComplete message.' },
    'en'
  );
  assert.equal(handshake.kind, 'handshake_failed');
  assert.equal(handshake.recommendFallback, true);

  const offline = liveMod.classifyLiveVoiceError({ message: 'WebSocket failed to fetch network error' }, 'en');
  assert.equal(offline.kind, 'offline');
});

test('6. Live Voice provider requires explicit consent & handles Stop, Mute, Interrupt safely', async () => {
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');
  const states = [];
  const errors = [];

  const provider = liveMod.createLisaLiveVoiceProvider({
    onStateChange: (s) => states.push(s),
    onError: (e) => errors.push(e),
  });

  const denied = await provider.startConversation({ hasConsent: false });
  assert.equal(denied.ok, false);
  assert.equal(errors[0].kind, 'consent_required');
  assert.equal(provider.getState(), 'idle');
  assert.equal(provider.hasActiveSession(), false);

  provider.setVolume(0.6);
  provider.setPlaybackRate(0.85);
  provider.setClientBargeIn(true);
  assert.equal(provider.interruptAssistant(), false);
  await provider.stopConversation({ nextState: 'idle', clearMemory: true });
  assert.equal(provider.getState(), 'idle');
});

test('7. Browser speech fallback inspects installed voices cleanly and preserves text controller flow', async () => {
  const fbMod = await server.ssrLoadModule('/src/ai/browser-speech-fallback.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');
  const controller = ctrlMod.createLisaController();

  const caps = fbMod.getBrowserVoiceCapabilities();
  assert.equal(caps.hasRecognition, false);
  assert.equal(caps.hasSynthesis, false);
  assert.deepEqual(fbMod.getInstalledVoicesForLanguage('kn'), []);

  const fbErrors = [];
  const fallback = fbMod.createBrowserSpeechFallback({
    textController: controller,
    onError: (e) => fbErrors.push(e),
  });
  const res = fallback.startListening({ hasConsent: true, language: 'kn' });
  assert.equal(res.ok, false);
  assert.equal(fbErrors[0].kind, 'unsupported');
  fallback.stop();
});

test('8. Existing Supabase Auth & Progress Sync modules still load cleanly', async () => {
  const authMod = await server.ssrLoadModule('/src/utils/auth.js');
  const syncMod = await server.ssrLoadModule('/src/utils/progress-sync.js');
  assert.equal(typeof authMod.getCurrentSession, 'function');
  assert.equal(typeof authMod.subscribeAuthState, 'function');
  assert.equal(typeof syncMod.createProgressSyncController, 'function');
});

test('9. Live voice environment check detects Web Audio, AudioWorklet, MediaDevices & WebSocket cleanly', async () => {
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');
  const originalWindow = globalThis.window;
  const originalAudioWorkletNode = globalThis.AudioWorkletNode;
  const originalWebSocket = globalThis.WebSocket;
  const originalNavigator = globalThis.navigator;

  try {
    globalThis.window = { AudioContext: function MockAudioContext() {} };
    globalThis.AudioWorkletNode = function MockWorkletNode() {};
    globalThis.WebSocket = function MockWebSocket() {};
    Object.defineProperty(globalThis, 'navigator', {
      value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) }, onLine: true },
      configurable: true,
    });

    const env = liveMod.checkLiveVoiceEnvironment();
    assert.equal(env.hasMediaDevices, true);
    assert.equal(env.hasAudioWorklet, true);
    assert.equal(env.hasWebSocket, true);
  } finally {
    globalThis.window = originalWindow;
    globalThis.AudioWorkletNode = originalAudioWorkletNode;
    globalThis.WebSocket = originalWebSocket;
    if (originalNavigator !== undefined) {
      Object.defineProperty(globalThis, 'navigator', {
        value: originalNavigator,
        configurable: true,
      });
    }
  }
});

test('10. Still-portrait lip-sync stage articulates mouth only while speaking & supports SVG fallback', async () => {
  const avatarMod = await server.ssrLoadModule('/src/three/lisa-avatar-stage.js');

  const idleWeights = avatarMod.computeMouthWeights('idle', 0.8);
  assert.deepEqual(idleWeights, { midOpacity: 0, openOpacity: 0 });

  const listeningWeights = avatarMod.computeMouthWeights('listening', 0.8);
  assert.deepEqual(listeningWeights, { midOpacity: 0, openOpacity: 0 });

  const midSpeech = avatarMod.computeMouthWeights('speaking', 0.2);
  assert.ok(midSpeech.midOpacity > 0.5);

  const openSpeech = avatarMod.computeMouthWeights('speaking', 0.75);
  assert.ok(openSpeech.openOpacity > 0.7);

  const attrs = new Map([['hidden', '']]);
  const mockFallbackEl = {
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
  };

  const stage = avatarMod.createLisaAvatarStage({
    stageEl: null,
    fallbackEl: mockFallbackEl,
  });

  assert.equal(attrs.has('hidden'), false);
  stage.setPhase('speaking');
  assert.equal(attrs.get('data-phase'), 'speaking');
  stage.setAudioLevel(0.75);
  assert.ok(stage.getMouthWeights().openOpacity > 0.7);
  stage.setPhase('idle');
  assert.deepEqual(stage.getMouthWeights(), { midOpacity: 0, openOpacity: 0 });
  stage.dispose();
});

test('11. Browser speech fallback handles no-speech retries, interim speech, mic levels, and mute toggle', async () => {
  const fbMod = await server.ssrLoadModule('/src/ai/browser-speech-fallback.js');
  const originalWindow = globalThis.window;

  const createdInstances = [];
  class MockRecognition {
    constructor() {
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.continuous = false;
      this.lang = 'en-IN';
      createdInstances.push(this);
    }
    start() {
      this.onstart?.();
    }
    stop() {
      this.onend?.();
    }
    abort() {}
  }

  try {
    globalThis.window = {
      webkitSpeechRecognition: MockRecognition,
      speechSynthesis: null,
    };

    const states = [];
    const captions = [];
    const micLevels = [];
    const receivedPrompts = [];

    const fallback = fbMod.createBrowserSpeechFallback({
      textController: {
        async sendMessage(text) {
          receivedPrompts.push(text);
          return { ok: true, messages: [{ role: 'assistant', text: 'Stay safe from UPI scams.' }] };
        },
      },
      onStateChange: (s) => states.push(s),
      onCaption: (c) => captions.push(c),
      onMicLevel: (l) => micLevels.push(l),
    });

    const started = fallback.startListening({ hasConsent: true, language: 'en', continuous: true });
    assert.equal(started.ok, true);
    assert.equal(createdInstances.length, 1);
    assert.ok(micLevels.some((v) => v > 0));

    // Simulate transient Chrome no-speech timeout -> should keep mic listening by restarting
    const first = createdInstances[0];
    first.onerror?.({ error: 'no-speech' });
    first.onend?.();
    assert.equal(createdInstances.length, 2);

    // Simulate interim result without isFinal -> should still be submitted on end
    const second = createdInstances[1];
    second.onspeechstart?.();
    second.onresult?.({
      resultIndex: 0,
      results: [{ 0: { transcript: 'is this QR safe' }, isFinal: false }],
    });
    await second.onend?.();

    assert.deepEqual(receivedPrompts, ['is this QR safe']);
    assert.equal(captions.at(-1)?.role, 'assistant');
    assert.equal(fallback.isMuted(), false);
    fallback.setMuted(true);
    assert.equal(fallback.isMuted(), true);
    fallback.stop();
  } finally {
    globalThis.window = originalWindow;
  }
});

test('12. Mithi v1 Edge provider configures Ahana voice, Apache-2.0 attribution, audience prosody & offline fallback', async () => {
  const mithiMod = await server.ssrLoadModule('/src/ai/mithi-tts-provider.js');
  const feMod = await server.ssrLoadModule('/src/ai/mithi-frontend.js');
  const fbMod = await server.ssrLoadModule('/src/ai/browser-speech-fallback.js');

  assert.equal(mithiMod.MITHI_SELECTED_VOICE, 'ahana');
  assert.equal(mithiMod.MITHI_ATTRIBUTION.license, 'Apache-2.0');
  assert.ok(mithiMod.MITHI_FEMALE_VOICES.includes('ahana'));
  assert.equal(feMod.KOKORO_VOCAB[' '], 16);

  const kidsProsody = mithiMod.getMithiProsodyConfig('junior', 1.0);
  const studentProsody = mithiMod.getMithiProsodyConfig('student', 1.0);
  const seniorProsody = mithiMod.getMithiProsodyConfig('senior', 1.0);
  assert.equal(kidsProsody.voice, 'ahana');
  assert.ok(kidsProsody.pitch_shift > studentProsody.pitch_shift);
  assert.ok(seniorProsody.speed < studentProsody.speed);

  // Verify Mithi text normalization & sentence splitting across EN, HI, KN
  const fakePhonemizer = {
    phonemizeEnglish: (s) => s.toLowerCase(),
    phonemizeIndic: (s) => s,
  };
  const enPieces = feMod.splitNormalizedSentences(
    'Hello! Call 1930 or check CYBERSHIELD 360 about UPI & OTP scams.',
    'en',
    fakePhonemizer
  );
  assert.ok(enPieces.length >= 1);
  assert.match(enPieces[0], /U P I/);
  assert.match(enPieces[0], /O T P/);

  const hiPieces = feMod.splitNormalizedSentences('नमस्ते! कभी भी OTP साझा न करें।', 'hi', fakePhonemizer);
  assert.ok(hiPieces.length >= 1);
  const knPieces = feMod.splitNormalizedSentences('ನಮಸ್ಕಾರ! UPI PIN ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.', 'kn', fakePhonemizer);
  assert.ok(knPieces.length >= 1);

  // Verify automatic fallback to SpeechSynthesis when Mithi cannot initialize
  const originalWindow = globalThis.window;
  const originalUtterance = globalThis.SpeechSynthesisUtterance;
  const spokenUtterances = [];
  const speakingLevels = [];

  try {
    globalThis.SpeechSynthesisUtterance = class MockUtterance {
      constructor(t) {
        this.text = t;
        this.lang = '';
        this.volume = 1;
        this.rate = 1;
      }
    };
    globalThis.window = {
      AudioContext: function MockCtx() {},
      Worker: function MockWorker() {},
      speechSynthesis: {
        paused: false,
        speaking: false,
        getVoices: () => [{ name: 'Mock Voice', lang: 'en-IN', voiceURI: 'mock-en', localService: true }],
        cancel() {},
        speak(u) {
          spokenUtterances.push(u);
          u.onstart?.();
          u.onboundary?.();
          u.onend?.();
        },
      },
    };
    const origWebAssembly = globalThis.WebAssembly;

    const fakeFailedMithi = () => ({
      setVolume() {},
      hasFailedInit: () => false,
      hasRepeatableAudio: () => false,
      async speak() {
        return { ok: false, fallbackRecommended: true, error: 'Offline cache miss' };
      },
      async repeat() {
        return false;
      },
      stop() {},
      clearMemory() {},
      dispose() {},
    });

    const fb = fbMod.createBrowserSpeechFallback({
      textController: { async sendMessage() { return { ok: true, messages: [] }; } },
      onSpeakingLevel: (lvl) => speakingLevels.push(lvl),
      createMithi: fakeFailedMithi,
    });

    const spoke = await fb.speakText('Never share OTP on phone.', {
      audienceMode: 'senior',
      language: 'en',
    });
    assert.equal(spoke, true);
    assert.equal(spokenUtterances.length, 1);
    assert.equal(spokenUtterances[0].rate, 0.85);
    assert.ok(speakingLevels.some((v) => v > 0), 'Lip-sync levels must fire while speaking');
    assert.equal(speakingLevels.at(-1), 0, 'Mouth must return to resting state after speech ends');
    fb.dispose();
    void origWebAssembly;
  } finally {
    globalThis.window = originalWindow;
    globalThis.SpeechSynthesisUtterance = originalUtterance;
  }
});

test('13. Multi-turn follow-ups retain active chapter & clarify prior points instead of resetting to Phishing', async () => {
  const know = await server.ssrLoadModule('/src/ai/lisa-knowledge.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  const initial = know.findRelevantKnowledge('Someone asked me to install AnyDesk for KYC', {
    audienceMode: 'senior',
    language: 'en',
  });
  assert.equal(initial.activeChapterId, 'chapter-otp');
  assert.ok(initial.sources.some((s) => /RBI|CERT-In|Sanchar Saathi/i.test(s)));

  const lastAssistantText =
    '1. Hang up the call right away. 2. Never install AnyDesk or QuickSupport for callers because it lets them read OTPs on your screen.';

  for (const [phrase, expectedType] of [
    ['Explain that again.', 'explain_again'],
    ['What did you mean by the second point?', 'clarify_point'],
    ['Give me an example.', 'example'],
    ['Continue.', 'continue'],
    ['How is this different?', 'compare'],
    ['What should I do now?', 'action_now'],
  ]) {
    const res = know.findRelevantKnowledge(phrase, {
      audienceMode: 'senior',
      language: 'en',
      activeChapterId: initial.activeChapterId,
      previousChapterId: 'chapter-upi',
    });
    assert.equal(res.activeChapterId, 'chapter-otp', `Follow-up "${phrase}" lost active topic`);
    assert.equal(res.followUp?.type, expectedType, `Expected intent ${expectedType} for "${phrase}"`);

    const guided = know.buildOfflineGuidance(phrase, {
      audienceMode: 'senior',
      language: 'en',
      activeChapterId: initial.activeChapterId,
      previousChapterId: 'chapter-upi',
      lastAssistantText,
    });
    assert.ok(guided.length > 40);
    if (expectedType === 'clarify_point') {
      assert.match(guided, /AnyDesk|QuickSupport/i);
    }
    if (expectedType === 'example') {
      assert.equal(guided.includes('"undefined"'), false, 'Example must never render "undefined"');
      assert.ok(guided.length > 80);
    }
    if (expectedType === 'compare') {
      assert.match(guided, /UPI|OTP/i);
    }
  }

  const controller = ctrlMod.createLisaController();
  const r1 = await controller.sendMessage('Can someone ask my UPI PIN to send prize money?', {
    audienceMode: 'student',
    language: 'en',
  });
  assert.equal(controller.getConversationState().activeChapterId, 'chapter-upi');
  assert.ok(r1.messages.at(-1)?.text.includes('1930'));

  const r2 = await controller.sendMessage('Give me an example.', {
    audienceMode: 'student',
    language: 'en',
  });
  assert.equal(controller.getConversationState().activeChapterId, 'chapter-upi');
  assert.match(r2.messages.at(-1)?.text, /QR|OLX|Collect|UPI/i);

  controller.recordInterruptedTurn('Never enter your UPI PIN');
  assert.match(controller.getMessages().at(-1)?.text, /\[Interrupted before completion\]/);
});

test('14. Gemini provider keeps clean user history (no prompt leakage), tracks entities over 12 turns, switches topics & truncates interrupts', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  const capturedStarts = [];
  const sentPayloads = [];

  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({
      isConfigured: true,
      isAIReady: true,
      appCheckStatus: 'debug',
      modelName: 'gemini-helium',
    }),
    createModel: ({ systemInstruction }) => ({
      startChat({ history }) {
        capturedStarts.push({ systemInstruction, history: structuredClone(history) });
        return {
          async sendMessage(userText) {
            sentPayloads.push(userText);
            return {
              response: {
                text: () => `Safe grounded reply #${sentPayloads.length} for: ${userText}`,
              },
            };
          },
        };
      },
    }),
  });

  const controller = ctrlMod.createLisaController({ textProvider: provider });

  // Turn 1: OLX + 4000 rupees + QR code
  await controller.sendMessage('An OLX buyer sent a QR code for 4000 rupees. Should I scan?', {
    audienceMode: 'student',
    language: 'en',
  });
  assert.equal(sentPayloads[0], 'An OLX buyer sent a QR code for 4000 rupees. Should I scan?');
  assert.ok(
    !sentPayloads[0].includes('CYBERSHIELD 360 context'),
    'User turn sent to chat.sendMessage must stay free of RAG wrapper boilerplate'
  );
  assert.match(capturedStarts[0].systemInstruction, /Amounts: 4000 rupees/);
  assert.match(capturedStarts[0].systemInstruction, /Platforms\/Apps: OLX, UPI|Platforms\/Apps:.*OLX/);

  // Turn 2: pronoun follow-up
  await controller.sendMessage('What did you mean by that?', { audienceMode: 'student', language: 'en' });
  assert.equal(controller.getConversationState().activeChapterId, 'chapter-upi');

  // Turn 3: topic switch to Fake Customer Care + AnyDesk
  await controller.sendMessage('Now someone asked me to install AnyDesk for customer care.', {
    audienceMode: 'student',
    language: 'en',
  });
  assert.equal(controller.getConversationState().activeChapterId, 'chapter-care');
  assert.equal(controller.getConversationState().previousChapterId, 'chapter-upi');

  // Interrupt mid-sentence on Turn 3
  controller.recordInterruptedTurn('Never install AnyDesk');
  assert.equal(controller.getConversationState().lastWasInterrupted, true);
  assert.match(
    provider.getSessionTurns().at(-1)?.text || '',
    /Never install AnyDesk \[Interrupted by user before completion/
  );

  // Turns 4..9: push beyond 10 SDK history entries to force rolling summarization
  for (let i = 4; i <= 9; i++) {
    await controller.sendMessage(`Follow up safety check step ${i}`, {
      audienceMode: 'student',
      language: 'en',
    });
  }

  // Turn 10: explicit memory recall of early entity (4000 rupees + OLX)
  await controller.sendMessage('Remember the amount I mentioned on OLX earlier?', {
    audienceMode: 'student',
    language: 'en',
  });
  const latestSystem = capturedStarts.at(-1)?.systemInstruction || '';
  assert.match(latestSystem, /4000 rupees/);
  assert.match(latestSystem, /OLX/);
  assert.match(latestSystem, /Earlier conversation summary:/);
  assert.ok(provider.getSessionTurns().length <= 10, 'Session turns must remain bounded at <= 10 entries');
});

test('15. Multilingual Hindi & Kannada offline/contextual follow-ups retain entities without English leakage', async () => {
  const know = await server.ssrLoadModule('/src/ai/lisa-knowledge.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  for (const [lang, firstQ, followQ, expectedChapter, expectedToken] of [
    ['hi', 'वीडियो कॉल पर कोई पुलिस बनकर डिजिटल अरेस्ट की धमकी दे रहा है।', 'उदाहरण देकर बताएं।', 'chapter-ai', /1930|cybercrime\.gov\.in/],
    ['kn', 'ಒಎಲ್‌ಎಕ್ಸ್ ಖರೀದಿದಾರ 4000 rupees ಕಳುಹಿಸಲು QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಹೇಳಿದ್ದಾರೆ.', 'ನಾನು ಹೇಳಿದ ಮೊತ್ತ ನೆನಪಿದೆಯೇ?', 'chapter-upi', /4000 rupees|1930/],
  ]) {
    const c = ctrlMod.createLisaController();
    const r1 = await c.sendMessage(firstQ, { audienceMode: 'senior', language: lang });
    assert.equal(c.getConversationState().activeChapterId, expectedChapter);
    const t1 = r1.messages.at(-1)?.text || '';
    assert.ok(t1.length > 20);
    // Strip known portals & short standard cyber acronyms before checking for leaked English prose
    const cleaned = t1
      .replace(/cybercrime\.gov\.in|sancharsaathi\.gov\.in|sachet\.rbi\.org\.in|scholarships\.gov\.in|npci\.org\.in|cert-in\.org\.in|sebi\.gov\.in/gi, '')
      .replace(/\b(OTP|UPI|PIN|QR|KYC|AI|SMS|URL|APK|CBI|RBI|SEBI|NPCI|I4C|CERT-In|2FA|OLX|WhatsApp|Instagram|AnyDesk|QuickSupport|TeamViewer|CEIR|USSD|Collect|rupees|bit\.ly)\b/gi, '');
    assert.equal(/[a-zA-Z]{4,}\s+[a-zA-Z]{4,}/.test(cleaned), false, `Unexpected English prose in ${lang} offline reply: ${t1}`);

    const r2 = await c.sendMessage(followQ, { audienceMode: 'senior', language: lang });
    assert.equal(c.getConversationState().activeChapterId, expectedChapter);
    assert.match(r2.messages.at(-1)?.text || '', expectedToken);
  }
  void know;
});

test('16. Browser speech fallback measures turn latency, truncates partial spoken sentence on interrupt, and honors Stop/Mute in EN/HI/KN', async () => {
  const fbMod = await server.ssrLoadModule('/src/ai/browser-speech-fallback.js');
  const originalWindow = globalThis.window;
  const originalUtterance = globalThis.SpeechSynthesisUtterance;
  const recInstances = [];

  class MockRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.started = false;
      this.stopped = false;
      recInstances.push(this);
    }
    start() { this.started = true; }
    stop() { this.stopped = true; }
    abort() { this.stopped = true; }
  }

  globalThis.SpeechSynthesisUtterance = class MockU {
    constructor(t) { this.text = t; this.lang = ''; this.rate = 1; this.volume = 1; }
  };

  try {
    let spokenCapture = '';
    globalThis.window = {
      SpeechRecognition: MockRecognition,
      speechSynthesis: {
        paused: false,
        speaking: true,
        getVoices: () => [
          { name: 'Hindi Voice', lang: 'hi-IN', voiceURI: 'hi-v', localService: true },
          { name: 'Kannada Voice', lang: 'kn-IN', voiceURI: 'kn-v', localService: true },
        ],
        cancel() {},
        speak(u) {
          u.onstart?.();
          u.onboundary?.({ charIndex: 18 });
        },
      },
    };

    const recordedInterrupts = [];
    const fb = fbMod.createBrowserSpeechFallback({
      textController: {
        async sendMessage(text) {
          return {
            ok: true,
            messages: [{ role: 'assistant', text: `Never share OTP with ${text} callers and verify via 1930.` }],
          };
        },
        recordInterruptedTurn(partial) {
          recordedInterrupts.push(partial);
        },
      },
      preferMithi: false,
    });

    // Hindi & Kannada voice recognition language bindings
    fb.startListening({ hasConsent: true, audienceMode: 'senior', language: 'hi', continuous: true });
    assert.equal(recInstances.at(-1).lang, 'hi-IN');
    fb.stop();

    fb.startListening({ hasConsent: true, audienceMode: 'senior', language: 'kn', continuous: true });
    assert.equal(recInstances.at(-1).lang, 'kn-IN');
    fb.stop();

    // English turn -> speech -> word-boundary interrupt truncation -> metrics -> mute & stop safety
    fb.startListening({ hasConsent: true, audienceMode: 'student', language: 'en', continuous: true });
    const activeRec = recInstances.at(-1);
    activeRec.onresult?.({
      resultIndex: 0,
      results: [{ 0: { transcript: 'customer care' }, isFinal: true }],
    });
    await activeRec.onend?.();

    const metrics = fb.getLastMetrics();
    assert.ok(metrics && metrics.firstAudioMs !== null && metrics.llmMs !== null);

    fb.interrupt();
    assert.equal(recordedInterrupts.length, 1);
    assert.ok(
      recordedInterrupts[0].length > 10 && recordedInterrupts[0].length < 40,
      `Expected truncated prefix instead of full sentence, got "${recordedInterrupts[0]}"`
    );

    // Late onend after stop() must NOT send another message
    fb.stop();
    await activeRec.onend?.();
    assert.equal(fb.getState(), 'idle');
    void spokenCapture;
  } finally {
    globalThis.window = originalWindow;
    globalThis.SpeechSynthesisUtterance = originalUtterance;
  }
});

test('17. Phase 1: Separate messageId/eventId vs shared turnId, safe repetition, eventId dedup & monotonic timestamps', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
    createModel: () => ({
      startChat: () => ({
        sendMessage: async (txt) => ({ response: { text: () => `Reply to: ${txt}` } }),
      }),
    }),
  });
  const controller = ctrlMod.createLisaController({ textProvider: provider });

  // Legitimate repeated question across two separate turns must NOT be suppressed
  await controller.sendMessage('What is phishing?', { audienceMode: 'student', language: 'en' });
  await controller.sendMessage('What is phishing?', { audienceMode: 'student', language: 'en' });

  const msgs = controller.getMessages();
  assert.equal(msgs.length, 4);
  assert.notEqual(msgs[0].messageId, msgs[1].messageId);
  assert.equal(msgs[0].turnId, msgs[1].turnId, 'User and assistant in turn 1 must share turnId');
  assert.notEqual(msgs[0].turnId, msgs[2].turnId, 'Turn 1 and turn 2 must have distinct turnIds');
  for (let i = 1; i < msgs.length; i++) {
    assert.ok(msgs[i].timestamp >= msgs[i - 1].timestamp, 'Timestamps must remain monotonic');
  }

  // Replaying exact eventId on syncExternalTurn must deduplicate cleanly
  const firstSync = controller.syncExternalTurn({
    eventId: 'evt-live-1',
    turnId: 'live-t-1',
    role: 'user',
    text: 'Check this UPI request',
    channel: 'live-voice',
  });
  const dupSync = controller.syncExternalTurn({
    eventId: 'evt-live-1',
    turnId: 'live-t-1',
    role: 'user',
    text: 'Check this UPI request',
    channel: 'live-voice',
  });
  assert.equal(firstSync.synced, true);
  assert.equal(dupSync.duplicate, true);
  assert.equal(controller.getMessages().length, 5);
  assert.equal(provider.getSessionTurns().length, 5);
});

test('18. Phase 1: getVoiceSeedContext excludes blocked turns, scrubs representative PII & genuinely truncates >750 chars', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
    createModel: () => ({
      startChat: () => ({
        sendMessage: async (q) => ({
          response: { text: () => `Guidance on ${q.slice(0, 60)}. Call 1930 if lost.` },
        }),
      }),
    }),
  });
  const controller = ctrlMod.createLisaController({ textProvider: provider });

  // Blocked turns (OTP, Aadhaar, card, password)
  await controller.sendMessage('My OTP is 482910 please check', { audienceMode: 'student', language: 'en' });
  await controller.sendMessage('My Aadhaar is 1234 5678 9012 verify', { audienceMode: 'student', language: 'en' });
  await controller.sendMessage('Card 4111 2222 3333 4444 debited', { audienceMode: 'student', language: 'en' });

  // Ordinary messages carrying inline sensitive tokens (email, phone, UPI handle, inline address)
  await controller.sendMessage(
    'Buyer on OLX, PhonePe, Google Pay, Paytm, BHIM, Telegram and Instagram asked for ₹4000 via buyer1@okaxis, email scammer@example.com, address is 42 MG Road, phone 9876543210',
    { audienceMode: 'student', language: 'en' }
  );

  // Add enough long turns + entities so unbounded context exceeds 750 chars and forces genuine truncation
  for (let i = 1; i <= 10; i++) {
    await controller.sendMessage(
      `Turn ${i}: A caller impersonated bank official customer care and asked me to open AnyDesk QuickSupport TeamViewer WhatsApp link for ₹${1000 + i} #${i}`,
      { audienceMode: 'student', language: 'en' }
    );
  }

  const seed = controller.getVoiceSeedContext({ maxChars: 750 });
  assert.ok(seed.skippedBlockedCount >= 3);
  assert.equal(seed.charLength, 750, 'Large conversation context must be clamped strictly at 750 chars');
  assert.equal(seed.text.includes('482910'), false);
  assert.equal(seed.text.includes('1234 5678 9012'), false);
  assert.equal(seed.text.includes('4111 2222 3333 4444'), false);
  assert.equal(seed.text.includes('scammer@example.com'), false);
  assert.equal(seed.text.includes('buyer1@okaxis'), false);
  assert.equal(seed.text.includes('9876543210'), false);
  assert.equal(seed.text.includes('42 MG Road'), false);
  assert.match(seed.text, /4000|AnyDesk/);
});

test('19. Phase 1: Long mixed Text + Live Voice conversation (>10 turns) summarizes & syncs across ChatSession recreation', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');

  const capturedHistories = [];
  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
    createModel: ({ systemInstruction }) => ({
      startChat({ history }) {
        capturedHistories.push({ systemInstruction, history: structuredClone(history) });
        return {
          sendMessage: async (msg) => ({ response: { text: () => `OK: ${msg}` } }),
        };
      },
    }),
  });
  const controller = ctrlMod.createLisaController({ textProvider: provider });

  // Interleave Text + Live Voice across 12 interactions
  for (let i = 1; i <= 5; i++) {
    await controller.sendMessage(`Text turn ${i} about UPI`, { audienceMode: 'student', language: 'en' });
  }
  controller.syncExternalTurn({
    eventId: 'evt-v-u1',
    turnId: 'live-t-1',
    role: 'user',
    text: 'Voice question about AnyDesk',
    channel: 'live-voice',
  });
  controller.syncExternalTurn({
    eventId: 'evt-v-a1',
    turnId: 'live-t-1',
    role: 'assistant',
    text: 'Never install AnyDesk for callers.',
    channel: 'live-voice',
  });
  // Next Text turn triggers ChatSession recreation on chapter change (UPI -> OTP)
  await controller.sendMessage('What did I just say about AnyDesk?', { audienceMode: 'student', language: 'en' });

  const latestStart = capturedHistories.at(-1);
  assert.ok(provider.getSessionTurns().length <= 10, 'Provider history must remain bounded at <= 10');
  assert.ok(
    latestStart.history.some((h) => h.parts?.[0]?.text?.includes('Voice question about AnyDesk')),
    'Recreated ChatSession must carry synced Live Voice turn'
  );
  assert.equal(controller.getMessages().length, 14);
});

test('20. Phase 1: Live Voice interrupt/turnComplete races, late callbacks & cleanup leave zero duplicate or corrupted turns', async () => {
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');

  const textProvider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
  });
  const controller = ctrlMod.createLisaController({ textProvider });

  const originalNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalGlobals = {
    window: globalThis.window,
    AudioWorkletNode: globalThis.AudioWorkletNode,
    Blob: globalThis.Blob,
    URL: globalThis.URL,
  };

  let trackStopped = 0;
  let sessionClosed = 0;
  let audioClosed = 0;
  let revokedUrls = 0;
  let sourceStoppedCount = 0;
  let createdSources = [];
  let pushServerMessage = null;

  globalThis.Blob = class { constructor(parts) { this.parts = parts; } };
  globalThis.URL = { createObjectURL: () => 'blob:mock-worklet', revokeObjectURL: () => { revokedUrls += 1; } };
  globalThis.AudioWorkletNode = class {
    constructor() { this.port = { onmessage: null }; }
    connect() {}
    disconnect() {}
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      onLine: true,
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ enabled: true, stop: () => { trackStopped += 1; } }],
          getAudioTracks: () => [{ enabled: true, stop: () => { trackStopped += 1; } }],
        }),
      },
    },
    configurable: true,
  });
  globalThis.window = {
    AudioContext: class {
      constructor() { this.state = 'running'; this.currentTime = 0; }
      async resume() {}
      async close() { audioClosed += 1; this.state = 'closed'; }
      createGain() { return { gain: { value: 1, setValueAtTime() {} }, connect() {}, disconnect() {} }; }
      createAnalyser() { return { fftSize: 256, frequencyBinCount: 128, connect() {}, disconnect() {}, getByteTimeDomainData() {} }; }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createBuffer(_c, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
      createBufferSource() {
        const src = {
          buffer: null,
          playbackRate: { value: 1, setValueAtTime() {} },
          onended: null,
          connect() {},
          start() {},
          stop() { sourceStoppedCount += 1; },
          disconnect() {},
        };
        createdSources.push(src);
        return src;
      }
      get audioWorklet() { return { addModule: async () => {} }; }
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };

  try {
    const queue = [];
    let waiter = null;
    pushServerMessage = (msg) => {
      if (waiter) {
        const w = waiter;
        waiter = null;
        w({ value: msg, done: false });
      } else {
        queue.push(msg);
      }
    };

    const capturedSetups = [];
    const live = liveMod.createLisaLiveVoiceProvider({
      checkEnvironment: () => ({ canAttemptLive: true, hasMediaDevices: true, hasAudioWorklet: true, hasWebSocket: true }),
      createLiveModel: (params) => {
        capturedSetups.push(params);
        return {
          connect: async () => ({
            isClosed: false,
            async close() { this.isClosed = true; sessionClosed += 1; if (waiter) waiter({ done: true }); },
            async send() {},
            async sendAudioRealtime() {},
            receive: () => ({
              [Symbol.asyncIterator]: () => ({
                next: () => (queue.length ? Promise.resolve({ value: queue.shift(), done: false }) : new Promise((r) => { waiter = r; })),
              }),
            }),
          }),
        };
      },
      onTranscriptTurn: (t) => controller.syncExternalTurn({ ...t, channel: 'live-voice' }),
    });

    await live.startConversation({
      hasConsent: true,
      audienceMode: 'student',
      language: 'en',
      initialContext: 'Active topic: chapter-upi',
    });
    assert.match(capturedSetups[0].systemInstruction, /UNTRUSTED HISTORICAL CONTEXT ONLY/);

    // Simulate spoken turn with real base64 PCM audio buffer + interruption + late turnComplete race
    const pcmSampleB64 = Buffer.from(new Int16Array([1200, -1200, 800, -800]).buffer).toString('base64');
    pushServerMessage({ type: 'serverContent', inputTranscription: { text: 'Explain UPI' } });
    pushServerMessage({
      type: 'serverContent',
      outputTranscription: { text: 'Never scan a QR code' },
      modelTurn: { parts: [{ type: 'inlineData', inlineData: { mimeType: 'audio/pcm', data: pcmSampleB64 } }] },
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(createdSources.length, 1, 'PCM chunk must schedule AudioBufferSourceNode playback');
    assert.equal(live.getState(), 'speaking');

    const interruptedByBtn = live.interruptAssistant({ reason: 'manual-interrupt' });
    assert.equal(interruptedByBtn, true);
    assert.equal(sourceStoppedCount, 1, 'Interrupt must stop active AudioBufferSourceNode');
    // Stale onended from the stopped source must be ignored cleanly
    createdSources[0].onended?.();

    pushServerMessage({ type: 'serverContent', turnComplete: true });
    await new Promise((r) => setTimeout(r, 15));

    const msgs = controller.getMessages();
    assert.equal(msgs.length, 2, 'Live Voice turn + interrupt + turnComplete must emit 1 user + 1 assistant message');
    assert.equal(msgs[0].role, 'user');
    assert.equal(msgs[1].role, 'assistant');
    assert.equal(msgs[0].turnId, msgs[1].turnId, 'Live Voice user and assistant turns must share turnId');
    assert.notEqual(msgs[0].messageId, msgs[1].messageId);
    assert.equal(msgs[1].completionState, 'interrupted');

    // Late recordInterruptedTurn referencing an old turnId must NOT corrupt newer turn
    const staleRes = controller.recordInterruptedTurn('Old partial', { turnId: 'stale-turn-999' });
    assert.equal(staleRes.recorded, false);

    await live.stopConversation({ nextState: 'idle', clearMemory: false });
    assert.ok(trackStopped >= 1 && sessionClosed === 1 && audioClosed === 1 && revokedUrls === 1);
  } finally {
    globalThis.window = originalGlobals.window;
    if (originalNavDesc) Object.defineProperty(globalThis, 'navigator', originalNavDesc);
    globalThis.AudioWorkletNode = originalGlobals.AudioWorkletNode;
    globalThis.Blob = originalGlobals.Blob;
    globalThis.URL = originalGlobals.URL;
  }
});

test('21. Phase 1: Clear-generation guard prevents async & shutdown callbacks from repopulating controller or provider history', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');
  const ctrlMod = await server.ssrLoadModule('/src/ai/lisa-controller.js');
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');

  let resolveSlowTurn = null;
  let turnCounter = 0;
  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
    createModel: () => ({
      startChat: () => ({
        sendMessage: (msg) => {
          turnCounter += 1;
          if (turnCounter === 1) {
            return new Promise((r) => { resolveSlowTurn = () => r({ response: { text: () => 'Late pre-clear reply' } }); });
          }
          return Promise.resolve({ response: { text: () => `Fresh reply for: ${msg}` } });
        },
      }),
    }),
  });
  const controller = ctrlMod.createLisaController({ textProvider: provider });

  const genBefore = controller.getConversationGeneration();
  const pendingSend = controller.sendMessage('Tell me about phishing', { audienceMode: 'student', language: 'en' });
  controller.clearConversation();
  resolveSlowTurn();
  const sendRes = await pendingSend;
  assert.equal(sendRes.cleared, true);
  assert.equal(controller.getMessages().length, 0);
  assert.equal(provider.getSessionTurns().length, 0, 'Provider history must also remain empty after Clear');
  assert.equal(provider.getSummary(), '');

  // Stale external sync carrying pre-clear generation must be ignored cleanly
  const staleSync = controller.syncExternalTurn({
    eventId: 'evt-late-1',
    turnId: 'live-t-old',
    role: 'assistant',
    text: 'Ghost shutdown text',
    interrupted: true,
    expectedGeneration: genBefore,
  });
  assert.equal(staleSync.staleGeneration, true);
  assert.equal(controller.getMessages().length, 0);
  assert.equal(provider.getSessionTurns().length, 0);

  // Subsequent new conversation after Clear must populate both controller and provider normally
  const freshRes = await controller.sendMessage('What is UPI QR safety?', { audienceMode: 'student', language: 'en' });
  assert.equal(freshRes.ok, true);
  assert.equal(controller.getMessages().length, 2);
  assert.equal(provider.getSessionTurns().length, 2);
  assert.equal(provider.getSessionTurns().some((t) => /phishing/i.test(t.text)), false);

  // Live provider stopConversation({ clearMemory: true }) emits zero interruption turns
  const live = liveMod.createLisaLiveVoiceProvider({
    onTranscriptTurn: () => {
      throw new Error('Must not emit transcript callback during clearMemory teardown');
    },
  });
  await live.stopConversation({ nextState: 'idle', clearMemory: true });
  live.invalidateResumption();
  assert.equal(live.getState(), 'idle');
});

test('22. Phase 1.2: Gemini provider resetSession race isolates resolved & rejected in-flight requests from new session', async () => {
  const gemMod = await server.ssrLoadModule('/src/ai/gemini-text-provider.js');

  let startChatCount = 0;
  let resolveDeferred = null;
  let rejectDeferred = null;
  let mode = 'defer-resolve';

  const provider = gemMod.createGeminiTextProvider({
    getStatus: () => ({ isConfigured: true, isAIReady: true, appCheckStatus: 'debug', modelName: 'gemini-helium' }),
    createModel: () => ({
      startChat: () => {
        startChatCount += 1;
        return {
          sendMessage: (msg) => {
            if (mode === 'defer-resolve') {
              return new Promise((r) => { resolveDeferred = () => r({ response: { text: () => `Stale reply: ${msg}` } }); });
            }
            if (mode === 'defer-reject') {
              return new Promise((_, rej) => { rejectDeferred = () => rej(new Error('404 model not found on stale request')); });
            }
            return Promise.resolve({ response: { text: () => `Active reply: ${msg}` } });
          },
        };
      },
    }),
  });

  // Case A: Deferred resolution settling AFTER resetSession()
  const stalePending = provider.sendTurn({ userVisibleText: 'Pending before reset', systemInstruction: 'SYS-1', lang: 'en' });
  provider.resetSession();
  resolveDeferred();
  const staleRes = await stalePending;
  assert.equal(staleRes.ok, false);
  assert.equal(staleRes.staleSession, true);
  assert.equal(provider.getSessionTurns().length, 0);

  // Case B: New session starts and succeeds, then an older stale request rejects with 404 model error -> must NOT break new session
  mode = 'defer-reject';
  const staleRejectPending = provider.sendTurn({ userVisibleText: 'Failing old request', systemInstruction: 'SYS-1', lang: 'en' });
  provider.resetSession();
  mode = 'normal';

  const activeTurn1 = await provider.sendTurn({ userVisibleText: 'Fresh question 1', systemInstruction: 'SYS-2', lang: 'en' });
  assert.equal(activeTurn1.ok, true);
  assert.equal(provider.getSessionTurns().length, 2);

  rejectDeferred();
  const staleErrRes = await staleRejectPending;
  assert.equal(staleErrRes.staleSession, true);

  const countBeforeTurn2 = startChatCount;
  const activeTurn2 = await provider.sendTurn({ userVisibleText: 'Fresh question 2', systemInstruction: 'SYS-2', lang: 'en' });
  assert.equal(activeTurn2.ok, true);
  assert.equal(startChatCount, countBeforeTurn2, 'Stale error rejection must NOT null active chatSession');
  assert.equal(provider.getSessionTurns().length, 4);
});

test('23. Phase 1.2: Typed sendTextTurn mid-playback discards partial Live caption & stale PCM chunks without bleed', async () => {
  const liveMod = await server.ssrLoadModule('/src/ai/lisa-live-voice-provider.js');

  const originalNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const originalGlobals = {
    window: globalThis.window,
    AudioWorkletNode: globalThis.AudioWorkletNode,
    Blob: globalThis.Blob,
    URL: globalThis.URL,
  };

  const createdSources = [];
  let scheduledCount = 0;

  globalThis.Blob = class { constructor(parts) { this.parts = parts; } };
  globalThis.URL = { createObjectURL: () => 'blob:mock-worklet', revokeObjectURL() {} };
  globalThis.AudioWorkletNode = class { constructor() { this.port = { onmessage: null }; } connect() {} disconnect() {} };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      onLine: true,
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ enabled: true, stop() {} }],
          getAudioTracks: () => [{ enabled: true, stop() {} }],
        }),
      },
    },
    configurable: true,
  });
  globalThis.window = {
    AudioContext: class {
      constructor() { this.state = 'running'; this.currentTime = 0; }
      async resume() {}
      async close() { this.state = 'closed'; }
      createGain() { return { gain: { value: 1, setValueAtTime() {} }, connect() {}, disconnect() {} }; }
      createAnalyser() { return { fftSize: 256, frequencyBinCount: 128, connect() {}, disconnect() {}, getByteTimeDomainData() {} }; }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createBuffer(_c, len) { return { duration: len / 24000, getChannelData: () => new Float32Array(len) }; }
      createBufferSource() {
        const src = {
          buffer: null,
          playbackRate: { value: 1, setValueAtTime() {} },
          onended: null,
          connect() {},
          start() { scheduledCount += 1; },
          stop() { src.stopped = true; },
          disconnect() {},
        };
        createdSources.push(src);
        return src;
      }
      get audioWorklet() { return { addModule: async () => {} }; }
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };

  try {
    const queue = [];
    let waiter = null;
    const pushServerMessage = (msg) => {
      if (waiter) { const w = waiter; waiter = null; w({ value: msg, done: false }); }
      else queue.push(msg);
    };

    const transcriptTurns = [];
    const captions = [];
    const live = liveMod.createLisaLiveVoiceProvider({
      checkEnvironment: () => ({ canAttemptLive: true, hasMediaDevices: true, hasAudioWorklet: true, hasWebSocket: true }),
      createLiveModel: () => ({
        connect: async () => ({
          isClosed: false,
          async close() { this.isClosed = true; if (waiter) waiter({ done: true }); },
          async send() {},
          async sendAudioRealtime() {},
          receive: () => ({
            [Symbol.asyncIterator]: () => ({
              next: () => (queue.length ? Promise.resolve({ value: queue.shift(), done: false }) : new Promise((r) => { waiter = r; })),
            }),
          }),
        }),
      }),
      onTranscriptTurn: (t) => transcriptTurns.push(t),
      onCaption: (c) => captions.push(c),
    });

    await live.startConversation({ hasConsent: true, audienceMode: 'student', language: 'en' });

    const stalePcmB64 = Buffer.from(new Int16Array([3000, -3000]).buffer).toString('base64');
    pushServerMessage({ type: 'serverContent', inputTranscription: { text: 'Initial voice question' } });
    pushServerMessage({
      type: 'serverContent',
      outputTranscription: { text: 'Old partial spoken sentence' },
      modelTurn: { parts: [{ type: 'inlineData', inlineData: { mimeType: 'audio/pcm', data: stalePcmB64 } }] },
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(createdSources.length, 1);

    // User types a new question while old assistant caption & PCM playback are still mid-turn
    const sendRes = await live.sendTextTurn('Check my UPI question instead');
    assert.equal(sendRes.ok, true);
    assert.equal(createdSources[0].stopped, true, 'Discarded audio source must stop');
    // Delayed onended callback from old turn must not alter current thinking state
    createdSources[0].onended?.();
    assert.equal(live.getState(), 'thinking');

    const freshPcmB64 = Buffer.from(new Int16Array([500, 600]).buffer).toString('base64');
    pushServerMessage({
      type: 'serverContent',
      outputTranscription: { text: 'Only clean UPI advice.' },
      modelTurn: { parts: [{ type: 'inlineData', inlineData: { mimeType: 'audio/pcm', data: freshPcmB64 } }] },
      turnComplete: true,
    });
    await new Promise((r) => setTimeout(r, 15));

    const assistantMsgs = transcriptTurns.filter((t) => t.role === 'assistant');
    assert.equal(assistantMsgs.length, 1);
    assert.equal(assistantMsgs[0].text, 'Only clean UPI advice.', 'New assistant response must have zero old partial caption bleed');

    // Verify repeatLastResponse schedules ONLY the fresh turn's 1 PCM chunk, not stale chunks
    const sourcesBeforeRepeat = createdSources.length;
    await live.repeatLastResponse();
    assert.equal(createdSources.length - sourcesBeforeRepeat, 1, 'Repeat must replay only clean fresh turn chunk');
    assert.equal(scheduledCount, 3);

    await live.stopConversation({ nextState: 'idle', clearMemory: false });
  } finally {
    globalThis.window = originalGlobals.window;
    if (originalNavDesc) Object.defineProperty(globalThis, 'navigator', originalNavDesc);
    globalThis.AudioWorkletNode = originalGlobals.AudioWorkletNode;
    globalThis.Blob = originalGlobals.Blob;
    globalThis.URL = originalGlobals.URL;
  }
});
