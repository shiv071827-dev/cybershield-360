/**
 * CYBERSHIELD 360 — Central Experience Configuration
 * ---------------------------------------------------------------------------
 * Palette & motion tokens aligned to Cinematic Indigo + Clean Enterprise
 * design direction.
 */

export const EXPERIENCE_CONFIG = {
  brand: {
    title: 'CYBERSHIELD',
    titleAccent: '360',
    tagline: 'Your Digital World. Your Shield.',
    supportingMessage: 'Understand digital threats. Recognize fraud. Stay protected.',
    primaryCta: 'Explore Cyber Threats',
    secondaryCta: 'Enter Scam Lab',
  },

  colors: {
    // Cinematic Indigo & Deep Navy 3D environments
    backgroundHex: 0x0f172a,
    fogHex: 0x0f172a,

    // Metallic Cobalt + Titanium Shield
    shieldArmorHex: 0x111827,
    shieldInnerGlassHex: 0x0f172a,
    shieldAccentCyanHex: 0x06b6d4, // Electric Cyan
    shieldAccentTealHex: 0x0f766e, // Security Teal
    shieldHighlightBlueHex: 0x2563eb, // Quantum Cobalt

    // Controlled educational threat accents
    phishingAlertHex: 0xdc2626,
    phishingCautionHex: 0xd97706,
    upiVerifiedHex: 0x0f766e,
    upiWarningHex: 0xea580c,
  },

  materials: {
    metalnessArmor: 0.88,
    roughnessArmor: 0.24,
    glassRoughness: 0.22,
    glassClearcoat: 0.9,
    emissiveIntensityLow: 0.45,
    emissiveIntensityActive: 0.85,
  },

  camera: {
    fovDesktop: 42,
    fovMobile: 54,
    scrollDamping: 5.2,
    pointerParallaxStrength: 0.28,
    pointerDamping: 4.0,
  },

  animation: {
    globalSpeed: 0.85,
    shieldFloatAmplitude: 0.1,
    shieldFloatSpeed: 0.72,
    orbitalRingSpeed: 0.14,
  },
};
