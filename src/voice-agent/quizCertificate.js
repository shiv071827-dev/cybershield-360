/**
 * CyberShield 360 — 3-Question Voice Quiz, Canvas PNG Safety Certificate,
 * & Client-Side Suspicious SMS / Screenshot Red-Flag Analyzer (₹0 local tools).
 */

import { sanitizeLisaName } from './lisaMemory.js';

export const MODE_QUIZZES = {
  junior: [
    {
      id: 'jq1',
      question: {
        'en-IN': 'A friendly stranger in a game offers 5,000 free coins if you tap a special link. What should you do?',
        'hi-IN': 'एक गेम में अनजान खिलाड़ी 5,000 मुफ्त कॉइन देने के लिए एक लिंक दबाने को कहता है। आपको क्या करना चाहिए?',
        kn: 'ಆಟದಲ್ಲಿ ಒಬ್ಬ ಅಪರಿಚಿತರು 5,000 ಉಚಿತ ನಾಣ್ಯಗಳಿಗಾಗಿ ಲಿಂಕ್ ಒತ್ತಲು ಹೇಳುತ್ತಾರೆ. ನೀವೇನು ಮಾಡಬೇಕು?',
      },
      options: {
        'en-IN': ['Tap it quickly', 'Ignore it and tell a parent or trusted adult', 'Share your home address'],
        'hi-IN': ['तुरंत लिंक दबाएँ', 'लिंक अनदेखा करें और माता-पिता को बताएँ', 'अपना पता भेज दें'],
        kn: ['ತಕ್ಷಣ ಲಿಂಕ್ ಒತ್ತುವುದು', 'ನಿರ್ಲಕ್ಷಿಸಿ ಪೋಷಕರಿಗೆ ಅಥವಾ ಹಿರಿಯರಿಗೆ ತಿಳಿಸುವುದು', 'ಮನೆ ವಿಳಾಸ ಕೊಡುವುದು'],
      },
      correctIndex: 1,
      explain: {
        'en-IN': 'Awesome! Free-coin links are traps. Always check with a parent or trusted adult!',
        'hi-IN': 'शाबाश! मुफ्त कॉइन वाले लिंक जाल होते हैं। हमेशा माता-पिता को बताएँ।',
        kn: 'ಭೇಷ್! ಉಚಿತ ನಾಣ್ಯದ ಲಿಂಕ್‌ಗಳು ಮೋಸ. ಯಾವಾಗಲೂ ಪೋಷಕರಿಗೆ ತಿಳಿಸಿ.',
      },
    },
    {
      id: 'jq2',
      question: {
        'en-IN': 'Your parent’s phone gets a 6-digit SMS code (OTP). Someone messages asking for it. Should you read it?',
        'hi-IN': 'मम्मी-पापा के फोन पर 6 अंकों का OTP आता है और कोई चैट पर मांगता है। क्या आप उसे बताएँगे?',
        kn: 'ಪೋಷಕರ ಫೋನಿಗೆ 6 ಅಂಕಿಯ OTP ಬಂದಿದೆ, ಯಾರೋ ಕೇಳುತ್ತಿದ್ದಾರೆ. ನೀವು ಹೇಳಬೇಕೇ?',
      },
      options: {
        'en-IN': ['Yes, if they say please', 'Only the first 3 numbers', 'Never! OTPs are secret treasure keys'],
        'hi-IN': ['हाँ, अगर वे प्यार से कहें', 'सिर्फ पहले 3 अंक', 'कभी नहीं! OTP गुप्त तिजोरी की चाबी है'],
        kn: ['ಹೌದು, ನಯವಾಗಿ ಕೇಳಿದರೆ', 'ಮೊದಲ 3 ಅಂಕಿ ಮಾತ್ರ', 'ಖಂಡಿತ ಇಲ್ಲ! OTP ರಹಸ್ಯ ಕೀಲಿಕೈ ಇದ್ದಂತೆ'],
      },
      correctIndex: 2,
      explain: {
        'en-IN': 'Spot on! OTPs are secret treasure keys — never share them with anyone.',
        'hi-IN': 'बिल्कुल सही! OTP हमारी गुप्त चाबी है, किसी को नहीं बताना चाहिए।',
        kn: 'ಸರಿಯಾದ ಉತ್ತರ! OTP ಅನ್ನು ಯಾರಿಗೂ ಹೇಳಬಾರದು.',
      },
    },
    {
      id: 'jq3',
      question: {
        'en-IN': 'If a weird pop-up scares you online or asks you to download an unknown app, what is the safest move?',
        'hi-IN': 'अगर ऑनलाइन कोई डरावना पॉप-अप आए या अनजान ऐप डाउनलोड करने को कहे, तो सबसे सुरक्षित क्या है?',
        kn: 'ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಭಯಪಡಿಸುವ ಪಾಪ್-ಅಪ್ ಬಂದು ಅಪರಿಚಿತ ಆ್ಯಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಕೇಳಿದರೆ ಏನು ಮಾಡಬೇಕು?',
      },
      options: {
        'en-IN': ['Close it and ask a trusted grown-up', 'Install the app fast', 'Pay with a parent’s phone'],
        'hi-IN': ['उसे बंद करें और बड़ों की मदद लें', 'ऐप जल्दी इंस्टॉल करें', 'पैसे भेज दें'],
        kn: ['ಮುಚ್ಚಿ ಹಿರಿಯರ ಸಹಾಯ ಪಡೆಯುವುದು', 'ತಕ್ಷಣ ಆ್ಯಪ್ ಹಾಕುವುದು', 'ಹಣ ಕಳುಹಿಸುವುದು'],
      },
      correctIndex: 0,
      explain: {
        'en-IN': 'Super smart! Closing it and asking a parent keeps your family devices safe.',
        'hi-IN': 'बहुत बढ़िया! बड़ों को बताने से सभी डिवाइस सुरक्षित रहते हैं।',
        kn: 'ಬಹಳ ಚೆನ್ನಾಗಿದೆ! ಹಿರಿಯರಿಗೆ ತಿಳಿಸುವುದೇ ಅತ್ಯಂತ ಸುರಕ್ಷಿತ ದಾರಿ.',
      },
    },
  ],
  student: [
    {
      id: 'sq1',
      question: {
        'en-IN': 'A buyer on OLX sends a QR code saying "Scan and enter your UPI PIN to receive ₹12,000". What is true?',
        'hi-IN': 'OLX पर एक खरीदार QR कोड भेजकर कहता है "₹12,000 पाने के लिए स्कैन करके UPI PIN डालें"। सच क्या है?',
        kn: 'OLX ನಲ್ಲಿ ಖರೀದಿದಾರರು "₹12,000 ಪಡೆಯಲು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ UPI PIN ಹಾಕಿ" ಎನ್ನುತ್ತಾರೆ. ಇದರ ಸತ್ಯವೇನು?',
      },
      options: {
        'en-IN': ['PIN is needed for large amounts', 'Scam — UPI PIN is ONLY for sending money, never receiving', 'Only scan with Wi-Fi off'],
        'hi-IN': ['बड़ी रकम के लिए पिन चाहिए', 'यह स्कैम है — UPI PIN सिर्फ पैसे भेजने के लिए होता है', 'Wi-Fi बंद करके स्कैन करें'],
        kn: ['ದೊಡ್ಡ ಮೊತ್ತಕ್ಕೆ ಪಿನ್ ಬೇಕು', 'ಇದು ವಂಚನೆ — UPI PIN ಹಣ ಕಳುಹಿಸಲು ಮಾತ್ರ, ಪಡೆಯಲು ಅಲ್ಲ', 'Wi-Fi ಆಫ್ ಮಾಡಿ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ'],
      },
      correctIndex: 1,
      explain: {
        'en-IN': 'Correct! You NEVER enter a UPI PIN or scan a QR code to receive funds.',
        'hi-IN': 'सही जवाब! पैसे प्राप्त करने के लिए कभी UPI PIN नहीं डाला जाता।',
        kn: 'ಸರಿ! ಹಣ ಪಡೆಯಲು ಎಂದಿಗೂ UPI PIN ಹಾಕುವ ಅಗತ್ಯವಿಲ್ಲ.',
      },
    },
    {
      id: 'sq2',
      question: {
        'en-IN': 'A remote internship group on Telegram pays ₹250 for liking posts, then asks you to deposit ₹5,000 to unlock level 2. What is this?',
        'hi-IN': 'टेलीग्राम पर एक इंटर्नशिप ग्रुप लाइक करने के ₹250 देकर, लेवल 2 के लिए ₹5,000 जमा करने को कहता है। यह क्या है?',
        kn: 'ಟೆಲಿಗ್ರಾಮ್ ಇಂಟರ್ನ್‌ಶಿಪ್ ಗುಂಪು ಮೊದಲು ₹250 ಕೊಟ್ಟು, ನಂತರ ಮುಂದಿನ ಹಂತಕ್ಕೆ ₹5,000 ಕಟ್ಟಲು ಕೇಳುತ್ತದೆ. ಇದು ಏನು?',
      },
      options: {
        'en-IN': ['Standard HR security deposit', 'Prepaid Task / Job Scam', 'Verified government internship'],
        'hi-IN': ['सामान्य HR सिक्योरिटी डिपॉजिट', 'प्रीपेड टास्क / जॉब स्कैम', 'सरकारी इंटर्नशिप'],
        kn: ['ಸಾಮಾನ್ಯ HR ಠೇವಣಿ', 'ಪ್ರೀಪೇಯ್ಡ್ ಟಾಸ್ಕ್ / ಉದ್ಯೋಗ ವಂಚನೆ', 'ಸರ್ಕಾರಿ ಇಂಟರ್ನ್‌ಶಿಪ್'],
      },
      correctIndex: 1,
      explain: {
        'en-IN': 'Spot on! Real internships and jobs never demand upfront deposits to release pay.',
        'hi-IN': 'बिल्कुल सही! असली नौकरी या इंटर्नशिप आपसे पहले पैसे जमा नहीं कराती।',
        kn: 'ಸರಿಯಾದ ಉತ್ತರ! ನಿಜವಾದ ಕೆಲಸ ಅಥವಾ ಇಂಟರ್ನ್‌ಶಿಪ್ ಮುಂಗಡ ಹಣ ಕೇಳುವುದಿಲ್ಲ.',
      },
    },
    {
      id: 'sq3',
      question: {
        'en-IN': 'If money is stolen via cyber fraud in India, what are the immediate official helpline & portal?',
        'hi-IN': 'भारत में साइबर फ्रॉड होने पर तुरंत मदद के लिए आधिकारिक हेल्पलाइन और पोर्टल कौन-से हैं?',
        kn: 'ಭಾರತದಲ್ಲಿ ಸೈಬರ್ ವಂಚನೆಯಾದ ತಕ್ಷಣ ಸಂಪರ್ಕಿಸಬೇಕಾದ ಅಧಿಕೃತ ಸಹಾಯವಾಣಿ ಮತ್ತು ಪೋರ್ಟಲ್ ಯಾವುವು?',
      },
      options: {
        'en-IN': ['Dial 1930 and report on cybercrime.gov.in', 'Wait 7 days for bank branch', 'Search random Google helpline ads'],
        'hi-IN': ['1930 पर कॉल करें और cybercrime.gov.in पर रिपोर्ट करें', '7 दिन इंतज़ार करें', 'गूगल पर कोई भी नंबर खोजें'],
        kn: ['1930 ಗೆ ಕರೆ ಮಾಡಿ ಮತ್ತು cybercrime.gov.in ನಲ್ಲಿ ವರದಿ ಮಾಡಿ', '7 ದಿನ ಕಾಯಿರಿ', 'ಗೂಗಲ್‌ನಲ್ಲಿ ಯಾವುದೋ ಸಂಖ್ಯೆ ಹುಡುಕಿ'],
      },
      correctIndex: 0,
      explain: {
        'en-IN': 'Exactly right! Dialing 1930 in the golden hour helps freeze fraudulent transfers.',
        'hi-IN': 'बिल्कुल सही! गोल्डन ऑवर में 1930 पर कॉल करने से पैसे फ्रीज़ करने में मदद मिलती है।',
        kn: 'ಅತ್ಯುತ್ತಮ! ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡುವುದರಿಂದ ಹಣವನ್ನು ತಡೆಹಿಡಿಯಲು ಸಹಾಯವಾಗುತ್ತದೆ.',
      },
    },
  ],
  senior: [
    {
      id: 'srq1',
      question: {
        'en-IN': 'Someone calls claiming your SIM or Aadhaar parcel has a police case and puts you on a video call for "Digital Arrest". What is true?',
        'hi-IN': 'कोई कॉल करके कहता है कि आपके आधार पार्सल पर पुलिस केस है और वीडियो कॉल पर "डिजिटल अरेस्ट" की बात करता है। सच क्या है?',
        kn: 'ನಿಮ್ಮ ಆಧಾರ್ ಪಾರ್ಸೆಲ್ ಮೇಲೆ ಪೊಲೀಸ್ ಕೇಸ್ ಇದೆ ಎಂದು ವಿಡಿಯೋ ಕರೆಯಲ್ಲಿ "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್" ಬೆದರಿಕೆ ಹಾಕಿದರೆ ಸತ್ಯವೇನು?',
      },
      options: {
        'en-IN': ['Transfer money to clear the case', 'Hang up — Indian police NEVER do Digital Arrest on video calls', 'Share your bank balance'],
        'hi-IN': ['केस खत्म करने के लिए पैसे भेजें', 'कॉल काट दें — भारतीय पुलिस कभी वीडियो कॉल पर डिजिटल अरेस्ट नहीं करती', 'बैंक बैलेंस बताएँ'],
        kn: ['ಕೇಸ್ ಮುಗಿಸಲು ಹಣ ಕಳುಹಿಸಿ', 'ಕರೆ ಕಟ್ ಮಾಡಿ — ಭಾರತೀಯ ಪೊಲೀಸರು ವಿಡಿಯೋ ಕರೆಯಲ್ಲಿ ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್ ಮಾಡುವುದಿಲ್ಲ', 'ಬ್ಯಾಂಕ್ ವಿವರ ಕೊಡಿ'],
      },
      correctIndex: 1,
      explain: {
        'en-IN': 'Calm and wise! Hang up immediately — "Digital Arrest" is always a scam.',
        'hi-IN': 'बहुत बढ़िया! तुरंत फोन काट दें — "डिजिटल अरेस्ट" हमेशा एक झूठा स्कैम है।',
        kn: 'ಬಹಳ ಜಾಣ್ಮೆಯ ಉತ್ತರ! "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್" ಸಂಪೂರ್ಣ ಸುಳ್ಳು, ತಕ್ಷಣ ಕರೆ ಕಟ್ ಮಾಡಿ.',
      },
    },
    {
      id: 'srq2',
      question: {
        'en-IN': 'A polite caller asks you to read an SMS OTP aloud or install AnyDesk to update your bank KYC or pension. What should you do?',
        'hi-IN': 'एक मीठी आवाज़ वाला कॉलर बैंक KYC या पेंशन अपडेट करने के लिए OTP पढ़ने या ऐप डालने को कहता है। आप क्या करेंगे?',
        kn: 'ಬ್ಯಾಂಕ್ KYC ಅಥವಾ ಪಿಂಚಣಿ ಅಪ್‌ಡೇಟ್ ಹೆಸರಿನಲ್ಲಿ ಕರೆ ಮಾಡಿದವರು OTP ಹೇಳಲು ಅಥವಾ ಆ್ಯಪ್ ಹಾಕಲು ಕೇಳಿದರೆ ನೀವೇನು ಮಾಡಬೇಕು?',
      },
      options: {
        'en-IN': ['Never share OTP or install caller apps — visit your bank branch directly', 'Read only the first 4 digits', 'Stay on the line until they finish'],
        'hi-IN': ['कभी OTP न बताएँ और न अनजान ऐप डालें — सीधे अपनी बैंक शाखा जाएँ', 'सिर्फ पहले 4 अंक बताएँ', 'उनके कहने पर ऐप डाल लें'],
        kn: ['ಯಾವತ್ತೂ OTP ಹೇಳಬೇಡಿ, ಆ್ಯಪ್ ಹಾಕಬೇಡಿ — ನೇರವಾಗಿ ಬ್ಯಾಂಕ್ ಶಾಖೆಗೆ ಭೇಟಿ ನೀಡಿ', 'ಮೊದಲ 4 ಅಂಕಿ ಮಾತ್ರ ಹೇಳಿ', 'ಕರೆ ಮೇಲೆ ಮುಂದುವರಿಯಿರಿ'],
      },
      correctIndex: 0,
      explain: {
        'en-IN': 'Perfect! Real bank officers never ask for SMS OTPs or remote screen apps.',
        'hi-IN': 'बिल्कुल सही जी! असली बैंक कर्मचारी कभी फोन पर OTP नहीं मांगते।',
        kn: 'ಸರಿಯಾಗಿದೆ! ನಿಜವಾದ ಬ್ಯಾಂಕ್ ಅಧಿಕಾರಿಗಳು ಫೋನಿನಲ್ಲಿ OTP ಕೇಳುವುದಿಲ್ಲ.',
      },
    },
    {
      id: 'srq3',
      question: {
        'en-IN': 'Which official 4-digit Indian helpline should you dial right away if you suspect bank or UPI fraud?',
        'hi-IN': 'यदि बैंक या UPI धोखाधड़ी का संदेह हो, तो आपको तुरंत किस आधिकारिक नंबर पर कॉल करना चाहिए?',
        kn: 'ಬ್ಯಾಂಕ್ ಅಥವಾ UPI ವಂಚನೆ ಅನುಮಾನ ಬಂದರೆ ತಕ್ಷಣ ಕರೆ ಮಾಡಬೇಕಾದ ಅಧಿಕೃತ ಸಂಖ್ಯೆ ಯಾವುದು?',
      },
      options: {
        'en-IN': ['1930 (National Cybercrime Helpline)', 'Any WhatsApp forward number', 'Wait for monthly statement'],
        'hi-IN': ['1930 (राष्ट्रीय साइबरक्राइम हेल्पलाइन)', 'व्हाट्सएप पर आया नंबर', 'महीने के स्टेटमेंट का इंतज़ार'],
        kn: ['1930 (ರಾಷ್ಟ್ರೀಯ ಸೈಬರ್ ಕ್ರೈಮ್ ಸಹಾಯವಾಣಿ)', 'ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಬಂದ ಸಂಖ್ಯೆ', 'ತಿಂಗಳ ಸ್ಟೇಟ್‌ಮೆಂಟ್ ಬರುವವರೆಗೆ ಕಾಯುವುದು'],
      },
      correctIndex: 0,
      explain: {
        'en-IN': 'Well done! Keep 1930 and cybercrime.gov.in saved on your phone.',
        'hi-IN': 'शाबाश जी! 1930 नंबर हमेशा अपने फोन में सेव रखें।',
        kn: 'ತುಂಬಾ ಒಳ್ಳೆಯದು! 1930 ಸಂಖ್ಯೆಯನ್ನು ಯಾವಾಗಲೂ ಫೋನಿನಲ್ಲಿ ಸೇವ್ ಇಡಿ.',
      },
    },
  ],
};

