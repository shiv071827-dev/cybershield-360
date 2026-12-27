import gsap from 'gsap';
import { createLisaController } from '../ai/lisa-controller.js';
import { normalizeAudienceMode, normalizeLisaLanguage } from '../ai/lisa-personality.js';
import {
  checkLiveVoiceEnvironment,
  createLisaLiveVoiceProvider,
} from '../ai/lisa-live-voice-provider.js';
import {
  createBrowserSpeechFallback,
  getBrowserVoiceCapabilities,
  getInstalledVoicesForLanguage,
} from '../ai/browser-speech-fallback.js';
import { createLisaPipecatProvider } from '../ai/lisa-pipecat-provider.js';
import { createLisaAvatarStage } from '../three/lisa-avatar-stage.js';
import { announceToScreenReader } from '../utils/accessibility.js';

/**
 * LISA Full-Screen Immersive Companion UI (3D Avatar + Text Chat + Live Voice)
 * ---------------------------------------------------------------------------
 * Evolves LISA from a side drawer into a full-viewport CYBERSHIELD 360 AI
 * sanctuary featuring:
 *   - Real-time Three.js holographic companion bust & waveform (with SVG fallback)
 *   - Genuine Web Audio mic & output amplitude driving avatar states
 *   - English, Kannada & Hindi + Kids / Student / Senior audience modes
 *   - Cyber-safety contextual quick-topic rail
 *   - Inline Clear confirmation, background scroll-lock + scrollY restore
 *   - GSAP restrained entrance/tab choreography honoring reduced-motion
 */

const VOICE_SPEED_VALUES = {
  slow: 0.85,
  normal: 1.0,
  brisk: 1.15,
};

const TOPIC_ICON_PATHS = {
  phishing:
    '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  upi: '<rect x="3" y="3" width="7" height="7" rx="1.2" stroke="currentColor" stroke-width="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.2" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.2" stroke="currentColor" stroke-width="1.8"/><path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  care: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  otp: '<rect x="5" y="11" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M8 11V7a4 4 0 1 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  job: '<rect x="2" y="7" width="20" height="14" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" stroke="currentColor" stroke-width="1.8"/>',
  impersonation:
    '<circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c1.8-3.6 5-5 8-5s6.2 1.4 8 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  investment:
    '<path d="M3 17l6-6 4 4 8-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 7h4v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  ai: '<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10 2.1 2.1m0-14.2-2.1 2.1m-10 10-2.1 2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  emergency:
    '<path d="M12 2L20 5.5V11.5C20 16.8 16.5 21 12 22.5C7.5 21 4 16.8 4 11.5V5.5L12 2Z" stroke="currentColor" stroke-width="1.8"/><path d="M12 8v5m0 3h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
};

const LISA_TOPICS = {
  en: [
    { id: 'phishing', label: 'Phishing & Links', prompt: 'How do I check if an SMS or email link is a phishing scam?' },
    { id: 'upi', label: 'UPI & QR Fraud', prompt: 'Why is entering my UPI PIN or scanning a QR code to receive money dangerous?' },
    { id: 'care', label: 'Fake Customer Care', prompt: 'What should I know about fake customer care numbers found in web search?' },
    { id: 'otp', label: 'OTP & Remote Apps', prompt: 'Why should I never share an OTP or install screen-sharing apps for a caller?' },
    { id: 'job', label: 'Job & Scholarship', prompt: 'How can I spot a fake job, internship, or scholarship registration fee?' },
    { id: 'impersonation', label: 'Impersonation', prompt: 'Someone using my friend or boss photo asked for urgent money—what do I do?' },
    { id: 'investment', label: 'Investment Traps', prompt: 'What are the red flags of stock group, task, or guaranteed-profit scams?' },
    { id: 'ai', label: 'AI & Deepfakes', prompt: 'How do I verify an urgent AI voice clone or digital-arrest video call?' },
    { id: 'emergency', label: '1930 Emergency', prompt: 'What immediate steps and official Indian portals help report cyber fraud?' },
  ],
  kn: [
    { id: 'phishing', label: 'ಫಿಶಿಂಗ್ ಲಿಂಕ್‌ಗಳು', prompt: 'SMS ಅಥವಾ ಇಮೇಲ್ ಲಿಂಕ್ ಸುರಕ್ಷಿತವೇ ಎಂದು ಹೇಗೆ ಪರೀಕ್ಷಿಸಬೇಕು?' },
    { id: 'upi', label: 'UPI ಮತ್ತು QR ವಂಚನೆ', prompt: 'ಹಣ ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಅಥವಾ UPI PIN ಹಾಕುವುದು ಏಕೆ ಅಪಾಯಕಾರಿ?' },
    { id: 'care', label: 'ನಕಲಿ ಸಹಾಯವಾಣಿ', prompt: 'ಹುಡುಕಾಟದಲ್ಲಿ ಸಿಗುವ ನಕಲಿ ಕಸ್ಟಮರ್ ಕೇರ್ ಸಂಖ್ಯೆಗಳ ಬಗ್ಗೆ ಏನು ಎಚ್ಚರ ವಹಿಸಬೇಕು?' },
    { id: 'otp', label: 'OTP ಮತ್ತು ರಿಮೋಟ್ ಆ್ಯಪ್', prompt: 'OTP ಅಥವಾ ಸ್ಕ್ರೀನ್ ಶೇರಿಂಗ್ ಆ್ಯಪ್‌ಗಳನ್ನು ಏಕೆ ಹಂಚಿಕೊಳ್ಳಬಾರದು?' },
    { id: 'job', label: 'ಉದ್ಯೋಗ / ವಿದ್ಯಾರ್ಥಿವೇತನ', prompt: 'ನಕಲಿ ಉದ್ಯೋಗ ಅಥವಾ ವಿದ್ಯಾರ್ಥಿವೇತನ ಶುಲ್ಕ ವಂಚನೆ ಗುರುತಿಸುವುದು ಹೇಗೆ?' },
    { id: 'impersonation', label: 'ನಕಲಿ ಗುರುತು', prompt: 'ಪರಿಚಿತರ ಫೋಟೋ ಬಳಸಿ ತುರ್ತು ಹಣ ಕೇಳಿದರೆ ಏನು ಮಾಡಬೇಕು?' },
    { id: 'investment', label: 'ಹೂಡಿಕೆ ವಂಚನೆ', prompt: 'ನಕಲಿ ಲಾಭ ಅಥವಾ ಟಾಸ್ಕ್ ಹೂಡಿಕೆ ವಂಚನೆಯ ಚಿಹ್ನೆಗಳು ಯಾವುವು?' },
    { id: 'ai', label: 'AI ಡೀಪ್‌ಫೇಕ್ ಕರೆ', prompt: 'AI ಧ್ವನಿ ಅಥವಾ ನಕಲಿ ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ ವೀಡಿಯೊ ಕರೆಯನ್ನು ಹೇಗೆ ಗುರುತಿಸಬೇಕು?' },
    { id: 'emergency', label: '1930 ತುರ್ತು ವರದಿ', prompt: 'ಸೈಬರ್ ವಂಚನೆ ನಡೆದ ತಕ್ಷಣ 1930 ಮತ್ತು ಅಧಿಕೃತ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿ ಹೇಗೆ ವರದಿ ಮಾಡಬೇಕು?' },
  ],
  hi: [
    { id: 'phishing', label: 'फ़िशिंग लिंक', prompt: 'SMS या ईमेल लिंक असली है या फ़िशिंग, इसकी जांच कैसे करें?' },
    { id: 'upi', label: 'UPI और QR धोखा', prompt: 'पैसे पाने के लिए QR कोड स्कैन करना या UPI PIN डालना क्यों खतरनाक है?' },
    { id: 'care', label: 'नकली कस्टमर केयर', prompt: 'ऑनलाइन खोज में मिलने वाले नकली कस्टमर केयर नंबर से कैसे बचें?' },
    { id: 'otp', label: 'OTP और रिमोट ऐप', prompt: 'किसी कॉलर के कहने पर OTP या स्क्रीन-शेयरिंग ऐप क्यों नहीं देना चाहिए?' },
    { id: 'job', label: 'नौकरी / स्कॉलरशिप', prompt: 'नकली नौकरी, इंटर्नशिप या स्कॉलरशिप फीस घोटाले की पहचान कैसे करें?' },
    { id: 'impersonation', label: 'नकली पहचान', prompt: 'किसी परिचित की फोटो लगाकर कोई तुरंत पैसे मांगे तो क्या करें?' },
    { id: 'investment', label: 'निवेश धोखाधड़ी', prompt: 'पक्के मुनाफ़े या टेलीग्राम टास्क निवेश घोटाले के संकेत क्या हैं?' },
    { id: 'ai', label: 'AI और डीपफेक', prompt: 'AI आवाज़ क्लोन या नकली डिजिटल अरेस्ट वीडियो कॉल की जांच कैसे करें?' },
    { id: 'emergency', label: '1930 आपातकालीन मदद', prompt: 'साइबर धोखाधड़ी होने पर 1930 और आधिकारिक पोर्टल पर तुरंत रिपोर्ट कैसे करें?' },
  ],
};

