import { CHAPTERS, SAFETY_GUIDE_CONTENT } from '../data/chapters.js';
import { CHAPTERS_KN, SAFETY_GUIDE_CONTENT_KN } from '../data/chapters-kn.js';
import { SCAM_SCENARIOS } from '../data/scam-scenarios.js';

/**
 * CYBERSHIELD 360 Curriculum Knowledge Grounding & Multi-Turn Context Resolver
 * ---------------------------------------------------------------------------
 * Indexes the 8 existing chapters, Scam Lab cues, and reviewed public Indian
 * sources (I4C / 1930 / cybercrime.gov.in, Sanchar Saathi, RBI, NPCI, CERT-In).
 * Resolves follow-up coreference ("Explain that again", "What did you mean by
 * the second point?", "Give me an example", "Continue", "How is this different?",
 * "What should I do now?") using active session topic & prior turn state.
 */

const TOPIC_WEIGHTS = {
  'chapter-phishing': [
    ['phishing', 4], ['phish', 4], ['bit.ly', 3], ['suspicious link', 4], ['link', 2],
    ['url', 2], ['domain', 3], ['sms', 1], ['email', 1], ['kyc', 1], ['login', 1],
    ['website', 1], ['click', 1], ['फ़िशिंग', 4], ['फ़िशिंग', 4], ['लिंक', 2], ['ಫಿಶಿಂಗ್', 4], ['ಲಿಂಕ್', 2],
  ],
  'chapter-upi': [
    ['upi', 4], ['qr', 4], ['collect', 3], ['refund', 2], ['cashback', 2], ['olx', 3],
    ['pin', 2], ['pay', 1], ['scan', 2], ['money', 1], ['गूगल पे', 3], ['यूपीआई', 4], ['क्यूआर', 4], ['ಯುಪಿಐ', 4], ['ಕ್ಯೂಆರ್', 4],
  ],
  'chapter-care': [
    ['customer care', 4], ['helpline', 3], ['toll free', 3], ['customer', 2], ['care', 1],
    ['support', 1], ['call center', 3], ['कस्टमर', 4], ['हेल्पलाइन', 3], ['ಸಹಾಯವಾಣಿ', 4],
  ],
  'chapter-job': [
    ['scholarship', 4], ['internship', 4], ['registration fee', 4], ['job', 3], ['offer', 2],
    ['stipend', 3], ['fee', 1], ['salary', 2], ['deposit', 1], ['नौकरी', 4], ['छात्रवृत्ति', 4], ['इंटर्नशिप', 4], ['ಉದ್ಯೋಗ', 4], ['ವಿದ್ಯಾರ್ಥಿವೇತನ', 4],
  ],
  'chapter-otp': [
    ['anydesk', 5], ['quicksupport', 5], ['teamviewer', 5], ['remote access', 5], ['screen sharing', 5],
    ['otp', 4], ['sim swap', 4], ['ussd', 4], ['apk', 3], ['remote', 3], ['screen', 2],
    ['aadhaar', 2], ['sim', 2], ['password', 2], ['ओटीपी', 4], ['रिमोट', 4], ['ಒಟಿಪಿ', 4], ['ರಿಮೋಟ್', 4],
  ],
  'chapter-impersonation': [
    ['impersonat', 4], ['fake account', 4], ['whatsapp', 2], ['instagram', 2], ['boss', 3],
    ['friend', 2], ['relative', 2], ['photo', 2], ['नकली', 2], ['दोस्त', 2], ['ಸೋಗು', 4], ['ಸ್ನೇಹಿತ', 2],
  ],
  'chapter-investment': [
    ['investment', 4], ['invest', 3], ['vip task', 5], ['loan app', 4], ['sebi', 4], ['rbi', 2],
    ['stock', 3], ['trading', 3], ['double', 3], ['task', 2], ['profit', 2], ['निवेश', 4], ['टास्क', 3], ['ಹೂಡಿಕೆ', 4],
  ],
  'chapter-ai': [
    ['digital arrest', 5], ['deepfake', 5], ['voice clone', 5], ['ai voice', 4], ['cbi', 4],
    ['customs', 3], ['police', 3], ['arrest', 4], ['clone', 3], ['ai', 2], ['डीपफेक', 5], ['डिजिटल अरेस्ट', 5], ['ಡೀಪ್‌ಫೇಕ್', 5], ['ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್', 5],
  ],
};

const CHAPTER_SOURCES = {
  'chapter-phishing': [
    'I4C National Cyber Crime Portal (cybercrime.gov.in)',
    'CERT-In Citizen Advisories (cert-in.org.in)',
    'Sanchar Saathi Chakshu (sancharsaathi.gov.in)',
  ],
  'chapter-upi': [
    'NPCI UPI Safety Guidelines (npci.org.in)',
    'RBI "RBI Kehta Hai" / Sachet (sachet.rbi.org.in)',
    'I4C Cyber Fraud Helpline 1930 & cybercrime.gov.in',
  ],
  'chapter-care': [
    'RBI Customer Care Verification Guidance',
    'Sanchar Saathi Chakshu (sancharsaathi.gov.in)',
    'I4C Helpline 1930 & cybercrime.gov.in',
  ],
  'chapter-job': [
    'I4C Cyber Crime Awareness & cybercrime.gov.in',
    'National Scholarship Portal official verification (scholarships.gov.in)',
  ],
  'chapter-otp': [
    'RBI & NPCI Zero-OTP Sharing Rules',
    'Sanchar Saathi CEIR / Chakshu (sancharsaathi.gov.in)',
    'CERT-In Remote Access Advisory (cert-in.org.in)',
  ],
  'chapter-impersonation': [
    'I4C Social Media Safety & cybercrime.gov.in',
    'CERT-In Two-Factor Verification Guidance (cert-in.org.in)',
  ],
  'chapter-investment': [
    'RBI Sachet Registered Entity Check (sachet.rbi.org.in)',
    'SEBI Registered Intermediary Portal (sebi.gov.in)',
    'I4C Helpline 1930 & cybercrime.gov.in',
  ],
  'chapter-ai': [
    'I4C Digital Arrest & Deepfake Public Advisory (cybercrime.gov.in)',
    'Sanchar Saathi Chakshu (sancharsaathi.gov.in)',
    'CERT-In Synthetic Media Caution (cert-in.org.in)',
  ],
};

