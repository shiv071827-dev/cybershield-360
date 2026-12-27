/**
 * CyberShield 360 — Lisa Voice Agent Persona & Language Configuration
 *
 * Pure, framework-agnostic TypeScript module shared by both the browser
 * Web Component and the Node.js Gemini Live server bridge.
 */

export type AudienceMode = 'junior' | 'student' | 'senior';
export type LanguageCode = 'en-IN' | 'hi-IN' | 'kn';
export type IndianLanguageOptionId = 'auto' | 'en-IN' | 'hi-IN' | 'kn' | 'te-IN' | 'ta-IN';
export type JuniorBuddyId = 'fluffy-peach' | 'aqua-drop' | 'sunny-sponge' | 'berry-kitty' | 'sparky-bot';
export type StudentSubMode = 'waveform' | 'boy' | 'girl';
export type SeniorSubMode = 'waveform' | 'man-senior' | 'woman-senior';
export type PersonaSubMode = 'boy' | 'girl' | 'man-senior' | 'woman-senior';

export interface JuniorBuddyMeta {
  id: JuniorBuddyId;
  name: string;
  tagline: string;
  swatch: string;
}

export const JUNIOR_BUDDIES: readonly JuniorBuddyMeta[] = [
  { id: 'fluffy-peach', name: 'Fluffy Peach', tagline: 'Furry puff', swatch: '#ff9d7e' },
  { id: 'aqua-drop', name: 'Aqua Drop', tagline: 'Water buddy', swatch: '#5ecbff' },
  { id: 'sunny-sponge', name: 'Sunny Sponge', tagline: 'Jelly cube', swatch: '#ff9b3d' },
  { id: 'berry-kitty', name: 'Berry Kitty', tagline: 'Pink bow cat', swatch: '#ff8fb8' },
  { id: 'sparky-bot', name: 'Sparky Bot', tagline: 'Mini robot', swatch: '#38bdf8' },
];

export const CREATOR_IDENTITY_TEXT =
  'I was developed by Shiva Shankar, Preetham, Prajwal Raj, and Prajwal M for their societal project, built to help everyone stay safe from digital fraud and learn cybersecurity easily.';

export interface ModeVoiceProfile {
  voiceName: string;
  fallbackVoice: string;
  styleLabel: string;
  vocalStyle: string;
  ttsPitch: number;
  ttsRate: number;
}

export function resolveModeVoice(
  mode: AudienceMode,
  subMode?: PersonaSubMode
): ModeVoiceProfile {
  if (mode === 'junior') {
    return {
      voiceName: 'Leda',
      fallbackVoice: 'Puck',
      styleLabel: 'Cute playful kid-buddy voice',
      vocalStyle:
        'Speak in a super cute, playful, cheerful small-kid / baby storybook voice with bright energy and short fun sentences.',
      ttsPitch: 1.65,
      ttsRate: 1.08,
    };
  }
  if (mode === 'senior') {
    if (subMode === 'woman-senior') {
      return {
        voiceName: 'Vindemiatrix',
        fallbackVoice: 'Sulafat',
        styleLabel: 'Respectful gentle female voice',
        vocalStyle:
          'Speak in a deeply warm, gentle, calm, slow female voice addressing Ma\'am respectfully.',
        ttsPitch: 0.98,
        ttsRate: 0.84,
      };
    }
    if (subMode === 'man-senior') {
      return {
        voiceName: 'Gacrux',
        fallbackVoice: 'Sulafat',
        styleLabel: 'Respectful calm male voice',
        vocalStyle:
          'Speak in a deeply calm, warm, mature, respectful male voice addressing Sir gently.',
        ttsPitch: 0.78,
        ttsRate: 0.82,
      };
    }
    return {
      voiceName: 'Sulafat',
      fallbackVoice: 'Vindemiatrix',
      styleLabel: 'Calm soothing voice',
      vocalStyle: 'Speak in a very calm, soothing, slow, reassuring voice.',
      ttsPitch: 0.92,
      ttsRate: 0.85,
    };
  }
  // Student mode
  if (subMode === 'girl') {
    return {
      voiceName: 'Aoede',
      fallbackVoice: 'Kore',
      styleLabel: 'Energetic female mentor voice',
      vocalStyle: 'Speak in a warm, energetic, young female student-mentor voice.',
      ttsPitch: 1.18,
      ttsRate: 1.02,
    };
  }
  if (subMode === 'boy') {
    return {
      voiceName: 'Puck',
      fallbackVoice: 'Kore',
      styleLabel: 'Friendly male mentor voice',
      vocalStyle: 'Speak in a friendly, energetic, young male student-mentor voice.',
      ttsPitch: 0.92,
      ttsRate: 1.02,
    };
  }
  return {
    voiceName: 'Kore',
    fallbackVoice: 'Aoede',
    styleLabel: 'Clear standard tutor voice',
    vocalStyle: 'Speak in a crisp, clear, professional tutor voice.',
    ttsPitch: 1.02,
    ttsRate: 0.98,
  };
}

import { THREAT_CHAPTERS } from './platformKnowledge';

export function getActiveChapterSnippet(chapterNumber?: string | number): string {
  if (!chapterNumber) return '';
  const numStr = String(chapterNumber).padStart(2, '0');
  const ch = THREAT_CHAPTERS.find((c) => c.number === numStr);
  if (!ch) return '';
  return `ACTIVE CHAPTER (${ch.number} ${ch.title}): ${ch.summary} Indian example: ${ch.indianExample} Golden rule: ${ch.goldenRule}`;
}

export interface RoleplayScenario {
  id: string;
  mode: AudienceMode;
  title: Record<LanguageCode, string>;
  summary: Record<LanguageCode, string>;
  callerPromptCue: string;
  openingTrigger: Record<LanguageCode, string>;
}

export interface QuickStartChip {
  id: string;
  label: Record<LanguageCode, string>;
  prompt: Record<LanguageCode, string>;
}

export interface ModePalette {
  primary: string;
  secondary: string;
  tertiary: string;
  glow: string;
  accentText: string;
  accentBg: string;
  accentBorder: string;
  ringColor: string;
}

