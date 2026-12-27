/**
 * CyberShield 360 — Complete Platform, Curriculum & Safety Guide Knowledge
 *
 * Pure shared module injected into Lisa's Gemini Live system instructions so
 * she can guide users across every screen, mode, threat chapter, Scam Lab
 * case, and emergency workflow on CyberShield 360.
 */

export interface ThreatChapter {
  number: string;
  id: string;
  title: string;
  summary: string;
  indianExample: string;
  goldenRule: string;
}

export interface ScamLabInfo {
  totalCases: number;
  categories: readonly ['SAFE', 'SUSPICIOUS', 'FRAUDULENT'];
  summary: string;
  practiceExamples: string[];
}

export const CYBERSHIELD_DASHBOARD = {
  modes: [
    'Junior Mode (Ages 8–13): kid-friendly stories, gaming & OTP safety, short turns.',
    'Student Mode (Ages 14–24): practical tips for UPI/QR traps, internships, social cloning, and deepfakes.',
    'Senior Mode (Ages 55+): calm, slow-paced, jargon-free guidance with extra-large captions.',
  ],
  architecture: {
    frontend: 'Vite 6 + Vanilla JavaScript ES Modules + Three.js interactive 3D shield scenes + GSAP ScrollTrigger',
    backend: 'Cloudflare Workers serverless ephemeral token & live news relay (₹0 free tier, zero exposed API keys)',
    storage: 'Browser LocalStorage (learning progress, Scam Lab scores, Lisa user memory, and salted SHA-256 local accounts)',
    hosting: 'GitHub Pages static hosting',
  },
  progressTracker:
    '0/8 Chapter Progress Tracker showing how many of the 8 threat awareness chapters the learner has completed.',
  accessibilityPanel:
    'Accessibility Panel with Dark/Light mode toggle, Quality preset, Reduced Motion, Larger Text control, Reset Memory (Lisa), and English / Kannada language switching.',
} as const;

export const THREAT_CHAPTERS: readonly ThreatChapter[] = [
  {
    number: '01',
    id: 'phishing',
    title: 'Phishing & Suspicious Links',
    summary:
      'Fake SMS messages, WhatsApp forwards, or emails pretending to be banks, electricity boards, delivery apps, or colleges to steal logins and card details.',
    indianExample:
      'An SMS warning your electricity will be cut tonight unless you click a look-alike link and pay ₹10.',
    goldenRule: 'Never tap urgent links in messages; open the official app or call the real number yourself.',
  },
  {
    number: '02',
    id: 'upi-qr',
    title: 'UPI & QR Payment Fraud',
    summary:
      'Tricks using fake payment screenshots, collect-money requests, or QR codes claiming you need to scan or enter a PIN to receive money or refunds.',
    indianExample:
      'A buyer on a classifieds site sends a QR code saying "scan and enter your UPI PIN to receive ₹15,000".',
    goldenRule: 'Your UPI PIN is ONLY for sending money out of your account — NEVER for receiving money.',
  },
  {
    number: '03',
    id: 'customer-care',
    title: 'Fake Customer Care Scams',
    summary:
      'Scammers plant fake helpline numbers in search results or social media comments pretending to be bank, airline, wallet, or e-commerce support.',
    indianExample:
      'Searching Google for a refund helpline and reaching a fraudster who asks you to share screen control to "fix" the failed payment.',
    goldenRule: 'Get support numbers only from inside the official app or the back of your bank card.',
  },
  {
    number: '04',
    id: 'job-scholarship',
    title: 'Job & Scholarship Scams',
    summary:
      'Offers of high-paying work-from-home tasks, paid internships, or guaranteed scholarships that ask for upfront registration, training, or laptop deposit fees.',
    indianExample:
      'A Telegram or WhatsApp task job paying ₹300 for liking videos, then asking you to deposit ₹20,000 for bigger returns.',
    goldenRule: 'Genuine employers and official scholarships never charge money to hire or award you.',
  },
  {
    number: '05',
    id: 'otp-remote',
    title: 'OTP/PIN & Remote Access',
    summary:
      'Attackers tricking people into reading SMS OTPs aloud or installing remote-control/screen-sharing apps (like AnyDesk, TeamViewer, or unknown APK files) so they can watch and drain accounts.',
    indianExample:
      'A caller asking you to install a "KYC update" app sent on WhatsApp so they can silently capture your banking OTPs.',
    goldenRule: 'Never share an OTP, PIN, or CVV, and never install apps sent over calls or chat links.',
  },
  {
    number: '06',
    id: 'impersonation',
    title: 'Impersonation Scams',
    summary:
      'Fraudsters pretending to be police, CBI, customs, bank managers ("digital arrest" calls), or cloning a friend/boss’s WhatsApp or Instagram profile to ask for urgent money.',
    indianExample:
      'A video call claiming a parcel linked to your Aadhaar has illegal items and ordering you to stay online and transfer bail money.',
    goldenRule: 'Real Indian police and courts never conduct "digital arrests" or demand money over video calls.',
  },
  {
    number: '07',
    id: 'investment-profit',
    title: 'Investment & Profit Scams',
    summary:
      'Fake stock trading groups, crypto doubling schemes, and guaranteed-return apps that show fake rising profits on screen before locking withdrawals.',
    indianExample:
      'A WhatsApp "VIP stock tips" group displaying huge daily gains to lure bigger transfers into a fake trading app.',
    goldenRule: 'If returns sound guaranteed or impossibly fast, walk away and verify SEBI registration first.',
  },
  {
    number: '08',
    id: 'ai-deception',
    title: 'AI & Synthetic Deception',
    summary:
      'Voice-cloning calls, AI deepfake videos, fabricated ID cards, and convincing AI-generated phishing emails crafted to sound exactly like a relative, celebrity, or official.',
    indianExample:
      'A frantic 15-second voice call sounding just like your cousin asking for urgent hospital money via UPI.',
    goldenRule: 'Hang up and call the person back on their saved real number or ask a private family check question.',
  },
];