const COMPARISON_PAIRS = {
  'chapter-phishing': 'chapter-upi',
  'chapter-upi': 'chapter-otp',
  'chapter-care': 'chapter-otp',
  'chapter-job': 'chapter-investment',
  'chapter-otp': 'chapter-care',
  'chapter-impersonation': 'chapter-ai',
  'chapter-investment': 'chapter-job',
  'chapter-ai': 'chapter-impersonation',
};

function matchesKeyword(normalizedText, kw) {
  if (/^[a-z0-9.\s-]+$/i.test(kw) && kw.length <= 5) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(normalizedText);
  }
  return normalizedText.includes(kw);
}

const CHAPTERS_HI = {
  'chapter-phishing': {
    title: 'फ़िशिंग और संदिग्ध लिंक',
    safetyTip: 'संदेश भेजने वाले और वेबसाइट की अलग से पुष्टि किए बिना किसी भी अनजान लिंक पर क्लिक न करें।',
    modeNotes: {
      junior: 'मुफ़्त गेम कॉइन या इनाम वाले किसी भी लिंक पर क्लिक न करें—हमेशा माता-पिता या बड़ों से पूछें।',
      student: 'नकली डिलीवरी शुल्क, यूनिवर्सिटी नोटिस या छोटे bit.ly लिंक से सावधान रहें; हमेशा आधिकारिक ऐप खोलें।',
      senior: 'बैंक कभी SMS लिंक से खाता बंद होने की चेतावनी देकर लॉगिन नहीं मांगते। हमेशा खुद बैंक ऐप खोलें या शाखा में बात करें।',
    },
    protectionSteps: [
      'किसी भी लिंक पर टैप करने से पहले भेजने वाले का पूरा डोमेन ध्यान से जांचें।',
      'संदेश में आए लिंक के बजाय बैंक या सरकारी पोर्टल का आधिकारिक ऐप अलग से खोलें।',
      'संदिग्ध SMS या कॉल की सूचना तुरंत Sanchar Saathi (sancharsaathi.gov.in) पर दें।',
    ],
    example:
      'उदाहरण (फ़िशिंग — धोखाधड़ी): एक SMS कहता है "आपका KYC आज रात बंद हो जाएगा, तुरंत bit-kyc-update.xyz पर अपडेट करें"—यह आपका पासवर्ड व OTP चुराने का नकली पेज होता है।',
  },
  'chapter-upi': {
    title: 'UPI और QR कोड भुगतान धोखाधड़ी',
    safetyTip: 'पैसे प्राप्त करने के लिए कभी भी QR कोड स्कैन करने या UPI PIN डालने की ज़रूरत नहीं होती।',
    modeNotes: {
      junior: 'इनाम या गिफ़्ट पाने के नाम पर भुगतान स्क्रीन स्वीकार न करें और घर का UPI PIN कभी साझा न करें।',
      student: 'OLX या ऑनलाइन सामान बेचते समय पैसे पाने के लिए खरीदार का QR कोड कभी स्कैन न करें।',
      senior: 'UPI PIN डालने से पैसे हमेशा आपके खाते से कटते हैं—खाते में आते नहीं। किसी भी अनजान Collect अनुरोध को तुरंत अस्वीकार करें।',
    },
    protectionSteps: [
      'किसी भी अनचाहे UPI Collect अनुरोध को तुरंत अस्वीकार (Decline) करें।',
      'पैसे आए हैं या नहीं, यह स्क्रीनशॉट के बजाय अपने बैंक ऐप के स्टेटमेंट में जांचें।',
      'यदि गलती से पैसे कट जाएं, तो तुरंत 1930 पर कॉल करें और अपने बैंक को सूचित करें।',
    ],
    example:
      'उदाहरण (UPI / QR — धोखाधड़ी): OLX पर कोई खरीदार कहता है "₹5,000 पाने के लिए यह QR स्कैन करें और UPI PIN डालें"—PIN डालते ही पैसे आपके खाते से कट जाते हैं।',
  },
  'chapter-care': {
    title: 'नकली कस्टमर केयर और हेल्पलाइन',
    safetyTip: 'सही कस्टमर केयर कभी आपका OTP, PIN या फोन का रिमोट एक्सेस नहीं मांगता।',
    modeNotes: {
      junior: 'यदि किसी कॉल पर कोई पैसे या फोन सेटिंग बदलने को कहे, तो तुरंत किसी बड़े व्यक्ति को फोन दें।',
      student: 'वेब सर्च या सोशल मीडिया पर मिले टोल-फ़्री नंबरों पर भरोसा न करें—केवल ऐप के अंदर मौजूद सहायता विकल्प का उपयोग करें।',
      senior: 'गूगल सर्च में ऊपर दिखने वाले नंबर नकली हो सकते हैं। केवल अपने बैंक कार्ड के पीछे छपे आधिकारिक नंबर पर ही कॉल करें।',
    },
    protectionSteps: [
      'कस्टमर केयर का नंबर केवल अपने बैंक कार्ड या आधिकारिक वेबसाइट/ऐप से ही लें।',
      'यदि कोई कॉलर OTP, PIN या स्क्रीन-शेयरिंग ऐप मांगे, तो तुरंत कॉल काट दें।',
      'नकली हेल्पलाइन नंबर की रिपोर्ट sancharsaathi.gov.in या 1930 पर करें।',
    ],
    example:
      'उदाहरण (नकली कस्टमर केयर — धोखाधड़ी): सर्च में मिले नंबर पर कॉल करने पर ठग रिफंड के नाम पर ₹10 भेजने और AnyDesk इंस्टॉल करने को कहता है।',
  },
  'chapter-job': {
    title: 'नकली नौकरी, इंटर्नशिप और स्कॉलरशिप धोखाधड़ी',
    safetyTip: 'असली कंपनियां या सरकारी पोर्टल पंजीकरण शुल्क या सिक्योरिटी डिपॉज़िट निजी UPI खाते में नहीं मांगते।',
    modeNotes: {
      junior: 'बिना बड़े लोगों की जांच के किसी ऑनलाइन प्रतियोगिता या गेमिंग भर्ती के लिए पैसे या जानकारी न भेजें।',
      student: 'सीधे प्लेसमेंट सेल या कंपनी की आधिकारिक करियर वेबसाइट से ऑफर की जांच करें; रिफंडेबल रजिस्ट्रेशन फीस का वादा धोखा है।',
      senior: 'बच्चों या नाती-पोतों के लिए आई नौकरी या स्कॉलरशिप की सूचना हमेशा आधिकारिक सरकारी पोर्टल (scholarships.gov.in) पर ही जांचें।',
    },
    protectionSteps: [
      'नौकरी या इंटर्नशिप ऑफर को कंपनी के आधिकारिक डोमेन ईमेल और वेबसाइट से सत्यापित करें।',
      'सरकारी स्कॉलरशिप के लिए केवल scholarships.gov.in जैसे आधिकारिक पोर्टल देखें।',
      'पंजीकरण या लैपटॉप शुल्क के नाम पर निजी UPI आईडी पर पैसे न भेजें।',
    ],
    example:
      'उदाहरण (नकली इंटर्नशिप — धोखाधड़ी): WhatsApp पर ₹999 पंजीकरण शुल्क जमा करने पर पक्की पेड इंटर्नशिप देने का वादा कर ठग नंबर ब्लॉक कर देते हैं।',
  },
  'chapter-otp': {
    title: 'OTP, SIM स्वैप और रिमोट एक्सेस जाल',
    safetyTip: 'कोई भी बैंक, सरकारी दफ़्तर या कूरियर आपसे OTP या स्क्रीन-शेयरिंग ऐप (AnyDesk/QuickSupport) नहीं मांगता।',
    modeNotes: {
      junior: 'अपने माता-पिता के फोन पर आने वाला कोई भी कोड किसी अनजान व्यक्ति को न पढ़ें।',
      student: 'AnyDesk, TeamViewer या अनजान .apk फ़ाइलें इंस्टॉल न करें; खोए हुए फोन/SIM को तुरंत CEIR पर ब्लॉक करें।',
      senior: 'OTP आपके डिजिटल हस्ताक्षर जैसा है। यदि कोई कॉलर कहे कि वह सहायता के लिए आपके फोन की स्क्रीन देखना चाहता है, तो तुरंत कॉल काटें।',
    },
    protectionSteps: [
      'कॉल पर बताए गए किसी भी अनजान ऐप या रिमोट-एक्सेस टूल को तुरंत अनइंस्टॉल करें और इंटरनेट बंद करें।',
      'कॉलर के कहने पर *21* जैसे कॉल-फॉरवर्डिंग USSD कोड कभी डायल न करें।',
      'फोन खोने या अचानक SIM नेटवर्क बंद होने पर sancharsaathi.gov.in पर तुरंत रिपोर्ट करें।',
    ],
    example:
      'उदाहरण (रिमोट एक्सेस — धोखाधड़ी): नकली अधिकारी KYC पूरा करने के लिए QuickSupport ऐप इंस्टॉल करवाता है और आपकी स्क्रीन पर आने वाला बैंक OTP पढ़ लेता है।',
  },
  'chapter-impersonation': {
    title: 'सोशल मीडिया और पहचान की नकल (इम्पर्सनेशन)',
    safetyTip: 'मित्र, रिश्तेदार या बॉस के नाम से आए किसी भी अचानक पैसे के अनुरोध की जांच उनके पुराने सहेजे गए नंबर पर कॉल करके करें।',
    modeNotes: {
      junior: 'यदि किसी दोस्त के नाम से अजीब संदेश आए, तो माता-पिता के साथ मिलकर सीधे कॉल करके जांचें।',
      student: 'नकली Instagram/WhatsApp क्लोन प्रोफ़ाइल से सावधान रहें और सभी खातों पर Two-Step Verification PIN चालू रखें।',
      senior: 'अस्पताल या यात्रा की झूठी आपात स्थिति बताकर जल्दी पैसे मांगने पर घबराएं नहीं—पहले परिवार के व्यक्ति को सीधे फोन पर सुनकर पुष्टि करें।',
    },
    protectionSteps: [
      'पैसे भेजने से पहले उस व्यक्ति के पहले से सहेजे गए असली नंबर पर वॉइस कॉल करें।',
      'WhatsApp, Instagram और ईमेल पर टू-स्टेप वेरिफिकेशन (2FA) पिन चालू करें।',
      'नकली प्रोफ़ाइल की ऐप के अंदर रिपोर्ट करें और परिचितों को सतर्क करें।',
    ],
    example:
      'उदाहरण (नकली पहचान — धोखाधड़ी): किसी दोस्त की फ़ोटो लगाकर नए नंबर से WhatsApp संदेश आता है कि "फोन खराब है, तुरंत ₹8,000 भेजो"—असली नंबर पर कॉल करने पर धोखा पकड़ा जाता है।',
  },
  'chapter-investment': {
    title: 'निवेश, टास्क और नकली लोन ऐप घोटाले',
    safetyTip: 'बिना जोखिम के रोज़ाना तय मुनाफ़े या पैसे दोगुना करने का दावा करने वाली योजना हमेशा धोखाधड़ी होती है।',
    modeNotes: {
      junior: 'गेम या लिंक से पैसे दोगुना होने वाले किसी भी विज्ञापन पर क्लिक न करें।',
      student: 'Telegram पर छोटे टास्क के पैसे देकर बड़े VIP डिपॉज़िट मांगने वाले समूह और बिना लाइसेंस वाले लोन ऐप्स से दूर रहें।',
      senior: 'पेंशन या बचत को किसी अनजान WhatsApp स्टॉक ग्रुप में न लगाएं; सलाहकार की जांच केवल SEBI और RBI Sachet (sachet.rbi.org.in) पर करें।',
    },
    protectionSteps: [
      'निवेश से पहले कंपनी का पंजीकरण sebi.gov.in और ऋणदाता की वैधता sachet.rbi.org.in पर जांचें।',
      'संपर्क और फोटो गैलरी की अनुमति मांगने वाले अनजान लोन APK ऐप्स कभी इंस्टॉल न करें।',
      'निकासी के लिए बार-बार "टैक्स" या "चार्ज" जमा न करें—तुरंत 1930 पर रिपोर्ट करें।',
    ],
    example:
      'उदाहरण (टास्क निवेश — धोखाधड़ी): पहले वीडियो लाइक करने पर ₹200 मिलते हैं, फिर "VIP टास्क" के नाम पर ₹15,000 जमा कराकर खाता फ्रीज़ कर दिया जाता है।',
  },
  'chapter-ai': {
    title: 'AI आवाज़ क्लोन और नकली डिजिटल अरेस्ट',
    safetyTip: 'भारत में पुलिस, CBI, कस्टम या अदालत कभी WhatsApp या Skype वीडियो कॉल पर "डिजिटल अरेस्ट" नहीं करती और न ही वीडियो पर पैसे मांगती है।',
    modeNotes: {
      junior: 'यदि कोई अनजान वीडियो कॉल डराए या चुप रहने को कहे, तो तुरंत कॉल काटें और बड़ों को बताएं।',
      student: 'परिचित की आवाज़ जैसे लगने वाले AI वॉइस क्लोन की पुष्टि हमेशा अलग से कॉल करके या परिवार के तय सुरक्षित कोड-वर्ड से करें।',
      senior: 'नकली पुलिस वर्दी या कोर्ट का वीडियो देखकर डरें नहीं। असली पुलिस वीडियो कॉल पर बंद कर के पैसे ट्रांसफ़र करने को नहीं कहती।',
    },
    protectionSteps: [
      'तुरंत वीडियो कॉल काट दें—कोई भी सरकारी एजेंसी वीडियो पर जांच या जमानत शुल्क नहीं लेती।',
      'किसी रिश्तेदार की आवाज़ में आपात मांग आने पर अलग नंबर से कॉल करके पुष्टि करें।',
      'धमकी भरे डिजिटल अरेस्ट कॉल की रिपोर्ट तुरंत 1930 और cybercrime.gov.in पर करें।',
    ],
    example:
      'उदाहरण (डिजिटल अरेस्ट — धोखाधड़ी): नकली पुलिस वर्दी में वीडियो कॉलर पार्सल में अवैध सामान बताकर कॉल न काटने और "जांच खाते" में पैसे भेजने का दबाव डालता है।',
  },
};