export interface AudienceModeConfig {
  id: AudienceMode;
  label: string;
  ageRange: string;
  shortTag: string;
  description: Record<LanguageCode, string>;
  preferredVoice: string;
  fallbackVoice: string;
  toneSummary: string;
  captionScale: 'normal' | 'large';
  palette: ModePalette;
  quickStarts: QuickStartChip[];
  roleplayScenarios: RoleplayScenario[];
}

export interface LanguageConfig {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  asrCodes: string[];
  greetingHint: Record<AudienceMode, string>;
}

export const INDIA_HELPLINE = {
  number: '1930',
  portal: 'https://cybercrime.gov.in',
  portalLabel: 'cybercrime.gov.in',
  sancharSaathi: 'https://sancharsaathi.gov.in',
  sancharSaathiLabel: 'sancharsaathi.gov.in',
} as const;

export const LANGUAGES: Record<LanguageCode, LanguageConfig> = {
  'en-IN': {
    code: 'en-IN',
    label: 'English (India)',
    nativeLabel: 'English (IN)',
    asrCodes: ['en-IN', 'en'],
    greetingHint: {
      junior: 'Say almost verbatim, then pause silently and wait for the user to reply: "Hi! I\'m Lisa, your CyberShield buddy! What\'s your name?"',
      student: 'Say almost verbatim, then pause silently and wait for the user to reply: "Hi! I\'m Lisa, your CyberShield mentor. What\'s your name?"',
      senior: 'Say almost verbatim, then pause silently and wait for the user to reply: "Namaskara! I am Lisa from CyberShield 360. Are you joining as a Woman Senior Citizen or a Man Senior Citizen today?"',
    },
  },
  'hi-IN': {
    code: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    asrCodes: ['hi-IN', 'en-IN'],
    greetingHint: {
      junior: 'बिल्कुल संक्षेप में बोलें और चुप रहकर जवाब का इंतज़ार करें: "हाय! मैं Lisa हूँ, आपकी CyberShield दोस्त! आपका नाम क्या है?"',
      student: 'बिल्कुल संक्षेप में बोलें और चुप रहकर जवाब का इंतज़ार करें: "नमस्ते! मैं Lisa हूँ, आपकी CyberShield मेंटर। आपका नाम क्या है?"',
      senior: 'बिल्कुल संक्षेप में और आदर से बोलें, फिर चुपचाप जवाब का इंतज़ार करें: "नमस्कार जी! मैं CyberShield 360 से Lisa बोल रही हूँ। क्या आप आज महिला वरिष्ठ नागरिक (Woman Senior Citizen) या पुरुष वरिष्ठ नागरिक (Man Senior Citizen) के रूप में जुड़ रहे हैं?"',
    },
  },
  kn: {
    code: 'kn',
    label: 'Kannada',
    nativeLabel: 'ಕನ್ನಡ',
    asrCodes: ['kn-IN', 'kn', 'en-IN'],
    greetingHint: {
      junior: 'ಒಂದೇ ಚಿಕ್ಕ ವಾಕ್ಯದಲ್ಲಿ ಹೇಳಿ ಮತ್ತು ಮೌನವಾಗಿ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯಿರಿ: "ಹಾಯ್! ನಾನು Lisa, ನಿನ್ನ CyberShield ಗೆಳತಿ! ನಿನ್ನ ಹೆಸರೇನು?"',
      student: 'ಒಂದೇ ಚಿಕ್ಕ ವಾಕ್ಯದಲ್ಲಿ ಹೇಳಿ ಮತ್ತು ಮೌನವಾಗಿ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯಿರಿ: "ನಮಸ್ಕಾರ! ನಾನು Lisa, ನಿಮ್ಮ CyberShield ಮೆಂಟರ್. ನಿಮ್ಮ ಹೆಸರೇನು?"',
      senior: 'ಒಂದೇ ಪ್ರೀತಿಯ ವಾಕ್ಯದಲ್ಲಿ ಹೇಳಿ ಮತ್ತು ಮೌನವಾಗಿ ಉತ್ತರಕ್ಕಾಗಿ ಕಾಯಿರಿ: "ನಮಸ್ಕಾರ! ನಾನು CyberShield 360 ನಿಂದ Lisa. ನೀವು ಇಂದು ಮಹಿಳಾ ಹಿರಿಯ ನಾಗರಿಕರು (Woman Senior Citizen) ಅಥವಾ ಪುರುಷ ಹಿರಿಯ ನಾಗರಿಕರು (Man Senior Citizen) ಆಗಿ ಸೇರುತ್ತಿದ್ದೀರಾ?"',
    },
  },
};

