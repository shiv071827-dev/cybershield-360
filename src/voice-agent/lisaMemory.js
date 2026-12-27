/**
 * CyberShield 360 — Lisa Persistent User Memory & Progress Store (LocalStorage)
 * Zero-cost client-side persistence for returning greetings, topic continuity,
 * quiz high scores, and completed chapter context.
 */

const LISA_MEMORY_STORAGE_KEY = 'cybershield360_lisa_memory_v1';

const DEFAULT_MEMORY = {
  userName: '',
  lastMode: null,
  lastSubMode: null,
  completedChapters: [],
  quizHighScore: 0,
  lastVisited: null,
  lastTopic: '',
};

const NAME_BLOCKLIST = new Set([
  'not',
  'no',
  'yes',
  'ok',
  'okay',
  'hi',
  'hello',
  'hey',
  'a',
  'an',
  'the',
  'nothing',
  'none',
  'nobody',
  'someone',
  'everyone',
  'anything',
  'something',
  'actually',
  'just',
  'only',
  'really',
  'very',
  'still',
  'already',
  'never',
  'sure',
  'lisa',
  'student',
  'kid',
  'child',
  'senior',
  'man',
  'woman',
  'boy',
  'girl',
  'citizen',
  'safe',
  'scammed',
  'fine',
  'good',
  'great',
  'well',
  'bad',
  'ready',
  'here',
  'there',
  'back',
  'sorry',
  'done',
  'finished',
  'confused',
  'worried',
  'scared',
  'indian',
  'from',
  'asking',
  'testing',
  'calling',
  'cyber',
  'cybershield',
  'teacher',
  'mentor',
  'friend',
  'buddy',
  'sir',
  'madam',
  'maam',
  'hoon',
  'hu',
  'hai',
  'kya',
  'nahi',
  'illa',
  'alla',
  'wrong',
  'instead',
  'correction',
  'change',
  'name',
]);

