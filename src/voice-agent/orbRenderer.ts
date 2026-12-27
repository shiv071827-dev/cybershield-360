/**
 * CyberShield 360 — Lisa Glassmorphic Voice Orb Canvas Renderer
 *
 * Renders an organic, Gemini-Live-inspired luminous orb that breathes when idle
 * and morphs dynamically with both real-time microphone input and Lisa's 24 kHz
 * audio output waveform. Honors `prefers-reduced-motion`.
 */

import { AudienceMode, AUDIENCE_MODES } from './personaConfig';
import { LisaSessionState } from './liveSession';

export interface OrbRenderInputs {
  mode: AudienceMode;
  state: LisaSessionState;
  micRms: number;
  outRms: number;
  micSpectrum: Uint8Array;
  outSpectrum: Uint8Array;
}

export class LisaOrbRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private phase = 0;
  private smoothEnergy = 0;
  private smoothMic = 0;
  private smoothOut = 0;
  private reducedMotion = false;
  private dpr = 1;
  private width = 320;
  private height = 320;

  private inputs: OrbRenderInputs = {
    mode: 'student',
    state: 'idle',
    micRms: 0,
    outRms: 0,
    micSpectrum: new Uint8Array(64),
    outSpectrum: new Uint8Array(64),
  };

  private smoothedBins = new Float32Array(48);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context is required for LisaOrbRenderer.');
    }
    this.ctx = context;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.resize();
  }

  update(next: Partial<OrbRenderInputs>): void {
    this.inputs = { ...this.inputs, ...next };
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(120, Math.round(rect.width || 320));
    const h = Math.max(120, Math.round(rect.height || 320));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start(): void {
    if (this.rafId !== null) return;
    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      this.drawFrame(dt);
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

  private drawFrame(dt: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w / 2;
    const cy = h / 2;
    const minDim = Math.min(w, h);
    const baseRadius = minDim * 0.27;

    const palette = AUDIENCE_MODES[this.inputs.mode].palette;
    const state = this.inputs.state;

    // Smooth energy transitions for buttery fluid response
    const targetMic = state === 'listening' || state === 'speaking' ? this.inputs.micRms : 0;
    const targetOut = state === 'speaking' ? this.inputs.outRms : 0;
    this.smoothMic += (targetMic - this.smoothMic) * 0.22;
    this.smoothOut += (targetOut - this.smoothOut) * 0.24;

    const activeEnergy =
      state === 'speaking'
        ? Math.max(this.smoothOut, 0.14)
        : state === 'listening'
          ? Math.max(this.smoothMic, 0.05)
          : state === 'thinking' || state === 'connecting'
            ? 0.18
            : 0.02;

    this.smoothEnergy += (activeEnergy - this.smoothEnergy) * 0.12;

    const speed = this.reducedMotion
      ? 0.35
      : state === 'speaking'
        ? 2.8 + this.smoothOut * 3.0
        : state === 'thinking' || state === 'connecting'
          ? 2.2
          : state === 'listening'
            ? 1.15 + this.smoothMic * 2.2
            : 0.6;
    this.phase += dt * speed;

    // Pick dominant spectrum (output when speaking, mic when listening)
    const activeSpectrum =
      state === 'speaking' && this.smoothOut > 0.03
        ? this.inputs.outSpectrum
        : this.inputs.micSpectrum;

    const binCount = this.smoothedBins.length;
    for (let i = 0; i < binCount; i++) {
      const idx = Math.floor((i / binCount) * Math.min(activeSpectrum.length, 38));
      const raw = (activeSpectrum[idx] ?? 0) / 255;
      const idleWave =
        this.reducedMotion
          ? 0.02
          : 0.025 + 0.02 * Math.sin(this.phase * 1.4 + i * 0.35);
      const target =
        state === 'idle'
          ? idleWave
          : state === 'connecting' || state === 'thinking'
            ? 0.08 + 0.06 * Math.sin(this.phase * 2.4 + i * 0.4)
            : Math.max(raw * 0.95, idleWave);
      this.smoothedBins[i] += (target - this.smoothedBins[i]) * 0.25;
    }

    ctx.clearRect(0, 0, w, h);

    // 1. Soft atmospheric aura halo
    const auraRadius = baseRadius * (1.85 + this.smoothEnergy * 0.72);
    const aura = ctx.createRadialGradient(cx, cy, baseRadius * 0.2, cx, cy, auraRadius);
    aura.addColorStop(0, hexToRgba(palette.primary, state === 'error' ? 0.16 : 0.28 + this.smoothEnergy * 0.2));
    aura.addColorStop(0.45, hexToRgba(palette.secondary, 0.12 + this.smoothEnergy * 0.1));
    aura.addColorStop(1, 'rgba(8, 14, 26, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, auraRadius, 0, Math.PI * 2);
    ctx.fill();

    // 2. Subtle outer concentric glass ring & live waveform bars
    const ringRadius = baseRadius * (1.3 + this.smoothEnergy * 0.26);
    ctx.save();
    ctx.strokeStyle = hexToRgba(palette.primary, state === 'idle' ? 0.18 : 0.34);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Radial FFT waveform ticks
    const tickCount = this.smoothedBins.length;
    for (let i = 0; i < tickCount; i++) {
      const angle = (i / tickCount) * Math.PI * 2 + this.phase * 0.08;
      const amp = this.smoothedBins[i];
      const len = baseRadius * (0.04 + amp * (state === 'speaking' ? 0.42 : 0.32));
      const r0 = ringRadius + 4;
      const r1 = r0 + len;
      ctx.strokeStyle =
        state === 'speaking'
          ? hexToRgba(palette.primary, 0.25 + amp * 0.65)
          : state === 'listening'
            ? hexToRgba(palette.secondary, 0.22 + amp * 0.65)
            : hexToRgba(palette.primary, 0.16 + amp * 0.35);
      ctx.lineWidth = Math.max(1.5, minDim * 0.0055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
      ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Organic morphing inner blob (the voice core)
    const coreRadius = baseRadius * (1 + this.smoothEnergy * 0.2 + Math.sin(this.phase * 1.1) * 0.018);
    ctx.save();
    this.traceOrganicBlob(ctx, cx, cy, coreRadius, this.phase, this.smoothEnergy, state);
    ctx.clip();

    // Multi-layered liquid gradient fill inside clipped orb
    const baseGrad = ctx.createRadialGradient(
      cx - coreRadius * 0.28,
      cy - coreRadius * 0.32,
      coreRadius * 0.08,
      cx,
      cy,
      coreRadius * 1.15
    );
    if (state === 'error') {
      baseGrad.addColorStop(0, '#fda4af');
      baseGrad.addColorStop(0.55, '#e11d48');
      baseGrad.addColorStop(1, '#4c0519');
    } else {
      baseGrad.addColorStop(0, '#f0f9ff');
      baseGrad.addColorStop(0.28, palette.primary);
      baseGrad.addColorStop(0.7, palette.secondary);
      baseGrad.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(cx - coreRadius * 1.4, cy - coreRadius * 1.4, coreRadius * 2.8, coreRadius * 2.8);

    // Swirling internal silk ribbon light
    const swirlX1 = cx + Math.cos(this.phase * 0.9) * coreRadius * 0.35;
    const swirlY1 = cy + Math.sin(this.phase * 0.7) * coreRadius * 0.32;
    const silk1 = ctx.createRadialGradient(swirlX1, swirlY1, 0, swirlX1, swirlY1, coreRadius * 0.85);
    silk1.addColorStop(0, hexToRgba(palette.tertiary, 0.72));
    silk1.addColorStop(0.55, hexToRgba(palette.primary, 0.18));
    silk1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = silk1;
    ctx.fillRect(cx - coreRadius * 1.4, cy - coreRadius * 1.4, coreRadius * 2.8, coreRadius * 2.8);

    const swirlX2 = cx + Math.cos(this.phase * -0.65 + 2.1) * coreRadius * 0.32;
    const swirlY2 = cy + Math.sin(this.phase * 0.85 + 1.2) * coreRadius * 0.28;
    const silk2 = ctx.createRadialGradient(swirlX2, swirlY2, 0, swirlX2, swirlY2, coreRadius * 0.7);
    silk2.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    silk2.addColorStop(0.45, hexToRgba(palette.secondary, 0.22));
    silk2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = silk2;
    ctx.fillRect(cx - coreRadius * 1.4, cy - coreRadius * 1.4, coreRadius * 2.8, coreRadius * 2.8);

    // Specular glass highlight arc on upper-left rim
    const highlight = ctx.createLinearGradient(
      cx - coreRadius * 0.65,
      cy - coreRadius * 0.85,
      cx + coreRadius * 0.25,
      cy + coreRadius * 0.15
    );
    highlight.addColorStop(0, 'rgba(255,255,255,0.48)');
    highlight.addColorStop(0.4, 'rgba(255,255,255,0.08)');
    highlight.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.ellipse(
      cx - coreRadius * 0.18,
      cy - coreRadius * 0.42,
      coreRadius * 0.62,
      coreRadius * 0.3,
      -0.45,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.restore();

    // Crisp glass rim stroke
    ctx.save();
    this.traceOrganicBlob(ctx, cx, cy, coreRadius, this.phase, this.smoothEnergy, state);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  private traceOrganicBlob(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    phase: number,
    energy: number,
    state: LisaSessionState
  ): void {
    const points = 72;
    const wobbleScale = this.reducedMotion
      ? 0.008
      : state === 'speaking'
        ? 0.045 + energy * 0.095
        : state === 'listening'
          ? 0.025 + energy * 0.07
          : state === 'thinking' || state === 'connecting'
            ? 0.032
            : 0.014;

    ctx.beginPath();
    for (let i = 0; i <= points; i++) {
      const t = (i / points) * Math.PI * 2;
      const harmonic =
        Math.sin(t * 3 + phase * 1.2) * 0.45 +
        Math.cos(t * 5 - phase * 0.9) * 0.3 +
        Math.sin(t * 2 + phase * 0.7) * 0.25;
      const r = radius * (1 + harmonic * wobbleScale);
      const x = cx + Math.cos(t) * r;
      const y = cy + Math.sin(t) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}