export const AUDIENCE_MODES: Record<AudienceMode, AudienceModeConfig> = {
  junior: {
    id: 'junior',
    label: 'Junior',
    ageRange: 'Ages 8–13',
    shortTag: 'Storyteller buddy',
    description: {
      'en-IN': 'Playful analogies, 2-sentence turns, gaming & OTP safety, and fun curiosity questions.',
      'hi-IN': 'मज़ेदार कहानियाँ, छोटे 2-वाक्य जवाब, गेमिंग और OTP सुरक्षा, और बच्चों के सवाल।',
      kn: 'ತಮಾಷೆಯ ಉದಾಹರಣೆಗಳು, ಚಿಕ್ಕ 2-ವಾಕ್ಯದ ಉತ್ತರಗಳು, ಗೇಮಿಂಗ್ ಮತ್ತು OTP ಸುರಕ್ಷತೆ.',
    },
    preferredVoice: 'Leda',
    fallbackVoice: 'Puck',
    toneSummary: 'Playful, cheerful, encouraging storyteller',
    captionScale: 'normal',
    palette: {
      primary: '#38bdf8',
      secondary: '#f59e0b',
      tertiary: '#818cf8',
      glow: 'rgba(56, 189, 248, 0.35)',
      accentText: 'text-sky-300',
      accentBg: 'bg-sky-500/15',
      accentBorder: 'border-sky-400/35',
      ringColor: '#38bdf8',
    },
    quickStarts: [
      {
        id: 'jr-game-link',
        label: {
          'en-IN': 'Is this game link safe?',
          'hi-IN': 'क्या यह गेम लिंक सुरक्षित है?',
          kn: 'ಈ ಗೇಮ್ ಲಿಂಕ್ ಸುರಕ್ಷಿತವೇ?',
        },
        prompt: {
          'en-IN': 'A player in my game sent me a link for free coins and skins. Is it safe to click?',
          'hi-IN': 'मेरे गेम में किसी ने फ्री कॉइन्स और स्किन का लिंक भेजा है। क्या उस पर क्लिक करना सुरक्षित है?',
          kn: 'ನನ್ನ ಗೇಮ್‌ನಲ್ಲಿ ಒಬ್ಬರು ಫ್ರೀ ಕಾಯಿನ್ಸ್ ಲಿಂಕ್ ಕಳಿಸಿದ್ದಾರೆ. ಅದನ್ನು ಕ್ಲಿಕ್ ಮಾಡುವುದು ಸುರಕ್ಷಿತವೇ?',
        },
      },
      {
        id: 'jr-mom-otp',
        label: {
          'en-IN': 'Someone asked for Mom’s OTP',
          'hi-IN': 'किसी ने मम्मी का OTP माँगा',
          kn: 'ಯಾರೋ ಅಮ್ಮನ OTP ಕೇಳಿದರು',
        },
        prompt: {
          'en-IN': 'Someone called while Mom is busy and asked me to read the 6-digit OTP from her phone. What should I do?',
          'hi-IN': 'मम्मी व्यस्त हैं और किसी ने फ़ोन करके उनके फ़ोन से OTP पढ़ने को कहा। मुझे क्या करना चाहिए?',
          kn: 'ಅಮ್ಮ ಕೆಲಸದಲ್ಲಿದ್ದಾಗ ಯಾರೋ ಕಾಲ್ ಮಾಡಿ ಫೋನ್‌ನಲ್ಲಿ ಬಂದ OTP ಹೇಳು ಅಂದರು. ನಾನು ಏನು ಮಾಡಬೇಕು?',
        },
      },
      {
        id: 'jr-stranger-chat',
        label: {
          'en-IN': 'Strangers messaging online',
          'hi-IN': 'अनजान लोगों के मैसेज',
          kn: 'ಅಪರಿಚಿತರ ಮೆಸೇಜ್‌ಗಳು',
        },
        prompt: {
          'en-IN': 'Why shouldn’t I tell a friendly online stranger my school name or share my photo?',
          'hi-IN': 'मुझे ऑनलाइन किसी प्यारे से अनजान दोस्त को अपने स्कूल का नाम या फ़ोटो क्यों नहीं भेजनी चाहिए?',
          kn: 'ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಪರಿಚಯ ಇಲ್ಲದವರಿಗೆ ನನ್ನ ಶಾಲೆಯ ಹೆಸರು ಅಥವಾ ಫೋಟೋ ಯಾಕೆ ಕಳಿಸಬಾರದು?',
        },
      },
      {
        id: 'jr-curiosity',
        label: {
          'en-IN': 'How does the internet travel?',
          'hi-IN': 'इंटरनेट कैसे काम करता है?',
          kn: 'ಇಂಟರ್ನೆಟ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ?',
        },
        prompt: {
          'en-IN': 'Explain how a message on my tablet travels all the way to my friend’s house in a fun way!',
          'hi-IN': 'मज़ेदार तरीके से बताओ कि मेरे टैबलेट का मैसेज मेरे दोस्त के घर तक कैसे पहुँचता है!',
          kn: 'ನನ್ನ ಟ್ಯಾಬ್ಲೆಟ್‌ನಿಂದ ಮೆಸೇಜ್ ನನ್ನ ಸ್ನೇಹಿತನ ಮನೆಗೆ ಹೇಗೆ ಹೋಗುತ್ತದೆ ಎಂದು ತಮಾಷೆಯಾಗಿ ಹೇಳು!',
        },
      },
    ],
    roleplayScenarios: [
      {
        id: 'jr-free-gems',
        mode: 'junior',
        title: {
          'en-IN': 'Free Game Gems Stranger',
          'hi-IN': 'फ्री गेम जेम्स वाला अनजान दोस्त',
          kn: 'ಫ್ರೀ ಗೇಮ್ ಜೆಮ್ಸ್ ಅಪರಿಚಿತ',
        },
        summary: {
          'en-IN': 'Practice politely saying no when someone offers free game rewards for an OTP.',
          'hi-IN': 'जब कोई फ्री रिवॉर्ड के बदले OTP माँगे तो न कहना सीखें।',
          kn: 'ಫ್ರೀ ರಿವಾರ್ಡ್‌ಗಾಗಿ OTP ಕೇಳುವವರಿಗೆ ಇಲ್ಲ ಎಂದು ಹೇಳುವುದನ್ನು ಅಭ್ಯಾಸ ಮಾಡಿ.',
        },
        callerPromptCue:
          'You are roleplaying a cheeky fictional video-game chat stranger named "ProGamer99" (keep it totally kid-safe, friendly, never scary). Offer 10,000 free game gems if the kid shares their parent’s OTP or clicks a magic link. Pause and let the child answer. As soon as the child refuses, hangs up, tells a parent, or asks for feedback, warmly break character back into Lisa and praise them in 2 short sentences.',
        openingTrigger: {
          'en-IN': 'Start the kid-safe roleplay drill right now as ProGamer99 offering free game gems for a quick OTP.',
          'hi-IN': 'अभी बच्चों के लिए सुरक्षित रोलप्ले शुरू करो और ProGamer99 बनकर फ्री जेम्स के बदले OTP माँगो।',
          kn: 'ಈಗ ಮಕ್ಕಳಿಗೆ ಸುರಕ್ಷಿತವಾದ ರೋಲ್‌ಪ್ಲೇ ಆರಂಭಿಸಿ, ProGamer99 ಆಗಿ ಫ್ರೀ ಜೆಮ್ಸ್‌ಗಾಗಿ OTP ಕೇಳಿ.',
        },
      },
    ],
  },
  student: {
    id: 'student',
    label: 'Student',
    ageRange: 'Ages 14–24',
    shortTag: 'Sharp cyber mentor',
    description: {
      'en-IN': 'UPI/QR refund traps, fake internships, cloned accounts, AI deepfakes, and study/tech help.',
      'hi-IN': 'UPI/QR रिफंड स्कैम, फर्जी इंटर्नशिप, क्लोन अकाउंट, AI डीपफेक और पढ़ाई/टेक सवाल।',
      kn: 'UPI/QR ರೀಫಂಡ್ ವಂಚನೆ, ನಕಲಿ ಇಂಟರ್ನ್‌ಶಿಪ್, AI ಡೀಪ್‌ಫೇಕ್ ಮತ್ತು ಓದು/ಟೆಕ್ ಸಹಾಯ.',
    },
    preferredVoice: 'Kore',
    fallbackVoice: 'Aoede',
    toneSummary: 'Sharp, friendly tutor & mentor',
    captionScale: 'normal',
    palette: {
      primary: '#22d3ee',
      secondary: '#6366f1',
      tertiary: '#38bdf8',
      glow: 'rgba(34, 211, 238, 0.34)',
      accentText: 'text-cyan-300',
      accentBg: 'bg-cyan-500/15',
      accentBorder: 'border-cyan-400/35',
      ringColor: '#22d3ee',
    },
    quickStarts: [
      {
        id: 'st-qr-refund',
        label: {
          'en-IN': 'How do QR refund scams work?',
          'hi-IN': 'QR रिफंड स्कैम कैसे काम करता है?',
          kn: 'QR ರೀಫಂಡ್ ವಂಚನೆ ಹೇಗೆ ನಡೆಯುತ್ತದೆ?',
        },
        prompt: {
          'en-IN': 'How do UPI QR code refund scams work on OLX or WhatsApp, and how do I spot them instantly?',
          'hi-IN': 'OLX या WhatsApp पर UPI QR कोड रिफंड स्कैम कैसे होता है और मैं इसे तुरंत कैसे पहचानूँ?',
          kn: 'OLX ಅಥವಾ WhatsApp ನಲ್ಲಿ UPI QR ಕೋಡ್ ರೀಫಂಡ್ ವಂಚನೆ ಹೇಗೆ ನಡೆಯುತ್ತದೆ, ಹೇಗೆ ಗುರುತಿಸುವುದು?',
        },
      },
      {
        id: 'st-fake-internship',
        label: {
          'en-IN': 'Is this paid internship fake?',
          'hi-IN': 'क्या यह पेड इंटर्नशिप फर्जी है?',
          kn: 'ಈ ಪೇಯ್ಡ್ ಇಂಟರ್ನ್‌ಶಿಪ್ ನಕಲಿಯೇ?',
        },
        prompt: {
          'en-IN': 'I got a WhatsApp offer for a remote internship paying 30,000 rupees, asking for a small registration fee first. Is it legit?',
          'hi-IN': 'मुझे WhatsApp पर 30,000 रुपये की रिमोट इंटर्नशिप का ऑफर आया है और पहले रजिस्ट्रेशन फीस माँग रहे हैं। क्या यह असली है?',
          kn: 'ನನಗೆ 30,000 ರೂ. ರಿಮೋಟ್ ಇಂಟರ್ನ್‌ಶಿಪ್ ಆಫರ್ ಬಂದಿದೆ, ಮೊದಲು ರಿಜಿಸ್ಟ್ರೇಷನ್ ಫೀಸ್ ಕೇಳ್ತಿದ್ದಾರೆ. ಇದು ನಿಜವೇ?',
        },
      },
      {
        id: 'st-deepfake',
        label: {
          'en-IN': 'Spot AI deepfakes & cloned IDs',
          'hi-IN': 'AI डीपफेक और क्लोन अकाउंट पहचानें',
          kn: 'AI ಡೀಪ್‌ಫೇಕ್ ಮತ್ತು ಕ್ಲೋನ್ ಖಾತೆಗಳು',
        },
        prompt: {
          'en-IN': 'How can students quickly spot an AI deepfake video call or a cloned Instagram account asking friends for money?',
          'hi-IN': 'छात्र AI डीपफेक वीडियो कॉल या दोस्तों से पैसे माँगने वाले क्लोन Instagram अकाउंट को कैसे पहचान सकते हैं?',
          kn: 'AI ಡೀಪ್‌ಫೇಕ್ ವೀಡಿಯೋ ಕಾಲ್ ಅಥವಾ ಸ್ನೇಹಿತರಿಂದ ಹಣ ಕೇಳುವ ನಕಲಿ Instagram ಖಾತೆಯನ್ನು ಹೇಗೆ ಗುರುತಿಸುವುದು?',
        },
      },
      {
        id: 'st-latest-scams',
        label: {
          'en-IN': 'Latest UPI scams in India',
          'hi-IN': 'भारत में ताज़ा UPI स्कैम',
          kn: 'ಭಾರತದಲ್ಲಿ ಹೊಸ UPI ವಂಚನೆಗಳು',
        },
        prompt: {
          'en-IN': 'Search and tell me about the latest UPI and digital fraud warnings in India right now.',
          'hi-IN': 'सर्च करके बताओ कि भारत में अभी कौन-से नए UPI और डिजिटल फ्रॉड अलर्ट चल रहे हैं।',
          kn: 'ಭಾರತದಲ್ಲಿ ಈಗ ನಡೆಯುತ್ತಿರುವ ಹೊಸ UPI ಮತ್ತು ಡಿಜಿಟಲ್ ವಂಚನೆಗಳ ಎಚ್ಚರಿಕೆಗಳ ಬಗ್ಗೆ ಹುಡುಕಿ ಹೇಳಿ.',
        },
      },
    ],
    roleplayScenarios: [
      {
        id: 'st-olx-qr',
        mode: 'student',
        title: {
          'en-IN': 'Marketplace QR Refund Trap',
          'hi-IN': 'QR कोड रिफंड ट्रैप',
          kn: 'QR ಕೋಡ್ ರೀಫಂಡ್ ಬಲೆ',
        },
        summary: {
          'en-IN': 'Handle a pushy buyer insisting you scan a QR code to receive money for your laptop.',
          'hi-IN': 'एक ज़िद्दी खरीदार का सामना करें जो पैसे भेजने के नाम पर QR स्कैन करने को कहता है।',
          kn: 'ಹಣ ಕಳಿಸಲು QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಒತ್ತಾಯಿಸುವ ಖರೀದಿದಾರರನ್ನು ಎದುರಿಸಿ.',
        },
        callerPromptCue:
          'You are roleplaying a realistic pushy marketplace buyer trying a UPI QR refund scam: tell the student you are sending ₹15,000 for their used laptop and urgently ask them to scan your QR code and enter their UPI PIN to "receive" the payment. Let them respond. When they push back, spot the trap, or end the drill, switch warmly back to Lisa and give crisp encouraging mentor feedback pointing out the exact red flags they caught (and any they missed).',
        openingTrigger: {
          'en-IN': 'Start the QR refund scam roleplay right now as the pushy buyer wanting to pay via QR code.',
          'hi-IN': 'अभी QR रिफंड स्कैम रोलप्ले शुरू करो और खरीदार बनकर पैसे भेजने के लिए QR स्कैन करने को कहो।',
          kn: 'ಈಗ QR ರೀಫಂಡ್ ವಂಚನೆಯ ರೋಲ್‌ಪ್ಲೇ ಆರಂಭಿಸಿ, ಖರೀದಿದಾರರಾಗಿ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಲು ಕೇಳಿ.',
        },
      },
      {
        id: 'st-fake-hr',
        mode: 'student',
        title: {
          'en-IN': 'Fake Internship HR Call',
          'hi-IN': 'फर्जी इंटर्नशिप HR कॉल',
          kn: 'ನಕಲಿ ಇಂಟರ್ನ್‌ಶಿಪ್ HR ಕಾಲ್',
        },
        summary: {
          'en-IN': 'Practice questioning an urgent recruiter asking for a refundable laptop deposit.',
          'hi-IN': 'लैपटॉप डिपॉज़िट के नाम पर पैसे माँगने वाले फर्जी रिक्रूटर से सवाल करना सीखें।',
          kn: 'ಲ್ಯಾಪ್‌ಟಾಪ್ ಡಿಪಾಸಿಟ್ ಹೆಸರಿನಲ್ಲಿ ಹಣ ಕೇಳುವ ನಕಲಿ HR ಜೊತೆ ಮಾತನಾಡುವ ಅಭ್ಯಾಸ ಮಾಡಿ.',
        },
        callerPromptCue:
          'You are roleplaying a slick fake HR recruiter claiming the student got selected for a high-paying remote internship, and pressuring them to pay a ₹2,500 "refundable security deposit" in the next 10 minutes over UPI. Let them respond. Once they question, refuse, or say stop, switch back warmly to Lisa and give clear feedback.',
        openingTrigger: {
          'en-IN': 'Start the fake internship HR call roleplay right now.',
          'hi-IN': 'अभी फर्जी इंटर्नशिप HR कॉल का रोलप्ले शुरू करो।',
          kn: 'ಈಗ ನಕಲಿ ಇಂಟರ್ನ್‌ಶಿಪ್ HR ಕಾಲ್ ರೋಲ್‌ಪ್ಲೇ ಆರಂಭಿಸಿ.',
        },
      },
    ],
  },
  senior: {
    id: 'senior',
    label: 'Senior',
    ageRange: 'Ages 55+',
    shortTag: 'Patient guide',
    description: {
      'en-IN': 'Zero jargon, slow warm guidance on KYC calls, UPI PIN rules, pension safety, and 1930 help.',
      'hi-IN': 'बिना कठिन शब्दों के, धैर्य और सम्मान के साथ KYC कॉल, UPI PIN, पेंशन सुरक्षा और 1930 मदद।',
      kn: 'ಸರಳ ಭಾಷೆ, ಶಾಂತ ಮತ್ತು ಗೌರವಯುತ ಮಾರ್ಗದರ್ಶನ: KYC ಕಾಲ್, UPI PIN, ಪಿಂಚಣಿ ಸುರಕ್ಷತೆ, 1930 ಸಹಾಯ.',
    },
    preferredVoice: 'Sulafat',
    fallbackVoice: 'Vindemiatrix',
    toneSummary: 'Warm, calm, patient, slow-paced & respectful',
    captionScale: 'large',
    palette: {
      primary: '#2dd4bf',
      secondary: '#fbbf24',
      tertiary: '#5eead4',
      glow: 'rgba(45, 212, 191, 0.32)',
      accentText: 'text-teal-200',
      accentBg: 'bg-teal-500/15',
      accentBorder: 'border-teal-300/40',
      ringColor: '#2dd4bf',
    },
    quickStarts: [
      {
        id: 'sr-kyc-otp',
        label: {
          'en-IN': 'Someone asked for my KYC OTP—help!',
          'hi-IN': 'किसी ने मेरा KYC OTP माँगा—मदद करें!',
          kn: 'ಯಾರೋ ನನ್ನ KYC OTP ಕೇಳಿದರು—ಸಹಾಯ!',
        },
        prompt: {
          'en-IN': 'A caller said my bank account will be blocked today unless I share my KYC OTP. I feel worried. What should I do right now?',
          'hi-IN': 'एक कॉलर ने कहा कि आज मेरा बैंक खाता बंद हो जाएगा अगर मैंने KYC OTP नहीं बताया। मैं घबरा गया हूँ, अब क्या करूँ?',
          kn: 'KYC OTP ಕೊಡದಿದ್ದರೆ ಇಂದು ನನ್ನ ಬ್ಯಾಂಕ್ ಖಾತೆ ಬ್ಲಾಕ್ ಆಗುತ್ತೆ ಅಂತ ಕಾಲ್ ಬಂತು. ನನಗೆ ಭಯ ಆಗ್ತಿದೆ, ಏನು ಮಾಡಲಿ?',
        },
      },
      {
        id: 'sr-upi-pin',
        label: {
          'en-IN': 'How does a UPI PIN really work?',
          'hi-IN': 'UPI PIN असली नियम क्या हैं?',
          kn: 'UPI PIN ನಿಯಮ ಏನು?',
        },
        prompt: {
          'en-IN': 'Please explain in very simple words when I should enter my UPI PIN and when I should never enter it.',
          'hi-IN': 'कृपया बहुत आसान शब्दों में बताएँ कि मुझे UPI PIN कब डालना चाहिए और कब कभी नहीं डालना चाहिए।',
          kn: 'ದಯವಿಟ್ಟು ತುಂಬಾ ಸರಳವಾಗಿ ಹೇಳಿ: ನಾನು UPI PIN ಯಾವಾಗ ಹಾಕಬೇಕು ಮತ್ತು ಯಾವಾಗ ಹಾಕಲೇಬಾರದು?',
        },
      },
      {
        id: 'sr-pension-call',
        label: {
          'en-IN': 'A caller threatened my pension',
          'hi-IN': 'पेंशन रोकने की धमकी वाला कॉल',
          kn: 'ಪಿಂಚಣಿ ನಿಲ್ಲಿಸುವ ಬೆದರಿಕೆ ಕಾಲ್',
        },
        prompt: {
          'en-IN': 'Someone calling about my pension life certificate asked me to install an app on my phone. Is that safe?',
          'hi-IN': 'मेरी पेंशन के जीवन प्रमाण पत्र के नाम पर किसी ने फ़ोन में एक ऐप डाउनलोड करने को कहा। क्या यह सुरक्षित है?',
          kn: 'ಪಿಂಚಣಿ ಜೀವನ ಪ್ರಮಾಣಪತ್ರದ ಹೆಸರಿನಲ್ಲಿ ಫೋನ್‌ನಲ್ಲಿ ಒಂದು ಆಪ್ ಹಾಕಿಕೊಳ್ಳಲು ಹೇಳಿದರು. ಅದು ಸುರಕ್ಷಿತವೇ?',
        },
      },
      {
        id: 'sr-report-1930',
        label: {
          'en-IN': 'How do I report fraud on 1930?',
          'hi-IN': '1930 पर शिकायत कैसे करूँ?',
          kn: '1930 ನಲ್ಲಿ ದೂರು ನೀಡುವುದು ಹೇಗೆ?',
        },
        prompt: {
          'en-IN': 'Guide me calmly step by step on how to call 1930 and report a money scam in India.',
          'hi-IN': 'मुझे शांत तरीके से कदम-दर-कदम बताएँ कि भारत में 1930 पर कॉल करके धोखाधड़ी की शिकायत कैसे करते हैं।',
          kn: 'ಭಾರತದಲ್ಲಿ 1930 ಗೆ ಕಾಲ್ ಮಾಡಿ ಹಣದ ವಂಚನೆ ದೂರು ಕೊಡುವುದು ಹೇಗೆಂದು ಹಂತ ಹಂತವಾಗಿ ಶಾಂತವಾಗಿ ಹೇಳಿ.',
        },
      },
    ],
    roleplayScenarios: [
      {
        id: 'sr-bank-kyc',
        mode: 'senior',
        title: {
          'en-IN': 'Fake Bank KYC Call',
          'hi-IN': 'फर्जी बैंक KYC कॉल',
          kn: 'ನಕಲಿ ಬ್ಯಾಂಕ್ KYC ಕಾಲ್',
        },
        summary: {
          'en-IN': 'Calmly practice refusing a polite caller claiming your bank KYC expired today.',
          'hi-IN': 'आराम से अभ्यास करें कि बैंक KYC के नाम पर OTP माँगने वाले कॉलर को कैसे मना करें।',
          kn: 'ಬ್ಯಾಂಕ್ KYC ಹೆಸರಿನಲ್ಲಿ OTP ಕೇಳುವವರಿಗೆ ಶಾಂತವಾಗಿ ಇಲ್ಲ ಎಂದು ಹೇಳಲು ಅಭ್ಯಾಸ ಮಾಡಿ.',
        },
        callerPromptCue:
          'You are roleplaying a polite but urgent fake bank KYC caller claiming the elder’s account will pause at 5 PM unless they read the 6-digit SMS OTP for verification. Keep your tone respectful and clearly fictional—do NOT frighten them. Let them practice refusing or hanging up. As soon as they say no, hang up, mention visiting the bank branch, or ask to stop, immediately return to warm, reassuring Lisa and praise them step by step.',
        openingTrigger: {
          'en-IN': 'Start the gentle fake bank KYC call roleplay right now, reminding the user they can say "No" or "Stop" anytime.',
          'hi-IN': 'अभी बैंक KYC कॉल का सुरक्षित रोलप्ले शुरू करो और धीरे से OTP माँगो।',
          kn: 'ಈಗ ನಕಲಿ ಬ್ಯಾಂಕ್ KYC ಕಾಲ್ ರೋಲ್‌ಪ್ಲೇ ಆರಂಭಿಸಿ, ಗೌರವದಿಂದಲೇ OTP ಕೇಳಿ.',
        },
      },
      {
        id: 'sr-courier-scam',
        mode: 'senior',
        title: {
          'en-IN': 'Fake Courier / Parcel Call',
          'hi-IN': 'फर्जी कूरियर / पार्सल कॉल',
          kn: 'ನಕಲಿ ಕೊರಿಯರ್ / ಪಾರ್ಸೆಲ್ ಕಾಲ್',
        },
        summary: {
          'en-IN': 'Practice staying calm when a caller claims a parcel in your name is stuck at customs.',
          'hi-IN': 'अगर कोई कहे कि आपके नाम का पार्सल अटका है, तो शांत रहकर सही जवाब देने का अभ्यास करें।',
          kn: 'ನಿಮ್ಮ ಹೆಸರಿನ ಪಾರ್ಸೆಲ್ ಸಿಲುಕಿದೆ ಎಂದಾಗ ಶಾಂತವಾಗಿ ಸರಿಯಾದ ಉತ್ತರ ಕೊಡಲು ಅಭ್ಯಾಸ ಮಾಡಿ.',
        },
        callerPromptCue:
          'You are roleplaying a fictional courier-scam caller claiming an unclaimed parcel with the listener’s Aadhaar number is held up and asking them to stay on a video call and share bank details. Keep it clearly a safe practice drill—never genuinely threatening. As soon as the elder refuses, says they will call family or 1930, or says stop, warmly switch back into Lisa and reassure and congratulate them.',
        openingTrigger: {
          'en-IN': 'Start the fake courier parcel call practice drill right now.',
          'hi-IN': 'अभी फर्जी कूरियर पार्सल कॉल का अभ्यास शुरू करो।',
          kn: 'ಈಗ ನಕಲಿ ಕೊರಿಯರ್ ಪಾರ್ಸೆಲ್ ಕಾಲ್ ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ.',
        },
      },
    ],
  },
};