/**
 * Generates a high-resolution CyberShield 360 Family Safety Certificate PNG via HTML5 Canvas.
 * Runs 100% client-side with zero external requests or cost.
 */
export function generateSafetyCertificatePng({ userName, mode, score, total = 3 }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cleanName = sanitizeLisaName(userName) || 'CyberShield Learner';
  const modeLabel =
    mode === 'junior'
      ? 'Junior Explorer (Ages 8–13)'
      : mode === 'senior'
        ? 'Senior Guardian (Ages 55+)'
        : 'Student Defender (Ages 14–24)';
  const accent = mode === 'junior' ? '#ea580c' : mode === 'senior' ? '#0d9488' : '#2563eb';
  const accentSoft = mode === 'junior' ? '#fff7ed' : mode === 'senior' ? '#f0fdfa' : '#eff6ff';
  const dateText = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  // Clean parchment-white backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 1600, 1120);
  bgGrad.addColorStop(0, '#ffffff');
  bgGrad.addColorStop(0.55, '#f8fafc');
  bgGrad.addColorStop(1, accentSoft);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1600, 1120);

  // Subtle corner glows
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(160, 160, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1460, 980, 300, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer & inner precision borders
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, 1504, 1024);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(72, 72, 1456, 976);

  // Verified CyberShield 360 Badge Seal (top center)
  ctx.save();
  ctx.translate(800, 178);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.lineTo(54, -40);
  ctx.lineTo(54, 12);
  ctx.quadraticCurveTo(54, 56, 0, 74);
  ctx.quadraticCurveTo(-54, 56, -54, 12);
  ctx.lineTo(-54, -40);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, 4);
  ctx.lineTo(-4, 20);
  ctx.lineTo(24, -12);
  ctx.stroke();
  ctx.restore();

  // Header label
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 24px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText('CYBERSHIELD 360 · VERIFIED SAFETY AWARD', 800, 294);

  // Certificate Main Title
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 58px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText('Family Safety Certificate', 800, 368);

  // Subtitle
  ctx.fillStyle = '#475569';
  ctx.font = '500 26px "Inter", system-ui, sans-serif';
  ctx.fillText('This certificate proudly recognizes', 800, 442);

  // Recipient Name
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 68px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText(cleanName, 800, 536);

  // Divider line under name
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(420, 566);
  ctx.lineTo(1180, 566);
  ctx.stroke();

  // Achievement Statement
  ctx.fillStyle = '#334155';
  ctx.font = '500 28px "Inter", system-ui, sans-serif';
  ctx.fillText(`for completing the CyberShield 360 Lisa Voice Safety Quiz (${score}/${total})`, 800, 634);
  ctx.fillStyle = accent;
  ctx.font = '700 30px "Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  ctx.fillText(`Mode Completed: ${modeLabel}`, 800, 686);

  // Score & Helpline Badges
  ctx.fillStyle = accentSoft;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(470, 728, 660, 62, 31);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 24px "Inter", system-ui, sans-serif';
  ctx.fillText(`India Cyber Helpline: 1930 · cybercrime.gov.in`, 800, 767);

  // Footer Metadata Columns
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 20px "Inter", system-ui, sans-serif';
  ctx.fillText('DATE ISSUED', 160, 886);
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 25px "Inter", system-ui, sans-serif';
  ctx.fillText(dateText, 160, 922);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 20px "Inter", system-ui, sans-serif';
  ctx.fillText('VERIFIED BY', 1440, 886);
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 25px "Inter", system-ui, sans-serif';
  ctx.fillText('LISA · CyberShield 360 AI Mentor', 1440, 922);

  // Mandatory Creator Team Credit
  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '600 22px "Inter", system-ui, sans-serif';
  ctx.fillText('Developed by Shiva Shankar, Preetham, Prajwal Raj & Prajwal M', 800, 996);

  return canvas.toDataURL('image/png');
}

