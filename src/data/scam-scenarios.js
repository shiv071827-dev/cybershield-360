/**
 * Scam Lab Investigation Scenarios
 * ---------------------------------------------------------------------------
 * Add new scenarios to SCAM_SCENARIOS to extend the interactive Scam Lab
 * without modifying UI or scoring logic.
 */

export const SCAM_VERDICTS = [
  { id: 'safe', label: 'SAFE' },
  { id: 'suspicious', label: 'SUSPICIOUS' },
  { id: 'fraudulent', label: 'FRAUDULENT' },
];

export const SCAM_SCENARIOS = [
  {
    id: 'phishing-bank-kyc',
    category: 'Phishing & Urgent Link',
    channel: 'SMS Alert',
    sender: 'AX-BNKALT',
    timestamp: 'Today · 10:14 AM',
    messageTitle: 'Urgent Account Restriction Notice',
    messageBody:
      'Dear Customer, your bank KYC has expired. Your account will be suspended within 2 hours. Update immediately to avoid permanent block:',
    messageLink: 'http://secure-kyc-update-verify.com/login',
    redFlagTags: ['2-hour countdown', 'Unencrypted http://', 'Lookalike domain'],
    correctVerdict: 'fraudulent',
    warningSigns: [
      'Artificial 2-hour deadline designed to trigger panic.',
      'Unfamiliar domain ("secure-kyc-update-verify.com") instead of an official bank website.',
      'Uses unencrypted "http://" and requests login over an SMS link.',
    ],
    whyDangerous:
      'This link opens a lookalike banking login page controlled by attackers. Any password, card detail, or OTP entered there is captured immediately.',
    whatToDo:
      'Do not tap the link. Open your official banking app directly or visit your branch to check your KYC status.',
  },
  {
    id: 'upi-refund-qr',
    category: 'UPI & QR Fraud',
    channel: 'Messaging App',
    sender: 'Buyer (+91 98XXX XX412)',
    timestamp: 'Today · 11:02 AM',
    messageTitle: 'Advance Payment Confirmation',
    messageBody:
      'I have sent ₹4,500 for your item. Scan this QR code and enter your UPI PIN to receive the amount directly into your bank account.',
    messageLink: 'QR Code Attachment · "Receive ₹4,500"',
    redFlagTags: ['QR to receive money', 'Requests UPI PIN'],
    correctVerdict: 'fraudulent',
    warningSigns: [
      'Claims you must scan a QR code to receive incoming money.',
      'Asks you to enter your UPI PIN to accept funds.',
    ],
    whyDangerous:
      'UPI QR codes and PIN prompts only authorize outgoing payments. Scanning and entering your PIN transfers ₹4,500 out of your account.',
    whatToDo:
      'Refuse to scan the QR code or enter your PIN. Incoming UPI transfers arrive automatically without PIN entry.',
  },
  {
    id: 'suspicious-parcel-fee',
    category: 'Delivery Link Trap',
    channel: 'Email',
    sender: 'support@postal-track-notice.info',
    timestamp: 'Today · 12:35 PM',
    messageTitle: 'Package Held — ₹15 Redelivery Fee Required',
    messageBody:
      'Your parcel #IN-88412 could not be delivered due to an incomplete address. Pay a ₹15 redelivery fee within 12 hours or it will be returned.',
    messageLink: 'https://bit.ly/parcel-redelivery-check',
    redFlagTags: ['Generic .info sender', 'Shortened bit.ly URL', 'Small payment bait'],
    correctVerdict: 'suspicious',
    warningSigns: [
      'Generic ".info" sender domain rather than an official courier address.',
      'Shortened "bit.ly" URL hides the true destination site.',
      'Tiny ₹15 fee is commonly used to steal full debit/credit card details.',
    ],
    whyDangerous:
      'Small fee traps lead to fake checkout forms that capture your card number, CVV, and OTP for unauthorized high-value charges.',
    whatToDo:
      'Never pay via shortened links. Track expected deliveries directly on the courier’s official website.',
  },
  {
    id: 'fake-job-fee',
    category: 'Job & Scholarship Scam',
    channel: 'Email',
    sender: 'hr-careers-desk@gmail.com',
    timestamp: 'Today · 02:10 PM',
    messageTitle: 'Congratulations! Selected for Campus Internship',
    messageBody:
      'You are shortlisted without interview for a ₹35,000/month remote internship. Pay a refundable ₹950 registration fee via UPI today to receive your offer letter.',
    messageLink: 'UPI ID: hrdesk99@okaxis · Fee: ₹950',
    redFlagTags: ['Free Gmail sender', 'Selected without interview', 'Upfront registration fee'],
    correctVerdict: 'fraudulent',
    warningSigns: [
      'Uses a free "@gmail.com" address instead of an official corporate domain.',
      'Promises high salary with zero interview process.',
      'Demands an upfront registration fee to release an offer.',
    ],
    whyDangerous:
      'Genuine employers and government scholarship programs never ask candidates to pay money to receive an offer or stipend.',
    whatToDo:
      'Ignore the payment demand and verify openings strictly on the company’s official website or university placement cell.',
  },
  {
    id: 'safe-bank-statement',
    category: 'Official Security Alert',
    channel: 'Official App & SMS',
    sender: 'Official Bank Alert',
    timestamp: 'Today · 03:20 PM',
    messageTitle: 'Monthly e-Statement Ready in Official App',
    messageBody:
      'Your monthly account statement is now available. For your security, this alert contains no clickable login links. Log in using your official bank app to view.',
    messageLink: 'No external link · Verify directly inside official app',
    redFlagTags: ['No external link', 'No urgency or PIN request'],
    correctVerdict: 'safe',
    warningSigns: [
      'Contains no clickable login URLs or shortened links.',
      'Does not ask for passwords, OTPs, UPI PINs, or urgent payments.',
      'Directs you to open your own trusted banking application.',
    ],
    whyDangerous:
      'This message follows safe security practices: zero external links, zero credential requests, and no panic countdown.',
    whatToDo:
      'Safe to read. When checking statements, always open your official banking app from your home screen.',
  },
];