export const SCAM_LAB_INFO: ScamLabInfo = {
  totalCases: 5,
  categories: ['SAFE', 'SUSPICIOUS', 'FRAUDULENT'],
  summary:
    'The Scam Lab presents 5 realistic interactive message/call cases where learners inspect clues (sender address, urgency, link domain, OTP/PIN requests) and classify each one as SAFE, SUSPICIOUS, or FRAUDULENT.',
  practiceExamples: [
    'Official non-urgent bank informational alert with zero links or OTP requests (safe example).',
    'Ambiguous courier or reward notice asking you to double-check sender details (suspicious clue check).',
    'Urgent KYC suspension, QR refund request, or remote-access APK install prompt (fraudulent red flags).',
  ],
};

export const EMERGENCY_PLAN_4_STEPS = [
  'Step 1 — Stop & Disconnect: Hang up the call immediately, stop chatting, do not click any more links, and uninstall any unknown screen-sharing or APK app (switch to airplane mode if remote access was granted).',
  'Step 2 — Freeze & Notify Bank: Immediately call your bank’s official card/account block number or use your banking app to freeze UPI/cards and save screenshots of transactions, caller numbers, and chat IDs.',
  'Step 3 — Dial 1930 Immediately: Call India’s 24x7 National Cybercrime Helpline (1930) right away — fast reporting inside the golden hour helps authorities place holds on stolen funds.',
  'Step 4 — Report Online & Check Devices: File the formal complaint with evidence at cybercrime.gov.in, and visit sancharsaathi.gov.in to check SIM cards issued in your name or block a lost/stolen phone.',
] as const;

export function formatPlatformKnowledgePrompt(): string {
  const chaptersText = THREAT_CHAPTERS.map(
    (c) =>
      `Chapter ${c.number} — ${c.title}: ${c.summary} Example: ${c.indianExample} Golden rule: ${c.goldenRule}`
  ).join('\n');

  return [
    'CYBERSHIELD 360 PLATFORM, TECHNICAL ARCHITECTURE & LESSON KNOWLEDGE (use naturally whenever asked about the dashboard, tech stack, progress, chapters, Scam Lab, or Safety Guide):',
    'Platform Technical Architecture (state this accurately whenever asked "Explain my dashboard" or about how CyberShield 360 is built):',
    `- Frontend: ${CYBERSHIELD_DASHBOARD.architecture.frontend}`,
    `- Backend / Serverless Voice: ${CYBERSHIELD_DASHBOARD.architecture.backend}`,
    `- Storage: ${CYBERSHIELD_DASHBOARD.architecture.storage}`,
    `- Hosting: ${CYBERSHIELD_DASHBOARD.architecture.hosting}`,
    'Dashboard & Accessibility Features:',
    ...CYBERSHIELD_DASHBOARD.modes.map((m) => `- ${m}`),
    `- ${CYBERSHIELD_DASHBOARD.progressTracker}`,
    `- ${CYBERSHIELD_DASHBOARD.accessibilityPanel}`,
    '',
    'The 8 Threat Chapters:',
    chaptersText,
    '',
    `Scam Lab: ${SCAM_LAB_INFO.summary} Classifications: ${SCAM_LAB_INFO.categories.join(', ')}.`,
    '',
    'Safety Guide — 4-Step Emergency Plan:',
    ...EMERGENCY_PLAN_4_STEPS.map((s) => `- ${s}`),
  ].join('\n');
}

