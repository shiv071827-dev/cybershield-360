/**
 * CyberShield 360 — Visual "Do vs. Don't" Scam Reference Cards (All 8 Threat Topics)
 * Multilingual (en-IN, hi-IN, kn) compact structured cards surfaced inline during conversation.
 */

export const SCAM_CARDS = {
  phishing: {
    id: 'phishing',
    chapter: 'Ch. 01',
    keywords: ['phishing', 'suspicious link', 'sms link', 'fake link', 'electricity', 'bill cut', 'kyc link', 'फ़िशिंग', 'लिंक', 'ಫಿಶಿಂಗ್', 'ಲಿಂಕ್'],
    title: {
      'en-IN': 'Phishing & Suspicious Links',
      'hi-IN': 'फ़िशिंग और संदिग्ध लिंक',
      kn: 'ಫಿಶಿಂಗ್ ಮತ್ತು ಅನುಮಾನಾಸ್ಪದ ಲಿಂಕ್‌ಗಳು',
    },
    dos: {
      'en-IN': ['Open official bank or utility apps directly yourself.', 'Inspect the exact domain spelling before logging in.'],
      'hi-IN': ['सीधे बैंक या बिजली कंपनी का आधिकारिक ऐप खुद खोलें।', 'लॉगिन से पहले वेबसाइट का सही डोमेन नाम ध्यान से देखें।'],
      kn: ['ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಅಥವಾ ವಿದ್ಯುತ್ ಆ್ಯಪ್ ಅನ್ನು ನೀವೇ ನೇರವಾಗಿ ತೆರೆಯಿರಿ.', 'ಲಾಗಿನ್ ಆಗುವ ಮೊದಲು ವೆಬ್‌ಸೈಟ್ ಹೆಸರು ಸರಿಯಾಗಿದೆಯೇ ನೋಡಿ.'],
    },
    donts: {
      'en-IN': ['Never tap urgent "disconnection" or "KYC" SMS links.', 'Never enter card PINs or netbanking passwords on forwarded links.'],
      'hi-IN': ['तुरंत "कनेक्शन कटेगा" या "KYC" वाले SMS लिंक न खोलें।', 'फॉरवर्ड किए गए लिंक पर कार्ड पिन या पासवर्ड कभी न डालें।'],
      kn: ['ತಕ್ಷಣ "ಕನೆಕ್ಷನ್ ಕಟ್ ಆಗುತ್ತದೆ" ಎನ್ನುವ SMS ಲಿಂಕ್ ಒತ್ತಬೇಡಿ.', 'ಫಾರ್ವರ್ಡ್ ಆದ ಲಿಂಕ್‌ನಲ್ಲಿ ಕಾರ್ಡ್ ಪಿನ್ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಬೇಡಿ.'],
    },
  },
  'upi-qr': {
    id: 'upi-qr',
    chapter: 'Ch. 02',
    keywords: ['upi', 'qr', 'gpay', 'phonepe', 'paytm', 'collect request', 'upi pin', 'refund qr', 'यूपीआई', 'क्यूआर', 'ಯುಪಿಐ', 'ಕ್ಯೂಆರ್'],
    title: {
      'en-IN': 'UPI & QR Payment Safety',
      'hi-IN': 'UPI और QR भुगतान सुरक्षा',
      kn: 'UPI ಮತ್ತು QR ಪಾವತಿ ಸುರಕ್ಷತೆ',
    },
    dos: {
      'en-IN': ['Check your real bank passbook/UPI app to confirm money arrived.', 'Only enter your UPI PIN when YOU want to send money.'],
      'hi-IN': ['पैसे आने की पुष्टि हमेशा अपने असली बैंक/UPI ऐप में करें।', 'UPI PIN तभी डालें जब आप खुद पैसे भेज रहे हों।'],
      kn: ['ಹಣ ಬಂದಿದೆಯೇ ಎಂದು ನಿಮ್ಮ ಅಸಲಿ ಬ್ಯಾಂಕ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ಮಾತ್ರ ಪರಿಶೀಲಿಸಿ.', 'ನೀವು ಹಣ ಕಳುಹಿಸುವಾಗ ಮಾತ್ರ UPI PIN ನಮೂದಿಸಿ.'],
    },
    donts: {
      'en-IN': ['Never scan a QR code or enter UPI PIN to receive money or refunds.', 'Never trust WhatsApp "payment successful" screenshots alone.'],
      'hi-IN': ['पैसे या रिफंड पाने के लिए कभी QR स्कैन या UPI PIN न डालें।', 'सिर्फ भेजे गए पेमेंट स्क्रीनशॉट पर भरोसा न करें।'],
      kn: ['ಹಣ ಪಡೆಯಲು ಅಥವಾ ರೀಫಂಡ್‌ಗೆ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ PIN ಹಾಕಬೇಡಿ.', 'ಕೇವಲ ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ನೋಡಿ ನಂಬಬೇಡಿ.'],
    },
  },
  'customer-care': {
    id: 'customer-care',
    chapter: 'Ch. 03',
    keywords: ['customer care', 'helpline', 'support number', 'refund call', 'google number', 'कस्टमर केयर', 'हेल्पलाइन', 'ಕಸ್ಟಮರ್ ಕೇರ್', 'ಸಹಾಯವಾಣಿ'],
    title: {
      'en-IN': 'Fake Customer Care Helpline',
      'hi-IN': 'नकली कस्टमर केयर हेल्पलाइन',
      kn: 'ನಕಲಿ ಕಸ್ಟಮರ್ ಕೇರ್ ಸಹಾಯವಾಣಿ',
    },
    dos: {
      'en-IN': ['Use support numbers printed inside the official app or back of your card.', 'Check complaints inside the official app help section first.'],
      'hi-IN': ['सिर्फ आधिकारिक ऐप या बैंक कार्ड के पीछे छपे नंबर का उपयोग करें।', 'पहले ऐप के ऑफिशियल हेल्प सेक्शन में शिकायत दर्ज करें।'],
      kn: ['ಅಧಿಕೃತ ಆ್ಯಪ್ ಅಥವಾ ಕಾರ್ಡ್ ಹಿಂಭಾಗದಲ್ಲಿರುವ ಸಂಖ್ಯೆಗೆ ಮಾತ್ರ ಕರೆ ಮಾಡಿ.', 'ಮೊದಲು ಆ್ಯಪ್ ಒಳಗಿನ ಸಹಾಯ ವಿಭಾಗದಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.'],
    },
    donts: {
      'en-IN': ['Never trust random mobile numbers found via search ads or comments.', 'Never pay a "verification rupee" or share screen access for a refund.'],
      'hi-IN': ['सर्च रिजल्ट या कमेंट में मिले अनजान मोबाइल नंबर पर कॉल न करें।', 'रिफंड के नाम पर ₹1-₹10 भेजने या स्क्रीन शेयर करने से बचें।'],
      kn: ['ಸರ್ಚ್ ಜಾಹೀರಾತು ಅಥವಾ ಕಾಮೆಂಟ್‌ಗಳಲ್ಲಿ ಕಾಣುವ ಅಪರಿಚಿತ ಸಂಖ್ಯೆ ನಂಬಬೇಡಿ.', 'ರೀಫಂಡ್ ಹೆಸರಿನಲ್ಲಿ ಹಣ ಕಳುಹಿಸಬೇಡಿ ಅಥವಾ ಸ್ಕ್ರೀನ್ ಶೇರ್ ಮಾಡಬೇಡಿ.'],
    },
  },
  'job-scholarship': {
    id: 'job-scholarship',
    chapter: 'Ch. 04',
    keywords: ['job', 'internship', 'scholarship', 'work from home', 'task scam', 'telegram task', 'registration fee', 'नौकरी', 'इंटर्नशिप', 'छात्रवृत्ति', 'ಕೆಲಸ', 'ಇಂಟರ್ನ್‌ಶಿಪ್', 'ವಿದ್ಯಾರ್ಥಿವೇತನ'],
    title: {
      'en-IN': 'Job & Scholarship Traps',
      'hi-IN': 'नौकरी और स्कॉलरशिप धोखाधड़ी',
      kn: 'ಉದ್ಯೋಗ ಮತ್ತು ವಿದ್ಯಾರ್ಥಿವೇತನ ವಂಚನೆ',
    },
    dos: {
      'en-IN': ['Verify company domains and university/NSP portals independently.', 'Ask placement cells or elders before accepting Telegram task offers.'],
      'hi-IN': ['कंपनी की वेबसाइट और सरकारी स्कॉलरशिप पोर्टल खुद जांचें।', 'टेलीग्राम या व्हाट्सएप टास्क ऑफर से पहले कॉलेज/परिवार से पूछें।'],
      kn: ['ಕಂಪನಿ ವೆಬ್‌ಸೈಟ್ ಮತ್ತು ಅಧಿಕೃತ ಪೋರ್ಟಲ್ ಅನ್ನು ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಿ.', 'ಟೆಲಿಗ್ರಾಮ್ ಟಾಸ್ಕ್ ಆಫರ್‌ಗಳಿಗೆ ಮೊದಲು ಕಾಲೇಜು ಅಥವಾ ಹಿರಿಯರನ್ನು ಕೇಳಿ.'],
    },
    donts: {
      'en-IN': ['Never pay registration, training, or laptop deposit fees for a job.', 'Never deposit money to "unlock" prepaid task earnings.'],
      'hi-IN': ['नौकरी या इंटर्नशिप के लिए कभी रजिस्ट्रेशन या डिपॉजिट फीस न दें।', 'प्रीपेड टास्क में कमाई निकालने के लिए कभी पैसे जमा न करें।'],
      kn: ['ಕೆಲಸ ಅಥವಾ ಇಂಟರ್ನ್‌ಶಿಪ್‌ಗೆ ನೋಂದಣಿ ಅಥವಾ ಠೇವಣಿ ಹಣ ಕಟ್ಟಬೇಡಿ.', 'ಟಾಸ್ಕ್ ಹಣ ಬಿಡಿಸಿಕೊಳ್ಳಲು ಮುಂಗಡ ಹಣ ವರ್ಗಾಯಿಸಬೇಡಿ.'],
    },
  },
  'otp-remote': {
    id: 'otp-remote',
    chapter: 'Ch. 05',
    keywords: ['otp', 'anydesk', 'teamviewer', 'rustdesk', 'screen share', 'remote access', 'apk', 'cvv', 'ओटीपी', 'स्क्रीन शेयर', 'ಓಟಿಪಿ', 'ಸ್ಕ್ರೀನ್ ಶೇರ್'],
    title: {
      'en-IN': 'OTP / PIN & Remote Access Apps',
      'hi-IN': 'OTP / PIN और स्क्रीन-शेयरिंग ऐप्स',
      kn: 'OTP / PIN ಮತ್ತು ರಿಮೋಟ್ ಆ್ಯಪ್‌ಗಳು',
    },
    dos: {
      'en-IN': ['Keep SMS OTPs, card CVVs, and PINs strictly secret like a house key.', 'Uninstall unknown apps immediately and turn on Airplane mode if tricked.'],
      'hi-IN': ['OTP, CVV और PIN को घर की चाबी की तरह पूरी तरह गुप्त रखें।', 'अगर अनजान ऐप इंस्टॉल हो जाए तो तुरंत अनइंस्टॉल करें और कॉल काटें।'],
      kn: ['OTP, CVV ಮತ್ತು PIN ಅನ್ನು ಮನೆ ಕೀಲಿಕೈಯಂತೆ ಗೌಪ್ಯವಾಗಿ ಇಡಿ.', 'ಅಪರಿಚಿತ ಆ್ಯಪ್ ಹಾಕಿದ್ದರೆ ತಕ್ಷಣ ಅನ್‌ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ ಕರೆ ಕಟ್ ಮಾಡಿ.'],
    },
    donts: {
      'en-IN': ['Never read an SMS OTP aloud to callers claiming KYC or reward.', 'Never install AnyDesk, TeamViewer, or .apk files sent on WhatsApp.'],
      'hi-IN': ['KYC या इनाम के नाम पर किसी भी कॉलर को OTP पढ़कर न सुनाएँ।', 'व्हाट्सएप पर भेजी गई APK फ़ाइल या AnyDesk जैसा ऐप कभी इंस्टॉल न करें।'],
      kn: ['KYC ಅಥವಾ ಬಹುಮಾನದ ಹೆಸರಿನಲ್ಲಿ ಕರೆ ಮಾಡುವವರಿಗೆ OTP ಹೇಳಬೇಡಿ.', 'ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಬಂದ APK ಅಥವಾ AnyDesk ಆ್ಯಪ್‌ಗಳನ್ನು ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಬೇಡಿ.'],
    },
  },
  impersonation: {
    id: 'impersonation',
    chapter: 'Ch. 06',
    keywords: ['digital arrest', 'police', 'cbi', 'customs', 'parcel', 'impersonation', 'aadhaar', 'court', 'डिजिटल अरेस्ट', 'पुलिस', 'पार्सल', 'ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್', 'ಪೊಲೀಸ್', 'ಪಾರ್ಸೆಲ್'],
    title: {
      'en-IN': 'Impersonation & "Digital Arrest"',
      'hi-IN': 'पुलिस / कस्टम्स / "डिजिटल अरेस्ट" कॉल',
      kn: 'ಪೊಲೀಸ್ / ಕಸ್ಟಮ್ಸ್ / "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್" ವಂಚನೆ',
    },
    dos: {
      'en-IN': ['Hang up calmly and verify directly with family or dial 1930.', 'Remember real police issue official written notices, never video arrest.'],
      'hi-IN': ['शांत रहकर तुरंत कॉल काटें और परिवार या 1930 से बात करें।', 'याद रखें असली पुलिस वीडियो कॉल पर गिरफ्तारी या पैसे की मांग नहीं करती।'],
      kn: ['ಶಾಂತವಾಗಿ ಕರೆ ಕಟ್ ಮಾಡಿ ಕುಟುಂಬ ಅಥವಾ 1930 ಗೆ ತಿಳಿಸಿ.', 'ನಿಜವಾದ ಪೊಲೀಸರು ವಿಡಿಯೋ ಕರೆಯಲ್ಲಿ ಬಂಧನ ಅಥವಾ ಹಣ ಕೇಳುವುದಿಲ್ಲ.'],
    },
    donts: {
      'en-IN': ['Never stay isolated on a Skype/WhatsApp video call under caller threats.', 'Never transfer "bail" or "clearance" money to a caller’s account.'],
      'hi-IN': ['डराने पर वीडियो कॉल पर बंद कमरे में अकेले बैठे न रहें।', 'जांच या ज़मानत के नाम पर किसी खाते में पैसे कभी न भेजें।'],
      kn: ['ಬೆದರಿಕೆಗೆ ಹೆದರಿ ವಿಡಿಯೋ ಕರೆಯಲ್ಲಿ ಒಂಟಿಯಾಗಿ ಮುಂದುವರಿಯಬೇಡಿ.', 'ಪರಿಶೀಲನೆ ಅಥವಾ ಜಾಮೀನು ಹೆಸರಿನಲ್ಲಿ ಯಾರಿಗೂ ಹಣ ಕಳುಹಿಸಬೇಡಿ.'],
    },
  },
  'investment-profit': {
    id: 'investment-profit',
    chapter: 'Ch. 07',
    keywords: ['investment', 'crypto', 'stock', 'trading', 'profit', 'doubling', 'sebi', 'vip group', 'निवेश', 'शेयर', 'क्रिप्टो', 'ಹೂಡಿಕೆ', 'ಷೇರು', 'ಲಾಭ'],
    title: {
      'en-IN': 'Investment & Guaranteed Profit Traps',
      'hi-IN': 'निवेश और गारंटीड मुनाफ़ा स्कैम',
      kn: 'ಹೂಡಿಕೆ ಮತ್ತು ಖಚಿತ ಲಾಭದ ವಂಚನೆ',
    },
    dos: {
      'en-IN': ['Verify brokers and advisers on SEBI’s official website first.', 'Take 24 hours to consult family before investing any savings.'],
      'hi-IN': ['निवेश से पहले ब्रोकर की SEBI रजिस्ट्रेशन खुद जांचें।', 'पैसे लगाने से पहले कम से कम 24 घंटे सोचें और परिवार से सलाह लें।'],
      kn: ['ಹೂಡಿಕೆಗೂ ಮೊದಲು SEBI ಅಧಿಕೃತ ತಾಣದಲ್ಲಿ ಬ್ರೋಕರ್ ಹೆಸರು ಪರಿಶೀಲಿಸಿ.', 'ಹಣ ಹಾಕುವ ಮೊದಲು ಕುಟುಂಬದವರೊಂದಿಗೆ ಚರ್ಚಿಸಲು ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಿ.'],
    },
    donts: {
      'en-IN': ['Never trust WhatsApp/Telegram "VIP stock tips" promising daily profit.', 'Never install unknown trading APKs outside official app stores.'],
      'hi-IN': ['रोज़ डबल मुनाफ़े का दावा करने वाले व्हाट्सएप/टेलीग्राम ग्रुप पर भरोसा न करें।', 'गैर-आधिकारिक ट्रेडिंग ऐप्स या लिंक से पैसे ट्रांसफर न करें।'],
      kn: ['ಪ್ರತಿದಿನ ದುಪ್ಪಟ್ಟು ಲಾಭ ನೀಡುವ ವಾಟ್ಸಾಪ್/ಟೆಲಿಗ್ರಾಮ್ ಗುಂಪುಗಳನ್ನು ನಂಬಬೇಡಿ.', 'ಅಪರಿಚಿತ ಟ್ರೇಡಿಂಗ್ ಆ್ಯಪ್‌ಗಳನ್ನು ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ ಹಣ ಹಾಕಬೇಡಿ.'],
    },
  },
  'ai-deception': {
    id: 'ai-deception',
    chapter: 'Ch. 08',
    keywords: ['deepfake', 'voice clone', 'ai scam', 'synthetic', 'ai voice', 'fake video', 'डीपफेक', 'एआई', 'ಡೀಪ್‌ಫೇಕ್', 'ಧ್ವನಿ ನಕಲು'],
    title: {
      'en-IN': 'AI Deepfakes & Voice Cloning',
      'hi-IN': 'AI डीपफेक और वॉइस क्लोनिंग',
      kn: 'AI ಡೀಪ್‌ಫೇಕ್ ಮತ್ತು ಧ್ವನಿ ನಕಲು',
    },
    dos: {
      'en-IN': ['Hang up and call the relative back on your own saved contact number.', 'Use a private family safe-word or question only you both know.'],
      'hi-IN': ['कॉल काटकर अपने रिश्तेदार के पुराने सेव किए गए नंबर पर वापस कॉल करें।', 'परिवार में एक गुप्त सवाल या कोड-वर्ड तय रखें।'],
      kn: ['ಕರೆ ಕಟ್ ಮಾಡಿ ನಿಮ್ಮಲ್ಲಿ ಸೇವ್ ಇರುವ ಕುಟುಂಬದ ಸಂಖ್ಯೆಗೆ ನೀವೇ ಕರೆ ಮಾಡಿ.', 'ಕುಟುಂಬದವರಿಗಷ್ಟೇ ತಿಳಿದಿರುವ ಗುಪ್ತ ಪ್ರಶ್ನೆ ಕೇಳಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.'],
    },
    donts: {
      'en-IN': ['Never rush a hospital/accident UPI transfer based solely on voice urgency.', 'Never accept video KYC/emergency requests from unknown caller numbers.'],
      'hi-IN': ['सिर्फ आवाज़ सुनकर घबराहट में तुरंत अस्पताल/इमरजेंसी UPI न करें।', 'अनजान नंबर से आई वीडियो कॉल पर तुरंत पैसा या डेटा न भेजें।'],
      kn: ['ಕೇವಲ ಧ್ವನಿ ಕೇಳಿ ಗಾಬರಿಯಿಂದ ತಕ್ಷಣ ಆಸ್ಪತ್ರೆ/ತುರ್ತು UPI ಕಳುಹಿಸಬೇಡಿ.', 'ಅಪರಿಚಿತ ಸಂಖ್ಯೆಯ ವಿಡಿಯೋ ಕರೆಯನ್ನು ತಕ್ಷಣವೇ ನಂಬಬೇಡಿ.'],
    },
  },
};

export function detectScamCardTopic(text) {
  if (!text || typeof text !== 'string') return null;
  const lower = text.toLowerCase();

  // Explicit chapter number mentions
  const chMatch = lower.match(/\bch(?:apter)?\.?\s*0?([1-8])\b/);
  if (chMatch) {
    const order = [
      'phishing',
      'upi-qr',
      'customer-care',
      'job-scholarship',
      'otp-remote',
      'impersonation',
      'investment-profit',
      'ai-deception',
    ];
    return order[Number(chMatch[1]) - 1] || null;
  }

  for (const card of Object.values(SCAM_CARDS)) {
    if (card.keywords.some((kw) => lower.includes(kw))) {
      return card.id;
    }
  }
  return null;
}

export function getScamCard(topicId) {
  if (!topicId || !(topicId in SCAM_CARDS)) return null;
  return SCAM_CARDS[topicId];
}