const CHAPTER_EXAMPLES_KN = {
  'chapter-phishing':
    'ಉದಾಹರಣೆ (ಫಿಶಿಂಗ್ — ವಂಚನೆ): "ನಿಮ್ಮ ಬ್ಯಾಂಕ್ KYC ಇಂದು ರಾತ್ರಿ ಸ್ಥಗಿತಗೊಳ್ಳುತ್ತದೆ, ಈ ಲಿಂಕ್ ಒತ್ತಿ" ಎಂಬ SMS ನಕಲಿ ಲಾಗಿನ್ ಪುಟಕ್ಕೆ ಕರೆದೊಯ್ಯುತ್ತದೆ.',
  'chapter-upi':
    'ಉದಾಹರಣೆ (UPI/QR — ವಂಚನೆ): OLX ನಲ್ಲಿ ಖರೀದಿದಾರರು "₹5,000 ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ UPI PIN ಹಾಕಿ" ಎಂದರೆ ಹಣ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಕಡಿತವಾಗುತ್ತದೆ.',
  'chapter-care':
    'ಉದಾಹರಣೆ (ನಕಲಿ ಸಹಾಯವಾಣಿ — ವಂಚನೆ): ಸರ್ಚ್‌ನಲ್ಲಿ ಸಿಕ್ಕ ನಕಲಿ ಕಸ್ಟಮರ್ ಕೇರ್ ಸಂಖ್ಯೆಯವರು ₹10 ವರ್ಗಾವಣೆ ಮತ್ತು AnyDesk ಹಾಕಲು ಕೇಳುತ್ತಾರೆ.',
  'chapter-job':
    'ಉದಾಹರಣೆ (ನಕಲಿ ಉದ್ಯೋಗ — ವಂಚನೆ): WhatsApp ಮೂಲಕ ಪೇಡ್ ಇಂಟರ್ನ್‌ಶಿಪ್ ನೀಡುವುದಾಗಿ ₹999 ನೋಂದಣಿ ಶುಲ್ಕ ಕೇಳಿ ಮೋಸ ಮಾಡುತ್ತಾರೆ.',
  'chapter-otp':
    'ಉದಾಹರಣೆ (ರಿಮೋಟ್ ಆ್ಯಪ್ — ವಂಚನೆ): KYC ನೆಪದಲ್ಲಿ QuickSupport ಆ್ಯಪ್ ಹಾಕಿಸಿ ನಿಮ್ಮ ಪರದೆಯ ಮೇಲೆ ಬರುವ ಬ್ಯಾಂಕ್ OTP ಕದಿಯುತ್ತಾರೆ.',
  'chapter-impersonation':
    'ಉದಾಹರಣೆ (ನಕಲಿ ಗುರುತು — ವಂಚನೆ): ಸ್ನೇಹಿತರ ಫೋಟೋ ಬಳಸಿ ಹೊಸ ನಂಬರ್‌ನಿಂದ "ತುರ್ತು ₹8,000 ಕಳುಹಿಸಿ" ಎಂದು ಸಂದೇಶ ಬರುತ್ತದೆ—ನಿಜವಾದ ಸಂಖ್ಯೆಗೆ ಕರೆ ಮಾಡಿದರೆ ವಂಚನೆ ತಿಳಿಯುತ್ತದೆ.',
  'chapter-investment':
    'ಉದಾಹರಣೆ (ಟಾಸ್ಕ್ ಹೂಡಿಕೆ — ವಂಚನೆ): ಮೊದಲು ₹200 ಲಾಭ ಕೊಟ್ಟು, ನಂತರ "VIP ಟಾಸ್ಕ್" ಗಾಗಿ ₹15,000 ಪಡೆದು ಹಿಂಪಡೆಯಲು ತಡೆ ಒಡ್ಡುತ್ತಾರೆ.',
  'chapter-ai':
    'ಉದಾಹರಣೆ (ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ — ವಂಚನೆ): ನಕಲಿ ಪೊಲೀಸ್ ವೇಷದಲ್ಲಿ ವೀಡಿಯೊ ಕರೆ ಮಾಡಿ ಪಾರ್ಸೆಲ್ ಬೆದರಿಕೆ ಹಾಕಿ "ಪರಿಶೀಲನಾ ಖಾತೆಗೆ" ಹಣ ಕಳುಹಿಸಲು ಒತ್ತಾಯಿಸುತ್ತಾರೆ.',
};