const LISA_COPY = {
  en: {
    triggerLabel: 'Ask LISA',
    headerTitle: 'LISA',
    headerSubtitle: 'Cyber-Safety Companion',
    tabText: 'Text Chat',
    tabVoice: 'Live Voice',
    modeNames: {
      junior: 'Kids',
      student: 'Student',
      senior: 'Senior',
    },
    modeFullNames: {
      junior: 'Kids Mode',
      student: 'Student Mode',
      senior: 'Senior Mode',
    },
    privacyNotice:
      'Privacy notice: Gemini Developer API free-tier prompts, voice audio during Live mode, and responses may be used by Google to improve its products and reviewed by humans. Never share or speak OTPs, PINs, passwords, CVVs, or Aadhaar.',
    welcomeByMode: {
      junior:
        'Hi! I am LISA, your cyber-safety friend. Pick a topic on the left or ask me about tricky game links, strange messages, or QR codes—and always check with a parent or trusted adult before clicking or paying!',
      student:
        'Hello! I am LISA, your CYBERSHIELD 360 companion. Ask me how to verify suspicious links, UPI requests, internship offers, or deepfake calls.',
      senior:
        'Namaste. I am LISA. Take your time—ask me any question in plain language about bank messages, phone calls, OTPs, or UPI safety, one step at a time.',
    },
    startersByMode: {
      junior: [
        'Is a free game coins link safe?',
        'What should I do if a stranger messages me?',
        'Can someone ask for my parent’s OTP?',
      ],
      student: [
        'How do I spot a fake internship or scholarship fee?',
        'Why is scanning a QR code to receive money a trap?',
        'How can I verify a suspicious KYC SMS link?',
      ],
      senior: [
        'A caller asked me to install a support app—what do I do?',
        'Do I ever need my UPI PIN to receive money?',
        'How do I report cyber fraud safely in India?',
      ],
    },
    placeholder: 'Ask LISA about a link, call, UPI request, or scam…',
    send: 'Send',
    thinking: 'LISA is thinking…',
    clear: 'Clear',
    clearConfirmText: 'Clear this session’s messages and live audio memory?',
    clearConfirmYes: 'Yes, Clear',
    clearConfirmNo: 'Cancel',
    close: 'Close LISA companion',
    sourceAi: 'Live Gemini',
    sourceLiveVoice: 'Gemini Live Voice',
    sourceOffline: 'Offline CyberShield Guide',
    sourceSafety: 'Privacy & Safety Guard',
    errorBannerPrefix: 'Notice:',
    langLabel: 'Chat language',
    audienceLabel: 'Audience mode',
    stageTextHint: 'Ready in Text Chat mode. Ask a cyber-safety question below or pick a threat topic.',
    voice: {
      consentTitle: 'Before Turning On Your Microphone',
      consentPoints: [
        'Audio streams in real time only while Live Voice is active (to Gemini Live API, or to your browser’s online speech service in Fallback mode).',
        'No raw microphone audio or transcripts are saved to disk or database.',
        'Headphones are recommended so LISA’s voice does not echo back into your microphone.',
        'Never speak OTPs, UPI PINs, passwords, bank logins, or Aadhaar numbers aloud.',
      ],
      consentLabel: 'I understand and consent to activate my microphone for this temporary session.',
      startBtn: 'Start Conversation',
      stopBtn: 'Stop Conversation',
      muteBtn: 'Mute Mic',
      unmuteBtn: 'Unmute Mic',
      interruptBtn: 'Interrupt LISA',
      repeatBtn: 'Repeat Response',
      volumeLabel: 'Volume',
      speedLabel: 'Speaking Speed',
      speedSlow: 'Slow (Senior)',
      speedNormal: 'Normal',
      speedBrisk: 'Brisk',
      bargeInLabel: 'Voice Barge-In (Best with headphones)',
      browserVoiceLabel: 'OS Backup Voice',
      mithiVoiceLabel: 'LISA Voice: Ahana · Mithi v1 Edge (Local ONNX)',
      mithiAttribution: 'Voice model: Oomni Mithi v1 Edge (Apache-2.0, local browser ONNX · eSpeak-NG WASM GPL-3.0).',
      mithiLoadingHint: 'Preparing LISA natural voice (Ahana · ~39 MB cached in browser)…',
      noInstalledVoice: 'No OS voice installed for this language; default voice will be used.',
      browserOnlineDisclosure:
        'Fallback note: Browser SpeechRecognition uses your browser vendor’s online speech service (not offline).',
      useFallbackBtn: 'Try Browser Voice',
      useTextBtn: 'Switch to Text Chat',
      captionsIdle: 'Press Start Conversation to speak naturally with LISA, or type a message below anytime.',
      captionsUserLabel: 'You (Live Caption)',
      captionsLisaLabel: 'LISA (Live Caption)',
      sourcesTitle: 'Verified Public References (Curated Index — Not Billed Web Search)',
      connLabels: {
        ready: 'Ready (Gemini Live · Spark Free Tier)',
        connecting: 'Connecting to Gemini Live…',
        connected: 'Connected · Gemini 4 Live',
        pipecatReady: 'Ready · Local Pipecat Voice (POC)',
        pipecatConnecting: 'Connecting to Local Pipecat…',
        pipecatConnected: 'Connected · Local Pipecat Voice (POC)',
        resuming: 'Refreshing Live session…',
        fallback: 'Browser Voice Fallback (Online)',
        warn: 'Live Limit / Fallback Recommended',
        offline: 'Offline Mode (Typed Guide Ready)',
      },
      phaseLabels: {
        idle: 'Idle',
        connecting: 'Connecting',
        listening: 'Listening',
        thinking: 'Thinking',
        speaking: 'Speaking',
        interrupted: 'Interrupted',
        offline: 'Offline',
        error: 'Needs Attention',
      },
      presenceHints: {
        idle: 'Ready to listen when you press Start Conversation.',
        connecting: 'Opening encrypted audio channel…',
        listening: 'Listening clearly — speak naturally in English, Kannada, or Hindi.',
        thinking: 'Checking CyberShield safety guidance…',
        speaking: 'Speaking — press Interrupt LISA anytime to jump in.',
        interrupted: 'Stopped speaking and ready for your next question.',
        offline: 'Offline — typed CyberShield guidance below still works without internet.',
        error: 'Live audio paused — see notice or switch to Browser Voice / Text Chat.',
      },
    },
  },
  kn: {
    triggerLabel: 'LISA ಕೇಳಿ',
    headerTitle: 'LISA (ಲಿಸಾ)',
    headerSubtitle: 'ಸೈಬರ್ ಸುರಕ್ಷತಾ ಸಂಗಾತಿ',
    tabText: 'ಪಠ್ಯ ಚಾಟ್',
    tabVoice: 'ಲೈವ್ ಧ್ವನಿ',
    modeNames: {
      junior: 'ಕಿರಿಯರು',
      student: 'ವಿದ್ಯಾರ್ಥಿ',
      senior: 'ಹಿರಿಯರು',
    },
    modeFullNames: {
      junior: 'ಕಿರಿಯರ ಮೋಡ್',
      student: 'ವಿದ್ಯಾರ್ಥಿ ಮೋಡ್',
      senior: 'ಹಿರಿಯರ ಮೋಡ್',
    },
    privacyNotice:
      'ಗೌಪ್ಯತಾ ಸೂಚನೆ: Gemini ಉಚಿತ ಸೇವೆಯ ಪ್ರಶ್ನೆಗಳು ಹಾಗೂ ಲೈವ್ ಧ್ವನಿ ಆಡಿಯೋವನ್ನು Google ಸುಧಾರಣೆಗಾಗಿ ಬಳಸಬಹುದು. ದಯವಿಟ್ಟು OTP, PIN, ಪಾಸ್‌ವರ್ಡ್, CVV ಅಥವಾ ಆಧಾರ್ ವಿವರಗಳನ್ನು ಹೇಳಬೇಡಿ ಅಥವಾ ಬರೆಯಬೇಡಿ.',
    welcomeByMode: {
      junior:
        'ಹಲೋ! ನಾನು LISA, ನಿಮ್ಮ ಸೈಬರ್ ಸುರಕ್ಷತಾ ಸ್ನೇಹಿತೆ. ಎಡಭಾಗದ ವಿಷಯವನ್ನು ಆರಿಸಿ ಅಥವಾ ಗೇಮ್ ಲಿಂಕ್‌ಗಳು, QR ಕೋಡ್‌ಗಳ ಬಗ್ಗೆ ನನ್ನನ್ನು ಕೇಳಿ—ಮತ್ತು ಪೋಷಕರ ಸಲಹೆ ಪಡೆಯಿರಿ!',
      student:
        'ನಮಸ್ಕಾರ! ನಾನು LISA, ನಿಮ್ಮ CYBERSHIELD 360 ಸಂಗಾತಿ. ಸಂಶಯಾಸ್ಪದ ಲಿಂಕ್‌ಗಳು, UPI ವಿನಂತಿಗಳು, ನಕಲಿ ಉದ್ಯೋಗ/ವಿದ್ಯಾರ್ಥಿವೇತನ ಶುಲ್ಕಗಳು ಅಥವಾ ಡೀಪ್‌ಫೇಕ್ ಕರೆಗಳನ್ನು ಹೇಗೆ ಗುರುತಿಸುವುದು ಎಂದು ಕೇಳಿ.',
      senior:
        'ನಮಸ್ಕಾರ. ನಾನು LISA. ನಿಧಾನವಾಗಿ ಯೋಚಿಸಿ—ಬ್ಯಾಂಕ್ ಸಂದೇಶ, ಫೋನ್ ಕರೆ, OTP ಅಥವಾ UPI ಸುರಕ್ಷತೆಯ ಬಗ್ಗೆ ಸರಳ ಕನ್ನಡದಲ್ಲಿ ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ.',
    },
    startersByMode: {
      junior: [
        'ಉಚಿತ ಗೇಮ್ ಕಾಯಿನ್ ಲಿಂಕ್ ಸುರಕ್ಷಿತವೇ?',
        'ಅಪರಿಚಿತರು ಸಂದೇಶ ಕಳುಹಿಸಿದರೆ ಏನು ಮಾಡಬೇಕು?',
        'ಪೋಷಕರ OTP ಕೇಳಿದರೆ ಕೊಡಬಹುದೇ?',
      ],
      student: [
        'ನಕಲಿ ಇಂಟರ್ನ್‌ಶಿಪ್ ಅಥವಾ ವಿದ್ಯಾರ್ಥಿವೇತನ ವಂಚನೆ ಗುರುತಿಸುವುದು ಹೇಗೆ?',
        'ಹಣ ಪಡೆಯಲು QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡುವುದು ಏಕೆ ಬಲೆ?',
        'ಸಂಶಯಾಸ್ಪದ KYC SMS ಲಿಂಕ್ ಪರಿಶೀಲಿಸುವುದು ಹೇಗೆ?',
      ],
      senior: [
        'ಕರೆ ಮಾಡಿದವರು ಸಪೋರ್ಟ್ ಆ್ಯಪ್ ಹಾಕಲು ಹೇಳಿದರೆ ಏನು ಮಾಡಬೇಕು?',
        'ಹಣ ಬರಲು UPI PIN ಹಾಕಬೇಕೇ?',
        'ಸೈಬರ್ ವಂಚನೆಯನ್ನು ಎಲ್ಲಿ ಮತ್ತು ಹೇಗೆ ವರದಿ ಮಾಡಬೇಕು?',
      ],
    },
    placeholder: 'ಲಿಂಕ್, ಕರೆ, UPI ಅಥವಾ ವಂಚನೆ ಬಗ್ಗೆ LISA ಗೆ ಕೇಳಿ…',
    send: 'ಕಳುಹಿಸಿ',
    thinking: 'LISA ಯೋಚಿಸುತ್ತಿದ್ದಾರೆ…',
    clear: 'ಅಳಿಸಿ',
    clearConfirmText: 'ಈ ಅಧಿವೇಶನದ ಸಂದೇಶಗಳು ಮತ್ತು ಧ್ವನಿ ಮೆಮೊರಿಯನ್ನು ಅಳಿಸಬೇಕೆ?',
    clearConfirmYes: 'ಹೌದು, ಅಳಿಸಿ',
    clearConfirmNo: 'ರದ್ದುಮಾಡಿ',
    close: 'LISA ಮುಚ್ಚಿ',
    sourceAi: 'ಲೈವ್ Gemini',
    sourceLiveVoice: 'Gemini ಲೈವ್ ಧ್ವನಿ',
    sourceOffline: 'ಆಫ್‌ಲೈನ್ ಸೈಬರ್‌ಶೀಲ್ಡ್ ಮಾರ್ಗದರ್ಶಿ',
    sourceSafety: 'ಗೌಪ್ಯತೆ ಮತ್ತು ಸುರಕ್ಷತಾ ರಕ್ಷಣೆ',
    errorBannerPrefix: 'ಸೂಚನೆ:',
    langLabel: 'ಚಾಟ್ ಭಾಷೆ',
    audienceLabel: 'ವಯೋಮಿತಿ ಮೋಡ್',
    stageTextHint: 'ಪಠ್ಯ ಚಾಟ್ ಸಿದ್ಧವಾಗಿದೆ. ಕೆಳಗೆ ಪ್ರಶ್ನೆ ಕೇಳಿ ಅಥವಾ ಸುರಕ್ಷತಾ ವಿಷಯವನ್ನು ಆರಿಸಿ.',
    voice: {
      consentTitle: 'ಮೈಕ್ರೋಫೋನ್ ಆನ್ ಮಾಡುವ ಮೊದಲು',
      consentPoints: [
        'ಲೈವ್ ಧ್ವನಿ ಸಕ್ರಿಯವಾಗಿದ್ದಾಗ ಮಾತ್ರ ಆಡಿಯೋ ನೇರವಾಗಿ ಕಳುಹಿಸಲ್ಪಡುತ್ತದೆ.',
        'ಯಾವುದೇ ಕಚ್ಚಾ ಆಡಿಯೋ ಅಥವಾ ಸಂಭಾಷಣೆ ಶಾಶ್ವತವಾಗಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ.',
        'ಪ್ರತಿಧ್ವನಿ (echo) ತಪ್ಪಿಸಲು ಹೆಡ್‌ಫೋನ್ ಬಳಸುವುದು ಉತ್ತಮ.',
        'OTP, UPI PIN, ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ಆಧಾರ್ ವಿವರಗಳನ್ನು ಎಂದಿಗೂ ಧ್ವನಿಯಲ್ಲಿ ಹೇಳಬೇಡಿ.',
      ],
      consentLabel: 'ಈ ತಾತ್ಕಾಲಿಕ ಅಧಿವೇಶನಕ್ಕಾಗಿ ನನ್ನ ಮೈಕ್ರೋಫೋನ್ ಬಳಸಲು ನಾನು ಒಪ್ಪುತ್ತೇನೆ.',
      startBtn: 'ಮಾತುಕತೆ ಪ್ರಾರಂಭಿಸಿ',
      stopBtn: 'ಮಾತುಕತೆ ನಿಲ್ಲಿಸಿ',
      muteBtn: 'ಮೈಕ್ ಮ್ಯೂಟ್',
      unmuteBtn: 'ಮೈಕ್ ಆನ್',
      interruptBtn: 'LISA ನಿಲ್ಲಿಸಿ',
      repeatBtn: 'ಮತ್ತೆ ಕೇಳಿ',
      volumeLabel: 'ಶಬ್ದ ಮಟ್ಟ',
      speedLabel: 'ಮಾತಿನ ವೇಗ',
      speedSlow: 'ನಿಧಾನ (ಹಿರಿಯರು)',
      speedNormal: 'ಸಾಮಾನ್ಯ',
      speedBrisk: 'ವೇಗ',
      bargeInLabel: 'ಧ್ವನಿ ಮಧ್ಯಪ್ರವೇಶ (ಹೆಡ್‌ಫೋನ್ ಶಿಫಾರಸು)',
      browserVoiceLabel: 'ಸಿಸ್ಟಮ್ ಬ್ಯಾಕಪ್ ಧ್ವನಿ',
      mithiVoiceLabel: 'LISA ಧ್ವನಿ: ಅಹನಾ · Mithi v1 Edge (ಸ್ಥಳೀಯ ONNX)',
      mithiAttribution: 'ಧ್ವನಿ ಮಾದರಿ: Oomni Mithi v1 Edge (Apache-2.0, ಬ್ರೌಸರ್ ONNX · eSpeak-NG GPL-3.0).',
      mithiLoadingHint: 'LISA ಸಹಜ ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ (ಅಹನಾ · ~39 MB ಬ್ರೌಸರ್ ಕ್ಯಾಶ್)…',
      noInstalledVoice: 'ಈ ಭಾಷೆಗೆ ಸಾಧನದಲ್ಲಿ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ; ಡೀಫಾಲ್ಟ್ ಧ್ವನಿ ಬಳಸಲಾಗುತ್ತದೆ.',
      browserOnlineDisclosure:
        'ಸೂಚನೆ: ಬ್ರೌಸರ್ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಆನ್‌ಲೈನ್ ಸೇವೆಯನ್ನು ಬಳಸುತ್ತದೆ (ಆಫ್‌ಲೈನ್ ಅಲ್ಲ).',
      useFallbackBtn: 'ಬ್ರೌಸರ್ ಧ್ವನಿ',
      useTextBtn: 'ಪಠ್ಯ ಚಾಟ್‌ಗೆ ಬದಲಿಸಿ',
      captionsIdle: 'ಮಾತುಕತೆ ಪ್ರಾರಂಭಿಸಿ ಬಟನ್ ಒತ್ತಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
      captionsUserLabel: 'ನೀವು (ಲೈವ್ ಶೀರ್ಷಿಕೆ)',
      captionsLisaLabel: 'LISA (ಲೈವ್ ಶೀರ್ಷಿಕೆ)',
      sourcesTitle: 'ಪರಿಶೀಲಿಸಿದ ಅಧಿಕೃತ ಮಾಹಿತಿ ಮೂಲಗಳು',
      connLabels: {
        ready: 'ಸಿದ್ಧ (Gemini Live ಉಚಿತ ಮಿತಿ)',
        connecting: 'ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ…',
        connected: 'ಸಂಪರ್ಕಿತ · Gemini 4 Live',
        pipecatReady: 'ಸಿದ್ಧ · ಸ್ಥಳೀಯ Pipecat ಧ್ವನಿ (POC)',
        pipecatConnecting: 'ಸ್ಥಳೀಯ Pipecat ಗೆ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ…',
        pipecatConnected: 'ಸಂಪರ್ಕಿತ · ಸ್ಥಳೀಯ Pipecat ಧ್ವನಿ (POC)',
        resuming: 'ಅಧಿವೇಶನ ನವೀಕರಿಸಲಾಗುತ್ತಿದೆ…',
        fallback: 'ಬ್ರೌಸರ್ ಧ್ವನಿ (ಆನ್‌ಲೈನ್)',
        warn: 'ಮಿತಿ / ಪರ್ಯಾಯ ಬಳಸಿ',
        offline: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್',
      },
      phaseLabels: {
        idle: 'ಸಿದ್ಧ',
        connecting: 'ಸಂಪರ್ಕ',
        listening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ',
        thinking: 'ಯೋಚಿಸುತ್ತಿದೆ',
        speaking: 'ಮಾತನಾಡುತ್ತಿದೆ',
        interrupted: 'ತಡೆಹಿಡಿಯಲಾಗಿದೆ',
        offline: 'ಆಫ್‌ಲೈನ್',
        error: 'ದೋಷ',
      },
      presenceHints: {
        idle: 'ನೀವು ಪ್ರಾರಂಭಿಸಿದಾಗ ಕೇಳಲು ಸಿದ್ಧ.',
        connecting: 'ಸುರಕ್ಷಿತ ಆಡಿಯೋ ಸಂಪರ್ಕ ತೆರೆಯಲಾಗುತ್ತಿದೆ…',
        listening: 'ಕೇಳುತ್ತಿದೆ — ಕನ್ನಡ, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಹಿಂದಿಯಲ್ಲಿ ಮಾತನಾಡಿ.',
        thinking: 'ಸುರಕ್ಷತಾ ಮಾಹಿತಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…',
        speaking: 'ಮಾತನಾಡುತ್ತಿದೆ — ನಿಲ್ಲಿಸಲು Interrupt ಒತ್ತಿ.',
        interrupted: 'ಮಾತು ನಿಲ್ಲಿಸಲಾಗಿದೆ; ನಿಮ್ಮ ಮುಂದಿನ ಪ್ರಶ್ನೆ ಕೇಳಿ.',
        offline: 'ಆಫ್‌ಲೈನ್ — ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಮಾರ್ಗದರ್ಶನ ಪಡೆಯಿರಿ.',
        error: 'ಲೈವ್ ಧ್ವನಿ ನಿಲ್ಲಿಸಲಾಗಿದೆ — ಪಠ್ಯ ಅಥವಾ ಪರ್ಯಾಯ ಬಳಸಿ.',
      },
    },
  },
  hi: {
    triggerLabel: 'LISA से पूछें',
    headerTitle: 'LISA (लिसा)',
    headerSubtitle: 'साइबर सुरक्षा साथी',
    tabText: 'टेक्स्ट चैट',
    tabVoice: 'लाइव वॉइस',
    modeNames: {
      junior: 'किड्स',
      student: 'स्टूडेंट',
      senior: 'सीनियर',
    },
    modeFullNames: {
      junior: 'किड्स मोड',
      student: 'स्टूडेंट मोड',
      senior: 'सीनियर मोड',
    },
    privacyNotice:
      'गोपनीयता सूचना: Gemini मुफ़्त सेवा के संदेश और लाइव वॉइस ऑडियो Google द्वारा सुधार के लिए उपयोग किए जा सकते हैं। कृपया OTP, PIN, पासवर्ड, CVV या आधार विवरण न बोलें और न लिखें।',
    welcomeByMode: {
      junior:
        'नमस्ते! मैं LISA हूँ, आपकी साइबर-सुरक्षा दोस्त। बाईं ओर से विषय चुनें या गेम लिंक, अनजान मैसेज या QR कोड के बारे में पूछें—और किसी भी लिंक या पेमेंट से पहले बड़े की मदद ज़रूर लें!',
      student:
        'नमस्ते! मैं LISA हूँ। संदिग्ध लिंक, UPI रिक्वेस्ट, फर्जी नौकरी/स्कॉलरशिप फीस या डीपफेक कॉल की पहचान कैसे करें, मुझसे पूछें।',
      senior:
        'नमस्ते। मैं LISA हूँ। आराम से पूछें—बैंक मैसेज, फोन कॉल, OTP या UPI सुरक्षा से जुड़ा कोई भी सवाल सरल भाषा में एक-एक कदम करके समझें।',
    },
    startersByMode: {
      junior: [
        'क्या मुफ़्त गेम कॉइन वाला लिंक सुरक्षित है?',
        'कोई अनजान व्यक्ति मैसेज करे तो क्या करें?',
        'क्या किसी को माता-पिता का OTP बताना चाहिए?',
      ],
      student: [
        'नकली इंटर्नशिप या स्कॉलरशिप फीस की पहचान कैसे करें?',
        'पैसे पाने के लिए QR कोड स्कैन करना धोखा क्यों है?',
        'संदिग्ध KYC SMS लिंक की जांच कैसे करें?',
      ],
      senior: [
        'कॉल करने वाला सपोर्ट ऐप डाउनलोड करने को कहे तो क्या करें?',
        'क्या पैसे लेने के लिए UPI PIN डालना पड़ता है?',
        'भारत में साइबर धोखाधड़ी की रिपोर्ट कहाँ करें?',
      ],
    },
    placeholder: 'लिंक, कॉल, UPI या किसी संदिग्ध मैसेज के बारे में LISA से पूछें…',
    send: 'भेजें',
    thinking: 'LISA उत्तर तैयार कर रही हैं…',
    clear: 'साफ़ करें',
    clearConfirmText: 'क्या आप इस सत्र की बातचीत और वॉइस मेमोरी साफ़ करना चाहते हैं?',
    clearConfirmYes: 'हाँ, साफ़ करें',
    clearConfirmNo: 'रद्द करें',
    close: 'LISA बंद करें',
    sourceAi: 'लाइव Gemini',
    sourceLiveVoice: 'Gemini लाइव वॉइस',
    sourceOffline: 'ऑफ़लाइन साइबरशील्ड गाइड',
    sourceSafety: 'गोपनीयता और सुरक्षा गार्ड',
    errorBannerPrefix: 'सूचना:',
    langLabel: 'चैट भाषा',
    audienceLabel: 'यूज़र मोड',
    stageTextHint: 'टेक्स्ट चैट तैयार है। नीचे सवाल लिखें या किसी साइबर विषय को चुनें।',
    voice: {
      consentTitle: 'माइक्रोफ़ोन चालू करने से पहले',
      consentPoints: [
        'लाइव वॉइस चालू रहने पर ही ऑडियो Gemini Live (या फ़ॉलबैक में ब्राउज़र ऑनलाइन सेवा) को भेजा जाता है।',
        'कोई भी कच्चा ऑडियो या बातचीत स्थायी रूप से सेव नहीं की जाती।',
        'स्पीकर की गूंज (echo) से बचने के लिए हेडफ़ोन का उपयोग करें।',
        'OTP, UPI PIN, पासवर्ड या आधार विवरण कभी बोलकर भी साझा न करें।',
      ],
      consentLabel: 'मैं इस अस्थायी सत्र के लिए माइक्रोफ़ोन की अनुमति देता/देती हूँ।',
      startBtn: 'बातचीत शुरू करें',
      stopBtn: 'बातचीत बंद करें',
      muteBtn: 'माइक म्यूट',
      unmuteBtn: 'माइक चालू',
      interruptBtn: 'LISA को रोकें',
      repeatBtn: 'दोबारा सुनें',
      volumeLabel: 'आवाज़',
      speedLabel: 'बोलने की गति',
      speedSlow: 'धीमी (सीनियर)',
      speedNormal: 'सामान्य',
      speedBrisk: 'तेज़',
      bargeInLabel: 'बोलकर रोकें (हेडफ़ोन के साथ)',
      browserVoiceLabel: 'बैकअप ब्राउज़र आवाज़',
      mithiVoiceLabel: 'LISA आवाज़: अहाना · Mithi v1 Edge (लोकल ONNX)',
      mithiAttribution: 'वॉइस मॉडल: Oomni Mithi v1 Edge (Apache-2.0, लोकल ब्राउज़र ONNX · eSpeak-NG GPL-3.0)।',
      mithiLoadingHint: 'LISA की स्वाभाविक आवाज़ तैयार हो रही है (अहाना · ~39 MB ब्राउज़र कैश)…',
      noInstalledVoice: 'इस भाषा की सिस्टम आवाज़ नहीं मिली; डिफ़ॉल्ट आवाज़ चलेगी।',
      browserOnlineDisclosure:
        'फ़ॉलबैक सूचना: ब्राउज़र SpeechRecognition ऑनलाइन सेवा का उपयोग करता है (ऑफ़लाइन नहीं)।',
      useFallbackBtn: 'ब्राउज़र वॉइस',
      useTextBtn: 'टेक्स्ट चैट पर जाएं',
      captionsIdle: 'बात करने के लिए बातचीत शुरू करें दबाएं, या नीचे लिखें।',
      captionsUserLabel: 'आप (लाइव कैप्शन)',
      captionsLisaLabel: 'LISA (लाइव कैप्शन)',
      sourcesTitle: 'सत्यापित आधिकारिक स्रोत',
      connLabels: {
        ready: 'तैयार (Gemini Live मुफ़्त कोटा)',
        connecting: 'जुड़ रहा है…',
        connected: 'कनेक्टेड · Gemini 4 Live',
        pipecatReady: 'तैयार · लोकल Pipecat वॉइस (POC)',
        pipecatConnecting: 'लोकल Pipecat से जुड़ रहा है…',
        pipecatConnected: 'कनेक्टेड · लोकल Pipecat वॉइस (POC)',
        resuming: 'सत्र रीफ़्रेश हो रहा है…',
        fallback: 'ब्राउज़र वॉइस (ऑनलाइन)',
        warn: 'कोटा / फ़ॉलबैक आवश्यक',
        offline: 'ऑफ़लाइन मोड',
      },
      phaseLabels: {
        idle: 'तैयार',
        connecting: 'कनेक्टिंग',
        listening: 'सुन रही है',
        thinking: 'सोच रही है',
        speaking: 'बोल रही है',
        interrupted: 'रोका गया',
        offline: 'ऑफ़लाइन',
        error: 'ध्यान दें',
      },
      presenceHints: {
        idle: 'शुरू करने पर सुनने के लिए तैयार।',
        connecting: 'लाइव ऑडियो सत्र जुड़ रहा है…',
        listening: 'सुन रही हूँ — हिंदी, अंग्रेजी या कन्नड़ में बोलें।',
        thinking: 'साइबर सुरक्षा जानकारी देख रही हूँ…',
        speaking: 'बोल रही हूँ — रोकने के लिए Interrupt दबाएं।',
        interrupted: 'बोलना रोका गया; अपना नया सवाल पूछें।',
        offline: 'ऑफ़लाइन — नीचे टाइप करके सुरक्षित मार्गदर्शन पाएं।',
        error: 'लाइव वॉइस रुकी — टेक्स्ट या ब्राउज़र वॉइस का उपयोग करें।',
      },
    },
  },
};

