# CYBERSHIELD 360 — 3D Cinematic Cyber Safety & Digital Fraud Awareness Prototype

**CYBERSHIELD 360** is an interactive, storytelling-driven 3D web prototype built with **Vite**, **Vanilla JavaScript (ES Modules)**, **Three.js**, and **GSAP ScrollTrigger**. It is designed to help students, children, senior citizens, and everyday internet users understand cyber threats, recognize digital fraud, and practice safe decisions.

---

## Quick Start

```bash
npm install
npm run dev
npm run build
npm run preview
```

---

## Project Structure

```text
cybershield-360-prototype/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── src/
    ├── main.js                          # App bootstrap, ScrollTrigger wiring, state integration
    ├── config/
    │   └── experience.js                # Central config: hero branding, colors, materials, camera & speed
    ├── styles/
    │   ├── base.css                     # Design tokens, typography scale, focus states
    │   ├── layout.css                   # Desktop editorial split layout, HUD, Scam Lab & controls
    │   ├── responsive.css               # Mobile/tablet recomposition (320px to 1440px+)
    │   └── motion.css                   # Smooth reveal animations & reduced-motion overrides
    ├── data/
    │   ├── chapters.js                  # Hero, Digital World, Chapter 1 & 2 copy, 8-topic catalog
    │   ├── scam-scenarios.js            # Interactive Scam Lab scenario array
    │   └── translations.js              # i18n dictionary (English + Kannada preview framework)
    ├── utils/
    │   ├── storage.js                   # LocalStorage progress & preferences persistence
    │   ├── performance.js               # Quality tiers (High / Balanced / Low), WebGL check, disposal
    │   └── accessibility.js             # Reduced-motion, text scaling, ARIA announcements
    ├── components/
    │   ├── navigation.js                # Top nav + mobile menu + keyboard Escape handling
    │   ├── progress-indicator.js        # Vertical story-journey rail + completion indicators
    │   ├── chapter-content.js           # Hydrates chapter modules & Digital World beats
    │   ├── scam-lab.js                  # Interactive verdict exercise + educational breakdown
    │   └── accessibility-controls.js    # Display & Accessibility drawer
    └── three/
        ├── scene-manager.js             # Single WebGLRenderer, Scene, PMREM reflections, FPS/visibility control
        ├── lighting.js                  # Scroll-interpolated key, rim, zone, and fog transitions
        ├── camera-controller.js         # Dual-spline desktop/mobile camera path + smooth damping
        ├── world-builder.js             # Unified digital corridor & zone mounting
        ├── textures.js                  # Zero-network procedural canvas textures for 3D screens & QR
        └── objects/
            ├── hero-shield.js           # Custom-engineered dark-metal & smoked-glass 3D Shield
            ├── digital-world-nodes.js   # Staggered Smartphone, Message, Payment, Identity nodes
            ├── phishing-scene.js        # Laptop alert, deceptive envelope, redirect arc & fake portal
            ├── upi-qr-scene.js          # UPI smartphone, 3D QR slab & Receive-vs-Send conduits
            └── scam-lab-prism.js        # Diagnostic prism reacting to Scam Lab answers
```

---

## How to Customize (For Demo & Viva)

1. **Hero Shield Color & 3D Object Materials**: Edit `EXPERIENCE_CONFIG.colors` and `EXPERIENCE_CONFIG.materials` in `src/config/experience.js`.
2. **Hero Title & Tagline**: Edit `HERO_CONTENT` in `src/data/chapters.js` (and `EXPERIENCE_CONFIG.brand` in `src/config/experience.js`).
3. **Chapter Text & Future Topics**: Edit `CHAPTERS` and `TOPIC_CATALOG` in `src/data/chapters.js`. Chapters are decoupled from Three.js rendering.
4. **Quiz Questions (Scam Lab)**: Add or edit entries in `SCAM_SCENARIOS` inside `src/data/scam-scenarios.js`.
5. **Camera Movement**: Edit `desktopPosCurve`, `desktopLookCurve`, `mobilePosCurve`, and `mobileLookCurve` in `src/three/camera-controller.js`, or tune `scrollDamping` and `pointerParallaxStrength` in `src/config/experience.js`.
6. **Animation Speed**: Adjust `EXPERIENCE_CONFIG.animation.globalSpeed` (and `shieldFloatSpeed` / `orbitalRingSpeed`) in `src/config/experience.js`.