const SOURCE_LABELS_KN = {
  'chapter-phishing': 'I4C (cybercrime.gov.in), CERT-In (cert-in.org.in), ಸಂಚಾರ ಸಾಥಿ (sancharsaathi.gov.in)',
  'chapter-upi': 'NPCI UPI ಸುರಕ್ಷತಾ ನಿಯಮಗಳು (npci.org.in), RBI ಸಚೇತ್ (sachet.rbi.org.in), I4C 1930',
  'chapter-care': 'RBI ಗ್ರಾಹಕ ಸುರಕ್ಷತಾ ಮಾರ್ಗದರ್ಶನ, ಸಂಚಾರ ಸಾಥಿ (sancharsaathi.gov.in), I4C 1930',
  'chapter-job': 'I4C (cybercrime.gov.in), ರಾಷ್ಟ್ರೀಯ ವಿದ್ಯಾರ್ಥಿವೇತನ ಪೋರ್ಟಲ್ (scholarships.gov.in)',
  'chapter-otp': 'RBI ಮತ್ತು NPCI ಸುರಕ್ಷತಾ ನಿಯಮಗಳು, CERT-In, ಸಂಚಾರ ಸಾಥಿ (sancharsaathi.gov.in)',
  'chapter-impersonation': 'I4C (cybercrime.gov.in), CERT-In ಟು-ಫ್ಯಾಕ್ಟರ್ ಸುರಕ್ಷತೆ',
  'chapter-investment': 'RBI ಸಚೇತ್ (sachet.rbi.org.in), SEBI (sebi.gov.in), I4C 1930',
  'chapter-ai': 'I4C ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ ಎಚ್ಚರಿಕೆ (cybercrime.gov.in), ಸಂಚಾರ ಸಾಥಿ, CERT-In',
};

