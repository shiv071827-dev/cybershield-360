/**
 * CYBERSHIELD 360 — Structured 8-Chapter Curriculum, Age Modes & Guide Data
 * ---------------------------------------------------------------------------
 * Decoupled from Three.js rendering and UI components.
 */

const BASE_URL = String(import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const HERO_CONTENT = {
  id: 'hero',
  eyebrow: 'CYBERSHIELD 360',
  title: 'CYBERSHIELD',
  titleAccent: '360',
  tagline: 'Your Digital World. Your Shield.',
  supporting: 'Understand digital threats. Recognize fraud. Stay protected.',
  primaryCta: 'Explore Cyber Threats',
  secondaryCta: 'Enter Scam Lab',
  trustPillars: [
    { label: '8 Threat Chapters', detail: 'Phishing, UPI, Fake Support & AI' },
    { label: 'Scam Lab Workspace', detail: 'Practice inspecting real fraud cues' },
    { label: 'Junior · Student · Senior', detail: 'Tailored guidance for every citizen' },
  ],
};

export const AUDIENCE_MODES = [
  {
    id: 'junior',
    label: 'Junior Mode',
    ageRange: 'Ages 8–13',
    summary: 'Clear, calm rules for gaming links, unknown messages, and never sharing family OTPs.',
  },
  {
    id: 'student',
    label: 'Student Mode',
    ageRange: 'Ages 14–24',
    summary: 'Focuses on fake scholarship fees, internship traps, QR refunds, and cloned accounts.',
  },
  {
    id: 'senior',
    label: 'Senior Mode',
    ageRange: 'Ages 55+',
    summary: 'Step-by-step verification for bank calls, KYC links, UPI PIN safety, and pension alerts.',
  },
];

export const EXPLORE_HUB_CONTENT = {
  id: 'explore',
  eyebrow: 'CURRICULUM OVERVIEW',
  heading: 'Eight Digital Threats Every Citizen Should Recognize',
  intro:
    'Cyber fraud rarely relies on breaking into your phone—it relies on tricking you into clicking, paying, or sharing a code under pressure. Choose your reading perspective and explore each chapter.',
  bgVideo: `${BASE_URL}media/cyber-scene.mp4`,
  bgPoster: `${BASE_URL}media/guide-horizon-ref.jpg`,
};

export const CHAPTERS = [
  {
    id: 'chapter-phishing',
    number: '01',
    theme: 'dark',
    eyebrow: 'CHAPTER 01 · MESSAGE & LINK DECEPTION',
    title: 'PHISHING & SUSPICIOUS LINKS',
    subtitle: 'How a harmless-looking alert redirects you to a counterfeit trap.',
    explanation:
      'Fraudsters send urgent SMS, email, or messaging alerts pretending to be your bank, delivery courier, or school portal. The link leads to a lookalike login page built to capture passwords and OTPs.',
    modeNotes: {
      junior: 'Never click links promising free game coins or rewards—ask a parent or guardian first.',
      student: 'Watch for fake delivery fees, university portal warnings, and shortened bit.ly links.',
      senior: 'Banks do not suspend accounts via SMS links. Always call your branch or open the official app.',
    },
    sequence: [
      { step: '1. Trusted Mask', detail: 'Message arrives claiming "Your account will be blocked in 24 hours."' },
      { step: '2. Hidden Red Flag', detail: 'Sender address or URL uses odd spelling or unencrypted http://.' },
      { step: '3. Counterfeit Destination', detail: 'Link opens a cloned page asking for your login and OTP.' },
      { step: '4. Safe Verification', detail: 'Ignore the link—open the official app or website directly.' },
    ],
    warningSigns: [
      'Unexpected delivery, reward, or KYC suspension notices',
      'Lookalike domains, extra hyphens, or shortened links',
      'Countdown pressure demanding action within hours',
      'Login forms requesting passwords, cards, or OTPs',
    ],
    protectionSteps: [
      'Inspect the full sender domain before tapping any URL.',
      'Open your official app separately instead of using message links.',
      'Enable two-factor authentication on email and banking accounts.',
    ],
    safetyTip: 'Never open unexpected links without independently verifying the sender and destination.',
    media: {
      video: `${BASE_URL}media/ch1-phishing.mp4`,
      poster: `${BASE_URL}media/ch1-phishing-ref.jpg`,
      alt: 'Smartphone receiving a suspicious phishing link notification',
      has3D: true,
    },
  },
  {
    id: 'chapter-upi',
    number: '02',
    theme: 'light',
    eyebrow: 'CHAPTER 02 · PAYMENT SAFETY',
    title: 'UPI & QR PAYMENT FRAUD',
    subtitle: 'Receiving money never requires scanning a QR code or entering your UPI PIN.',
    explanation:
      'Instant digital payments are irreversible once authorized. Scammers exploit confusion by sending fake "Collect" requests or QR codes disguised as cashback or marketplace payments—tricking you into sending money out.',
    modeNotes: {
      junior: 'Never approve a payment screen or share a parent’s UPI PIN to claim a prize.',
      student: 'When selling books, bikes, or electronics online, never scan a buyer’s QR code to receive money.',
      senior: 'Entering your UPI PIN always sends money out of your bank account—never into it.',
    },
    sequence: [
      { step: 'Receiving Money', detail: 'Funds arrive automatically—NO QR scan and NO UPI PIN required.' },
      { step: 'Collect Trap', detail: 'Scammer sends a payment request labeled "Approve to Receive ₹2,500".' },
      { step: 'PIN Authorization', detail: 'Entering your 4 or 6-digit UPI PIN immediately debits your bank.' },
      { step: 'Safe Habit', detail: 'Verify actual bank balance inside your own banking app, never screenshots.' },
    ],
    warningSigns: [
      'Anyone asking you to scan a QR code to receive a refund or prize',
      'Incoming "Collect" requests with urgent instructions to enter PIN',
      'Cropped or edited "Payment Successful" screenshots from strangers',
      'Requests to share OTPs or screen-share during a payment',
    ],
    protectionSteps: [
      'Decline any unexpected Collect request immediately.',
      'Verify received funds inside your official bank statement, not SMS/screenshots.',
      'Keep your UPI PIN strictly private—even from callers claiming to be support.',
    ],
    safetyTip: 'Receiving money does not require entering your UPI PIN.',
    media: {
      video: `${BASE_URL}media/ch2-upi-payment.mp4`,
      poster: `${BASE_URL}media/ch2-upi-ref.jpg`,
      alt: 'Smartphone payment verification contrasting receive versus send',
      has3D: true,
    },
  },
  {
    id: 'chapter-care',
    number: '03',
    theme: 'dark',
    eyebrow: 'CHAPTER 03 · SUPPORT IMPERSONATION',
    title: 'FAKE CUSTOMER CARE SCAMS',
    subtitle: 'Verify helpline numbers from official apps—never random search ads.',
    explanation:
      'Scammers plant fake helpline numbers in search results and social media comments. When you call for help with a failed order or bank issue, the fake agent asks you to install a remote-access app or share card details.',
    modeNotes: {
      junior: 'Only let parents contact official support inside verified apps.',
      student: 'Never search Google for wallet or delivery helplines—use the Help section inside the app.',
      senior: 'Real bank staff never ask you to download screen-sharing apps like AnyDesk or QuickSupport.',
    },
    sequence: [
      { step: '1. Search Trap', detail: 'Victim looks up a courier or bank helpline online and dials a fake ad.' },
      { step: '2. False Authority', detail: 'Caller sounds polite and asks for ticket ID or transaction reference.' },
      { step: '3. Remote Help Bait', detail: 'Agent instructs victim to install remote-control or submit a "verification" fee.' },
      { step: '4. Official Channel', detail: 'Hang up and dial only the toll-free number printed on your card or official app.' },
    ],
    warningSigns: [
      'Mobile phone numbers posing as official customer care centers',
      'Agents insisting you install screen-sharing apps to "process a refund"',
      'Requests for full card number, CVV, or live OTP during a support call',
    ],
    protectionSteps: [
      'Look up support numbers strictly inside the official app or website (.gov.in / official domain).',
      'End any call immediately if asked to share your screen or install an APK.',
      'Never transfer a small "test amount" to unlock a refund.',
    ],
    safetyTip: 'Official customer care never needs remote access to your phone or your OTP.',
    media: {
      video: `${BASE_URL}media/ch3-customer-care.mp4`,
      poster: `${BASE_URL}media/ch3-care-ref.jpg`,
      alt: 'Smartphone receiving a spoofed customer support call',
      has3D: false,
    },
  },
  {
    id: 'chapter-job',
    number: '04',
    theme: 'light',
    eyebrow: 'CHAPTER 04 · STUDENT & CAREER TRAPS',
    title: 'JOB & SCHOLARSHIP SCAMS',
    subtitle: 'Genuine employers and scholarship boards never charge fees to release an offer.',
    explanation:
      'Targeting Indian students and job seekers, scammers send fake offer letters or national scholarship approvals and demand a "registration", "document verification", or "laptop security" fee before joining.',
    modeNotes: {
      junior: 'Watch out for fake school competition certificates asking parents for processing fees.',
      student: 'Verify all internships and scholarships on official university portals or scholarships.gov.in.',
      senior: 'Remind children and grandchildren that legitimate companies never ask recruits to pay for interviews.',
    },
    sequence: [
      { step: '1. Dream Offer', detail: 'Unsolicited email or message promises high-paying remote work or scholarship.' },
      { step: '2. Verification Portal', detail: 'Lookalike portal displays your name to build false confidence.' },
      { step: '3. Upfront Fee Demand', detail: 'Asks for ₹499–₹5,000 for "ID card, training kit, or refundable deposit".' },
      { step: '4. Official Check', detail: 'Confirm directly on the employer’s official careers page or government portal.' },
    ],
    warningSigns: [
      'Guaranteed job or scholarship without an official interview or verified application',
      'Recruiter emailing from free Gmail/Outlook addresses instead of company domains',
      'Any demand for registration, training, or refundable security fees via UPI',
    ],
    protectionSteps: [
      'Verify scholarships solely on official portals such as scholarships.gov.in.',
      'Check recruiter email domains and cross-verify on the company’s official careers site.',
      'Never pay money to receive salary, stipends, or grant disbursements.',
    ],
    safetyTip: 'If an offer says "You are hired—just pay a fee," walk away immediately.',
    media: {
      video: `${BASE_URL}media/ch4-job-scholarship.mp4`,
      poster: `${BASE_URL}media/ch4-trap-ref.jpg`,
      alt: 'Deceptive job offer puzzle bait above a hidden trap',
      secondaryImage: `${BASE_URL}media/ch4-job-ref.jpg`,
      has3D: false,
    },
  },
  {
    id: 'chapter-otp',
    number: '05',
    theme: 'dark',
    eyebrow: 'CHAPTER 05 · ACCOUNT TAKEOVER PREVENTION',
    title: 'OTP, PIN & REMOTE ACCESS',
    subtitle: 'One shared code or screen-sharing session hands over your entire digital vault.',
    explanation:
      'One-Time Passwords (OTPs) and screen-sharing permissions are the final gate protecting your bank and messaging accounts. Attackers invent emergencies—like SIM blocking or electricity disconnection—to make you read out an OTP or grant remote access.',
    modeNotes: {
      junior: 'Never read out text codes sent to a parent’s phone during voice calls or game chats.',
      student: 'Keep SIM lock enabled and avoid installing unverified APK files shared over chats.',
      senior: 'Keep a strict rule: never read an OTP aloud on any phone call, even to a polite caller.',
    },
    sequence: [
      { step: 'Protected Device', detail: 'OTPs stay private; no unknown screen-share apps have permissions.' },
      { step: 'Social Pressure', detail: 'Caller claims your SIM, Aadhaar, or utility connection will cut tonight.' },
      { step: 'Compromised Gate', detail: 'Sharing an OTP or remote code allows attackers to approve transfers.' },
      { step: 'Immediate Defence', detail: 'Disconnect, uninstall unknown remote apps, and alert your bank.' },
    ],
    warningSigns: [
      'Callers asking you to read back a 4 or 6-digit verification SMS',
      'Links prompting downloads of ".apk" files outside official app stores',
      'Requests to forward SMS messages or dial unfamiliar USSD codes (*21*, *401*)',
    ],
    protectionSteps: [
      'Treat every OTP like the physical key to your bank locker—never share it.',
      'Review installed apps periodically and remove unused remote-access tools.',
      'Keep your phone OS and banking apps updated from official stores only.',
    ],
    safetyTip: 'No bank, government office, or courier ever asks for your OTP or remote screen control.',
    media: {
      video: `${BASE_URL}media/cyber-scene.mp4`,
      poster: `${BASE_URL}media/ch5-otp-ref.jpg`,
      alt: 'Protected digital security monitoring interface',
      has3D: false,
    },
  },
  {
    id: 'chapter-impersonation',
    number: '06',
    theme: 'light',
    eyebrow: 'CHAPTER 06 · IDENTITY CLONING',
    title: 'IMPERSONATION SCAMS',
    subtitle: 'A familiar profile photo does not guarantee the person behind the screen is real.',
    explanation:
      'Criminals copy publicly visible profile pictures and names of your friends, bosses, or relatives to create cloned accounts. They message claiming an urgent medical bill or stuck wallet and ask for an immediate transfer.',
    modeNotes: {
      junior: 'If a friend’s account suddenly asks for money or passwords, tell an adult right away.',
      student: 'Watch for cloned Instagram/WhatsApp accounts of professors, seniors, or classmates.',
      senior: 'Always call your relative on their saved phone number before sending emergency money.',
    },
    sequence: [
      { step: '1. Public Photo Cloned', detail: 'Attacker copies a friend’s or manager’s profile picture onto a new number.' },
      { step: '2. Urgent Story', detail: 'Messages: "My UPI isn’t working—send ₹10,000 now, I’ll return tonight."' },
      { step: '3. New Payment ID', detail: 'Provides a stranger’s UPI ID claiming it belongs to a shop or hospital.' },
      { step: '4. Voice Verification', detail: 'Hang up and call the person’s original saved number to verify.' },
    ],
    warningSigns: [
      'A known contact messaging from a "new number" with an immediate money request',
      'Excuse refusing a quick phone call ("in a meeting, can’t talk, urgent!")',
      'Recipient bank name in UPI differs from your friend or family member’s name',
    ],
    protectionSteps: [
      'Call the person directly on their existing saved number before transferring.',
      'Lock down social profile photos and friend lists to contacts only.',
      'Check the verified banking name shown before entering your UPI PIN.',
    ],
    safetyTip: 'Always verify emergency money requests with a direct phone call to the saved number.',
    media: {
      image: `${BASE_URL}media/ch6-impersonation-ref.jpg`,
      alt: 'Anonymous attacker holding a smartphone behind binary code',
      has3D: false,
    },
  },
  {
    id: 'chapter-investment',
    number: '07',
    theme: 'dark',
    eyebrow: 'CHAPTER 07 · FINANCIAL DECEPTION',
    title: 'INVESTMENT & PROFIT SCAMS',
    subtitle: 'Guaranteed daily returns and fake profit dashboards are built to trap your savings.',
    explanation:
      'Fraudulent trading groups on messaging apps display fabricated charts showing massive gains. After allowing one tiny withdrawal to earn trust, scammers convince victims to invest large savings—then freeze withdrawals and demand "tax fees".',
    modeNotes: {
      junior: 'Watch out for "double your money" schemes advertised on video streams and chat groups.',
      student: 'Avoid "task-based" part-time liking/review jobs promising quick daily payouts after deposits.',
      senior: 'Protect retirement savings: legitimate regulated investments never promise guaranteed high returns.',
    },
    sequence: [
      { step: '1. High-Return Hook', detail: 'Group advertises "15% weekly profit" with fake celebrity endorsements.' },
      { step: '2. Simulated Gains', detail: 'Custom app displays fabricated green profit numbers rising every hour.' },
      { step: '3. Escalating Deposits', detail: 'Victim invests larger amounts; withdrawal suddenly locks behind "tax fees".' },
      { step: '4. Safe Check', detail: 'Verify brokers strictly on official SEBI / RBI registered registries.' },
    ],
    warningSigns: [
      'Promises of guaranteed, risk-free, or unusually high daily/weekly returns',
      'Pressure to install unverified trading apps from links outside official stores',
      'Demands to pay extra "withdrawal tax" or "unlock fee" to access your own money',
    ],
    protectionSteps: [
      'Verify any investment advisor or broker on official regulatory registries (SEBI/RBI).',
      'Leave unsolicited "VIP stock tip" or paid-task messaging groups immediately.',
      'Never borrow money or liquidate savings for unverified online schemes.',
    ],
    safetyTip: 'If returns sound guaranteed and effortless, the profit chart is staged.',
    media: {
      image: `${BASE_URL}media/ch7-investment-ref.jpg`,
      alt: 'Shattered glass cylinder of coins surrounded by crashing red stock charts',
      has3D: false,
    },
  },
  {
    id: 'chapter-ai',
    number: '08',
    theme: 'light',
    eyebrow: 'CHAPTER 08 · SYNTHETIC MEDIA',
    title: 'AI & SYNTHETIC DECEPTION',
    subtitle: 'Cloned voices and deepfake video calls require independent verification.',
    explanation:
      'Modern AI tools can clone a family member’s voice from short social media clips or generate realistic video calls of executives and officials. Scammers pair cloned voices with panic—claiming an arrest or accident—to bypass rational checks.',
    modeNotes: {
      junior: 'Agree on a secret family code word that only real family members know.',
      student: 'Double-check shocking viral clips or urgent voice notes before sharing or acting.',
      senior: 'If a caller sounds like a relative in trouble or a "digital arrest" officer, hang up and call family.',
    },
    sequence: [
      { step: '1. Voice Sample Cloned', detail: 'Short public audio clip is used to synthesize a familiar voice.' },
      { step: '2. High-Stress Scenario', detail: 'Caller fakes an accident or "digital arrest" demanding immediate transfer.' },
      { step: '3. Synthetic Tell-Tales', detail: 'Unnatural pauses, rigid lip-sync, or refusal to answer a personal question.' },
      { step: '4. Independent Proof', detail: 'Hang up, call the real person back, and verify with a family safe word.' },
    ],
    warningSigns: [
      'Urgent voice or video calls demanding secrecy and instant money transfers',
      'Threats of "digital arrest" on video call—Indian law enforcement never conducts arrests via video',
      'Robotic cadence, lip-audio lag, or refusal to answer a simple personal question',
    ],
    protectionSteps: [
      'Establish a private family verification phrase for emergencies.',
      'Remember: police and courts never demand money over video calls ("digital arrest" is always a scam).',
      'Hang up and contact your relative or local police station independently.',
    ],
    safetyTip: 'A familiar voice on a call is no longer proof—verify calmly through a second channel.',
    media: {
      image: `${BASE_URL}media/ch8-ai-ref.jpg`,
      secondaryImage: `${BASE_URL}media/ch8-wireframe-ref.jpg`,
      alt: 'Half-human half-wireframe face with synthetic voice waveform',
      has3D: false,
    },
  },
];

export const SAFETY_GUIDE_CONTENT = {
  id: 'safety-guide',
  eyebrow: 'DIGITAL SAFETY CENTRE',
  heading: 'What To Do When Something Feels Wrong',
  intro:
    'Whether you only noticed a suspicious message or already shared sensitive details, acting calmly in the first few minutes protects your accounts.',
  image: `${BASE_URL}media/guide-horizon-ref.jpg`,
  steps: [
    {
      number: '01',
      title: 'Pause & Disconnect',
      detail: 'Stop replying, close the link, or hang up the call. Scammers depend on keeping you rushed.',
    },
    {
      number: '02',
      title: 'Lock Financial Access',
      detail: 'Call your bank’s official number on the back of your card to freeze UPI, net-banking, or cards immediately.',
    },
    {
      number: '03',
      title: 'Preserve Evidence',
      detail: 'Take screenshots of the message, sender ID, phone number, URL, and transaction reference (UTR).',
    },
    {
      number: '04',
      title: 'Report Immediately',
      detail: 'Dial 1930 (India National Cyber Crime Helpline) within the golden hour or file at cybercrime.gov.in.',
    },
  ],
  helplines: [
    {
      title: 'National Cyber Crime Helpline (India)',
      value: 'Dial 1930',
      href: 'tel:1930',
      detail: '24×7 toll-free reporting for financial cyber fraud.',
    },
    {
      title: 'National Cyber Crime Portal',
      value: 'cybercrime.gov.in',
      href: 'https://cybercrime.gov.in/',
      detail: 'Official Government of India portal to lodge online cyber complaints.',
    },
    {
      title: 'CERT-In / Sanchar Saathi',
      value: 'sancharsaathi.gov.in',
      href: 'https://sancharsaathi.gov.in/',
      detail: 'Report suspected fraud communications (Chakshu) and block lost devices.',
    },
  ],
};

export const COMMUNITY_CONTENT = {
  id: 'community',
  eyebrow: 'COMMUNITY AWARENESS',
  heading: 'Building Safer Digital Habits Together',
  intro:
    'Cyber safety works best when knowledge is shared across generations—helping children, parents, and elders stay confident online.',
  programs: [
    {
      title: 'Family Sunday Check-In',
      audience: 'Parents & Senior Citizens',
      detail: 'Spend 10 minutes reviewing unknown apps, UPI limits, and privacy settings on family phones.',
    },
    {
      title: 'Student Campus Briefings',
      audience: 'Schools & Colleges',
      detail: 'Share Chapter 04 (Job & Scholarship Traps) and Scam Lab exercises during student orientations.',
    },
    {
      title: 'Neighborhood Scam Alerts',
      audience: 'Local Communities',
      detail: 'When you spot a new phishing or fake courier text, warn neighbors so others don’t fall for it.',
    },
  ],
};

export const SAFETY_PROMISE_CONTENT = {
  id: 'safety-promise',
  eyebrow: 'YOUR PROTECTION PLEDGE',
  heading: 'Your First Line of Defence Is Awareness.',
  supporting: 'Learn to recognize threats. Make safer decisions. Help protect others.',
  cta: 'Start Learning',
  secondaryCta: 'Enter Scam Lab',
  bgVideo: `${BASE_URL}media/shield-environment.mp4`,
  pillars: [
    { title: 'Pause', detail: 'Resist urgent pressure from callers or links.' },
    { title: 'Verify', detail: 'Confirm senders and payment direction independently.' },
    { title: 'Protect', detail: 'Never share OTPs, UPI PINs, or remote access.' },
    { title: 'Report', detail: 'Dial 1930 or visit cybercrime.gov.in promptly.' },
  ],
};