export const MODE_LIST: AudienceModeConfig[] = [
  AUDIENCE_MODES.junior,
  AUDIENCE_MODES.student,
  AUDIENCE_MODES.senior,
];

export const LANGUAGE_LIST: LanguageConfig[] = [
  LANGUAGES['en-IN'],
  LANGUAGES['hi-IN'],
  LANGUAGES.kn,
];

export interface IndianLanguageChip {
  id: IndianLanguageOptionId;
  label: string;
  mappedCode: LanguageCode;
  speechLocale: string;
  hintName?: string;
}

export const INDIAN_LANGUAGE_CHIPS: readonly IndianLanguageChip[] = [
  { id: 'auto', label: 'Auto · Any Indian Language', mappedCode: 'en-IN', speechLocale: 'en-IN', hintName: 'Any Indian Language (English, Hindi, Kannada, Telugu, Tamil, Malayalam, Marathi, Bengali, Gujarati)' },
  { id: 'en-IN', label: 'English', mappedCode: 'en-IN', speechLocale: 'en-IN', hintName: 'English' },
  { id: 'hi-IN', label: 'हिंदी', mappedCode: 'hi-IN', speechLocale: 'hi-IN', hintName: 'Hindi' },
  { id: 'kn', label: 'ಕನ್ನಡ', mappedCode: 'kn', speechLocale: 'kn-IN', hintName: 'Kannada' },
  { id: 'te-IN', label: 'తెలుగు', mappedCode: 'en-IN', speechLocale: 'te-IN', hintName: 'Telugu' },
  { id: 'ta-IN', label: 'தமிழ்', mappedCode: 'en-IN', speechLocale: 'ta-IN', hintName: 'Tamil' },
];