const SOURCE_LABELS_HI = {
  'chapter-phishing': 'I4C (cybercrime.gov.in), CERT-In (cert-in.org.in), संचार साथी (sancharsaathi.gov.in)',
  'chapter-upi': 'NPCI (npci.org.in), RBI सचेत (sachet.rbi.org.in), I4C हेल्पलाइन 1930',
  'chapter-care': 'RBI ग्राहक सुरक्षा मार्गदर्शन, संचार साथी (sancharsaathi.gov.in), I4C 1930',
  'chapter-job': 'I4C (cybercrime.gov.in), राष्ट्रीय छात्रवृत्ति पोर्टल (scholarships.gov.in)',
  'chapter-otp': 'RBI व NPCI सुरक्षा नियम, CERT-In (cert-in.org.in), संचार साथी (sancharsaathi.gov.in)',
  'chapter-impersonation': 'I4C (cybercrime.gov.in), CERT-In टू-फैक्टर सुरक्षा मार्गदर्शन',
  'chapter-investment': 'RBI सचेत (sachet.rbi.org.in), SEBI (sebi.gov.in), I4C 1930',
  'chapter-ai': 'I4C डिजिटल अरेस्ट परामर्श (cybercrime.gov.in), संचार साथी, CERT-In',
};

const OFFICIAL_CHANNELS_SUMMARY =
  'Verified Indian channels: Call 1930 (I4C National Cyber Crime Helpline), report online at cybercrime.gov.in, report suspect calls/SMS or block lost phones at sancharsaathi.gov.in, check lender legality at sachet.rbi.org.in, verify UPI rules at npci.org.in, and review security alerts at cert-in.org.in.';

export function detectFollowUpIntent(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return null;

  if (
    /\b(second|2nd|first|1st|third|3rd|last)\s+(point|step|part|one|thing)\b/.test(q) ||
    /\bwhat did you mean by\b/.test(q) ||
    /दूसरा|दूसरी|पहला|ಎರಡನೇ|ಮೊದಲನೇ/.test(q)
  ) {
    const targetIndex = /\b(second|2nd)\b|दूसरा|दूसरी|ಎರಡನೇ/.test(q)
      ? 1
      : /\b(third|3rd|last)\b|तीसरा|ಮೂರನೇ/.test(q)
      ? 2
      : 0;
    return { type: 'clarify_point', targetIndex };
  }

  if (
    /\b(explain\s+(that|it|this)\s+again|say\s+that\s+again|repeat(\s+that)?|simpler|in simple words|didn'?t\s+understand)\b/.test(
      q
    ) ||
    /फिर से|दोबारा|आसान|ಮತ್ತೊಮ್ಮೆ|ಸರಳವಾಗಿ|ಪುನಃ/.test(q)
  ) {
    return { type: 'explain_again' };
  }

  if (
    /\b(give(\s+me)?\s+an?\s+example|for example|real\s+case|show\s+an?\s+example|sample)\b/.test(q) ||
    /उदाहरण|मिसाल|ಉದಾಹರಣೆ/.test(q)
  ) {
    return { type: 'example' };
  }

  if (
    /\b(how is this different|what('?s|\s+is) the difference|compare|versus|\bvs\b|different from)\b/.test(
      q
    ) ||
    /अंतर|अलग कैसे|ವ್ಯತ್ಯಾಸ|ಹೇಗೆ ಭಿನ್ನ/.test(q)
  ) {
    return { type: 'compare' };
  }

  if (
    /\b(remember|earlier|mentioned|amount|which\s+(app|platform|person)|how much did i)\b/i.test(q) ||
    /याद है|मैंने.*बताया|कितने पैसे|ನೆನಪಿದೆಯೇ|ನಾನು ಹೇಳಿದ/.test(q)
  ) {
    return { type: 'recall_memory' };
  }

  if (
    /\b(what should i do now|what do i do now|next step|already (clicked|paid|shared|sent|installed)|now what)\b/.test(
      q
    ) ||
    /अब क्या|क्या करूं|ಏನು ಮಾಡಬೇಕು|ಮುಂದೆ ಏನು/.test(q)
  ) {
    return { type: 'action_now' };
  }

  if (
    /^(continue|go on|keep going|tell me more|more|next|proceed)\b/.test(q) ||
    /\b(continue|go on|tell me more)\b/.test(q) ||
    /आगे बता|जारी रख|ಮುಂದುವರಿಸಿ|ಇನ್ನಷ್ಟು/.test(q)
  ) {
    return { type: 'continue' };
  }

  return null;
}

export function extractSessionEntities(text = '', existing = {}) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  const clean = String(text || '').trim();
  const amounts = new Set(Array.isArray(prev.amounts) ? prev.amounts : []);
  const platforms = new Set(Array.isArray(prev.platforms) ? prev.platforms : []);
  const roles = new Set(Array.isArray(prev.roles) ? prev.roles : []);
  const actions = new Set(Array.isArray(prev.actions) ? prev.actions : []);

  if (clean) {
    // Capture monetary amounts while ignoring bare 4-6 digit OTPs when explicitly labelled OTP/PIN
    const moneyMatches =
      clean.match(
        /(?:₹|rs\.?|inr)\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:rupees|rupee|rs\.?|inr|रुपये|रुपए|ರೂಪಾಯಿ)\b/gi
      ) || [];
    for (const m of moneyMatches) {
      amounts.add(m.trim().replace(/\s+/g, ' '));
    }

    const platformList = [
      'OLX',
      'WhatsApp',
      'Telegram',
      'Instagram',
      'Facebook',
      'PhonePe',
      'Google Pay',
      'GPay',
      'Paytm',
      'BHIM',
      'AnyDesk',
      'QuickSupport',
      'TeamViewer',
      'YouTube',
      'Gmail',
      'Skype',
      'UPI',
    ];
    for (const p of platformList) {
      if (new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(clean)) {
        platforms.add(p);
      }
    }

    const rolePatterns = [
      ['buyer', /\bbuyer\b|खरीदार|ಖರೀದಿದಾರ/i],
      ['seller', /\bseller\b|विक्रेता|ಮಾರಾಟಗಾರ/i],
      ['bank official', /\bbank\s*(?:staff|agent|manager|official|executive)\b|बैंक अधिकारी|ಬ್ಯಾಂಕ್ ಅಧಿಕಾರಿ/i],
      ['customer care agent', /\bcustomer\s*care\b|कस्टमर केयर|ಸಹಾಯವಾಣಿ/i],
      ['police / CBI / customs', /\b(?:police|cbi|customs|judge)\b|पुलिस|ಪೊಲೀಸ್/i],
      ['recruiter / HR', /\b(?:recruiter|hr|company|employer)\b|नौकरी|ಉದ್ಯೋಗ/i],
      ['friend / boss', /\b(?:friend|boss|relative|cousin|colleague)\b|दोस्त|ಸ್ನೇಹಿತ/i],
    ];
    for (const [label, rx] of rolePatterns) {
      if (rx.test(clean)) roles.add(label);
    }

    const actionPatterns = [
      ['clicked suspicious link', /\bclicked\b.*\blink\b|\btapped\b.*\blink\b|लिंक पर क्लिक|ಲಿಂಕ್ ಕ್ಲಿಕ್/i],
      ['scanned QR code', /\bscanned?\b.*\bqr\b|क्यूआर स्कैन|ಕ್ಯೂಆರ್ ಸ್ಕ್ಯಾನ್/i],
      ['installed remote app', /\binstalled?\b.*\b(?:anydesk|quicksupport|teamviewer|apk|app)\b/i],
      ['sent/lost money', /\b(?:sent|transferred|debited|deducted|paid|lost)\b.*\b(?:money|amount|rupees|₹)\b|पैसे कट|ಹಣ ಕಡಿತ/i],
    ];
    for (const [label, rx] of actionPatterns) {
      if (rx.test(clean)) actions.add(label);
    }
  }

  return {
    amounts: [...amounts].slice(-6),
    platforms: [...platforms].slice(-8),
    roles: [...roles].slice(-6),
    actions: [...actions].slice(-6),
  };
}