export interface ResearchEnrichment {
  topic: string;
  wikipediaTitle: string;
  wikipediaUrl: string;
  youtubeTitle: string;
  youtubeUrl: string;
  googleImagesTitle: string;
  googleImagesUrl: string;
  latestNewsTitle: string;
  latestNewsUrl: string;
  thumbnailUrl?: string;
  visualTitle?: string;
}

function cleanResearchTopic(rawQuery: string): string {
  return String(rawQuery || '')
    .replace(
      /^(?:lisa[,\s]+)?(?:can you |please |tell me about |explain |show me |find |search for |search |what is |who is |latest news on |give me )+/i,
      ''
    )
    .replace(/[?.!]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

export function resolveResearchEnrichment(query: string, baseUrl = '/cybershield-360/'): ResearchEnrichment {
  const cleanBase = String(baseUrl || '/').replace(/\/?$/, '/');
  const topic = cleanResearchTopic(query) || 'Cybercrime awareness India';
  const q = topic.toLowerCase();

  let mediaFile: string | undefined;
  let visualTitle: string | undefined;

  if (/\b(upi|qr|paytm|gpay|phonepe|refund)\b/.test(q)) {
    mediaFile = 'ch2-upi-ref.jpg';
    visualTitle = 'Ch. 02 · UPI & QR Safety Visual';
  } else if (/\b(customer care|helpline|support scam)\b/.test(q)) {
    mediaFile = 'ch3-care-ref.jpg';
    visualTitle = 'Ch. 03 · Fake Customer Care Visual';
  } else if (/\b(deepfake|voice\s*clon|synthetic deception)\b/.test(q)) {
    mediaFile = 'ch8-ai-ref.jpg';
    visualTitle = 'Ch. 08 · AI & Deepfake Deception Visual';
  } else if (/\b(phish|sms|link|kyc)\b/.test(q)) {
    mediaFile = 'ch1-phishing-ref.jpg';
    visualTitle = 'Ch. 01 · Phishing Defense Visual';
  } else if (/\b(digital arrest|impersonat|police|cbi|parcel|customs)\b/.test(q)) {
    mediaFile = 'ch6-impersonation-ref.jpg';
    visualTitle = 'Ch. 06 · Impersonation & Digital Arrest Visual';
  } else if (/\b(job|internship|scholarship|task scam|telegram)\b/.test(q)) {
    mediaFile = 'ch4-job-ref.jpg';
    visualTitle = 'Ch. 04 · Job & Scholarship Trap Visual';
  } else if (/\b(otp|anydesk|remote|screen share|apk)\b/.test(q)) {
    mediaFile = 'ch5-otp-ref.jpg';
    visualTitle = 'Ch. 05 · OTP & Remote Access Protection';
  } else if (/\b(investment|stock|crypto|trading)\b/.test(q)) {
    mediaFile = 'ch7-investment-ref.jpg';
    visualTitle = 'Ch. 07 · Investment Fraud Warning Visual';
  } else if (/\b(bengaluru|bangalore|karnataka|cybercrime|scam|fraud)\b/.test(q)) {
    mediaFile = 'ch1-phishing-ref.jpg';
    visualTitle = 'CyberShield Threat Reference Visual';
  }

  return {
    topic,
    youtubeTitle: `YouTube Videos: ${topic}`,
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topic} explained`)}`,
    googleImagesTitle: `Google Images: ${topic}`,
    googleImagesUrl: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(topic)}`,
    wikipediaTitle: `Wikipedia: ${topic}`,
    wikipediaUrl: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(topic)}`,
    latestNewsTitle: `Latest News: ${topic}`,
    latestNewsUrl: `https://www.google.com/search?tbm=nws&q=${encodeURIComponent(topic)}`,
    thumbnailUrl: mediaFile ? `${cleanBase}media/${mediaFile}` : undefined,
    visualTitle,
  };
}