export function sanitizeLisaName(rawName) {
  if (!rawName || typeof rawName !== 'string') return '';
  const cleaned = rawName
    .trim()
    .replace(/^[.,!?:;"'`]+|[.,!?:;"'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 40);
  if (cleaned.length < 2) return '';
  const firstWord = cleaned.split(' ')[0].toLowerCase();
  if (NAME_BLOCKLIST.has(cleaned.toLowerCase()) || NAME_BLOCKLIST.has(firstWord)) {
    return '';
  }
  if (!/^[A-Za-z\u0900-\u097F\u0C80-\u0CFF\u0B80-\u0BFF\u0C00-\u0C7F]/.test(cleaned)) {
    return '';
  }
  if (/^[a-z]/.test(cleaned)) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return cleaned;
}

function hasLocalStorage() {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadLisaMemory() {
  if (!hasLocalStorage()) {
    return { ...DEFAULT_MEMORY };
  }
  try {
    const raw = window.localStorage.getItem(LISA_MEMORY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MEMORY };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_MEMORY };
    const rawName = typeof parsed.userName === 'string' ? parsed.userName : '';
    const safeName = sanitizeLisaName(rawName);
    const cleaned = {
      userName: safeName,
      lastMode:
        parsed.lastMode === 'junior' || parsed.lastMode === 'student' || parsed.lastMode === 'senior'
          ? parsed.lastMode
          : null,
      lastSubMode: typeof parsed.lastSubMode === 'string' ? parsed.lastSubMode : null,
      completedChapters: Array.isArray(parsed.completedChapters)
        ? parsed.completedChapters.filter((item) => typeof item === 'string').slice(0, 16)
        : [],
      quizHighScore:
        typeof parsed.quizHighScore === 'number' && Number.isFinite(parsed.quizHighScore)
          ? Math.max(0, Math.min(3, Math.round(parsed.quizHighScore)))
          : 0,
      lastVisited:
        typeof parsed.lastVisited === 'number' && Number.isFinite(parsed.lastVisited)
          ? parsed.lastVisited
          : null,
      lastTopic: typeof parsed.lastTopic === 'string' ? parsed.lastTopic.trim().slice(0, 80) : '',
    };
    if (rawName && rawName.trim() !== safeName) {
      window.localStorage.setItem(LISA_MEMORY_STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return { ...DEFAULT_MEMORY };
  }
}

export function saveLisaMemory(patch) {
  const current = loadLisaMemory();
  const requestedName = patch && Object.prototype.hasOwnProperty.call(patch, 'userName')
    ? sanitizeLisaName(String(patch.userName ?? ''))
    : current.userName;
  const next = {
    ...current,
    ...patch,
    userName: requestedName,
    completedChapters: Array.isArray(patch?.completedChapters)
      ? Array.from(new Set(patch.completedChapters.filter((c) => typeof c === 'string'))).slice(0, 16)
      : current.completedChapters,
    quizHighScore:
      typeof patch?.quizHighScore === 'number'
        ? Math.max(current.quizHighScore, Math.min(3, Math.round(patch.quizHighScore)))
        : current.quizHighScore,
    lastVisited: patch?.lastVisited ?? Date.now(),
  };

  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(LISA_MEMORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota/private mode errors cleanly
    }
  }
  return next;
}

export function resetLisaMemory() {
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(LISA_MEMORY_STORAGE_KEY);
    } catch {
      // Ignore
    }
    try {
      window.dispatchEvent(new CustomEvent('cs:lisa-memory-reset'));
    } catch {
      // Ignore
    }
  }
  return { ...DEFAULT_MEMORY };
}

/**
 * Extracts a spoken/typed first name from phrases and voice corrections like:
 * - "My name is Ramesh" / "I am Priya" / "Call me Kiran"
 * - "No, my name is not Ramesh, my name is Akhil" / "Actually I'm Akhil"
 * - "Mera naam Amit hai" / "Nanna hesaru Lakshmi"
 */
export function extractNameFromUtterance(text) {
  if (!text || typeof text !== 'string') return '';
  const clean = text.replace(/[’‘]/g, "'").trim();

  const candidatePatterns = [
    // Explicit corrections take precedence and scan globally so the latest corrected name wins
    /\b(?:no[,\s]+|actually[,\s]+|sorry[,\s]+|instead[,\s]+|correction[:, ]+)?(?:not\s+[A-Za-z\u0900-\u097F\u0C80-\u0CFF.'-]+[,\s]+)?(?:my name is|i am|i'm|it's|it is|call me|change my name to)\s+(?!not\b|no\b|never\b|nahi\b|alla\b)([A-Za-z\u0900-\u097F\u0C80-\u0CFF][A-Za-z\u0900-\u097F\u0C80-\u0CFF.'-]{1,24})\b/gi,
    /\b(?:actually|sorry|no)[,\s]+(?:it's|it is|i'm|i am)\s+(?!not\b|no\b|never\b)([A-Za-z][A-Za-z.'-]{1,24})\b/gi,
    /\b(?:my name is|i am|i'm|this is|call me)\s+(?!not\b|no\b|never\b)([A-Za-z][A-Za-z.'-]{1,24})\b/gi,
    /\b(?:mera naam|mera name)\s+(?!nahi\b|not\b)([A-Za-z\u0900-\u097F]{2,24})(?:\s+(?:hai|he))?\b/gi,
    /\b(?:nanna hesaru)\s+(?!alla\b|not\b)([A-Za-z\u0C80-\u0CFF]{2,24})(?:\s+(?:ant|endu))?\b/gi,
    /(?:मेरा नाम|मैं)\s+([\u0900-\u097FA-Za-z]{2,24})\s*(?:हूँ|है)?/gi,
    /(?:ನನ್ನ ಹೆಸರು)\s+([\u0C80-\u0CFFA-Za-z]{2,24})/gi,
  ];

  // Collect all valid candidates in order of appearance; the last valid candidate
  // wins so "No, my name is not Ramesh, my name is Akhil" yields "Akhil".
  let resolved = '';
  for (const re of candidatePatterns) {
    for (const match of clean.matchAll(re)) {
      if (match && match[1]) {
        const candidate = sanitizeLisaName(match[1]);
        if (candidate) {
          resolved = candidate;
        }
      }
    }
    if (resolved) return resolved;
  }
  return '';
}

export function buildPersonalGreeting({ memory, mode, language }) {
  const name = memory?.userName?.trim() || '';
  const isReturning = Boolean(memory?.lastVisited && (name || memory?.lastTopic || memory?.completedChapters?.length));
  const topic = memory?.lastTopic?.trim() || '';

  if (language === 'kn') {
    if (isReturning && name) {
      return topic
        ? `ಮರಳಿ ಸ್ವಾಗತ, ${name}! ${topic} ಮುಂದುವರಿಸೋಣವಾ?`
        : `ಮರಳಿ ಸ್ವಾಗತ, ${name}! ಇಂದು ಏನು ಕಲಿಯೋಣ?`;
    }
    if (mode === 'senior') {
      return 'ನಮಸ್ಕಾರ! ನಾನು CyberShield 360 ನಿಂದ Lisa. ನೀವು ಇಂದು ಮಹಿಳಾ ಹಿರಿಯ ನಾಗರಿಕರು (Woman Senior Citizen) ಅಥವಾ ಪುರುಷ ಹಿರಿಯ ನಾಗರಿಕರು (Man Senior Citizen) ಆಗಿ ಸೇರುತ್ತಿದ್ದೀರಾ?';
    }
    if (mode === 'junior') {
      return 'ಹಾಯ್! ನಾನು Lisa, ನಿನ್ನ CyberShield ಗೆಳತಿ! ನಿನ್ನ ಹೆಸರೇನು?';
    }
    return 'ನಮಸ್ಕಾರ! ನಾನು Lisa, ನಿಮ್ಮ CyberShield ಮೆಂಟರ್. ನಿಮ್ಮ ಹೆಸರೇನು?';
  }

  if (language === 'hi-IN') {
    if (isReturning && name) {
      return topic
        ? `वापस स्वागत है, ${name}! क्या हम ${topic} आगे बढ़ाएँ?`
        : `वापस स्वागत है, ${name}! आज क्या सीखना चाहेंगे?`;
    }
    if (mode === 'senior') {
      return 'नमस्कार जी! मैं CyberShield 360 से Lisa बोल रही हूँ। क्या आप आज महिला वरिष्ठ नागरिक (Woman Senior Citizen) या पुरुष वरिष्ठ नागरिक (Man Senior Citizen) के रूप में जुड़ रहे हैं?';
    }
    if (mode === 'junior') {
      return 'हाय! मैं Lisa हूँ, आपकी CyberShield दोस्त! आपका नाम क्या है?';
    }
    return 'नमस्ते! मैं Lisa हूँ, आपकी CyberShield मेंटर। आपका नाम क्या है?';
  }

  if (isReturning && name) {
    return topic
      ? `Welcome back, ${name}! Want to continue ${topic} today?`
      : `Welcome back, ${name}! What would you like to check today?`;
  }

  if (mode === 'senior') {
    return 'Namaskara! I am Lisa from CyberShield 360. Are you joining as a Woman Senior Citizen or a Man Senior Citizen today?';
  }
  if (mode === 'junior') {
    return "Hi! I'm Lisa, your CyberShield buddy! What's your name?";
  }
  return "Hi! I'm Lisa, your CyberShield mentor. What's your name?";
}
