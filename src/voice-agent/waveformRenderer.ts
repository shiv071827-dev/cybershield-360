/**
 * CyberShield 360 — Adaptive Silk-Wave Audio Ribbon Renderer
 *
 * Renders smooth, multi-layered Gaussian-enveloped sine-wave silk ribbons
 * tuned specifically for crisp Light Mode studio cards (Royal Sapphire /
 * Electric Indigo for Student, Emerald-Teal for Senior, Coral-Gold for Junior)
 * while still supporting dark cards if requested.
 */

import type { LisaSessionState } from './liveSession';

export interface WaveformInputs {
  state: LisaSessionState;
  micRms: number;
  outRms: number;
  micSpectrum: Uint8Array;
  outSpectrum: Uint8Array;
  variant?: 'junior' | 'student' | 'senior';
  theme?: 'light' | 'dark';
}

interface RibbonLayer {
  freq: number;
  phaseOffset: number;
  speedMul: number;
  ampMul: number;
  lineWidth: number;
  color: string;
  glowColor: string;
  glowBlur: number;
  alpha: number;
}

const LIGHT_STUDENT_RIBBONS: RibbonLayer[] = [
  {
    freq: 1.85,
    phaseOffset: 0.4,
    speedMul: 0.7,
    ampMul: 0.95,
    lineWidth: 2,
    color: 'rgba(129, 140, 248, 0.34)',
    glowColor: 'rgba(79, 70, 229, 0.25)',
    glowBlur: 10,
    alpha: 0.85,
  },
  {
    freq: 2.3,
    phaseOffset: 1.85,
    speedMul: -0.92,
    ampMul: 0.8,
    lineWidth: 2.2,
    color: 'rgba(59, 130, 246, 0.46)',
    glowColor: 'rgba(37, 99, 235, 0.28)',
    glowBlur: 12,
    alpha: 0.9,
  },
  {
    freq: 2.75,
    phaseOffset: 3.1,
    speedMul: 1.12,
    ampMul: 0.6,
    lineWidth: 1.8,
    color: 'rgba(79, 70, 229, 0.56)',
    glowColor: 'rgba(79, 70, 229, 0.26)',
    glowBlur: 10,
    alpha: 0.92,
  },
  {
    freq: 2.1,
    phaseOffset: 0.9,
    speedMul: 1.0,
    ampMul: 0.38,
    lineWidth: 2.8,
    color: 'rgba(37, 99, 235, 0.96)',
    glowColor: 'rgba(59, 130, 246, 0.45)',
    glowBlur: 14,
    alpha: 1,
  },
];

const LIGHT_SENIOR_RIBBONS: RibbonLayer[] = [
  {
    freq: 1.65,
    phaseOffset: 0.3,
    speedMul: 0.5,
    ampMul: 0.9,
    lineWidth: 2,
    color: 'rgba(45, 212, 191, 0.38)',
    glowColor: 'rgba(13, 148, 136, 0.24)',
    glowBlur: 10,
    alpha: 0.85,
  },
  {
    freq: 2.1,
    phaseOffset: 1.7,
    speedMul: -0.68,
    ampMul: 0.74,
    lineWidth: 2.2,
    color: 'rgba(16, 185, 129, 0.5)',
    glowColor: 'rgba(5, 150, 105, 0.26)',
    glowBlur: 12,
    alpha: 0.9,
  },
  {
    freq: 1.85,
    phaseOffset: 0.85,
    speedMul: 0.75,
    ampMul: 0.38,
    lineWidth: 2.9,
    color: 'rgba(13, 148, 136, 0.96)',
    glowColor: 'rgba(20, 184, 166, 0.42)',
    glowBlur: 14,
    alpha: 1,
  },
];

const LIGHT_JUNIOR_RIBBONS: RibbonLayer[] = [
  {
    freq: 2.0,
    phaseOffset: 0.5,
    speedMul: 0.9,
    ampMul: 0.92,
    lineWidth: 2,
    color: 'rgba(251, 191, 36, 0.48)',
    glowColor: 'rgba(245, 158, 11, 0.25)',
    glowBlur: 10,
    alpha: 0.9,
  },
  {
    freq: 2.55,
    phaseOffset: 2.0,
    speedMul: -1.1,
    ampMul: 0.68,
    lineWidth: 2.4,
    color: 'rgba(249, 115, 22, 0.7)',
    glowColor: 'rgba(251, 146, 60, 0.35)',
    glowBlur: 12,
    alpha: 0.95,
  },
  {
    freq: 2.15,
    phaseOffset: 1.1,
    speedMul: 1.05,
    ampMul: 0.38,
    lineWidth: 2.8,
    color: 'rgba(244, 63, 94, 0.92)',
    glowColor: 'rgba(251, 113, 133, 0.38)',
    glowBlur: 12,
    alpha: 1,
  },
];

const DARK_STUDENT_RIBBONS: RibbonLayer[] = [
  {
    freq: 1.9,
    phaseOffset: 0.4,
    speedMul: 0.72,
    ampMul: 0.96,
    lineWidth: 1.5,
    color: 'rgba(56, 189, 248, 0.58)',
    glowColor: 'rgba(37, 99, 235, 0.5)',
    glowBlur: 10,
    alpha: 0.7,
  },
  {
    freq: 2.15,
    phaseOffset: 0.9,
    speedMul: 1.0,
    ampMul: 0.36,
    lineWidth: 2.3,
    color: 'rgba(255, 255, 255, 0.96)',
    glowColor: 'rgba(186, 230, 253, 0.95)',
    glowBlur: 16,
    alpha: 1,
  },
];