export function extractPointsFromText(text = '') {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const numbered = clean
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length > 8);
  if (numbered.length >= 2) return numbered;
  return clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);
}

export function findRelevantKnowledge(
  query = '',
  { audienceMode = 'student', language = 'en', activeChapterId = null, previousChapterId = null } = {}
) {
  const normalized = String(query || '').toLowerCase();
  const followUp = detectFollowUpIntent(normalized);

  const scored = CHAPTERS.map((chapter) => {
    const weights = TOPIC_WEIGHTS[chapter.id] || [];
    let score = 0;
    for (const [kw, w] of weights) {
      if (matchesKeyword(normalized, kw)) score += w;
    }
    if (normalized.includes(chapter.title.toLowerCase())) score += 4;
    return { chapter, score };
  }).sort((a, b) => b.score - a.score);

  const directMatches = scored.filter((item) => item.score > 0).map((item) => item.chapter);
  let selectedChapters = directMatches.slice(0, 2);
  let resolvedChapterId = directMatches[0]?.id || activeChapterId || CHAPTERS[0].id;

  if (selectedChapters.length === 0) {
    const activeChapter = CHAPTERS.find((c) => c.id === activeChapterId);
    if (activeChapter) {
      selectedChapters = [activeChapter];
      if (followUp?.type === 'compare') {
        const partnerId =
          (previousChapterId && previousChapterId !== activeChapter.id && previousChapterId) ||
          COMPARISON_PAIRS[activeChapter.id];
        const partner = CHAPTERS.find((c) => c.id === partnerId);
        if (partner) selectedChapters.push(partner);
      }
    } else {
      selectedChapters = [CHAPTERS[0], CHAPTERS[1]];
      resolvedChapterId = CHAPTERS[0].id;
    }
  } else if (followUp?.type === 'compare' && selectedChapters.length === 1) {
    const partnerId =
      (activeChapterId && activeChapterId !== selectedChapters[0].id && activeChapterId) ||
      COMPARISON_PAIRS[selectedChapters[0].id];
    const partner = CHAPTERS.find((c) => c.id === partnerId);
    if (partner) selectedChapters.push(partner);
  }

  const knMap = new Map(CHAPTERS_KN.map((c) => [c.id, c]));
  const modeKey = audienceMode === 'junior' || audienceMode === 'senior' ? audienceMode : 'student';

  const chapterContext = selectedChapters
    .map((ch) => {
      const kn = knMap.get(ch.id);
      const title = language === 'kn' && kn ? kn.title : ch.title;
      const tip = language === 'kn' && kn ? kn.safetyTip : ch.safetyTip;
      const modeNote =
        language === 'kn' && kn ? kn.modeNotes?.[modeKey] : ch.modeNotes?.[modeKey];
      const steps = (language === 'kn' && kn ? kn.protectionSteps : ch.protectionSteps).slice(0, 3);
      const sources = (CHAPTER_SOURCES[ch.id] || ['I4C (cybercrime.gov.in)']).join('; ');
      return [
        `Chapter ${ch.number}: ${title}`,
        `Verified Rule: ${tip}`,
        `Audience Note (${modeKey}): ${modeNote}`,
        `Protection Steps: 1) ${steps[0] || ''} 2) ${steps[1] || ''} 3) ${steps[2] || ''}`,
        `Verified Sources: ${sources}`,
      ].join('\n');
    })
    .join('\n\n');

  const primaryChapter = selectedChapters[0];
  const scenarioMatch =
    SCAM_SCENARIOS.find((sc) =>
      primaryChapter.title
        .toLowerCase()
        .split(/\s+/)
        .some((tok) => tok.length > 3 && sc.category.toLowerCase().includes(tok))
    ) ||
    SCAM_SCENARIOS.find((sc) => normalized.includes(sc.category.toLowerCase().split(' ')[0]));

  const scenarioContext = scenarioMatch
    ? `\nScam Lab Case Example (${scenarioMatch.category} — ${scenarioMatch.correctVerdict.toUpperCase()}): "${scenarioMatch.sender || ''} ${scenarioMatch.messageTitle || ''} ${(scenarioMatch.messageBody || '').slice(0, 140)}" -> Action: ${scenarioMatch.whatToDo}`
    : '';

  const guideSteps = (language === 'kn' ? SAFETY_GUIDE_CONTENT_KN.steps : SAFETY_GUIDE_CONTENT.steps)
    .slice(0, 3)
    .map((s) => `${s.number}. ${s.title}: ${s.detail}`)
    .join(' | ');

  const resolvedSources =
    language === 'hi'
      ? [SOURCE_LABELS_HI[primaryChapter.id] || 'I4C (cybercrime.gov.in)']
      : language === 'kn'
      ? [SOURCE_LABELS_KN[primaryChapter.id] || 'I4C (cybercrime.gov.in)']
      : CHAPTER_SOURCES[primaryChapter.id] || ['I4C (cybercrime.gov.in)'];

  return {
    chapters: selectedChapters,
    activeChapterId: resolvedChapterId,
    followUp,
    sources: resolvedSources,
    scenarioMatch,
    contextText: `${chapterContext}${scenarioContext}\nEmergency First Steps: ${guideSteps}\n${OFFICIAL_CHANNELS_SUMMARY}`,
  };
}