/**
 * Client-side suspicious SMS/link/screenshot heuristic analyzer.
 * Zero external uploads; supports multilingual offline verdict generation.
 */
export function analyzeSuspiciousContentLocally({ text = '', hasImage = false, language = 'en-IN' }) {
  const src = String(text || '');
  const lower = src.toLowerCase();
  const flags = [];

  if (/\b(urgent|immediately|24 hours|suspended|blocked|disconnected|last warning|expire|fine|arrest|तुरंत|बंद|ದಂಡ|ಕಟ್)\b/i.test(lower)) {
    flags.push({
      id: 'urgency',
      label: {
        'en-IN': 'Artificial urgency or threat of disconnection/arrest',
        'hi-IN': 'तुरंत खाता बंद होने या कार्रवाई की झूठी धमकी',
        kn: 'ಖಾತೆ ಸ್ಥಗಿತ ಅಥವಾ ಬಂಧನದ ಕೃತಕ ತುರ್ತು ಬೆದರಿಕೆ',
      }[language],
    });
  }

  if (/(bit\.ly|tinyurl|cutt\.ly|rb\.gy|t\.me\/|wa\.me\/|\.apk\b|http:\/\/|ngrok|workers\.dev\/|sbl-|hdfc-|sbi-?kyc|ekyc-)/i.test(lower) || /https?:\/\/\S+/.test(lower)) {
    flags.push({
      id: 'link',
      label: {
        'en-IN': 'Suspicious external URL, shortened link, or APK download',
        'hi-IN': 'संदिग्ध या छोटा किया गया वेब लिंक / APK डाउनलोड',
        kn: 'ಅನುಮಾನಾಸ್ಪದ ಬಾಹ್ಯ ಲಿಂಕ್ ಅಥವಾ APK ಫೈಲ್',
      }[language],
    });
  }

  if (/\b(otp|pin|upi pin|cvv|password|pan|aadhaar|anydesk|teamviewer|screen share|ओटीपी|पिन|ಓಟಿಪಿ)\b/i.test(lower)) {
    flags.push({
      id: 'credential',
      label: {
        'en-IN': 'Requests confidential OTP, UPI PIN, Aadhaar, or screen sharing',
        'hi-IN': 'गोपनीय OTP, UPI PIN, या स्क्रीन शेयरिंग की मांग',
        kn: 'ರಹಸ್ಯ OTP, UPI PIN ಅಥವಾ ಸ್ಕ್ರೀನ್ ಶೇರ್ ಕೇಳುತ್ತಿದೆ',
      }[language],
    });
  }

  if (/\b(scan qr|receive money|refund|lottery|prize|cashback|win ₹|won rs|earn daily|vip tips|रिफंड|लॉटरी|ಬಹುಮಾನ)\b/i.test(lower)) {
    flags.push({
      id: 'money-lure',
      label: {
        'en-IN': 'Fake refund, QR receive trick, or guaranteed prize/profit lure',
        'hi-IN': 'नकली रिफंड, QR स्कैन या आसान मुनाफ़े/लॉटरी का लालच',
        kn: 'ನಕಲಿ ರೀಫಂಡ್, QR ಸ್ಕ್ಯಾನ್ ಅಥವಾ ಬಹುಮಾನದ ಆಮಿಷ',
      }[language],
    });
  }

  const isRisky = flags.length > 0;
  const verdict =
    language === 'kn'
      ? isRisky
        ? `ಎಚ್ಚರಿಕೆ! ಈ ಸಂದೇಶದಲ್ಲಿ ${flags.length} ಅಪಾಯದ ಸೂಚನೆಗಳು ಕಂಡಿವೆ: ${flags.map((f) => f.label).join('; ')}. ದಯವಿಟ್ಟು ಯಾವುದೇ ಲಿಂಕ್ ಒತ್ತಬೇಡಿ, OTP ಅಥವಾ PIN ಹಂಚಿಕೊಳ್ಳಬೇಡಿ, ಮತ್ತು ಅನುಮಾನವಿದ್ದರೆ 1930 ಗೆ ಕರೆ ಮಾಡಿ.`
        : hasImage
          ? 'ನಾನು ನಿಮ್ಮ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅನ್ನು ಗಮನಿಸಿದ್ದೇನೆ. ಕಳುಹಿಸಿದವರ ವಿಳಾಸವನ್ನು ಅಧಿಕೃತ ಆ್ಯಪ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ, OTP ಅಥವಾ UPI PIN ಎಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.'
          : 'ಸ್ಪಷ್ಟ ವಂಚನೆ ಪದಗಳು ಕಾಣದಿದ್ದರೂ, ಯಾವಾಗಲೂ ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಆ್ಯಪ್ ಮೂಲಕ ಮಾತ್ರ ಪರಿಶೀಲಿಸಿ.'
      : language === 'hi-IN'
        ? isRisky
          ? `सावधान! इसमें ${flags.length} खतरे के संकेत मिले हैं: ${flags.map((f) => f.label).join('; ')}। किसी भी लिंक पर क्लिक न करें, OTP या UPI PIN न दें, और संदेह होने पर तुरंत 1930 पर कॉल करें।`
          : hasImage
            ? 'मैंने आपका स्क्रीनशॉट देखा है। कृपया भेजने वाले का असली नंबर आधिकारिक ऐप में जांचें और कभी भी OTP या UPI PIN साझा न करें।'
            : 'इसमें सीधे स्कैम शब्द नहीं दिखे, फिर भी लिंक खोलने से पहले आधिकारिक ऐप में पुष्टि ज़रूर करें।'
        : isRisky
          ? `Warning! I spotted ${flags.length} red flag${flags.length > 1 ? 's' : ''}: ${flags.map((f) => f.label).join('; ')}. Do not tap links, share any OTP or UPI PIN, or send money — delete it and dial 1930 if money was moved.`
          : hasImage
            ? 'I am inspecting your screenshot carefully. Always verify the sender domain inside your official bank or service app and never share an OTP or UPI PIN.'
            : 'No obvious scam keywords appeared in that snippet, but still open your official app directly instead of tapping links inside messages.';

  return {
    isRisky,
    flags,
    verdict,
  };
}

/**
 * Compresses an uploaded image File purely client-side via Canvas to max 1024px JPEG.
 */
export async function compressImageFileClientSide(file, maxDimension = 1024, quality = 0.82) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas compression unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = compressedDataUrl.replace(/^data:image\/jpeg;base64,/, '');
  return {
    dataUrl: compressedDataUrl,
    base64,
    mimeType: 'image/jpeg',
    width: targetW,
    height: targetH,
  };
}