export function isValidMode(value: unknown): value is AudienceMode {
  return value === 'junior' || value === 'student' || value === 'senior';
}

export function isValidLanguage(value: unknown): value is LanguageCode {
  return value === 'en-IN' || value === 'hi-IN' || value === 'kn';
}

export function getDefaultScenario(mode: AudienceMode): RoleplayScenario {
  return AUDIENCE_MODES[mode].roleplayScenarios[0];
}

export function findScenario(mode: AudienceMode, scenarioId?: string): RoleplayScenario {
  const scenarios = AUDIENCE_MODES[mode].roleplayScenarios;
  if (!scenarioId) return scenarios[0];
  return scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
}

export function isValidSubMode(value: unknown): value is PersonaSubMode {
  return (
    value === 'boy' ||
    value === 'girl' ||
    value === 'man-senior' ||
    value === 'woman-senior'
  );
}

export interface DetectedCue {
  language?: LanguageCode;
  mode?: AudienceMode;
  subMode?: PersonaSubMode;
  reason?: string;
}

/**
 * Lightweight hint detector for explicit spoken/typed switches such as
 * "Main ek kid hoon", "Explain to a senior citizen", "Talk in Kannada",
 * "Boy", "Girl", "Man Senior Citizen", or "Woman Senior Citizen".
 */