function detectCurrentSectionTitle() {
  if (typeof document === 'undefined') return '';
  const navActive = document.querySelector('.primary-nav__link[aria-current="true"]');
  if (navActive?.textContent) return navActive.textContent.trim();
  const railActive = document.querySelector('.journey-rail__item[aria-current="true"] .journey-rail__label');
  return railActive?.textContent?.trim() || '';
}

export function initLisaChat({
  getAudienceMode,
  getLanguage,
  getReducedMotion = () => false,
  getQuality = () => 'balanced',
  onAudienceModeChange,
  onOpenChange,
  createTextProvider,
  createLiveModel,
  checkLiveEnvironment = checkLiveVoiceEnvironment,
} = {}) {
  const headerTrigger = document.getElementById('lisa-header-trigger');
  const fabTrigger = document.getElementById('lisa-fab');
  const drawer = document.getElementById('lisa-drawer');
  const panelEl = drawer?.querySelector('.lisa-drawer__panel');
  const backdrop = document.getElementById('lisa-drawer-backdrop');
  const closeBtn = document.getElementById('lisa-close-btn');
  const clearBtn = document.getElementById('lisa-clear-btn');
  const clearConfirmEl = document.getElementById('lisa-clear-confirm');
  const titleEl = document.getElementById('lisa-drawer-title');
  const subtitleEl = document.getElementById('lisa-drawer-subtitle');
  const audienceBarEl = document.getElementById('lisa-audience-bar');
  const langBarEl = document.getElementById('lisa-lang-bar');
  const topicListEl = document.getElementById('lisa-topic-list');
  const avatarPanelEl = document.getElementById('lisa-avatar-panel');
  const portraitStageEl = document.getElementById('lisa-portrait-stage');
  const avatarFallbackEl = document.getElementById('lisa-avatar-fallback');
  const stageConnBadgeEl = document.getElementById('lisa-stage-conn-badge');
  const stagePhasePillEl = document.getElementById('lisa-stage-phase-pill');
  const stageHintEl = document.getElementById('lisa-stage-hint');
  const stageWaveFillEl = document.getElementById('lisa-stage-wave-fill');
  const privacyEl = document.getElementById('lisa-privacy-notice');
  const modeTextBtn = document.getElementById('lisa-mode-text-btn');
  const modeVoiceBtn = document.getElementById('lisa-mode-voice-btn');
  const voiceStudioEl = document.getElementById('lisa-voice-studio');
  const statusEl = document.getElementById('lisa-status-banner');
  const logEl = document.getElementById('lisa-message-log');
  const formEl = document.getElementById('lisa-chat-form');
  const inputEl = document.getElementById('lisa-chat-input');
  const sendBtn = document.getElementById('lisa-send-btn');

  if (!drawer || !logEl || !formEl || !inputEl || !sendBtn) {
    return {
      syncContext() {},
      open() {},
      close() {},
    };
  }

  const controller = createLisaController(
    createTextProvider ? { textProvider: createTextProvider() } : undefined
  );
  let chatLang = normalizeLisaLanguage(typeof getLanguage === 'function' ? getLanguage() : 'en');
  let customLangPicked = false;
  let localAudienceOverride = null;
  let isSending = false;
  let lastErrorBanner = '';
  let lastFocusEl = null;
  let isConfirmingClear = false;
  let savedScrollY = 0;

  let activeTab = 'text'; // 'text' | 'voice'
  let voiceEngine = 'live'; // 'live' | 'fallback' | 'pipecat'
  let voicePhase = 'idle';
  let connectionTone = 'ready';
  let connectionStatusKey = 'ready';
  let hasMicConsent = false;
  let voiceSpeedPreset = 'normal';
  let customSpeedPicked = false;
  let voiceVolume = 0.9;
  let clientBargeIn = false;
  let selectedFallbackVoiceURI = '';
  let liveCaption = { role: 'assistant', text: '', interrupted: false };
  let liveSessionConversationGen = controller.getConversationGeneration();
  let latestVerifiedSources = null;
  let showFallbackButtons = false;
  let lastAnimatedMsgCount = 0;
  let mithiProgressText = '';

  const getMode = () =>
    normalizeAudienceMode(
      localAudienceOverride || (typeof getAudienceMode === 'function' ? getAudienceMode() : 'student')
    );

  function getEffectiveSpeedPreset() {
    if (!customSpeedPicked && getMode() === 'senior') {
      return 'slow';
    }
    return voiceSpeedPreset;
  }

  function getCopy() {
    return LISA_COPY[chatLang] || LISA_COPY.en;
  }

  const avatarStage = createLisaAvatarStage({
    stageEl: portraitStageEl,
    fallbackEl: avatarFallbackEl,
    getReducedMotion,
  });

  function syncAvatarVisualState() {
    const visualPhase = isSending ? 'thinking' : activeTab === 'text' ? 'idle' : voicePhase;
    avatarStage.setPhase(visualPhase);
    avatarPanelEl?.setAttribute('data-phase', visualPhase);
    if (visualPhase !== 'listening' && visualPhase !== 'speaking') {
      avatarStage.setAudioLevel(0);
      if (stageWaveFillEl) stageWaveFillEl.style.width = '0%';
    }
  }

  const liveVoiceProvider = createLisaLiveVoiceProvider({
    ...(createLiveModel ? { createLiveModel } : {}),
    checkEnvironment: checkLiveEnvironment,
    onStateChange(nextState) {
      if (voiceEngine === 'live') {
        voicePhase = nextState;
        if (nextState === 'offline') {
          connectionTone = 'offline';
          connectionStatusKey = 'offline';
        }
        syncAvatarVisualState();
        render();
      }
    },
    onCaption(caption) {
      liveCaption = caption;
      renderVoiceCaptionsOnly();
    },
    onTranscriptTurn(turn) {
      const syncRes = controller.syncExternalTurn({
        role: turn.role,
        text: turn.text,
        interrupted: Boolean(turn.interrupted),
        channel: 'live-voice',
        kind: turn.kind,
        source: turn.source || 'gemini-live',
        modelName: turn.modelName,
        eventId: turn.eventId,
        turnId: turn.turnId,
        safetyStatus: turn.safetyStatus || 'clean',
        syncProvider: true,
        expectedGeneration: liveSessionConversationGen,
      });
      if (syncRes?.synced) {
        render();
      }
    },
    onSafetyWarning(warning) {
      lastErrorBanner = warning;
      announceToScreenReader(warning);
      render();
    },
    onSources(resolved) {
      latestVerifiedSources = resolved;
      render();
    },
    onConnectionStatus(statusKey) {
      if (voiceEngine !== 'live') return;
      connectionStatusKey = statusKey === 'disconnected' ? 'ready' : statusKey;
      connectionTone =
        statusKey === 'connected'
          ? 'live'
          : statusKey === 'offline'
          ? 'offline'
          : statusKey === 'error'
          ? 'warn'
          : 'ready';
      render();
    },
    onMicLevel(level) {
      if (voicePhase === 'listening') {
        const scaled = Math.min(1, level * 5.2);
        avatarStage.setAudioLevel(scaled);
        if (stageWaveFillEl) {
          stageWaveFillEl.style.width = `${Math.round(scaled * 100)}%`;
        }
      }
    },
    onOutputLevel(level) {
      if (voicePhase === 'speaking') {
        avatarStage.setAudioLevel(level);
        if (stageWaveFillEl) {
          stageWaveFillEl.style.width = `${Math.round(level * 100)}%`;
        }
      }
    },
    onError(errInfo) {
      lastErrorBanner = errInfo?.message || '';
      showFallbackButtons = Boolean(errInfo?.recommendFallback);
      connectionTone = errInfo?.kind === 'offline' ? 'offline' : 'warn';
      connectionStatusKey = errInfo?.kind === 'offline' ? 'offline' : 'warn';
      render();
    },
  });

  const pipecatVoiceProvider = createLisaPipecatProvider({
    onStateChange(nextState) {
      if (voiceEngine !== 'pipecat') return;
      voicePhase = nextState;
      syncAvatarVisualState();
      render();
    },
    onCaption(caption) {
      if (voiceEngine !== 'pipecat') return;
      liveCaption = caption;
      renderVoiceCaptionsOnly();
    },
    onTranscriptTurn(turn) {
      if (voiceEngine !== 'pipecat') return;
      const syncRes = controller.syncExternalTurn({
        role: turn.role,
        text: turn.text,
        interrupted: Boolean(turn.interrupted),
        channel: 'pipecat-voice',
        source: turn.source || 'pipecat',
        syncProvider: false,
        expectedGeneration: controller.getConversationGeneration(),
      });
      if (syncRes?.synced) {
        render();
      }
    },
    onAudioLevel(level) {
      if (voiceEngine !== 'pipecat') return;
      if (voicePhase === 'speaking' || voicePhase === 'listening') {
        avatarStage.setAudioLevel(level);
        if (stageWaveFillEl) {
          stageWaveFillEl.style.width = `${Math.round(level * 100)}%`;
        }
      }
    },
    onConnectionStatus(statusKey) {
      if (voiceEngine !== 'pipecat') return;
      connectionStatusKey = statusKey === 'disconnected' ? 'ready' : statusKey;
      connectionTone =
        statusKey === 'connected'
          ? 'live'
          : statusKey === 'offline'
          ? 'offline'
          : statusKey === 'error'
          ? 'warn'
          : 'ready';
      render();
    },
    onError(msg) {
      if (voiceEngine !== 'pipecat') return;
      lastErrorBanner = msg || '';
      render();
    },
  });

  const fallbackSpeechProvider = createBrowserSpeechFallback({
    textController: controller,
    onStateChange(nextState) {
      if (voiceEngine === 'fallback') {
        voicePhase = nextState;
        syncAvatarVisualState();
        render();
      }
    },
    onMicLevel(level) {
      if (voiceEngine === 'fallback' && voicePhase === 'listening') {
        avatarStage.setAudioLevel(level);
        if (stageWaveFillEl) {
          stageWaveFillEl.style.width = `${Math.round(level * 100)}%`;
        }
      }
    },
    onSpeakingLevel(level) {
      if (voiceEngine === 'fallback' && voicePhase === 'speaking') {
        avatarStage.setAudioLevel(level);
        if (stageWaveFillEl) {
          stageWaveFillEl.style.width = `${Math.round(level * 100)}%`;
        }
      }
    },
    onTtsProgress(prog) {
      if (prog?.stage === 'ready' || prog?.percent >= 100) {
        mithiProgressText = '';
      } else {
        const copy = getCopy();
        mithiProgressText = `${copy.voice.mithiLoadingHint} ${prog?.percent ?? 0}%`;
      }
      if (stageHintEl && activeTab === 'voice') {
        stageHintEl.textContent = mithiProgressText || (getCopy().voice.presenceHints[voicePhase] || getCopy().voice.presenceHints.idle);
      }
    },
    onCaption(caption) {
      liveCaption = caption;
      renderVoiceCaptionsOnly();
    },
    onMessagesUpdated() {
      render();
    },
    onError(errInfo) {
      lastErrorBanner = errInfo?.message || '';
      connectionTone = errInfo?.kind === 'offline' ? 'offline' : 'warn';
      render();
    },
  });

  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      if (activeTab === 'voice' && voiceEngine === 'fallback') {
        renderVoiceStudio(getCopy(), getMode());
      }
    });
  }

  function isOpen() {
    return !drawer.hasAttribute('hidden');
  }

  function lockBackgroundScroll() {
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add('is-lisa-open');
    document.body.classList.add('is-lisa-open');
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }

  function unlockBackgroundScroll() {
    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.classList.remove('is-lisa-open');
    document.body.classList.remove('is-lisa-open');
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    window.scrollTo({ top: savedScrollY, behavior: 'auto' });
    document.documentElement.style.scrollBehavior = prevScrollBehavior;
  }

  async function stopAllVoice({ clearMemory = false } = {}) {
    await liveVoiceProvider.stopConversation({ nextState: 'idle', clearMemory });
    await pipecatVoiceProvider.stopConversation({ nextState: 'idle' });
    if (clearMemory) {
      fallbackSpeechProvider.clearMemory();
      liveCaption = { role: 'assistant', text: '', interrupted: false };
      latestVerifiedSources = null;
    } else {
      fallbackSpeechProvider.stop();
    }
    mithiProgressText = '';
    voicePhase = 'idle';
    if (voiceEngine === 'live') {
      connectionTone = 'ready';
      connectionStatusKey = 'ready';
    }
    syncAvatarVisualState();
  }

  function setDrawerOpen(open) {
    if (open) {
      if (isOpen()) return;
      lastFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      lockBackgroundScroll();
      drawer.removeAttribute('hidden');
      headerTrigger?.setAttribute('aria-expanded', 'true');
      fabTrigger?.setAttribute('aria-expanded', 'true');
      if (typeof onOpenChange === 'function') onOpenChange(true);

      render();
      avatarStage.start();

      if (!getReducedMotion() && panelEl) {
        gsap.fromTo(
          panelEl,
          { opacity: 0, y: 18, scale: 0.99 },
          { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      }

      window.requestAnimationFrame(() => {
        avatarStage.resize();
        if (activeTab === 'voice') {
          voiceStudioEl?.querySelector('button, input')?.focus();
        } else {
          inputEl.focus();
        }
      });
    } else {
      if (!isOpen()) return;
      void stopAllVoice({ clearMemory: false });
      isConfirmingClear = false;
      avatarStage.pause();

      const finishClose = () => {
        drawer.setAttribute('hidden', '');
        headerTrigger?.setAttribute('aria-expanded', 'false');
        fabTrigger?.setAttribute('aria-expanded', 'false');
        unlockBackgroundScroll();
        if (typeof onOpenChange === 'function') onOpenChange(false);
        if (lastFocusEl && typeof lastFocusEl.focus === 'function') {
          lastFocusEl.focus();
        }
      };

      if (!getReducedMotion() && panelEl) {
        gsap.to(panelEl, {
          opacity: 0,
          y: 12,
          duration: 0.2,
          ease: 'power2.in',
          clearProps: 'transform,opacity',
          onComplete: finishClose,
        });
      } else {
        finishClose();
      }
    }
  }

  function renderAudienceSelector(copy, mode) {
    if (!audienceBarEl) return;
    audienceBarEl.setAttribute('aria-label', copy.audienceLabel);
    audienceBarEl.replaceChildren();
    ['junior', 'student', 'senior'].forEach((key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lisa-audience-btn';
      btn.setAttribute('aria-pressed', mode === key ? 'true' : 'false');
      btn.textContent = copy.modeNames[key];
      btn.addEventListener('click', () => {
        localAudienceOverride = key;
        if (typeof onAudienceModeChange === 'function') {
          onAudienceModeChange(key);
        }
        render();
      });
      audienceBarEl.append(btn);
    });
  }

  function renderLanguageSelector(copy) {
    if (!langBarEl) return;
    const langs = [
      { code: 'en', label: 'EN' },
      { code: 'kn', label: 'ಕನ್ನಡ' },
      { code: 'hi', label: 'हिंदी' },
    ];
    langBarEl.setAttribute('aria-label', copy.langLabel);
    langBarEl.replaceChildren();

    langs.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lisa-lang-btn';
      btn.setAttribute('aria-pressed', chatLang === item.code ? 'true' : 'false');
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        chatLang = item.code;
        customLangPicked = true;
        render();
      });
      langBarEl.append(btn);
    });
  }

  function renderTopicRail() {
    if (!topicListEl) return;
    const topics = LISA_TOPICS[chatLang] || LISA_TOPICS.en;
    topicListEl.replaceChildren();

    topics.forEach((topic) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lisa-topic-btn';
      btn.disabled = isSending;

      const iconWrap = document.createElement('span');
      iconWrap.className = 'lisa-topic-btn__icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none">${TOPIC_ICON_PATHS[topic.id] || TOPIC_ICON_PATHS.emergency}</svg>`;

      const text = document.createElement('span');
      text.textContent = topic.label;

      btn.append(iconWrap, text);
      btn.addEventListener('click', () => submitQuestion(topic.prompt));
      topicListEl.append(btn);
    });
  }

  function renderClearConfirmation(copy) {
    if (!clearConfirmEl) return;
    if (!isConfirmingClear) {
      clearConfirmEl.hidden = true;
      clearConfirmEl.replaceChildren();
      return;
    }

    clearConfirmEl.hidden = false;
    clearConfirmEl.replaceChildren();

    const msg = document.createElement('span');
    msg.textContent = copy.clearConfirmText;

    const actions = document.createElement('div');
    actions.className = 'lisa-clear-confirm__actions';

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.id = 'lisa-clear-confirm-yes';
    confirmBtn.className = 'lisa-header-btn';
    confirmBtn.textContent = copy.clearConfirmYes;
    confirmBtn.addEventListener('click', async () => {
      isConfirmingClear = false;
      liveSessionConversationGen = controller.clearConversation();
      await stopAllVoice({ clearMemory: true });
      lastErrorBanner = '';
      showFallbackButtons = false;
      lastAnimatedMsgCount = 0;
      render();
      inputEl.focus();
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.id = 'lisa-clear-confirm-no';
    cancelBtn.className = 'lisa-header-btn';
    cancelBtn.textContent = copy.clearConfirmNo;
    cancelBtn.addEventListener('click', () => {
      isConfirmingClear = false;
      renderClearConfirmation(getCopy());
      clearBtn?.focus();
    });

    actions.append(confirmBtn, cancelBtn);
    clearConfirmEl.append(msg, actions);
  }

  function renderAvatarStageHud(copy) {
    const vCopy = copy.voice;
    const effectivePhase = isSending ? 'thinking' : activeTab === 'text' ? 'idle' : voicePhase;

    if (stageConnBadgeEl) {
      if (activeTab === 'text') {
        stageConnBadgeEl.setAttribute('data-tone', 'live');
        stageConnBadgeEl.textContent = `${copy.tabText} · Gemini`;
      } else if (voiceEngine === 'pipecat') {
        stageConnBadgeEl.setAttribute('data-tone', connectionTone);
        const pipecatKey =
          connectionStatusKey === 'connected'
            ? 'pipecatConnected'
            : connectionStatusKey === 'connecting'
            ? 'pipecatConnecting'
            : connectionStatusKey === 'ready'
            ? 'pipecatReady'
            : connectionStatusKey;
        stageConnBadgeEl.textContent =
          vCopy.connLabels[pipecatKey] || vCopy.connLabels[connectionStatusKey] || vCopy.connLabels.pipecatReady;
      } else {
        stageConnBadgeEl.setAttribute('data-tone', connectionTone);
        stageConnBadgeEl.textContent =
          voiceEngine === 'fallback'
            ? vCopy.connLabels.fallback
            : vCopy.connLabels[connectionStatusKey] || vCopy.connLabels.ready;
      }
    }

    if (stagePhasePillEl) {
      stagePhasePillEl.setAttribute('data-phase', effectivePhase);
      stagePhasePillEl.textContent = vCopy.phaseLabels[effectivePhase] || effectivePhase;
    }

    if (stageHintEl) {
      stageHintEl.textContent =
        activeTab === 'text'
          ? isSending
            ? copy.thinking
            : copy.stageTextHint
          : mithiProgressText || vCopy.presenceHints[voicePhase] || vCopy.presenceHints.idle;
    }
  }

  function renderVoiceCaptionsOnly() {
    if (!voiceStudioEl || activeTab !== 'voice') return;
    const box = voiceStudioEl.querySelector('[data-lisa-captions]');
    if (!box) return;
    const copy = getCopy();
    const label = box.querySelector('[data-caption-label]');
    const body = box.querySelector('[data-caption-text]');
    if (!label || !body) return;

    if (liveCaption.text) {
      label.textContent =
        liveCaption.role === 'user' ? copy.voice.captionsUserLabel : copy.voice.captionsLisaLabel;
      body.textContent = liveCaption.text;
    } else {
      label.textContent = copy.voice.captionsLisaLabel;
      body.textContent = copy.voice.captionsIdle;
    }
  }

  function renderVoiceStudio(copy, mode) {
    if (!voiceStudioEl) return;
    if (activeTab !== 'voice') {
      voiceStudioEl.hidden = true;
      return;
    }

    voiceStudioEl.hidden = false;
    voiceStudioEl.setAttribute('data-audience', mode);
    voiceStudioEl.replaceChildren();

    const vCopy = copy.voice;
    const speedPreset = getEffectiveSpeedPreset();
    const speedValue = VOICE_SPEED_VALUES[speedPreset] || 1.0;
    const isLiveRunning =
      (voiceEngine === 'live' && liveVoiceProvider.hasActiveSession()) ||
      (voiceEngine === 'pipecat' && pipecatVoiceProvider.hasActiveSession()) ||
      (voiceEngine === 'fallback' &&
        (voicePhase === 'listening' || voicePhase === 'thinking' || voicePhase === 'speaking'));
    const isSpeaking = voicePhase === 'speaking';
    const isMutedNow =
      voiceEngine === 'live'
        ? liveVoiceProvider.isMuted()
        : voiceEngine === 'pipecat'
        ? pipecatVoiceProvider.isMuted()
        : fallbackSpeechProvider.isMuted();

    if (!hasMicConsent) {
      const consentCard = document.createElement('div');
      consentCard.id = 'lisa-consent-card';
      consentCard.className = 'lisa-consent-card';

      const cTitle = document.createElement('p');
      cTitle.className = 'lisa-consent-card__title';
      cTitle.textContent = vCopy.consentTitle;

      const cList = document.createElement('ul');
      cList.className = 'lisa-consent-card__list';
      vCopy.consentPoints.forEach((pt) => {
        const li = document.createElement('li');
        li.textContent = pt;
        cList.append(li);
      });

      const cLabel = document.createElement('label');
      cLabel.className = 'lisa-consent-card__check';
      cLabel.setAttribute('for', 'lisa-consent-checkbox');
      const cInput = document.createElement('input');
      cInput.id = 'lisa-consent-checkbox';
      cInput.type = 'checkbox';
      cInput.checked = hasMicConsent;
      cInput.addEventListener('change', () => {
        hasMicConsent = cInput.checked;
        renderVoiceStudio(copy, mode);
      });
      const cSpan = document.createElement('span');
      cSpan.textContent = vCopy.consentLabel;
      cLabel.append(cInput, cSpan);

      consentCard.append(cTitle, cList, cLabel);
      voiceStudioEl.append(consentCard);
    }

    const actions = document.createElement('div');
    actions.className = 'lisa-voice-actions';

    if (!isLiveRunning) {
      const startBtn = document.createElement('button');
      startBtn.type = 'button';
      startBtn.id = 'lisa-voice-start-btn';
      startBtn.className = 'lisa-voice-btn lisa-voice-btn--primary';
      startBtn.textContent = vCopy.startBtn;
      startBtn.disabled = !hasMicConsent;
      startBtn.addEventListener('click', () => startActiveVoiceSession());
      actions.append(startBtn);
    } else {
      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.id = 'lisa-voice-stop-btn';
      stopBtn.className = 'lisa-voice-btn lisa-voice-btn--danger';
      stopBtn.textContent = vCopy.stopBtn;
      stopBtn.addEventListener('click', () => {
        void stopAllVoice({ clearMemory: false });
      });
      actions.append(stopBtn);
    }

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.id = 'lisa-voice-mute-btn';
    muteBtn.className = 'lisa-voice-btn';
    muteBtn.setAttribute('aria-pressed', isMutedNow ? 'true' : 'false');
    muteBtn.disabled = !isLiveRunning;
    muteBtn.textContent = isMutedNow ? vCopy.unmuteBtn : vCopy.muteBtn;
    muteBtn.addEventListener('click', () => {
      if (voiceEngine === 'live') {
        liveVoiceProvider.setMuted(!liveVoiceProvider.isMuted());
      } else if (voiceEngine === 'pipecat') {
        pipecatVoiceProvider.setMuted(!pipecatVoiceProvider.isMuted());
      } else {
        fallbackSpeechProvider.setMuted(!fallbackSpeechProvider.isMuted());
      }
      renderVoiceStudio(copy, mode);
    });

    const interruptBtn = document.createElement('button');
    interruptBtn.type = 'button';
    interruptBtn.id = 'lisa-voice-interrupt-btn';
    interruptBtn.className = 'lisa-voice-btn lisa-voice-btn--interrupt';
    interruptBtn.disabled = !isSpeaking;
    interruptBtn.textContent = vCopy.interruptBtn;
    interruptBtn.addEventListener('click', () => {
      if (voiceEngine === 'live') {
        liveVoiceProvider.interruptAssistant({ reason: 'manual-interrupt' });
      } else if (voiceEngine === 'pipecat') {
        void pipecatVoiceProvider.stopConversation({ nextState: 'idle' });
      } else {
        fallbackSpeechProvider.interrupt();
      }
    });

    const repeatBtn = document.createElement('button');
    repeatBtn.type = 'button';
    repeatBtn.id = 'lisa-voice-repeat-btn';
    repeatBtn.className = 'lisa-voice-btn';
    repeatBtn.disabled = !(
      liveVoiceProvider.hasRepeatableResponse() || fallbackSpeechProvider.hasRepeatableResponse()
    );
    repeatBtn.textContent = vCopy.repeatBtn;
    repeatBtn.addEventListener('click', async () => {
      if (voiceEngine === 'live' && liveVoiceProvider.hasRepeatableResponse()) {
        liveVoiceProvider.setVolume(voiceVolume);
        liveVoiceProvider.setPlaybackRate(speedValue);
        const res = await liveVoiceProvider.repeatLastResponse();
        if (!res.ok && res.text) {
          fallbackSpeechProvider.setVolume(voiceVolume);
          fallbackSpeechProvider.setPlaybackRate(speedValue);
          fallbackSpeechProvider.speakText(res.text, { audienceMode: mode, language: chatLang });
        }
      } else {
        fallbackSpeechProvider.setVolume(voiceVolume);
        fallbackSpeechProvider.setPlaybackRate(speedValue);
        fallbackSpeechProvider.repeatLastResponse();
      }
    });

    const modeSwitchBtn = document.createElement('button');
    modeSwitchBtn.type = 'button';
    modeSwitchBtn.className = 'lisa-voice-btn';
    modeSwitchBtn.textContent =
      voiceEngine === 'live' ? vCopy.useFallbackBtn : 'Switch to Gemini Live';
    modeSwitchBtn.addEventListener('click', async () => {
      await stopAllVoice({ clearMemory: false });
      voiceEngine = voiceEngine === 'live' ? 'fallback' : 'live';
      connectionStatusKey = voiceEngine === 'fallback' ? 'fallback' : 'ready';
      connectionTone = voiceEngine === 'fallback' ? 'fallback' : 'ready';
      lastErrorBanner = voiceEngine === 'fallback' ? vCopy.browserOnlineDisclosure : '';
      showFallbackButtons = false;
      render();
    });

    const pipecatBtn = document.createElement('button');
    pipecatBtn.type = 'button';
    pipecatBtn.id = 'lisa-voice-pipecat-btn';
    pipecatBtn.className = 'lisa-voice-btn';
    pipecatBtn.setAttribute('aria-pressed', voiceEngine === 'pipecat' ? 'true' : 'false');
    pipecatBtn.textContent =
      voiceEngine === 'pipecat' ? 'Local Voice (Pipecat POC · Active)' : 'Try Local Voice (Pipecat POC)';
    pipecatBtn.addEventListener('click', async () => {
      await stopAllVoice({ clearMemory: false });
      voiceEngine = voiceEngine === 'pipecat' ? 'live' : 'pipecat';
      connectionStatusKey = 'ready';
      connectionTone = 'ready';
      lastErrorBanner =
        voiceEngine === 'pipecat'
          ? 'Local Pipecat POC mode: connects to http://127.0.0.1:7860 (Faster-Whisper + Qwen 1.5B + Mithi Edge).'
          : '';
      showFallbackButtons = false;
      render();
    });

    actions.append(muteBtn, interruptBtn, repeatBtn, modeSwitchBtn, pipecatBtn);
    voiceStudioEl.append(actions);

    const settings = document.createElement('div');
    settings.className = 'lisa-voice-settings';

    const volRow = document.createElement('label');
    volRow.className = 'lisa-setting-row';
    const volSpan = document.createElement('span');
    volSpan.textContent = `${vCopy.volumeLabel} (${Math.round(voiceVolume * 100)}%)`;
    const volRange = document.createElement('input');
    volRange.type = 'range';
    volRange.min = '0';
    volRange.max = '1';
    volRange.step = '0.05';
    volRange.value = String(voiceVolume);
    volRange.addEventListener('input', () => {
      voiceVolume = Number(volRange.value);
      volSpan.textContent = `${vCopy.volumeLabel} (${Math.round(voiceVolume * 100)}%)`;
      liveVoiceProvider.setVolume(voiceVolume);
      pipecatVoiceProvider.setVolume(voiceVolume);
      fallbackSpeechProvider.setVolume(voiceVolume);
    });
    volRow.append(volSpan, volRange);
    settings.append(volRow);

    const speedRow = document.createElement('div');
    speedRow.className = 'lisa-setting-row';
    const speedLbl = document.createElement('span');
    speedLbl.textContent = vCopy.speedLabel;
    const speedGrp = document.createElement('div');
    speedGrp.className = 'lisa-speed-group';
    [
      { key: 'slow', label: vCopy.speedSlow },
      { key: 'normal', label: vCopy.speedNormal },
      { key: 'brisk', label: vCopy.speedBrisk },
    ].forEach((sp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lisa-speed-btn';
      btn.setAttribute('aria-pressed', speedPreset === sp.key ? 'true' : 'false');
      btn.textContent = sp.label;
      btn.addEventListener('click', () => {
        voiceSpeedPreset = sp.key;
        customSpeedPicked = true;
        const rateVal = VOICE_SPEED_VALUES[sp.key] || 1.0;
        liveVoiceProvider.setPlaybackRate(rateVal);
        fallbackSpeechProvider.setPlaybackRate(rateVal);
        renderVoiceStudio(copy, mode);
      });
      speedGrp.append(btn);
    });
    speedRow.append(speedLbl, speedGrp);
    settings.append(speedRow);

    if (voiceEngine === 'live') {
      const bargeRow = document.createElement('label');
      bargeRow.className = 'lisa-setting-row';
      const bargeLbl = document.createElement('span');
      bargeLbl.textContent = vCopy.bargeInLabel;
      const bargeCheck = document.createElement('input');
      bargeCheck.type = 'checkbox';
      bargeCheck.checked = clientBargeIn;
      bargeCheck.addEventListener('change', () => {
        clientBargeIn = bargeCheck.checked;
        liveVoiceProvider.setClientBargeIn(clientBargeIn);
      });
      bargeRow.append(bargeLbl, bargeCheck);
      settings.append(bargeRow);
    } else {
      const mithiRow = document.createElement('div');
      mithiRow.className = 'lisa-setting-row lisa-setting-row--mithi';
      const mithiLbl = document.createElement('span');
      mithiLbl.className = 'lisa-mithi-badge';
      mithiLbl.textContent = vCopy.mithiVoiceLabel;
      mithiRow.append(mithiLbl);
      settings.append(mithiRow);

      const voices = getInstalledVoicesForLanguage(chatLang);
      const voiceRow = document.createElement('div');
      voiceRow.className = 'lisa-setting-row';
      const voiceLbl = document.createElement('span');
      voiceLbl.textContent = vCopy.browserVoiceLabel;
      if (voices.length > 0) {
        const sel = document.createElement('select');
        sel.className = 'lisa-voice-select';
        sel.setAttribute('aria-label', vCopy.browserVoiceLabel);
        voices.forEach((v) => {
          const opt = document.createElement('option');
          opt.value = v.voiceURI;
          opt.textContent = `${v.name} (${v.lang})`;
          if (v.voiceURI === selectedFallbackVoiceURI) opt.selected = true;
          sel.append(opt);
        });
        sel.addEventListener('change', () => {
          selectedFallbackVoiceURI = sel.value;
          fallbackSpeechProvider.setVoiceURI(selectedFallbackVoiceURI);
        });
        voiceRow.append(voiceLbl, sel);
      } else {
        const note = document.createElement('span');
        note.textContent = vCopy.noInstalledVoice;
        voiceRow.append(voiceLbl, note);
      }
      settings.append(voiceRow);

      const attrNote = document.createElement('p');
      attrNote.className = 'lisa-voice-attribution';
      attrNote.textContent = vCopy.mithiAttribution;
      settings.append(attrNote);
    }

    voiceStudioEl.append(settings);

    const captions = document.createElement('div');
    captions.className = 'lisa-captions';
    captions.setAttribute('aria-live', 'polite');
    captions.setAttribute('data-lisa-captions', '');

    const cLbl = document.createElement('span');
    cLbl.className = 'lisa-captions__label';
    cLbl.setAttribute('data-caption-label', '');

    const cText = document.createElement('span');
    cText.setAttribute('data-caption-text', '');

    if (liveCaption.text) {
      cLbl.textContent =
        liveCaption.role === 'user' ? vCopy.captionsUserLabel : vCopy.captionsLisaLabel;
      cText.textContent = liveCaption.text;
    } else {
      cLbl.textContent = vCopy.captionsLisaLabel;
      cText.textContent = vCopy.captionsIdle;
    }

    captions.append(cLbl, cText);
    voiceStudioEl.append(captions);

    if (showFallbackButtons) {
      const fbBar = document.createElement('div');
      fbBar.className = 'lisa-fallback-bar';

      const browserCaps = getBrowserVoiceCapabilities();
      if (browserCaps.hasRecognition && voiceEngine === 'live') {
        const fbVoiceBtn = document.createElement('button');
        fbVoiceBtn.type = 'button';
        fbVoiceBtn.className = 'lisa-voice-btn';
        fbVoiceBtn.textContent = vCopy.useFallbackBtn;
        fbVoiceBtn.addEventListener('click', () => {
          voiceEngine = 'fallback';
          connectionTone = 'fallback';
          connectionStatusKey = 'fallback';
          showFallbackButtons = false;
          lastErrorBanner = vCopy.browserOnlineDisclosure;
          render();
        });
        fbBar.append(fbVoiceBtn);
      }

      const toTextBtn = document.createElement('button');
      toTextBtn.type = 'button';
      toTextBtn.className = 'lisa-voice-btn';
      toTextBtn.textContent = vCopy.useTextBtn;
      toTextBtn.addEventListener('click', () => switchTab('text'));
      fbBar.append(toTextBtn);

      voiceStudioEl.append(fbBar);
    }

    if (latestVerifiedSources?.sources?.length > 0) {
      const srcCard = document.createElement('div');
      srcCard.className = 'lisa-sources-card';

      const sTitle = document.createElement('strong');
      sTitle.textContent = `${vCopy.sourcesTitle} (${latestVerifiedSources.reviewedDate})`;
      srcCard.append(sTitle);

      const sList = document.createElement('ul');
      sList.className = 'lisa-sources-card__list';
      latestVerifiedSources.sources.forEach((src) => {
        const li = document.createElement('li');
        const link = document.createElement('a');
        link.href = src.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = src.title;
        li.append(link);
        if (src.phone) {
          li.append(` · Helpline ${src.phone}`);
        }
        sList.append(li);
      });
      srcCard.append(sList);
      voiceStudioEl.append(srcCard);
    }
  }

  async function startActiveVoiceSession() {
    const mode = getMode();
    const speedPreset = getEffectiveSpeedPreset();
    const speedVal = VOICE_SPEED_VALUES[speedPreset] || 1.0;

    lastErrorBanner = '';
    showFallbackButtons = false;

    if (voiceEngine === 'pipecat') {
      await pipecatVoiceProvider.startConversation({
        hasConsent: hasMicConsent,
        audienceMode: mode,
        language: chatLang,
        speed: speedVal,
        initialVolume: voiceVolume,
      });
      return;
    }

    if (voiceEngine === 'live') {
      const env = checkLiveEnvironment();
      if (!env.canAttemptLive) {
        voiceEngine = 'fallback';
        connectionTone = 'fallback';
        connectionStatusKey = 'fallback';
        lastErrorBanner = getCopy().voice.browserOnlineDisclosure;
        render();
      } else {
        liveSessionConversationGen = controller.getConversationGeneration();
        const seedContext = controller.getVoiceSeedContext();
        const liveResult = await liveVoiceProvider.startConversation({
          hasConsent: hasMicConsent,
          audienceMode: mode,
          language: chatLang,
          speakingSpeed: speedPreset,
          currentSectionTitle: detectCurrentSectionTitle(),
          initialContext: seedContext.text,
          initialVolume: voiceVolume,
          initialRate: speedVal,
          enableClientBargeIn: clientBargeIn,
        });

        if (liveResult?.ok) {
          return;
        }

        const errKind = liveResult?.error?.kind;
        const canAutoFallback =
          getBrowserVoiceCapabilities().hasRecognition &&
          (errKind === 'handshake_failed' ||
            errKind === 'app_check' ||
            errKind === 'model_unavailable' ||
            errKind === 'quota');

        if (!canAutoFallback) {
          return;
        }

        voiceEngine = 'fallback';
        connectionTone = 'fallback';
        connectionStatusKey = 'fallback';
        lastErrorBanner = `${liveResult.error.message} ${getCopy().voice.browserOnlineDisclosure}`.trim();
        showFallbackButtons = false;
        render();
      }
    }

    fallbackSpeechProvider.setVolume(voiceVolume);
    fallbackSpeechProvider.setPlaybackRate(speedVal);
    if (selectedFallbackVoiceURI) {
      fallbackSpeechProvider.setVoiceURI(selectedFallbackVoiceURI);
    }
    fallbackSpeechProvider.startListening({
      hasConsent: hasMicConsent,
      audienceMode: mode,
      language: chatLang,
      continuous: true,
    });
  }

  function renderMessages(copy, mode) {
    logEl.replaceChildren();
    const combinedHistory = controller.getMessages();

    if (combinedHistory.length === 0) {
      const welcomeCard = document.createElement('div');
      welcomeCard.className = 'lisa-msg lisa-msg--assistant';

      const meta = document.createElement('div');
      meta.className = 'lisa-msg__meta';
      meta.textContent = `${copy.headerTitle} · ${copy.modeFullNames[mode]}`;

      const body = document.createElement('p');
      body.className = 'lisa-msg__text';
      body.textContent = copy.welcomeByMode[mode];

      const starterWrap = document.createElement('div');
      starterWrap.className = 'lisa-starters';

      (copy.startersByMode[mode] || []).forEach((q) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'lisa-starter-chip';
        chip.textContent = q;
        chip.disabled = isSending;
        chip.addEventListener('click', () => submitQuestion(q));
        starterWrap.append(chip);
      });

      welcomeCard.append(meta, body, starterWrap);
      logEl.append(welcomeCard);
      lastAnimatedMsgCount = 0;
      return;
    }

    combinedHistory.forEach((msg, index) => {
      const card = document.createElement('div');
      const roleClass = msg.role === 'user' ? 'lisa-msg--user' : 'lisa-msg--assistant';
      const kindClass = msg.kind ? `lisa-msg--${msg.kind}` : '';
      card.className = `lisa-msg ${roleClass} ${kindClass}`.trim();

      if (msg.role === 'assistant') {
        const meta = document.createElement('div');
        meta.className = 'lisa-msg__meta';
        if (msg.source === 'gemini') {
          meta.textContent = `${copy.headerTitle} · ${copy.sourceAi} (${msg.modelName || 'gemini'})`;
        } else if (msg.source === 'gemini-live') {
          meta.textContent = `${copy.headerTitle} · ${copy.sourceLiveVoice} (${msg.modelName || 'gemini-4-live'})${
            msg.interrupted ? ' · Interrupted' : ''
          }`;
        } else if (msg.source === 'safety-guard') {
          meta.textContent = `${copy.headerTitle} · ${copy.sourceSafety}`;
        } else {
          meta.textContent = `${copy.headerTitle} · ${copy.sourceOffline}`;
        }
        card.append(meta);
      } else if (msg.channel === 'live-voice' || msg.channel === 'pipecat-voice') {
        const meta = document.createElement('div');
        meta.className = 'lisa-msg__meta';
        meta.textContent = `${copy.voice?.captionsUserLabel || 'You'} · ${copy.tabVoice || 'Live Voice'}`;
        card.append(meta);
      }

      const body = document.createElement('p');
      body.className = 'lisa-msg__text';
      body.textContent = msg.text;
      card.append(body);

      if (msg.role === 'assistant' && Array.isArray(msg.sources) && msg.sources.length > 0) {
        const citeRow = document.createElement('div');
        citeRow.className = 'lisa-msg__meta';
        citeRow.style.marginTop = '6px';
        citeRow.style.opacity = '0.85';
        const srcPrefix =
          chatLang === 'hi' ? 'स्रोत:' : chatLang === 'kn' ? 'ಮೂಲಗಳು:' : 'Sources:';
        citeRow.textContent = `${srcPrefix} ${msg.sources.slice(0, 3).join(' · ')}`;
        card.append(citeRow);
      }

      logEl.append(card);

      if (index >= lastAnimatedMsgCount && !getReducedMotion() && isOpen()) {
        gsap.fromTo(
          card,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      }
    });

    lastAnimatedMsgCount = combinedHistory.length;

    if (isSending) {
      const thinking = document.createElement('div');
      thinking.className = 'lisa-msg lisa-msg--assistant lisa-msg--thinking';
      thinking.setAttribute('role', 'status');

      const dots = document.createElement('span');
      dots.className = 'lisa-thinking-dots';
      dots.setAttribute('aria-hidden', 'true');
      dots.innerHTML = '<span></span><span></span><span></span>';

      const text = document.createElement('span');
      text.textContent = copy.thinking;
      thinking.append(dots, text);
      logEl.append(thinking);
    }

    logEl.scrollTop = logEl.scrollHeight;
  }

  function render() {
    const copy = getCopy();
    const mode = getMode();

    drawer.setAttribute('data-lisa-mode', activeTab);

    const headerTextEl = headerTrigger?.querySelector('[data-lisa-trigger-label]');
    if (headerTextEl) headerTextEl.textContent = copy.headerTitle;

    const fabTextEl = fabTrigger?.querySelector('[data-lisa-fab-label]');
    if (fabTextEl) fabTextEl.textContent = copy.triggerLabel;

    if (titleEl) titleEl.textContent = copy.headerTitle;
    if (subtitleEl) subtitleEl.textContent = `${copy.headerSubtitle} · ${copy.modeFullNames[mode]}`;
    if (privacyEl) privacyEl.textContent = copy.privacyNotice;
    if (clearBtn) clearBtn.textContent = copy.clear;
    if (closeBtn) closeBtn.setAttribute('aria-label', copy.close);

    if (modeTextBtn && modeVoiceBtn) {
      modeTextBtn.textContent = copy.tabText;
      modeVoiceBtn.textContent = copy.tabVoice;
      modeTextBtn.setAttribute('aria-selected', activeTab === 'text' ? 'true' : 'false');
      modeVoiceBtn.setAttribute('aria-selected', activeTab === 'voice' ? 'true' : 'false');
    }

    inputEl.placeholder = copy.placeholder;
    sendBtn.textContent = copy.send;
    sendBtn.disabled = isSending;
    inputEl.disabled = isSending;
    if (clearBtn) {
      clearBtn.disabled = isSending || controller.getMessages().length === 0;
    }

    if (statusEl) {
      if (lastErrorBanner) {
        statusEl.hidden = false;
        statusEl.textContent = `${copy.errorBannerPrefix} ${lastErrorBanner}`;
      } else {
        statusEl.hidden = true;
        statusEl.textContent = '';
      }
    }

    renderAudienceSelector(copy, mode);
    renderLanguageSelector(copy);
    renderTopicRail();
    renderClearConfirmation(copy);
    renderAvatarStageHud(copy);
    renderVoiceStudio(copy, mode);
    renderMessages(copy, mode);
    syncAvatarVisualState();
  }

  function switchTab(nextTab) {
    if (nextTab === activeTab) return;
    if (nextTab === 'text') {
      void stopAllVoice({ clearMemory: false });
    }
    activeTab = nextTab;
    render();
    window.requestAnimationFrame(() => avatarStage.resize());
    if (!getReducedMotion() && voiceStudioEl && nextTab === 'voice') {
      gsap.fromTo(
        voiceStudioEl,
        { opacity: 0, y: -8 },
        { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  }

  async function submitQuestion(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed || isSending) return;

    if (activeTab === 'voice' && voiceEngine === 'live' && liveVoiceProvider.hasActiveSession()) {
      inputEl.value = '';
      await liveVoiceProvider.sendTextTurn(trimmed);
      return;
    }

    isSending = true;
    isConfirmingClear = false;
    lastErrorBanner = '';
    inputEl.value = '';
    render();

    const result = await controller.sendMessage(trimmed, {
      audienceMode: getMode(),
      language: chatLang,
    });

    if (!result?.cleared && !liveVoiceProvider.hasActiveSession()) {
      liveVoiceProvider.invalidateResumption();
    }

    isSending = false;
    if (!result.ok && result.errorMessage) {
      lastErrorBanner = result.errorMessage;
    }

    render();

    const latest = controller.getMessages().at(-1);
    if (latest?.role === 'assistant') {
      announceToScreenReader(latest.text);
      if (activeTab === 'voice') {
        liveCaption = { role: 'assistant', text: latest.text, interrupted: false };
        renderVoiceCaptionsOnly();
        const speedVal = VOICE_SPEED_VALUES[getEffectiveSpeedPreset()] || 1.0;
        fallbackSpeechProvider.setVolume(voiceVolume);
        fallbackSpeechProvider.setPlaybackRate(speedVal);
        fallbackSpeechProvider.speakText(latest.text, {
          audienceMode: getMode(),
          language: chatLang,
        });
      }
    }
    if (isOpen()) {
      inputEl.focus();
    }
  }

  formEl.addEventListener('submit', (event) => {
    event.preventDefault();
    submitQuestion(inputEl.value);
  });

  inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submitQuestion(inputEl.value);
    }
  });

  clearBtn?.addEventListener('click', () => {
    isConfirmingClear = !isConfirmingClear;
    renderClearConfirmation(getCopy());
    if (isConfirmingClear) {
      document.getElementById('lisa-clear-confirm-yes')?.focus();
    }
  });

  modeTextBtn?.addEventListener('click', () => switchTab('text'));
  modeVoiceBtn?.addEventListener('click', () => switchTab('voice'));

  headerTrigger?.addEventListener('click', () => setDrawerOpen(!isOpen()));
  fabTrigger?.addEventListener('click', () => setDrawerOpen(true));
  closeBtn?.addEventListener('click', () => setDrawerOpen(false));
  backdrop?.addEventListener('click', () => setDrawerOpen(false));

  document.addEventListener('keydown', (event) => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      if (isConfirmingClear) {
        isConfirmingClear = false;
        renderClearConfirmation(getCopy());
        clearBtn?.focus();
      } else {
        setDrawerOpen(false);
      }
      return;
    }

    if (event.key === 'Tab') {
      const focusables = Array.from(
        drawer.querySelectorAll(
          'button:not([disabled]):not([hidden]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));

      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      void stopAllVoice({ clearMemory: true });
      fallbackSpeechProvider.dispose();
      avatarStage.dispose();
    });
  }

  render();

  return {
    syncContext() {
      localAudienceOverride = null;
      if (!customLangPicked && typeof getLanguage === 'function') {
        chatLang = normalizeLisaLanguage(getLanguage());
      }
      render();
    },
    open() {
      setDrawerOpen(true);
    },
    close() {
      setDrawerOpen(false);
    },
  };
}
