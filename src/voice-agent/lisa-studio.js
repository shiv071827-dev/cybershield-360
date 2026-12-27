import './lisa-studio.css';
import {
  AUDIENCE_MODES,
  INDIA_HELPLINE,
  INDIAN_LANGUAGE_CHIPS,
  JUNIOR_BUDDIES,
  LANGUAGES,
  LANGUAGE_LIST,
  MODE_LIST,
  getDefaultScenario,
  findScenario,
  resolveModeVoice,
} from './personaConfig';
import { LisaLiveSession } from './liveSession';
import { LisaBuddyRenderer } from './buddyRenderer';
import { LisaWaveformRenderer } from './waveformRenderer';
import {
  loadLisaMemory,
  saveLisaMemory,
  extractNameFromUtterance,
} from './lisaMemory.js';
import { detectScamCardTopic, getScamCard } from './scamCards.js';
import {
  MODE_QUIZZES,
  generateSafetyCertificatePng,
  analyzeSuspiciousContentLocally,
  compressImageFileClientSide,
} from './quizCertificate.js';

const BASE_URL = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

const PERSONA_META = {
  boy: {
    src: `${BASE_URL}assets/aistudio/image_930adcad.png`,
    alt: 'Boy Student mentor avatar with glasses, orange hoodie, and laptop',
    title: 'Boy Student Mentor',
    subtitle: 'Friendly upbeat guidance',
    halo: 'rgba(59, 130, 246, 0.28)',
    barColor: '#2563eb',
  },
  girl: {
    src: `${BASE_URL}assets/aistudio/image_cf76e031.png`,
    alt: 'Girl Student mentor avatar wearing dark shades and turtleneck',
    title: 'Girl Student Mentor',
    subtitle: 'Warm energetic guidance',
    halo: 'rgba(79, 70, 229, 0.28)',
    barColor: '#4f46e5',
  },
  'man-senior': {
    src: `${BASE_URL}assets/aistudio/image_a4415b9a.png`,
    alt: 'Man Senior Citizen mentor avatar wearing glasses and green polo holding a smartphone',
    title: 'Man Senior Citizen',
    subtitle: 'Respectful Sir guidance',
    halo: 'rgba(16, 185, 129, 0.28)',
    barColor: '#059669',
  },
  'woman-senior': {
    src: `${BASE_URL}assets/grandmother-ajji.png`,
    alt: 'Calm Woman Senior Citizen mentor avatar wearing round glasses and sage-green saree holding a smartphone',
    title: 'Woman Senior Citizen',
    subtitle: 'Respectful Ma’am guidance',
    halo: 'rgba(13, 148, 136, 0.28)',
    barColor: '#0d9488',
  },
};

const IDLE_PROMPT = {
  junior: {
    'en-IN': 'Hi friend! Tap the mic and ask me about games, OTPs, or anything fun...',
    'hi-IN': 'हाय दोस्त! माइक दबाओ और गेम, OTP या कोई भी मज़ेदार सवाल पूछो...',
    kn: 'ಹಾಯ್ ಗೆಳೆಯ! ಮೈಕ್ ಒತ್ತಿ ಗೇಮ್, OTP ಅಥವಾ ಯಾವುದಾದರೂ ಮೋಜಿನ ಪ್ರಶ್ನೆ ಕೇಳಿ...',
  },
  student: {
    'en-IN': 'Hey! Tap the mic to ask Lisa about UPI scams, internships, or any chapter...',
    'hi-IN': 'नमस्ते! माइक दबाएँ और UPI स्कैम, इंटर्नशिप या किसी भी चैप्टर पर पूछें...',
    kn: 'ನಮಸ್ಕಾರ! ಮೈಕ್ ಒತ್ತಿ UPI ವಂಚನೆ, ಇಂಟರ್ನ್‌ಶಿಪ್ ಅಥವಾ ಯಾವುದೇ ಅಧ್ಯಾಯ ಕೇಳಿ...',
  },
  senior: {
    'en-IN': 'Namaskara. Tap the microphone button below to talk gently with Lisa...',
    'hi-IN': 'नमस्ते जी। नीचे माइक बटन दबाएँ और Lisa से आराम से बात करें...',
    kn: 'ನಮಸ್ಕಾರ. Lisa ಜೊತೆ ಶಾಂತವಾಗಿ ಮಾತನಾಡಲು ಕೆಳಗಿನ ಮೈಕ್ ಬಟನ್ ಒತ್ತಿ...',
  },
};

const EMPTY_CAPTIONS_COPY = {
  'en-IN': 'Tap Start Voice or pick a question to see live captions from you and Lisa here.',
  'hi-IN': 'बातचीत शुरू करने के लिए Start Voice दबाएँ या कोई सवाल चुनें — लाइव कैप्शन यहाँ दिखेंगे।',
  kn: 'ಮಾತನಾಡಲು Start Voice ಒತ್ತಿ ಅಥವಾ ಪ್ರಶ್ನೆ ಆಯ್ಕೆ ಮಾಡಿ — ಲೈವ್ ಕ್ಯಾಪ್ಷನ್ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
};

const NEWS_PROMPTS = {
  'en-IN': [
    {
      label: 'Latest scams in Bengaluru',
      prompt: 'Search live news for the top 2 to 3 recent cybercrime scams reported in Bengaluru and Karnataka, and tell me how to stay safe.',
    },
    {
      label: 'India cyber alerts today',
      prompt: 'Search recent cybercrime and UPI fraud alerts across India right now and summarize the top 2 to 3 cases.',
    },
    {
      label: 'Global AI scam news',
      prompt: 'Search recent global AI deepfake and voice-cloning scam incidents and explain the top 2 to 3 briefly.',
    },
  ],
  'hi-IN': [
    {
      label: 'बेंगलुरु के ताज़ा स्कैम',
      prompt: 'बेंगलुरु और कर्नाटक में हाल ही में हुए 2–3 असली साइबरक्राइम और स्कैम मामलों को सर्च करके हिन्दी में बताओ।',
    },
    {
      label: 'भारत के नए UPI अलर्ट',
      prompt: 'भारत में अभी चल रहे 2–3 ताज़ा साइबर फ्रॉड और UPI स्कैम अलर्ट सर्च करके बताओ।',
    },
    {
      label: 'दुनिया के AI डीपफेक स्कैम',
      prompt: 'दुनिया में हाल ही में हुए 2–3 AI डीपफेक या वॉइस क्लोनिंग स्कैम सर्च करके आसान शब्दों में बताओ।',
    },
  ],
  kn: [
    {
      label: 'ಬೆಂಗಳೂರು ಹೊಸ ಸೈಬರ್ ವಂಚನೆಗಳು',
      prompt: 'ಬೆಂಗಳೂರು ಮತ್ತು ಕರ್ನಾಟಕದಲ್ಲಿ ಇತ್ತೀಚೆಗೆ ನಡೆದ 2–3 ನೈಜ ಸೈಬರ್ ಕ್ರೈಮ್ ವಂಚನೆಗಳನ್ನು ಹುಡುಕಿ ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ.',
    },
    {
      label: 'ಭಾರತದ ಹೊಸ UPI ಎಚ್ಚರಿಕೆಗಳು',
      prompt: 'ಭಾರತದಲ್ಲಿ ಈಗ ನಡೆಯುತ್ತಿರುವ 2–3 ಹೊಸ ಸೈಬರ್ ವಂಚನೆ ಮತ್ತು UPI ಫ್ರಾಡ್ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಹುಡುಕಿ ಹೇಳಿ.',
    },
    {
      label: 'ಜಾಗತಿಕ AI ಡೀಪ್‌ಫೇಕ್ ಸುದ್ದಿ',
      prompt: 'ಜಗತ್ತಿನಲ್ಲಿ ಇತ್ತೀಚೆಗೆ ನಡೆದ 2–3 AI ಡೀಪ್‌ಫೇಕ್ ವಂಚನೆಗಳ ಬಗ್ಗೆ ಹುಡುಕಿ ಸರಳವಾಗಿ ಕನ್ನಡದಲ್ಲಿ ಹೇಳಿ.',
    },
  ],
};

const ICONS = {
  shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  micOff: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  phoneOff: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="22" x2="2" y1="2" y2="22"/></svg>',
  hand: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
  volOn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  volOff: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>',
  send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" x2="11" y1="2" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  zap: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
};

function mapSiteLangToLisa(siteLang) {
  if (siteLang === 'kn') return 'kn';
  if (siteLang === 'hi' || siteLang === 'hi-IN') return 'hi-IN';
  return 'en-IN';
}

function mapSiteModeToLisa(mode) {
  return mode === 'junior' || mode === 'senior' ? mode : 'student';
}

function splitTrailingHighlight(text) {
  const clean = String(text || '').trim();
  if (!clean) return { earlier: '', recent: '' };
  const words = clean.split(/\s+/);
  if (words.length <= 2) return { earlier: '', recent: clean };
  const tailCount = Math.min(3, Math.max(1, Math.floor(words.length * 0.28)));
  return {
    earlier: `${words.slice(0, words.length - tailCount).join(' ')} `,
    recent: words.slice(words.length - tailCount).join(' '),
  };
}

function hostnameFromUrl(url, fallback) {
  if (fallback) return fallback;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'source';
  }
}

