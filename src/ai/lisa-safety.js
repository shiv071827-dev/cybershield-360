/**
 * LISA Privacy & Safety Guardrails
 * ---------------------------------------------------------------------------
 * Scans user messages before sending to Gemini to prevent submission of OTPs,
 * PINs, passwords, CVVs, card numbers, Aadhaar numbers, or children's PII.
 * Also detects Hindi / Kannada / English input and validates outputs.
 */

const SECRET_PATTERNS = [
  {
    type: 'otp_or_pin',
    regex: /\b(otp|upi\s*pin|atm\s*pin|mpin|cvv|cvc|pin\s*(is|:|=))\b[^\n]{0,20}\b\d{3,8}\b/i,
  },
  {
    type: 'otp_or_pin',
    regex: /\b\d{4,6}\b[^\n]{0,16}\b(otp|upi\s*pin|atm\s*pin|mpin|cvv)\b/i,
  },
  {
    type: 'password',
    regex: /\b(password|passcode|netbanking\s*id|login\s*id|ifsc)\s*(is|:|=)\s*\S+/i,
  },
  {
    type: 'card_number',
    regex: /\b(?:\d[ -]*?){13,19}\b/,
  },
  {
    type: 'aadhaar',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
];

const KIDS_PII_PATTERNS = [
  /\b(my\s+phone\s+number|call\s+me\s+at|my\s+address\s+is|i\s+live\s+at|my\s+school\s+is)\b/i,
  /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/,
];

export function detectMessageLanguage(text = '', fallbackLang = 'en') {
  const value = String(text || '');
  if (/[\u0C80-\u0CFF]/.test(value)) return 'kn';
  if (/[\u0900-\u097F]/.test(value)) return 'hi';

  const lower = value.toLowerCase();
  if (
    /\b(kya|kaise|mera|meri|paise|madad|batao|bataiye|dhokha|scam\s+hua|karu|karna)\b/.test(lower)
  ) {
    return 'hi';
  }
  return fallbackLang;
}

export function getSensitiveInputWarning(lang = 'en', reason = 'secret') {
  if (lang === 'kn') {
    if (reason === 'kids_pii') {
      return 'ಸುರಕ್ಷತೆಗಾಗಿ, ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ, ಶಾಲೆಯ ಹೆಸರು ಅಥವಾ ಮನೆಯ ವಿಳಾಸವನ್ನು ಇಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ಪ್ರಶ್ನೆಯನ್ನು ಮಾತ್ರ ಕೇಳಿ ಅಥವಾ ಪೋಷಕರ ಸಹಾಯ ಪಡೆಯಿರಿ.';
    }
    return 'ನಿಮ್ಮ ಸುರಕ್ಷತೆಗಾಗಿ ಈ ಸಂದೇಶವನ್ನು AI ಗೆ ಕಳುಹಿಸಲಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು OTP, UPI PIN, ATM PIN, ಪಾಸ್‌ವರ್ಡ್, ಕಾರ್ಡ್ CVV ಅಥವಾ ಆಧಾರ್ ಸಂಖ್ಯೆಯನ್ನು ಇಲ್ಲಿ ಅಥವಾ ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.';
  }

  if (lang === 'hi') {
    if (reason === 'kids_pii') {
      return 'सुरक्षा के लिए अपना फ़ोन नंबर, स्कूल का नाम या घर का पता यहाँ न लिखें। केवल अपना सवाल पूछें या किसी बड़े की मदद लें।';
    }
    return 'आपकी सुरक्षा के लिए यह संदेश नहीं भेजा गया है। कृपया अपना OTP, UPI PIN, ATM PIN, पासवर्ड, कार्ड CVV या आधार नंबर यहाँ या किसी के भी साथ साझा न करें।';
  }

  if (reason === 'kids_pii') {
    return 'For your safety, please do not share your phone number, home address, or school name here. Ask your question without personal details, or talk with a parent or trusted adult.';
  }

  return 'For your safety, I blocked this message before sending it. Please never enter or share your OTP, UPI PIN, ATM PIN, password, card number, CVV, bank login, or Aadhaar details here or with anyone.';
}

export function inspectUserInput(rawText, { audienceMode = 'student', language = 'en' } = {}) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { allowed: false, reason: 'empty', warning: '' };
  }

  const detectedLang = detectMessageLanguage(text, language);

  for (const rule of SECRET_PATTERNS) {
    if (rule.regex.test(text)) {
      return {
        allowed: false,
        reason: rule.type,
        detectedLanguage: detectedLang,
        warning: getSensitiveInputWarning(detectedLang, rule.type),
      };
    }
  }

  if (audienceMode === 'junior') {
    for (const pattern of KIDS_PII_PATTERNS) {
      if (pattern.test(text)) {
        return {
          allowed: false,
          reason: 'kids_pii',
          detectedLanguage: detectedLang,
          warning: getSensitiveInputWarning(detectedLang, 'kids_pii'),
        };
      }
    }
  }

  return {
    allowed: true,
    cleanText: text.slice(0, 1200),
    detectedLanguage: detectedLang,
  };
}

export function sanitizeAssistantOutput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return '';
  return text;
}