export class LisaWaveformRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private phase = 0;
  private smoothMic = 0;
  private smoothOut = 0;
  private smoothAmp = 0.24;
  private reducedMotion = false;
  private width = 420;
  private height = 160;
  private dpr = 1;

  private inputs: WaveformInputs = {
    state: 'idle',
    micRms: 0,
    outRms: 0,
    micSpectrum: new Uint8Array(64),
    outSpectrum: new Uint8Array(64),
    variant: 'student',
    theme: 'light',
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is required for LisaWaveformRenderer.');
    }
    this.ctx = ctx;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resize();
  }

  update(next: Partial<WaveformInputs>): void {
    this.inputs = { ...this.inputs, ...next };
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 420));
    const h = Math.max(60, Math.round(rect.height || 160));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start(): void {
    if (this.rafId !== null) return;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.draw(dt);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private draw(dt: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cy = h * 0.5;
    const state = this.inputs.state;
    const isLight = (this.inputs.theme ?? 'light') === 'light';

    const targetMic = state === 'listening' || state === 'speaking' ? this.inputs.micRms : 0;
    const targetOut = state === 'speaking' ? this.inputs.outRms : 0;
    this.smoothMic += (targetMic - this.smoothMic) * 0.24;
    this.smoothOut += (targetOut - this.smoothOut) * 0.28;

    let targetAmp = 0.28;
    if (state === 'speaking') {
      targetAmp = 0.48 + Math.min(0.52, this.smoothOut * 1.15);
    } else if (state === 'listening') {
      targetAmp = 0.36 + Math.min(0.58, this.smoothMic * 1.35);
    } else if (state === 'connecting' || state === 'reconnecting' || state === 'thinking') {
      targetAmp = 0.44 + 0.1 * Math.sin(this.phase * 2.2);
    } else if (state === 'error') {
      targetAmp = 0.14;
    }

    this.smoothAmp += (targetAmp - this.smoothAmp) * 0.14;

    const speed = this.reducedMotion
      ? 0.4
      : state === 'speaking'
        ? 3.2 + this.smoothOut * 3.0
        : state === 'listening'
          ? 2.0 + this.smoothMic * 2.6
          : state === 'thinking' || state === 'connecting' || state === 'reconnecting'
            ? 2.6
            : 1.05;
    this.phase += dt * speed;

    ctx.clearRect(0, 0, w, h);

    // Subtle soft ambient center bloom behind the silk ribbons
    const glow = ctx.createRadialGradient(w * 0.5, cy, 4, w * 0.5, cy, w * 0.38);
    if (state === 'error') {
      glow.addColorStop(0, 'rgba(244, 63, 94, 0.14)');
      glow.addColorStop(1, 'rgba(244, 63, 94, 0)');
    } else if (this.inputs.variant === 'senior') {
      glow.addColorStop(0, `rgba(13, 148, 136, ${isLight ? 0.12 : 0.18})`);
      glow.addColorStop(1, 'rgba(13, 148, 136, 0)');
    } else if (this.inputs.variant === 'junior') {
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.14)');
      glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    } else {
      glow.addColorStop(0, `rgba(37, 99, 235, ${isLight ? 0.12 : 0.2})`);
      glow.addColorStop(1, 'rgba(79, 70, 229, 0)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const activeSpec =
      state === 'speaking' && this.smoothOut > 0.03
        ? this.inputs.outSpectrum
        : this.inputs.micSpectrum;

    const layers = !isLight
      ? DARK_STUDENT_RIBBONS
      : this.inputs.variant === 'senior'
        ? LIGHT_SENIOR_RIBBONS
        : this.inputs.variant === 'junior'
          ? LIGHT_JUNIOR_RIBBONS
          : LIGHT_STUDENT_RIBBONS;

    const maxVerticalAmp = h * 0.42 * this.smoothAmp;
    const samples = 96;

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'screen';

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      ctx.beginPath();

      for (let i = 0; i <= samples; i++) {
        const norm = i / samples;
        const x = norm * w;

        const centered = (norm - 0.5) * 2;
        const envelope = Math.exp(-centered * centered * 3.6);

        const specIdx = Math.floor(Math.abs(centered) * 20) % Math.max(1, activeSpec.length);
        const specEnergy = (activeSpec[specIdx] ?? 0) / 255;
        const dynamicBoost =
          state === 'idle' || state === 'error' ? 1 : 0.85 + specEnergy * 0.55;

        const theta = norm * Math.PI * 2 * layer.freq + this.phase * layer.speedMul + layer.phaseOffset;
        const harmonic =
          Math.sin(theta) * 0.72 +
          Math.sin(theta * 1.9 + this.phase * 0.6) * 0.28;

        const y = cy + harmonic * maxVerticalAmp * layer.ampMul * envelope * dynamicBoost;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.strokeStyle =
        state === 'error' ? 'rgba(225, 29, 72, 0.72)' : layer.color;
      ctx.lineWidth = layer.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowColor = state === 'error' ? 'rgba(244, 63, 94, 0.35)' : layer.glowColor;
      ctx.shadowBlur = layer.glowBlur;
      ctx.globalAlpha = layer.alpha;
      ctx.stroke();
    }

    ctx.restore();
  }
}