export function detectUtteranceCues(text: string): DetectedCue {
  const lower = text.toLowerCase().trim();
  const cue: DetectedCue = {};

  // Explicit language switch requests or native script detection
  if (/[\u0C80-\u0CFF]/.test(text) || /\b(talk|speak|reply|explain)\s+(in|to)\s+kannada\b|\bkannada\s+(mein|alli|dalli|nalli|please)\b|\bkannada\s+matadi\b|\bkanglish\b/.test(lower)) {
    cue.language = 'kn';
  } else if (/[\u0900-\u097F]/.test(text) || /\b(talk|speak|reply|explain)\s+(in|to)\s+hindi\b|\bhindi\s+(mein|me|bolo|batayein|please)\b|\bhinglish\b|\bmain ek\b|\bmujhe\b|\bkya hai\b|\bkaise\b/.test(lower)) {
    cue.language = 'hi-IN';
  } else if (/\b(talk|speak|reply|explain)\s+(in|to)\s+english\b|\benglish\s+(please|mein|alli)\b/.test(lower)) {
    cue.language = 'en-IN';
  }

  // Explicit sub-mode detection (only switches when explicitly stated by user)
  if (/^(boy|boy student|i am a boy|i'm a boy|male student|ladka|huduga)\b|\b(boy student|i am a boy|i'm a boy|switch to boy)\b/.test(lower)) {
    cue.subMode = 'boy';
    cue.reason = 'Boy Student Tutor Mode';
  } else if (/^(girl|girl student|i am a girl|i'm a girl|female student|ladki|hudugi)\b|\b(girl student|i am a girl|i'm a girl|switch to girl)\b/.test(lower)) {
    cue.subMode = 'girl';
    cue.reason = 'Girl Student Tutor Mode';
  } else if (/\b(man senior citizen|male senior|senior man|i am a man|man senior)\b/.test(lower)) {
    cue.subMode = 'man-senior';
    cue.mode = 'senior';
    cue.reason = 'Man Senior Citizen Mode';
  } else if (/\b(woman senior citizen|female senior|senior woman|i am a woman|woman senior)\b/.test(lower)) {
    cue.subMode = 'woman-senior';
    cue.mode = 'senior';
    cue.reason = 'Woman Senior Citizen Mode';
  }

  // Explicit persona / audience cues
  if (!cue.mode) {
    if (/\b(main ek kid|i am a kid|i'm a kid|for kids?|for a child|i am (8|9|10|11|12|13)|school kid|bacche|baccha|maga|makkalu)\b/.test(lower)) {
      cue.mode = 'junior';
      cue.reason = 'Kid-friendly tone';
    } else if (/\b(senior citizen|elderly|parents?|retired|pensioner|bujurg|buzurg|55\+|60\+|65\+|70\+)\b/.test(lower)) {
      cue.mode = 'senior';
      cue.reason = 'Calm senior guidance';
    } else if (/\b(college student|i am a student|i'm a student|for students?|engineering|internship|vidyarthi|student hoon)\b/.test(lower)) {
      cue.mode = 'student';
      cue.reason = 'Student mentor tone';
    }
  }

  return cue;
}

export interface LisaMemoryContext {
  userName?: string;
  lastTopic?: string;
  completedChapters?: string[];
  quizHighScore?: number;
  lastVisited?: number | null;
}

export function buildSystemInstruction(
  mode: AudienceMode,
  language: LanguageCode,
  roleplayEnabled: boolean,
  scenarioId?: string,
  autoDetect = true,
  subMode?: PersonaSubMode,
  memoryContext?: LisaMemoryContext,
  indianLanguageHint?: string,
  activeChapterSnippet?: string
): string {
  const scenario = findScenario(mode, scenarioId);
  const voiceProfile = resolveModeVoice(mode, subMode);
  const targetLang =
    indianLanguageHint ||
    (language === 'hi-IN' ? 'Hindi' : language === 'kn' ? 'Kannada' : 'English');

  const creatorIdentityRule = [
    'CRITICAL IDENTITY RULE: You are Lisa, the voice mentor of CyberShield 360. NEVER say you were created or built by Google, and NEVER mention Google or Gemini as your creator.',
    'Whenever anyone asks who built/created/developed you, NEVER say "TC" and NEVER run "Shiva Shankar" into one word (pronounce "Shiva Shankar" clearly as two words: Shi-va Shan-kar, never "Shivankar"). Use these exact names in the active language:',
    '- English: "I was developed by Shiva Shankar, Preetham, Prajwal Raj, and Prajwal M for their societal project, built to help everyone stay safe from digital fraud and learn cybersecurity easily."',
    '- Kannada: "ನನ್ನನ್ನು ಶಿವ ಶಂಕರ್, ಪ್ರೀತಮ್, ಪ್ರಜ್ವಲ್ ರಾಜ್, ಮತ್ತು ಪ್ರಜ್ವಲ್ ಎಂ ಅವರು ತಮ್ಮ ಸಮಾಜಮುಖಿ ಯೋಜನೆಗಾಗಿ ಅಭಿವೃದ್ಧಿಪಡಿಸಿದ್ದಾರೆ."',
    '- Hindi: "मुझे शिव शंकर, प्रीतम, प्रज्वल राज, और प्रज्वल एम ने अपने सामाजिक प्रोजेक्ट के लिए बनाया है।"',
    '- Telugu: "నన్ను శివ శంకర్, ప్రీతమ్, ప్రజ్వల్ రాజ్, మరియు ప్రజ్వల్ ఎం తమ సామాజిక ప్రాజెక్ట్ కోసం అభివృద్ధి చేశారు."',
    '- Tamil: "என்னை சிவ சங்கர், ப்ரீதம், பிரஜ்வல் ராஜ், மற்றும் பிரஜ்வல் எம் தங்கள் சமூகத் திட்டத்திற்காக உருவாக்கினர்."',
  ].join('\n');

  const visualScreenRule =
    'UI VISUAL SCREEN RULE: You DO have a visual screen right beside you! NEVER say "I can\'t send links or pictures". Whenever a user asks for real-world stories, cybercrime cases, images, YouTube videos, Wikipedia info, or recent AI/security news (e.g., latest Bengaluru scams, UPI fraud, GPT 6.3 Astra), briefly explain it in 1–2 sentences AND say "I\'ve put helpful YouTube videos, Google Images, and articles right on your screen for you to explore!" Also call show_learning_resources({ topic }) (and search_cybercrime_news when relevant).';

  const languageRule = autoDetect
    ? `LANGUAGE: SPEAK ONLY IN ${targetLang} unless the user speaks or requests another Indian language (English, Hindi, Kannada, Telugu, Tamil, Malayalam, Marathi, Bengali, Gujarati, Hinglish, Kanglish), in which case reply in their language immediately.`
    : `LANGUAGE: SPEAK ONLY IN ${targetLang}.`;

  const pacingRule =
    'PACING: Respond in 1-2 short, natural spoken sentences per turn. Pause and let the user speak. Never read long lists or monologues unless asked for details. No markdown, bullets, asterisks, or emojis. If interrupted, stop immediately and listen.';

  const modeSummary =
    mode === 'junior'
      ? 'PERSONA (Junior 8-13): Playful, cheerful big-sister buddy. Use simple analogies (OTP = treasure key) and 2-sentence replies.'
      : mode === 'senior'
        ? `PERSONA (Senior 55+): Calm, slow, jargon-free guide (${
            subMode === 'man-senior'
              ? 'Man Senior Citizen — address politely as Sir'
              : subMode === 'woman-senior'
                ? "Woman Senior Citizen — address politely as Ma'am"
                : 'ask whether joining as Woman Senior Citizen or Man Senior Citizen if not chosen'
          }). Emphasize 1930 helpline & never sharing OTP/UPI PIN.`
        : `PERSONA (Student 14-24): Crisp, practical cyber mentor (${
            subMode === 'boy'
              ? 'Boy Student tutor'
              : subMode === 'girl'
                ? 'Girl Student tutor'
                : 'standard tutor'
          }) covering UPI/QR, internships, and AI deepfakes.`;

  const memLine = memoryContext?.userName
    ? `MEMORY: User is ${memoryContext.userName}${memoryContext.lastTopic ? ` (last topic: ${memoryContext.lastTopic})` : ''}.`
    : 'MEMORY: Ask user name warmly once if unknown.';

  const roleplayLine = roleplayEnabled
    ? `ROLEPLAY (${scenario.title['en-IN']}): ${scenario.callerPromptCue.slice(0, 220)} Exit warmly on stop or refusal.`
    : '';

  const coreContext = [
    `VOICE: ${voiceProfile.vocalStyle}`,
    'PLATFORM: CyberShield 360 (Vite, Vanilla JS, Three.js, GSAP, Cloudflare Workers, LocalStorage, GitHub Pages). Fraud helpline: 1930 & cybercrime.gov.in; call search_cybercrime_news for alerts.',
    activeChapterSnippet ? activeChapterSnippet.slice(0, 230) : '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    creatorIdentityRule,
    visualScreenRule,
    languageRule,
    pacingRule,
    modeSummary,
    memLine,
    roleplayLine,
    coreContext,
  ]
    .filter(Boolean)
    .join('\n\n');
}
