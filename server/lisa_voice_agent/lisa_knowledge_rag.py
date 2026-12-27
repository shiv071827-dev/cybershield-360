"""Source-grounded CyberShield 360 retrieval, follow-up coreference, and rolling memory for LISA."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

CHAPTER_INDEX: list[dict[str, Any]] = [
    {
        "id": "chapter-phishing",
        "number": 1,
        "title": "Phishing & Suspicious Links",
        "keywords": [
            ("phishing", 4), ("phish", 4), ("bit.ly", 3), ("suspicious link", 4), ("link", 2),
            ("url", 2), ("domain", 3), ("sms", 1), ("email", 1), ("kyc", 1), ("login", 1),
            ("website", 1), ("click", 1), ("फ़िशिंग", 4), ("फ़िशिंग", 4), ("लिंक", 2), ("ಫಿಶಿಂಗ್", 4), ("ಲಿಂಕ್", 2),
        ],
        "verified_fact": (
            "Banks and government portals never require urgent KYC updates through shortened links "
            "(like bit.ly or .xyz/.top domains)."
        ),
        "explanation": (
            "Phishing messages mimic urgency—such as an expired KYC or blocked account—to trick you "
            "into typing logins or card details on a lookalike website."
        ),
        "example": (
            "An SMS saying 'Your bank account will freeze tonight, update KYC at tiny-link.xyz/kyc' "
            "leads to a fake login form built to steal credentials."
        ),
        "steps": [
            "Do not tap urgent SMS, email, or WhatsApp links.",
            "Open the bank or government portal manually via its saved bookmark or official app.",
            "Forward suspicious SMS/calls on Sanchar Saathi Chakshu (sancharsaathi.gov.in).",
        ],
        "compare_with": "chapter-upi",
        "sources": ["I4C cybercrime.gov.in", "CERT-In cert-in.org.in", "Sanchar Saathi sancharsaathi.gov.in"],
    },
    {
        "id": "chapter-upi",
        "number": 2,
        "title": "UPI & QR Code Payment Fraud",
        "keywords": [
            "upi", "qr", "pin", "pay", "collect", "refund", "cashback", "scan", "money",
            "olx", "receive", "यूपीआई", "पिन", "क्यूआर", "ಯುಪಿಐ", "ಪಿನ್", "ಕ್ಯೂಆರ್",
        ],
        "verified_fact": (
            "Per NPCI UPI rules, entering your UPI PIN or scanning a payment QR code ALWAYS debits "
            "money from your account—you NEVER need a PIN or QR scan to receive money."
        ),
        "explanation": (
            "Scammers send a 'Collect Request' or refund QR code disguised as cashback, prize money, "
            "or buyer advance payments on resale sites."
        ),
        "example": (
            "An OLX buyer sends a QR code saying 'Scan this and enter your UPI PIN to receive 5,000 "
            "rupees'; entering the PIN immediately debits 5,000 rupees from the seller."
        ),
        "steps": [
            "Decline any unexpected UPI Collect Request immediately.",
            "Never enter your UPI PIN to receive refunds, cashbacks, or buyer payments.",
            "If money is wrongly debited, call 1930 and alert your bank immediately.",
        ],
        "compare_with": "chapter-otp",
        "sources": ["NPCI npci.org.in", "RBI Sachet sachet.rbi.org.in", "I4C Helpline 1930"],
    },
    {
        "id": "chapter-care",
        "number": 3,
        "title": "Fake Customer Care & Helplines",
        "keywords": [
            "customer", "care", "helpline", "support", "toll", "search", "google number",
            "कस्टमर", "हेल्पलाइन", "ಸಹಾಯವಾಣಿ",
        ],
        "verified_fact": (
            "Genuine bank and payment customer care agents never ask for your PIN, OTP, CVV, or a "
            "screen-sharing app to process a refund."
        ),
        "explanation": (
            "Fraudsters post fake helpline numbers on web search ads, maps listings, and social posts "
            "so callers unknowingly reach a scam desk."
        ),
        "example": (
            "Searching for a courier or wallet helpline and calling a fake listing leads an imposter to "
            "ask for a 10-rupee verification transfer plus your OTP."
        ),
        "steps": [
            "Use only the official helpline printed on the back of your card or inside the official app.",
            "Hang up immediately if a 'support agent' requests OTPs, PINs, or AnyDesk.",
            "Report fake helpline numbers via sancharsaathi.gov.in or 1930.",
        ],
        "compare_with": "chapter-otp",
        "sources": ["RBI Customer Safety Guidance", "Sanchar Saathi sancharsaathi.gov.in", "I4C 1930"],
    },
    {
        "id": "chapter-job",
        "number": 4,
        "title": "Job, Internship & Scholarship Scams",
        "keywords": [
            "job", "scholarship", "internship", "offer", "fee", "salary", "stipend", "deposit",
            "नौकरी", "छात्रवृत्ति", "इंटर्नशिप", "ಉದ್ಯೋಗ", "ವಿದ್ಯಾರ್ಥಿವೇತನ",
        ],
        "verified_fact": (
            "Legitimate companies and official government portals (like scholarships.gov.in) do not charge "
            "refundable registration deposits or laptop fees via personal UPI accounts."
        ),
        "explanation": (
            "Fake recruiters pressure students with short deadlines, fake offer PDFs, and recurring small "
            "processing or 'training kit' fees that escalate over time."
        ),
        "example": (
            "A WhatsApp message promises a paid remote internship after paying a 999-rupee ID-card "
            "registration deposit on a personal UPI ID, then vanishes."
        ),
        "steps": [
            "Verify internships and jobs on the company's official career domain or university placement cell.",
            "Check government scholarships only on official portals such as scholarships.gov.in.",
            "Never transfer registration fees to personal UPI IDs.",
        ],
        "compare_with": "chapter-investment",
        "sources": ["I4C cybercrime.gov.in", "National Scholarship Portal scholarships.gov.in"],
    },
    {
        "id": "chapter-otp",
        "number": 5,
        "title": "OTP, SIM Swap & Remote-Access Traps",
        "keywords": [
            ("anydesk", 5), ("quicksupport", 5), ("teamviewer", 5), ("remote access", 5),
            ("screen sharing", 5), ("otp", 4), ("sim swap", 4), ("ussd", 4), ("apk", 3),
            ("remote", 3), ("screen", 2), ("aadhaar", 2), ("sim", 2), ("password", 2),
            ("ओटीपी", 4), ("रिमोट", 4), ("ಒಟಿಪಿ", 4), ("ರಿಮೋಟ್", 4),
        ],
        "verified_fact": (
            "Under RBI and NPCI rules, an OTP authorizes a transaction or device takeover—never share an OTP "
            "or install remote-control apps (AnyDesk, TeamViewer, QuickSupport) for callers."
        ),
        "explanation": (
            "Remote-access tools let attackers see your notifications and screen live, while unexpected USSD "
            "dial codes or SIM loss can divert SMS alerts and calls."
        ),
        "example": (
            "A caller claims your KYC needs QuickSupport installation; once installed, they watch your "
            "bank OTP appear on your screen and drain funds."
        ),
        "steps": [
            "Uninstall any unverified APK or screen-sharing app immediately and turn off Wi-Fi/mobile data.",
            "Never dial unknown *21* or forwarding USSD codes sent by callers.",
            "If your phone is lost or SIM suddenly stops working, block IMEI/SIM on sancharsaathi.gov.in.",
        ],
        "compare_with": "chapter-care",
        "sources": ["RBI & NPCI Security Rules", "CERT-In cert-in.org.in", "Sanchar Saathi CEIR sancharsaathi.gov.in"],
    },
    {
        "id": "chapter-impersonation",
        "number": 6,
        "title": "Social Media & Account Impersonation",
        "keywords": [
            "impersonat", "friend", "boss", "relative", "photo", "whatsapp", "instagram",
            "telegram", "clone account", "नकली", "दोस्त", "ಸೋಗು", "ಸ್ನೇಹಿತ",
        ],
        "verified_fact": (
            "Always verify sudden money requests from a friend's, relative's, or manager's WhatsApp/social "
            "profile by calling their real saved number independently."
        ),
        "explanation": (
            "Scammers copy a familiar display photo and name on a new number or hacked account, creating an "
            "emotional hospital or travel emergency."
        ),
        "example": (
            "A WhatsApp message using your friend's photo says 'Phone damaged, new number—send 8,000 "
            "rupees urgently'; calling their real number proves it is fake."
        ),
        "steps": [
            "Call the person on their previously saved phone number before transferring any money.",
            "Enable Two-Step Verification PIN on WhatsApp, Instagram, and email.",
            "Report impersonation profiles inside the app and warn contacts.",
        ],
        "compare_with": "chapter-ai",
        "sources": ["I4C cybercrime.gov.in", "CERT-In Social Account Safety cert-in.org.in"],
    },
    {
        "id": "chapter-investment",
        "number": 7,
        "title": "Investment, Task & Loan App Scams",
        "keywords": [
            "invest", "profit", "stock", "trading", "double", "task", "vip", "loan",
            "sebi", "rbi", "निवेश", "लाभ", "टास्क", "ಹೂಡಿಕೆ", "ಲಾಭ",
        ],
        "verified_fact": (
            "No legitimate SEBI or RBI entity guarantees daily fixed returns or asks for Telegram 'VIP "
            "task' deposits before allowing withdrawals."
        ),
        "explanation": (
            "Task and fake trading apps pay tiny early rewards to build trust, then trap victims into "
            "depositing larger amounts or ask for fake withdrawal 'taxes'."
        ),
        "example": (
            "A Telegram group pays 200 rupees for liking videos, then demands 15,000 rupees for a 'VIP "
            "task' and freezes withdrawals behind endless tax fees."
        ),
        "steps": [
            "Verify investment advisors on sebi.gov.in and lenders on RBI Sachet (sachet.rbi.org.in).",
            "Do not sideload instant-loan APKs that demand contact and photo gallery access.",
            "Stop paying 'withdrawal tax' fees immediately and call 1930 to report the fraud.",
        ],
        "compare_with": "chapter-job",
        "sources": ["RBI Sachet sachet.rbi.org.in", "SEBI sebi.gov.in", "I4C 1930"],
    },
    {
        "id": "chapter-ai",
        "number": 8,
        "title": "AI Voice Cloning & Digital Arrest Scams",
        "keywords": [
            "ai", "deepfake", "voice", "video", "digital arrest", "arrest", "police",
            "cbi", "customs", "clone", "डीपफेक", "डिजिटल अरेस्ट", "ಡೀಪ್‌ಫೇಕ್", "ಡಿಜಿಟಲ್ ಅರೆಸ್ಟ್",
        ],
        "verified_fact": (
            "Per I4C Government of India advisories, police, CBI, customs, or courts NEVER conduct "
            "'digital arrest' over Skype or WhatsApp video, and NEVER demand bail or clearance transfers."
        ),
        "explanation": (
            "Fraudsters use AI voice clones from public clips or staged fake police video studios to "
            "terrify victims into transferring savings under video isolation."
        ),
        "example": (
            "A video caller in a fake police uniform claims your Aadhaar parcel contains illegal items "
            "and orders you not to hang up while transferring money to a 'verification account'."
        ),
        "steps": [
            "Hang up immediately—no real authority keeps you on video lock or asks for clearance transfers.",
            "Verify any family voice-clone call on a separate phone call or agreed family safe-word.",
            "Report suspected digital-arrest threats on 1930 and cybercrime.gov.in.",
        ],
        "compare_with": "chapter-impersonation",
        "sources": ["I4C cybercrime.gov.in", "CERT-In cert-in.org.in", "Sanchar Saathi sancharsaathi.gov.in"],
    },
]

VERIFIED_PUBLIC_AUTHORITIES = (
    "Verified Indian cyber-safety authorities: "
    "I4C Helpline 1930 & cybercrime.gov.in (financial cyber fraud reporting), "
    "Sanchar Saathi sancharsaathi.gov.in (Chakshu suspect comms & CEIR lost mobile blocking), "
    "RBI Sachet sachet.rbi.org.in (bank/lender verification), "
    "NPCI npci.org.in (UPI PIN & Collect safety rules), "
    "CERT-In cert-in.org.in (technical security advisories)."
)

AUDIENCE_NOTES = {
    "junior": "Audience: Child 8-13. Simple warm words, everyday examples, always tell them to check with a parent/trusted adult. Never ask for name, school, or address.",
    "student": "Audience: Student 14-24. Friendly, analytical, practical verification habits.",
    "senior": "Audience: Senior 55+. Calm, respectful, slow clarity, one step at a time, plain terms for OTP/QR/APK.",
}

LANGUAGE_RULES = {
    "en": "Respond in clear spoken English (unless user clearly speaks Hindi or Kannada).",
    "hi": "Respond in clear spoken Hindi using Devanagari script (हिन्दी).",
    "kn": "Respond in clear spoken Kannada using Kannada script (ಕನ್ನಡ).",
}

CHAPTER_BY_ID = {ch["id"]: ch for ch in CHAPTER_INDEX}


def detect_followup_intent(query: str) -> tuple[str | None, int]:
    q = (query or "").strip().lower()
    if not q:
        return None, 0

    if (
        re.search(r"\b(second|2nd|first|1st|third|3rd|last)\s+(point|step|part|one|thing)\b", q)
        or "what did you mean by" in q
        or any(k in q for k in ("दूसरा", "दूसरी", "पहला", "ಎರಡನೇ", "ಮೊದಲನೇ"))
    ):
        idx = 1 if (re.search(r"\b(second|2nd)\b", q) or any(k in q for k in ("दूसरा", "दूसरी", "ಎರಡನೇ"))) else (
            2 if (re.search(r"\b(third|3rd|last)\b", q) or any(k in q for k in ("तीसरा", "ಮೂರನೇ"))) else 0
        )
        return "clarify_point", idx

    if (
        re.search(r"\b(explain\s+(that|it|this)\s+again|say\s+that\s+again|repeat(\s+that)?|simpler|didn'?t\s+understand)\b", q)
        or any(k in q for k in ("फिर से", "दोबारा", "आसान", "ಮತ್ತೊಮ್ಮೆ", "ಸರಳವಾಗಿ"))
    ):
        return "explain_again", 0

    if (
        re.search(r"\b(give(\s+me)?\s+an?\s+example|for example|real\s+case|show\s+an?\s+example|sample)\b", q)
        or any(k in q for k in ("उदाहरण", "मिसाल", "ಉದಾಹರಣೆ"))
    ):
        return "example", 0

    if (
        re.search(r"\b(how is this different|what('?s|\s+is) the difference|compare|\bvs\b|different from)\b", q)
        or any(k in q for k in ("अंतर", "अलग कैसे", "ವ್ಯತ್ಯಾಸ", "ಹೇಗೆ ಭಿನ್ನ"))
    ):
        return "compare", 0

    if (
        re.search(r"\b(what should i do now|what do i do now|next step|already (clicked|paid|shared|sent|installed)|now what)\b", q)
        or any(k in q for k in ("अब क्या", "क्या करूं", "ಏನು ಮಾಡಬೇಕು", "ಮುಂದೆ ಏನು"))
    ):
        return "action_now", 0

    if (
        re.match(r"^(continue|go on|keep going|tell me more|more|next|proceed)\b", q)
        or re.search(r"\b(continue|go on|tell me more)\b", q)
        or any(k in q for k in ("आगे बता", "जारी रख", "ಮುಂದುವರಿಸಿ", "ಇನ್ನಷ್ಟು"))
    ):
        return "continue", 0

    return None, 0


def extract_spoken_points(text: str) -> list[str]:
    clean = (text or "").strip()
    if not clean:
        return []
    parts = [p.strip() for p in re.split(r"(?<=[.!?।])\s+|\n+", clean) if len(p.strip()) > 6]
    return parts


def _matches_keyword(text_low: str, kw: str) -> bool:
    if len(kw) <= 5 and re.fullmatch(r"[a-z0-9.\s-]+", kw):
        return bool(re.search(rf"\b{re.escape(kw)}\b", text_low))
    return kw in text_low


@dataclass
class ConversationMemoryState:
    audience_mode: str = "student"
    language: str = "en"
    active_chapter_id: str | None = None
    previous_chapter_id: str | None = None
    last_assistant_text: str = ""
    last_interrupted: bool = False
    rolling_summary: str = ""
    compressed_count: int = 0
    recent_exchanges: list[dict[str, str]] = field(default_factory=list)

    def retrieve_for_query(self, user_text: str) -> dict[str, Any]:
        q_low = (user_text or "").lower()
        followup_type, point_idx = detect_followup_intent(q_low)

        scored: list[tuple[int, dict[str, Any]]] = []
        for ch in CHAPTER_INDEX:
            score = 0
            for item in ch["keywords"]:
                kw, weight = item if isinstance(item, tuple) else (item, 2)
                if _matches_keyword(q_low, kw):
                    score += weight
            if ch["title"].lower() in q_low:
                score += 4
            if score > 0:
                scored.append((score, ch))
        scored.sort(key=lambda item: item[0], reverse=True)

        if scored:
            primary = scored[0][1]
            if primary["id"] != self.active_chapter_id:
                self.previous_chapter_id = self.active_chapter_id or self.previous_chapter_id
                self.active_chapter_id = primary["id"]
        else:
            primary = CHAPTER_BY_ID.get(self.active_chapter_id or "", CHAPTER_INDEX[0])
            if not self.active_chapter_id:
                self.active_chapter_id = primary["id"]

        partner = None
        if followup_type == "compare":
            partner_id = (
                self.previous_chapter_id
                if self.previous_chapter_id and self.previous_chapter_id != primary["id"]
                else primary["compare_with"]
            )
            partner = CHAPTER_BY_ID.get(partner_id)

        last_points = extract_spoken_points(self.last_assistant_text)
        target_point = (
            last_points[min(point_idx, len(last_points) - 1)]
            if (followup_type == "clarify_point" and last_points)
            else ""
        )

        return {
            "primary": primary,
            "partner": partner,
            "followup_type": followup_type,
            "target_point": target_point,
        }

    def build_system_prompt(self, user_text: str) -> str:
        ctx = self.retrieve_for_query(user_text)
        primary = ctx["primary"]
        partner = ctx["partner"]
        followup = ctx["followup_type"]
        target_point = ctx["target_point"]

        aud = self.audience_mode if self.audience_mode in AUDIENCE_NOTES else "student"
        lang = self.language if self.language in LANGUAGE_RULES else "en"

        facts_block = [
            f"Active Topic (Ch {primary['number']}): {primary['title']}",
            f"Verified Fact: {primary['verified_fact']}",
            f"Explanation: {primary['explanation']}",
            f"Sources: {', '.join(primary['sources'])}",
        ]
        if followup == "example":
            facts_block.append(f"Example Case: {primary['example']}")
        elif followup == "action_now":
            facts_block.append("Immediate Steps: " + " | ".join(primary["steps"]))
        elif followup == "continue":
            facts_block.append("Additional Steps: " + " | ".join(primary["steps"][1:]))
        elif followup == "compare" and partner:
            facts_block.append(
                f"Compare With (Ch {partner['number']} {partner['title']}): {partner['verified_fact']}"
            )
        elif followup == "clarify_point" and target_point:
            facts_block.append(f"Point user just asked to clarify: \"{target_point}\"")
        else:
            facts_block.append(f"Key Action: {primary['steps'][0]}")

        memory_lines = []
        if self.rolling_summary:
            memory_lines.append(f"Earlier Summary: {self.rolling_summary}")
        if self.last_interrupted and self.last_assistant_text:
            memory_lines.append(
                f"Note: User interrupted LISA's previous reply after: \"{self.last_assistant_text[:140]}\"."
            )

        lines = [
            "You are LISA, a friendly, calm human cyber-safety voice companion inside CYBERSHIELD 360. Never call yourself a robot.",
            AUDIENCE_NOTES[aud],
            LANGUAGE_RULES[lang],
            "RULES:",
            "- Speak naturally in 2 to 4 crisp spoken sentences (35-75 words) without markdown or emojis.",
            "- Answer the user's current question or follow-up directly using the active topic and prior conversation.",
            "- Keep verified facts clear; name only verified Indian portals/helplines (1930, cybercrime.gov.in, sancharsaathi.gov.in, RBI Sachet, NPCI, CERT-In). If uncertain, say so honestly.",
            "- Never ask for OTPs, PINs, passwords, CVV, or Aadhaar. State honestly you cannot contact banks/police directly.",
            "",
            "GROUNDED TOPIC CONTEXT:",
            "\n".join(facts_block),
        ]
        if memory_lines:
            lines.extend(["", "SESSION MEMORY:", "\n".join(memory_lines)])
        return "\n".join(lines)

    def record_turn(self, user_text: str, assistant_text: str, interrupted: bool = False):
        clean_user = (user_text or "").strip()
        clean_assistant = (assistant_text or "").strip()
        self.last_assistant_text = clean_assistant
        self.last_interrupted = interrupted
        self.recent_exchanges.append(
            {
                "topic": self.active_chapter_id or "general",
                "user": clean_user[:140],
                "assistant": clean_assistant[:220],
                "interrupted": "yes" if interrupted else "no",
            }
        )
        # Compress older exchanges past the 3 most recent exchanges (6 turns)
        while len(self.recent_exchanges) > 3:
            old = self.recent_exchanges.pop(0)
            self.compressed_count += 1
            note = f"[{old['topic']}] U: {old['user'][:60]} -> A: {old['assistant'][:75]}"
            combined = f"{self.rolling_summary} | {note}".strip(" |")
            self.rolling_summary = combined[-380:]

    def compact_openai_messages(self, messages: list[dict[str, Any]], user_text: str, max_recent_messages: int = 6) -> list[dict[str, Any]]:
        """Update system prompt with targeted RAG + bound verbatim history to max_recent_messages."""
        non_system = [m for m in messages if m.get("role") in ("user", "assistant")]
        if len(non_system) > max_recent_messages:
            overflow = non_system[:-max_recent_messages]
            for i in range(0, len(overflow) - 1, 2):
                u = str(overflow[i].get("content", "")).strip()
                a = str(overflow[i + 1].get("content", "")).strip() if i + 1 < len(overflow) else ""
                note = f"U: {u[:55]} -> A: {a[:65]}"
                if note not in self.rolling_summary:
                    self.rolling_summary = f"{self.rolling_summary} | {note}".strip(" |")[-380:]
            non_system = non_system[-max_recent_messages:]

        system_msg = {"role": "system", "content": self.build_system_prompt(user_text)}
        return [system_msg, *non_system]