export function initLisaVoiceAgent({
  getAudienceMode = () => 'student',
  getLanguage = () => 'en',
  onAudienceModeChange,
  onLanguageChange,
  onOpenChange,
} = {}) {
  const headerTrigger = document.getElementById('lisa-header-trigger');
  const fabTrigger = document.getElementById('lisa-fab');

  // Hide legacy drawer if present in index.html so only one Lisa surface is active
  const legacyDrawer = document.getElementById('lisa-drawer');
  if (legacyDrawer) {
    legacyDrawer.setAttribute('hidden', '');
  }

  let isOpen = false;
  let isFloating = false;
  let mode = mapSiteModeToLisa(getAudienceMode());
  let language = mapSiteLangToLisa(getLanguage());
  let juniorBuddy = 'fluffy-peach';
  let studentSubMode = 'waveform';
  let seniorSubMode = 'waveform';
  let autoDetect = true;
  let detectedNote = null;
  let roleplayEnabled = false;
  let scenarioId = getDefaultScenario(mode).id;
  let sessionState = 'idle';
  let transportMode = null;
  let reconnectStatus = null;
  let connectProgress = null;
  let captions = [];
  let captionsEnabled = true;
  let research = { sources: [], queries: [], lastTopic: '', updatedAt: 0 };
  let muted = false;
  let speakerMuted = false;
  let errorDetails = null;
  let resolvedVoice = { voiceName: resolveModeVoice(mode).voiceName, isFallback: false };
  let textInputVal = '';
  let savedScrollY = 0;

  // 6 Interactive Upgrades State
  let memory = loadLisaMemory();
  let selectedLangChip = language === 'hi-IN' ? 'hi-IN' : language === 'kn' ? 'kn' : 'auto';
  let isSearchingAlerts = false;
  let warningBoostUntil = 0;
  let activeScamCardId = null;
  let dismissedScamSig = '';
  let lastProcessedTurnId = '';
  const processedNameCaptionIds = new Set();
  let panicOpen = false;
  let panicChecklist = [false, false, false, false];
  let quizActive = false;
  let quizIndex = 0;
  let quizScore = 0;
  let quizSelected = null;
  let quizFinished = false;
  let scannerOpen = false;
  let scanText = '';
  let scanImage = null;
  let scanResult = null;
  let scanError = '';
  let scanBusy = false;

  const levels = {
    micRms: 0,
    outRms: 0,
    micSpectrum: new Uint8Array(64),
    outSpectrum: new Uint8Array(64),
  };

  let studioEl = null;
  let floatEl = null;
  let activeBuddyRenderer = null;
  let activeWaveRenderer = null;
  let levelSyncRaf = 0;

  function stopStageRenderers() {
    if (levelSyncRaf) {
      cancelAnimationFrame(levelSyncRaf);
      levelSyncRaf = 0;
    }
    if (activeBuddyRenderer) {
      activeBuddyRenderer.stop();
      activeBuddyRenderer = null;
    }
    if (activeWaveRenderer) {
      activeWaveRenderer.stop();
      activeWaveRenderer = null;
    }
  }

  function getActiveSubMode() {
    if (mode === 'student' && studentSubMode !== 'waveform') return studentSubMode;
    if (mode === 'senior' && seniorSubMode !== 'waveform') return seniorSubMode;
    return undefined;
  }

  function isSessionLive() {
    return (
      sessionState === 'connecting' ||
      sessionState === 'reconnecting' ||
      sessionState === 'listening' ||
      sessionState === 'thinking' ||
      sessionState === 'speaking'
    );
  }

  function computeMicroState() {
    if (isSearchingAlerts) return 'searching';
    if (sessionState === 'speaking') return 'speaking';
    if (panicOpen || scanResult?.isRisky || Date.now() < warningBoostUntil) return 'warning';
    if (sessionState === 'listening' || sessionState === 'connecting' || sessionState === 'reconnecting') {
      return 'listening';
    }
    return 'idle';
  }

  function handleQuizAnswer(idx) {
    const questions = MODE_QUIZZES[mode] || MODE_QUIZZES.student;
    const q = questions[quizIndex];
    if (!q || quizSelected !== null) return;
    quizSelected = idx;
    const isCorrect = idx === q.correctIndex;
    if (isCorrect) {
      quizScore += 1;
    }
    if (quizIndex >= questions.length - 1) {
      quizFinished = true;
      memory = saveLisaMemory({
        quizHighScore: quizScore,
        lastMode: mode,
        lastSubMode: getActiveSubMode() ?? null,
      });
      session.setMemoryContext(memory);
    }
    const feedback = isCorrect
      ? q.explain[language]
      : `${q.explain[language]}`;
    const liveCue = `Briefly tell the learner in one warm sentence in the active language whether their answer was right or close: "${feedback}"`;
    session.speakGuidedNarration(liveCue, feedback, { slow: mode === 'senior' });
    renderUI();
  }

  function openQuickQuiz() {
    quizActive = true;
    quizIndex = 0;
    quizScore = 0;
    quizSelected = null;
    quizFinished = false;
    const firstQ = (MODE_QUIZZES[mode] || MODE_QUIZZES.student)[0];
    if (firstQ) {
      const qText = firstQ.question[language];
      session.speakGuidedNarration(
        `Start a fun 3-question safety quiz! Read Question 1 in the active language: "${qText}"`,
        `Quick Quiz Question 1 of 3: ${qText}`,
        { slow: mode === 'senior' }
      );
    }
    renderUI();
  }

  function openPanicMode() {
    panicOpen = true;
    warningBoostUntil = Date.now() + 45000;
    const narration =
      language === 'kn'
        ? 'ಶಾಂತವಾಗಿರಿ, ನಾನು ನಿಮ್ಮೊಂದಿಗಿದ್ದೇನೆ. ಮೊದಲ ಹೆಜ್ಜೆ: ತಕ್ಷಣ ಕರೆ ಕಟ್ ಮಾಡಿ ಮತ್ತು 1930 ಗೆ ಕರೆ ಮಾಡಿ. ಎರಡನೇ ಹೆಜ್ಜೆ: ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಆ್ಯಪ್‌ನಲ್ಲಿ UPI ಮತ್ತು ಕಾರ್ಡ್‌ಗಳನ್ನು ತಕ್ಷಣ ಫ್ರೀಜ್ ಮಾಡಿ. ಮೂರನೇ ಹೆಜ್ಜೆ: SMS, ಕರೆ ಸಂಖ್ಯೆ ಮತ್ತು ವಹಿವಾಟಿನ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಉಳಿಸಿ. ನಾಲ್ಕನೇ ಹೆಜ್ಜೆ: cybercrime.gov.in ನಲ್ಲಿ ವರದಿ ದಾಖಲಿಸಿ.'
        : language === 'hi-IN'
          ? 'घबराएं नहीं, शांत रहें। पहला कदम: तुरंत कॉल काटें और 1930 पर कॉल करें। दूसरा कदम: अपने बैंक ऐप से UPI और कार्ड तुरंत फ्रीज़ करें। तीसरा कदम: SMS, कॉलर नंबर और ट्रांज़ैक्शन के स्क्रीनशॉट संभालकर रखें। चौथा कदम: cybercrime.gov.in पर रिपोर्ट दर्ज करें।'
          : 'Stay calm, I am right here with you. Step 1: Hang up immediately and tap Call 1930. Step 2: Freeze your UPI ID and bank cards using the checklist on your screen. Step 3: Save screenshots of the SMS, caller number, and transaction ID. Step 4: Submit your report on cybercrime.gov.in.';
    const livePrompt = `Calmly and slowly narrate the 60-second emergency scam recovery steps in ${
      language === 'kn' ? 'Kannada' : language === 'hi-IN' ? 'Hindi' : 'English'
    }: 1) Hang up and dial 1930 now, 2) Freeze bank UPI and cards, 3) Save SMS, call, and UTR screenshots, 4) Report at cybercrime.gov.in.`;
    session.speakGuidedNarration(livePrompt, narration, { slow: true });
    renderUI();
  }

  function submitScannerAnalysis() {
    const cleanText = scanText.trim();
    if (!cleanText && !scanImage) {
      scanError = 'Upload a screenshot or paste a suspicious SMS/link first.';
      renderUI();
      return;
    }
    scanError = '';
    scanBusy = true;
    const analysis = analyzeSuspiciousContentLocally({
      text: cleanText,
      hasImage: Boolean(scanImage),
      language,
    });
    scanResult = analysis;
    if (analysis.isRisky) {
      warningBoostUntil = Date.now() + 25000;
    }
    const matchedTopic = detectScamCardTopic(cleanText);
    if (matchedTopic) {
      activeScamCardId = matchedTopic;
      const card = getScamCard(matchedTopic);
      if (card) {
        memory = saveLisaMemory({ lastTopic: card.title['en-IN'] });
        session.setMemoryContext(memory);
      }
    }
    session.sendMultimodalScan({
      imageBase64: scanImage?.base64,
      mimeType: scanImage?.mimeType,
      text: cleanText,
      fallbackVerdict: analysis.verdict,
    });
    scanBusy = false;
    renderUI();
  }

  window.addEventListener('cs:lisa-memory-reset', () => {
    memory = loadLisaMemory();
    session.setMemoryContext(memory);
    if (isOpen) renderUI();
  });

  window.addEventListener('cs:lisa-memory-updated', () => {
    memory = loadLisaMemory();
    session.setMemoryContext(memory);
    if (isOpen) renderUI();
  });

  const session = new LisaLiveSession(
    {
      mode,
      language,
      autoDetect,
      roleplayEnabled,
      scenarioId,
      memory,
    },
    {
      onStateChange(next) {
        sessionState = next;
        if (next === 'listening' || next === 'speaking') {
          errorDetails = null;
          connectProgress = null;
        } else if (next === 'idle') {
          connectProgress = null;
        }
        renderUI();
      },
      onSearchingChange(searching) {
        isSearchingAlerts = Boolean(searching);
        renderUI();
      },
      onTransportChange(nextTransport) {
        transportMode = nextTransport;
        renderUI();
      },
      onReconnectStatus(status) {
        reconnectStatus = status;
        renderUI();
      },
      onConnectProgress(progress) {
        connectProgress = progress;
        updateDynamicLabels();
      },
      onAudioLevels(nextLevels) {
        levels.micRms = nextLevels.micRms;
        levels.outRms = nextLevels.outRms;
        levels.micSpectrum = nextLevels.micSpectrum;
        levels.outSpectrum = nextLevels.outSpectrum;
      },
      onCaptionUpdate(entries) {
        captions = entries;
        for (const entry of entries) {
          if (
            entry.speaker === 'user' &&
            entry.isFinal &&
            entry.text &&
            !processedNameCaptionIds.has(entry.id)
          ) {
            processedNameCaptionIds.add(entry.id);
            const learnedName = extractNameFromUtterance(entry.text);
            if (learnedName && learnedName !== memory.userName) {
              memory = saveLisaMemory({ userName: learnedName });
              session.setMemoryContext(memory);
              try {
                window.dispatchEvent(new CustomEvent('cs:lisa-memory-updated'));
              } catch {
                // Ignore
              }
            }
          }
        }
        const latest = entries[entries.length - 1];
        if (latest && (latest.speaker === 'user' || latest.speaker === 'lisa') && latest.text) {
          // 1. Voice quiz trigger ("Lisa, test me!" / "quiz")
          if (latest.speaker === 'user' && latest.isFinal) {
            if (
              latest.id !== lastProcessedTurnId &&
              /\b(test me|quick quiz|start quiz|take a quiz|quiz|क्विज|ರಸಪ್ರಶ್ನೆ)\b/i.test(latest.text)
            ) {
              lastProcessedTurnId = latest.id;
              if (!quizActive) {
                quizActive = true;
                quizIndex = 0;
                quizScore = 0;
                quizSelected = null;
                quizFinished = false;
              }
            } else if (quizActive && quizSelected === null && latest.id !== lastProcessedTurnId) {
              const lowerU = latest.text.trim().toLowerCase();
              if (/^(a|1|option 1|option a|first)$/.test(lowerU)) {
                lastProcessedTurnId = latest.id;
                handleQuizAnswer(0);
                return;
              }
              if (/^(b|2|option 2|option b|second)$/.test(lowerU)) {
                lastProcessedTurnId = latest.id;
                handleQuizAnswer(1);
                return;
              }
              if (/^(c|3|option 3|option c|third)$/.test(lowerU)) {
                lastProcessedTurnId = latest.id;
                handleQuizAnswer(2);
                return;
              }
            }
          }

          // 2. Auto-detect threat topic for Do/Don't visual card + warning glow
          const topic = detectScamCardTopic(latest.text);
          if (topic) {
            const sig = `${latest.id}:${topic}`;
            if (sig !== dismissedScamSig) {
              activeScamCardId = topic;
            }
            const card = getScamCard(topic);
            if (card && card.title['en-IN'] !== memory.lastTopic) {
              memory = saveLisaMemory({
                lastTopic: card.title['en-IN'],
                lastMode: mode,
                lastSubMode: getActiveSubMode() ?? null,
              });
              session.setMemoryContext(memory);
            }
          }
          if (
            /\b(scam|fraud|phishing|digital arrest|red flag|warning|never share|otp|upi pin|1930)\b/i.test(
              latest.text
            )
          ) {
            warningBoostUntil = Date.now() + 12000;
          }
        }
        renderUI();
      },
      onResearchUpdate(nextResearch) {
        research = nextResearch;
        renderUI();
      },
      onDetectedCue(cue) {
        const parts = [];
        if (cue.language) {
          language = cue.language;
          parts.push(LANGUAGES[cue.language].nativeLabel);
          if (cue.language === 'en-IN') onLanguageChange?.('en');
          if (cue.language === 'kn') onLanguageChange?.('kn');
        }
        if (cue.subMode === 'boy' || cue.subMode === 'girl') {
          studentSubMode = cue.subMode;
          if (mode === 'student') {
            resolvedVoice = {
              voiceName: resolveModeVoice('student', cue.subMode).voiceName,
              isFallback: false,
            };
            session.setSubMode(cue.subMode, false);
          }
        } else if (cue.subMode === 'man-senior' || cue.subMode === 'woman-senior') {
          seniorSubMode = cue.subMode;
          resolvedVoice = {
            voiceName: resolveModeVoice('senior', cue.subMode).voiceName,
            isFallback: false,
          };
          if (mode !== 'senior') {
            mode = 'senior';
            scenarioId = getDefaultScenario('senior').id;
            roleplayEnabled = false;
            void session.setMode('senior', scenarioId);
            onAudienceModeChange?.('senior');
          }
          session.setSubMode(cue.subMode, false);
        }
        if (cue.subMode) {
          parts.push(cue.reason || cue.subMode);
        } else if (cue.mode && cue.mode !== mode) {
          mode = cue.mode;
          scenarioId = getDefaultScenario(mode).id;
          void session.setMode(mode, scenarioId);
          onAudienceModeChange?.(mode);
          parts.push(cue.reason || AUDIENCE_MODES[cue.mode].label);
        }
        if (parts.length > 0) {
          detectedNote = `Auto-adapted: ${parts.join(' · ')}`;
          renderUI();
        }
      },
      onVoiceResolved(info) {
        resolvedVoice = info;
        renderUI();
      },
      onError(msg, details) {
        errorDetails = details || { message: msg };
        renderUI();
      },
    }
  );

  // Mount root containers into document.body
  studioEl = document.createElement('div');
  studioEl.id = 'cs-lisa-studio';
  studioEl.className = 'cs-lisa-studio';
  studioEl.setAttribute('role', 'dialog');
  studioEl.setAttribute('aria-modal', 'true');
  studioEl.setAttribute('aria-label', 'CyberShield 360 Lisa Voice Studio');
  studioEl.setAttribute('hidden', '');

  floatEl = document.createElement('div');
  floatEl.id = 'cs-lisa-float';
  floatEl.className = 'cs-lisa-float';
  floatEl.setAttribute('role', 'region');
  floatEl.setAttribute('aria-label', 'Floating Lisa voice assistant');
  floatEl.setAttribute('hidden', '');

  document.body.append(studioEl, floatEl);

  function setModeState(nextMode, { propagateToSite = true } = {}) {
    const cleanMode = mapSiteModeToLisa(nextMode);
    if (cleanMode === mode) return;
    mode = cleanMode;
    studentSubMode = 'waveform';
    seniorSubMode = 'waveform';
    scenarioId = getDefaultScenario(mode).id;
    roleplayEnabled = false;
    errorDetails = null;
    resolvedVoice = {
      voiceName: resolveModeVoice(mode).voiceName,
      isFallback: false,
    };
    void session.setMode(mode, scenarioId);
    memory = saveLisaMemory({ lastMode: mode, lastSubMode: null });
    session.setMemoryContext(memory);
    if (propagateToSite) {
      onAudienceModeChange?.(mode);
    }
    renderUI();
  }

  function setLanguageState(nextLang, { propagateToSite = true } = {}) {
    if (!LANGUAGES[nextLang] || nextLang === language) return;
    language = nextLang;
    detectedNote = null;
    session.setLanguage(nextLang, !autoDetect);
    if (propagateToSite) {
      if (nextLang === 'kn') onLanguageChange?.('kn');
      if (nextLang === 'en-IN') onLanguageChange?.('en');
    }
    renderUI();
  }

  function handleMicClick() {
    if (sessionState === 'speaking') {
      session.interrupt();
    } else if (isSessionLive()) {
      session.disconnect();
    } else {
      errorDetails = null;
      void session.connect({ greet: true });
    }
  }

  function handleToggleCall() {
    if (isSessionLive()) {
      session.disconnect();
    } else {
      errorDetails = null;
      void session.connect({ greet: true });
    }
  }

  function open({ floating = false } = {}) {
    if (!isOpen) {
      savedScrollY = window.scrollY;
    }
    isOpen = true;
    isFloating = Boolean(floating);
    syncTriggers();
    document.body.style.overflow = isFloating ? '' : 'hidden';
    onOpenChange?.(!isFloating);
    renderUI();
  }

  function close({ stopVoice = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    isFloating = false;
    if (stopVoice && isSessionLive()) {
      session.disconnect();
    }
    stopStageRenderers();
    studioEl.setAttribute('hidden', '');
    floatEl.setAttribute('hidden', '');
    document.body.style.overflow = '';
    syncTriggers();
    onOpenChange?.(false);
    window.scrollTo({ top: savedScrollY, behavior: 'auto' });
  }

  function syncTriggers() {
    headerTrigger?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    fabTrigger?.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (fabTrigger) {
      if (isOpen && isFloating) {
        fabTrigger.setAttribute('hidden', '');
      } else {
        fabTrigger.removeAttribute('hidden');
      }
    }
  }

  function updateDynamicLabels() {
    const progressEl = document.getElementById('cs-lisa-progress-label');
    const hintEl = document.getElementById('cs-lisa-state-hint');
    const elapsedSec =
      connectProgress !== null && connectProgress !== undefined
        ? ` (${(connectProgress.elapsedMs / 1000).toFixed(1)}s)`
        : '';

    if (progressEl && (sessionState === 'connecting' || sessionState === 'reconnecting')) {
      progressEl.textContent =
        sessionState === 'connecting'
          ? `${connectProgress?.step || 'Connecting...'}${elapsedSec}`
          : `Reconnecting Lisa...${elapsedSec}`;
    }
    if (hintEl && sessionState === 'connecting') {
      hintEl.textContent = `${connectProgress?.step || 'Connecting...'}${elapsedSec}`;
    }
  }

  function buildPersonStageElement(subMode, compact = false) {
    const meta = PERSONA_META[subMode];
    const latestLisa = [...captions].reverse().find((c) => c.speaker === 'lisa')?.text || '';
    const isAlert =
      (subMode === 'man-senior' || subMode === 'woman-senior') &&
      sessionState === 'speaking' &&
      /\b(scam|fraud|otp|upi pin|fake|never share|1930|digital arrest|danger|warning|block|hang up|suspicious)\b/i.test(
        latestLisa
      );

    const wrap = document.createElement('div');
    wrap.className = `cs-lisa-person-stage${compact ? ' cs-lisa-person-stage--compact' : ''}${
      isAlert ? ' is-alert' : ''
    }`;
    wrap.setAttribute('data-persona', subMode);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cs-lisa-person-btn';
    btn.setAttribute('aria-label', `${meta.title} avatar. Tap to talk or interrupt.`);
    btn.addEventListener('click', handleMicClick);

    const halo = document.createElement('div');
    halo.className = 'cs-lisa-person-halo';
    halo.style.background = isAlert ? 'rgba(244, 63, 94, 0.42)' : meta.halo;

    const ring = document.createElement('div');
    ring.className = 'cs-lisa-person-ring';
    const img = document.createElement('img');
    img.src = meta.src;
    img.alt = meta.alt;
    img.className = 'object-cover object-top';
    ring.appendChild(img);
    btn.append(halo, ring);

    if (isAlert && !compact) {
      const alertBadge = document.createElement('span');
      alertBadge.className = 'cs-lisa-alert-badge';
      alertBadge.textContent = 'Scam Alert';
      btn.appendChild(alertBadge);
    }

    const eq = document.createElement('div');
    eq.className = 'cs-lisa-eq';
    eq.setAttribute('aria-hidden', 'true');
    const bars = [];
    for (let i = 0; i < 7; i++) {
      const bar = document.createElement('span');
      eq.appendChild(bar);
      bars.push(bar);
    }

    wrap.append(btn, eq);

    if (!compact) {
      const metaBox = document.createElement('div');
      metaBox.className = 'cs-lisa-person-meta';
      const strong = document.createElement('strong');
      strong.className = 'cs-lisa-display';
      strong.textContent = meta.title;
      const sub = document.createElement('span');
      sub.textContent = meta.subtitle;
      metaBox.append(strong, sub);
      wrap.appendChild(metaBox);
    }

    const mults = [0.42, 0.72, 0.94, 1.0, 0.94, 0.72, 0.42];
    let smoothEnergy = 0;
    const animateStage = () => {
      const target =
        sessionState === 'speaking'
          ? levels.outRms
          : sessionState === 'listening'
            ? levels.micRms * 0.7
            : 0;
      smoothEnergy += (target - smoothEnergy) * 0.25;
      const scale =
        sessionState === 'speaking'
          ? 1 + Math.min(0.06, smoothEnergy * 0.14)
          : sessionState === 'listening'
            ? 1.018
            : 1;
      btn.style.transform = `scale(${scale.toFixed(3)})`;
      btn.closest('.cs-lisa-stage-ring')?.style.setProperty('--lisa-vol', Math.min(1, smoothEnergy * 2.4).toFixed(3));

      for (let i = 0; i < bars.length; i++) {
        const h =
          sessionState === 'speaking'
            ? Math.max(4, Math.min(18, 4 + smoothEnergy * 32 * mults[i]))
            : sessionState === 'listening'
              ? Math.max(4, Math.min(13, 4 + smoothEnergy * 22 * mults[i]))
              : 4;
        bars[i].style.height = `${h}px`;
        bars[i].style.background = isAlert
          ? '#f43f5e'
          : sessionState === 'speaking'
            ? meta.barColor
            : sessionState === 'listening'
              ? '#60a5fa'
              : '#cbd5e1';
      }

      levelSyncRaf = requestAnimationFrame(animateStage);
    };
    levelSyncRaf = requestAnimationFrame(animateStage);

    return wrap;
  }

  function mountVisualStage(containerEl, compact = false) {
    const isJunior = mode === 'junior';
    const isSenior = mode === 'senior';
    const showWave =
      (!isJunior && !isSenior && studentSubMode === 'waveform') ||
      (isSenior && seniorSubMode === 'waveform');
    const microState = computeMicroState();
    containerEl.setAttribute('data-micro-state', microState);
    containerEl.setAttribute('data-has-person', String(!isJunior && !showWave));

    const stageRing = document.createElement('div');
    stageRing.className = 'cs-lisa-stage-ring';
    stageRing.setAttribute('data-micro-state', microState);
    containerEl.appendChild(stageRing);

    const mountTarget = stageRing;

    if (isJunior) {
      const canvasBox = document.createElement('div');
      canvasBox.className = 'cs-lisa-canvas-box cs-lisa-canvas-box--buddy';
      if (compact) {
        canvasBox.style.width = '190px';
        canvasBox.style.height = '136px';
      }
      canvasBox.setAttribute('role', 'button');
      canvasBox.tabIndex = 0;
      canvasBox.setAttribute('aria-label', 'Tap your Lisa cartoon buddy to talk');
      canvasBox.addEventListener('click', handleMicClick);
      canvasBox.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleMicClick();
        }
      });

      const canvas = document.createElement('canvas');
      canvasBox.appendChild(canvas);
      mountTarget.appendChild(canvasBox);

      activeBuddyRenderer = new LisaBuddyRenderer(canvas);
      activeBuddyRenderer.update({ buddyId: juniorBuddy, state: sessionState });
      activeBuddyRenderer.start();

      const syncBuddy = () => {
        const vol = Math.min(1, levels.outRms * 2.4);
        stageRing.style.setProperty('--lisa-vol', vol.toFixed(3));
        activeBuddyRenderer?.update({
          buddyId: juniorBuddy,
          state: sessionState,
          micRms: levels.micRms,
          outRms: levels.outRms,
        });
        levelSyncRaf = requestAnimationFrame(syncBuddy);
      };
      levelSyncRaf = requestAnimationFrame(syncBuddy);

      if (!compact) {
        const picker = document.createElement('div');
        picker.className = 'cs-lisa-buddy-picker';
        const lbl = document.createElement('p');
        lbl.className = 'cs-lisa-buddy-label';
        lbl.textContent = 'Choose Your Buddy';
        const list = document.createElement('div');
        list.className = 'cs-lisa-buddy-list';
        list.setAttribute('role', 'radiogroup');
        list.setAttribute('aria-label', 'Choose your cartoon buddy');

        for (const buddy of JUNIOR_BUDDIES) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `cs-lisa-buddy-btn${buddy.id === juniorBuddy ? ' is-active' : ''}`;
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(buddy.id === juniorBuddy));
          const swatch = document.createElement('span');
          swatch.className = 'cs-lisa-buddy-swatch';
          swatch.style.backgroundColor = buddy.swatch;
          swatch.setAttribute('aria-hidden', 'true');
          btn.append(swatch, document.createTextNode(buddy.name));
          btn.addEventListener('click', () => {
            juniorBuddy = buddy.id;
            renderUI();
          });
          list.appendChild(btn);
        }
        picker.append(lbl, list);
        containerEl.appendChild(picker);
      }
      return;
    }

    if (!showWave) {
      const sub = isSenior ? seniorSubMode : studentSubMode;
      mountTarget.appendChild(buildPersonStageElement(sub, compact));
      return;
    }

    const waveBox = document.createElement('div');
    waveBox.className = 'cs-lisa-canvas-box';
    if (compact) waveBox.style.height = '112px';
    waveBox.addEventListener('click', handleMicClick);
    const canvas = document.createElement('canvas');
    waveBox.appendChild(canvas);
    mountTarget.appendChild(waveBox);

    activeWaveRenderer = new LisaWaveformRenderer(canvas);
    activeWaveRenderer.update({
      state: sessionState,
      variant: isSenior ? 'senior' : 'student',
      theme: 'light',
    });
    activeWaveRenderer.start();

    const syncWave = () => {
      const vol = Math.min(1, levels.outRms * 2.4);
      stageRing.style.setProperty('--lisa-vol', vol.toFixed(3));
      activeWaveRenderer?.update({
        state: sessionState,
        variant: mode === 'senior' ? 'senior' : 'student',
        theme: 'light',
        micRms: levels.micRms,
        outRms: levels.outRms,
        micSpectrum: levels.micSpectrum,
        outSpectrum: levels.outSpectrum,
      });
      levelSyncRaf = requestAnimationFrame(syncWave);
    };
    levelSyncRaf = requestAnimationFrame(syncWave);
  }

  function renderStudio() {
    const activeEl = document.activeElement;
    const wasInputFocused = Boolean(
      activeEl &&
        activeEl.classList &&
        activeEl.classList.contains('cs-lisa-input')
    );
    const selStart = wasInputFocused && typeof activeEl.selectionStart === 'number' ? activeEl.selectionStart : null;
    const selEnd = wasInputFocused && typeof activeEl.selectionEnd === 'number' ? activeEl.selectionEnd : null;

    studioEl.setAttribute('data-mode', mode);
    studioEl.innerHTML = '';

    const active = isSessionLive();
    const isSenior = mode === 'senior';
    const isJunior = mode === 'junior';
    const activeVoice = resolvedVoice?.voiceName || resolveModeVoice(mode, getActiveSubMode()).voiceName;

    // 1. Header
    const header = document.createElement('header');
    header.className = 'cs-lisa-header';
    const hInner = document.createElement('div');
    hInner.className = 'cs-lisa-header__inner';

    const brandBtn = document.createElement('button');
    brandBtn.type = 'button';
    brandBtn.className = 'cs-lisa-brand cs-lisa-display';
    const brandIcon = document.createElement('span');
    brandIcon.className = 'cs-lisa-brand__icon';
    brandIcon.setAttribute('aria-hidden', 'true');
    brandIcon.innerHTML = ICONS.shield;
    brandBtn.append(brandIcon, document.createTextNode('CyberShield 360 · Lisa'));
    brandBtn.addEventListener('click', () => {
      isFloating = false;
      renderUI();
    });

    const nav = document.createElement('nav');
    nav.className = 'cs-lisa-nav';
    const studioNavBtn = document.createElement('button');
    studioNavBtn.type = 'button';
    studioNavBtn.className = 'cs-lisa-nav__btn is-active';
    studioNavBtn.textContent = 'Voice Studio';

    const floatNavBtn = document.createElement('button');
    floatNavBtn.type = 'button';
    floatNavBtn.className = 'cs-lisa-nav__btn';
    floatNavBtn.textContent = 'Float Orb';
    floatNavBtn.addEventListener('click', () => {
      open({ floating: true });
    });

    const helplineLink = document.createElement('a');
    helplineLink.className = 'cs-lisa-nav__tel';
    helplineLink.href = `tel:${INDIA_HELPLINE.number}`;
    helplineLink.textContent = `Helpline ${INDIA_HELPLINE.number}`;

    nav.append(studioNavBtn, floatNavBtn, helplineLink);

    const hActions = document.createElement('div');
    hActions.className = 'cs-lisa-header__actions';

    // One-Tap "Scammed? Help" Panic Mode Button
    const panicBtn = document.createElement('button');
    panicBtn.type = 'button';
    panicBtn.className = 'cs-lisa-panic-btn';
    panicBtn.setAttribute('aria-label', 'Emergency Scammed? Help overlay');
    panicBtn.innerHTML = `${ICONS.shield}<span>Scammed? Help</span>`;
    panicBtn.addEventListener('click', openPanicMode);
    hActions.appendChild(panicBtn);

    const callBtn = document.createElement('button');
    callBtn.type = 'button';
    callBtn.className = `cs-lisa-call-pill${active ? ' is-active' : ''}`;
    callBtn.innerHTML = `${active ? ICONS.phoneOff : ICONS.mic}<span>${active ? 'End Call' : 'Start Voice'}</span>`;
    callBtn.addEventListener('click', handleToggleCall);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'cs-lisa-close';
    closeBtn.setAttribute('aria-label', 'Close Lisa Voice Studio');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => close({ stopVoice: true }));

    hActions.append(callBtn, closeBtn);
    hInner.append(brandBtn, nav, hActions);
    header.appendChild(hInner);

    // 2. Main container
    const main = document.createElement('main');
    main.className = 'cs-lisa-main';

    if (sessionState === 'reconnecting') {
      const recon = document.createElement('div');
      recon.className = 'cs-lisa-banner cs-lisa-banner--info';
      recon.setAttribute('role', 'status');
      recon.textContent = `Reconnecting Lisa... (${reconnectStatus?.attempt ?? 1}/${reconnectStatus?.max ?? 3})`;
      main.appendChild(recon);
    }

    if (errorDetails && sessionState !== 'reconnecting') {
      const warn = document.createElement('div');
      warn.className = 'cs-lisa-banner cs-lisa-banner--warn';
      warn.setAttribute('role', 'alert');
      const warnText = document.createElement('div');
      const strongMsg = document.createElement('div');
      strongMsg.style.fontWeight = '700';
      strongMsg.textContent = errorDetails.message;
      warnText.appendChild(strongMsg);
      if (errorDetails.code !== undefined || errorDetails.reason) {
        const metaLine = document.createElement('div');
        metaLine.className = 'cs-lisa-mono';
        metaLine.style.fontSize = '0.75rem';
        metaLine.style.marginTop = '2px';
        metaLine.textContent = [
          errorDetails.code !== undefined ? `Code: ${errorDetails.code}` : '',
          errorDetails.reason ? `Detail: ${errorDetails.reason}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        warnText.appendChild(metaLine);
      }
      const warnActionWrap = document.createElement('div');
      warnActionWrap.style.display = 'flex';
      warnActionWrap.style.gap = '6px';
      warnActionWrap.style.alignItems = 'center';
      warnActionWrap.style.flexShrink = '0';

      const retryLiveBtn = document.createElement('button');
      retryLiveBtn.type = 'button';
      retryLiveBtn.className = 'cs-lisa-mini-btn is-on';
      retryLiveBtn.textContent = 'Retry Live';
      retryLiveBtn.addEventListener('click', () => {
        errorDetails = null;
        void session.connect({ greet: true });
      });

      const backupBtn = document.createElement('button');
      backupBtn.type = 'button';
      backupBtn.className = 'cs-lisa-mini-btn';
      backupBtn.textContent = 'Use Offline Backup';
      backupBtn.addEventListener('click', () => {
        errorDetails = null;
        session.enableOfflineFallback();
      });

      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'cs-lisa-banner__dismiss';
      dismiss.setAttribute('aria-label', 'Dismiss notice');
      dismiss.textContent = '✕';
      dismiss.addEventListener('click', () => {
        errorDetails = null;
        renderUI();
      });
      warnActionWrap.append(retryLiveBtn, backupBtn, dismiss);
      warn.append(warnText, warnActionWrap);
      main.appendChild(warn);
    }

    const grid = document.createElement('div');
    grid.className = 'cs-lisa-grid';

    // LEFT COLUMN: Mode Topbar + Hero Studio Card + Action Controls + Prompt Input
    const leftCol = document.createElement('div');
    leftCol.className = 'cs-lisa-left-col';

    const topBar = document.createElement('div');
    topBar.className = 'cs-lisa-hero-topbar';

    const modeTabs = document.createElement('div');
    modeTabs.className = 'cs-lisa-mode-tabs';
    modeTabs.setAttribute('role', 'tablist');
    for (const m of MODE_LIST) {
      const b = document.createElement('button');
      b.type = 'button';
      b.role = 'tab';
      b.setAttribute('data-tab-mode', m.id);
      b.setAttribute('aria-selected', String(m.id === mode));
      b.className = `cs-lisa-mode-tab${m.id === mode ? ' is-active' : ''}`;
      b.textContent = m.label;
      b.addEventListener('click', () => setModeState(m.id));
      modeTabs.appendChild(b);
    }

    const topBarActions = document.createElement('div');
    topBarActions.style.display = 'flex';
    topBarActions.style.gap = '6px';
    topBarActions.style.alignItems = 'center';

    const quizBtn = document.createElement('button');
    quizBtn.type = 'button';
    quizBtn.className = `cs-lisa-float-btn${quizActive ? ' is-active' : ''}`;
    quizBtn.textContent = quizActive ? 'Close Quiz' : 'Quick Quiz';
    quizBtn.addEventListener('click', () => {
      if (quizActive) {
        quizActive = false;
        renderUI();
      } else {
        openQuickQuiz();
      }
    });

    const floatTrigger = document.createElement('button');
    floatTrigger.type = 'button';
    floatTrigger.className = 'cs-lisa-float-btn';
    floatTrigger.textContent = 'Float Orb';
    floatTrigger.addEventListener('click', () => open({ floating: true }));
    topBarActions.append(quizBtn, floatTrigger);
    topBar.append(modeTabs, topBarActions);

    // Hero Card
    const heroCard = document.createElement('div');
    heroCard.className = 'cs-lisa-hero-card';

    const cardTop = document.createElement('div');
    cardTop.className = 'cs-lisa-hero-card__top';
    const pillWrap = document.createElement('div');
    const pill = document.createElement('span');
    pill.id = 'cs-lisa-progress-label';
    pill.className = `cs-lisa-status-pill${
      transportMode === 'speech-fallback'
        ? ' is-fallback'
        : isJunior
          ? ' is-junior'
          : isSenior
            ? ' is-senior'
            : ''
    }`;
    const elapsedSec =
      connectProgress !== null && connectProgress !== undefined
        ? ` (${(connectProgress.elapsedMs / 1000).toFixed(1)}s)`
        : '';
    if (isSearchingAlerts) {
      pill.textContent = 'Checking live cyber alerts...';
    } else if (sessionState === 'connecting') {
      pill.textContent = `${connectProgress?.step || 'Connecting...'}${elapsedSec}`;
    } else if (sessionState === 'reconnecting') {
      pill.textContent = `Reconnecting Lisa...${elapsedSec}`;
    } else if (transportMode === 'speech-fallback') {
      pill.textContent = `Offline Voice · ${AUDIENCE_MODES[mode].label} · ${activeVoice}`;
    } else {
      pill.innerHTML = `${ICONS.zap}<span>Lisa Live · ${AUDIENCE_MODES[mode].label} · ${activeVoice}</span>`;
    }
    pillWrap.appendChild(pill);

    const microState = computeMicroState();
    if (microState === 'searching') {
      const spPill = document.createElement('span');
      spPill.className = 'cs-lisa-micro-pill';
      spPill.style.marginLeft = '6px';
      spPill.textContent = '✨ Live Search';
      pillWrap.appendChild(spPill);
    } else if (microState === 'warning') {
      const wrPill = document.createElement('span');
      wrPill.className = 'cs-lisa-micro-pill is-warning';
      wrPill.style.marginLeft = '6px';
      wrPill.textContent = '⚠ Scam Alert Glow';
      pillWrap.appendChild(wrPill);
    }

    if (roleplayEnabled) {
      const rpBadge = document.createElement('span');
      rpBadge.className = 'cs-lisa-roleplay-badge';
      rpBadge.textContent = `Roleplay: ${findScenario(mode, scenarioId).title[language]}`;
      pillWrap.appendChild(rpBadge);
    }

    const cardReset = document.createElement('button');
    cardReset.type = 'button';
    cardReset.className = 'cs-lisa-card-reset';
    cardReset.setAttribute('aria-label', active ? 'End voice session' : 'Reset voice card');
    cardReset.textContent = '✕';
    cardReset.addEventListener('click', () => {
      if (active) {
        session.disconnect();
      } else {
        session.clearCaptions();
        errorDetails = null;
        renderUI();
      }
    });
    cardTop.append(pillWrap, cardReset);

    // Progressive Highlight Transcript
    const transcriptBox = document.createElement('div');
    transcriptBox.className = 'cs-lisa-hero-transcript';
    const transcriptP = document.createElement('p');
    transcriptP.className = 'cs-lisa-display';
    transcriptP.setAttribute('aria-live', 'polite');
    const latestSpoken = [...captions]
      .reverse()
      .find((c) => c.speaker === 'lisa' || c.speaker === 'user');
    const displayRaw = latestSpoken?.text || IDLE_PROMPT[mode][language];
    const { earlier, recent } = splitTrailingHighlight(displayRaw);
    const earlierSpan = document.createElement('span');
    earlierSpan.className = 'cs-lisa-transcript-earlier';
    earlierSpan.textContent = earlier;
    const recentSpan = document.createElement('span');
    recentSpan.className = 'cs-lisa-transcript-recent';
    recentSpan.textContent = recent;
    transcriptP.append(earlierSpan, recentSpan);
    if (latestSpoken && !latestSpoken.isFinal) {
      const ellipsis = document.createElement('span');
      ellipsis.style.color = isSenior ? '#0d9488' : '#2563eb';
      ellipsis.textContent = ' ...';
      transcriptP.appendChild(ellipsis);
    }
    transcriptBox.appendChild(transcriptP);

    heroCard.append(cardTop, transcriptBox);

    // Sub-Mode Toggles (Student / Senior)
    if (!isJunior) {
      const subWrap = document.createElement('div');
      subWrap.className = 'cs-lisa-submode-wrap';
      const subTabs = document.createElement('div');
      subTabs.className = 'cs-lisa-submode-tabs';
      subTabs.setAttribute('role', 'tablist');

      const opts = isSenior
        ? [
            { id: 'man-senior', label: 'Man Senior Citizen' },
            { id: 'woman-senior', label: 'Woman Senior Citizen' },
            { id: 'waveform', label: 'Calm Wave' },
          ]
        : [
            { id: 'boy', label: 'Boy Student' },
            { id: 'girl', label: 'Girl Student' },
            { id: 'waveform', label: 'Wave' },
          ];
      const currentSub = isSenior ? seniorSubMode : studentSubMode;

      for (const opt of opts) {
        const b = document.createElement('button');
        b.type = 'button';
        b.role = 'tab';
        b.setAttribute('aria-selected', String(currentSub === opt.id));
        b.className = `cs-lisa-submode-btn${currentSub === opt.id ? ' is-active' : ''}`;
        b.textContent = opt.label;
        b.addEventListener('click', () => {
          errorDetails = null;
          if (isSenior) {
            seniorSubMode = opt.id;
          } else {
            studentSubMode = opt.id;
          }
          const sub = opt.id === 'waveform' ? undefined : opt.id;
          resolvedVoice = {
            voiceName: resolveModeVoice(mode, sub).voiceName,
            isFallback: false,
          };
          session.setSubMode(sub, opt.id !== 'waveform');
          renderUI();
        });
        subTabs.appendChild(b);
      }
      subWrap.appendChild(subTabs);
      heroCard.appendChild(subWrap);
    }

    // Visual Stage (Buddy / Human Portrait / Silk Waveform)
    const stageEl = document.createElement('div');
    stageEl.className = 'cs-lisa-stage';
    mountVisualStage(stageEl, false);
    heroCard.appendChild(stageEl);

    // Bottom Mic Control + + / Scan Button + State Hint
    const micWrap = document.createElement('div');
    micWrap.className = 'cs-lisa-mic-wrap';
    const micActions = document.createElement('div');
    micActions.className = 'cs-lisa-mic-actions';

    const micBtn = document.createElement('button');
    micBtn.type = 'button';
    micBtn.className = 'cs-lisa-mic-btn';
    micBtn.setAttribute(
      'aria-label',
      sessionState === 'speaking'
        ? 'Interrupt Lisa'
        : active
          ? 'End voice conversation'
          : 'Start voice conversation'
    );
    micBtn.innerHTML =
      sessionState === 'speaking' ? ICONS.hand : muted && active ? ICONS.micOff : ICONS.mic;
    micBtn.addEventListener('click', handleMicClick);

    const scanTriggerBtn = document.createElement('button');
    scanTriggerBtn.type = 'button';
    scanTriggerBtn.className = `cs-lisa-scan-trigger${scannerOpen ? ' is-open' : ''}`;
    scanTriggerBtn.setAttribute('aria-expanded', String(scannerOpen));
    scanTriggerBtn.textContent = '+ / Scan';
    scanTriggerBtn.addEventListener('click', () => {
      scannerOpen = !scannerOpen;
      renderUI();
    });

    micActions.append(micBtn, scanTriggerBtn);

    const hintP = document.createElement('p');
    hintP.id = 'cs-lisa-state-hint';
    hintP.className = 'cs-lisa-state-hint';
    hintP.textContent =
      isSearchingAlerts
        ? 'Checking live cyber alerts...'
        : sessionState === 'connecting'
          ? `${connectProgress?.step || 'Connecting...'}${elapsedSec}`
          : sessionState === 'reconnecting'
            ? `Reconnecting Lisa... (${reconnectStatus?.attempt ?? 1}/${reconnectStatus?.max ?? 3})${elapsedSec}`
            : sessionState === 'listening'
              ? isJunior
                ? 'Listening! Tell me anything...'
                : 'Listening — speak freely in Kannada, Hindi, or English'
              : sessionState === 'thinking'
                ? 'Thinking...'
                : sessionState === 'speaking'
                  ? isJunior
                    ? 'Lisa is talking! Tap mic to interrupt'
                    : 'Lisa is speaking — tap or speak to interrupt'
                  : sessionState === 'error'
                    ? 'Tap the mic button to reconnect'
                    : `${AUDIENCE_MODES[mode].label} · ${LANGUAGES[language].nativeLabel}`;

    micWrap.append(micActions, hintP);
    heroCard.appendChild(micWrap);

    // Controls Strip
    const controlsRow = document.createElement('div');
    controlsRow.className = 'cs-lisa-controls-row';

    const startEndBtn = document.createElement('button');
    startEndBtn.type = 'button';
    startEndBtn.className = `cs-lisa-btn ${active ? 'cs-lisa-btn--danger' : 'cs-lisa-btn--primary'}`;
    startEndBtn.innerHTML = `${ICONS.mic}<span>${active ? 'End Call' : 'Start Voice'}</span>`;
    startEndBtn.addEventListener('click', handleToggleCall);

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = `cs-lisa-btn${muted ? ' is-muted' : ''}`;
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.innerHTML = `${muted ? ICONS.micOff : ICONS.mic}<span>${muted ? 'Unmute' : 'Mute Mic'}</span>`;
    muteBtn.addEventListener('click', () => {
      muted = !muted;
      session.setMuted(muted);
      renderUI();
    });

    controlsRow.append(startEndBtn, muteBtn);

    if (sessionState === 'speaking') {
      const interruptBtn = document.createElement('button');
      interruptBtn.type = 'button';
      interruptBtn.className = 'cs-lisa-btn cs-lisa-btn--interrupt';
      interruptBtn.innerHTML = `${ICONS.hand}<span>Interrupt</span>`;
      interruptBtn.addEventListener('click', () => session.interrupt());
      controlsRow.appendChild(interruptBtn);
    }

    const spkBtn = document.createElement('button');
    spkBtn.type = 'button';
    spkBtn.className = `cs-lisa-btn${speakerMuted ? ' is-muted' : ''}`;
    spkBtn.setAttribute('aria-label', speakerMuted ? 'Unmute Lisa audio' : 'Mute Lisa audio');
    spkBtn.setAttribute('aria-pressed', String(speakerMuted));
    spkBtn.innerHTML = speakerMuted ? ICONS.volOff : ICONS.volOn;
    spkBtn.addEventListener('click', () => {
      speakerMuted = !speakerMuted;
      session.setVolume(speakerMuted ? 0 : 1);
      renderUI();
    });
    controlsRow.appendChild(spkBtn);

    // Typed Prompt Bar
    const form = document.createElement('form');
    form.className = 'cs-lisa-input-form';
    const textInput = document.createElement('input');
    textInput.type = 'text';
    textInput.className = 'cs-lisa-input';
    textInput.value = textInputVal;
    textInput.placeholder =
      language === 'hi-IN'
        ? 'या अपना सवाल यहाँ टाइप करें...'
        : language === 'kn'
          ? 'ಅಥವಾ ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...'
          : 'Or type a question for Lisa...';

    const sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.className = 'cs-lisa-send';
    sendBtn.disabled = !textInputVal.trim();
    sendBtn.setAttribute('aria-label', 'Send message to Lisa');
    sendBtn.innerHTML = ICONS.send;

    textInput.addEventListener('input', (e) => {
      textInputVal = e.target.value;
      sendBtn.disabled = !textInputVal.trim();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const trimmed = textInputVal.trim();
      if (!trimmed) return;
      textInputVal = '';
      errorDetails = null;
      session.sendTextMessage(trimmed);
      renderUI();
    });

    form.append(textInput, sendBtn);
    leftCol.append(topBar, heroCard);

    // Inline + / Scan Suspicious SMS or Screenshot Drawer (₹0 client-side compression + multimodal Live turn)
    if (scannerOpen) {
      const scanBox = document.createElement('section');
      scanBox.className = 'cs-lisa-scanner-box';
      scanBox.setAttribute('aria-label', 'Screenshot and suspicious SMS scanner');

      const sHead = document.createElement('div');
      sHead.style.display = 'flex';
      sHead.style.justifyContent = 'space-between';
      sHead.style.alignItems = 'center';
      const sTitle = document.createElement('strong');
      sTitle.style.fontSize = '0.88rem';
      sTitle.textContent = 'Screenshot & Suspicious SMS Scanner (Private · On-Device First)';
      const sClose = document.createElement('button');
      sClose.type = 'button';
      sClose.className = 'cs-lisa-mini-btn';
      sClose.textContent = '✕';
      sClose.addEventListener('click', () => {
        scannerOpen = false;
        renderUI();
      });
      sHead.append(sTitle, sClose);

      const fileRow = document.createElement('div');
      fileRow.style.display = 'flex';
      fileRow.style.flexWrap = 'wrap';
      fileRow.style.gap = '8px';
      fileRow.style.alignItems = 'center';

      const fileLabel = document.createElement('label');
      fileLabel.className = 'cs-lisa-mini-btn';
      fileLabel.style.cursor = 'pointer';
      fileLabel.textContent = scanImage ? 'Change Screenshot (JPEG/PNG/WebP)' : 'Upload Screenshot (JPEG/PNG/WebP)';
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/jpeg,image/png,image/webp';
      fileInput.style.display = 'none';
      fileInput.addEventListener('change', async (ev) => {
        const f = ev.target.files?.[0];
        if (!f) return;
        try {
          scanError = '';
          const compressed = await compressImageFileClientSide(f, 1024, 0.82);
          scanImage = { ...compressed, name: f.name };
          renderUI();
        } catch (err) {
          scanError = err instanceof Error ? err.message : 'Unable to process image.';
          renderUI();
        }
      });
      fileLabel.appendChild(fileInput);
      fileRow.appendChild(fileLabel);

      if (scanImage) {
        const clearImg = document.createElement('button');
        clearImg.type = 'button';
        clearImg.className = 'cs-lisa-mini-btn';
        clearImg.textContent = 'Remove Image';
        clearImg.addEventListener('click', () => {
          scanImage = null;
          renderUI();
        });
        fileRow.appendChild(clearImg);
      }

      const sArea = document.createElement('textarea');
      sArea.className = 'cs-lisa-scanner-textarea';
      sArea.placeholder = 'Paste suspicious SMS, WhatsApp forward, UPI request, or link here...';
      sArea.value = scanText;
      sArea.addEventListener('input', (ev) => {
        scanText = ev.target.value;
      });

      scanBox.append(sHead, fileRow, sArea);

      if (scanImage) {
        const prev = document.createElement('div');
        prev.className = 'cs-lisa-scanner-preview';
        const thumb = document.createElement('img');
        thumb.className = 'cs-lisa-scanner-thumb';
        thumb.src = scanImage.dataUrl;
        thumb.alt = 'Uploaded suspicious screenshot thumbnail';
        const pMeta = document.createElement('div');
        pMeta.style.fontSize = '0.76rem';
        pMeta.style.color = '#475569';
        pMeta.textContent = `${scanImage.name} · compressed to ${scanImage.width}×${scanImage.height} JPEG (never stored)`;
        prev.append(thumb, pMeta);
        scanBox.appendChild(prev);
      }

      if (scanError) {
        const errP = document.createElement('p');
        errP.style.margin = '0';
        errP.style.fontSize = '0.78rem';
        errP.style.color = '#be123c';
        errP.textContent = scanError;
        scanBox.appendChild(errP);
      }

      if (scanResult && Array.isArray(scanResult.flags) && scanResult.flags.length > 0) {
        const flagUl = document.createElement('ul');
        flagUl.className = 'cs-lisa-scanner-flags';
        for (const fl of scanResult.flags) {
          const li = document.createElement('li');
          li.textContent = fl.label;
          flagUl.appendChild(li);
        }
        scanBox.appendChild(flagUl);
      }

      const submitScanBtn = document.createElement('button');
      submitScanBtn.type = 'button';
      submitScanBtn.className = 'cs-lisa-btn cs-lisa-btn--primary';
      submitScanBtn.style.justifyContent = 'center';
      submitScanBtn.disabled = scanBusy;
      submitScanBtn.textContent = scanBusy ? 'Scanning...' : 'Scan & Hear Lisa Verdict';
      submitScanBtn.addEventListener('click', submitScannerAnalysis);
      scanBox.appendChild(submitScanBtn);

      leftCol.appendChild(scanBox);
    }

    leftCol.append(controlsRow, form);

    // RIGHT COLUMN: Quiz / Do-vs-Don't Scam Card + Live Captions + Control Deck + Research Links
    const rightCol = document.createElement('div');
    rightCol.className = 'cs-lisa-right-col';

    // Feature 5: Interactive 3-Question Voice Quiz + Downloadable Certificate
    if (quizActive) {
      const questions = MODE_QUIZZES[mode] || MODE_QUIZZES.student;
      const qCard = document.createElement('section');
      qCard.className = 'cs-lisa-quiz-card';
      qCard.setAttribute('aria-label', 'Interactive 3-question safety quiz');

      const qHead = document.createElement('div');
      qHead.style.display = 'flex';
      qHead.style.justifyContent = 'space-between';
      qHead.style.alignItems = 'center';
      qHead.style.gap = '8px';

      const qTitle = document.createElement('h2');
      qTitle.className = 'cs-lisa-card-title cs-lisa-display';
      qTitle.textContent = `Quick Safety Quiz · ${AUDIENCE_MODES[mode].label}`;
      const qRight = document.createElement('div');
      qRight.style.display = 'flex';
      qRight.style.gap = '6px';
      qRight.style.alignItems = 'center';
      const scoreBadge = document.createElement('span');
      scoreBadge.className = 'cs-lisa-quiz-score';
      scoreBadge.textContent = `Score: ${quizScore}/3`;
      const qClose = document.createElement('button');
      qClose.type = 'button';
      qClose.className = 'cs-lisa-mini-btn';
      qClose.textContent = '✕';
      qClose.addEventListener('click', () => {
        quizActive = false;
        renderUI();
      });
      qRight.append(scoreBadge, qClose);
      qHead.append(qTitle, qRight);
      qCard.appendChild(qHead);

      if (!quizFinished) {
        const currentQ = questions[quizIndex];
        const stepP = document.createElement('p');
        stepP.style.margin = '0';
        stepP.style.fontSize = '0.76rem';
        stepP.style.fontWeight = '700';
        stepP.style.color = '#1d4ed8';
        stepP.textContent = `Question ${quizIndex + 1} of ${questions.length} · Tap an answer or say A / B / C`;

        const qTextP = document.createElement('p');
        qTextP.className = 'cs-lisa-quiz-q';
        qTextP.textContent = currentQ.question[language];

        const optsWrap = document.createElement('div');
        optsWrap.className = 'cs-lisa-quiz-opts';
        const labels = ['A', 'B', 'C'];
        currentQ.options[language].forEach((optText, idx) => {
          const optBtn = document.createElement('button');
          optBtn.type = 'button';
          const isChosen = quizSelected === idx;
          const isRight = idx === currentQ.correctIndex;
          optBtn.className = `cs-lisa-quiz-opt${
            quizSelected !== null
              ? isRight
                ? ' is-correct'
                : isChosen
                  ? ' is-wrong'
                  : ''
              : ''
          }`;
          optBtn.disabled = quizSelected !== null;
          optBtn.textContent = `${labels[idx]}. ${optText}`;
          optBtn.addEventListener('click', () => handleQuizAnswer(idx));
          optsWrap.appendChild(optBtn);
        });

        qCard.append(stepP, qTextP, optsWrap);

        if (quizSelected !== null) {
          const expP = document.createElement('p');
          expP.style.margin = '0';
          expP.style.fontSize = '0.84rem';
          expP.style.color = '#0f172a';
          expP.textContent = currentQ.explain[language];

          const nextBtn = document.createElement('button');
          nextBtn.type = 'button';
          nextBtn.className = 'cs-lisa-btn cs-lisa-btn--primary';
          nextBtn.style.justifyContent = 'center';
          nextBtn.textContent =
            quizIndex >= questions.length - 1 ? 'View Result & Certificate' : 'Next Question →';
          nextBtn.addEventListener('click', () => {
            if (quizIndex < questions.length - 1) {
              quizIndex += 1;
              quizSelected = null;
              const nq = questions[quizIndex];
              if (nq) {
                session.speakGuidedNarration(
                  `Read Question ${quizIndex + 1} in the active language: "${nq.question[language]}"`,
                  `Question ${quizIndex + 1}: ${nq.question[language]}`,
                  { slow: mode === 'senior' }
                );
              }
            } else {
              quizFinished = true;
            }
            renderUI();
          });
          qCard.append(expP, nextBtn);
        }
      } else {
        const doneTitle = document.createElement('p');
        doneTitle.className = 'cs-lisa-quiz-q';
        doneTitle.textContent =
          quizScore === 3
            ? `Perfect 3/3! You are a CyberShield 360 Safety Champion${memory.userName ? `, ${memory.userName}` : ''}!`
            : `Quiz Complete: ${quizScore}/3! Best saved score: ${Math.max(quizScore, memory.quizHighScore)}/3.`;
        qCard.appendChild(doneTitle);

        const certBtn = document.createElement('button');
        certBtn.type = 'button';
        certBtn.className = 'cs-lisa-cert-btn';
        certBtn.textContent = '⬇ Download Certificate (PNG)';
        certBtn.addEventListener('click', () => {
          const freshMem = loadLisaMemory();
          const dataUrl = generateSafetyCertificatePng({
            userName: freshMem.userName || memory.userName,
            mode,
            score: quizScore,
            total: 3,
          });
          if (!dataUrl) return;
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = `cybershield360-certificate-${mode}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        });

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'cs-lisa-mini-btn';
        retryBtn.textContent = 'Retake Quiz';
        retryBtn.addEventListener('click', openQuickQuiz);

        const btnRow = document.createElement('div');
        btnRow.style.display = 'flex';
        btnRow.style.flexWrap = 'wrap';
        btnRow.style.gap = '8px';
        btnRow.append(certBtn, retryBtn);
        qCard.appendChild(btnRow);
      }

      rightCol.appendChild(qCard);
    }

    // Feature 4: Visual "Do vs. Don't" Scam Card Pop-up
    const activeScamCard = getScamCard(activeScamCardId);
    if (activeScamCard) {
      const sCard = document.createElement('section');
      sCard.className = 'cs-lisa-scam-card';
      sCard.setAttribute('aria-label', `${activeScamCard.title[language]} Do vs. Don't guide`);

      const scHead = document.createElement('div');
      scHead.className = 'cs-lisa-scam-card__head';
      const scTitle = document.createElement('h2');
      scTitle.className = 'cs-lisa-scam-card__title cs-lisa-display';
      scTitle.textContent = `${activeScamCard.chapter} · ${activeScamCard.title[language]}`;
      const scClose = document.createElement('button');
      scClose.type = 'button';
      scClose.className = 'cs-lisa-mini-btn';
      scClose.setAttribute('aria-label', 'Dismiss scam tip card');
      scClose.textContent = '✕';
      scClose.addEventListener('click', () => {
        const latestCap = captions[captions.length - 1];
        if (latestCap) dismissedScamSig = `${latestCap.id}:${activeScamCard.id}`;
        activeScamCardId = null;
        renderUI();
      });
      scHead.append(scTitle, scClose);

      const cols = document.createElement('div');
      cols.className = 'cs-lisa-scam-card__cols';

      const doCol = document.createElement('div');
      doCol.className = 'cs-lisa-scam-col cs-lisa-scam-col--do';
      const doHdr = document.createElement('strong');
      doHdr.textContent = '✓ DO THIS';
      const doUl = document.createElement('ul');
      for (const item of activeScamCard.dos[language]) {
        const li = document.createElement('li');
        li.textContent = item;
        doUl.appendChild(li);
      }
      doCol.append(doHdr, doUl);

      const dontCol = document.createElement('div');
      dontCol.className = 'cs-lisa-scam-col cs-lisa-scam-col--dont';
      const dontHdr = document.createElement('strong');
      dontHdr.textContent = '✕ DON’T DO THIS';
      const dontUl = document.createElement('ul');
      for (const item of activeScamCard.donts[language]) {
        const li = document.createElement('li');
        li.textContent = item;
        dontUl.appendChild(li);
      }
      dontCol.append(dontHdr, dontUl);

      cols.append(doCol, dontCol);
      sCard.append(scHead, cols);
      rightCol.appendChild(sCard);
    }

    // Card 1: Live Captions
    const capCard = document.createElement('section');
    capCard.className = 'cs-lisa-glass-card';
    const capHdr = document.createElement('div');
    capHdr.className = 'cs-lisa-card-header';
    const capTitle = document.createElement('h2');
    capTitle.className = 'cs-lisa-card-title cs-lisa-display';
    capTitle.textContent = isSenior ? 'Live Captions · Large text' : 'Live Captions';
    const capBtns = document.createElement('div');
    capBtns.style.display = 'flex';
    capBtns.style.gap = '6px';
    if (captions.length > 0) {
      const clearCapBtn = document.createElement('button');
      clearCapBtn.type = 'button';
      clearCapBtn.className = 'cs-lisa-mini-btn';
      clearCapBtn.textContent = 'Clear';
      clearCapBtn.addEventListener('click', () => {
        session.clearCaptions();
      });
      capBtns.appendChild(clearCapBtn);
    }
    const capToggleBtn = document.createElement('button');
    capToggleBtn.type = 'button';
    capToggleBtn.className = `cs-lisa-mini-btn${captionsEnabled ? ' is-on' : ''}`;
    capToggleBtn.setAttribute('aria-pressed', String(captionsEnabled));
    capToggleBtn.textContent = captionsEnabled ? 'On' : 'Off';
    capToggleBtn.addEventListener('click', () => {
      captionsEnabled = !captionsEnabled;
      renderUI();
    });
    capBtns.appendChild(capToggleBtn);
    capHdr.append(capTitle, capBtns);
    capCard.appendChild(capHdr);

    if (captionsEnabled) {
      const feed = document.createElement('div');
      feed.className = 'cs-lisa-captions-feed';
      feed.setAttribute('role', 'log');
      feed.setAttribute('aria-live', 'polite');
      if (captions.length === 0) {
        const emp = document.createElement('p');
        emp.className = 'cs-lisa-cap-empty';
        emp.textContent = EMPTY_CAPTIONS_COPY[language];
        feed.appendChild(emp);
      } else {
        for (const entry of captions) {
          if (entry.speaker === 'system') {
            const sys = document.createElement('p');
            sys.className = 'cs-lisa-cap-sys';
            sys.textContent = entry.text;
            feed.appendChild(sys);
            continue;
          }
          const isLisa = entry.speaker === 'lisa';
          const row = document.createElement('div');
          row.className = `cs-lisa-cap-turn ${isLisa ? 'is-lisa' : 'is-user'}`;
          const meta = document.createElement('div');
          meta.className = 'cs-lisa-cap-meta';
          meta.textContent = `${
            isLisa ? (entry.isRoleplay ? 'Lisa · Roleplay Caller' : 'Lisa') : 'You'
          }${!entry.isFinal ? ' · Speaking' : ''}`;
          const bubble = document.createElement('p');
          bubble.className = 'cs-lisa-cap-bubble';
          bubble.textContent = entry.text;
          row.append(meta, bubble);

          if (isLisa && Array.isArray(entry.sources) && entry.sources.length > 0) {
            const srcRow = document.createElement('div');
            srcRow.style.display = 'flex';
            srcRow.style.flexWrap = 'wrap';
            srcRow.style.gap = '8px';
            srcRow.style.fontSize = '0.72rem';
            srcRow.style.color = '#64748b';
            srcRow.appendChild(document.createTextNode('Sources:'));
            for (const src of entry.sources) {
              const a = document.createElement('a');
              a.href = src.url;
              a.target = '_blank';
              a.rel = 'noopener noreferrer';
              a.style.color = '#2563eb';
              a.style.textDecoration = 'underline';
              a.textContent = src.title;
              srcRow.appendChild(a);
            }
            row.appendChild(srcRow);
          }
          feed.appendChild(row);
        }
      }
      capCard.appendChild(feed);
      requestAnimationFrame(() => {
        feed.scrollTop = feed.scrollHeight;
      });
    }

    // Card 2: Audience Mode + Language + Auto-Detect
    const deckCard = document.createElement('section');
    deckCard.className = 'cs-lisa-glass-card';

    const modeHead = document.createElement('div');
    modeHead.style.display = 'flex';
    modeHead.style.justifyContent = 'space-between';
    modeHead.style.alignItems = 'baseline';
    modeHead.style.marginBottom = '10px';
    const modeH2 = document.createElement('h2');
    modeH2.className = 'cs-lisa-card-title cs-lisa-display';
    modeH2.textContent = 'Audience Mode';
    const voiceLabel = document.createElement('span');
    voiceLabel.style.fontSize = '0.75rem';
    voiceLabel.style.color = '#475569';
    voiceLabel.textContent = `Voice: ${activeVoice}`;
    modeHead.append(modeH2, voiceLabel);

    const modeGrid = document.createElement('div');
    modeGrid.className = 'cs-lisa-seg-grid';
    for (const m of MODE_LIST) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cs-lisa-seg-btn${m.id === mode ? ' is-active' : ''}`;
      b.appendChild(document.createTextNode(m.label));
      const small = document.createElement('small');
      small.textContent = m.ageRange;
      b.appendChild(small);
      b.addEventListener('click', () => setModeState(m.id));
      modeGrid.appendChild(b);
    }

    const modeDesc = document.createElement('p');
    modeDesc.style.margin = '10px 0 0';
    modeDesc.style.fontSize = isSenior ? '0.94rem' : '0.82rem';
    modeDesc.style.color = '#475569';
    modeDesc.style.lineHeight = '1.5';
    modeDesc.textContent = AUDIENCE_MODES[mode].description[language];

    // Any Indian Language Section
    const langWrap = document.createElement('div');
    langWrap.style.marginTop = '16px';
    langWrap.style.paddingTop = '14px';
    langWrap.style.borderTop = '1px solid #e2e8f0';

    const langTop = document.createElement('div');
    langTop.style.display = 'flex';
    langTop.style.alignItems = 'center';
    langTop.style.justifyContent = 'space-between';
    langTop.style.marginBottom = '8px';

    const langH3 = document.createElement('h3');
    langH3.className = 'cs-lisa-card-title cs-lisa-display';
    langH3.textContent = 'Any Indian Language';

    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = `cs-lisa-mini-btn${autoDetect ? ' is-on' : ''}`;
    autoBtn.setAttribute('role', 'switch');
    autoBtn.setAttribute('aria-checked', String(autoDetect));
    autoBtn.textContent = autoDetect ? 'Auto-detect On' : 'Auto-detect Off';
    autoBtn.addEventListener('click', () => {
      autoDetect = !autoDetect;
      if (autoDetect) {
        selectedLangChip = 'auto';
      } else {
        detectedNote = null;
      }
      session.setAutoDetect(autoDetect);
      renderUI();
    });
    langTop.append(langH3, autoBtn);

    const langChipsWrap = document.createElement('div');
    langChipsWrap.className = 'cs-lisa-lang-chips';
    for (const chip of INDIAN_LANGUAGE_CHIPS) {
      const isSelected =
        chip.id === 'auto'
          ? selectedLangChip === 'auto' && autoDetect
          : selectedLangChip === chip.id;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cs-lisa-lang-chip${isSelected ? ' is-active' : ''}`;
      b.textContent = chip.label;
      b.addEventListener('click', () => {
        selectedLangChip = chip.id;
        if (chip.id === 'auto') {
          autoDetect = true;
          detectedNote = null;
          session.setIndianLanguageProfile({
            language: 'en-IN',
            autoDetect: true,
            indianLanguageHint: chip.hintName,
            speechLocale: chip.speechLocale,
          });
          setLanguageState('en-IN', { propagateToSite: false });
          return;
        }
        language = chip.mappedCode;
        detectedNote = `Preferred Indian language: ${chip.hintName} · Any Indian language auto-detect stays active.`;
        session.setIndianLanguageProfile({
          language: chip.mappedCode,
          autoDetect,
          indianLanguageHint: chip.hintName,
          speechLocale: chip.speechLocale,
        });
        if (chip.mappedCode === 'kn') onLanguageChange?.('kn');
        if (chip.mappedCode === 'en-IN') onLanguageChange?.('en');
        renderUI();
      });
      langChipsWrap.appendChild(b);
    }

    const langNote = document.createElement('p');
    langNote.style.margin = '8px 0 0';
    langNote.style.fontSize = '0.75rem';
    langNote.style.color = '#64748b';
    langNote.textContent =
      detectedNote ||
      (autoDetect
        ? 'Speak in ANY Indian language — English, Hindi, Kannada, Telugu, Tamil, Malayalam, Marathi, Bengali, Gujarati, Hinglish, or Kanglish — Lisa replies naturally.'
        : 'Manual language lock active.');

    langWrap.append(langTop, langChipsWrap, langNote);
    deckCard.append(modeHead, modeGrid, modeDesc, langWrap);

    // Card 3: Roleplay Drill
    const roleplayCard = document.createElement('section');
    roleplayCard.className = 'cs-lisa-glass-card';
    const rpHead = document.createElement('div');
    rpHead.style.display = 'flex';
    rpHead.style.justifyContent = 'space-between';
    rpHead.style.alignItems = 'flex-start';
    rpHead.style.gap = '12px';

    const rpCopy = document.createElement('div');
    const rpH2 = document.createElement('h2');
    rpH2.className = 'cs-lisa-card-title cs-lisa-display';
    rpH2.textContent = 'Roleplay Drill';
    const rpDesc = document.createElement('p');
    rpDesc.style.margin = '4px 0 0';
    rpDesc.style.fontSize = '0.82rem';
    rpDesc.style.color = '#475569';
    rpDesc.textContent = 'Practice saying no to a realistic scam call, then get warm feedback from Lisa.';
    rpCopy.append(rpH2, rpDesc);

    const rpSwitch = document.createElement('button');
    rpSwitch.type = 'button';
    rpSwitch.role = 'switch';
    rpSwitch.className = 'cs-lisa-switch';
    rpSwitch.setAttribute('aria-checked', String(roleplayEnabled));
    rpSwitch.setAttribute('aria-label', 'Toggle Roleplay Drill');
    const rpThumb = document.createElement('span');
    rpThumb.className = 'cs-lisa-switch__thumb';
    rpSwitch.appendChild(rpThumb);
    rpSwitch.addEventListener('click', () => {
      roleplayEnabled = !roleplayEnabled;
      errorDetails = null;
      session.setRoleplay(roleplayEnabled, scenarioId);
      renderUI();
    });

    rpHead.append(rpCopy, rpSwitch);
    roleplayCard.appendChild(rpHead);

    for (const sc of AUDIENCE_MODES[mode].roleplayScenarios) {
      const scBtn = document.createElement('button');
      scBtn.type = 'button';
      scBtn.className = `cs-lisa-scenario-btn${sc.id === scenarioId ? ' is-active' : ''}`;
      const strong = document.createElement('strong');
      strong.textContent = sc.title[language];
      const span = document.createElement('span');
      span.textContent = sc.summary[language];
      scBtn.append(strong, span);
      scBtn.addEventListener('click', () => {
        scenarioId = sc.id;
        if (roleplayEnabled) {
          session.setRoleplay(true, sc.id);
        }
        renderUI();
      });
      roleplayCard.appendChild(scBtn);
    }

    // Card 4: Quick-Start Prompts + CyberShield 360 Topics
    const promptCard = document.createElement('section');
    promptCard.className = 'cs-lisa-glass-card';
    const prH2 = document.createElement('h2');
    prH2.className = 'cs-lisa-card-title cs-lisa-display';
    prH2.textContent = 'Quick-Start Prompts';
    promptCard.appendChild(prH2);

    const chipCol = document.createElement('div');
    chipCol.className = 'cs-lisa-chip-col';
    for (const chip of AUDIENCE_MODES[mode].quickStarts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cs-lisa-prompt-btn';
      b.append(document.createTextNode(chip.label[language]), document.createTextNode('↗'));
      b.addEventListener('click', () => {
        errorDetails = null;
        session.sendTextMessage(chip.prompt[language]);
      });
      chipCol.appendChild(b);
    }
    promptCard.appendChild(chipCol);

    const platBox = document.createElement('div');
    platBox.style.marginTop = '14px';
    platBox.style.paddingTop = '12px';
    platBox.style.borderTop = '1px solid #e2e8f0';
    const platLbl = document.createElement('p');
    platLbl.style.margin = '0';
    platLbl.style.fontSize = '0.75rem';
    platLbl.style.fontWeight = '700';
    platLbl.style.color = '#475569';
    platLbl.textContent = 'Ask About CyberShield 360';
    const pillRow = document.createElement('div');
    pillRow.className = 'cs-lisa-topic-pills';
    const platTopics = [
      { label: 'Explain my dashboard', prompt: 'Lisa, explain my CyberShield 360 dashboard, modes, progress tracker, and accessibility panel.' },
      { label: 'Ch. 01 Phishing', prompt: 'Lisa, explain Chapter 1 Phishing and Suspicious Links with a quick Indian example.' },
      { label: 'Ch. 02 UPI & QR', prompt: 'Lisa, explain Chapter 2 UPI and QR Payment Fraud simply.' },
      { label: 'Scam Lab (5 cases)', prompt: 'Lisa, how does the Scam Lab work with SAFE, SUSPICIOUS, and FRAUDULENT cases?' },
      { label: '4-step emergency plan', prompt: 'Lisa, walk me through the Safety Guide 4-step emergency plan.' },
    ];
    for (const item of platTopics) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cs-lisa-topic-pill';
      b.textContent = item.label;
      b.addEventListener('click', () => {
        errorDetails = null;
        session.sendTextMessage(item.prompt);
      });
      pillRow.appendChild(b);
    }
    platBox.append(platLbl, pillRow);
    promptCard.appendChild(platBox);

    // Card 5: Visual Learning & Media Card + Live Sources
    const hasVisualMedia = Boolean(
      research.youtubeUrl ||
        research.googleImagesUrl ||
        research.wikipediaUrl ||
        research.latestNewsUrl ||
        research.sources.length > 0
    );
    const resCard = document.createElement('section');
    resCard.className = 'cs-lisa-glass-card';
    const resHdr = document.createElement('div');
    resHdr.className = 'cs-lisa-card-header';
    const resH2 = document.createElement('h2');
    resH2.className = 'cs-lisa-card-title cs-lisa-display';
    resH2.textContent = hasVisualMedia ? 'Visual Learning & Media Card' : 'Live Sources & Research Links';
    resHdr.appendChild(resH2);
    if (hasVisualMedia) {
      const clearResBtn = document.createElement('button');
      clearResBtn.type = 'button';
      clearResBtn.className = 'cs-lisa-mini-btn';
      clearResBtn.textContent = 'Clear';
      clearResBtn.addEventListener('click', () => session.clearResearch());
      resHdr.appendChild(clearResBtn);
    }
    resCard.appendChild(resHdr);

    if (research.topic || research.queries.length > 0) {
      const qLine = document.createElement('p');
      qLine.style.margin = '10px 0 0';
      qLine.style.fontSize = '0.75rem';
      qLine.style.fontWeight = '600';
      qLine.style.color = '#334155';
      qLine.textContent = research.topic
        ? `Topic: ${research.topic}`
        : `Searched: ${research.queries.slice(0, 3).map((q) => `“${q}”`).join(' · ')}`;
      resCard.appendChild(qLine);
    }

    if (!hasVisualMedia) {
      const resHint = document.createElement('p');
      resHint.style.margin = '10px 0 0';
      resHint.style.fontSize = isSenior ? '0.94rem' : '0.82rem';
      resHint.style.color = '#475569';
      resHint.textContent =
        'Ask Lisa about any real-world story, Bengaluru scam, UPI alert, or AI news — YouTube Videos, Google Images, Wikipedia, and Latest News appear right here.';
      const nRow = document.createElement('div');
      nRow.className = 'cs-lisa-topic-pills';
      for (const np of NEWS_PROMPTS[language]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cs-lisa-topic-pill';
        b.style.color = '#1d4ed8';
        b.textContent = np.label;
        b.addEventListener('click', () => {
          errorDetails = null;
          session.sendTextMessage(np.prompt);
        });
        nRow.appendChild(b);
      }
      resCard.append(resHint, nRow);
    } else {
      if (research.thumbnailUrl) {
        const visCard = document.createElement('div');
        visCard.className = 'cs-lisa-research-visual';
        const visImg = document.createElement('img');
        visImg.src = research.thumbnailUrl;
        visImg.alt = research.visualTitle || 'CyberShield threat reference';
        visImg.loading = 'lazy';
        const visMeta = document.createElement('div');
        const visStrong = document.createElement('strong');
        visStrong.textContent = research.visualTitle || 'CyberShield Threat Reference';
        const visSub = document.createElement('span');
        visSub.textContent = 'Visual Guide · Explore 4 Trusted Resources Below';
        visMeta.append(visStrong, visSub);
        visCard.append(visImg, visMeta);
        resCard.appendChild(visCard);
      }

      const mediaGrid = document.createElement('div');
      mediaGrid.className = 'cs-lisa-media-grid';
      const topicForLinks = research.topic || research.lastTopic || 'Cybercrime awareness India';
      const mediaButtons = [
        {
          label: 'YouTube Videos',
          sub: 'Watch explained videos',
          badgeClass: 'yt',
          badge: 'YouTube',
          href:
            research.youtubeUrl ||
            `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topicForLinks} explained`)}`,
        },
        {
          label: 'Google Images',
          sub: 'View visual examples',
          badgeClass: 'gov',
          badge: 'Images',
          href:
            research.googleImagesUrl ||
            `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(topicForLinks)}`,
        },
        {
          label: 'Wikipedia',
          sub: 'Read reference overview',
          badgeClass: 'wiki',
          badge: 'Wikipedia',
          href:
            research.wikipediaUrl ||
            `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(topicForLinks)}`,
        },
        {
          label: 'Latest News (Google)',
          sub: 'Recent articles & alerts',
          badgeClass: 'news',
          badge: 'News',
          href:
            research.latestNewsUrl ||
            `https://www.google.com/search?tbm=nws&q=${encodeURIComponent(topicForLinks)}`,
        },
      ];

      for (const mb of mediaButtons) {
        const btn = document.createElement('a');
        btn.className = 'cs-lisa-media-btn';
        btn.href = mb.href;
        btn.target = '_blank';
        btn.rel = 'noopener noreferrer';
        const badge = document.createElement('span');
        badge.className = `cs-lisa-source-badge cs-lisa-source-badge--${mb.badgeClass}`;
        badge.textContent = mb.badge;
        const strong = document.createElement('strong');
        strong.textContent = `${mb.label} ↗`;
        const sub = document.createElement('span');
        sub.className = 'cs-lisa-media-sub';
        sub.textContent = mb.sub;
        btn.append(badge, strong, sub);
        mediaGrid.appendChild(btn);
      }
      resCard.appendChild(mediaGrid);

      const extraSources = research.sources.filter(
        (s) => s.kind === 'official' || s.kind === 'news'
      );
      if (extraSources.length > 0) {
        const sGrid = document.createElement('div');
        sGrid.className = 'cs-lisa-sources-grid';
        for (const src of extraSources) {
          const a = document.createElement('a');
          a.className = 'cs-lisa-source-card';
          a.href = src.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const host = hostnameFromUrl(src.url, src.domain);
          const isGov = src.kind === 'official' || host.endsWith('.gov.in');
          const badge = document.createElement('span');
          badge.className = `cs-lisa-source-badge cs-lisa-source-badge--${isGov ? 'gov' : 'news'}`;
          badge.textContent = isGov ? 'Official Portal' : 'News Source';
          const st = document.createElement('strong');
          st.textContent = src.title;
          const dm = document.createElement('span');
          dm.textContent = `${host} ↗`;
          a.append(badge, st, dm);
          sGrid.appendChild(a);
        }
        resCard.appendChild(sGrid);
      }
    }

    // Card 6: Urgent Fraud Reporting Strip
    const urgent = document.createElement('section');
    urgent.className = 'cs-lisa-urgent-strip';
    const uText = document.createElement('div');
    const uTitle = document.createElement('p');
    uTitle.style.margin = '0';
    uTitle.style.fontSize = '0.76rem';
    uTitle.style.fontWeight = '700';
    uTitle.style.color = '#78350f';
    uTitle.textContent = 'Urgent Fraud Reporting (India)';
    const uLinks = document.createElement('p');
    uLinks.style.margin = '3px 0 0';
    uLinks.style.fontSize = '0.75rem';
    const p1 = document.createElement('a');
    p1.href = INDIA_HELPLINE.portal;
    p1.target = '_blank';
    p1.rel = 'noopener noreferrer';
    p1.textContent = INDIA_HELPLINE.portalLabel;
    const p2 = document.createElement('a');
    p2.href = INDIA_HELPLINE.sancharSaathi;
    p2.target = '_blank';
    p2.rel = 'noopener noreferrer';
    p2.textContent = INDIA_HELPLINE.sancharSaathiLabel;
    uLinks.append(p1, document.createTextNode(' · '), p2);
    uText.append(uTitle, uLinks);

    const dialA = document.createElement('a');
    dialA.className = 'cs-lisa-dial-btn';
    dialA.href = `tel:${INDIA_HELPLINE.number}`;
    dialA.textContent = `Dial ${INDIA_HELPLINE.number}`;
    urgent.append(uText, dialA);

    rightCol.append(capCard, deckCard, roleplayCard, promptCard, resCard, urgent);
    grid.append(leftCol, rightCol);
    main.appendChild(grid);
    studioEl.append(header, main);

    // Feature 3: One-Tap "I Think I Got Scammed" Calm Emergency Overlay
    if (panicOpen) {
      const pOverlay = document.createElement('div');
      pOverlay.className = 'cs-lisa-panic-overlay';
      pOverlay.setAttribute('role', 'dialog');
      pOverlay.setAttribute('aria-modal', 'true');
      pOverlay.setAttribute('aria-label', '60-second emergency cyber fraud recovery');

      const pCard = document.createElement('div');
      pCard.className = 'cs-lisa-panic-card';

      const pHead = document.createElement('div');
      pHead.className = 'cs-lisa-panic-header';
      const pCopy = document.createElement('div');
      const pH2 = document.createElement('h2');
      pH2.className = 'cs-lisa-panic-title cs-lisa-display';
      pH2.textContent = 'Stay Calm — 60-Second Scam Recovery';
      const pSub = document.createElement('p');
      pSub.className = 'cs-lisa-panic-sub';
      pSub.textContent =
        'Act immediately inside the golden hour to freeze stolen money and protect your bank account.';
      pCopy.append(pH2, pSub);
      const pClose = document.createElement('button');
      pClose.type = 'button';
      pClose.className = 'cs-lisa-close';
      pClose.setAttribute('aria-label', 'Close emergency recovery overlay');
      pClose.textContent = '✕';
      pClose.addEventListener('click', () => {
        panicOpen = false;
        renderUI();
      });
      pHead.append(pCopy, pClose);

      const call1930 = document.createElement('a');
      call1930.className = 'cs-lisa-panic-call-btn';
      call1930.href = 'tel:1930';
      call1930.textContent = '📞 Call 1930 Now — National Cyber Helpline';

      const checkBoxWrap = document.createElement('div');
      checkBoxWrap.className = 'cs-lisa-panic-checklist';
      const checkTitle = document.createElement('strong');
      checkTitle.style.fontSize = '0.88rem';
      checkTitle.textContent = 'Bank UPI & Card Freeze Checklist:';
      checkBoxWrap.appendChild(checkTitle);
      const checkLabels = [
        '1. Open your banking/UPI app and disable or freeze your UPI ID immediately.',
        '2. Temporarily block your debit and credit cards inside the official bank app or bank helpline.',
        '3. Disconnect calls and uninstall any unknown screen-share or .apk apps (turn on Airplane Mode if needed).',
        '4. Change netbanking/email passwords from a different trusted device.',
      ];
      checkLabels.forEach((labelTxt, idx) => {
        const lbl = document.createElement('label');
        lbl.className = 'cs-lisa-panic-check';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(panicChecklist[idx]);
        cb.addEventListener('change', () => {
          panicChecklist[idx] = cb.checked;
        });
        const sp = document.createElement('span');
        sp.textContent = labelTxt;
        lbl.append(cb, sp);
        checkBoxWrap.appendChild(lbl);
      });

      const reminder = document.createElement('div');
      reminder.className = 'cs-lisa-panic-reminder';
      reminder.innerHTML =
        '<strong>Save Evidence:</strong> Take clear screenshots of SMS alerts, WhatsApp chats, caller phone numbers, UPI IDs, and 12-digit transaction UTR reference numbers before deleting anything.';

      const pActions = document.createElement('div');
      pActions.className = 'cs-lisa-panic-actions';
      const portalA = document.createElement('a');
      portalA.className = 'cs-lisa-panic-portal-btn';
      portalA.href = 'https://cybercrime.gov.in';
      portalA.target = '_blank';
      portalA.rel = 'noopener noreferrer';
      portalA.textContent = 'Report at cybercrime.gov.in ↗';

      const replayBtn = document.createElement('button');
      replayBtn.type = 'button';
      replayBtn.className = 'cs-lisa-btn';
      replayBtn.textContent = '🔊 Hear Steps Aloud';
      replayBtn.addEventListener('click', openPanicMode);

      pActions.append(portalA, replayBtn);
      pCard.append(pHead, call1930, checkBoxWrap, reminder, pActions);
      pOverlay.appendChild(pCard);
      studioEl.appendChild(pOverlay);
    }

    if (wasInputFocused) {
      textInput.focus();
      if (selStart !== null && selEnd !== null) {
        try {
          textInput.setSelectionRange(selStart, selEnd);
        } catch {
          // Ignore selection errors on unsupported input types
        }
      }
    }
  }

  function renderFloatOrb() {
    floatEl.innerHTML = '';
    const active = isSessionLive();
    const activeVoice = resolvedVoice?.voiceName || resolveModeVoice(mode, getActiveSubMode()).voiceName;

    const top = document.createElement('div');
    top.style.display = 'flex';
    top.style.justifyContent = 'space-between';
    top.style.alignItems = 'center';
    top.style.gap = '8px';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'cs-lisa-display';
    title.style.fontWeight = '800';
    title.style.fontSize = '0.92rem';
    title.textContent = `Lisa · ${activeVoice}`;
    const st = document.createElement('div');
    st.style.fontSize = '0.74rem';
    st.style.color = '#64748b';
    st.textContent = `${AUDIENCE_MODES[mode].label} · ${
      sessionState === 'speaking'
        ? 'Speaking'
        : sessionState === 'listening'
          ? 'Listening'
          : sessionState === 'connecting'
            ? 'Connecting'
            : 'Ready'
    }`;
    left.append(title, st);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = '6px';
    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'cs-lisa-mini-btn';
    expandBtn.textContent = 'Expand';
    expandBtn.addEventListener('click', () => open({ floating: false }));

    const closeFloatBtn = document.createElement('button');
    closeFloatBtn.type = 'button';
    closeFloatBtn.className = 'cs-lisa-mini-btn';
    closeFloatBtn.setAttribute('aria-label', 'Close floating Lisa assistant');
    closeFloatBtn.textContent = '✕';
    closeFloatBtn.addEventListener('click', () => close({ stopVoice: true }));
    actions.append(expandBtn, closeFloatBtn);
    top.append(left, actions);

    const stage = document.createElement('div');
    stage.className = 'cs-lisa-float__stage';
    mountVisualStage(stage, true);

    const modeGrid = document.createElement('div');
    modeGrid.className = 'cs-lisa-seg-grid';
    for (const m of MODE_LIST) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cs-lisa-seg-btn${m.id === mode ? ' is-active' : ''}`;
      b.textContent = m.label;
      b.addEventListener('click', () => setModeState(m.id));
      modeGrid.appendChild(b);
    }

    const langGrid = document.createElement('div');
    langGrid.className = 'cs-lisa-seg-grid';
    for (const l of LANGUAGE_LIST) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cs-lisa-seg-btn${l.code === language ? ' is-active' : ''}`;
      b.textContent = l.nativeLabel;
      b.addEventListener('click', () => setLanguageState(l.code));
      langGrid.appendChild(b);
    }

    const latestTwo = captions.slice(-2);
    const miniCap = document.createElement('div');
    miniCap.style.fontSize = '0.76rem';
    miniCap.style.lineHeight = '1.45';
    miniCap.style.color = '#334155';
    miniCap.style.background = '#f8fafc';
    miniCap.style.padding = '8px 10px';
    miniCap.style.borderRadius = '10px';
    miniCap.style.border = '1px solid #e2e8f0';
    if (latestTwo.length === 0) {
      miniCap.textContent = 'Tap Start Voice or Expand to ask Lisa any question.';
    } else {
      for (const c of latestTwo) {
        const line = document.createElement('div');
        line.textContent = `${c.speaker === 'lisa' ? 'Lisa: ' : c.speaker === 'user' ? 'You: ' : ''}${c.text}`;
        miniCap.appendChild(line);
      }
    }

    const btnRow = document.createElement('div');
    btnRow.style.display = 'flex';
    btnRow.style.gap = '8px';
    const fCallBtn = document.createElement('button');
    fCallBtn.type = 'button';
    fCallBtn.style.flex = '1';
    fCallBtn.className = `cs-lisa-btn ${active ? 'cs-lisa-btn--danger' : 'cs-lisa-btn--primary'}`;
    fCallBtn.style.justifyContent = 'center';
    fCallBtn.textContent = active ? 'End Call' : 'Start Voice';
    fCallBtn.addEventListener('click', handleToggleCall);

    const fMuteBtn = document.createElement('button');
    fMuteBtn.type = 'button';
    fMuteBtn.className = `cs-lisa-btn${muted ? ' is-muted' : ''}`;
    fMuteBtn.textContent = muted ? 'Unmute' : 'Mute';
    fMuteBtn.addEventListener('click', () => {
      muted = !muted;
      session.setMuted(muted);
      renderUI();
    });
    btnRow.append(fCallBtn, fMuteBtn);

    floatEl.append(top, stage, modeGrid, langGrid, miniCap, btnRow);
  }

  function renderUI() {
    stopStageRenderers();
    if (!isOpen) {
      studioEl.setAttribute('hidden', '');
      floatEl.setAttribute('hidden', '');
      return;
    }

    if (isFloating) {
      studioEl.setAttribute('hidden', '');
      floatEl.removeAttribute('hidden');
      renderFloatOrb();
    } else {
      floatEl.setAttribute('hidden', '');
      studioEl.removeAttribute('hidden');
      renderStudio();
    }
  }

  headerTrigger?.addEventListener('click', () => {
    if (isOpen && !isFloating) {
      close({ stopVoice: true });
    } else {
      open({ floating: false });
    }
  });

  fabTrigger?.addEventListener('click', () => {
    open({ floating: false });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen) {
      if (panicOpen) {
        panicOpen = false;
        renderUI();
      } else {
        close({ stopVoice: true });
      }
    }
  });

  return {
    open,
    close,
    syncContext() {
      const nextMode = mapSiteModeToLisa(getAudienceMode());
      const siteLang = getLanguage();
      const mappedLang = mapSiteLangToLisa(siteLang);
      let changed = false;

      if (nextMode !== mode) {
        mode = nextMode;
        studentSubMode = 'waveform';
        seniorSubMode = 'waveform';
        scenarioId = getDefaultScenario(mode).id;
        roleplayEnabled = false;
        resolvedVoice = { voiceName: resolveModeVoice(mode).voiceName, isFallback: false };
        void session.setMode(mode, scenarioId);
        changed = true;
      }

      if (mappedLang !== language && (siteLang === 'kn' || language !== 'hi-IN')) {
        language = mappedLang;
        session.setLanguage(language, !autoDetect);
        changed = true;
      }

      if (changed && isOpen) {
        renderUI();
      }
    },
    explainChapter({ chapterNumber, chapterTitle }) {
      const siteMode = mapSiteModeToLisa(getAudienceMode());
      const siteLang = mapSiteLangToLisa(getLanguage());
      mode = siteMode;
      language = siteLang;
      errorDetails = null;
      memory = saveLisaMemory({ lastMode: mode, lastTopic: chapterTitle });
      session.setMemoryContext(memory);
      session.setActiveChapterContext(chapterNumber);
      const topicMatch = detectScamCardTopic(`Chapter ${chapterNumber} ${chapterTitle}`);
      if (topicMatch) activeScamCardId = topicMatch;
      open({ floating: false });

      const prompt =
        language === 'kn'
          ? `ದಯವಿಟ್ಟು ಅಧ್ಯಾಯ ${chapterNumber} (${chapterTitle}) ಅನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಿ, ಪ್ರಮುಖ ಎಚ್ಚರಿಕೆ ಚಿಹ್ನೆಗಳು ಮತ್ತು ಸುರಕ್ಷತಾ ನಿಯಮವನ್ನು ತಿಳಿಸಿ.`
          : language === 'hi-IN'
            ? `कृपया अध्याय ${chapterNumber} (${chapterTitle}) को आसान शब्दों में समझाएं, चेतावनी के संकेत और सुरक्षा नियम बताएं।`
            : `Lisa, please explain Chapter ${chapterNumber} (${chapterTitle}) simply for me, including key red flags, an Indian example, and the golden safety rule.`;
      session.sendTextMessage(prompt);
    },
  };
}