export function buildOfflineGuidance(
  query,
  {
    audienceMode = 'student',
    language = 'en',
    activeChapterId = null,
    previousChapterId = null,
    lastAssistantText = '',
    sessionEntities = null,
  } = {}
) {
  const { chapters, followUp, scenarioMatch, sources } = findRelevantKnowledge(query, {
    audienceMode,
    language,
    activeChapterId,
    previousChapterId,
  });
  const primary = chapters[0];
  const modeKey = audienceMode === 'junior' || audienceMode === 'senior' ? audienceMode : 'student';
  const kn = CHAPTERS_KN.find((c) => c.id === primary.id) || CHAPTERS_KN[0];
  const hi = CHAPTERS_HI[primary.id] || CHAPTERS_HI['chapter-phishing'];
  const primaryTitle = language === 'kn' ? kn.title : language === 'hi' ? hi.title : primary.title;
  const primaryTip =
    language === 'kn' ? kn.safetyTip : language === 'hi' ? hi.safetyTip : primary.safetyTip;
  const modeNote =
    language === 'kn'
      ? kn.modeNotes?.[modeKey] || kn.safetyTip
      : language === 'hi'
      ? hi.modeNotes?.[modeKey] || hi.safetyTip
      : primary.modeNotes?.[modeKey] || primary.safetyTip;
  const steps =
    language === 'kn'
      ? kn.protectionSteps
      : language === 'hi'
      ? hi.protectionSteps
      : primary.protectionSteps;
  const points = extractPointsFromText(lastAssistantText);
  const citationLine =
    language === 'kn'
      ? `ಅಧಿಕೃತ ಮೂಲಗಳು: 1930, cybercrime.gov.in, sancharsaathi.gov.in (${SOURCE_LABELS_KN[primary.id] || 'I4C'}).`
      : language === 'hi'
      ? `सत्यापित भारतीय स्रोत: हेल्पलाइन 1930, cybercrime.gov.in, sancharsaathi.gov.in (${SOURCE_LABELS_HI[primary.id] || 'I4C'}).`
      : `Verified sources: Call 1930, cybercrime.gov.in, sancharsaathi.gov.in (${sources[0] || 'I4C'}).`;

  if (followUp?.type === 'recall_memory') {
    const ents = sessionEntities || {};
    const amts = ents.amounts?.length ? ents.amounts.join(', ') : '';
    const plats = ents.platforms?.length ? ents.platforms.join(', ') : '';
    if (language === 'hi') {
      const remembered = [amts ? `राशि: ${amts}` : '', plats ? `प्लेटफ़ॉर्म/तरीका: ${plats}` : '']
        .filter(Boolean)
        .join(' · ');
      return remembered
        ? `संदर्भ स्मृति (${primaryTitle}): आपने ${remembered} बताया था।\n\nसत्यापित तथ्य: ${primaryTip}\nसुझाव: ${steps[0] || ''}\n${citationLine}`
        : `अभी इस सत्र में कोई विशिष्ट राशि दर्ज नहीं हुई है। (${primaryTitle}): ${primaryTip}\n${citationLine}`;
    }
    if (language === 'kn') {
      const remembered = [amts ? `ಮೊತ್ತ: ${amts}` : '', plats ? `ವೇದಿಕೆ: ${plats}` : '']
        .filter(Boolean)
        .join(' · ');
      return remembered
        ? `ಸಂಭಾಷಣೆ ಸ್ಮರಣೆ (${primaryTitle}): ನೀವು ${remembered} ಬಗ್ಗೆ ಹೇಳಿದ್ದೀರಿ.\n\nದೃಢೀಕೃತ ನಿಯಮ: ${kn.safetyTip}\nಸಲಹೆ: ${steps[0] || ''}\n${citationLine}`
        : `ಈ ಸಂಭಾಷಣೆಯಲ್ಲಿ ನಿರ್ದಿಷ್ಟ ಮೊತ್ತ ಇನ್ನೂ ದಾಖಲಾಗಿಲ್ಲ. (${primaryTitle}): ${kn.safetyTip}\n${citationLine}`;
    }
    const details = [
      amts ? `amount mentioned: ${amts}` : '',
      plats ? `platform/channel: ${plats}` : '',
    ]
      .filter(Boolean)
      .join('; ');
    return details
      ? `Recalling from our session (${primaryTitle} — ${details}):\nVerified Fact: ${primary.safetyTip}\nPractical Next Step: ${steps[0] || ''}\n${citationLine}`
      : `I haven't noted a specific rupee amount earlier in this session yet. Regarding ${primaryTitle}: ${primary.safetyTip}\n${citationLine}`;
  }

  if (followUp?.type === 'clarify_point' && points.length > 0) {
    const picked = points[Math.min(followUp.targetIndex, points.length - 1)];
    if (language === 'hi') {
      return `मेरे पिछले बिंदु का अर्थ (${primaryTitle}): "${picked}"\n\nसत्यापित तथ्य: ${primaryTip}\nअगला कदम: ${steps[1] || steps[0]}\n${citationLine}`;
    }
    if (language === 'kn') {
      return `ನನ್ನ ಹಿಂದಿನ ಅಂಶದ ವಿವರ (${primaryTitle}): "${picked}"\n\nಸರಳ ನಿಯಮ: ${kn.safetyTip}\n${citationLine}`;
    }
    return `Clarifying that point (${primaryTitle}): "${picked}"\n\nIn simple terms: ${modeNote}\nNext step: ${steps[1] || steps[0]}\n${citationLine}`;
  }

  if (followUp?.type === 'example' && (scenarioMatch || language === 'hi' || language === 'kn')) {
    if (language === 'hi') {
      return `${hi.example}\nसलाह: ${steps[0]}\n${citationLine}`;
    }
    if (language === 'kn') {
      return `${CHAPTER_EXAMPLES_KN[primary.id] || CHAPTER_EXAMPLES_KN['chapter-phishing']}\nಸುರಕ್ಷಿತ ಕ್ರಮ: ${kn.protectionSteps[0]}\n${citationLine}`;
    }
    const sampleText = scenarioMatch.messageBody || scenarioMatch.messageTitle || primary.explanation;
    return `Real Scam Lab example (${primaryTitle} — Verdict: ${scenarioMatch.correctVerdict.toUpperCase()}):\n"${sampleText}"\nWhy & what to do: ${scenarioMatch.whatToDo}\n${citationLine}`;
  }

  if (followUp?.type === 'compare' && chapters.length >= 2) {
    const other = chapters[1];
    if (language === 'hi') {
      const otherHi = CHAPTERS_HI[other.id] || CHAPTERS_HI['chapter-phishing'];
      return `तुलना — ${primaryTitle} बनाम ${otherHi.title}:\n1. ${primaryTitle}: ${primaryTip}\n2. ${otherHi.title}: ${otherHi.safetyTip}\n${citationLine}`;
    }
    if (language === 'kn') {
      const otherKn = CHAPTERS_KN.find((c) => c.id === other.id) || other;
      return `ವ್ಯತ್ಯಾಸ — ${kn.title} ಮತ್ತು ${otherKn.title}:\n1. ${kn.title}: ${kn.safetyTip}\n2. ${otherKn.title}: ${otherKn.safetyTip}\n${citationLine}`;
    }
    return `Difference between ${primary.title} and ${other.title}:\n1. ${primary.title}: ${primary.safetyTip}\n2. ${other.title}: ${other.safetyTip}\n${citationLine}`;
  }

  if (followUp?.type === 'action_now') {
    if (language === 'hi') {
      return `तुरंत कदम (${primaryTitle}):\n1. संदिग्ध कॉल काटें और ऐप/लिंक बंद करें — कोई OTP या PIN न दें।\n2. ${steps[0]}\n3. यदि पैसे कट गए या जानकारी साझा हुई, तो तुरंत 1930 पर कॉल करें, कार्ड पर छपे बैंक नंबर से खाता/UPI सुरक्षित कराएं, और cybercrime.gov.in पर शिकायत दर्ज करें।`;
    }
    if (language === 'kn') {
      return `ಈಗ ತಕ್ಷಣ ಮಾಡಬೇಕಾದ ಕ್ರಮ (${primaryTitle}):\n1. ಕರೆ ಕಡಿತಗೊಳಿಸಿ, ಲಿಂಕ್ ಅಥವಾ ರಿಮೋಟ್ ಆ್ಯಪ್ ತಕ್ಷಣ ಮುಚ್ಚಿ — OTP ಅಥವಾ PIN ನೀಡಬೇಡಿ.\n2. ಹಣ ಕಡಿತವಾಗಿದ್ದರೆ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಮತ್ತು ಬ್ಯಾಂಕ್ ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ತಿಳಿಸಿ.\n3. cybercrime.gov.in ನಲ್ಲಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಮತ್ತು UTR ಸಂಖ್ಯೆಯೊಂದಿಗೆ ದೂರು ದಾಖಲಿಸಿ.`;
    }
    return `Immediate steps right now (${primaryTitle}):\n1. Hang up or close the link/app immediately — never enter an OTP or UPI PIN.\n2. ${steps[0] || ''}\n3. If money moved or credentials were entered, call 1930 immediately, notify your bank using the number printed on your physical card, and file a report at cybercrime.gov.in.`;
  }

  if (followUp?.type === 'explain_again' || followUp?.type === 'continue') {
    if (language === 'hi') {
      return `सरल पुनरावृत्ति (${primaryTitle}):\nसत्यापित तथ्य: ${primaryTip}\nसुझाव: 1) ${steps[0] || ''}\n2) ${steps[1] || ''}\n${citationLine}`;
    }
    if (language === 'kn') {
      return `ಸರಳ ವಿವರಣೆ (${primaryTitle}):\nಮುಖ್ಯ ನಿಯಮ: ${kn.safetyTip}\nಮುಂದಿನ ಹಂತಗಳು: 1) ${steps[1] || steps[0]}\n2) ${steps[2] || steps[0]}\n${citationLine}`;
    }
    const extraStep = followUp.type === 'continue' ? steps[2] || steps[1] : steps[0];
    return `Simple summary (${primaryTitle}):\nVerified rule: ${primary.safetyTip}\nPlain advice (${modeKey}): ${modeNote}\nNext practical step: ${extraStep}\n${citationLine}`;
  }

  if (language === 'kn') {
    return [
      `ಆಫ್‌ಲೈನ್ ಮಾರ್ಗದರ್ಶನ (ಅಧ್ಯಾಯ ${primary.number}: ${kn.title}):`,
      kn.modeNotes?.[modeKey] || kn.safetyTip,
      `ಸುರಕ್ಷತಾ ಕ್ರಮಗಳು: ${kn.protectionSteps.slice(0, 2).join(' ')}`,
      citationLine,
    ].join('\n\n');
  }

  if (language === 'hi') {
    return [
      `ऑफ़लाइन सुरक्षा मार्गदर्शन (अध्याय ${primary.number}: ${primaryTitle}):`,
      `सत्यापित तथ्य: ${modeNote}`,
      `सुरक्षा कदम: 1) ${steps[0] || ''} 2) ${steps[1] || ''}`.trim(),
      citationLine,
    ].join('\n\n');
  }

  const adultReminder =
    modeKey === 'junior'
      ? 'If anything feels strange or urgent, pause right away and ask a parent or trusted adult to check with you.'
      : '';

  return [
    `Offline CyberShield Guide (Chapter ${primary.number} — ${primary.title}):`,
    primary.modeNotes?.[modeKey] || primary.safetyTip,
    `Safe steps: ${primary.protectionSteps.slice(0, 2).join(' ')} ${adultReminder}`.trim(),
    citationLine,
  ].join('\n\n');
}
