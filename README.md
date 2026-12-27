# CyberShield 360 — Interactive Cyber Safety & Digital Fraud Awareness Platform

[![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Vanilla JS](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=flat-square&logo=javascript&logoColor=111827)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Three.js](https://img.shields.io/badge/Three.js-3D%20Scene-000000?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger-88CE02?style=flat-square&logo=greensock&logoColor=111827)](https://gsap.com/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare%20Workers-Ephemeral%20Token%20Minter-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com/)
[![Gemini Live API](https://img.shields.io/badge/Gemini%20Live-gemini--4--live-2563EB?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![Languages](https://img.shields.io/badge/Languages-English%20%7C%20%E0%B2%95%E0%B2%A8%E0%B3%8D%E0%B2%A8%E0%B2%A1%20%7C%20%E0%A4%B9%E0%A4%BF%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A5%80-0F766E?style=flat-square)](#lisa-ai-voice-agent-architecture)
[![GitHub Pages](https://img.shields.io/badge/Hosted%20on-GitHub%20Pages-222222?style=flat-square&logo=githubpages&logoColor=white)](https://shiv071827-dev.github.io/cybershield-360/)

**CyberShield 360** is a societal cybersecurity education and digital fraud awareness platform built for **Kids (Junior)**, **Students**, and **Senior Citizens** across India. It combines an interactive Three.js 3D visual journey, 8 India-focused digital threat chapters, a hands-on **Scam Lab**, a 4-step emergency Safety Guide (`1930`, `cybercrime.gov.in`, `sancharsaathi.gov.in`), and **Lisa**, a real-time conversational AI voice mentor.

Live Deployment: **[https://shiv071827-dev.github.io/cybershield-360/](https://shiv071827-dev.github.io/cybershield-360/)**

---

## Project Overview

Digital payments, remote work, and AI tools have expanded rapidly across India, while online scams increasingly target every age group differently—game-reward traps for children, fake internships and UPI/QR refund scams for college students, and urgent KYC or "digital arrest" calls for elders.

CyberShield 360 addresses all three audiences in one accessible web experience:

* **Junior Mode (Ages 8–13):** Story-driven guidance, safe gaming rules, family OTP privacy, and 5 animated lip-sync cartoon buddies.
* **Student Mode (Ages 14–24):** Practical detection for QR/UPI collect traps, fake scholarship/internship deposits, cloned social accounts, and AI deepfakes.
* **Senior Mode (Ages 55+):** High-contrast, large-text, calm, jargon-free guidance with slow pacing, Grandfather/Grandmother mentor personas, and urgent 1930 reporting links.
* **8 Interactive Threat Chapters:** Phishing & Suspicious Links, UPI & QR Payment Fraud, Fake Customer Care, Job & Scholarship Scams, OTP/PIN & Remote Access, Impersonation Scams, Investment & Profit Scams, and AI & Synthetic Deception—each paired with a **"Let Lisa Explain This Chapter"** button.
* **Scam Lab Investigation Workspace:** Interactive 5-case message inspector where learners evaluate sender clues, links, and urgency before classifying each message as `SAFE`, `SUSPICIOUS`, or `FRAUDULENT`.
* **Safety Guide & Emergency Links:** Clickable **Dial 1930** (`tel:1930`), **cybercrime.gov.in**, and **sancharsaathi.gov.in** action cards.

---

## System Architecture

```mermaid
flowchart LR
    U["User Browser (Desktop / Mobile)"] -->|"HTTPS Static Assets"| GP["GitHub Pages / Vite App"]
    GP -->|"Three.js + GSAP + LocalStorage"| UI["CyberShield 360 Chapters & Scam Lab"]
    UI -->|"Mode, Language & Chapter Triggers"| LISA["Lisa Voice Studio & Float Orb (src/voice-agent/)"]

    LISA -->|"POST Token Request (VITE_LISA_TOKEN_URL)"| CF["Cloudflare Worker Token Minter"]
    CF -->|"GEMINI_API_KEY Secret (Server-Side)"| AUTH["Gemini AuthTokens API"]
    AUTH -->|"Single-Use Ephemeral Token"| CF
    CF -->|"Short-Lived Token JSON"| LISA

    LISA <-->|"16kHz Mic PCM / 24kHz Audio PCM (WebSocket)"| LIVE["Gemini Live API (gemini-4-live)"]
    LISA -.->|"Resilient Fallback (Offline / Quota)"| WEB["Web Speech API + Local CyberShield Guide"]
```

---

## Lisa AI Voice Agent Architecture

Modularly integrated under `src/voice-agent/`, **Lisa** delivers a low-latency, voice-first conversational experience tailored to CyberShield 360:

1. **Real-Time Bidirectional Audio (`Web Audio API`):**
   * `audioCapture.ts`: Captures microphone input via `AudioWorklet` (with `ScriptProcessorNode` fallback), resamples to **16 kHz 16-bit little-endian PCM**, computes RMS/FFT levels, and runs lightweight local voice activity detection for responsive barge-in/interruption.
   * `audioPlayback.ts`: Streams **24 kHz 16-bit PCM** audio chunks from `gemini-4-live` with gapless `nextStartTime` scheduling and instant buffer cancellation when interrupted.
2. **7 Age- and Gender-Adaptive Voices & Visual Stages:**
   * **Junior Mode (`Leda`):** Cute, playful storyteller voice paired with 5 HTML5 Canvas lip-sync cartoon buddies (*Fluffy Peach*, *Aqua Drop*, *Sunny Sponge*, *Berry Kitty*, *Sparky Bot*).
   * **Student Mode (`Puck`, `Aoede`, `Kore`):** *Boy Student*, *Girl Student* circular animated portrait stages, plus *Wave* silk-ribbon canvas visualizer.
   * **Senior Mode (`Gacrux`, `Vindemiatrix`, `Sulafat`):** *Grandfather (Thatha)*, *Grandmother (Ajji)* circular animated portrait stages (with protective *Scam Alert* halo when speaking warnings), plus *Calm Wave* slow-paced visualizer.
3. **Multilingual Auto-Detection:**
   * Speaks and transcribes **English (India)**, **Hindi (`हिन्दी`)**, and **Kannada (`ಕನ್ನಡ`)**, plus code-mixed Hinglish/Kanglish, syncing automatically with CyberShield 360's `#explore` audience mode selector and `#a11y-trigger` language controls.
4. **Live Cybercrime News & Research Links Panel:**
   * Supports the `search_cybercrime_news` tool for recent Bengaluru, Karnataka, India, and global fraud alerts and surfaces clickable source cards right inside the studio.
5. **Interactive Roleplay Drill:**
   * Lets learners practice refusing realistic scam calls (*Free Game Gems Stranger*, *Marketplace QR Refund Trap*, *Fake Internship HR Call*, *Fake Bank KYC Call*, *Fake Courier Parcel Call*) and receive supportive mentor feedback.
6. **Zero-Crash Web Speech API Fallback:**
   * Automatically engages browser `SpeechRecognition` + `speechSynthesis` backed by CyberShield 360 chapter and `1930` helpline knowledge whenever upstream tokens or network connectivity are unavailable.

---

## Tech Stack

| Layer | Technologies Used |
| :--- | :--- |
| **Languages** | JavaScript (ES6+), HTML5, CSS3 |
| **Frontend** | Vite, Vanilla JS, Three.js, GSAP, HTML5 Canvas/SVG, Web Audio API (`16kHz` / `24kHz` PCM) |
| **Backend / Serverless** | Cloudflare Workers (ephemeral token minter keeping API keys off GitHub Pages) + Gemini Live API (`gemini-4-live`) |
| **Database / Storage** | Browser LocalStorage (privacy-first zero-cost storage for chapter progress, Scam Lab scores, and accessibility/mode preferences) |
| **Hosting & CI/CD** | GitHub Pages |

---

## Project Structure

```text
cybershield-360-prototype/
├── index.html                        # Entry HTML, Google Fonts (Kannada, Devanagari, Inter, Plus Jakarta Sans)
├── vite.config.js                    # Vite build config (base: '/cybershield-360/')
├── public/
│   ├── assets/aistudio/              # Mentor & elder circular avatar portraits
│   └── media/                        # Chapter videos, posters, and alert audio cues
├── src/
│   ├── main.js                       # App bootstrap, Three.js ScrollTrigger sync, UI & Lisa orchestration
│   ├── components/                   # Navigation, Chapter cards, Scam Lab, Accessibility, Auth modal
│   ├── data/                         # 8 Threat Chapters, Scam Lab scenarios, English & Kannada translations
│   ├── styles/                       # Base typography, light/dark themes, layout, responsive, motion CSS
│   ├── three/                        # Continuous Three.js scene, camera curve, 3D shield & diagnostic prism
│   ├── utils/                        # LocalStorage (`cybershield360_v2`), Web Audio SFX, accessibility helpers
│   └── voice-agent/                  # Modular Lisa Voice Agent (capture, playback, personas, canvas, Studio UI)
└── README.md
```

---

## Local Setup & Deployment Guide

### Prerequisites

* **Node.js** `18+` and **npm**
* A deployed **Cloudflare Worker** minting short-lived Gemini Live ephemeral tokens (keeps `GEMINI_API_KEY` completely off the client bundle and GitHub Pages).

### 1. Clone & Install

```bash
git clone https://github.com/shiv071827-dev/cybershield-360.git
cd cybershield-360-prototype
npm install
```

### 2. Configure Environment Variables (`.env`)

Create a local `.env` file in the repository root (already excluded by `.gitignore` — **never commit `.env` or API keys**):

```env
VITE_LISA_TOKEN_URL=https://cybershield-lisa-token.gagangaganmh3.workers.dev
```

If `VITE_LISA_TOKEN_URL` is omitted, Lisa defaults to `https://cybershield-lisa-token.gagangaganmh3.workers.dev`.

### 3. Cloudflare Worker Secret Setup

In your Cloudflare Worker project, store your Gemini API key securely as an encrypted Worker secret (never in `wrangler.toml` or frontend code):

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Ensure the Worker sets CORS headers allowing `POST` requests from `http://127.0.0.1:5173`, `http://localhost:5173`, and `https://shiv071827-dev.github.io`, and returns `{ token, model: "gemini-4-live", ... }` from `authTokens.create()`.

### 4. Run Locally & Build for Production

```bash
# Start Vite development server
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort

# Build production bundle into dist/
npm run build

# Preview production bundle locally
npm run preview
```

### 5. Deploy to GitHub Pages

1. Keep `base: '/cybershield-360/'` in `vite.config.js`.
2. Add `VITE_LISA_TOKEN_URL` as a GitHub Repository Variable/Secret if overriding the default Worker URL in your GitHub Actions workflow.
3. Build `dist/` with `npm run build` and publish via GitHub Pages (GitHub Actions `deploy-pages` or `gh-pages`).

---

## Team Credits

Developed as a societal cyber-safety education project by:

**Shivashankar, Preetham, Prajwal Raj, and Prajwal M**
