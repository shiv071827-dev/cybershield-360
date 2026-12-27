/**
 * CyberShield 360 — Animated Junior Fluffy Mascot Canvas Renderer
 *
 * Renders an adorable, glowing peach-coral-and-gold fluffy creature mascot
 * (inspired by the attached plush flame-tuft puff character) that floats
 * gently, tilts curiously while listening, blinks expressive glossy eyes,
 * and bounces/smiles happily in sync with Lisa's real-time voice waveform.
 */

import type { LisaSessionState } from './liveSession';

export interface MascotInputs {
  state: LisaSessionState;
  micRms: number;
  outRms: number;
}

interface FurTuft {
  angle: number;
  length: number;
  spread: number;
  color: string;
}

export class LisaMascotRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private phase = 0;
  private smoothMic = 0;
  private smoothOut = 0;
  private smoothTilt = 0;
  private nextBlinkAt = 0;
  private blinkProgress = 0;
  private reducedMotion = false;
  private width = 260;
  private height = 240;
  private dpr = 1;
  private furTufts: FurTuft[] = [];

  private inputs: MascotInputs = {
    state: 'idle',
    micRms: 0,
    outRms: 0,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is required for LisaMascotRenderer.');
    }
    this.ctx = ctx;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.nextBlinkAt = performance.now() + 1800;
    this.initFurTufts();
    this.resize();
  }

  private initFurTufts(): void {
    // Seeded feathery radial fur strokes for a soft plush silhouette
    const count = 130;
    this.furTufts = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = t * Math.PI * 2;
      // Top-half tufts skew coral-pink/peach, bottom belly cream/gold
      const topFactor = Math.max(0, -Math.sin(angle)); // 1 at top, 0 at bottom
      const waveVar = Math.sin(i * 12.9898) * 43758.5453;
      const pseudo = waveVar - Math.floor(waveVar);
      const length = 0.085 + pseudo * 0.095 + topFactor * 0.055;
      const spread = (pseudo - 0.5) * 0.24;

      let color = '#ffe5ad';
      if (topFactor > 0.55) {
        color = pseudo > 0.45 ? '#ff7c85' : '#ff9878';
      } else if (topFactor > 0.25) {
        color = pseudo > 0.5 ? '#ffb07c' : '#ffd08e';
      } else {
        color = pseudo > 0.4 ? '#ffe4a8' : '#ffd399';
      }

      this.furTufts.push({ angle, length, spread, color });
    }
  }

  update(next: Partial<MascotInputs>): void {
    this.inputs = { ...this.inputs, ...next };
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(160, Math.round(rect.width || 260));
    const h = Math.max(160, Math.round(rect.height || 240));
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
      this.draw(dt, now);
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

  private draw(dt: number, now: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const state = this.inputs.state;

    const targetMic = state === 'listening' || state === 'speaking' ? this.inputs.micRms : 0;
    const targetOut = state === 'speaking' ? this.inputs.outRms : 0;
    this.smoothMic += (targetMic - this.smoothMic) * 0.24;
    this.smoothOut += (targetOut - this.smoothOut) * 0.28;

    const speed = this.reducedMotion ? 0.35 : state === 'speaking' ? 4.2 : state === 'listening' ? 2.2 : 1.5;
    this.phase += dt * speed;

    // Periodic natural blink cycle
    if (now >= this.nextBlinkAt) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.nextBlinkAt = now + 2600 + ((now * 17) % 2400);
      }
    }
    const eyeSquash = Math.max(0.1, 1 - Math.sin(this.blinkProgress) * 0.92);

    // Expressive motion: float gently, tilt curiously when listening, bounce happily when speaking
    const floatY = this.reducedMotion ? 0 : Math.sin(this.phase) * 5;
    const bounceY =
      state === 'speaking' && !this.reducedMotion
        ? -Math.abs(Math.sin(this.phase * 1.8)) * (6 + this.smoothOut * 16)
        : 0;
    const targetTilt =
      state === 'listening'
        ? 0.085 + this.smoothMic * 0.06
        : state === 'thinking' || state === 'connecting'
          ? -0.075
          : state === 'speaking'
            ? Math.sin(this.phase * 1.3) * 0.045
            : 0;
    this.smoothTilt += (targetTilt - this.smoothTilt) * 0.1;

    const scaleBoost =
      state === 'speaking'
        ? 1 + this.smoothOut * 0.12
        : state === 'listening'
          ? 1 + this.smoothMic * 0.06
          : 1 + Math.sin(this.phase) * 0.014;

    const cx = w * 0.5;
    const cy = h * 0.56 + floatY + bounceY;
    const r = Math.min(w, h) * 0.275;

    ctx.clearRect(0, 0, w, h);

    // Soft warm ground contact shadow
    const shadowScale = 1 - Math.max(0, -(floatY + bounceY)) * 0.016;
    const shadowGrad = ctx.createRadialGradient(
      cx,
      h * 0.87,
      4,
      cx,
      h * 0.87,
      r * 1.15 * shadowScale
    );
    shadowGrad.addColorStop(0, 'rgba(251, 113, 133, 0.26)');
    shadowGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.12)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.87, r * 1.05 * shadowScale, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm layered radial glow halo behind the fluffy creature
    const haloRadius = r * (1.75 + (state === 'speaking' ? this.smoothOut * 0.45 : this.smoothMic * 0.25));
    const halo = ctx.createRadialGradient(cx, cy - r * 0.1, r * 0.2, cx, cy, haloRadius);
    halo.addColorStop(0, 'rgba(255, 224, 130, 0.44)');
    halo.addColorStop(0.45, 'rgba(255, 138, 128, 0.22)');
    halo.addColorStop(1, 'rgba(255, 138, 128, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.smoothTilt);
    ctx.scale(scaleBoost, 2 - scaleBoost * 0.99);

    // 1. Fluffy flame-like crown tufts (back silhouette matching reference mascot)
    this.drawTuftPuff(ctx, -r * 0.56, -r * 0.62, r * 0.34, -0.58, '#ff7d8d', '#ffb184');
    this.drawTuftPuff(ctx, r * 0.52, -r * 0.55, r * 0.28, 0.52, '#ff8d87', '#ffc38c');
    this.drawTuftPuff(ctx, -r * 0.28, -r * 0.82, r * 0.38, -0.22, '#ff7788', '#ffa77a');
    this.drawTuftPuff(ctx, r * 0.06, -r * 0.9, r * 0.44, 0.05 + Math.sin(this.phase * 1.4) * 0.03, '#ff6f85', '#ff9f70');

    // 2. Main soft plush body gradient (peach-coral crown -> golden cream face/belly)
    const bodyGrad = ctx.createRadialGradient(
      r * 0.08,
      r * 0.08,
      r * 0.12,
      0,
      -r * 0.15,
      r * 1.25
    );
    bodyGrad.addColorStop(0, '#fff2c6');
    bodyGrad.addColorStop(0.45, '#ffdf9e');
    bodyGrad.addColorStop(0.78, '#ff9d7e');
    bodyGrad.addColorStop(1, '#ff7684');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.03, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Delicate outer radial fur strokes for that irresistible plush texture
    ctx.save();
    for (let i = 0; i < this.furTufts.length; i++) {
      const tuft = this.furTufts[i];
      const sway = this.reducedMotion ? 0 : Math.sin(this.phase * 1.6 + i * 0.5) * 0.035;
      const a = tuft.angle + sway;
      const rx = Math.cos(a) * r * 0.94;
      const ry = Math.sin(a) * r * 0.88;
      const tipX = Math.cos(a + tuft.spread * 0.4) * r * (0.94 + tuft.length);
      const tipY = Math.sin(a + tuft.spread * 0.4) * r * (0.88 + tuft.length);

      ctx.strokeStyle = tuft.color;
      ctx.lineWidth = Math.max(2, r * 0.052);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Soft sunlit fluffy cheek highlight
    const cheekGrad = ctx.createRadialGradient(-r * 0.34, r * 0.2, 2, -r * 0.34, r * 0.2, r * 0.28);
    cheekGrad.addColorStop(0, 'rgba(255, 122, 138, 0.38)');
    cheekGrad.addColorStop(1, 'rgba(255, 122, 138, 0)');
    ctx.fillStyle = cheekGrad;
    ctx.beginPath();
    ctx.arc(-r * 0.34, r * 0.2, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    const cheekGradR = ctx.createRadialGradient(r * 0.38, r * 0.2, 2, r * 0.38, r * 0.2, r * 0.28);
    cheekGradR.addColorStop(0, 'rgba(255, 122, 138, 0.38)');
    cheekGradR.addColorStop(1, 'rgba(255, 122, 138, 0)');
    ctx.fillStyle = cheekGradR;
    ctx.beginPath();
    ctx.arc(r * 0.38, r * 0.2, r * 0.28, 0, Math.PI * 2);
    ctx.fill();

    // 5. Expressive glossy dark eyes with crisp white catchlights
    const lookX = state === 'listening' ? r * 0.03 : 0;
    const lookY = state === 'thinking' ? -r * 0.04 : 0;
    this.drawGlossyEye(ctx, -r * 0.32 + lookX, r * 0.08 + lookY, r * 0.145, eyeSquash);
    this.drawGlossyEye(ctx, r * 0.35 + lookX, r * 0.05 + lookY, r * 0.135, eyeSquash);

    // 6. Cute responsive smile (opens softly when Lisa speaks!)
    const mouthOpen =
      state === 'speaking'
        ? Math.max(0.08, this.smoothOut * 0.95 + Math.abs(Math.sin(this.phase * 2.6)) * 0.35)
        : 0;

    ctx.save();
    ctx.translate(r * 0.02, r * 0.19);
    if (mouthOpen > 0.22) {
      ctx.fillStyle = '#3b2420';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.02, r * 0.12, r * (0.065 + mouthOpen * 0.07), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9aa2';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.055, r * 0.07, r * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#2f2424';
      ctx.lineWidth = Math.max(2.6, r * 0.055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -r * 0.02, r * 0.115, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  private drawTuftPuff(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    rot: number,
    tipColor: string,
    baseColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(0, -size * 1.1, 0, size * 0.6);
    grad.addColorStop(0, tipColor);
    grad.addColorStop(1, baseColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-size * 0.58, size * 0.45);
    ctx.quadraticCurveTo(-size * 0.22, -size * 0.6, 0, -size * 1.05);
    ctx.quadraticCurveTo(size * 0.24, -size * 0.55, size * 0.58, size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawGlossyEye(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    squashY: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squashY);

    // Glossy obsidian sphere gradient
    const eyeGrad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.1, 0, 0, radius);
    eyeGrad.addColorStop(0, '#5b636b');
    eyeGrad.addColorStop(0.35, '#1e242b');
    eyeGrad.addColorStop(1, '#090b0f');
    ctx.fillStyle = eyeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Specular window catchlights
    if (squashY > 0.35) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.arc(-radius * 0.34, -radius * 0.3, radius * 0.26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(radius * 0.28, radius * 0.24, radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
